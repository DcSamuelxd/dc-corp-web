# APAFA Roxanita Castro Witting — App de Escritorio Windows (`.exe`)

Aplicación Electron conectada en vivo a la intranet web (`https://dccorp.lat/proyectos/roxanita-castro-668-7263/intranet.html`).

- **Misma base de datos:** funciona en paralelo con la web (pueden cobrar desde el `.exe` en caja y consultar desde celular/navegador al mismo tiempo).
- **Impresión 100% silenciosa:** los comprobantes de pago salen directo en la ticketera térmica sin abrir el diálogo del navegador.
- **Doble impresora guardada:** elige una vez tu **Ticketera Térmica (Comprobantes)** y tu **Impresora A4 (Carnés / Constancias)** desde el menú superior **Impresoras**.
- **Actualizaciones automáticas:** cualquier cambio que subas a la intranet en el VPS se refleja al instante sin reinstalar el `.exe`.

---

## Cómo generar el `.exe` en Windows

1. Copia la carpeta `apafa-desktop` a una PC con Windows y **Node.js 20+** instalado.
2. Abre PowerShell dentro de `apafa-desktop` y ejecuta:

```powershell
npm install
npm run build:win
```

3. Dentro de `apafa-desktop\dist\` se generarán:
   - **`APAFA-RCW-Portable.exe`** — doble clic y listo (no requiere instalación).
   - **`APAFA-RCW-Instalador.exe`** — instalador tradicional con acceso directo en el Escritorio.

---

## Configurar impresoras la primera vez

1. Abre `APAFA-RCW-Portable.exe` (o el acceso directo instalado).
2. En el menú superior, entra a **Impresoras**:
   - **Ticketera Térmica (Comprobantes)** → selecciona tu Epson / Xprinter / POS-80.
   - **Impresora A4 (Carnés / Constancias)** → selecciona tu impresora A4.
3. La selección queda guardada automáticamente en Windows para los siguientes inicios.
