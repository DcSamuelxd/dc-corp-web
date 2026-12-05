# Guía de Estilo — Intranet DC CORP (Precision Operate)

Documentación oficial de diseño, tokens visuales, componentes y navegación de la intranet de **DC CORP** (`intranet/public/`), alineada con `DESIGN.md`.

---

## 1. Paleta de Colores (Modo Operate)

| Token / Uso | Código Hex / RGBA | Notas |
|---|---|---|
| Fondo raíz (`body`) | `#070B14` | Obsidiana profundo limpio (sin orbes de neón) |
| Sidebar oscuro (`.aurora-sidebar` / `.ti-liquid-sidebar`) | `#0B1220` | Borde `1px solid rgba(255,255,255,0.08)` |
| Canvas de trabajo (`.aurora-canvas` / `.ti-liquid-canvas`) | `#F4F6FA` | Gris papel técnico de alta legibilidad |
| Tarjetas (`.glass-bento` / `.ti-liquid-card`) | `#FFFFFF` | Borde `1px solid #E2E8F0`, radio `14px–16px` |
| Primario DC CORP | `#0066FF` | Hover `#0052CC` |
| Esmeralda (Presente / WhatsApp / Alumnado) | `#059669` | Badges `#DCFCE7` / `#065F46` |
| Celeste (Justificado / Info) | `#0284C7` | Badges `#E0F2FE` / `#075985` |
| Ámbar (Tardanza / Docentes) | `#D97706` | Badges `#FEF3C7` / `#92400E` |
| Rojo (Falta / Eliminar) | `#DC2626` | Badges `#FEE2E2` / `#991B1B` |

---

## 2. Tipografía y Reglas Táctiles

- **Display:** `'Archivo'`, `'DM Sans'`
- **Cuerpo / UI:** `'DM Sans'`, `-apple-system`, `sans-serif`
- **Tabular Numerals:** `.tabular-nums`, tablas, fechas, horas, montos `S/` y porcentajes usan `font-variant-numeric: tabular-nums`.
- **Móvil (`<= 640px`):** `input, select, textarea { font-size: 16px !important; }` + `viewport-fit=cover` + `env(safe-area-inset-bottom)`.
- **Regla Mobile-Native & Movimiento:**
  - Hover únicamente en `@media (hover: hover) and (pointer: fine)`.
  - Presión `:active { transform: scale(0.97); }`.
  - Transiciones explícitas (`140ms–200ms cubic-bezier(0.23, 1, 0.32, 1)`), sin `filter: blur()` al cambiar pestañas.

---

## 3. Reglas de Código

Cumplir estrictamente `.agent/rules/reglas-intranet.md`:
1. Cero etiquetas `<style>` o `<script>` inline dentro de los archivos `.html`.
2. Todo estilo vive en `intranet/public/css/` (`styles.css`, `ti-liquid.css`, `wa-floating.css`).
3. Preservar anclas HTML (`<!-- HEADER -->`, `<!-- CONTENIDO PRINCIPAL -->`, `<!-- MODALES -->`, `<!-- SCRIPTS -->`) y todos los IDs/handlers JS.
