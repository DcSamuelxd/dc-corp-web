# Sistema de Diseño — DC CORP (Precision Engineering Editorial)

Documentación maestra del sistema visual, tokens, tipografía, movimiento y comportamiento móvil nativo de **DC CORP**.

---

## 1. Dirección Estética por Superficie

Cada superficie se rige por su modo de uso:
- **Web Principal (`/`) — Modo `Persuade`:** **Estudio Editorial Suizo + Portales FLIP a Pantalla Completa** (`#ECEEF1` platino arquitectónico, `#0A0B0D` tinta carbono, `#FF4D00` naranja señal, líneas `1px #CFD3DB`, tipografía **Syne** + **DM Sans** + **IBM Plex Mono**). Cuatro viñetas interactivas (`01` Web, `02` TI, `03` Estadística, `04` Academia) que se despliegan en GPU mediante `clip-path` a `100vw × 100dvh`.
- **Portal Clientes (`/proyectos/`) — Modo `Persuade`:** Showroom oscuro `#070B14` (`Archivo` + `DM Sans`) con visor PC/Tablet/Celular y feedback directo.
- **Intranet (`/intranet/*`) — Modo `Operate`:** Interfaz limpia de productividad (*Linear / macOS Sequoia*), alto contraste AA/AAA, tarjetas arquitectónicas `1px solid`, transiciones sin `filter: blur()` (`≤150ms`) para uso intensivo diario y `tabular-nums` en tablas y montos.
- **Maquetas Comerciales (`/proyectos/*`):** Cada rubro vive en su propio mundo visual irrepetible:
  - `DEMO-2026` (*Aroma Andino*): Modo `Place` — pergamino cálido, tinta espresso, acento terracota, serif editorial `Fraunces` y fotografía real protagonista.
  - `PANADERIA-26` (*La Miga Dorada*): Modo `Place` + Tienda WhatsApp — piedra cálida, cacao oscuro, caramelo tostado, `Playfair Display` y drawer iOS físico.
  - `MITAGI-26` (*MITAGI*): Modo `Persuade / Read / Operate` — marfil académico, azul cobalto MIT, fórmulas KaTeX y controles de asistencia instantáneos.

---

## 2. Tokens de Color y Superficies

| Token | Valor | Uso |
| :--- | :--- | :--- |
| `--dc-obsidian` | `#070B14` | Navbar, Hero principal, Footer y Cabecera de Portal |
| `--dc-obsidian-elevated` | `#0E1628` | Tarjetas sobre fondo oscuro con borde `rgba(255,255,255,0.12)` |
| `--dc-paper` | `#F6F8FB` | Lienzo principal claro |
| `--dc-surface` | `#FFFFFF` | Tarjetas y contenedores elevados (`1px solid #E2E8F0`) |
| `--dc-ink` | `#0F172A` | Texto primario (`≥ 14:1` sobre blanco) |
| `--dc-muted` | `#475569` | Texto secundario (`> 7:1` sobre blanco) |
| `--dc-accent` | `#0066FF` | Primario DC CORP (hover `#0052CC`) |
| `--dc-emerald` | `#059669` | Estados Presente / WhatsApp / Verificado |
| `--dc-amber` | `#D97706` | Tardanzas / Alertas / Destacados |
| `--dc-crimson` | `#DC2626` | Faltas / Errores / Eliminar |

---

## 3. Tipografía

- **Display:** `Archivo` (títulos principales, tracking `-0.025em` a `-0.03em`, `text-wrap: balance`; `Cormorant Garamond` en `DEMO-2026`; `Playfair Display` en `PANADERIA-26`; `IBM Plex Sans` en `MITAGI-26`).
- **UI & Cuerpo:** `DM Sans` (interfaz, párrafos `65–75ch`, botones y formularios).
- **Datos y Códigos:** `JetBrains Mono` / `ui-monospace` + `font-variant-numeric: tabular-nums` en precios `S/`, horas, porcentajes y tablas.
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
