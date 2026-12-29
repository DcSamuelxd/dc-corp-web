# Reporte de Limpieza — Padrón APAFA I.E. Roxanita Castro Witting (668-7263)

Fecha de generación: 2026-12-29

## 1. Resumen Ejecutivo

| Indicador | Cantidad |
|---|---:|
| Filas no vacías en CSV original | 1019 |
| Registros únicos limpios | 1003 |
| Familias con DNI válido (8 dígitos) | 941 |
| Familias pendientes de DNI (`PEND-XXXX`) | 62 |
| DNIs duplicados fusionados | 16 |
| Códigos normalizados (espacios / letra faltante / Ñ) | 8 |
| Duplicados de DNI restantes | 0 |
| Duplicados de código restantes | 0 |
| Códigos con espacios restantes | 0 |

> **Acceso de padres:** Cada padre con DNI válido inicia sesión con su **DNI** como usuario y contraseña inicial (respetando ceros a la izquierda, por ejemplo `08884599`). Las cuentas `PEND-XXXX` se activarán cuando Secretaría/Presidencia registre el DNI real.

## 2. Correcciones de Códigos (`RCW-26-XXXX`)

| Fila origen | Código original | Código normalizado |
|---|---|---|
| 592 | `RCW-26-592` | `RCW-26-C592` |
| 816 | `RCW-26- 816` | `RCW-26-B816` |
| 827 | `RCW-26- 827` | `RCW-26-S827` |
| 878 | `RCW-26- 878` | `RCW-26-Z878` |
| 907 | `RCW-26-Ñ907` | `RCW-26-N907` |
| 923 | `RCW-26- 923` | `RCW-26-R923` |
| 991 | `RCW-26- 991` | `RCW-26-M991` |
| 1071 | `RCW-26- O1071` | `RCW-26-O1071` |

## 3. Correcciones de Campos (Unicode, DNI/celular embebidos)

| Fila origen | Tipo | Detalle |
|---|---|---|
| 135 | DNI embebido limpiado | Ysidora 41210763 -> Ysidora |
| 217 | Celular embebido limpiado | Ama de casa 934332933 -> Ama de casa |
| 378 | Caracteres Unicode NFKC | Limas Zorrilla Roxana Cristina / Negocio |

## 4. DNIs Duplicados Fusionados

| DNI | Código conservado | Titular conservado | Código omitido | Titular omitido | Notas |
|---|---|---|---|---|---|
| `74849904` | `RCW-26-D671` | De la Cruz Pujalla Elva Fabiola | `RCW-26-D765` | De la Cruz Pujalla Elva Fabiola | Sin campos adicionales |
| `42656743` | `RCW-26-Q226` | Quispe Velarde Eliza | `RCW-26-Q783` | Quispe Velarde Eliza | Sin campos adicionales |
| `70375857` | `RCW-26-P848` | Puraca Hermitaño Ana Silvia | `RCW-26-P862` | Puraca Hermitaño Ana Silvia | Sin campos adicionales |
| `44659404` | `RCW-26-C838` | Calla Chura Luz Marina | `RCW-26-C867` | Calla Chura Luz | Sin campos adicionales |
| `80651893` | `RCW-26-Z574` | Zambrano Arias Verónica | `RCW-26-A874` | Arias Zambrano Veronica | Sin campos adicionales |
| `47443628` | `RCW-26-T553` | Tocto García Domitila | `RCW-26-T921` | Tocto García Domitila | Sin campos adicionales |
| `73347236` | `RCW-26-S405` | Sotelo Chumbe Abencia | `RCW-26-S926` | Sotelo Chumbe Abencia | Sin campos adicionales |
| `44031269` | `RCW-26-P841` | Parvo Hiaman Olga | `RCW-26-P933` | Parco Huamán Ubidia Olga | nombre conservado="Parvo Hiaman Olga" (alterno="Parco Huamán Ubidia Olga") |
| `10415947` | `RCW-26-S962` | Surco Luque Francisca | `RCW-26-F967` | Francisca Surco Lugue | Sin campos adicionales |
| `41571006` | `RCW-26-M520` | Medina Rojas Yaneth Tionilda | `RCW-26-M991` | Medina Rojas Yaneth Tionilda | Sin campos adicionales |
| `31481160` | `RCW-26-J938` | Jayme Guevara Oscar | `RCW-26-J998` | Jayme Guevara Oscar | ocupación=Independiente |
| `74457336` | `RCW-26-V112` | Vega Agip Wilson | `RCW-26-V1003` | Vega Wilson | Sin campos adicionales |
| `42297065` | `RCW-26-M661` | Malca Vera Vera | `RCW-26-M1016` | Malca Vera Magaly | Sin campos adicionales |
| `20900550` | `RCW-26-M970` | Melania Oscanoa Onofre Abuela | `RCW-26-O1071` | Oscanoa Onofre Melania | Sin campos adicionales |
| `70892487` | `RCW-26-P866` | Portillo Huaman Carmen Rosa | `RCW-26-P1074` | Portillo Huaman Carmen Rosa | Sin campos adicionales |
| `46031023` | `RCW-26-L378` | Limas Zorrilla Roxana Cristina | `RCW-26-L1075` | Limas Zorrilla Roxana Cristina | Sin campos adicionales |

## 5. Familias Pendientes de DNI (`PEND-XXXX`)

| Código | ID Temporal | Apoderado | Ocupación | WhatsApp |
|---|---|---|---|---|
| `RCW-26-C592` | `PEND-592` | Condor Cordova Luz | — | — |
| `RCW-26-A593` | `PEND-593` | Aquino Fernandez M | — | — |
| `RCW-26-C595` | `PEND-595` | Carmones R Ena | — | — |
| `RCW-26-E597` | `PEND-597` | Espinoza Eduardo | — | — |
| `RCW-26-J599` | `PEND-599` | Jimenez Ortiz Eva | — | — |
| `RCW-26-T600` | `PEND-600` | Tinco Marco Antonio | — | — |
| `RCW-26-G601` | `PEND-601` | Garcia A Victoria | — | — |
| `RCW-26-Q602` | `PEND-602` | Quispe Perez Victoria | — | — |
| `RCW-26-R603` | `PEND-603` | Rodriguez M Pilar | — | — |
| `RCW-26-R604` | `PEND-604` | Rios Machuca Dalila | — | — |
| `RCW-26-C605` | `PEND-605` | Coronel C Luzbella | — | — |
| `RCW-26-V608` | `PEND-608` | Victorio Alvarado A | — | — |
| `RCW-26-M609` | `PEND-609` | Mejia Vásquez Di | — | — |
| `RCW-26-A611` | `PEND-611` | Aguirre Molina Rosangela | — | — |
| `RCW-26-P612` | `PEND-612` | Pineda Macedo Silvia | — | — |
| `RCW-26-V613` | `PEND-613` | Ventura P Herlinda | — | — |
| `RCW-26-T614` | `PEND-614` | Tongombol Terán Nelly | — | — |
| `RCW-26-V616` | `PEND-616` | Valentina Rojas | — | — |
| `RCW-26-A619` | `PEND-619` | Ayala Cisneros | — | — |
| `RCW-26-M620` | `PEND-620` | Macedonio Pomahuacre | — | — |
| `RCW-26-M622` | `PEND-622` | Mejia Vilca B | — | — |
| `RCW-26-D623` | `PEND-623` | De la Cruz Pujalla Elva Fabiola | — | — |
| `RCW-26-L624` | `PEND-624` | Lopez Fernandez Harold | — | — |
| `RCW-26-R625` | `PEND-625` | Roman Garcia Silvia | — | — |
| `RCW-26-M626` | `PEND-626` | Martinez Flores Teodoro | — | — |
| `RCW-26-S628` | `PEND-628` | Santiago Alvino Eliseo | — | — |
| `RCW-26-G630` | `PEND-630` | Garcia Navarro Brenda | — | — |
| `RCW-26-S632` | `PEND-632` | Sosa Garay Ninibet | — | — |
| `RCW-26-P633` | `PEND-633` | Perez Ahumada Jose | — | — |
| `RCW-26-S634` | `PEND-634` | Solis Gonzales Tania | — | — |
| `RCW-26-Q635` | `PEND-635` | Quintana Huamani Rushell | — | — |
| `RCW-26-S636` | `PEND-636` | Sanchez Sanchez Akemy | — | — |
| `RCW-26-I638` | `PEND-638` | Irrazabal Ventura Nely | — | — |
| `RCW-26-N640` | `PEND-640` | Neyra Huancas Kenli | — | — |
| `RCW-26-S642` | `PEND-642` | Soto Acero Martina | — | — |
| `RCW-26-V643` | `PEND-643` | Villegomes Carreal Fabiola | — | — |
| `RCW-26-M644` | `PEND-644` | Martinez Condor Joseph | — | — |
| `RCW-26-M645` | `PEND-645` | Mamani Coila Hilario | — | — |
| `RCW-26-I649` | `PEND-649` | Inga Huaman Jaime | — | — |
| `RCW-26-G650` | `PEND-650` | Gutierrez Castro Victor | — | — |
| `RCW-26-H651` | `PEND-651` | Havarria Capillo Eveline | — | — |
| `RCW-26-M652` | `PEND-652` | Moreno de la Cruz Catherine | — | — |
| `RCW-26-G653` | `PEND-653` | Gonzales Castillo Denis | — | — |
| `RCW-26-S655` | `PEND-655` | Silva Valencia Julio | — | — |
| `RCW-26-B656` | `PEND-656` | Barriento Guevara Rosario | — | — |
| `RCW-26-Q657` | `PEND-657` | Quispe Rojas Azucena | — | — |
| `RCW-26-Z685` | `PEND-685` | Zumaeta Satalaya Leydi | — | — |
| `RCW-26-S723` | `PEND-723` | Sapallanay Roshuaman Mery | — | — |
| `RCW-26-A726` | `PEND-726` | Avalo Sinarahua Susana | — | — |
| `RCW-26-M727` | `PEND-727` | Malpartida Gonzales Sonia | — | — |
| `RCW-26-D728` | `PEND-728` | Dia Villano Magdalena | — | — |
| `RCW-26-F729` | `PEND-729` | Falcon Ayala Viane Carmen | — | — |
| `RCW-26-Z731` | `PEND-731` | Zarate Lurimante Or Orlando | — | — |
| `RCW-26-R732` | `PEND-732` | Rojas Elizabeth Maria | — | — |
| `RCW-26-V733` | `PEND-733` | Valerio Muños Yosselyn | — | — |
| `RCW-26-G734` | `PEND-734` | Gutierrez Curacusma Jorge Luis | — | — |
| `RCW-26-Z736` | `PEND-736` | Zanabria Montoya Edwin | — | — |
| `RCW-26-T737` | `PEND-737` | Torres Herrera Alder | — | — |
| `RCW-26-P738` | `PEND-738` | Prado Cardenas Marce Marcelina | — | — |
| `RCW-26-P739` | `PEND-739` | Poma Huaman Mercedes | — | — |
| `RCW-26-Q740` | `PEND-740` | Quillas Polido Jose | — | — |
| `RCW-26-F743` | `PEND-743` | Figueroa C Roger | — | — |
