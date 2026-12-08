/* Fotos - base.js
   Estat, utilitats, avisos, feines, Activitat (barra lateral), visor de fotos i navegacio.

   La finestra parla amb Python a traves de window.pywebview.api (vegeu app/api.py).
   Tot el que triga es una "feina": es demana amb api.comenca() i se'n pregunta
   l'estat cada mig segon (vegeu feina()).

   El cami d'unes fotos:  Importar (targeta -> TOTES) -> Carpetes (triar; en acceptar, el logo) */
"use strict";

const S = {
  ini: null, vista: "inici",
  feinaAct: null, feines: {}, ordreFeines: [], actSel: null,
  imp: null,          // l'ultima analisi de la targeta (Importar)
  carp: null,         // la llista de carpetes (Carpetes)
  dins: null,         // la carpeta oberta per dins
};

const api = () => window.pywebview.api;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const h = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const ico = (n) => `<svg><use href="#i-${n}"/></svg>`;
const num = (n) => (n ?? 0).toLocaleString("ca-ES");
const mmss = (s) => (s && isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}` : "0:00");
const dorm = (ms) => new Promise((r) => setTimeout(r, ms));
const vista = () => $("#vista");
const q = (v) => h(JSON.stringify(v));
const nomDe = (p) => String(p || "").split(/[\\/]/).filter(Boolean).pop() || p;
const sep = () => (S.ini && S.ini.windows === false ? "/" : "\\");
const uneix = (...p) => p.filter(Boolean).join(sep());
const MESOS = ["gener", "febrer", "març", "abril", "maig", "juny", "juliol", "agost", "setembre", "octubre", "novembre", "desembre"];
const MESOS_C = ["gen", "febr", "març", "abr", "maig", "juny", "jul", "ag", "set", "oct", "nov", "des"];
function dataCurta(iso) {
  if (!iso) return "";
  const [a, m, d] = iso.split("-").map(Number);
  return `${d} ${MESOS_C[m - 1]} ${a}`;
}
function mida(b) {
  if (b >= 1e9) return (b / 1e9).toLocaleString("ca-ES", { maximumFractionDigits: 1 }) + " GB";
  if (b >= 1e6) return Math.round(b / 1e6).toLocaleString("ca-ES") + " MB";
  return Math.max(1, Math.round(b / 1e3)) + " kB";
}
const plural = (n, u, p) => `${num(n)} ${n === 1 ? u : p || (u.endsWith("a") ? u.slice(0, -1) + "es" : u + "s")}`;

/* ------------------------------------------------------------------ avisos */
function toast(text, tipus = "", enClicar = null) {
  const d = document.createElement("div");
  d.className = "toast " + tipus + (enClicar ? " clicable" : "");
  d.innerHTML = text;
  d.onclick = () => { if (enClicar) enClicar(); d.remove(); };
  $("#toasts").appendChild(d);
  setTimeout(() => d.remove(), tipus === "err" || enClicar ? 9000 : 4500);
}
function modal(html, { tanca = true, ample = false, classe = "" } = {}) {
  const c = $("#modal-caixa");
  c.innerHTML = html;
  c.className = "modal-caixa" + (ample ? " ample" : "") + (classe ? " " + classe : "");
  $("#modal").hidden = false;
  $("#modal").onclick = tanca ? (e) => { if (e.target.id === "modal") tancaModal(); } : null;
  return c;
}
function tancaModal() { $("#modal").hidden = true; $("#modal-caixa").innerHTML = ""; }
function pregunta(titol, text, botons) {
  return new Promise((res) => {
    const m = modal(`<h2>${titol}</h2><div class="suau">${text}</div>
      <div class="fila dreta mt2">${botons.map((b, i) => `<button class="btn ${b.cls || ""}" data-i="${i}">${b.text}</button>`).join("")}</div>`, { tanca: false });
    $$("button[data-i]", m).forEach((b) => (b.onclick = () => { tancaModal(); res(botons[+b.dataset.i].valor); }));
  });
}
const confirma = (titol, text, ok = "D'acord") => pregunta(titol, text, [{ text: "Cancel·lar", valor: false, cls: "fantasma" }, { text: ok, valor: true, cls: "prim" }]);

/* ------------------------------------------------------------------ feines */
const LLEUGERES = ["analitza", "carpetes", "pla_estructura"];
const teResultat = (e) => !!(e && e.resultat && ["fet", "aturada", "error"].includes(e.estat));

/* Engega una feina i en segueix l'estat. 'enParcial(acumulat, e)' es crida cada cop
   que arriba alguna cosa nova del resultat parcial; 'enProgres(e)' a cada volta. */
async function feina(tipus, params = {}, opts = {}) {
  const r = await api().comenca(tipus, params);
  if (!r || r.error) { toast(h(r ? r.error : "No s'ha pogut començar"), "err"); return null; }
  return segueixFeina(r, tipus, params, opts);
}
async function segueixFeina(r, tipus, params = {}, { silenci = false, enParcial = null, enProgres = null, estat = null } = {}) {
  const id = r.id;
  let desde = 0, ja = {};
  const log = [], acum = {};
  const principal = !LLEUGERES.includes(tipus);
  const R = { id, tipus, titol: params._titol || r.titol || tipus, params, log, parcial: acum, estat: estat || (r.en_cua ? "en_cua" : "corrent"), e: null };
  const repinta = (tot) => { if (S.vista !== "activitat") return; if (tot) VISTES.activitat(); else pintaLlistaFeines(); };
  if (principal) {
    S.feines[id] = R; S.ordreFeines.unshift(id);
    if (R.estat === "pausada") { /* una continuacio */ }
    else if (r.en_cua) toast(`${ico("activitat")} <b>A la cua:</b> ${h(R.titol)}<br><small>Començarà quan acabi «${h(r.davant)}».</small>`);
    else { comencaActivitat(R); S.actSel = id; }
    pintaWidget(); repinta(true);
  }
  for (;;) {
    await dorm(400);
    const e = await api().feina(id, desde, ja);
    if (!e) return null;
    R.e = e;
    log.push(...e.log);
    desde = e.log_n;
    const veig = () => S.vista === "activitat" && S.actSel === id;
    if (principal && ["en_cua", "pausada"].includes(e.estat) && R.estat !== e.estat) { R.estat = e.estat; pintaWidget(); repinta(false); }
    if (principal && ["en_cua", "pausada"].includes(R.estat) && e.estat === "corrent") {
      R.estat = "corrent"; comencaActivitat(R);
      if (!S.actSel || !S.feines[S.actSel] || S.feines[S.actSel].estat !== "corrent") S.actSel = id;
      pintaWidget(); repinta(true);
    }
    if (e.parcial) {
      const nou = Object.entries(e.parcial).some(([k, v]) => (Array.isArray(v) ? v.length : acum[k] !== v));
      for (const [k, v] of Object.entries(e.parcial)) { if (Array.isArray(v)) (acum[k] = acum[k] || []).push(...v); else acum[k] = v; }
      ja = e.parcial_n || ja;
      if (nou) {
        if (enParcial) { try { enParcial(acum, e); } catch (err) { console.error(err); } }
        if (principal && veig()) pintaResultat({ tipus, estat: "corrent", resultat: acum, params });
      }
    }
    if (enProgres) { try { enProgres(e); } catch (err) { console.error(err); } }
    if (principal && e.estat === "corrent") { pintaActivitat(e); if (S.vista === "activitat") pintaLlistaFeines(); }
    if (veig() && e.estat === "corrent") pintaConsola(log, e);
    if (!["corrent", "en_cua", "pausada"].includes(e.estat)) {
      e.logComplet = log;
      R.estat = e.estat;
      if (principal) { if (S.feinaAct === R) acabaActivitat(e); pintaWidget(); repinta(veig()); }
      const veure = principal ? () => { S.actSel = id; mostra("activitat"); } : null;
      if (e.pausada_com) { toast(`${ico("pausa")} <b>En pausa:</b> ${h(R.titol)}<br><small>El que ja s'ha fet es queda; el que falta és a la cua, en pausa.</small>`, "avis"); sincronitzaCua(); }
      else if (e.cancellada) toast("Treta de la cua: " + h(R.titol), "avis");
      else if (e.estat === "error" && !silenci) toast("<b>Error</b><br>" + h(e.error) + (veure ? "<br><small>Clica per veure el detall</small>" : ""), "err", veure);
      else if (e.estat === "aturada" && !silenci) toast(e.resultat ? "Aturat. Es conserva el que s'havia fet fins ara." : "Aturat.", "avis", e.resultat && veure);
      else if (e.estat === "fet" && principal && S.vista !== "activitat" && !silenci) toast(`<b>Fet:</b> ${h(e.titol)}<br><small>Clica per veure el resultat</small>`, "ok", veure);
      return e;
    }
  }
}

/* La finestreta d'Activitat del menu */
function comencaActivitat(R) {
  S.feinaAct = R;
  document.body.classList.add("treballant");
  $("#act").classList.remove("fet");
  $("#act-det").textContent = R.titol;
  $("#act-barra-p").hidden = false;
  $("#act-barra").style.width = "0";
}
function pintaActivitat(e) {
  const pct = e.total ? Math.min(100, (100 * e.fet) / e.total) : null;
  $("#act-det").textContent = `${e.titol}${pct != null ? ` · ${Math.round(pct)}%` : ""}`;
  $("#act-det").title = e.text || "";
  $("#act-barra-p").classList.toggle("indet", pct == null);
  if (pct != null) $("#act-barra").style.width = pct + "%";
}
function acabaActivitat(e) {
  document.body.classList.remove("treballant");
  $("#act").classList.add("fet");
  $("#act-barra-p").hidden = true;
  $("#act-det").textContent = ({ fet: "Fet: ", error: "Error: ", aturada: "Aturat: " }[e.estat] || "") + e.titol;
}
function pintaWidget() {
  const R = S.feinaAct, corre = !!(R && R.estat === "corrent");
  const cua = S.ordreFeines.map((id) => S.feines[id]).filter((x) => x && ["en_cua", "pausada"].includes(x.estat));
  $("#act-atura").hidden = !corre;
  $("#act-cua").hidden = !cua.length;
  $("#act-cua-n").textContent = cua.length === 1 ? `1 a la cua: ${cua[0].titol}` : `${cua.length} a la cua`;
}
const ACCIO_FEINA = {
  pausa: async (R) => { await api().pausa(R.id); },
  reprendre: async (R) => { await api().reprendre(R.id); setTimeout(sincronitzaCua, 600); },
  elimina: async (R) => {
    if (R.estat === "corrent" && !(await confirma("Aturar la feina", `S'atura «${h(R.titol)}» i no es continua. El que ja s'ha fet es queda.`, "Aturar"))) return;
    await api().elimina(R.id);
  },
};
async function sincronitzaCua() {
  try {
    const cua = (await api().cua()) || [];
    S.ordreCua = cua.map((x) => x.id);
    let canvi = false;
    for (const x of cua) {
      const R = S.feines[x.id];
      if (!R) { segueixFeina({ id: x.id, titol: x.titol, en_cua: true }, x.tipus, { ...(x.params || {}), _titol: x.titol }, { estat: x.estat }); canvi = true; }
      else if (R.estat !== x.estat && ["en_cua", "pausada"].includes(R.estat)) { R.estat = x.estat; canvi = true; }
    }
    if (canvi) { pintaWidget(); if (S.vista === "activitat") pintaLlistaFeines(); }
  } catch (e) { /* res */ }
}
function lligaWidget() {
  $("#act-atura").onclick = async (ev) => { ev.stopPropagation(); ev.preventDefault(); const R = S.feinaAct; if (R && R.estat === "corrent") ACCIO_FEINA.pausa(R); };
  $("#act-buida").onclick = async (ev) => {
    ev.stopPropagation(); ev.preventDefault();
    if (await confirma("Cancel·lar la cua", "Trec de la cua el que encara no ha començat. El que està en marxa continua.", "Cancel·lar-les")) api().buida_cua();
  };
}

/* ------------------------------------------------------------------ peces comunes */
function capEina(titol, desc, seccio = "", accions = "") {
  return `<div class="cap"><div><h1>${titol}</h1>${desc ? `<p>${desc}</p>` : ""}</div><div class="accions">${accions}
    ${seccio ? `<button class="ico" style="width:38px;height:38px;border:1px solid var(--vora2);border-radius:10px" title="Configuració" data-cfg="${seccio}">${ico("config")}</button>` : ""}</div></div>`;
}
/* Una miniatura. x: {mini, gran, nom, hora, path}. marca: "treu" | "posa" | "" (el boto de la cantonada) */
function htmlFoto(x, i, { marca = "", marcada = false, cls = "", tipus = "" } = {}) {
  return `<div class="foto ${marca ? "marcable " + marca : ""} ${marcada ? "marcada" : ""} ${cls}" data-i="${i}">
    ${x.mini ? `<img loading="lazy" decoding="async" src="${h(x.mini)}" alt="">` : `<div class="sense">${ico(tipus === "video" ? "video" : "imatge")}</div>`}
    ${x.hora ? `<span class="hora">${h(x.hora)}</span>` : ""}${tipus && tipus !== "foto" ? `<span class="xip-tipus">${tipus === "raw" ? "RAW" : tipus === "video" ? "VÍDEO" : ""}</span>` : ""}
    ${marca ? `<button class="marc" title="${marca === "treu" ? "Treure-la (X)" : "Posar-la a la carpeta (X)"}">${ico(marca === "treu" ? "x" : "mes")}</button>` : ""}</div>`;
}
function pintaRang(el) { el.style.setProperty("--p", ((el.value - el.min) / (el.max - el.min)) * 100 + "%"); }

/* ------------------------------------------------------------------ VISOR
   Pantalla completa, amb fletxes. Si hi ha 'marca', la tecla X (o Espai) marca/desmarca
   la foto (per treure-la de la tria o per tornar-la a posar). */
const V = { llista: [], i: 0, marca: null };
function obreVisor(llista, i = 0, marca = null) {
  V.llista = llista; V.i = i; V.marca = marca;
  $("#visor").hidden = false;
  pintaVisor();
}
function tancaVisor() { $("#visor").hidden = true; $("#visor").classList.remove("vs-fora"); $("#vs-img").removeAttribute("src"); if (V.marca && V.marca.enTancar) V.marca.enTancar(); }
function pintaVisor() {
  const x = V.llista[V.i];
  if (!x) return tancaVisor();
  const img = $("#vs-img");
  $("#vs-carrega").hidden = false;
  img.onload = () => ($("#vs-carrega").hidden = true);
  img.onerror = () => ($("#vs-carrega").hidden = true);
  img.src = x.gran || x.mini || "";
  $("#vs-nom").textContent = x.nom || nomDe(x.path);
  $("#vs-info").textContent = `${V.i + 1} de ${V.llista.length}${x.hora ? " · " + x.hora : ""}`;
  $("#vs-ant").disabled = V.i <= 0;
  $("#vs-seg").disabled = V.i >= V.llista.length - 1;
  const M = V.marca;
  $("#visor").classList.toggle("vs-fora", !!(M && M.tipus === "tria" && !M.es(x)));
  if (M && M.tipus === "tria") {
    // la tria d'una carpeta: es (o sera) a la carpeta amb el logo?
    const on = M.es(x), canvi = M.canvi(x);
    $("#vs-marca").innerHTML = `<button class="btn ${on ? "on-posa" : ""}" id="vs-mrc" title="${on ? "Treure-la de la carpeta" : "Posar-la a la carpeta"}">${ico(on ? "check" : "mes")}${on ? "A la carpeta" : "No hi és"}${canvi ? `<small style="opacity:.75;margin-left:4px">${on ? "(es posarà)" : "(es traurà)"}</small>` : ""} <kbd style="margin-left:4px">X</kbd></button>`;
    $("#vs-mrc").onclick = () => { M.canvia(x); pintaVisor(); };
    $("#vs-peu").innerHTML = `<span><kbd>←</kbd> <kbd>→</kbd> passar</span><span><kbd>X</kbd> posar / treure</span><span><kbd>Ctrl</kbd>+<kbd>Z</kbd> desfer</span><span><kbd>Esc</kbd> tancar</span><span class="apagat">${M.resum()}</span>`;
  } else if (M) {
    const on = M.es(x);
    $("#vs-marca").innerHTML = `<button class="btn ${on ? (M.tipus === "treu" ? "on-treu" : "on-posa") : ""}" id="vs-mrc">${ico(M.tipus === "treu" ? "x" : "mes")}${on ? (M.tipus === "treu" ? "Es treurà" : "Es posarà") : M.tipus === "treu" ? "Treure-la" : "Posar-la a la carpeta"} <kbd style="margin-left:4px">X</kbd></button>`;
    $("#vs-mrc").onclick = () => { M.canvia(x); pintaVisor(); };
    $("#vs-peu").innerHTML = `<span><kbd>←</kbd> <kbd>→</kbd> passar</span><span><kbd>X</kbd> ${M.tipus === "treu" ? "treure / deixar" : "posar / no"}</span><span><kbd>Esc</kbd> tancar</span>${M.resum ? `<span class="apagat">${M.resum()}</span>` : ""}`;
  } else { $("#vs-marca").innerHTML = ""; $("#vs-peu").innerHTML = `<span><kbd>←</kbd> <kbd>→</kbd> passar</span><span><kbd>Esc</kbd> tancar</span>`; }
  // la seguent, ja carregant-se
  const seg = V.llista[V.i + 1];
  if (seg && (seg.gran || seg.mini)) { const pre = new Image(); pre.src = seg.gran || seg.mini; }
}
function lligaVisor() {
  $("#vs-tanca").onclick = tancaVisor;
  $("#vs-ant").onclick = () => { if (V.i > 0) { V.i--; pintaVisor(); } };
  $("#vs-seg").onclick = () => { if (V.i < V.llista.length - 1) { V.i++; pintaVisor(); } };
  $("#vs-obre").onclick = () => { const x = V.llista[V.i]; if (x && x.path) api().obre(x.path); };
  document.addEventListener("keydown", (e) => {
    if ($("#visor").hidden) { if (e.key === "Escape" && !$("#modal").hidden && $("#modal").onclick) tancaModal(); return; }
    if (e.key === "Escape") tancaVisor();
    else if (e.key === "ArrowLeft") $("#vs-ant").click();
    else if (e.key === "ArrowRight") $("#vs-seg").click();
    else if ((e.ctrlKey || e.metaKey) && (e.key === "z" || e.key === "Z") && V.marca && V.marca.desfes) {
      const k = V.marca.desfes();
      const j = k ? V.llista.findIndex((x) => V.marca.clau(x) === k) : -1;
      if (j >= 0) V.i = j;          // torna a la foto que ha canviat
      pintaVisor();
    }
    else if ((e.key === "x" || e.key === "X" || e.key === " " || e.key === "Delete") && V.marca && V.marca.tipus === "tria") { V.marca.canvia(V.llista[V.i]); pintaVisor(); }
    else if ((e.key === "x" || e.key === "X" || e.key === " " || e.key === "Delete") && V.marca) { e.preventDefault(); V.marca.canvia(V.llista[V.i]); if (e.key !== " " && V.i < V.llista.length - 1 && V.marca.es(V.llista[V.i])) V.i++; pintaVisor(); }
    else return;
    e.preventDefault();
  });
}

document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-obre],[data-mostra],[data-carpeta],[data-cfg],[data-ves]");
  if (!b) return;
  e.stopPropagation();
  if (b.dataset.obre) api().obre(JSON.parse(b.dataset.obre));
  else if (b.dataset.mostra) api().mostra(JSON.parse(b.dataset.mostra));
  else if (b.dataset.carpeta) { const ok = await api().obre_carpeta(JSON.parse(b.dataset.carpeta)); if (!ok) toast("No trobo la carpeta.", "avis"); }
  else if (b.dataset.cfg) mostra("config", b.dataset.cfg);
  else if (b.dataset.ves) mostra(...JSON.parse(b.dataset.ves));
}, true);

/* ------------------------------------------------------------------ navegacio */
const VISTES = {};
function mostra(nom, ...args) {
  S.vista = nom;
  const menu = nom === "carpeta" ? "carpetes" : nom;
  $$("#nav a, #act").forEach((a) => a.classList.toggle("actiu", a.dataset.v === menu));
  vista().scrollTop = 0;
  (VISTES[nom] || VISTES.inici)(...args);
}
$$("#nav a, #act").forEach((a) => (a.onclick = () => mostra(a.dataset.v)));
