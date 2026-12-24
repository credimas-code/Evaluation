/** ═══════════════════════════════════════════════════════════════════════
 *  EVALUACIÓN DE JEFES DE ÁREA · COAC Credimás
 *  ─────────────────────────────────────────────────────────────────────
 *  ESTE CÓDIGO NO SE SUBE A GITHUB. Se pega en Apps Script DENTRO de su
 *  hoja de cálculo (Extensiones → Apps Script). Junto con él se crea un
 *  archivo HTML llamado «Admin» (el panel de administración).
 *
 *  · La HOJA DE CÁLCULO es la base de datos (pestañas Invitaciones,
 *    Respuestas, Resultados, Preguntas, Detalle y Config).
 *  · La página de los participantes está en GitHub Pages (index.html).
 *  · El PANEL DE ADMINISTRACIÓN es la página Admin.html de su GitHub.
 *    También funciona SU-URL/exec?page=admin como copia.
 *  · Su Gmail envía las invitaciones (100 correos/día en cuenta gratis).
 *
 *  CALIFICACIÓN: sobre 10. Aprueba con 7 o más.
 *
 *  REGISTRO: la evaluación es CONFIDENCIAL, no anónima. Cada respuesta
 *  se guarda con el correo y la fecha de quien calificó.
 *  ═══════════════════════════════════════════════════════════════════ */

/* ════════ 1. CONFIGURACIÓN — edite solo este bloque ════════ */
const CONFIG = {
  SITIO_PREDETERMINADO: 'https://credimas-code.github.io/Evaluation/',
  // Clave inicial del panel. Cámbiela desde el panel (Ajustes) al entrar.
  CLAVE_INICIAL_ADMIN: 'Credimas2026*',
  NOMBRE_REMITENTE: 'COAC Credimás',
  ZONA_HORARIA: 'America/Guayaquil',
  // Preguntas: Parte A 7 + Parte B 7 + Parte C 6 = 20.
  NUM_PREGUNTAS: 20,
  NOTA_MINIMA: 7,
  JEFES_INICIALES: [
    'Ruth Sanchez',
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
const H_RES = 'Resultados';
const H_CFG = 'Config';
const H_PREG = 'Preguntas';
const H_DET = 'Detalle';
const COLS_INV = ['Correo', 'Token', 'Estado', 'Enviado_el', 'Abierto_el', 'Completado_el'];
const COLS_RESP = ['Fecha', 'Jefe']
  .concat(rango_(1, CONFIG.NUM_PREGUNTAS).map(function (i) { return 'P' + i; }))
  .concat(['Nota (0-10)', 'Nivel', 'Comentario general', 'Sugerencias', 'Correo']);
const COLS_RES = ['Jefe', 'Evaluaciones', 'Promedio (0-10)', 'Resultado'];
const COLS_PREG = ['Código', 'Pregunta', '1', '2', '3', '4', '5'];
const COLS_DET = ['Fecha', 'Correo', 'Jefe', 'Código', 'Pregunta', 'Valor', 'Respuesta', 'Sugerencia'];
/* Leyenda para leer «Respuestas»:
   P1–P7   Parte A (frecuencia: 1=Nunca … 5=Siempre)
   P8–P14  Parte B (calificación: 1=Malo, 3=Regular, 5=Bueno)
   P15–P20 Parte C (situaciones, de mejor a peor) */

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

/* Convierte celdas a texto estable. */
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
  hoja_(H_RES, COLS_RES);
  const c = leerConfig_();
  if (!c.jefes) escribirConfig_('jefes', JSON.stringify(CONFIG.JEFES_INICIALES));
  if (!c.cerrada) escribirConfig_('cerrada', 'no');
  if (!c.url_sitio) escribirConfig_('url_sitio', CONFIG.SITIO_PREDETERMINADO);
  if (!c.admin_hash) escribirConfig_('admin_hash', hashClave_(CONFIG.CLAVE_INICIAL_ADMIN));
  actualizarResultados();
  generarDetalle();
  return 'Listo: pestañas preparadas.';
}

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Encuesta Credimás')
    .addItem('① Preparar la hoja', 'configurar')
    .addItem('② Completar tokens faltantes', 'completarTokens')
    .addItem('③ Resumen de avance', 'mostrarResumen')
    .addItem('④ Actualizar resultados', 'actualizarResultados')
    .addItem('⑤ Generar detalle de respuestas', 'generarDetalle')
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
    '4) Pegue esa URL en el archivo app.js y en Admin.html de GitHub.\n' +
    '5) Panel de administración: SU-SITIO/Admin.html\n' +
    '6) En el panel cree las invitaciones y envíelas por correo.\n\n' +
    'Los promedios sobre 10 quedan en la pestaña «Resultados».\n' +
    'Las respuestas pregunta por pregunta quedan en «Detalle».');
}

function leerConfig_() {
  const h = hoja_(H_CFG, ['Clave', 'Valor']);
  const vals = h.getDataRange().getValues();
  const c = { url_sitio: '', cerrada: '', jefes: '', admin_hash: '', admin_fallos: '0', admin_bloqueo: '0' };
  for (let i = 1; i < vals.length; i++) {
    const k = String(vals[i][0]);
    if (Object.prototype.hasOwnProperty.call(c, k)) c[k] = comoTexto_(vals[i][1]);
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

/* ════════ 4. Utilidades y cálculo de notas ════════ */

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

function redondear_(n) { return Math.round(n * 100) / 100; }

function promedio_(lista) {
  if (!lista.length) return null;
  return redondear_(lista.reduce(function (a, b) { return a + b; }, 0) / lista.length);
}

/* Nota sobre 10: promedio de las respuestas (1 a 5) × 2. */
function notaSobre10_(puntos) {
  const v = puntos.map(Number).filter(function (p) { return p > 0; });
  if (!v.length) return 0;
  return redondear_(v.reduce(function (a, b) { return a + b; }, 0) / v.length * 2);
}

function nivel_(nota) {
  return nota >= CONFIG.NOTA_MINIMA ? 'Aprobado' : 'Reprobado';
}

/* Pestaña «Resultados»: promedio final de cada jefe. */
function actualizarResultados() {
  const h = hoja_(H_RES, COLS_RES);
  const lista = resumenPorJefe_(leerRespuestas_(), jefes_()).porJefe;
  if (h.getLastRow() > 1) h.getRange(2, 1, h.getLastRow() - 1, COLS_RES.length).clear();
  lista.forEach(function (x, i) {
    const r = h.getRange(i + 2, 1, 1, COLS_RES.length);
    r.setValues([[x.jefe, x.n, x.prom === null ? '' : x.prom, x.nivel || 'Sin evaluaciones']]);
    if (x.nivel === 'Reprobado') r.setBackground('#d93025').setFontColor('#ffffff');
    if (x.nivel === 'Aprobado') r.setBackground('#d9ead3');
  });
}

/* Textos iguales a los de app.js. Columnas: código, pregunta y la
   respuesta que corresponde a cada valor del 1 al 5. */
function textosPreguntas_() {
  const F = ['Nunca', 'Casi nunca', 'A veces', 'Casi siempre', 'Siempre'];
  const B = ['Malo', '', 'Regular', '', 'Bueno'];
  /* a = 5, b = 4, c = 2, d = 1 puntos */
  const M = function (a, b, c, d) { return [d, c, '', b, a]; };
  const lista = [
    ['¿Saluda de manera cordial y respetuosa?', F],
    ['¿Escucha con atención, sin interrumpir?', F],
    ['¿Se muestra dispuesto a ayudar cuando se le pide apoyo?', F],
    ['¿Responde las inquietudes con paciencia?', F],
    ['¿Explica las cosas de forma clara y fácil de entender?', F],
    ['¿Orienta con buena voluntad, aunque el tema no sea de su área?', F],
    ['¿Cumple o da seguimiento a lo que se le solicita?', F],
    ['La amabilidad al atender', B],
    ['El tono de voz y la forma de expresarse', B],
    ['El interés por entender la situación de los demás', B],
    ['La calma y el respeto en momentos de presión', B],
    ['La colaboración para resolver problemas entre áreas', B],
    ['La actitud ante opiniones o sugerencias', B],
    ['El respeto hacia el trabajo de los demás', B],
    ['Cuando usted se acerca con un problema:', M('Escucha y busca una solución', 'Escucha e indica a quién acudir', 'Escucha, pero no da respuesta', 'No presta atención')],
    ['Cuando está ocupado y usted lo necesita:', M('Atiende enseguida con buena actitud', 'Pide esperar e indica cuándo atenderá', 'Atiende con apuro o molestia', 'Ignora la solicitud')],
    ['El tiempo que tarda en responder su solicitud suele ser:', M('Muy rápido', 'Razonable', 'Demorado', 'No responde')],
    ['Mientras lo atiende:', M('Le da toda su atención', 'Lo atiende bien, con pocas distracciones', 'Se distrae con frecuencia', 'Casi no lo mira ni lo escucha')],
    ['Cuando usted no está de acuerdo:', M('Dialoga con respeto y busca un acuerdo', 'Escucha, aunque mantiene su postura', 'Se muestra molesto', 'Responde de forma irrespetuosa')],
    ['Después de ser atendido, usted se siente:', M('Muy bien atendido y valorado', 'Bien atendido', 'Poco atendido', 'Incómodo o maltratado')]
  ];
  return lista.map(function (q, i) { return ['P' + (i + 1), q[0]].concat(q[1]); });
}

/* Pestaña «Detalle»: una fila por cada pregunta respondida. */
function generarDetalle() {
  const n = CONFIG.NUM_PREGUNTAS;

  /* Pestaña «Preguntas»: se llena sola si no tiene textos. */
  const hp = hoja_(H_PREG, COLS_PREG);
  if (hp.getLastRow() < 2 || !String(hp.getRange(2, 2).getValue()).trim()) {
    const textos = textosPreguntas_();
    hp.getRange(2, 1, textos.length, COLS_PREG.length).setValues(textos);
  }

  const preguntas = {};
  hp.getDataRange().getValues().slice(1).forEach(function (f) {
    preguntas[String(f[0]).trim()] = { texto: f[1], opciones: f.slice(2, 7) };
  });

  const filas = [];
  leerRespuestas_().forEach(function (r) {
    const notas = {};
    r.sugerencias.split(/\n(?=P\d+: )/).forEach(function (s) {
      const m = s.match(/^(P\d+): ([\s\S]*)$/);
      if (m) notas[m[1]] = /^[=+\-@]/.test(m[2]) ? "'" + m[2] : m[2];
    });
    r.puntos.forEach(function (valor, i) {
      const cod = 'P' + (i + 1);
      const p = preguntas[cod] || { texto: '', opciones: [] };
      filas.push([r.fecha, r.correo, r.jefe, cod, p.texto, valor,
        p.opciones[valor - 1] || '', notas[cod] || '']);
    });
  });

  const hd = hoja_(H_DET, COLS_DET);
  if (hd.getLastRow() > 1) hd.getRange(2, 1, hd.getLastRow() - 1, COLS_DET.length).clearContent();
  if (filas.length) hd.getRange(2, 1, filas.length, COLS_DET.length).setValues(filas);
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

/* Lee «Respuestas», incluido el correo de quien calificó. */
function leerRespuestas_() {
  const h = hoja_(H_RESP, COLS_RESP);
  const vals = h.getDataRange().getValues();
  const out = [];
  const n = CONFIG.NUM_PREGUNTAS;
  for (let i = 1; i < vals.length; i++) {
    const f = vals[i];
    if (!comoTexto_(f[0]) && !comoTexto_(f[1])) continue;
    const puntos = f.slice(2, 2 + n).map(Number);
    const nota = notaSobre10_(puntos);
    out.push({
      fecha: comoTexto_(f[0]),
      jefe: comoTexto_(f[1]),
      puntos: puntos,
      nota: nota,
      nivel: nivel_(nota),
      comentario: comoTexto_(f[4 + n]),
      sugerencias: comoTexto_(f[5 + n]),
      correo: comoTexto_(f[6 + n])
    });
  }
  return out;
}

function resumenPorJefe_(respuestas, listaJefes) {
  const todas = [];
  const res = listaJefes.map(function (jefe) {
    const notas = respuestas.filter(function (r) { return r.jefe === jefe; })
      .map(function (r) { return r.nota; });
    notas.forEach(function (x) { todas.push(x); });
    const prom = promedio_(notas);
    return { jefe: jefe, n: notas.length, prom: prom, nivel: prom === null ? '' : nivel_(prom) };
  });
  const fuera = respuestas.filter(function (r) { return listaJefes.indexOf(r.jefe) < 0; }).length;
  return { porJefe: res, evaluaciones: respuestas.length, promGlobal: promedio_(todas), fueraDeLista: fuera };
}

/* ════════ 6. Servidor web ════════ */

function doGet(e) {
  const p = (e && e.parameter) || {};
  if (p.page === 'admin') {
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
  return json_({ ok: true, estado: estado, jefes: jefes_() });
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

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

/* Valida el enlace personal. Devuelve: ok | invalido | completada | cerrada. */
function procesarToken_(token) {
  if (!/^[a-f0-9]{32}$/.test(token)) return 'invalido';
  return conLock_(function () {
    const f = leerInvitaciones_().find(function (x) { return x.token === token; });
    if (!f) return 'invalido';
    if (f.estado === 'completada') return 'completada';
    if (leerConfig_().cerrada === 'si') return 'cerrada';
    if (f.estado === 'pendiente') hoja_(H_INV, COLS_INV).getRange(f.fila, 3).setValue('abierta');
    return 'ok';
  });
}

/* Guarda UNA calificación con el correo de quien calificó. */
function apiGuardar_(d) {
  return conLock_(function () {
    const token = String(d.token || '').trim().toLowerCase();
    const f = leerInvitaciones_().find(function (x) { return x.token === token; });
    if (!f) return { ok: false, error: 'Enlace no válido.' };
    if (f.estado === 'completada') return { ok: false, error: 'Esta encuesta ya fue completada.' };
    if (leerConfig_().cerrada === 'si') return { ok: false, error: 'La encuesta está cerrada. Comuníquese con el responsable.' };

    const jefe = recortar_(d.jefe, 120);
    if (!jefe || jefes_().indexOf(jefe) < 0) return { ok: false, error: 'Jefe de área no reconocido.' };

    if (leerRespuestas_().some(function (r) { return r.correo === f.correo && r.jefe === jefe; })) {
      return { ok: false, error: 'Usted ya calificó a este jefe.' };
    }

    if (!d.puntos || d.puntos.length !== CONFIG.NUM_PREGUNTAS) {
      return { ok: false, error: 'Las respuestas están incompletas. Intente de nuevo.' };
    }
    const limpio = d.puntos.map(function (v) { return Math.round(Number(v)); });
    if (!limpio.every(function (v) { return v >= 1 && v <= 5; })) {
      return { ok: false, error: 'Debe responder todas las preguntas.' };
    }

    const sugerencias = [];
    for (let i = 0; i < CONFIG.NUM_PREGUNTAS; i++) {
      const t = recortar_(d.notas && d.notas[i], 500);
      if (t) sugerencias.push('P' + (i + 1) + ': ' + t);
    }
    /* El apóstrofo evita que un texto se ejecute como fórmula. */
    const seguro = function (t) { return /^[=+\-@]/.test(t) ? "'" + t : t; };
    const comentario = seguro(recortar_(d.general, 800));
    const nota = notaSobre10_(limpio);

    const hr = hoja_(H_RESP, COLS_RESP);
    hr.appendRow([ahora_(), jefe].concat(limpio, [nota, nivel_(nota), comentario, sugerencias.join('\n'), f.correo]));
    const pos = hr.getLastRow();
    if (nota < CONFIG.NOTA_MINIMA) {
      hr.getRange(pos, 3 + CONFIG.NUM_PREGUNTAS, 1, 2).setBackground('#d93025').setFontColor('#ffffff');
    }

    if (f.estado === 'pendiente') hoja_(H_INV, COLS_INV).getRange(f.fila, 3).setValue('abierta');
    actualizarResultados();
    /* Si falla el detalle, la respuesta ya quedó guardada. */
    try { generarDetalle(); } catch (e) { console.error(e); }
    return { ok: true };
  });
}

/* Cierra el enlace personal al terminar. */
function apiTerminar_(d) {
  return conLock_(function () {
    const token = String(d.token || '').trim().toLowerCase();
    const f = leerInvitaciones_().find(function (x) { return x.token === token; });
    if (!f) return { ok: false, error: 'Enlace no válido.' };
    hoja_(H_INV, COLS_INV).getRange(f.fila, 3).setValue('completada');
    hoja_(H_INV, COLS_INV).getRange(f.fila, 6).setValue(ahora_());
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

/* Crea enlaces personales a partir de una lista de correos pegada. */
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

/* Elimina invitaciones (las respuestas guardadas permanecen). */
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
      actualizarResultados();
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

/* CSV para Excel en español (UTF-8 con BOM, separado por «;»). */
function csvDeRespuestas_() {
  const lineas = [filaCsv_(COLS_RESP)];
  leerRespuestas_().forEach(function (r) {
    const notaCsv = String(r.nota).replace('.', ',');
    lineas.push(filaCsv_([r.fecha, r.jefe].concat(r.puntos, [notaCsv, r.nivel, r.comentario, r.sugerencias, r.correo])));
  });
  return '\uFEFF' + lineas.join('\r\n');
}

function adminExportar(clave) {
  return conAdmin_(clave, function () {
    return { ok: true, csv: csvDeRespuestas_() };
  });
}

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
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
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
    + '<p style="margin:0 0 18px;">La encuesta toma <strong>unos 10 minutos</strong> y puede responderla desde el celular o la computadora. Sus respuestas son <strong>confidenciales, pero no anónimas</strong>: quedan registradas con su correo y solo deben verlas las personas autorizadas.</p>'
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
  resumenPorJefe_(resp, jefes_()).porJefe.forEach(function (x) {
    if (x.n) lineas += '\n· ' + x.jefe + ': ' + x.n + ' evaluaciones, promedio ' + x.prom + '/10 (' + x.nivel + ')';
  });
  SpreadsheetApp.getUi().alert(lineas);
}