/** ═══════════════════════════════════════════════════════════════════════
 *  EVALUACIÓN DE JEFES DE ÁREA · COAC Credimás
 *  ─────────────────────────────────────────────────────────────────────
 *  ESTE CÓDIGO NO SE SUBE A GITHUB. Se pega en Apps Script DENTRO de su
 *  hoja de cálculo (Extensiones → Apps Script). Junto con él se crea un
 *  archivo HTML llamado «Admin» (el panel de administración).
 *
 *  · La HOJA DE CÁLCULO es la base de datos (pestañas Invitaciones,
 *    Respuestas y Config).
 *  · La página de los participantes está en GitHub Pages (index.html).
 *  · El PANEL DE ADMINISTRACIÓN es la página Admin.html de su GitHub:
 *    SU-SITIO/Admin.html  (la primera vez pide la URL de Google y la
 *    clave). También funciona SU-URL/exec?page=admin como copia.
 *  · Su Gmail envía las invitaciones (100 correos/día en cuenta gratis).
 *
 *  ANONIMATO (importante):
 *   · Pestaña «Invitaciones»: correo + enlace personal + estado. Sirve
 *     para saber quién participó y a quién recordarle.
 *   · Pestaña «Respuestas»: SOLO las respuestas. Sin correo, sin token.
 *     Nadie puede unir una respuesta con una persona.
 *  ═══════════════════════════════════════════════════════════════════ */

/* ════════ 1. CONFIGURACIÓN — edite solo este bloque ════════ */
const CONFIG = {
  // Página donde responden los participantes (su GitHub Pages).
  // Puede cambiarla luego desde el panel (Ajustes) sin tocar el código.
  SITIO_PREDETERMINADO: 'https://credimas-code.github.io/Evaluation/',
  // Clave inicial del panel. Cámbiela desde el panel (Ajustes) al entrar.
  CLAVE_INICIAL_ADMIN: 'Credimas2026*',
  // Nombre que aparecerá como remitente de los correos.
  NOMBRE_REMITENTE: 'COAC Credimás',
  // Zona horaria para las fechas registradas.
  ZONA_HORARIA: 'America/Guayaquil',
  // Preguntas: Parte A 7 + Parte B 7 + Parte C 6 = 20.
  // Mínimo de preguntas sin «No sé» para aceptar una calificación.
  NUM_PREGUNTAS: 20,
  MIN_REALES: 10,
  // Lista inicial de jefes de área (luego se edita desde el panel).
  JEFES_INICIALES: [
    'Ruth Snchez',
    'Alexandra Barrionuevo',
    'Marina Abril',
    'Whitman Diaz',
    'Andrea Moreta',
    'Daniel Barrera',
    'Mauricio Arias'
  ],
  ASUNTO_INVITACION: 'Evaluación de atención de los jefes de área',
  ASUNTO_RECORDATORIO: 'Recordatorio: evaluación de jefes de área'
};

/* ════════ 2. Constantes internas — no edite ════════ */
const H_INV = 'Invitaciones';
const H_RESP = 'Respuestas';
const H_CFG = 'Config';
const COLS_INV = ['Correo', 'Token', 'Estado', 'Enviado_el', 'Abierto_el', 'Completado_el'];
const COLS_RESP = ['Fecha', 'Jefe']
  .concat(rango_(1, CONFIG.NUM_PREGUNTAS).map(function (i) { return 'P' + i; }))
  .concat(['Nota (0-100)', 'Nivel', 'Comentario general', 'Sugerencias']);
/* Leyenda para leer «Respuestas»:
   P1–P7   Parte A (frecuencia: 1=Nunca … 5=Siempre)
   P8–P14  Parte B (calificación: 1=Malo, 3=Regular, 5=Bueno)
   P15–P20 Parte C (situaciones, de mejor a peor)
   0 = «No sé» (no afecta la nota) */

/* ════════ 3. Hoja y configuración interna ════════ */

function ss_() { return SpreadsheetApp.getActiveSpreadsheet(); }

/* Devuelve la pestaña indicada; la crea con cabeceras si no existe. */
function hoja_(nombre, cabeceras) {
  let h = ss_().getSheetByName(nombre);
  if (!h) {
    h = ss_().insertSheet(nombre);
    h.getRange(1, 1, 1, cabeceras.length)
      .setValues([cabeceras])
      .setFontWeight('bold')
      .setBackground('#0b4f3e')
      .setFontColor('#ffffff');
    h.setFrozenRows(1);
  }
  return h;
}

function rango_(desde, hasta) {
  const out = [];
  for (let i = desde; i <= hasta; i++) out.push(i);
  return out;
}

/* Convierte celdas a texto estable (las fechas vuelven a su formato). */
function comoTexto_(v) {
  if (Object.prototype.toString.call(v) === '[object Date]') {
    return Utilities.formatDate(v, CONFIG.ZONA_HORARIA, 'yyyy-MM-dd HH:mm:ss');
  }
  return String(v === null || v === undefined ? '' : v);
}

/* Crea (una sola vez) las pestañas y los valores iniciales. */
function configurar() {
  try { ss_().setSpreadsheetTimeZone(CONFIG.ZONA_HORARIA); } catch (e) { }
  hoja_(H_CFG, ['Clave', 'Valor']);
  hoja_(H_INV, COLS_INV);
  hoja_(H_RESP, COLS_RESP);
  const c = leerConfig_();
  if (!c.jefes) escribirConfig_('jefes', JSON.stringify(CONFIG.JEFES_INICIALES));
  if (!c.cerrada) escribirConfig_('cerrada', 'no');
  if (!c.url_sitio) escribirConfig_('url_sitio', CONFIG.SITIO_PREDETERMINADO);
  if (!c.admin_hash) escribirConfig_('admin_hash', hashClave_(CONFIG.CLAVE_INICIAL_ADMIN));
  return 'Listo: pestañas «Invitaciones», «Respuestas» y «Config» creadas.';
}

/* Menú de respaldo dentro de la hoja (lo normal es usar el panel web). */
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Encuesta Credimás')
    .addItem('① Preparar la hoja', 'configurar')
    .addItem('② Completar tokens faltantes', 'completarTokens')
    .addItem('③ Resumen de avance', 'mostrarResumen')
    .addSeparator()
    .addItem('Instrucciones', 'mostrarInstrucciones')
    .addToUi();
}

function mostrarInstrucciones() {
  SpreadsheetApp.getUi().alert(
    'Encuesta Credimás — pasos rápidos\n\n' +
    '1) En Apps Script deben estar 2 archivos: Código.gs y Admin.html.\n' +
    '2) Ejecute «① Preparar la hoja» y autorice los permisos.\n' +
    '3) Implementar → Nueva implementación → Aplicación web\n' +
    '   (Ejecutar como: Yo · Acceso: Cualquier persona) → copie la URL.\n' +
    '4) Pegue esa URL en el archivo app.js y en Admin.html de GitHub\n' +
    '   (o escríbala la primera vez que abra el panel).\n' +
    '5) Panel de administración: SU-SITIO/Admin.html\n' +
    '   (copia de Google: esa URL + ?page=admin).\n' +
    '   Clave inicial: ' + CONFIG.CLAVE_INICIAL_ADMIN + ' (cámbiela en Ajustes).\n' +
    '6) En el panel cree las invitaciones y envíelas por correo.\n\n' +
    'Las respuestas anónimas quedan en la pestaña «Respuestas».');
}

function leerConfig_() {
  const h = hoja_(H_CFG, ['Clave', 'Valor']);
  const vals = h.getDataRange().getValues();
  const c = { url_sitio: '', cerrada: '', jefes: '', admin_hash: '', admin_fallos: '0', admin_bloqueo: '0' };
  for (let i = 1; i < vals.length; i++) {
    const k = String(vals[i][0]);
    const v = comoTexto_(vals[i][1]);
    if (k === 'url_sitio') c.url_sitio = v;
    if (k === 'cerrada') c.cerrada = v;
    if (k === 'jefes') c.jefes = v;
    if (k === 'admin_hash') c.admin_hash = v;
    if (k === 'admin_fallos') c.admin_fallos = v;
    if (k === 'admin_bloqueo') c.admin_bloqueo = v;
  }
  return c;
}

function escribirConfig_(clave, valor) {
  const h = hoja_(H_CFG, ['Clave', 'Valor']);
  const vals = h.getDataRange().getValues();
  for (let i = 1; i < vals.length; i++) {
    if (String(vals[i][0]) === clave) {
      h.getRange(i + 1, 2).setValue(String(valor));
      return;
    }
  }
  h.appendRow([clave, String(valor)]);
}

/* Lista vigente de jefes de área. */
function jefes_() {
  const c = leerConfig_();
  if (c.jefes) {
    try {
      const l = JSON.parse(c.jefes);
      if (Object.prototype.toString.call(l) === '[object Array]' && l.length) {
        return l.map(function (x) { return String(x).trim(); }).filter(Boolean);
      }
    } catch (e) { /* usa la lista inicial */ }
  }
  return CONFIG.JEFES_INICIALES.slice();
}

/* ════════ 4. Utilidades ════════ */

function ahora_() {
  return Utilities.formatDate(new Date(), CONFIG.ZONA_HORARIA, 'yyyy-MM-dd HH:mm:ss');
}

function recortar_(texto, max) {
  return String(texto === null || texto === undefined ? '' : texto).trim().slice(0, max);
}

function nuevoToken_() { return Utilities.getUuid().replace(/-/g, ''); }

function conLock_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try { return fn(); } finally { lock.releaseLock(); }
}

function escapeHtml_(t) {
  return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

/* Hash SHA-256 con prefijo fijo para la clave del panel. */
function hashClave_(clave) {
  const d = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, 'cm::' + clave);
  return d.map(function (b) { return ((b + 256) % 256).toString(16).padStart(2, '0'); }).join('');
}

/* Verifica la clave del panel. Tras 5 fallos seguidos bloquea 10 minutos. */
function conAdmin_(clave, fn) {
  let c = leerConfig_();
  if (!c.admin_hash) {
    /* Autoayuda: si alguien no ejecutó «configurar», la clave inicial funciona igual. */
    escribirConfig_('admin_hash', hashClave_(CONFIG.CLAVE_INICIAL_ADMIN));
    c = leerConfig_();
  }
  if (Number(c.admin_bloqueo || 0) > Date.now()) {
    return { ok: false, error: 'Por seguridad, el panel está bloqueado unos minutos por intentos fallidos. Espere y vuelva a intentarlo.' };
  }
  if (hashClave_(String(clave)) !== c.admin_hash) {
    const fallos = Number(c.admin_fallos || 0) + 1;
    if (fallos >= 5) {
      escribirConfig_('admin_fallos', '0');
      escribirConfig_('admin_bloqueo', String(Date.now() + 10 * 60 * 1000));
      return { ok: false, error: 'Clave incorrecta. Por seguridad, el panel queda bloqueado 10 minutos.' };
    }
    escribirConfig_('admin_fallos', String(fallos));
    return { ok: false, error: 'Clave incorrecta. Intentos restantes: ' + (5 - fallos) + '.' };
  }
  if (Number(c.admin_fallos || 0) > 0) escribirConfig_('admin_fallos', '0');
  return fn();
}

/* Dirección de la página de los participantes (GitHub). */
function urlSitio_() {
  let u = String(leerConfig_().url_sitio || '').replace(/\/+$/, '');
  if (!u) u = String(CONFIG.SITIO_PREDETERMINADO || '').replace(/\/+$/, '');
  return u;
}

/* Enlace personal de un participante. */
function enlace_(token) {
  return urlSitio_() + '/?t=' + token;
}

/* Nota sobre 100: promedio de respuestas válidas (sin «No sé») × 20. */
function notaSobre100_(puntos) {
  let suma = 0, n = 0;
  puntos.forEach(function (p) {
    const v = Number(p);
    if (v > 0) { suma += v; n++; }
  });
  if (!n) return 0;
  return Math.round((suma / n) * 20 * 10) / 10;
}

function nivel_(nota) {
  if (nota >= 90) return 'Excelente';
  if (nota >= 75) return 'Bueno';
  if (nota >= 60) return 'Regular';
  return 'Deficiente';
}

/* ════════ 5. Lectura de datos ════════ */

function leerInvitaciones_() {
  const h = hoja_(H_INV, COLS_INV);
  const vals = h.getDataRange().getValues();
  const out = [];
  for (let i = 1; i < vals.length; i++) {
    const f = vals[i];
    const correo = comoTexto_(f[0]).trim().toLowerCase();
    if (!correo) continue;
    out.push({
      fila: i + 1,
      correo: correo,
      token: comoTexto_(f[1]).trim().toLowerCase(),
      estado: comoTexto_(f[2]).trim().toLowerCase() || 'pendiente',
      enviado: comoTexto_(f[3]),
      abierto: comoTexto_(f[4]),
      completado: comoTexto_(f[5])
    });
  }
  return out;
}

/* Lee «Respuestas». Aquí NO hay token, correo ni ningún dato del
   participante: así se garantiza el anonimato. */
function leerRespuestas_() {
  const h = hoja_(H_RESP, COLS_RESP);
  const vals = h.getDataRange().getValues();
  const out = [];
  for (let i = 1; i < vals.length; i++) {
    const f = vals[i];
    if (!comoTexto_(f[0]) && !comoTexto_(f[1])) continue;
    out.push({
      fecha: comoTexto_(f[0]),
      jefe: comoTexto_(f[1]),
      puntos: f.slice(2, 2 + CONFIG.NUM_PREGUNTAS).map(Number),
      nota: Number(f[2 + CONFIG.NUM_PREGUNTAS]) || 0,
      nivel: comoTexto_(f[3 + CONFIG.NUM_PREGUNTAS]),
      comentario: comoTexto_(f[4 + CONFIG.NUM_PREGUNTAS]),
      sugerencias: comoTexto_(f[5 + CONFIG.NUM_PREGUNTAS])
    });
  }
  return out;
}

function resumenPorJefe_(respuestas, listaJefes) {
  const res = [];
  let sumaGlobal = 0, nGlobal = 0;
  listaJefes.forEach(function (jefe) {
    const notas = respuestas.filter(function (r) { return r.jefe === jefe; })
      .map(function (r) { return r.nota; });
    const prom = notas.length
      ? Math.round(notas.reduce(function (a, b) { return a + b; }, 0) / notas.length * 10) / 10
      : null;
    res.push({ jefe: jefe, n: notas.length, prom: prom, nivel: prom === null ? '' : nivel_(prom) });
    sumaGlobal += notas.reduce(function (a, b) { return a + b; }, 0);
    nGlobal += notas.length;
  });
  const fuera = respuestas.filter(function (r) { return listaJefes.indexOf(r.jefe) < 0; }).length;
  const promGlobal = nGlobal ? Math.round(sumaGlobal / nGlobal * 10) / 10 : null;
  return { porJefe: res, evaluaciones: respuestas.length, promGlobal: promGlobal, fueraDeLista: fuera };
}

/* ════════ 6. Servidor web (página de participantes + panel + CSV) ════════ */

function doGet(e) {
  const p = (e && e.parameter) || {};
  if (p.page === 'admin') {
    /* Copia del panel servida por Google. Conecta sola: recibe su URL. */
    const t = HtmlService.createTemplateFromFile('Admin');
    try { t.urlApi = String(ScriptApp.getService().getUrl() || ''); } catch (e2) { t.urlApi = ''; }
    return t.evaluate()
      .setTitle('Panel de la encuesta · COAC Credimás')
      .addMetaTag('viewport', 'width=device-width, initial-scale=1');
  }
  if (p.page === 'csv') {
    return enviarCsv_(String(p.clave || ''));
  }
  const token = String(p.t || '').trim().toLowerCase();
  const estado = (p.accion === 'verificar') ? procesarToken_(token) : 'invalido';
  return json_({ ok: true, estado: estado, jefes: jefes_(), min: CONFIG.MIN_REALES });
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/* POST: acciones de los participantes (guardar / terminar) y del
   panel de administración (Admin.html, accion = admin_…). */
function doPost(e) {
  let d = {};
  try { d = JSON.parse((e && e.postData && e.postData.contents) || '{}'); }
  catch (err) { d = {}; }
  const accion = String(d.accion || '');
  if (accion === 'guardar') return json_(apiGuardar_(d));
  if (accion === 'terminar') return json_(apiTerminar_(d));
  if (ACCIONES_ADMIN_[accion]) return json_(ACCIONES_ADMIN_[accion](d));
  return json_({ ok: false, error: 'Acción no reconocida.' });
}

/* El panel manda {accion:'admin_…', clave, …} por POST. Cada entrada
   llama a la función correspondiente con sus parámetros. */
const ACCIONES_ADMIN_ = {
  'admin_iniciar': function (d) { return adminIniciar(d.clave); },
  'admin_datos': function (d) { return adminDatos(d.clave); },
  'admin_crear': function (d) { return adminCrear(d.clave, d.texto); },
  'admin_enviar': function (d) { return adminEnviar(d.clave, d.correos, d.tipo); },
  'admin_eliminar': function (d) { return adminEliminar(d.clave, d.correos); },
  'admin_cerrar': function (d) { return adminCerrar(d.clave, d.cerrada); },
  'admin_guardar_jefes': function (d) { return adminGuardarJefes(d.clave, d.texto); },
  'admin_guardar_sitio': function (d) { return adminGuardarSitio(d.clave, d.url); },
  'admin_cambiar_clave': function (d) { return adminCambiarClave(d.clave, d.nueva); },
  'admin_exportar': function (d) { return adminExportar(d.clave); }
};

/* Valida el enlace personal y marca «abierta» en el primer ingreso.
   Devuelve: ok | invalido | completada | cerrada. */
function procesarToken_(token) {
  if (!/^[a-f0-9]{32}$/.test(token)) return 'invalido';
  return conLock_(function () {
    const f = leerInvitaciones_().find(function (x) { return x.token === token; });
    if (!f) return 'invalido';
    if (f.estado === 'completada') return 'completada';
    if (leerConfig_().cerrada === 'si') return 'cerrada';
    if (f.estado === 'pendiente') {
      const h = hoja_(H_INV, COLS_INV);
      h.getRange(f.fila, 3).setValue('abierta');
      h.getRange(f.fila, 5).setValue(ahora_());
    }
    return 'ok';
  });
}

/* Guarda UNA calificación (de un jefe) de forma ANÓNIMA. El token solo
   se usa para comprobar el enlace; JAMÁS se escribe en Respuestas. */
function apiGuardar_(d) {
  return conLock_(function () {
    const token = String(d.token || '').trim().toLowerCase();
    const f = leerInvitaciones_().find(function (x) { return x.token === token; });
    if (!f) return { ok: false, error: 'Enlace no válido.' };
    if (f.estado === 'completada') return { ok: false, error: 'Esta encuesta ya fue completada.' };
    if (leerConfig_().cerrada === 'si') return { ok: false, error: 'La encuesta está cerrada. Comuníquese con el responsable.' };

    const lista = jefes_();
    const jefe = recortar_(d.jefe, 120);
    if (!jefe || lista.indexOf(jefe) < 0) return { ok: false, error: 'Jefe de área no reconocido.' };

    if (!d.puntos || d.puntos.length !== CONFIG.NUM_PREGUNTAS) {
      return { ok: false, error: 'Las respuestas están incompletas. Intente de nuevo.' };
    }
    const limpio = d.puntos.map(function (v) {
      const n = Math.round(Number(v));
      return isNaN(n) ? 0 : Math.max(0, Math.min(5, n));
    });
    if (limpio.filter(function (v) { return v > 0; }).length < CONFIG.MIN_REALES) {
      return { ok: false, error: 'Demasiadas respuestas «No sé». Si casi no ha tratado con este jefe, comuníquese con el responsable.' };
    }
    const notasLimpias = [];
    for (let i = 0; i < CONFIG.NUM_PREGUNTAS; i++) notasLimpias.push(recortar_(d.notas && d.notas[i], 500));
    const sugerencias = [];
    notasLimpias.forEach(function (t, i) { if (t) sugerencias.push('P' + (i + 1) + ': ' + t); });
    const comentario = recortar_(d.general, 800);

    const nota = notaSobre100_(limpio);
    hoja_(H_RESP, COLS_RESP).appendRow(
      [ahora_(), jefe].concat(limpio, [nota, nivel_(nota), comentario, sugerencias.join('\n')]));

    if (f.estado === 'pendiente') {
      const h = hoja_(H_INV, COLS_INV);
      h.getRange(f.fila, 3).setValue('abierta');
      h.getRange(f.fila, 5).setValue(ahora_());
    }
    return { ok: true };
  });
}

/* Cierra el enlace personal al terminar (no se puede volver a entrar). */
function apiTerminar_(d) {
  return conLock_(function () {
    const token = String(d.token || '').trim().toLowerCase();
    const f = leerInvitaciones_().find(function (x) { return x.token === token; });
    if (!f) return { ok: false, error: 'Enlace no válido.' };
    const h = hoja_(H_INV, COLS_INV);
    h.getRange(f.fila, 3).setValue('completada');
    h.getRange(f.fila, 6).setValue(ahora_());
    return { ok: true };
  });
}

/* ════════ 7. Funciones del panel de administración ════════ */

function adminIniciar(clave) { return adminDatos_(clave); }

function adminDatos(clave) { return adminDatos_(clave); }

function adminDatos_(clave) {
  return conAdmin_(clave, function () {
    const inv = leerInvitaciones_();
    const resp = leerRespuestas_();
    const cfg = leerConfig_();
    const stats = { pendiente: 0, abierta: 0, completada: 0, total: inv.length };
    inv.forEach(function (x) {
      if (x.estado === 'pendiente') stats.pendiente++;
      if (x.estado === 'abierta') stats.abierta++;
      if (x.estado === 'completada') stats.completada++;
    });
    let cuota = -1;
    try { cuota = MailApp.getRemainingDailyQuota(); } catch (e) { cuota = -1; }
    let urlPanel = '';
    try { urlPanel = String(ScriptApp.getService().getUrl() || ''); } catch (e) { urlPanel = ''; }
    return {
      ok: true,
      urlBase: urlSitio_(),
      urlPanel: urlPanel,
      cerrada: cfg.cerrada === 'si',
      jefes: jefes_(),
      cuota: cuota,
      invitaciones: inv.map(function (x) {
        return { correo: x.correo, token: x.token, estado: x.estado, enviado: x.enviado, abierto: x.abierto, completado: x.completado };
      }),
      stats: stats,
      resumen: resumenPorJefe_(resp, jefes_()),
      respuestas: resp
    };
  });
}

/* Crea enlaces personales a partir de una lista de correos pegada.
   Si un correo ya estaba escrito en la hoja sin token, lo completa. */
function adminCrear(clave, texto) {
  return conAdmin_(clave, function () {
    return conLock_(function () {
      const partes = String(texto || '').split(/[\s,;]+/)
        .map(function (s) { return s.trim().toLowerCase(); })
        .filter(Boolean);
      const invalidas = [], duplicadas = [];
      let creadas = 0, completadas = 0;
      const existentes = {};
      leerInvitaciones_().forEach(function (x) { existentes[x.correo] = x; });
      const h = hoja_(H_INV, COLS_INV);
      const enviables = [];
      partes.forEach(function (c) {
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(c)) { invalidas.push(c); return }
        const ex = existentes[c];
        if (ex) {
          if (ex.token) { duplicadas.push(c); return }
          h.getRange(ex.fila, 2).setValue(nuevoToken_());
          h.getRange(ex.fila, 3).setValue('pendiente');
          existentes[c] = { correo: c, token: 'nuevo', fila: ex.fila };
          completadas++;
          enviables.push(c);
          return;
        }
        existentes[c] = { correo: c, token: 'nuevo' };
        h.appendRow([c, nuevoToken_(), 'pendiente', '', '', '']);
        creadas++;
        enviables.push(c);
      });
      return {
        ok: true,
        creadas: creadas,
        completadas: completadas,
        duplicadas: duplicadas,
        invalidas: invalidas,
        correos: enviables
      };
    });
  });
}

/* Envía invitación o recordatorio a los correos indicados. */
function adminEnviar(clave, correos, tipo) {
  return conAdmin_(clave, function () {
    const rec = tipo === 'recordatorio';
    const inv = leerInvitaciones_();
    const resultados = [];
    let enviados = 0, agotado = false;
    const h = hoja_(H_INV, COLS_INV);
    (correos || []).forEach(function (c) {
      const correo = String(c).trim().toLowerCase();
      const f = inv.find(function (x) { return x.correo === correo; });
      if (!f) { resultados.push({ correo: correo, error: 'No está en la lista.' }); return; }
      if (f.estado === 'completada') { resultados.push({ correo: correo, error: 'Ya completó la encuesta.' }); return; }
      if (!f.token) { resultados.push({ correo: correo, error: 'No tiene token; créelo de nuevo.' }); return; }
      if (MailApp.getRemainingDailyQuota() < 1) {
        agotado = true;
        resultados.push({ correo: correo, error: 'Cuota diaria de correos agotada; envíele mañana.' });
        return;
      }
      try {
        MailApp.sendEmail({
          to: f.correo,
          subject: rec ? CONFIG.ASUNTO_RECORDATORIO : CONFIG.ASUNTO_INVITACION,
          htmlBody: plantillaCorreo_(enlace_(f.token), rec),
          name: CONFIG.NOMBRE_REMITENTE
        });
        h.getRange(f.fila, 4).setValue(ahora_());
        enviados++;
      } catch (err) {
        resultados.push({ correo: correo, error: String((err && err.message) || err) });
      }
    });
    return { ok: true, enviados: enviados, resultados: resultados, agotado: agotado };
  });
}

/* Elimina invitaciones (las respuestas ya guardadas permanecen anónimas). */
function adminEliminar(clave, correos) {
  return conAdmin_(clave, function () {
    return conLock_(function () {
      const objetivo = {};
      (correos || []).forEach(function (c) { objetivo[String(c).trim().toLowerCase()] = true; });
      const h = hoja_(H_INV, COLS_INV);
      const filas = leerInvitaciones_()
        .filter(function (x) { return objetivo[x.correo]; })
        .map(function (x) { return x.fila; })
        .sort(function (a, b) { return b - a; });
      filas.forEach(function (fila) { h.deleteRow(fila); });
      return { ok: true, eliminadas: filas.length };
    });
  });
}

function adminCerrar(clave, cerrada) {
  return conAdmin_(clave, function () {
    escribirConfig_('cerrada', cerrada ? 'si' : 'no');
    return { ok: true, cerrada: !!cerrada };
  });
}

function adminGuardarJefes(clave, texto) {
  return conAdmin_(clave, function () {
    return conLock_(function () {
      const lista = [];
      String(texto || '').split(/[\n,;]+/).forEach(function (s) {
        const v = recortar_(s, 120);
        if (v && lista.indexOf(v) < 0) lista.push(v);
      });
      if (!lista.length) return { ok: false, error: 'La lista quedó vacía; no se guardó nada.' };
      escribirConfig_('jefes', JSON.stringify(lista));
      return { ok: true, jefes: lista };
    });
  });
}

function adminGuardarSitio(clave, url) {
  return conAdmin_(clave, function () {
    url = recortar_(url, 300).replace(/\/+$/, '');
    if (!/^https:\/\/.+/.test(url)) return { ok: false, error: 'La dirección debe empezar por https:// y ser completa.' };
    escribirConfig_('url_sitio', url);
    return { ok: true, urlBase: url };
  });
}

function adminCambiarClave(clave, nueva) {
  return conAdmin_(clave, function () {
    nueva = String(nueva || '');
    if (nueva.length < 8) return { ok: false, error: 'La nueva clave debe tener al menos 8 caracteres.' };
    escribirConfig_('admin_hash', hashClave_(nueva));
    return { ok: true };
  });
}

/* CSV listo para Excel en español (UTF-8 con BOM, separado por «;»). */
function csvDeRespuestas_() {
  const resp = leerRespuestas_();
  const lineas = [filaCsv_(COLS_RESP)];
  resp.forEach(function (r) {
    const notaCsv = String(r.nota).replace('.', ',');
    lineas.push(filaCsv_([r.fecha, r.jefe].concat(r.puntos, [notaCsv, r.nivel, r.comentario, r.sugerencias])));
  });
  return '\uFEFF' + lineas.join('\r\n');
}

function adminExportar(clave) {
  return conAdmin_(clave, function () {
    return { ok: true, csv: csvDeRespuestas_() };
  });
}

/* Descarga alternativa del CSV por URL: SU-URL?page=csv&clave=SUCLAVE */
function enviarCsv_(clave) {
  const c = leerConfig_();
  if (!c.admin_hash || hashClave_(String(clave)) !== c.admin_hash) {
    return ContentService.createTextOutput('Clave incorrecta. Abra este enlace desde el panel.');
  }
  return ContentService.createTextOutput(csvDeRespuestas_())
    .setMimeType(ContentService.MimeType.CSV);
}

function filaCsv_(celdas) {
  return celdas.map(function (c) {
    let s = String(c === null || c === undefined ? '' : c);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;   // evita que Excel ejecute fórmulas
    if (/[",;\n\r]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
    return s;
  }).join(';');
}

/* ════════ 8. Correos ════════ */

function plantillaCorreo_(enlace, recordatorio) {
  const titulo = recordatorio ? 'Recordatorio: evaluación de jefes de área'
    : 'Evaluación de atención de los jefes de área';
  const saludo = recordatorio
    ? 'Le escribimos para recordarle amablemente que la encuesta sigue abierta y aún no tenemos registro de su participación.'
    : 'Lo invitamos a participar en la evaluación de atención de los jefes de área de COAC Credimás.';
  const e = escapeHtml_;
  return '<!doctype html><html lang="es"><body style="margin:0;padding:0;background:#eef4f1;font-family:Segoe UI,Arial,sans-serif;">'
    + '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef4f1;padding:24px 0;"><tr><td align="center">'
    + '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #cfded8;">'
    + '<tr><td style="background:#0b4f3e;color:#ffffff;padding:26px 28px;border-bottom:6px solid #f2b632;">'
    + '<div style="font-size:20px;font-weight:700;line-height:1.25;">' + e(titulo) + '</div>'
    + '<div style="font-size:14px;color:#bfe3d6;padding-top:4px;">COAC Credimás</div></td></tr>'
    + '<tr><td style="padding:28px;color:#14302a;font-size:15px;line-height:1.6;">'
    + '<p style="margin:0 0 14px;">Estimado(a) compañero(a):</p>'
    + '<p style="margin:0 0 14px;">' + saludo + '</p>'
    + '<p style="margin:0 0 18px;">La encuesta toma <strong>unos 10 minutos</strong> y puede responderla desde el celular o la computadora. Sus respuestas son <strong>anónimas</strong>: el enlace solo sirve para registrar que usted ya participó, pero las respuestas se guardan por separado, sin ningún dato que las vincule con usted.</p>'
    + '<p style="margin:0 0 26px;text-align:center;"><a href="' + e(enlace) + '" style="display:inline-block;background:#0b6b52;color:#ffffff;text-decoration:none;font-weight:600;padding:13px 30px;border-radius:8px;font-size:16px;">Abrir mi encuesta</a></p>'
    + '<p style="margin:0 0 6px;font-size:13px;color:#587069;">Si el botón no funciona, copie y pegue este enlace en su navegador:</p>'
    + '<p style="margin:0 0 14px;font-size:13px;"><a href="' + e(enlace) + '" style="color:#0b6b52;word-break:break-all;">' + e(enlace) + '</a></p>'
    + '<p style="margin:0;font-size:13px;color:#587069;">Este enlace es personal e intransferible y puede usarse una sola vez.</p>'
    + '</td></tr></table></td></tr></table></body></html>';
}

/* ════════ 9. Respaldo desde la hoja ════════ */

/* Genera el token a los correos escritos a mano en «Invitaciones». */
function completarTokens() {
  const ui = SpreadsheetApp.getUi();
  const res = conLock_(function () {
    const h = hoja_(H_INV, COLS_INV);
    let hechos = 0;
    const invalidos = [];
    leerInvitaciones_().forEach(function (x) {
      if (x.token) return;
      if (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(x.correo)) {
        h.getRange(x.fila, 2).setValue(nuevoToken_());
        h.getRange(x.fila, 3).setValue('pendiente');
        hechos++;
      } else {
        invalidos.push(x.correo || '(vacío)');
      }
    });
    return { hechos: hechos, invalidos: invalidos };
  });
  ui.alert(res.hechos
    ? 'Tokens generados: ' + res.hechos +
      (res.invalidos.length ? '\nCon formato no válido (sin token): ' + res.invalidos.join(', ') : '')
    : 'Ningún correo estaba pendiente de token.' +
      (res.invalidos.length ? '\nCon formato no válido: ' + res.invalidos.join(', ') : ''));
}

/* Al escribir correos directo en «Invitaciones», el token sale solo. */
function onEdit(e) {
  try {
    if (!e || !e.range) return;
    const h = e.range.getSheet();
    if (h.getName() !== H_INV) return;
    if (e.range.getColumn() > 2) return;
    const filaFin = e.range.getRow() + e.range.getNumRows() - 1;
    for (let f = Math.max(2, e.range.getRow()); f <= filaFin; f++) {
      const correo = String(h.getRange(f, 1).getValue()).trim().toLowerCase();
      if (!correo || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(correo)) continue;
      if (!String(h.getRange(f, 2).getValue()).trim()) h.getRange(f, 2).setValue(nuevoToken_());
      if (!String(h.getRange(f, 3).getValue()).trim()) h.getRange(f, 3).setValue('pendiente');
    }
  } catch (err) { /* nunca interrumpe la edición */ }
}

function mostrarResumen() {
  const inv = leerInvitaciones_();
  let pend = 0, abierta = 0, completa = 0;
  inv.forEach(function (x) {
    if (x.estado === 'completada') completa++;
    else if (x.estado === 'abierta') abierta++;
    else pend++;
  });
  const resp = leerRespuestas_();
  let lineas = 'Invitaciones: ' + inv.length +
    '\n· Pendientes: ' + pend + '  · Abiertas: ' + abierta + '  · Completadas: ' + completa +
    '\n\nEvaluaciones guardadas: ' + resp.length + '\n';
  jefes_().forEach(function (j) {
    const notas = resp.filter(function (r) { return r.jefe === j; }).map(function (r) { return r.nota; });
    if (notas.length) {
      const prom = Math.round(notas.reduce(function (a, b) { return a + b; }, 0) / notas.length * 10) / 10;
      lineas += '\n· ' + j + ': ' + notas.length + ' evaluaciones, promedio ' + prom + '/100 (' + nivel_(prom) + ')';
    }
  });
  SpreadsheetApp.getUi().alert(lineas);
}
