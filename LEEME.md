# Paso

App minimalista de objetivos semanales. La semana va de lunes a domingo y se cierra el domingo por la tarde.

- `app/`: la app completa, sin dependencias ni compilación.
  - `logic.js`: las reglas (la semana, qué aconsejar hoy, cuándo subir o bajar una meta, copia de seguridad).
  - `store.js`: dónde se guardan los datos (base privada en Claude, o el propio iPhone si se instala desde una web).
  - `app.js` y `style.css`: las pantallas.
  - `sw.js`: uso sin conexión cuando se instala desde una web. Al cambiar cualquier archivo hay que subir el número de `CACHE`.
- `pruebas/`: `npm test`.

Verla en el ordenador: `python -m http.server 4173 -d app` y abrir http://localhost:4173

## Publicación

La app está en https://marcoslol99.github.io/paso/ y sale de la rama `gh-pages`, que contiene solo la carpeta `app/`. Para publicar cambios ya guardados en `main`:

`git push origin $(git subtree split --prefix app main):refs/heads/gh-pages`

## Avisos

`.github/workflows/avisos.yml` ejecuta `envio/enviar.mjs` cada tarde. Envía un toque vacío; el texto lo escribe la app en el propio teléfono (`app/avisos.js`) y lo enseña `app/sw.js`. Usa dos secretos del repositorio: `CLAVE_AVISOS` (clave privada, pareja de `CLAVE_PUBLICA`) y `SUSCRIPCION` (el código que da la app en Mi evolución, Avisos).
