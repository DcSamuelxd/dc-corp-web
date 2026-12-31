# Puente Local ZKTeco → Sol Music Aurea

Servicio ligero en Python que consulta los lectores faciales **ZKTeco** en la red local (TCP puerto `4370`, sin ADMS) y envía las marcaciones en vivo a `https://academiasolmusic.dccorp.lat/api/solmusic/biometric/sync`.

- **No borra** las marcaciones almacenadas en el lector ZKTeco.
- **Sincroniza la hora** del lector con la PC local al iniciar y una vez al día (corrige el desfase de 2016).
- **Reintenta automáticamente** si se corta internet, y el backend evita duplicados con `UNIQUE(device_serial, zk_user_id, punched_at)`.

---

## 1. Configurar tokens en el VPS

En `/var/www/html/intranet/.env` (o en el entorno de PM2):

```env
ZK_TOKEN_HUERTOS=genera_un_token_largo_aleatorio_aqui
ZK_TOKEN_PORTADA=genera_otro_token_largo_aleatorio_aqui
```

Luego reinicia PM2:

```bash
sudo pm2 restart dccorp-intranet
```

---

## 2. Instalación en Windows (PowerShell)

1. Copia la carpeta `zk-bridge` a la PC que está en la misma red que el lector (`192.168.18.201`).
2. Abre **PowerShell** dentro de `zk-bridge`:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item config.example.json config.json
```

3. Edita `config.json` y coloca el valor exacto de `ZK_TOKEN_HUERTOS` en `"token"`.
4. Prueba en primer plano:

```powershell
.\.venv\Scripts\python.exe bridge.py
```

Deberías ver:
- `[6226582050009] Reloj sincronizado con hora local...`
- Y en Aurea → **Asistencia Biométrica**, el lector `Lector Huertos` aparecerá **En línea**.

---

## 3. Ejecutar automáticamente al encender Windows (Programador de tareas)

1. Abre **Programador de tareas** (`taskschd.msc`) → **Crear tarea**.
2. Pestaña **General**: Nombre `ZKTeco Bridge Sol Music`, marca **Ejecutar tanto si el usuario inició sesión como si no** (o solo al iniciar sesión si prefieres ver la consola).
3. Pestaña **Desencadenadores**: **Al iniciar el sistema** (o **Al iniciar sesión**).
4. Pestaña **Acciones**: **Iniciar un programa**:
   - **Programa o script:** `C:\ruta\a\zk-bridge\.venv\Scripts\pythonw.exe`
   - **Agregar argumentos:** `bridge.py`
   - **Iniciar en:** `C:\ruta\a\zk-bridge`
5. Pestaña **Configuración**: Marca **Si la tarea no se ejecuta correctamente, reiniciar cada 1 minuto**.
6. Guarda y haz clic derecho → **Ejecutar**.

---

## 4. Sumar el futuro lector de Portada I

1. En `config.json`, cambia `"enabled": true` en el bloque `Lector Portada I` y completa `ip`, `serial` y `token` (`ZK_TOKEN_PORTADA`).
2. Registra el `serial_number` en la tabla `solmusic_biometric_devices` de SQLite con `sede = 'portada'`.
3. Reinicia la tarea del Programador de tareas.
