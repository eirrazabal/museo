# Museo del Surubí, sala virtual (A-Frame)

## Cómo abrirlo
- **Doble clic en `index.html`**: funciona, porque todo se carga con etiquetas `<script>` comunes.
- Para que anden bien los videos de YouTube conviene un servidor: dentro de esta carpeta, `python3 -m http.server` y abrir `localhost:8000`.
- Para generar los HTML únicos de entrega: `python3 construir.py` (salen en `dist/`).

## Qué hay en cada archivo (orden de carga)
| Archivo | Qué contiene |
|---|---|
| `js/00-config.js` | `MUSEO`: medidas, límites de colisión, colores, parámetros de audio |
| `js/01-nucleo.js` | utilidades (`E`, `R`, `lienzo`, `viva`, `rotulo`...), componente `mover`. Va en el `<head>` |
| `datos/piezas.js` | `PIEZAS`: la lista de obras, en orden de recorrido |
| `datos/imagenes.js` | imágenes y logo en base64 |
| `datos/peces.js` | fichas de boga, dorado, pacú, sábalo y surubí |
| `datos/audio.js` | sonidos en base64 |
| `assets/fichas/` | fichas ilustradas y sprite local del sábalo |
| `js/02-arquitectura.js` | piso, muros, puerta, ventana, techo, luces, balcón, fachada y banco de peces |
| `js/03-contenido.js` | cuadros, íconos, bloque central, rótulos, línea de tiempo, obras (`lista`) |
| `js/04-exterior.js` | atardecer, agua, isla, canoa, peces 3D y ondas visibles en el río cuando llueve |
| `js/06-weather-classifier.js` | clasificación SOLEADO/NUBLADO/LLUVIOSO con códigos WMO, precipitación y nubosidad |
| `js/07-weather-service.js` | clima actual de Goya con Open-Meteo, caché y actualización cada 15 minutos |
| `js/08-weather-clouds.js` | perfiles, movimiento de nubes procedurales y viento |
| `js/09-weather-rain.js` | lluvia espacial con `THREE.Points`, gotas animadas en el ventanal y shaders |
| `js/10-weather-atmosphere.js` | perfiles de luz y niebla compuestos con el ciclo solar |
| `js/11-weather-manager.js` | modo automático/manual y transiciones climáticas |
| `js/05-interaccion.js` | cartela, fichas, visor, audio por proximidad y lluvia tenue atenuada dentro del museo |

El servicio meteorológico consulta Open-Meteo sin API Key al iniciar y cada 15 minutos. Si falla la red, conserva la última respuesta válida en caché; si no existe caché, informa un estado de respaldo sin presentar sus valores como datos reales.
Fuente de los datos meteorológicos: Open-Meteo. Los modos manuales solo cambian la apariencia de la escena; no reemplazan la respuesta almacenada del servicio.
Los controles manuales permiten seleccionar Despejado, Seminublado, Nublado o Lluvioso. La clasificación automática sigue usando los tres estados detectados por los datos meteorológicos.

## Contratos entre bloques (no cambiar sin avisar)
- **IDs del DOM**: `cam, sala, ayuda, entrar, cartela, c-titulo, c-autor, c-texto, c-hint, avanzar, sonido, tiempo-ui, clima-ui, visor, v-cerrar, v-tabs, t-img, t-vid, v-medio, v-titulo, v-autor, v-texto, v-vt, v-yt`.
- **Globales que cruzan bloques**: `MUSEO`, `PIEZAS`, `IMG`, `lista` (una entrada por pieza: `{o, x, z, lienzo, cv}`), `cuadroV`, `pintarV`, `ampliada`, `rehacer`, `window.__avanzar`, `window.museoWeatherSnapshot`, `window.MuseoWeatherRain`, `window.MuseoWeatherClouds`, `window.MuseoWeatherAtmosphere`.
- **Orden**: un `const` solo existe después de la línea que lo declara, así que respetar el orden de la tabla.

## Fichas de peces
Los peces del mural se pueden señalar con el puntero, mirar con el cursor central o tocar. Las fichas y sus ilustraciones se mantienen en `datos/peces.js` y `assets/fichas/`. `python3 construir.py` copia esas imágenes junto a las versiones de `dist/` y `docs/`, por lo que también están disponibles en GitHub Pages.
