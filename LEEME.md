# Encuesta · COAC Credimás

Página web sencilla para evaluar a los jefes de área. La página se hospeda
gratis en **GitHub** y la base de datos es **su hoja de cálculo de Google**
(la que usted ya creó). Todo gratis, sin servidor propio.

## Contenido de esta carpeta

| Archivo | Qué es |
|---|---|
| `index.html` | La página. **Subir a GitHub** |
| `style.css` | Los estilos. **Subir a GitHub** |
| `app.js` | La lógica. **Subir a GitHub** |
| `Apps-Script-Codigo.gs` | Código que se pega en su hoja de Google. **NO subir a GitHub** |
| `LEEME.md` | Esta guía. Opcional |

## Paso 1 · Preparar su hoja (5 min)

1. Abra **su hoja de cálculo** → menú **Extensiones → Apps Script**.
2. Borre lo que haya en el editor y pegue TODO el contenido de
   `Apps-Script-Codigo.gs`. Guarde (icono del disquete).
3. Si quiere cambiar la lista de jefes, edite `JEFES_INICIALES`
   (líneas ~25 del código). También podrá cambiarla luego desde el menú de la hoja.
4. Arriba, en el selector de funciones, elija **configurar** y pulse
   **Ejecutar** → **Revisar permisos** → elija su cuenta →
   **Configuración avanzada → Ir a… → Permitir**.
   Se crean las pestañas «Invitaciones», «Respuestas» y «Config».

## Paso 2 · Publicar el servidor (2 min)

1. En Apps Script: **Implementar → Nueva implementación**.
2. Icono de engranaje → **Aplicación web**.
3. Ejecutar como: **Yo** · Acceso: **Cualquier persona** → **Implementar**.
4. Copie la URL que termina en `/exec`.

## Paso 3 · Conectar la página (1 min)

1. Abra `app.js`.
2. En la línea 11 pegue su URL entre las comillas:
   `const URL_GOOGLE = "https://script.google.com/macros/s/.../exec";`
3. Guarde.

## Paso 4 · Subir a GitHub (3 min)

1. Entre a [github.com](https://github.com) → **New repository** →
   nombre, por ejemplo `encuesta-credimas` → **Public** → **Create**.
2. Pulse **"uploading an existing file"** y suba SOLO los 3 archivos del
   sitio (`index.html`, `style.css`, `app.js`) → **Commit changes**.
3. **Settings → Pages** → Branch: **main** → **Save**.
4. Espere 1–2 minutos. Su página será:
   `https://SU-USUARIO.github.io/encuesta-credimas/`

## Paso 5 · Invitar a las personas (desde la hoja)

Recargue su hoja: arriba aparece el menú **«Encuesta Credimás»**.

1. **② Poner URL de la página**: pegue `https://SU-USUARIO.github.io/encuesta-credimas/`
2. Cree las invitaciones de cualquiera de estas dos maneras:
   - Escriba los correos directamente en la pestaña **«Invitaciones»**
     (columna Correo): el token se genera solo al escribirlos.
   - O use **③ Crear invitaciones** pegando la lista de correos de una vez.
   - Si algún correo quedó escrito sin token, use
     **④ Completar tokens faltantes**.
3. **⑤ Enviar invitaciones**: su Gmail envía los correos (100/día,
   suficiente para menos de 50 personas).
4. **⑧ Resumen de avance**: cuántos completaron y promedios por jefe.
5. **⑦ Abrir / Cerrar la encuesta**: cuando termine el período.

## Anonimato (cómo se garantiza)

- Pestaña **«Invitaciones»**: correo + enlace personal + estado.
  Solo sirve para saber quién participó y enviar recordatorios.
- Pestaña **«Respuestas»**: SOLO las respuestas (20 preguntas por jefe,
  nota, comentarios). Sin correo, sin token, sin ningún dato personal.
- Las dos pestañas no comparten ningún campo: es imposible unir una
  respuesta con una persona.

## Notas

- Si más adelante edita el código de Apps Script, no cree una
  implementación nueva: use **Implementar → Administrar implementaciones
  → lápiz → Nueva versión** para conservar la misma URL.
- Si sube los 5 archivos a GitHub no pasa nada: la página solo usa los 3.
- Para probar su página antes de invitar: envíese un correo a usted mismo
  con el menú ④ y ábrase el enlace.
