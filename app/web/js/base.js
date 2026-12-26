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
const LLEUGERES = ["analitza", "carpetes", "pla_estructura", "pla_noms"];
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
        if (tipus === "importa") posaFets(acum);
        if (principal && veig()) pintaResultat({ tipus, estat: "corrent", resultat: acum, params });
      }
    }
    if (enProgres) { try { enProgres(e); } catch (err) { console.error(err); } }
    if (principal && e.estat === "corrent") { if (S.feinaAct === R) pintaActivitat(e); if (S.vista === "activitat") pintaLlistaFeines(); }
    if (veig() && e.estat === "corrent") pintaConsola(log, e);
    if (!["corrent", "en_cua", "pausada"].includes(e.estat)) {
      e.logComplet = log;
      R.estat = e.estat;
      if (tipus === "importa" && e.resultat) posaFets(e.resultat);
      if (principal) {
        if (S.feinaAct === R) {
          // en pot quedar una altra en marxa (la copia de seguretat va alhora amb la resta)
          const altra = S.ordreFeines.map((x) => S.feines[x]).find((x) => x && x !== R && x.estat === "corrent");
          if (altra) { comencaActivitat(altra); if (altra.e) pintaActivitat(altra.e); } else acabaActivitat(e);
        }
        pintaWidget(); repinta(veig());
      }
      if (ES_ORGANITZA.includes(tipus) && e.estat !== "en_cua") { try { await despresOrganitza(tipus, params, e.resultat); } catch (err) { console.error(err); } }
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
  return `<div class="foto ${marca ? "marcable " + marca : ""} ${marcada ? "marcada" : ""} ${VERT.has(x.mini) ? "vert" : ""} ${cls}" data-i="${i}">
    ${x.mini ? `<img loading="lazy" decoding="async" src="${h(x.mini)}" alt="">` : `<div class="sense">${ico(tipus === "video" ? "video" : "imatge")}</div>`}
    ${x.hora ? `<span class="hora">${h(x.hora)}</span>` : ""}${tipus && tipus !== "foto" ? `<span class="xip-tipus">${tipus === "raw" ? "RAW" : tipus === "video" ? "VÍDEO" : ""}</span>` : ""}
    ${marca ? `<button class="marc" title="${marca === "treu" ? "Treure-la (X)" : "Posar-la a la carpeta (X)"}">${ico(marca === "treu" ? "x" : "mes")}</button>` : ""}</div>`;
}
function pintaRang(el) { el.style.setProperty("--p", ((el.value - el.min) / (el.max - el.min)) * 100 + "%"); }

/* Les miniatures verticals es veuen senceres (no retallades pel mig): quan una es carrega
   i resulta que es vertical, se'n recorda (VERT) i la miniatura passa a "contain". */
const VERT = new Set();
document.addEventListener("load", (e) => {
  const im = e.target;
  if (!im || im.tagName !== "IMG" || !im.parentElement || !im.parentElement.classList.contains("foto")) return;
  if (im.naturalHeight > im.naturalWidth * 1.05) { VERT.add(im.getAttribute("src")); im.parentElement.classList.add("vert"); }
}, true);

/* ------------------------------------------------------------------ VISOR
   Pantalla completa, amb fletxes. Si hi ha 'marca', la tecla X (o Espai) marca/desmarca.

   'marca' de la tria d'una carpeta (tipus "tria"): es, canvi, canvia, clau, desfes, resum,
   mira (la foto s'ha vist), rafega (les fotos de la mateixa rafega, o null).

   - Primer es veu la miniatura (ja carregada) i, quan arriba, la gran.
   - ZOOM: clic a la foto (o Z) la mostra a mida real on has clicat; la roda del ratoli en
     posa mes o menys; arrossega per moure't, clica per sortir. Passant de foto, el zoom es
     queda al mateix lloc (per comparar l'enfocament de dues fotos gairebe iguals).
   - COMPARAR (C): les fotos d'una rafega una al costat de l'altra. */
const V = { llista: [], i: 0, marca: null, zoom: false, zf: [0.5, 0.5], zk: null, comp: null };
function obreVisor(llista, i = 0, marca = null) {
  V.llista = llista; V.i = i; V.marca = marca; V.zoom = false; V.comp = null;
  $("#visor").hidden = false;
  pintaVisor();
}
function tancaVisor() {
  $("#visor").hidden = true;
  $("#visor").classList.remove("vs-dins", "vs-fora", "vs-canvi", "comparant", "ampliat");
  $("#vs-img").removeAttribute("src"); $("#vs-zimg").removeAttribute("src"); delete $("#vs-zimg").dataset.de;
  $("#vs-zoom").hidden = true; $("#vs-comp").hidden = true; $("#vs-comp").innerHTML = "";
  V.zoom = false; V.comp = null;
  if (V.marca && V.marca.enTancar) V.marca.enTancar();
}
function botoTria(x) {
  const M = V.marca, on = M.es(x), canvi = M.canvi(x);
  return `<button class="btn ${on ? "on-posa" : ""}" id="vs-mrc" title="${on ? "Treure-la de la carpeta" : "Posar-la a la carpeta"}">${ico(on ? "check" : "mes")}${on ? "A la carpeta" : "No hi és"}${canvi ? `<small style="opacity:.75;margin-left:4px">${on ? "(es posarà)" : "(es traurà)"}</small>` : ""} <kbd style="margin-left:4px">X</kbd></button>`;
}
function pintaVisor() {
  if (V.comp) return pintaComp();
  const x = V.llista[V.i];
  if (!x) return tancaVisor();
  const M = V.marca;
  const img = $("#vs-img");
  // primer la miniatura (es veu al moment), despres la gran
  const gran = x.gran || x.mini || "";
  const g = new Image();
  g.src = gran;
  if (g.complete && g.naturalWidth) { img.src = gran; $("#vs-carrega").hidden = true; }
  else {
    img.onload = () => ($("#vs-carrega").hidden = true);
    img.onerror = () => ($("#vs-carrega").hidden = true);
    $("#vs-carrega").hidden = !!x.mini;
    img.src = x.mini || gran;
    g.onload = () => { if (V.llista[V.i] === x && !V.comp) { img.src = gran; $("#vs-carrega").hidden = true; } };
  }
  $("#vs-nom").textContent = x.nom || nomDe(x.path);
  $("#vs-info").textContent = `${V.i + 1} de ${V.llista.length}${x.hora ? " · " + x.hora : ""}`;
  $("#vs-ant").disabled = V.i <= 0;
  $("#vs-seg").disabled = V.i >= V.llista.length - 1;
  // a la tria, el color del voltant diu si es a la carpeta (verd) o no; la foto no es toca
  const enTria = !!(M && M.tipus === "tria");
  $("#visor").classList.toggle("vs-dins", enTria && M.es(x));
  $("#visor").classList.toggle("vs-fora", enTria && !M.es(x));
  $("#visor").classList.toggle("vs-canvi", enTria && M.canvi(x));
  const raf = M && M.rafega ? M.rafega(x) : null;
  const zoomTecla = x.real || x.gran ? `<span><kbd>Z</kbd>, clic o roda: zoom</span>` : "";
  if (M && M.tipus === "tria") {
    $("#vs-marca").innerHTML = (raf ? `<button class="btn" id="vs-comp-b" title="Veure les ${raf.length} fotos de la ràfega una al costat de l'altra">${ico("albums")}Comparar la ràfega (${raf.length}) <kbd style="margin-left:4px">C</kbd></button>` : "") + botoTria(x);
    $("#vs-mrc").onclick = () => { M.canvia(x); pintaVisor(); };
    if (raf) $("#vs-comp-b").onclick = obreComp;
    $("#vs-peu").innerHTML = `<span><kbd>←</kbd> <kbd>→</kbd> passar</span><span><kbd>X</kbd> posar / treure</span>${zoomTecla}<span><kbd>Ctrl</kbd>+<kbd>Z</kbd> desfer</span><span><kbd>Esc</kbd> tancar</span><span class="apagat">${M.resum()}</span>`;
    if (M.mira) M.mira(x);
  } else if (M) {
    const on = M.es(x), tx = M.textos || (M.tipus === "treu" ? ["Es treurà", "Treure-la", "treure / deixar"] : ["Es posarà", "Posar-la a la carpeta", "posar / no"]);
    $("#vs-marca").innerHTML = (M.extra ? M.extra.html(x) : "") + `<button class="btn ${on ? (M.tipus === "treu" ? "on-treu" : "on-posa") : ""}" id="vs-mrc">${ico(M.tipus === "treu" ? "x" : on ? "check" : "mes")}${on ? tx[0] : tx[1]} <kbd style="margin-left:4px">X</kbd></button>`;
    $("#vs-mrc").onclick = () => { M.canvia(x); pintaVisor(); };
    if ($("#vs-extra")) $("#vs-extra").onclick = () => M.extra.fes(x);
    $("#vs-peu").innerHTML = `<span><kbd>←</kbd> <kbd>→</kbd> passar</span><span><kbd>X</kbd> ${tx[2]}</span>${zoomTecla}<span><kbd>Esc</kbd> tancar</span>${M.resum ? `<span class="apagat">${M.resum()}</span>` : ""}`;
  } else { $("#vs-marca").innerHTML = ""; $("#vs-peu").innerHTML = `<span><kbd>←</kbd> <kbd>→</kbd> passar</span>${zoomTecla}<span><kbd>Esc</kbd> tancar</span>`; }
  if (V.zoom) pintaZoom(); else surtZoom();
  // les del costat, ja carregant-se (les dues seguents i l'anterior)
  for (const j of [V.i + 1, V.i + 2, V.i - 1]) {
    const y = V.llista[j];
    if (y && (y.gran || y.mini)) { const pre = new Image(); pre.src = y.gran || y.mini; }
  }
  if (V.zoom && V.llista[V.i + 1] && V.llista[V.i + 1].real) { const pre = new Image(); pre.src = V.llista[V.i + 1].real; }
}

/* ---- zoom
   La foto es fa gran dins la mateixa finestra: primer amb la que ja hi ha (la de 1800 px, es veu
   al moment) i, quan arriba, amb la de mida real. V.zk = quantes vegades mes gran que "sencera"
   (1 = sencera); V.zf = el punt de la foto que queda al mig (0..1). Roda: mes o menys zoom on
   tens el ratoli. Arrossegar: moure's. Un clic sense arrossegar: fora el zoom. */
const entre01 = (v) => Math.max(0, Math.min(1, v));
const Z = { w: 0, h: 0, real: "", llarg: 6000 };      // mida de la foto que es mostra; 'llarg' = el costat llarg de l'ultima a mida real
function zoomEncaixa() {
  // la mida de la foto "sencera" (com es veu sense zoom) dins la finestra
  const r = $(".vs-foto").getBoundingClientRect(), a = Z.w && Z.h ? Z.w / Z.h : 1.5;
  const fw = Math.min(r.width, r.height * a);
  return { W: r.width, H: r.height, fw, fh: fw / a };
}
const zoom100 = () => { const e = zoomEncaixa(); return Math.max(1.5, Z.llarg / Math.max(e.fw, e.fh)); };       // la k a la qual es veu a mida real
function zoomA(fx, fy, k) {
  const x = V.llista[V.i];
  if (!x || !(x.real || x.gran)) return;
  V.zoom = true; V.zf = [entre01(fx), entre01(fy)];
  if (k) V.zk = k; else if (!V.zk || V.zk <= 1.05) V.zk = null;      // null: al 100% (es calcula quan se sap la mida)
  pintaZoom();
}
function colocaZoom() {
  const zi = $("#vs-zimg"), e = zoomEncaixa();
  if (V.zk == null) V.zk = zoom100();
  const maxk = Math.max(zoom100() * 2, 3);
  V.zk = Math.max(1, Math.min(maxk, V.zk));
  const dw = e.fw * V.zk, dh = e.fh * V.zk;
  let l = e.W / 2 - V.zf[0] * dw, t = e.H / 2 - V.zf[1] * dh;
  l = dw > e.W ? Math.min(0, Math.max(e.W - dw, l)) : (e.W - dw) / 2;
  t = dh > e.H ? Math.min(0, Math.max(e.H - dh, t)) : (e.H - dh) / 2;
  V.zf = [entre01((e.W / 2 - l) / dw), entre01((e.H / 2 - t) / dh)];
  Object.assign(zi.style, { width: dw + "px", height: dh + "px", transform: `translate(${l}px, ${t}px)` });
  $("#vs-zpct").textContent = `${Math.round((100 * Math.max(dw, dh)) / Z.llarg)} %${Z.real ? "" : " · carregant…"}`;
  return { l, t, dw, dh, e };
}
function pintaZoom() {
  const x = V.llista[V.i], z = $("#vs-zoom"), zi = $("#vs-zimg");
  if (!x || !(x.real || x.gran)) { surtZoom(); return; }
  $("#visor").classList.add("ampliat");
  $("#vs-img").hidden = true; z.hidden = false; $("#vs-carrega").hidden = true;
  const base = $("#vs-img");
  if (zi.dataset.de !== (x.path || x.gran)) {
    // la que ja es veu (gran o miniatura), al moment; la real quan arribi
    zi.dataset.de = x.path || x.gran;
    Z.real = "";
    zi.src = base.getAttribute("src") || x.gran || x.mini;
    Z.w = base.naturalWidth || 3; Z.h = base.naturalHeight || 2;
    if (!x.real) Z.llarg = Math.max(Z.w, Z.h);
    if (x.real) {
      const r = new Image();
      r.onload = () => {
        if (V.llista[V.i] !== x || !V.zoom) return;
        Z.llarg = Math.max(r.naturalWidth, r.naturalHeight); Z.w = r.naturalWidth; Z.h = r.naturalHeight; Z.real = x.real;
        zi.src = x.real; colocaZoom();
      };
      r.src = x.real;
      if (r.complete && r.naturalWidth) r.onload();
    }
  }
  colocaZoom();
}
function surtZoom() {
  V.zoom = false;
  $("#visor").classList.remove("ampliat");
  $("#vs-zoom").hidden = true;
  if (!V.comp) $("#vs-img").hidden = false;
}
function puntDeLaFoto(ev) {
  // on has clicat de la foto sencera (0..1)
  const img = $("#vs-img"), r = img.getBoundingClientRect(), nw = img.naturalWidth, nh = img.naturalHeight;
  if (!nw || !nh) return [0.5, 0.5];
  const s = Math.min(r.width / nw, r.height / nh), w = nw * s, hh = nh * s;
  return [(ev.clientX - (r.left + (r.width - w) / 2)) / w, (ev.clientY - (r.top + (r.height - hh) / 2)) / hh];
}
function rodaZoom(ev) {
  const x = V.llista[V.i];
  if (!x || V.comp || !(x.real || x.gran)) return;
  ev.preventDefault();
  const f = Math.exp(-ev.deltaY * (ev.deltaMode === 1 ? 0.05 : 0.0018));
  if (!V.zoom) {
    if (f <= 1) return;
    const [px, py] = puntDeLaFoto(ev);
    zoomA(px, py, Math.min(f * 1.6, 2));
    return;
  }
  // el punt que tens sota el ratoli es queda sota el ratoli
  const zi = $("#vs-zimg"), c = $(".vs-foto").getBoundingClientRect();
  const ara = colocaZoom(), mx = ev.clientX - c.left, my = ev.clientY - c.top;
  const px = (mx - ara.l) / ara.dw, py = (my - ara.t) / ara.dh;
  const k = V.zk * f;
  if (k <= 1.02) { surtZoom(); return; }
  const dw = ara.e.fw * k, dh = ara.e.fh * k;
  V.zk = k;
  V.zf = [(ara.e.W / 2 - (mx - px * dw)) / dw, (ara.e.H / 2 - (my - py * dh)) / dh];
  colocaZoom();
}
function lligaZoom() {
  const z = $("#vs-zoom");
  let ar = null;
  $("#vs-img").onclick = (ev) => { const [px, py] = puntDeLaFoto(ev); zoomA(px, py); };
  $(".vs-foto").addEventListener("wheel", rodaZoom, { passive: false });
  z.onmousedown = (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    ar = { x: e.clientX, y: e.clientY, zf: [...V.zf], mogut: false };
    z.classList.add("arrossega");
  };
  window.addEventListener("mousemove", (e) => {
    if (!ar) return;
    const dx = e.clientX - ar.x, dy = e.clientY - ar.y;
    if (Math.abs(dx) + Math.abs(dy) > 4) ar.mogut = true;
    if (!ar.mogut) return;
    const ee = zoomEncaixa();
    V.zf = [ar.zf[0] - dx / (ee.fw * V.zk), ar.zf[1] - dy / (ee.fh * V.zk)];
    colocaZoom();
  });
  window.addEventListener("mouseup", () => {
    if (!ar) return;
    const clic = !ar.mogut;
    ar = null; z.classList.remove("arrossega");
    if (clic) surtZoom();          // un clic sense arrossegar: fora el zoom
  });
  window.addEventListener("resize", () => { if (V.zoom && !$("#visor").hidden) colocaZoom(); });
}

/* ---- comparar les fotos d'una rafega */
function obreComp() {
  const M = V.marca, x = V.llista[V.i], g = M && M.rafega ? M.rafega(x) : null;
  if (!g) return;
  surtZoom();
  V.comp = { grup: g, f: Math.max(0, g.indexOf(x)) };
  pintaComp();
}
function tancaComp() {
  const C = V.comp;
  V.comp = null;
  $("#vs-comp").hidden = true; $("#vs-comp").innerHTML = "";
  $("#visor").classList.remove("comparant");
  if (C) { const j = V.llista.indexOf(C.grup[C.f]); if (j >= 0) V.i = j; }
  $("#vs-img").hidden = false;
  pintaVisor();
}
function pintaComp() {
  const C = V.comp, M = V.marca, c = $("#vs-comp"), n = C.grup.length;
  const x = C.grup[C.f];
  $("#visor").classList.add("comparant");
  $("#visor").classList.remove("vs-dins", "vs-fora", "vs-canvi");
  $("#vs-img").hidden = true; $("#vs-carrega").hidden = true; c.hidden = false;
  c.style.setProperty("--cols", n <= 3 ? n : n <= 4 ? 2 : n <= 6 ? 3 : 4);
  c.innerHTML = C.grup.map((y, j) => `<div class="vc ${M.es(y) ? "dins" : "fora"} ${j === C.f ? "focus" : ""}" data-j="${j}">
      <img src="${h(y.gran || y.mini)}" alt=""><span class="vc-n">${j < 9 ? `<kbd>${j + 1}</kbd>` : ""}${h(y.hora || "")}</span>
      <button class="marc" title="${M.es(y) ? "Treure-la de la carpeta" : "Posar-la a la carpeta"}">${ico(M.es(y) ? "check" : "mes")}</button></div>`).join("");
  $$(".vc", c).forEach((el) => {
    const j = +el.dataset.j;
    el.onclick = (e) => { if (e.target.closest(".marc")) M.canvia(C.grup[j]); C.f = j; pintaComp(); };
    el.ondblclick = () => { C.f = j; tancaComp(); };
  });
  $("#vs-nom").textContent = `Ràfega: ${n} fotos seguides`;
  $("#vs-info").textContent = `${x.nom || nomDe(x.path)}${x.hora ? " · " + x.hora : ""}`;
  $("#vs-ant").disabled = C.f <= 0;
  $("#vs-seg").disabled = C.f >= n - 1;
  $("#vs-marca").innerHTML = `<button class="btn" id="vs-comp-b">${ico("x")}Deixar de comparar <kbd style="margin-left:4px">C</kbd></button>` + botoTria(x);
  $("#vs-comp-b").onclick = tancaComp;
  $("#vs-mrc").onclick = () => { M.canvia(x); pintaComp(); };
  $("#vs-peu").innerHTML = `<span><kbd>←</kbd> <kbd>→</kbd> triar</span><span><kbd>1</kbd>…<kbd>${Math.min(9, n)}</kbd> posar / treure</span><span><kbd>X</kbd> la marcada</span><span>doble clic: veure-la sola</span><span><kbd>C</kbd> o <kbd>Esc</kbd> tornar</span><span class="apagat">${M.resum()}</span>`;
  C.grup.forEach((y) => M.mira && M.mira(y, true));
}

function lligaVisor() {
  $("#vs-tanca").onclick = tancaVisor;
  $("#vs-ant").onclick = () => { if (V.comp) { if (V.comp.f > 0) { V.comp.f--; pintaComp(); } } else if (V.i > 0) { V.i--; pintaVisor(); } };
  $("#vs-seg").onclick = () => { if (V.comp) { if (V.comp.f < V.comp.grup.length - 1) { V.comp.f++; pintaComp(); } } else if (V.i < V.llista.length - 1) { V.i++; pintaVisor(); } };
  $("#vs-obre").onclick = () => { const x = V.comp ? V.comp.grup[V.comp.f] : V.llista[V.i]; if (x && x.path) api().obre(x.path); };
  lligaZoom();
  document.addEventListener("keydown", (e) => {
    if ($("#visor").hidden) { if (e.key === "Escape" && !$("#modal").hidden && $("#modal").onclick) tancaModal(); return; }
    const M = V.marca, k = e.key, tecla = (t) => k === t || k === t.toUpperCase();
    const actual = () => (V.comp ? V.comp.grup[V.comp.f] : V.llista[V.i]);
    if (k === "Escape") { if (V.comp) tancaComp(); else if (V.zoom) surtZoom(); else tancaVisor(); }
    else if (k === "ArrowLeft") $("#vs-ant").click();
    else if (k === "ArrowRight") $("#vs-seg").click();
    else if ((e.ctrlKey || e.metaKey) && tecla("z") && M && M.desfes) {
      const cl = M.desfes();
      if (!V.comp) { const j = cl ? V.llista.findIndex((x) => M.clau(x) === cl) : -1; if (j >= 0) V.i = j; }    // torna a la foto que ha canviat
      pintaVisor();
    }
    else if (tecla("z") && !e.ctrlKey && !e.metaKey && !V.comp) { if (V.zoom) surtZoom(); else zoomA(V.zf[0], V.zf[1]); }
    else if ((k === "+" || k === "=" || k === "-") && !V.comp) {
      const f = k === "-" ? 1 / 1.4 : 1.4;
      if (!V.zoom) { if (f > 1) zoomA(V.zf[0], V.zf[1], 2); }
      else if (V.zk * f <= 1.02) surtZoom();
      else { V.zk *= f; colocaZoom(); }
    }
    else if (tecla("c") && !e.ctrlKey && M && M.rafega) { if (V.comp) tancaComp(); else obreComp(); }
    else if (V.comp && /^[1-9]$/.test(k) && +k <= V.comp.grup.length) { V.comp.f = +k - 1; M.canvia(V.comp.grup[V.comp.f]); pintaComp(); }
    else if ((tecla("x") || k === " " || k === "Delete") && M && M.tipus === "tria") { M.canvia(actual()); pintaVisor(); }
    else if ((tecla("x") || k === " " || k === "Delete") && M) { M.canvia(V.llista[V.i]); if (k !== " " && V.i < V.llista.length - 1 && M.es(V.llista[V.i])) V.i++; pintaVisor(); }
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
