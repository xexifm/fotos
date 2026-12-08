/* Fotos - carpetes.js
   CARPETES: la biblioteca com un prestatge d'albums, una carpeta per dins (TRIAR:
   treure les que no vols i recuperar-ne de TOTES) i passar les carpetes d'abans a
   l'estructura nova. */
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
      <div class="det">${x.estat === "antiga" ? `<span>${num(x.n_orig)} triades</span>` : `<span>${num(x.n_logo)} amb logo</span>`}${x.te_totes ? `<span>${num(x.n_totes)} a TOTES</span>` : ""}${x.n_video ? `<span>${plural(x.n_video, "vídeo")}</span>` : ""}<span>${mida(x.mida)}</span></div></div>`;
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

/* ================================================================== UNA CARPETA PER DINS (TRIAR) */
S.dinsPest = "dalt";
S.dinsMida = 150;
VISTES.carpeta = async (nom) => {
  vista().innerHTML = `<div class="buit-gran"><svg class="diafragma gira"><use href="#i-diafragma"/></svg></div>`;
  const r = await api().fotos_carpeta(nom);
  if (S.vista !== "carpeta") return;
  if (!r || r.error) { vista().innerHTML = capEina(h(nom), "") + `<div class="avis-caixa">${h(r ? r.error : "No l'he pogut llegir.")}</div>`; return; }
  const abans = S.dins && S.dins.nom === nom ? S.dins : null;
  S.dins = { ...r, treu: abans ? abans.treu : new Set(), posa: abans ? abans.posa : new Set() };
  // les marques de fotos que ja no hi son, fora
  const hi = new Set([...r.dalt, ...r.totes].map((x) => x.path));
  [...S.dins.treu].forEach((p) => { if (!hi.has(p)) S.dins.treu.delete(p); });
  [...S.dins.posa].forEach((p) => { if (!hi.has(p)) S.dins.posa.delete(p); });
  if (!r.dalt.length && r.totes.length) S.dinsPest = "totes";
  pintaDins();
};

function pintaDins() {
  const D = S.dins, falten = D.totes.filter((x) => !x.a_dalt);
  const pest = S.dinsPest;
  const llista = pest === "dalt" ? D.dalt : D.totes;
  const marca = pest === "dalt" ? "treu" : "posa";
  const set = pest === "dalt" ? D.treu : D.posa;
  const nMarc = set.size;
  vista().innerHTML = `<div class="cap"><div><button class="btn petit fantasma tornar" data-ves='${q(["carpetes"])}'>${ico("esq")}Carpetes</button><h1>${h(D.nom)}</h1>
      <p>${D.dalt.length ? `${plural(D.dalt.length, "foto")} a la carpeta` : "Encara no hi ha cap foto a la carpeta"} · ${plural(D.totes.length, "foto")} a ${h(D.nom_totes)}${falten.length && D.dalt.length ? ` · ${plural(falten.length, "foto")} no triades` : ""}</p></div>
    <div class="accions"><span class="mida-mini" title="Mida de les miniatures">${ico("imatge")}<input type="range" id="d-mida" min="100" max="300" value="${S.dinsMida}"></span>
      <button class="btn" data-carpeta='${q(D.path)}'>${ico("carpeta")}Obrir</button></div></div>
    ${D.antiga || D.estat === "sense_logo" ? `<div class="avis-caixa mb fila"><div style="flex:1"><b>Aquesta carpeta té l'estructura d'abans.</b> <span class="suau">Passa-la a la nova perquè la tria funcioni amb el logo.</span></div><button class="btn prim" id="d-estr">${ico("estructura")}Passar-la a la nova</button></div>` : ""}
    <div class="pestanyes"><button data-p="dalt" class="${pest === "dalt" ? "on" : ""}">${ico("imatge")}A la carpeta (amb logo) <em>${num(D.dalt.length)}</em></button>
      <button data-p="totes" class="${pest === "totes" ? "on" : ""}">${ico("albums")}${h(D.nom_totes)} <em>${num(D.totes.length)}</em></button></div>
    <p class="suau petit">${pest === "dalt"
      ? `Clica una foto per veure-la en gran i passa amb les fletxes. Amb la <b>X</b> marques les que no vols: en acabar, «Treure» les envia a la paperera. L'original sempre es queda a ${h(D.nom_totes)}.`
      : `Totes les fotos, sense logo. Les que no són a la carpeta les pots tornar a posar (amb el logo) marcant-les amb el <b>+</b>.`}</p>
    ${llista.length ? `<div class="contactes" id="d-fotos" style="--m:${S.dinsMida}px">${llista.map((x, i) => htmlFoto(x, i, {
        marca: pest === "dalt" || !x.a_dalt ? marca : "", marcada: set.has(x.path), cls: pest === "totes" && x.a_dalt ? "ja-dalt" : "" })).join("")}</div>`
      : `<div class="targeta buit-gran">${pest === "dalt" ? `No hi ha cap foto amb logo. Ves a ${h(D.nom_totes)} per posar-n'hi.` : "No hi ha res."}</div>`}
    ${nMarc ? `<div class="barra-accio"><span class="suau">${pest === "dalt" ? `${plural(nMarc, "foto")} per treure` : `${plural(nMarc, "foto")} per posar a la carpeta`}</span><span class="espai"></span>
      <button class="btn fantasma" id="d-desmarca">Desmarcar</button>
      <button class="btn gran ${pest === "dalt" ? "perill" : "prim"}" id="d-fes">${pest === "dalt" ? `${ico("paperera")}Treure-les` : `${ico("mes")}Posar-les amb el logo`}</button></div>` : ""}`;
  $$("[data-p]").forEach((b) => (b.onclick = () => { S.dinsPest = b.dataset.p; pintaDins(); }));
  $("#d-mida").oninput = (e) => { S.dinsMida = +e.target.value; pintaRang(e.target); const g = $("#d-fotos"); if (g) g.style.setProperty("--m", S.dinsMida + "px"); };
  pintaRang($("#d-mida"));
  if ($("#d-estr")) $("#d-estr").onclick = () => obreEstructura([D.nom]);
  const M = {
    tipus: marca,
    es: (x) => set.has(x.path),
    canvia: (x) => { if (pest === "totes" && x.a_dalt) return; set.has(x.path) ? set.delete(x.path) : set.add(x.path); },
    resum: () => `${num(set.size)} ${pest === "dalt" ? "per treure" : "per posar"}`,
    enTancar: () => pintaDins(),
  };
  $$("#d-fotos .foto").forEach((el) => (el.onclick = (ev) => {
    const x = llista[+el.dataset.i];
    if (ev.target.closest(".marc")) { M.canvia(x); el.classList.toggle("marcada", set.has(x.path)); actualitzaBarraDins(); return; }
    obreVisor(llista, +el.dataset.i, pest === "totes" && !falten.length ? null : M);
  }));
  if ($("#d-desmarca")) $("#d-desmarca").onclick = () => { set.clear(); pintaDins(); };
  if ($("#d-fes")) $("#d-fes").onclick = () => (pest === "dalt" ? treuFotos() : posaFotos());
}
function actualitzaBarraDins() {
  // la barra d'abaix apareix/desapareix: el mes senzill es repintar mantenint la posicio
  const y = vista().scrollTop;
  pintaDins();
  vista().scrollTop = y;
}
async function treuFotos() {
  const D = S.dins, paths = [...D.treu];
  if (!(await confirma(`Treure ${plural(paths.length, "foto")}`, `Les fotos amb logo van a la paperera. Els originals continuen a <b>${h(D.nom_totes)}</b>: si te'n penedeixes, les pots tornar a posar des d'allà.`, "Treure-les"))) return;
  const e = await feina("treu", { nom: D.nom, paths, _titol: `Tria de «${D.nom}»: traient ${paths.length}` }, { silenci: true });
  if (e && e.resultat) {
    toast(`${plural(e.resultat.fetes.length, "foto")} fora${e.resultat.on === "per_esborrar" ? " (a la carpeta _per_esborrar de la biblioteca)" : " (a la paperera)"}.`, "ok");
    D.treu.clear();
  }
  S.carp = null;
  if (S.vista === "carpeta") VISTES.carpeta(D.nom);
}
async function posaFotos() {
  const D = S.dins, paths = [...D.posa];
  const e = await feina("recupera", { nom: D.nom, paths, _titol: `Tria de «${D.nom}»: posant-ne ${paths.length}` }, { silenci: true });
  if (e && e.resultat) { toast(`${plural(e.resultat.fetes.length, "foto")} a la carpeta, amb el logo.`, "ok"); D.posa.clear(); }
  S.carp = null;
  if (S.vista === "carpeta") VISTES.carpeta(D.nom);
}
