aplic# Guía rápida: Impresión silenciosa en ticketera térmica 80 mm (`--kiosk-printing`)

**I.E. 7263 Roxanita Castro Witting (`668-7263`) — Intranet APAFA**

Con esta configuración, al activar el switch **"Impresión rápida automática (1 clic)"** en Tesorería, cada cobro imprime el recibo directamente en la ticketera sin abrir el diálogo de impresión del navegador.

---

## 1. Configurar el driver oficial en Windows

### Epson TM-T20III / TM-T20IV
1. Instala **Epson Advanced Printer Driver (APD)** oficial.
2. En **Panel de control → Dispositivos e impresoras**, clic derecho en la impresora Epson → **Establecer como impresora predeterminada**.
3. Abre **Preferencias de impresión**:
   - **Tamaño de papel:** `Roll Paper 80 x 297 mm` (o `80 mm`).
   - **Márgenes:** `0 mm`.
   - **Corte de papel (Document Setting):** selecciona **Corte parcial al final del documento** (`Feed and Cut — Partial Cut`).

### Xprinter XP-Q200 / Genérica POS-80
1. Instala el driver **POS-80** oficial.
2. Fíjala como **impresora predeterminada** de Windows.
3. En **Preferencias de impresión → Avanzado**:
   - **Tamaño de papel:** `80(72.1) x 210 mm` (o `80 mm`).
   - **Corte:** activa **Auto Cut / Partial Cut** al finalizar cada trabajo.

---

## 2. Acceso directo de Chrome o Edge en modo Kiosko (`--kiosk-printing`)

Crea un acceso directo en el Escritorio de Windows apuntando a la intranet y pega el comando exacto en el campo **Destino**:

### Google Chrome
```text
"C:\Program Files\Google\Chrome\Application\chrome.exe" --kiosk-printing --app=https://dccorp.lat/proyectos/roxanita-castro-668-7263/intranet.html
```

### Microsoft Edge
```text
"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe" --kiosk-printing --app=https://dccorp.lat/proyectos/roxanita-castro-668-7263/intranet.html
```

*(Nota: si ya había ventanas de Chrome/Edge abiertas, ciérralas todas antes de abrir el acceso directo para que Windows aplique `--kiosk-printing`.)*

---

## 3. Verificación en 10 segundos antes de abrir caja
1. Ingresa a la intranet con **`tesoreria`** o **`admin`**.
2. Abre la pestaña **Probar equipo** y pulsa **`Imprimir ticket de prueba`**.
3. Confirma que:
   - Sale sin diálogo de confirmación.
   - El texto entra completo dentro de **`72 mm`** útiles (sin recortes laterales).
   - La cuchilla realiza **corte parcial**.
   - El QR del pie se escanea sin errores con la pistola USB 2D en la misma pantalla.
