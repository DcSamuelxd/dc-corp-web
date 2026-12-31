#!/usr/bin/env python3
"""
Puente local ZKTeco -> Sol Music Aurea (academiasolmusic.dccorp.lat)
- Conecta por TCP (puerto 4370, force_udp=False, password=0) sin ADMS.
- Sincroniza el reloj del lector al iniciar y una vez al día.
- Sondea marcaciones cada 10s y las envía por HTTP POST con X-Biometric-Token.
- Reintenta automáticamente ante cortes de internet SIN borrar logs del lector.
"""

import argparse
import json
import logging
import os
import sys
import time
from datetime import datetime, date
from pathlib import Path

import requests
from zk import ZK

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S",
)
log = logging.getLogger("zk-bridge")

BASE_DIR = Path(__file__).resolve().parent
STATE_FILE = BASE_DIR / "state.json"


def load_config(config_path: Path) -> dict:
    if not config_path.exists():
        log.error("No existe %s. Copia config.example.json a config.json y completa el token.", config_path)
        sys.exit(1)
    with open(config_path, "r", encoding="utf-8") as f:
        return json.load(f)


def load_state() -> dict:
    if not STATE_FILE.exists():
        return {"synced_keys": [], "last_clock_sync": {}}
    try:
        with open(STATE_FILE, "r", encoding="utf-8") as f:
            data = json.load(f)
            if not isinstance(data, dict):
                return {"synced_keys": [], "last_clock_sync": {}}
            data.setdefault("synced_keys", [])
            data.setdefault("last_clock_sync", {})
            return data
    except Exception as exc:
        log.warning("No se pudo leer state.json (%s). Se reiniciará estado local.", exc)
        return {"synced_keys": [], "last_clock_sync": {}}


def save_state(state: dict) -> None:
    # Mantener solo las últimas 20,000 claves para evitar crecimiento indefinido
    if len(state["synced_keys"]) > 20000:
        state["synced_keys"] = state["synced_keys"][-20000:]
    tmp_path = STATE_FILE.with_suffix(".tmp")
    with open(tmp_path, "w", encoding="utf-8") as f:
        json.dump(state, f, ensure_ascii=False)
    os.replace(tmp_path, STATE_FILE)


def sync_device_clock(conn, serial: str, state: dict, force: bool = False) -> None:
    today_str = date.today().isoformat()
    if not force and state["last_clock_sync"].get(serial) == today_str:
        return
    try:
        now = datetime.now()
        conn.set_time(now)
        state["last_clock_sync"][serial] = today_str
        save_state(state)
        log.info("[%s] Reloj sincronizado con hora local: %s", serial, now.strftime("%Y-%m-%d %H:%M:%S"))
    except Exception as exc:
        log.warning("[%s] No se pudo sincronizar la hora del lector: %s", serial, exc)


def push_logs(api_url: str, token: str, serial: str, sede: str, logs_batch: list, timeout: int = 15) -> bool:
    headers = {
        "Content-Type": "application/json",
        "X-Biometric-Token": token,
    }
    payload = {
        "serial": serial,
        "sede": sede,
        "logs": logs_batch,
    }
    try:
        resp = requests.post(api_url, headers=headers, json=payload, timeout=timeout)
        if resp.status_code == 200:
            data = resp.json()
            if logs_batch:
                log.info(
                    "[%s] Sincronizados: inserted=%s skipped=%s (server=%s)",
                    serial,
                    data.get("inserted"),
                    data.get("skipped"),
                    data.get("server_time"),
                )
            return True
        log.warning("[%s] Error HTTP %s desde servidor: %s", serial, resp.status_code, resp.text[:250])
        return False
    except requests.RequestException as exc:
        log.warning("[%s] Sin conexión al servidor (%s). Se reintentará en el próximo ciclo.", serial, exc)
        return False


def poll_device(dev: dict, api_url: str, state: dict, synced_set: set, first_run: bool) -> None:
    ip = dev["ip"]
    port = int(dev.get("port", 4370))
    password = int(dev.get("password", 0))
    timeout = int(dev.get("timeout", 10))
    serial = str(dev["serial"]).strip()
    sede = str(dev["sede"]).strip().lower()
    token = str(dev.get("token", "")).strip()

    if not token or token.startswith("REEMPLAZAR"):
        log.error("[%s] Token no configurado en config.json.", serial)
        return

    zk = ZK(ip, port=port, timeout=timeout, password=password, force_udp=False, ommit_ping=False)
    conn = None
    try:
        conn = zk.connect()
        conn.disable_device()

        # Sincronizar reloj al iniciar o una vez al día (evita desfase 2016)
        sync_device_clock(conn, serial, state, force=first_run)

        records = conn.get_attendance() or []
        conn.enable_device()

        new_logs = []
        new_keys = []
        for rec in records:
            ts = rec.timestamp
            if not ts:
                continue
            punched_at = ts.strftime("%Y-%m-%d %H:%M:%S")
            uid = str(rec.user_id).strip()
            status = int(getattr(rec, "status", 0) or 0)
            key = f"{serial}|{uid}|{punched_at}"
            if key in synced_set:
                continue
            new_logs.append({
                "user_id": uid,
                "punched_at": punched_at,
                "status": status,
            })
            new_keys.append(key)

        # Enviar siempre (incluso lote vacío como heartbeat para actualizar last_seen_at)
        if not new_logs:
            push_logs(api_url, token, serial, sede, [])
            return

        # Enviar en lotes de 500 para redes inestables
        batch_size = 500
        for i in range(0, len(new_logs), batch_size):
            batch_logs = new_logs[i : i + batch_size]
            batch_keys = new_keys[i : i + batch_size]
            ok = push_logs(api_url, token, serial, sede, batch_logs)
            if not ok:
                # Reintentar en el próximo ciclo sin marcar como sincronizado
                break
            for k in batch_keys:
                synced_set.add(k)
                state["synced_keys"].append(k)
            save_state(state)

    except Exception as exc:
        log.warning("[%s] Error comunicando con ZKTeco %s:%s (%s)", serial, ip, port, exc)
    finally:
        if conn:
            try:
                conn.enable_device()
            except Exception:
                pass
            try:
                conn.disconnect()
            except Exception:
                pass


def main():
    parser = argparse.ArgumentParser(description="Puente local ZKTeco -> Sol Music Aurea")
    parser.add_argument("--config", default=str(BASE_DIR / "config.json"), help="Ruta al config.json")
    args = parser.parse_args()

    cfg = load_config(Path(args.config))
    api_url = str(cfg.get("api_url", "https://academiasolmusic.dccorp.lat/api/solmusic/biometric/sync")).strip()
    poll_interval = max(5, int(cfg.get("poll_interval_seconds", 10)))
    devices = [d for d in cfg.get("devices", []) if d.get("enabled", True)]

    if not devices:
        log.error("No hay lectores habilitados en config.json.")
        sys.exit(1)

    state = load_state()
    synced_set = set(state["synced_keys"])
    log.info("Iniciando puente ZKTeco (%d lector(es), intervalo=%ss) -> %s", len(devices), poll_interval, api_url)

    first_run = True
    while True:
        cycle_start = time.time()
        for dev in devices:
            poll_device(dev, api_url, state, synced_set, first_run=first_run)
        first_run = False
        elapsed = time.time() - cycle_start
        sleep_s = max(1.0, poll_interval - elapsed)
        time.sleep(sleep_s)


if __name__ == "__main__":
    main()
