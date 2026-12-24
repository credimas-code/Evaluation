/* ═══════════════════════════════════════════════════════════════════
   Evaluación de jefes de área · COAC Credimás
   Página para GitHub Pages · la base de datos es su hoja de Google.

   ANONIMATO: el token del enlace solo comprueba que usted fue invitado
   y que ya participó; las respuestas se guardan por separado, sin
   correo ni token. Nadie puede unir una respuesta con una persona.
   ═══════════════════════════════════════════════════════════════════ */

/* ── ÚNICO DATO A CONFIGURAR ─────────────────────────────────────────
   Pegue aquí, entre las comillas, la URL que Google le da al publicar
   la aplicación web (termina en /exec). Ver paso 3 del LEEME.md.      */
const URL_GOOGLE = "https://script.google.com/macros/s/AKfycbzwL9HRph-JaakQSQ1ILdWy5ucxHmOMLdoFfAA_pr8r2KYxqYjLHR0U06LLBXH7ve70/exec";
/* ──────────────────────────────────────────────────────────────────── */

const F = [["Nunca", 1], ["Casi nunca", 2], ["A veces", 3], ["Casi siempre", 4], ["Siempre", 5]];
const B = [["Malo", 1], ["Regular", 3], ["Bueno", 5]];
const M = (a, b, c, d) => [[a, 5], [b, 4], [c, 2], [d, 1]];
const Q = [
  ...["¿Saluda de manera cordial y respetuosa?", "¿Escucha con atención, sin interrumpir?", "¿Se muestra dispuesto a ayudar cuando se le pide apoyo?", "¿Responde las inquietudes con paciencia?", "¿Explica las cosas de forma clara y fácil de entender?", "¿Orienta con buena voluntad, aunque el tema no sea de su área?", "¿Cumple o da seguimiento a lo que se le solicita?"].map(t => [t, F]),
  ...["La amabilidad al atender", "El tono de voz y la forma de expresarse", "El interés por entender la situación de los demás", "La calma y el respeto en momentos de presión", "La colaboración para resolver problemas entre áreas", "La actitud ante opiniones o sugerencias", "El respeto hacia el trabajo de los demás"].map(t => [t, B]),
  ["Cuando usted se acerca con un problema:", M("Escucha y busca una solución", "Escucha e indica a quién acudir", "Escucha, pero no da respuesta", "No presta atención")],
  ["Cuando está ocupado y usted lo necesita:", M("Atiende enseguida con buena actitud", "Pide esperar e indica cuándo atenderá", "Atiende con apuro o molestia", "Ignora la solicitud")],
  ["El tiempo que tarda en responder su solicitud suele ser:", M("Muy rápido", "Razonable", "Demorado", "No responde")],
  ["Mientras lo atiende:", M("Le da toda su atención", "Lo atiende bien, con pocas distracciones", "Se distrae con frecuencia", "Casi no lo mira ni lo escucha")],
  ["Cuando usted no está de acuerdo:", M("Dialoga con respeto y busca un acuerdo", "Escucha, aunque mantiene su postura", "Se muestra molesto", "Responde de forma irrespetuosa")],
  ["Después de ser atendido, usted se siente:", M("Muy bien atendido y valorado", "Bien atendido", "Poco atendido", "Incómodo o maltratado")]];
const PARTES = { 0: "Parte A: frecuencia", 7: "Parte B: calificación del trato", 14: "Parte C: situaciones" };

const app = document.getElementById("app");
const TOKEN = new URLSearchParams(location.search).get("t") || "";
let JEFES = [];
let MIN_REALES = 10;

function leerLS(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch (e) { return d } }
function guardarLS(k, v) { try { localStorage.setItem(k, JSON.stringify(v)) } catch (e) { } }
function el(tag, props = {}, ...hijos) { const n = Object.assign(document.createElement(tag), props); n.append(...hijos.filter(Boolean)); return n }
function pintar(...n) { app.replaceChildren(...n); scrollTo(0, 0) }

/* POST sin cabeceras personalizadas: evita el bloqueo entre dominios. */
async function api(cuerpo) {
  const r = await fetch(URL_GOOGLE, { method: "POST", body: JSON.stringify(cuerpo) });
  return await r.json();
}

function pantalla(titulo, texto) {
  pintar(el("div", { className: "card" }, el("strong", { textContent: titulo }), el("p", { textContent: texto })));
}

async function arranque() {
  if (!URL_GOOGLE) { pantalla("Página sin configurar", "Falta pegar la URL de Google en el archivo app.js. Ver el paso 3 del LEEME.md."); return }
  if (!TOKEN) { pantalla("Enlace no válido.", "Abra el enlace completo, tal como llegó a su correo, o comuníquese con el responsable de la encuesta."); return }
  pantalla("Verificando su enlace…");
  try {
    const r = await fetch(URL_GOOGLE + "?accion=verificar&t=" + encodeURIComponent(TOKEN));
    const j = await r.json();
    if (!j.ok) throw new Error();
    if (j.estado === "completada") { pantalla("Esta encuesta ya fue completada.", "Agradecemos su participación. Si cree que esto es un error, comuníquese con el responsable de la encuesta."); return }
    if (j.estado === "cerrada") { pantalla("La encuesta está cerrada.", "El período de respuestas finalizó. Comuníquese con el responsable de la encuesta si cree que esto es un error."); return }
    if (j.estado !== "ok") { pantalla("Enlace no válido.", "El enlace que abrió no corresponde a ninguna encuesta activa. Verifique que abrió el enlace completo, tal como llegó a su correo, o comuníquese con el responsable de la encuesta."); return }
    JEFES = j.jefes || []; MIN_REALES = j.min || 10;
    if (!JEFES.length) { pantalla("Encuesta sin preparar.", "La lista de jefes de área está vacía. Comuníquese con el responsable de la encuesta."); return }
    inicio();
  } catch (e) {
    pantalla("No se pudo conectar con el servidor.", "Revise su conexión a internet e intente de nuevo. Si el problema continúa, comuníquese con el responsable de la encuesta.");
  }
}

function inicio(msg) {
  const hechos = new Set(leerLS("cm_hechos_" + TOKEN, []));
  pintar(el("div", { className: "card" }, el("strong", { textContent: "Responda con toda sinceridad. Sus respuestas son anónimas." }),
    el("p", { textContent: "No se pide su nombre. Califique a cada jefe de área según el trato que usted ha recibido. Si algo no lo ha podido observar, marque «No sé»: no afecta la nota." })),
    msg ? el("div", { className: "card mejora", textContent: msg }) : "",
    el("h2", { textContent: `Elija a quién calificar (${hechos.size} de ${JEFES.length} listos)` }),
    ...JEFES.map(j => el("button", { className: "jefe", disabled: hechos.has(j), onclick: () => encuesta(j) }, el("span", { textContent: j }), el("span", { textContent: hechos.has(j) ? "✓ Calificado" : "Calificar" }))),
    el("div", { className: "fila" },
      el("button", { className: "main", textContent: "Terminé mis evaluaciones", onclick: () => terminar(hechos, () => inicio()) })));
}

async function terminar(hechos, alVolver) {
  if (hechos.size < JEFES.length && !confirm(`Ha calificado ${hechos.size} de ${JEFES.length} jefes. ¿Desea terminar de todos modos? Después de terminar no podrá volver a entrar.`)) return;
  pantalla("Cerrando la encuesta…");
  try {
    const j = await api({ accion: "terminar", token: TOKEN });
    if (j.ok) { localStorage.removeItem("cm_hechos_" + TOKEN); pantallaFinal(); return }
    pantalla(j.error || "No se pudo cerrar la encuesta. Revise su conexión e intente de nuevo.");
  } catch (e) {
    pantalla("No se pudo cerrar la encuesta. Revise su conexión e intente de nuevo.");
  }
  const b = el("button", { textContent: "Volver", onclick: alVolver });
  app.append(el("div", { className: "fila" }, b));
}

function pantallaFinal() {
  pintar(el("div", { className: "card" }, el("strong", { textContent: "¡Gracias por participar!" }),
    el("p", { textContent: "Sus evaluaciones quedaron registradas. Ya puede cerrar esta página." })));
}

function encuesta(jefe) {
  const bloques = [], resp = [], notas = [], tarjetas = [];
  Q.forEach(([texto, ops], i) => {
    const area = el("textarea", { rows: 3, maxLength: 500, placeholder: "Escriba su sugerencia (opcional)" });
    const caja = el("div", { className: "mejora", hidden: true }, el("label", {}, "¿En qué podría mejorar en este aspecto?", area));
    const min = Math.min(...ops.map(o => o[1]));
    const todas = [...ops, ["No sé", 0]];
    const card = el("fieldset", {}, el("legend", { textContent: `${i + 1}. ${texto}` }),
      el("div", { className: "ops" }, ...todas.map(([t, p]) => el("label", {}, el("input", { type: "radio", name: "q" + i, onchange: () => { resp[i] = p; caja.hidden = p !== min; borde.classList.remove("falta") } }), t))), caja);
    const borde = el("div", { className: "card" }, card);
    notas[i] = () => caja.hidden ? "" : area.value.trim();
    if (PARTES[i]) bloques.push(el("h2", { textContent: PARTES[i] }));
    bloques.push(borde);
    tarjetas[i] = borde;
  });
  const general = el("textarea", { rows: 3, maxLength: 800 });
  const aviso = el("p", { role: "alert" });
  const btnGuardar = el("button", { className: "main", textContent: "Guardar calificación" });
  const enviar = async () => {
    const faltan = Q.map((_, i) => i).filter(i => resp[i] === undefined);
    if (faltan.length) {
      faltan.forEach(i => tarjetas[i].classList.add("falta"));
      aviso.textContent = `Le faltan ${faltan.length} preguntas por responder.`;
      tarjetas[faltan[0]].scrollIntoView({ block: "center" }); return;
    }
    if (resp.filter(p => p > 0).length < MIN_REALES) { aviso.textContent = "Respondió «No sé» en demasiadas preguntas. Si casi no ha tratado con este jefe, pulse «Volver sin guardar»."; return }
    btnGuardar.disabled = true; btnGuardar.textContent = "Guardando…";
    try {
      const j = await api({ accion: "guardar", token: TOKEN, jefe, puntos: [...resp], notas: notas.map(f => f()), general: general.value.trim() });
      if (j.ok) {
        const hechos = new Set(leerLS("cm_hechos_" + TOKEN, []));
        hechos.add(jefe); guardarLS("cm_hechos_" + TOKEN, [...hechos]);
        if (hechos.size >= JEFES.length) { await terminar(hechos) }
        else { inicio(`Calificación de ${jefe} guardada.`) }
        return;
      }
      aviso.textContent = j.error || "No se pudo guardar. Intente de nuevo.";
    } catch (e) {
      aviso.textContent = "No se pudo conectar con el servidor. Revise su conexión e intente de nuevo.";
    }
    btnGuardar.disabled = false; btnGuardar.textContent = "Guardar calificación";
  };
  btnGuardar.onclick = enviar;
  pintar(el("h2", { textContent: "Está calificando a: " + jefe }), ...bloques,
    el("div", { className: "card" }, el("label", {}, "Comentario general (opcional)", general)), aviso,
    el("div", { className: "fila" }, btnGuardar, el("button", { textContent: "Volver sin guardar", onclick: () => inicio() })));
}

arranque();
