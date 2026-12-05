# Sistema de Diseño — DC CORP (Precision Engineering Editorial)

Documentación maestra del sistema visual, tokens, tipografía, movimiento y comportamiento móvil nativo de **DC CORP**.

---

## 1. Dirección Estética por Superficie

Cada superficie se rige por su modo de uso:
- **Web Principal (`/`) — Modo `Persuade`:** **Estudio Editorial Suizo + Portales FLIP a Pantalla Completa** alineado directamente a la paleta del logo (`favicon.svg` / `logo.svg`): lienzo `#E9EFF7` con atmósfera tonal azul-pizarra y arcos geométricos suizos en el hero (alternando `#FFFFFF` en vitrina y `#E5EDF7` en estudio), `#0B1120` azul medianoche del ícono, `#0062D6` azul eléctrico DC (`#0058C4` para texto AA), líneas `1px #D2DCE8`, tipografía base **`Sora` + `DM Sans` + `IBM Plex Mono`** sin precios fijos expuestos (configurador de brief a medida). El titular principal ejecuta una decodificación tipo **Matrix** cada `10s` ciclando entre `Sora`, `IBM Plex Mono`, `Playfair Display` y `Archivo` con `CLS = 0`. Cuatro viñetas interactivas (`01` Web `#0B1120`, `02` TI `#0A2246`, `03` Estadística `#0B242B`, `04` Academia `#171A38`) que se despliegan en GPU mediante `clip-path` a `100vw × 100dvh`.
- **Portal Clientes (`/proyectos/`) — Modo `Persuade`:** Showroom oscuro `#070B14` (`Archivo` + `DM Sans`) con visor PC/Tablet/Celular y feedback directo.
- **Intranet (`/intranet/*`) — Modo `Operate`:** Arquitectura edge-to-edge sin caja flotante ni ruido decorativo, alineada al mismo sistema `Sora` + `DM Sans` + `IBM Plex Mono` sobre canvas `#EEF2F8` y bordes `1px solid #D2DCE8`, diferenciando cada rol mediante su barra lateral dedicada: **Admin (`#0B1120`)**, **Docente (`#0A2246`)** y **Estudiantes (`#0B242B` + tira KPI tabular)**, más **Login** asimétrico y **Hub Central** con 4 viñetas oscuras sobre plano técnico `#E9EFF7`.
- **Maquetas Comerciales (`/proyectos/*`):** Cada rubro vive en su propio mundo visual irrepetible:
  - `DEMO-2026` (*Aroma Andino*): Modo `Place` — pergamino cálido, tinta espresso, acento terracota, serif editorial `Fraunces` y fotografía real protagonista.
  - `PANADERIA-26` (*La Miga Dorada*): Modo `Place` + Tienda WhatsApp — piedra cálida, cacao oscuro, caramelo tostado, `Playfair Display` y drawer iOS físico.
  - `MITAGI-26` (*MITAGI*): Modo `Persuade / Read / Operate` — marfil académico, azul cobalto MIT, fórmulas KaTeX y controles de asistencia instantáneos.

---

## 2. Tokens de Color y Superficies

| Token | Valor | Uso |
| :--- | :--- | :--- |
| `--st-stone` / `--dc-paper` | `#F2F5FA` | Lienzo principal claro en portada |
| `--dc-obsidian` / `--st-ink` | `#0B1120` | Tinta principal, ícono del logo, viñeta `01` y configurador `#cotizador` |
| `--dc-obsidian-elevated` | `#131C31` | Tarjetas y teclas sobre fondo oscuro con borde `#24324D` |
| `--dc-surface` | `#FFFFFF` | Tarjetas y formularios claros (`1px solid #D2DCE8`) |
| `--dc-muted` | `#475569` | Texto secundario (`> 7:1` sobre blanco) |
| `--st-signal` / `--dc-accent` | `#0062D6` | Primario DC CORP en botones y acentos (hover `#0049A3`; `#38BDF8` en fondos oscuros) |
| `--dc-emerald` | `#059669` | Estados Presente / WhatsApp / Verificado (`#2DD4BF` en portal Estadística) |
| `--dc-amber` | `#D97706` | Tardanzas / Alertas / Destacados en Intranet |
| `--dc-crimson` | `#DC2626` | Faltas / Errores / Eliminar en Intranet |

---

## 3. Tipografía

- **Display Base (Portada):** `Sora` (tracking `-0.035em`, `text-wrap: balance`; ciclada cada `10s` mediante ráfaga Matrix hacia `IBM Plex Mono`, `Playfair Display` y `Archivo` con escalas calibradas para cero salto de layout).
- **Display Portal & Maquetas:** `Archivo` en `/proyectos/`, `Cormorant Garamond` en `DEMO-2026`, `Playfair Display` en `PANADERIA-26`, `IBM Plex Sans` en `MITAGI-26`.
- **UI & Cuerpo:** `DM Sans` (interfaz, párrafos `65–75ch`, botones y formularios).
- **Datos y Códigos:** `IBM Plex Mono` / `JetBrains Mono` + `font-variant-numeric: tabular-nums` en relojes, códigos de maqueta, porcentajes y tablas.
- **Móvil (`<= 640px`):** `input, select, textarea { font-size: 16px !important; }` para evitar auto-zoom en iOS Safari.

---

## 4. Geometría, Movimiento y Mobile Native

- **Radios:** Tarjetas y paneles entre `12px` y `16px`; píldoras (`999px`) reservadas exclusivamente para botones pequeños y chips/badges.
- **Elevación limpia:** Declarada una sola vez (borde `1px` arquitectónico o sombra suave con offset real, nunca doble efecto pesado ni blur decorativo anidado).
- **Curvas de movimiento:**
  - `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)` (entradas y UI `< 220ms`)
  - `--ease-drawer: cubic-bezier(0.32, 0.72, 0, 1)` (drawers y modales `280ms–360ms`)
- **Reglas táctiles obligatorias:**
  - `:active { transform: scale(0.97); }` en todo botón o tarjeta interactiva.
  - Hover únicamente dentro de `@media (hover: hover) and (pointer: fine)`.
  - `-webkit-tap-highlight-color: transparent`, `touch-action: manipulation`, `overscroll-behavior: none`.
  - Alturas seguras: `100svh` en héroes y `100dvh` en shells de aplicación y drawers + `env(safe-area-inset-bottom)`.
