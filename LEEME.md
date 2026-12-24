# Encuesta · COAC Credimás

Sistema completo para evaluar a los jefes de área, gratis y sin servidor propio:

- **Página de los participantes**: GitHub Pages → `https://credimas-code.github.io/Evaluation/`
- **Panel de administración web**: GitHub Pages → `https://credimas-code.github.io/Evaluation/Admin.html`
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
| `Admin.html` | **Panel de administración. Subir a GitHub** |
| `Apps-Script-Codigo.gs` | Pegar en Apps Script (archivo Código.gs) |
| `LEEME.md` | Esta guía |

Solo `Apps-Script-Codigo.gs` no se sube a GitHub: vive dentro de Google
Apps Script. (Opcional: también puede pegar `Admin.html` ahí como archivo
HTML llamado «Admin»; es la copia de respaldo del panel que sirve Google
en `SU-URL/exec?page=admin`.)

## Paso 1 · Preparar su hoja (5 min)

1. Abra **su hoja de cálculo** → **Extensiones → Apps Script**.
2. En el archivo `Código.gs` que aparece: borre su contenido y pegue TODO
   el contenido de `Apps-Script-Codigo.gs`.
3. Guarde (icono del disquete).
4. (Opcional, copia de respaldo) **+ → Documento HTML** → nombre exacto:
   **Admin** → pegue el contenido de `Admin.html`.
5. (Opcional) En el bloque CONFIG del código puede cambiar la lista de
   jefes; también se edita luego desde el panel.

## Paso 2 · Publicar el servidor (2 min)

1. En Apps Script: **Ejecutar → configurar** (menú superior) →
   **Revisar permisos** → su cuenta → **Configuración avanzada → Ir a… →
   Permitir**. Se crean las pestañas de la hoja.
2. **Implementar → Nueva implementación** → engranaje → **Aplicación web**.
3. Ejecutar como: **Yo** · Acceso: **Cualquier persona** → **Implementar**.
4. Copie la URL que termina en `/exec`.

¿Ya tenía una implementación de antes? No cree otra: **Implementar →
Administrar implementaciones → lápiz → Versión: «Nueva versión» →
Implementar**. La URL se conserva.

## Paso 3 · Conectar las páginas (2 min)

1. Abra `app.js` (el de su repositorio de GitHub) y pegue su URL en la
   línea indicada: `const URL_GOOGLE = "https://script.google.com/macros/s/.../exec";`
2. Suba también el nuevo `Admin.html` a GitHub (commit).
3. La primera vez que abra el panel, este le pedirá pegar la misma URL
   (se guarda en el navegador y no vuelve a preguntar). Si prefiere
   fijarla para siempre, escriba la URL en `Admin.html`, en la línea
   `const URL_GOOGLE = "";`.

## Paso 4 · Administrar todo desde el panel web

1. Abra: `https://credimas-code.github.io/Evaluation/Admin.html`
2. Si pide conexión, pegue su URL `/exec` → **Conectar**.
3. Clave inicial: **`Credimas2026*`** → cámbiela al entrar
   (Ajustes → «Cambiar la clave del panel»).
4. **Invitaciones**: pegue los correos → «Crear y enviar por correo».
   El sistema genera un enlace personal a cada uno, tipo
   `https://credimas-code.github.io/Evaluation/?t=...`, y su Gmail envía
   la invitación (100 correos/día en cuenta gratuita).
5. **Resumen**: pendientes, completadas y promedio por jefe (nota sobre 100).
6. **Respuestas**: detalle anónimo de cada evaluación + descarga CSV para Excel.
7. **Ajustes**: abrir/cerrar la encuesta, lista de jefes, dirección de la
   página de participantes, cambiar la clave, cambiar la URL del servidor.
8. No necesita entrar a la hoja de cálculo para nada: la hoja solo es la
   base de datos. (El menú «Encuesta Credimás» dentro de la hoja queda
   como respaldo.)

## Anonimato (cómo se garantiza)

- Pestaña **«Invitaciones»**: correo + enlace personal + estado. Solo sirve
  para saber quién participó y enviar recordatorios.
- Pestaña **«Respuestas»**: SOLO las respuestas. Sin correo, sin token,
  sin ningún dato personal.
- Las dos pestañas no comparten ningún campo: es imposible unir una
  respuesta con una persona.

## ¿Problemas? (errores comunes del panel)

- **«Error de conexión» al ingresar**: casi siempre es una de estas dos:
  1. El servidor (Apps Script) todavía no tiene la parte del panel →
     pegue el nuevo `Apps-Script-Codigo.gs` y cree una **versión nueva**
     (Implementar → Administrar implementaciones → lápiz → «Nueva versión»).
     La URL no cambia.
  2. La URL guardada no es la correcta → en el panel pulse «Cambiar URL
     del servidor» y pegue la URL completa que termina en `/exec`.
- **«Clave incorrecta»**: la clave inicial es `Credimas2026*`. Tras 5
  intentos fallidos el panel se bloquea 10 minutos por seguridad.
- **No salen los correos**: revise la cuota diaria (Resumen → «Correos
  disponibles hoy»). Si dice 0, intente mañana.

## Notas

- Si más adelante edita el código en Apps Script, NO cree otra
  implementación: use **Implementar → Administrar implementaciones →
  lápiz → Nueva versión** para conservar la misma URL.
- La URL del panel se guarda por navegador. Si abre el panel en otra
  computadora, péguela una vez más (o fíjela en el archivo `Admin.html`).
- Para probar antes de invitar: desde el panel envíese una invitación a
  su propio correo y ábrase el enlace.
