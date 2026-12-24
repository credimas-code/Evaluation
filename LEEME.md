# Encuesta · COAC Credimás

Sistema completo para evaluar a los jefes de área, gratis y sin servidor propio:

- **Página de los participantes**: GitHub Pages → `https://credimas-code.github.io/Evaluation/`
- **Panel de administración web**: se abre desde la URL de Apps Script + `?page=admin`
  (crear invitaciones, enviar correos, ver estadísticas, cerrar la encuesta…)
- **Base de datos**: su hoja de cálculo de Google (pestañas Invitaciones,
  Respuestas y Config)
- **Correos**: salen de su propia cuenta Gmail

## Contenido de esta carpeta

| Archivo | Qué es |
|---|---|
| `index.html` | Página del participante. **Subir a GitHub** |
| `style.css` | Estilos. **Subir a GitHub** |
| `app.js` | Lógica del participante. **Subir a GitHub** |
| `Apps-Script-Codigo.gs` | Pegar en Apps Script (archivo Código.gs) |
| `Admin.html` | Pegar en Apps Script (archivo HTML llamado «Admin») |
| `LEEME.md` | Esta guía |

Los dos últimos NO se suben a GitHub: viven dentro de Google Apps Script.

## Paso 1 · Preparar su hoja (5 min)

1. Abra **su hoja de cálculo** → **Extensiones → Apps Script**.
2. En el archivo `Código.gs` que aparece: borre su contenido y pegue TODO
   el contenido de `Apps-Script-Codigo.gs`.
3. Pulse **+ (junto a Archivos) → Documento HTML** → nombre exacto:
   **Admin** → borre lo que trae y pegue TODO el contenido de `Admin.html`.
4. Guarde (icono del disquete). Debe quedar: `Código.gs` + `Admin.html`.
5. (Opcional) En el bloque CONFIG del código puede cambiar la lista de
   jefes; también se edita luego desde el panel.

## Paso 2 · Publicar el servidor (2 min)

1. En Apps Script: **Ejecutar → configurar** (menú superior) →
   **Revisar permisos** → su cuenta → **Configuración avanzada → Ir a… →
   Permitir**. Se crean las pestañas de la hoja.
2. **Implementar → Nueva implementación** → engranaje → **Aplicación web**.
3. Ejecutar como: **Yo** · Acceso: **Cualquier persona** → **Implementar**.
4. Copie la URL que termina en `/exec`.

## Paso 3 · Conectar la página (1 min)

1. Abra `app.js` (el de su repositorio de GitHub).
2. En la línea 11 pegue su URL entre las comillas:
   `const URL_GOOGLE = "https://script.google.com/macros/s/.../exec";`
3. Guardar y subir el cambio a GitHub (commit).

## Paso 4 · Página en GitHub (ya está lista)

Su página ya está publicada en `https://credimas-code.github.io/Evaluation/`.
Si vuelve a subirla en otra dirección, cambie la dirección desde el panel
(Ajustes → «Página de los participantes») sin tocar el código.

## Paso 5 · Administrar todo desde el panel web

1. Abra: `SU-URL-de-exec?page=admin` (por ejemplo
   `https://script.google.com/macros/s/.../exec?page=admin`).
2. Clave inicial: **`Credimas2026*`** → cámbiela al entrar
   (Ajustes → «Cambiar la clave del panel»).
3. **Invitaciones**: pegue los correos → «Crear y enviar por correo».
   El sistema genera un enlace personal a cada uno, tipo
   `https://credimas-code.github.io/Evaluation/?t=...`, y su Gmail envía
   la invitación (100 correos/día en cuenta gratuita).
4. **Resumen**: pendientes, completadas y promedio por jefe (nota sobre 100).
5. **Respuestas**: detalle anónimo de cada evaluación + descarga CSV para Excel.
6. **Ajustes**: abrir/cerrar la encuesta, lista de jefes, dirección de la
   página de participantes, cambiar la clave.
7. Guarde el enlace del panel en favoritos: está en Resumen → «Este panel
   de administración».

## Anonimato (cómo se garantiza)

- Pestaña **«Invitaciones»**: correo + enlace personal + estado. Solo sirve
  para saber quién participó y enviar recordatorios.
- Pestaña **«Respuestas»**: SOLO las respuestas. Sin correo, sin token,
  sin ningún dato personal.
- Las dos pestañas no comparten ningún campo: es imposible unir una
  respuesta con una persona.

## Notas

- Si más adelante edita el código en Apps Script, NO cree otra
  implementación: use **Implementar → Administrar implementaciones →
  lápiz → Nueva versión** para conservar la misma URL.
- El menú «Encuesta Credimás» dentro de la hoja queda como respaldo
  (preparar la hoja, completar tokens, resumen), pero no lo necesita:
  todo se hace desde el panel web.
- Para probar antes de invitar: desde el panel envíese una invitación a
  su propio correo y ábrase el enlace.
