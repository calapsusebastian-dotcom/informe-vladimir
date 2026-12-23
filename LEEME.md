# Tablero de cumplimiento con Firebase (sin usuarios)

La página abre directo, sin pedir correo ni contraseña, y guarda todo en Firebase.
Por dentro entra sola como **usuario anónimo**, para que la base de datos no quede abierta a cualquiera en internet.

> Importante: cualquier persona que tenga la dirección de la página puede ver y editar el tablero. Compártela solo con quien corresponda.

## Archivos

| Archivo | Para qué sirve |
|---|---|
| `index.html` | La página |
| `styles.css` | El diseño |
| `datos.js` | Los datos iniciales (tu Excel) |
| `firebase-config.js` | Datos de tu proyecto (ya está lleno con **datos-vladimir**) |
| `js/base.js` | Utilidades, lectura de números, guardado y deshacer |
| `js/graficos.js` | Los gráficos (velocímetros, barras, acumulado) |
| `js/captura.js` | Pantalla *Datos* (ingresar meta y real) y respaldos |
| `js/excel.js` | Importar y exportar Excel |
| `js/informe.js` | Pantallas *Inicio* (resumen) y *Secciones* (detalle) |
| `js/por-mes.js` | Pantalla *Por mes* |
| `js/inicio.js` | Navegación, logo y colores; arranca la página |
| `js/nube.js` | Guardado en Firebase |
| `tests/` | Pruebas automáticas (no se publican) |
| `firestore.rules` | Reglas de seguridad de la base de datos |
| `firebase.json` | Configuración para publicar en Firebase Hosting |

Los archivos de `js/` se cargan en el orden de `index.html`; ese orden importa.

## Pruebas
Con Node.js instalado, en esta carpeta: `npm test`. No hay que instalar nada más.
Revisan la lectura de números (`1.500`, `1,5`, `-1.234,5`…), la lectura del Excel y la combinación de cambios entre varias personas.

## Modo presentación y modo oscuro
Arriba a la derecha hay dos botones:
- **⛶ Presentación:** pantalla completa, letra más grande y sin botones de edición, para mostrar el tablero en una reunión. Abajo queda una barra para pasar entre *Inicio*, *Secciones* y *Por mes*. Se sale con **Esc** o con *Salir*.
- **☾ Modo oscuro:** se recuerda en cada navegador. Al imprimir o exportar a PDF siempre sale en claro.

## Pantallas
El tablero se maneja como una app, con cuatro pantallas (arriba en el computador, abajo en el celular):
- **Inicio:** cómo van todas las secciones: frase de conclusión, conteo, velocímetros, ranking y semáforo.
- **Secciones:** el detalle de una sección; se cambia con la tira de secciones de arriba (cada una muestra su color y su %).
- **Por mes:** todas las áreas en un mes; los 12 meses son botones (los que aún no tienen real se ven más claros).
- **Datos:** subir el Excel y escribir meta y real.

El encabezado usa el color de la empresa (se cambia en *Datos → Datos del informe*) y muestra el dato principal de la pantalla. La página abre en la última pantalla que usaste.

## Detalles del diseño
- **Números que cuentan:** el dato grande del encabezado y los totales suben desde 0 al aparecer (no pasa si el equipo tiene activado "reducir movimiento").
- **Actualizado hace…:** bajo el título se ve cuándo cambiaron los datos por última vez (con la nube, la hora del último guardado de cualquier persona).
- **Ranking:** cada sección es una tarjeta con su color de estado, medalla para los 3 primeros y barra de avance (también en el celular).
- **Subir el Excel:** se puede arrastrar el archivo a la zona de *Datos*. Al terminar sale un resumen con las secciones que cambiaron, cuántos meses y un botón para deshacer.
- **Pantallas vacías:** si un año, mes o sección no tiene real, se explica qué hacer y hay un botón para seguir.
- **Primera carga:** en un navegador nuevo, mientras llegan los datos de la nube se ven tarjetas grises que brillan.
- **Confirmaciones:** eliminar, borrar meses, crear año o restaurar una copia abren una ventana propia con Cancelar y Confirmar (Esc cancela).
- **Celular:** en *Secciones* y *Por mes* se puede deslizar de lado para pasar a la siguiente sección o al siguiente mes.
- **PDF:** al imprimir, arriba sale un encabezado con el color de la empresa, el logo y el dato principal.

## Lectura rápida
- **Conclusión:** arriba del Resumen, de cada sección y de *Por mes* hay una frase que se escribe sola con los datos (cuántas secciones están en meta, cuánto falta, mejor y peor).
- **Ficha al pasar o tocar:** en las gráficas, el semáforo y las celdas con detalle, al pasar el mouse (o tocar en el celular) aparece una ficha con meta, real, diferencia y cumplimiento de ese mes.
- **Celular:** las gráficas mes a mes se deslizan de lado para ver los 12 meses sin que se amontonen.
- **Datos:** *Pegar desde Excel*, *Datos del informe* y *Respaldo* están plegados; se abren con un clic y cada navegador recuerda cuáles dejaste abiertos.

## Exportar a Excel
En *Inicio*, *Secciones* y *Por mes* está el botón **Exportar Excel**. Descarga un archivo con 4 hojas del año que estás viendo:
*Resumen*, *el mes elegido*, *Semáforo* y *Mes a mes* (una fila por sección y mes, con filtros, lista para tablas dinámicas).

## Paso 1. Activar el acceso anónimo
1. https://console.firebase.google.com → proyecto **datos-vladimir**.
2. Menú **Compilación → Authentication → Comenzar**.
3. Pestaña **Método de acceso** → **Anónimo** → **Habilitar** → Guardar.

## Paso 2. Crear la base de datos
1. Menú **Compilación → Firestore Database → Crear base de datos**.
2. Ubicación: `southamerica-east1 (São Paulo)` o `us-east1`. **No se puede cambiar después.**
3. Elige **modo de producción**.
4. Pestaña **Reglas** → borra lo que hay, pega el contenido de `firestore.rules` → **Publicar**.

## Paso 3. Publicar la página (Firebase Hosting)
Necesitas Node.js (https://nodejs.org). En una terminal, dentro de esta carpeta:

```
npm install -g firebase-tools
firebase login
firebase use --add        (elige datos-vladimir y ponle el alias "default")
firebase deploy
```

Te queda en `https://datos-vladimir.web.app`.
Cada vez que cambies algún archivo, vuelve a correr `firebase deploy`.

## Cómo funciona
- La **primera vez** que se abre la página, sube a la nube los datos que trae (tus 9 secciones).
- Cada cambio se guarda solo. Arriba a la derecha se ve: *Guardado en la nube*, *Guardando…* o *Sin conexión*.
- Si alguien más tiene la página abierta, ve los cambios al momento.
- Sin internet sigue funcionando y sube los cambios al reconectar.
- Si arriba dice **"Activa el acceso Anónimo…"**, falta el Paso 1. Si dice **"Sin permiso…"**, falta publicar las reglas del Paso 2.

## Protección contra pérdida de datos
- **Varias personas a la vez:** los cambios se combinan celda por celda. Si tú editas enero y otra persona edita febrero, se guardan los dos. Solo si dos personas cambian *la misma celda* queda la última que se guardó.
- **Deshacer:** después de subir un Excel, cargar un respaldo, pegar datos, borrar meses, eliminar un indicador o crear un año, aparece un botón **Deshacer**. También está en la tarjeta *Respaldo* (recuerda las últimas 10 acciones en ese navegador).
- **Copias guardadas en la nube:** se guarda una copia automática una vez al día y otra antes de cada cambio grande. En *Respaldo → Ver copias guardadas* puedes restaurar cualquiera. Las copias no se pueden borrar desde la página.
- **Excel:** si una celda del Excel está vacía, no borra lo que ya estaba en el tablero.
- **Años enlazados:** cada indicador queda enlazado con el mismo indicador del año anterior, así que puedes cambiarle el nombre sin perder la comparación.

> Después de actualizar a esta versión hay que volver a publicar las reglas (`firebase deploy` ya las publica). Sin las reglas nuevas, el tablero sigue guardando normal, pero las copias de la nube no funcionan.

## Costo
El plan gratuito **Spark** de Firebase alcanza de sobra para este uso.
