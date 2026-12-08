/* Fotos - carpetes.js
   CARPETES: la biblioteca com un prestatge d'albums, una carpeta per dins (TRIAR:
   marcar a TOTES les que vols a la carpeta amb el logo i acceptar-ho) i passar les
   carpetes d'abans a l'estructura nova. */
"use strict";

const ESTATS = {
  nova: ["ok", "check", "Estructura nova"],
  antiga: ["avis", "estructura", "Estructura d'abans"],
  sense_logo: ["ambar", "marca", "Sense logo"],
  no_tocar: ["", "amaga", "No es toca"],
  buida: ["", "carpeta", "Buida"],
};
S.carpFiltre = "totes";
S.carpText = "";

VISTES.carpetes = async (refresca = false) => {
  vista().innerHTML = capEina("Carpetes", "Les carpetes de la biblioteca. Obre'n una per fer-hi la tria.", "carpetes",
    `<input type="search" id="c-text" placeholder="Busca una carpeta…" value="${h(S.carpText)}" style="width:220px">
     <button class="btn" id="c-refresca">${ico("refresca")}Tornar a llegir</button>`) + `<div id="c-cos"></div>`;
  $("#c-refresca").onclick = () => VISTES.carpetes(true);
  $("#c-text").oninput = (e) => { S.carpText = e.target.value; pintaCarpetes(); };
  if (!S.carp || refresca) {
    $("#c-cos").innerHTML = `<div class="targeta buit-gran"><svg class="diafragma gira"><use href="#i-diafragma"/></svg>Llegint la biblioteca…</div>`;
    const e = await feina("carpetes", {});
    if (!teResultat(e)) { $("#c-cos").innerHTML = `<div class="avis-caixa">${h(e ? e.error : "No s'ha pogut llegir la biblioteca.")} <a href="#" data-cfg="carpetes">Configuració</a></div>`; return; }
    S.carp = e.resultat;
    actualitzaXips();
  }
  if (S.vista === "carpetes") pintaCarpetes();
};

function pintaCarpetes() {
  const c = $("#c-cos");
  if (!c || !S.carp) return;
  const L = S.carp, est = L.estats || {};
  const txt = S.carpText.trim().toLowerCase();
  const passa = (x) => (S.carpFiltre === "totes" || x.estat === S.carpFiltre) && (!txt || x.nom.toLowerCase().includes(txt));
  const llista = L.carpetes.filter(passa);
  const antigues = (est.antiga || 0) + (est.sense_logo || 0);
  let any = null;
  const albums = llista.map((x) => {
    const a = x.any || "Altres";
    const sepAny = a !== any ? `<div class="any-sep">${a}<small>${plural(llista.filter((y) => (y.any || "Altres") === a).length, "carpeta")}</small></div>` : "";
    any = a;
    const [cls, ic, t] = ESTATS[x.estat] || ESTATS.buida;
    return sepAny + `<div class="album" data-obre-c='${q(x.nom)}'>
      <div class="tapa">${x.portada ? `<img loading="lazy" src="${h(x.portada)}" alt="">` : `<div class="sense">${ico("imatge")}</div>`}
        ${x.estat !== "nova" ? `<span class="etiqueta ${cls}">${ico(ic)}${t}</span>` : ""}</div>
      <div class="nom" title="${h(x.nom)}">${h(x.nom)}</div>
      <div class="det">${x.estat === "antiga" ? `<span>${num(x.n_orig)} triades</span>` : (x.n_logo || !x.te_totes ? `<span>${num(x.n_logo)} amb logo</span>` : `<span style="color:var(--ambar)">per triar</span>`)}${x.te_totes ? `<span>${num(x.n_totes)} a TOTES</span>` : ""}${x.n_video ? `<span>${plural(x.n_video, "vídeo")}</span>` : ""}<span>${mida(x.mida)}</span></div></div>`;
  }).join("");
  c.innerHTML = `
    ${antigues ? `<div class="avis-caixa mb fila"><div style="flex:1"><b>${plural(antigues, "carpeta")} amb l'estructura d'abans.</b>
        <span class="suau">A la nova, quan entres a la carpeta ja hi tens les fotos amb el logo, i a TOTES totes les altres.</span></div>
        <button class="btn prim" id="c-estructura">${ico("estructura")}Veure com quedaria</button></div>` : ""}
    <div class="fila mb"><div class="pastilles">${[["totes", "Totes", L.carpetes.length], ["nova", "Estructura nova", est.nova], ["antiga", "Estructura d'abans", est.antiga], ["sense_logo", "Sense logo", est.sense_logo], ["no_tocar", "No es toquen", est.no_tocar]]
      .filter(([v, , n]) => v === "totes" || n).map(([v, t, n]) => `<button class="pastilla ${S.carpFiltre === v ? "on" : ""}" data-filtre="${v}">${t} <em>${num(n || 0)}</em></button>`).join("")}</div>
      <span class="espai"></span><span class="apagat petit">${h(L.biblioteca)} · ${num(L.n_fitxers)} fitxers</span>
      <button class="ico" title="Obrir la carpeta" data-carpeta='${q(L.biblioteca)}'>${ico("carpeta")}</button></div>
    ${llista.length ? `<div class="albums">${albums}</div>` : `<div class="targeta buit-gran">Cap carpeta${txt ? " amb aquest nom" : ""}.</div>`}`;
  $$("[data-filtre]", c).forEach((b) => (b.onclick = () => { S.carpFiltre = b.dataset.filtre; pintaCarpetes(); }));
  $$("[data-obre-c]", c).forEach((b) => (b.onclick = () => mostra("carpeta", JSON.parse(b.dataset.obreC))));
  if ($("#c-estructura")) $("#c-estructura").onclick = () => obreEstructura();
}

/* ================================================================== ESTRUCTURA NOVA */
async function obreEstructura(noms = null) {
  const m = modal(`<h2>Passar a l'estructura nova</h2><div class="buit-gran"><svg class="diafragma gira"><use href="#i-diafragma"/></svg>Mirant què caldria fer…</div>`, { ample: true });
  const e = await feina("pla_estructura", noms ? { noms } : {});
  if (!teResultat(e)) { tancaModal(); return; }
  const P = e.resultat, n = P.noms;
  if (!P.carpetes.length) { m.innerHTML = `<h2>Passar a l'estructura nova</h2><p class="suau">No hi ha res a fer: totes ja la tenen.</p><div class="fila dreta"><button class="btn" onclick="tancaModal()">Tancar</button></div>`; return; }
  const sel = new Set(P.carpetes.filter((x) => !x.conflictes.length).map((x) => x.nom));
  const OPS = { puja: ["", `pugen de «${n.antiga}»`], a_totes: ["", `van a ${n.totes}`], duplicat: ["", "ja eren a TOTES: la còpia de dalt, a la paperera"], duplicat_logo: ["", "repetides: a la paperera"], logo: ["ambar", "se'ls posa el logo"], treu_antiga: ["", `«${n.antiga}» desapareix`] };
  const pinta = () => {
    m.innerHTML = `<div class="fila mb"><h2 style="margin:0">Passar a l'estructura nova</h2><span class="espai"></span><button class="ico" onclick="tancaModal()">${ico("x")}</button></div>
      <div class="estructura-dib mb">
        <div class="arbre"><i>Abans</i>
<b>2026-06 London</b>${sep()}       <i>la tria, sense logo</i>
├ ${h(n.antiga)}${sep()}       <i>la tria amb logo</i>
└ ${h(n.totes)}${sep()}           <i>totes (no sempre)</i></div>
        <div class="fl">${ico("fletxa")}</div>
        <div class="arbre"><i>Ara</i>
<b>2026-06 London</b>${sep()}       <i>la tria amb logo</i>
└ ${h(n.totes)}${sep()}           <i>totes, sense logo</i>
  </div></div>
      <p class="suau petit">Les fotos de la tria sense logo van a ${h(n.totes)} (si ja hi eren, la de dalt va a la paperera: abans es comprova que siguin idèntiques byte a byte). Les que no tenien logo, se'l posen. Les altres subcarpetes (Analogiques…) no es toquen.</p>
      <div class="fila"><b>${plural(sel.size, "carpeta")} triades</b><span class="espai"></span><button class="btn fantasma petit" id="e-totes">Totes</button><button class="btn fantasma petit" id="e-cap">Cap</button></div>
      ${P.carpetes.map((x) => `<label class="pla-fila"><input type="checkbox" data-e='${q(x.nom)}' ${sel.has(x.nom) ? "checked" : ""}>
        ${x.portada ? `<img src="${h(x.portada)}" alt="">` : `<span class="buida"></span>`}
        <div><b>${h(x.nom)}</b> ${x.te_totes ? "" : `<span class="etiqueta">es crea ${h(n.totes)}</span>`}${x.altres.length ? ` <span class="etiqueta">no es toca: ${h(x.altres.join(", "))}</span>` : ""}
          <div class="ops">${Object.entries(x.comptes).filter(([k, v]) => v && k !== "treu_antiga" && k !== "conflicte").map(([k, v]) => `<span class="etiqueta ${(OPS[k] || [""])[0]}">${num(v)} ${(OPS[k] || ["", k])[1]}</span>`).join("")}
          ${x.conflictes.length ? `<span class="etiqueta err" title="${h(x.conflictes.join("\n"))}">${plural(x.conflictes.length, "conflicte")}: no es toquen</span>` : ""}</div></div></label>`).join("")}
      <div class="fila dreta mt2"><button class="btn fantasma" onclick="tancaModal()">Ara no</button><button class="btn prim" id="e-fes" ${sel.size ? "" : "disabled"}>${ico("estructura")}Passar ${plural(sel.size, "carpeta")} a la nova</button></div>`;
    $$("[data-e]", m).forEach((x) => (x.onchange = () => { const k = JSON.parse(x.dataset.e); x.checked ? sel.add(k) : sel.delete(k); pinta(); }));
    $("#e-totes", m).onclick = () => { P.carpetes.forEach((x) => sel.add(x.nom)); pinta(); };
    $("#e-cap", m).onclick = () => { sel.clear(); pinta(); };
    $("#e-fes", m).onclick = async () => {
      const noms = P.carpetes.filter((x) => sel.has(x.nom)).map((x) => x.nom);
      tancaModal();
      const e2 = await feina("estructura", { noms, _titol: noms.length === 1 ? `Estructura nova: ${noms[0]}` : `Estructura nova: ${noms.length} carpetes` }, { silenci: true });
      S.carp = null;
      if (e2 && e2.estat === "fet") {
        const r = e2.resultat.fetes || [];
        const pap = r.some((x) => x.paperera === "per_esborrar");
        toast(`<b>${plural(r.length, "carpeta")} a l'estructura nova.</b><br><small>${num(r.reduce((a, x) => a + x.duplicats, 0))} còpies repetides ${pap ? "a la carpeta _per_esborrar de la biblioteca" : "a la paperera"}.</small>`, "ok");
      } else if (e2 && e2.estat === "error") toast("<b>Error</b><br>" + h(e2.error), "err");
      if (S.vista === "carpetes") VISTES.carpetes(true);
      else if (S.vista === "carpeta" && S.dins) VISTES.carpeta(S.dins.nom);
      actualitzaXips();
    };
  };
  pinta();
}

/* ================================================================== UNA CARPETA PER DINS (TRIAR)
   Importar nomes copia a TOTES. Aqui, a la pestanya de TOTES, les fotos il·luminades son
   les que son (o seran) a la carpeta amb el logo i les fosques les que no. El cercle de
   cada foto (o la X al visor) nomes canvia una MARCA: no es toca res fins que acceptes
   la tria. Llavors es posa el logo a les noves i les que treus van a la paperera
   (l'original sempre es queda a TOTES, aixi que tot es pot tornar a posar).

   Les marques es guarden per carpeta: { canvis: Map(clau -> la vull a la carpeta?), hist }.
   La clau d'una foto es la seva ruta a TOTES (la de dalt hi apunta amb totes_path). */
S.dinsPest = "totes";
S.dinsMida = 150;
S.tries = {};

const clauFoto = (x) => (x.totes_path !== undefined ? x.totes_path || x.path : x.path);
const esDalt = (x) => (x.totes_path !== undefined ? true : !!x.a_dalt);   // on es ara
function triaDe(nom) {
  if (!S.tries[nom]) {
    let g = [];
    try { g = JSON.parse(localStorage.getItem("tria:" + nom) || "[]"); } catch (e) { g = []; }
    S.tries[nom] = { canvis: new Map(Array.isArray(g) ? g : []), hist: [] };
  }
  return S.tries[nom];
}
function desaTria(nom) {
  const T = S.tries[nom];
  try { if (T.canvis.size) localStorage.setItem("tria:" + nom, JSON.stringify([...T.canvis])); else localStorage.removeItem("tria:" + nom); } catch (e) { /* res */ }
}
/* La vull a la carpeta? (el que hi ha ara, o el que he marcat) */
function vol(x) {
  const T = triaDe(S.dins.nom), k = clauFoto(x);
  return T.canvis.has(k) ? T.canvis.get(k) : esDalt(x);
}
const teCanvi = (x) => triaDe(S.dins.nom).canvis.has(clauFoto(x));
function canviaTria(x) {
  const T = triaDe(S.dins.nom), k = clauFoto(x), nou = !vol(x);
  T.hist.push([k, T.canvis.has(k) ? T.canvis.get(k) : null]);
  if (nou === esDalt(x)) T.canvis.delete(k); else T.canvis.set(k, nou);
  desaTria(S.dins.nom);
}
/* Desfa l'ultim canvi; torna la clau de la foto que ha canviat (o null) */
function desfesTria() {
  const T = triaDe(S.dins.nom), u = T.hist.pop();
  if (!u) return null;
  if (u[1] === null) T.canvis.delete(u[0]); else T.canvis.set(u[0], u[1]);
  desaTria(S.dins.nom);
  return u[0];
}
function resumTria() {
  const D = S.dins, T = triaDe(D.nom);
  const posa = D.totes.filter((x) => !x.a_dalt && T.canvis.get(x.path) === true);
  const treu = D.dalt.filter((x) => T.canvis.get(clauFoto(x)) === false);
  return { posa, treu, n: D.dalt.length - treu.length + posa.length };
}

VISTES.carpeta = async (nom) => {
  const y = S.dins && S.dins.nom === nom ? vista().scrollTop : 0;
  vista().innerHTML = `<div class="buit-gran"><svg class="diafragma gira"><use href="#i-diafragma"/></svg></div>`;
  const r = await api().fotos_carpeta(nom);
  if (S.vista !== "carpeta") return;
  if (!r || r.error) { vista().innerHTML = capEina(h(nom), "") + `<div class="avis-caixa">${h(r ? r.error : "No l'he pogut llegir.")}</div>`; return; }
  S.dins = r;
  // les marques de fotos que ja no hi son, o que ja estan com volies, fora
  const T = triaDe(nom), ara = new Map();
  r.totes.forEach((x) => ara.set(x.path, !!x.a_dalt));
  r.dalt.forEach((x) => ara.set(clauFoto(x), true));
  for (const [k, v] of [...T.canvis]) if (!ara.has(k) || ara.get(k) === v) T.canvis.delete(k);
  T.hist = T.hist.filter(([k]) => ara.has(k));
  desaTria(nom);
  pintaDins();
  vista().scrollTop = y;
};

function htmlTria(x, i) {
  const v = vol(x), c = teCanvi(x);
  return `<div class="foto tria ${v ? "dins" : "fora"} ${c ? "canvi" : ""}" data-i="${i}">
    ${x.mini ? `<img loading="lazy" decoding="async" src="${h(x.mini)}" alt="">` : `<div class="sense">${ico("imatge")}</div>`}
    ${x.hora ? `<span class="hora">${h(x.hora)}</span>` : ""}${c ? `<span class="xip-canvi">${v ? "es posarà" : "es traurà"}</span>` : ""}
    <button class="marc" title="${v ? "Treure-la de la carpeta (X)" : "Posar-la a la carpeta (X)"}">${ico(v ? "check" : "mes")}</button></div>`;
}

function pintaDins() {
  const D = S.dins;
  if (!D.totes.length) S.dinsPest = "dalt";
  const pest = S.dinsPest, llista = pest === "dalt" ? D.dalt : D.totes;
  vista().innerHTML = `<div class="cap"><div><button class="btn petit fantasma tornar" data-ves='${q(["carpetes"])}'>${ico("esq")}Carpetes</button><h1>${h(D.nom)}</h1>
      <p id="d-resum"></p></div>
    <div class="accions"><span class="mida-mini" title="Mida de les miniatures">${ico("imatge")}<input type="range" id="d-mida" min="100" max="300" value="${S.dinsMida}"></span>
      <button class="btn" data-carpeta='${q(D.path)}'>${ico("carpeta")}Obrir</button></div></div>
    ${D.antiga || D.estat === "sense_logo" ? `<div class="avis-caixa mb fila"><div style="flex:1"><b>Aquesta carpeta té l'estructura d'abans.</b> <span class="suau">Passa-la a la nova perquè la tria funcioni amb el logo.</span></div><button class="btn prim" id="d-estr">${ico("estructura")}Passar-la a la nova</button></div>` : ""}
    <div class="pestanyes">${D.totes.length ? `<button data-p="totes" class="${pest === "totes" ? "on" : ""}">${ico("albums")}Tria · ${h(D.nom_totes)} <em>${num(D.totes.length)}</em></button>` : ""}
      <button data-p="dalt" class="${pest === "dalt" ? "on" : ""}">${ico("imatge")}A la carpeta (amb logo) <em>${num(D.dalt.length)}</em></button></div>
    <p class="suau petit">${pest === "totes"
      ? `Les <b>il·luminades</b> són les que van a la carpeta amb el logo; les fosques, no. Clica una foto per veure-la en gran i passa amb les fletxes: amb la <b>X</b> (o el cercle) la poses o la treus. Són només marques: no es toca res fins que acceptes la tria.`
      : `Les que ara són a la carpeta, amb el logo. Amb la <b>X</b> marques les que vols treure; en acceptar la tria van a la paperera i l'original es queda a ${h(D.nom_totes)}.`}</p>
    ${llista.length ? `<div class="contactes" id="d-fotos" style="--m:${S.dinsMida}px">${llista.map((x, i) => htmlTria(x, i)).join("")}</div>`
      : `<div class="targeta buit-gran">${pest === "dalt" ? `Encara no hi ha cap foto a la carpeta. Tria-les a ${h(D.nom_totes)}.` : "No hi ha res."}</div>`}
    <div class="barra-accio" id="d-barra" hidden></div>`;
  $$("[data-p]").forEach((b) => (b.onclick = () => { S.dinsPest = b.dataset.p; pintaDins(); }));
  $("#d-mida").oninput = (e) => { S.dinsMida = +e.target.value; pintaRang(e.target); const g = $("#d-fotos"); if (g) g.style.setProperty("--m", S.dinsMida + "px"); };
  pintaRang($("#d-mida"));
  if ($("#d-estr")) $("#d-estr").onclick = () => obreEstructura([D.nom]);
  const M = {
    tipus: "tria", es: vol, canvi: teCanvi, canvia: canviaTria, clau: clauFoto,
    desfes: desfesTria,
    resum: () => { const R = resumTria(); return `${plural(R.n, "foto")} a la carpeta${R.posa.length || R.treu.length ? ` · ${num(R.posa.length + R.treu.length)} canvis per acceptar` : ""}`; },
    enTancar: () => { const y = vista().scrollTop; pintaDins(); vista().scrollTop = y; },
  };
  const g = $("#d-fotos");
  if (g) g.onclick = (ev) => {
    const el = ev.target.closest(".foto");
    if (!el) return;
    const i = +el.dataset.i, x = llista[i];
    if (ev.target.closest(".marc")) { canviaTria(x); el.outerHTML = htmlTria(x, i); refrescaTria(); return; }
    obreVisor(llista, i, M);
  };
  refrescaTria();
}

/* El resum de dalt i la barra d'abaix (sense repintar les fotos) */
function refrescaTria() {
  const D = S.dins, T = triaDe(D.nom), R = resumTria(), b = $("#d-barra");
  if (!b) return;
  const fora = D.totes.length - R.n;
  $("#d-resum").innerHTML = `${R.n ? `${plural(R.n, "foto")} a la carpeta` : "Encara no hi ha cap foto a la carpeta"} · ${plural(D.totes.length, "foto")} a ${h(D.nom_totes)}${D.totes.length && fora > 0 ? ` · ${plural(fora, "foto")} no triades` : ""}`;
  b.hidden = !T.canvis.size;
  if (b.hidden) { b.innerHTML = ""; return; }
  b.innerHTML = `<span>${[R.posa.length ? `<b style="color:var(--ok)">${plural(R.posa.length, "foto")}</b> per posar amb el logo` : "", R.treu.length ? `<b style="color:var(--err)">${plural(R.treu.length, "foto")}</b> per treure` : ""].filter(Boolean).join(" · ")}</span>
    <span class="espai"></span>
    <button class="btn fantasma" id="d-desfes" ${T.hist.length ? "" : "disabled"} title="Desfer l'últim canvi (Ctrl+Z)">${ico("refresca")}Desfer</button>
    <button class="btn fantasma" id="d-descarta">Descartar els canvis</button>
    <button class="btn gran prim" id="d-fes">${ico("check")}Acceptar la tria</button>`;
  $("#d-desfes").onclick = () => desfesDins();
  $("#d-descarta").onclick = async () => {
    if (!(await confirma("Descartar els canvis", "Es treuen totes les marques i la carpeta es queda com està ara.", "Descartar-los"))) return;
    T.canvis.clear(); T.hist = []; desaTria(D.nom);
    const y = vista().scrollTop; pintaDins(); vista().scrollTop = y;
  };
  $("#d-fes").onclick = () => aplicaTria();
}
function desfesDins() {
  if (!desfesTria()) return;
  const y = vista().scrollTop; pintaDins(); vista().scrollTop = y;
}
document.addEventListener("keydown", (e) => {
  if (S.vista !== "carpeta" || !S.dins || !$("#visor").hidden || !$("#modal").hidden) return;
  if ((e.ctrlKey || e.metaKey) && (e.key === "z" || e.key === "Z") && !e.target.closest("input,textarea")) { e.preventDefault(); desfesDins(); }
});

async function aplicaTria() {
  const D = S.dins, T = triaDe(D.nom), R = resumTria();
  if (!R.posa.length && !R.treu.length) return;
  const sense = R.treu.filter((x) => !x.totes_path).length;
  const ok = await confirma("Acceptar la tria",
    `${R.posa.length ? `<p><b>${plural(R.posa.length, "foto")}</b> es posen a la carpeta amb el logo.</p>` : ""}
     ${R.treu.length ? `<p><b>${plural(R.treu.length, "foto")}</b> amb el logo van a la paperera. L'original es queda a <b>${h(D.nom_totes)}</b>: si te'n penedeixes, la tornes a marcar.</p>` : ""}
     ${sense ? `<p style="color:var(--avis)">Compte: ${sense === 1 ? "una d'aquestes no té" : `${num(sense)} d'aquestes no tenen`} l'original a ${h(D.nom_totes)}.</p>` : ""}`, "Acceptar");
  if (!ok) return;
  const e = await feina("tria", { nom: D.nom, posa: R.posa.map((x) => x.path), treu: R.treu.map((x) => x.path), _titol: `Tria de «${D.nom}»` }, { silenci: true });
  if (e && e.resultat && e.estat !== "error") {
    const r = e.resultat;
    toast(`<b>Tria feta.</b><br><small>${[r.posades.length ? `${plural(r.posades.length, "foto")} a la carpeta amb el logo` : "", r.tretes.length ? `${plural(r.tretes.length, "foto")} fora (${r.on === "per_esborrar" ? "a _per_esborrar" : "a la paperera"})` : ""].filter(Boolean).join(" · ")}${r.errors && r.errors.length ? ` · ${plural(r.errors.length, "error")}` : ""}</small>`, r.errors && r.errors.length ? "avis" : "ok");
    T.hist = [];
  } else if (e && e.estat === "error") toast("<b>Error</b><br>" + h(e.error), "err");
  S.carp = null;
  // en tornar a llegir la carpeta, les marques que ja s'han fet desapareixen soles
  if (S.vista === "carpeta" && S.dins && S.dins.nom === D.nom) VISTES.carpeta(D.nom);
}
