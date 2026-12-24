/** ═══════════════════════════════════════════════════════════════════════
 *  EVALUACIÓN DE JEFES DE ÁREA · COAC Credimás
 *  ─────────────────────────────────────────────────────────────────────
 *  ESTE CÓDIGO NO SE SUBE A GITHUB.
 *  Se pega DENTRO de su hoja de cálculo: Extensiones → Apps Script.
 *  Así queda conectado automáticamente a ESA hoja, que será la base de
 *  datos. La página web (GitHub) lo llama como servidor.
 *
 *  ANONIMATO (importante):
 *   · Pestaña «Invitaciones»: correo + enlace personal + estado. Sirve
 *     para saber quién participó y a quién recordarle.
 *   · Pestaña «Respuestas»: SOLO respuestas. Sin correo, sin token,
 *     sin fecha de apertura. Nadie puede unir una respuesta con una
 *     persona, ni siquiera quien administre la hoja.
 *
 *  INSTALACIÓN (resumen; detalle en LEEME.md):
 *   1) Pegue este código en Apps Script dentro de su hoja y guarde.
 *   2) Revise el bloque CONFIG de abajo (lista de jefes).
 *   3) Ejecute una vez «configurar» y autorice los permisos.
 *   4) Implementar → Nueva implementación → Aplicación web
 *      (Ejecutar como: Yo · Acceso: Cualquier persona) → copie la URL.
 *   5) Pegue esa URL en el archivo app.js de GitHub.
 *  ═══════════════════════════════════════════════════════════════════ */

/* ════════ 1. CONFIGURACIÓN — edite solo este bloque ════════ */
const CONFIG = {
  // Nombre que aparecerá como remitente de los correos.
  NOMBRE_REMITENTE: 'COAC Credimás',
  // Zona horaria para las fechas registradas.
  ZONA_HORARIA: 'America/Guayaquil',
  // Número total de preguntas (Parte A 7 + Parte B 7 + Parte C 6) y
  // mínimo de preguntas sin «No sé» para aceptar una calificación.
  NUM_PREGUNTAS: 20,
  MIN_REALES: 10,
  // Lista de jefes de área a calificar. Después puede cambiarla desde
  // el menú «Encuesta Credimás» en la hoja, sin tocar este código.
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

/* Crea (una sola vez) las tres pestañas con sus cabeceras. */
function configurar() {
  try { ss_().setSpreadsheetTimeZone(CONFIG.ZONA_HORARIA); } catch (e) { }
  hoja_(H_CFG, ['Clave', 'Valor']);
  hoja_(H_INV, COLS_INV);
  hoja_(H_RESP, COLS_RESP);
  const c = leerConfig_();
  if (!c.jefes) escribirConfig_('jefes', JSON.stringify(CONFIG.JEFES_INICIALES));
  if (!c.cerrada) escribirConfig_('cerrada', 'no');
  return 'Listo: las pestañas «Invitaciones», «Respuestas» y «Config» están creadas.';
}

/* Menú dentro de la hoja de cálculo. */
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Encuesta Credimás')
    .addItem('① Preparar la hoja', 'configurar')
    .addItem('② Poner URL de la página (GitHub)', 'definirUrlSitio')
    .addItem('③ Crear invitaciones (pegar correos)', 'crearInvitaciones')
    .addItem('④ Completar tokens faltantes', 'completarTokens')
    .addItem('⑤ Enviar invitaciones', 'enviarInvitaciones')
    .addItem('⑥ Recordatorio a pendientes', 'enviarRecordatorio')
    .addItem('⑦ Abrir / Cerrar la encuesta', 'alternarCerrada')
    .addItem('⑧ Resumen de avance', 'mostrarResumen')
    .addSeparator()
    .addItem('Instrucciones', 'mostrarInstrucciones')
    .addToUi();
}

function mostrarInstrucciones() {
  SpreadsheetApp.getUi().alert(
    'Encuesta Credimás — pasos rápidos\n\n' +
    '1) Revise la lista de jefes en el bloque CONFIG del código.\n' +
    '2) Ejecute «① Preparar la hoja» (crea las pestañas).\n' +
    '3) Implementar → Nueva implementación → Aplicación web\n' +
    '   (Ejecutar como: Yo · Acceso: Cualquier persona) → copie la URL.\n' +
    '4) Pegue esa URL en el archivo app.js de GitHub (paso 3 del LEEME).\n' +
    '5) Publique su página en GitHub y pegue aquí su dirección con\n' +
    '   «② Poner URL de la página».\n' +
    '6) Cree las invitaciones: escriba los correos en la pestaña\n' +
    '   «Invitaciones» (el token sale solo) o use «③ Crear\n' +
    '   invitaciones». Luego «⑤ Enviar invitaciones».\n\n' +
    'Las respuestas anónimas quedan en la pestaña «Respuestas».');
}

function leerConfig_() {
  const h = hoja_(H_CFG, ['Clave', 'Valor']);
  const vals = h.getDataRange().getValues();
  const c = { url_sitio: '', cerrada: '', jefes: '' };
  for (let i = 1; i < vals.length; i++) {
    const k = String(vals[i][0]);
    const v = comoTexto_(vals[i][1]);
    if (k === 'url_sitio') c.url_sitio = v;
    if (k === 'cerrada') c.cerrada = v;
    if (k === 'jefes') c.jefes = v;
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

function urlSitio_() {
  return String(leerConfig_().url_sitio || '').replace(/\/+$/, '');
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

/* ════════ 6. Servidor para la página web (GitHub) ════════ */

/* GET: comprobar el enlace personal. Devuelve estado + lista de jefes. */
function doGet(e) {
  const p = (e && e.parameter) || {};
  const token = String(p.t || '').trim().toLowerCase();
  const estado = (p.accion === 'verificar') ? procesarToken_(token) : 'invalido';
  return json_({ ok: true, estado: estado, jefes: jefes_(), min: CONFIG.MIN_REALES });
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/* Valida el enlace y marca «abierta» en el primer ingreso.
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

/* POST: guardar o terminar. El cuerpo llega como texto JSON. */
function doPost(e) {
  let d = {};
  try { d = JSON.parse((e && e.postData && e.postData.contents) || '{}'); }
  catch (err) { d = {}; }
  const accion = String(d.accion || '');
  if (accion === 'guardar') return json_(apiGuardar_(d));
  if (accion === 'terminar') return json_(apiTerminar_(d));
  return json_({ ok: false, error: 'Acción no reconocida.' });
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

/* ════════ 7. Funciones del menú de la hoja ════════ */

function definirUrlSitio() {
  const ui = SpreadsheetApp.getUi();
  const r = ui.prompt('Pegue la dirección de su página publicada en GitHub\n(por ejemplo: https://su-usuario.github.io/encuesta-credimas/)');
  if (r.getSelectedButton() !== ui.Button.OK) return;
  const url = recortar_(r.getText(), 300);
  if (!/^https:\/\/.+/.test(url)) { ui.alert('La dirección debe empezar por https://'); return }
  escribirConfig_('url_sitio', url.replace(/\/+$/, ''));
  ui.alert('Guardado. Los correos de invitación usarán esa dirección.');
}

function crearInvitaciones() {
  const ui = SpreadsheetApp.getUi();
  const r = ui.prompt('Pegue los correos de las personas invitadas,\nseparados por coma, espacio o línea nueva:');
  if (r.getSelectedButton() !== ui.Button.OK) return;
  const res = conLock_(function () {
    const partes = String(r.getText() || '').split(/[\s,;]+/)
      .map(function (s) { return s.trim().toLowerCase(); }).filter(Boolean);
    const invalidas = [], duplicadas = [];
    let creadas = 0, completadas = 0;
    const existentes = {};
    leerInvitaciones_().forEach(function (x) { existentes[x.correo] = x; });
    const h = hoja_(H_INV, COLS_INV);
    partes.forEach(function (c) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(c)) { invalidas.push(c); return }
      const ex = existentes[c];
      if (ex) {
        if (ex.token) { duplicadas.push(c); return }
        /* El correo estaba escrito a mano y le falta el token: completarlo. */
        h.getRange(ex.fila, 2).setValue(nuevoToken_());
        h.getRange(ex.fila, 3).setValue('pendiente');
        existentes[c] = { correo: c, token: 'nuevo', fila: ex.fila };
        completadas++;
        return;
      }
      existentes[c] = { correo: c, token: 'nuevo' };
      h.appendRow([c, nuevoToken_(), 'pendiente', '', '', '']);
      creadas++;
    });
    return { creadas: creadas, completadas: completadas, invalidas: invalidas, duplicadas: duplicadas };
  });
  ui.alert('Nuevas invitaciones: ' + res.creadas +
    (res.completadas ? '\nCorreos ya escritos que recibieron su token: ' + res.completadas : '') +
    (res.duplicadas.length ? '\nYa tenían token: ' + res.duplicadas.join(', ') : '') +
    (res.invalidas.length ? '\nCorreos no válidos: ' + res.invalidas.join(', ') : ''));
}

/* Genera el token a los correos que se escribieron a mano en la pestaña
   «Invitaciones» y aún no lo tienen. Útil si usted pega correos directo
   en la hoja. */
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

/* Al escribir o pegar correos directamente en la columna «Correo» de la
   pestaña «Invitaciones», el token y el estado se generan solos. */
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

function enviarInvitaciones() { enviarCorreos_(false); }

function enviarRecordatorio() { enviarCorreos_(true); }

function enviarCorreos_(esRecordatorio) {
  const ui = SpreadsheetApp.getUi();
  if (!urlSitio_()) { ui.alert('Ponga primero la dirección de su página (menú ②).'); return }
  const inv = leerInvitaciones_();
  const destino = inv.filter(function (x) {
    if (x.estado === 'completada') return false;
    if (esRecordatorio) return !!x.enviado;      // ya invitados, aún no terminan
    return !x.enviado;                            // nunca invitados
  });
  if (!destino.length) {
    ui.alert(esRecordatorio ? 'No hay pendientes a quienes recordar.'
      : 'No hay invitaciones nuevas por enviar (use el menú ③).');
    return;
  }
  if (MailApp.getRemainingDailyQuota() < destino.length) {
    ui.alert('Su cuota de Gmail hoy es menor que la cantidad de correos (' +
      MailApp.getRemainingDailyQuota() + ' disponibles). Envíe en partes.');
    return;
  }
  let enviados = 0;
  const errores = [];
  const h = hoja_(H_INV, COLS_INV);
  destino.forEach(function (f) {
    try {
      MailApp.sendEmail({
        to: f.correo,
        subject: esRecordatorio ? CONFIG.ASUNTO_RECORDATORIO : CONFIG.ASUNTO_INVITACION,
        htmlBody: plantillaCorreo_(urlSitio_() + '?t=' + f.token, esRecordatorio),
        name: CONFIG.NOMBRE_REMITENTE
      });
      h.getRange(f.fila, 4).setValue(ahora_());
      enviados++;
    } catch (err) { errores.push(f.correo + ': ' + err); }
  });
  ui.alert('Correos enviados: ' + enviados + (errores.length ? '\nErrores:\n' + errores.join('\n') : ''));
}

function alternarCerrada() {
  const ui = SpreadsheetApp.getUi();
  const c = leerConfig_();
  const cerrada = c.cerrada === 'si';
  if (cerrada) {
    escribirConfig_('cerrada', 'no');
    ui.alert('La encuesta está ABIERTA. Los enlaces personales vuelven a funcionar.');
  } else {
    const r = ui.alert('Cerrar la encuesta ahora?', ui.ButtonSet.YES_NO);
    if (r !== ui.Button.YES) return;
    escribirConfig_('cerrada', 'si');
    ui.alert('La encuesta está CERRADA. Ningún enlace aceptará respuestas hasta que la abra con este mismo menú.');
  }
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

/* ════════ 8. Plantilla de correo ════════ */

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
