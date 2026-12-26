/* Fotos - organitza.js
   ORGANITZAR una carpeta ja importada (el boto "Organitzar" de dins de cada carpeta):
     - canviar-li el nom,
     - ajuntar-la amb una altra (les dues queden en una de sola),
     - moure'n fotos a una altra carpeta o a una de nova (partir-la): es tria foto per foto,
       amb Majuscules+clic un tros, o tota una sessio amb un clic. A "Sense classificar", tambe.
   Amb cada foto hi van el seu RAW, la versio amb logo i les marques de la tria (nucli/organitza.py). */
"use strict";

S.mou = null;            // {nom, sel: Set de rutes, ult} mentre es trien fotos per moure

const ES_ORGANITZA = ["mou_fotos", "ajunta", "reanomena"];
/* On es poden posar fotos: les de l'estructura nova i les buides */
const potRebre = (x) => x.estat === "nova" || x.estat === "buida";

async function llistaCarpetes() {
  if (!S.carp) { const e = await feina("carpetes", {}); if (teResultat(e)) { S.carp = e.resultat; actualitzaXips(); } }
  return S.carp ? S.carp.carpetes : [];
}
/* Les marques de la tria es desen soles; abans de moure res, que ja ho estiguin */
async function marquesDesades(nom) { const T = S.tries[nom]; for (let i = 0; T && (T.desant || T.brut) && i < 40; i++) await dorm(50); }

/* Quan una feina d'aquestes s'acaba (tambe si continuava despres d'una pausa): el que hi ha a la finestra, al dia.
   La crida segueixFeina(). */
async function despresOrganitza(tipus, p, r) {
  r = r || {};
  if (tipus === "reanomena") {
    S.tries = {};
    (r.fetes || []).forEach(([vell, nou]) => canviaNomImp(vell, nou));
    if (S.dins && (r.fetes || []).some(([vell]) => vell === S.dins.nom)) S.dins = null;
    if ((r.fetes || []).length <= 3) await refrescaCarpeta(...(r.fetes || []).flat()); else S.carp = null;
    return;
  }
  delete S.tries[p.nom]; delete S.tries[p.desti];          // les marques han canviat de carpeta: es tornen a llegir
  if (r.buida) canviaNomImp(p.nom, p.desti);
  else if (S.imp && !S.imp.r.carpetes.some((x) => x.toLowerCase() === p.desti.toLowerCase())) S.imp.r.carpetes.unshift(p.desti);
  await refrescaCarpeta(p.nom, p.desti);
  if (S.vista === "carpeta" && S.dins && [p.nom, p.desti].includes(S.dins.nom)) {
    if (r.buida && S.dins.nom === p.nom) mostra("carpeta", p.desti);
    else await VISTES.carpeta(S.dins.nom);
  } else if (["carpetes", "inici"].includes(S.vista)) mostra(S.vista);
}
/* Engega una d'aquestes feines des de dins de la carpeta. Mentrestant no s'ensenyen les fotos: a Windows,
   si se n'estan fent les miniatures, no es poden moure. */
async function fesOrganitza(tipus, params) {
  const nom = S.dins.nom;
  S.mou = null;
  vista().innerHTML = `<div class="targeta buit-gran"><svg class="diafragma gira"><use href="#i-diafragma"/></svg><b>${h(params._titol)}</b><div class="suau mt petit" id="mv-text"></div></div>`;
  await marquesDesades(nom);
  const e = await feina(tipus, params, { silenci: true, enProgres: (x) => { const p = $("#mv-text"); if (p) p.textContent = x.estat === "en_cua" ? "A la cua: començarà quan acabi el que hi ha en marxa. Pots anar fent una altra cosa." : x.text || ""; } });
  const bona = tipus === "reanomena" && e && e.resultat && (e.resultat.fetes || []).length;
  if (!bona && $("#mv-text")) await VISTES.carpeta(nom);
  return e;
}
function avisaOrganitza(e, titol, desti) {
  if (!e || e.estat === "aturada") return;
  if (e.estat === "error") { toast("<b>No s'ha pogut fer</b><br>" + h(e.error), "err"); return; }
  const r = e.resultat || {}, errs = r.errors || [];
  const notes = [(r.renomenades || []).length ? `${plural(r.renomenades.length, "foto")} amb un altre nom, perquè n'hi havia una altra que es deia igual` : "",
    r.repetides ? `${plural(r.repetides, "fitxer")} repetits, a la paperera` : "",
    errs.length ? `${plural(errs.length, "foto")} no s'${errs.length === 1 ? "ha" : "han"} pogut moure: ${h(errs.slice(0, 3).map((x) => x.join(": ")).join("; "))}` : ""].filter(Boolean);
  toast(`<b>${titol}</b>${notes.length ? `<br><small>${notes.join(".<br>")}.</small>` : ""}`, errs.length ? "avis" : "ok", desti ? () => mostra("carpeta", desti) : null);
}

/* ------------------------------------------------------------------ el menu */
function obreOrganitzar() {
  const D = S.dins, nova = potRebre(D), fotos = D.totes.length + (D.altres || []).length + D.dalt.length;
  const op = (id, ic, t, sub, ok) => `<button class="opcio" id="${id}" ${ok ? "" : "disabled"}>${ico(ic)}<span><b>${t}</b><small>${sub}</small></span></button>`;
  const abans = "Primer passa-la a l'estructura nova.";
  const m = modal(`<div class="fila mb"><h2 style="margin:0">Organitzar «${h(D.nom)}»</h2><span class="espai"></span><button class="ico" onclick="tancaModal()">${ico("x")}</button></div>
    <div class="opcions">
      ${op("o-nom", "llapis", "Canviar-li el nom", "Les fotos no es toquen.", true)}
      ${op("o-mou", "tisores", "Moure fotos o partir-la", nova ? "Tria unes quantes fotos, o una sessió sencera, i passa-les a una altra carpeta o a una de nova." : abans, nova && fotos)}
      ${op("o-ajunta", "uneix", "Ajuntar-la amb una altra", nova ? "Les dues carpetes queden en una de sola." : abans, nova)}
    </div>`);
  $("#o-nom", m).onclick = () => obreCanviaNom();
  $("#o-mou", m).onclick = () => { tancaModal(); comencaMoure(); };
  $("#o-ajunta", m).onclick = () => obreAjuntar();
}

/* ------------------------------------------------------------------ canviar el nom */
async function obreCanviaNom() {
  const D = S.dins, L = await llistaCarpetes();
  const m = modal(`<h2>Canviar el nom</h2><p class="suau">Només canvia el nom de la carpeta, aquí i a la còpia de seguretat. Si la tens oberta en una finestra del Windows, tanca-la abans.</p>
    <input type="text" id="cn-nom" value="${h(D.nom)}" spellcheck="false" style="width:100%"><div class="petit mt" id="cn-err" style="min-height:20px;color:var(--err)"></div>
    <div class="fila dreta mt"><button class="btn fantasma" onclick="tancaModal()">Cancel·lar</button><button class="btn prim" id="cn-fes">${ico("check")}Canviar-lo</button></div>`);
  const inp = $("#cn-nom", m), nou = () => inp.value.trim();
  const err = () => (nou() === D.nom ? "" : errorNom(nou()) || (L.some((x) => x.nom !== D.nom && x.nom.toLowerCase() === nou().toLowerCase()) ? "Ja hi ha una carpeta amb aquest nom. Si les vols juntes, fes servir «Ajuntar-la amb una altra»." : ""));
  const mira = () => { $("#cn-err", m).textContent = err(); $("#cn-fes", m).disabled = !!err() || nou() === D.nom; };
  inp.oninput = mira; mira();
  inp.focus();
  const ini = (/^\d{4}-\d{2}(-\d{2})? */.exec(D.nom) || [""])[0].length;
  inp.setSelectionRange(ini, D.nom.length);          // el lloc triat: la data normalment es queda
  const fes = async () => {
    if (err() || nou() === D.nom) return;
    const n = nou();
    tancaModal();
    const e = await fesOrganitza("reanomena", { canvis: [[D.nom, n]], _titol: `Nom nou: ${n}` });
    const r = (e && e.resultat) || {}, mal = (r.errors || [])[0];
    if (mal) toast(`<b>No s'ha pogut canviar el nom</b><br><small>${h(mal[1])}</small>`, "err");
    else if ((r.fetes || []).length) { toast(`<b>Ara es diu ${h(n)}</b>`, "ok"); if (S.vista === "carpeta" && $("#mv-text")) mostra("carpeta", n); }
    else avisaOrganitza(e, "");
  };
  $("#cn-fes", m).onclick = fes;
  inp.onkeydown = (ev) => { if (ev.key === "Enter") fes(); };
}

/* ------------------------------------------------------------------ ajuntar-ne dues */
async function obreAjuntar() {
  const D = S.dins, L = await llistaCarpetes();
  const jo = L.find((x) => x.nom === D.nom) || { nom: D.nom, des: "" };
  const lluny = (x) => (jo.des && x.des ? Math.abs(Date.parse(x.des) - Date.parse(jo.des)) : 1e15);
  const altres = L.filter((x) => x.nom !== D.nom && potRebre(x)).sort((a, b) => lluny(a) - lluny(b) || a.nom.localeCompare(b.nom));
  if (!altres.length) { modal(`<h2>Ajuntar «${h(D.nom)}»</h2><p class="suau">No hi ha cap altra carpeta amb l'estructura nova per ajuntar-la.</p><div class="fila dreta"><button class="btn" onclick="tancaModal()">Tancar</button></div>`); return; }
  let amb = "", queda = "";
  const pinta = () => {
    const x = altres.find((y) => y.nom === amb);
    const m = modal(`<h2>Ajuntar «${h(D.nom)}» amb una altra</h2>
      <p class="suau">Totes les fotos de les dues queden juntes (també els RAW, els vídeos i la tria que ja hi has fet), i l'altra carpeta desapareix.</p>
      <select id="aj-amb" style="width:100%"><option value="">Amb quina? (primer, les de dates més properes)</option>${altres.map((y) => `<option value="${h(y.nom)}" ${y.nom === amb ? "selected" : ""}>${h(y.nom)} · ${plural(y.n_totes, "foto")}</option>`).join("")}</select>
      ${x ? `<div class="mt"><div class="petit suau" style="margin-bottom:6px">Com s'ha de dir?</div>${[D.nom, x.nom].map((n) => `<label class="fila radio"><input type="radio" name="aj-q" value="${h(n)}" ${n === queda ? "checked" : ""}><b>${h(n)}</b></label>`).join("")}</div>` : ""}
      <div class="fila dreta mt2"><button class="btn fantasma" onclick="tancaModal()">Cancel·lar</button><button class="btn prim" id="aj-fes" ${x ? "" : "disabled"}>${ico("uneix")}Ajuntar-les</button></div>`);
    $("#aj-amb", m).onchange = (e) => {
      amb = e.target.value;
      const y = altres.find((z) => z.nom === amb);
      queda = y && y.des && jo.des && y.des < jo.des ? y.nom : D.nom;            // el de la que comenca abans
      pinta();
    };
    $$('[name="aj-q"]', m).forEach((r) => (r.onchange = () => { queda = r.value; }));
    $("#aj-fes", m).onclick = async () => {
      const nom = queda === D.nom ? amb : D.nom, desti = queda;
      tancaModal();
      const e = await fesOrganitza("ajunta", { nom, desti, _titol: `Ajuntant «${nom}» i «${desti}»` });
      avisaOrganitza(e, e && e.resultat && !e.resultat.buida ? `Ajuntades a ${h(desti)}, però a «${h(nom)}» encara hi queden coses` : `Ara tot és a ${h(desti)}`, desti);
    };
  };
  pinta();
}

/* ------------------------------------------------------------------ triar fotos i moure-les */
function comencaMoure() { S.mou = { nom: S.dins.nom, sel: new Set(), ult: -1 }; vista().scrollTop = 0; pintaMou(); }
function deixaMoure() { S.mou = null; vista().scrollTop = 0; pintaDins(); }
/* Tot el que es pot moure: les fotos, els videos i RAW sense foto, i les amb logo que no tenen l'original */
function peces(D) {
  const l = [...(D.sense_classificar ? D.dalt : D.totes), ...(D.sense_classificar ? [] : D.dalt.filter((x) => !x.totes_path)), ...(D.altres || [])];
  return l.sort((a, b) => a.mtime - b.mtime || (a.nom < b.nom ? -1 : 1));
}
const cfgImp = () => (S.ini.config && S.ini.config.importar) || {};
/* El dia d'una foto (acaba a les 6 del mati, com a Importar) */
function diaDe(t) {
  const d = new Date((t - 3600 * (cfgImp().tall_hora ?? 6)) * 1000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
const horaDe = (t) => { const d = new Date(t * 1000); return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };
/* Les sessions: un tros nou cada cop que hi ha una pausa llarga (la mateixa que a Importar) */
function sessions(l) {
  const pausa = 60 * (cfgImp().pausa_sessio || 60), out = [];
  l.forEach((x, i) => { if (!i || x.mtime - l[i - 1].mtime >= pausa) out.push({ ini: i, l: [] }); out[out.length - 1].l.push(x); });
  return out;
}
function pintaMou() {
  const D = S.dins, M = S.mou, L = peces(D), SS = sessions(L);
  M.sel = new Set(L.filter((x) => M.sel.has(x.path)).map((x) => x.path));          // les que ja no hi son, fora
  const fila = (x, i) => `<div class="foto mou ${M.sel.has(x.path) ? "triada" : ""} ${VERT.has(x.mini) ? "vert" : ""}" data-i="${i}">
      ${x.mini ? `<img loading="lazy" decoding="async" src="${h(x.mini)}" alt="">` : `<div class="sense">${ico(x.tipus === "video" ? "video" : "imatge")}</div>`}
      <span class="hora">${h(x.hora || "")}</span>${x.tipus === "raw" || x.tipus === "video" ? `<span class="xip-tipus">${x.tipus === "raw" ? "RAW" : "VÍDEO"}</span>` : ""}
      <span class="marc">${ico("check")}</span>${x.mini ? `<button class="veu" title="Veure-la en gran">${ico("ull")}</button>` : ""}</div>`;
  vista().innerHTML = `<div class="cap"><div><button class="btn petit fantasma tornar" id="m-torna">${ico("esq")}${h(D.nom)}</button><h1>Moure fotos</h1>
      <p>Tria les que vols passar a una altra carpeta. Amb cadascuna hi van el seu RAW, la versió amb logo i la tria que hi hagis fet.</p></div>
      <div class="accions"><span class="mida-mini" title="Mida de les miniatures">${ico("imatge")}<input type="range" id="d-mida" min="100" max="300" value="${S.dinsMida}"></span></div></div>
    <p class="suau petit">Clica les fotos, o <kbd>Majúscules</kbd> + clic per triar-ne un tros seguit.${SS.length > 1 ? " Amb <b>Triar la sessió</b> les agafes totes de cop." : ""}</p>
    <div id="m-fotos">${SS.map((s, si) => { const a = s.l[0].mtime, b = s.l[s.l.length - 1].mtime, d = diaDe(a), d2 = diaDe(b);
      return `<div class="sessio-cap"><b>${h(textDies(d, d2))}</b><span class="suau">${horaDe(a)}–${horaDe(b)} · ${plural(s.l.length, s.l.every((x) => x.mini) ? "foto" : "fitxer")}</span><button class="btn petit" data-ses="${si}"></button></div>
      <div class="contactes" style="--m:${S.dinsMida}px">${s.l.map((x, j) => fila(x, s.ini + j)).join("")}</div>`; }).join("") || `<div class="targeta buit-gran">No hi ha cap foto.</div>`}</div>
    <div class="barra-accio" id="m-barra"></div>`;
  $("#m-torna").onclick = deixaMoure;
  $("#d-mida").oninput = (e) => { S.dinsMida = +e.target.value; pintaRang(e.target); $$("#m-fotos .contactes").forEach((g) => g.style.setProperty("--m", S.dinsMida + "px")); };
  pintaRang($("#d-mida"));
  const posa = (x, si) => (si ? M.sel.add(x.path) : M.sel.delete(x.path));
  const refresca = () => {
    $$("#m-fotos .foto").forEach((el) => el.classList.toggle("triada", M.sel.has(L[+el.dataset.i].path)));
    $$("[data-ses]").forEach((b) => { const s = SS[+b.dataset.ses], tota = s.l.every((x) => M.sel.has(x.path)); b.innerHTML = tota ? `${ico("x")}Deixar-la` : `${ico("check")}${SS.length > 1 ? "Triar la sessió" : "Triar-les totes"}`; b.classList.toggle("on-posa", tota); });
    const n = M.sel.size;
    $("#m-barra").innerHTML = `<span>${n ? `<b style="color:var(--ambar)">${plural(n, "triada", "triades")}</b> de ${num(L.length)}` : `<span class="suau">Encara no n'has triat cap.</span>`}</span><span class="espai"></span>
      ${n ? `<button class="btn fantasma" id="m-cap">No triar-ne cap</button>` : ""}<button class="btn fantasma" id="m-no">Cancel·lar</button>
      <button class="btn gran prim" id="m-fes" ${n ? "" : "disabled"}>${ico("fletxa")}Passar-les a…</button>`;
    $("#m-no").onclick = deixaMoure;
    if ($("#m-cap")) $("#m-cap").onclick = () => { M.sel.clear(); M.ult = -1; refresca(); };
    $("#m-fes").onclick = () => obreDesti(L);
  };
  $$("[data-ses]").forEach((b) => (b.onclick = () => { const s = SS[+b.dataset.ses], si = !s.l.every((x) => M.sel.has(x.path)); s.l.forEach((x) => posa(x, si)); refresca(); }));
  const ambMini = L.filter((x) => x.mini);
  const VM = {
    tipus: "posa", es: (x) => M.sel.has(x.path), canvia: (x) => posa(x, !M.sel.has(x.path)),
    textos: ["Triada", "Triar-la", "triar / no"], resum: () => plural(M.sel.size, "triada", "triades"), enTancar: refresca,
    // partir-la: d'aquesta foto fins al final
    extra: { html: () => `<button class="btn" id="vs-extra" title="Tria aquesta foto i totes les que venen després">${ico("tisores")}Triar des d'aquí fins al final</button>`,
      fes: (x) => { L.slice(L.indexOf(x)).forEach((y) => posa(y, true)); pintaVisor(); } },
  };
  $("#m-fotos").onclick = (ev) => {
    const el = ev.target.closest(".foto");
    if (!el) return;
    const i = +el.dataset.i, x = L[i];
    if (ev.target.closest(".veu")) { obreVisor(ambMini, ambMini.indexOf(x), VM); return; }
    const si = !M.sel.has(x.path);
    if (ev.shiftKey && M.ult >= 0) for (let j = Math.min(i, M.ult); j <= Math.max(i, M.ult); j++) posa(L[j], true);
    else posa(x, si);
    M.ult = i;
    refresca();
  };
  refresca();
}

/* On van les triades: una carpeta nova o una que ja tens */
async function obreDesti(L) {
  const D = S.dins, M = S.mou, tria = L.filter((x) => M.sel.has(x.path)), C = await llistaCarpetes();
  if (!tria.length || !C) return;
  const d0 = diaDe(tria[0].mtime), d1 = diaDe(tria[tria.length - 1].mtime);
  const altres = C.filter((x) => x.nom !== D.nom && potRebre(x));
  // una que ja tens d'aquests dies (la que en te menys: la mes seva)
  const seva = altres.filter((x) => x.des && x.des <= d0 && d1 <= x.fins).sort((a, b) => (Date.parse(a.fins) - Date.parse(a.des)) - (Date.parse(b.fins) - Date.parse(b.des)))[0];
  const O = { mode: seva && D.sense_classificar ? "tens" : "nova", nom: d0 + " ", desti: seva ? seva.nom : "" };
  const totes = tria.length === L.length && !D.sense_classificar;
  const m = modal(`<h2>Passar ${plural(tria.length, tria.every((x) => x.mini) ? "foto" : "fitxer")} a…</h2><p class="suau">${h(textDies(d0, d1))}, ara a «${h(D.nom)}».</p>
    <div class="segment mt" id="ds-mode"></div><div class="mt" id="ds-on"></div><div class="petit mt" id="ds-nota" style="min-height:20px"></div>
    ${totes ? `<p class="petit suau">Són totes: «${h(D.nom)}» quedarà buida i desapareixerà.</p>` : ""}
    <div class="fila dreta mt"><button class="btn fantasma" onclick="tancaModal()">Cancel·lar</button><button class="btn prim" id="ds-fes">${ico("check")}Passar-les-hi</button></div>`);
  const desti = () => (O.mode === "nova" ? O.nom.trim() : O.desti);
  const jaHiEs = () => C.find((x) => x.nom.toLowerCase() === desti().toLowerCase());
  const err = () => {
    if (O.mode === "tens") return O.desti ? "" : "Tria a quina carpeta.";
    const y = jaHiEs();
    return errorNom(O.nom) || (y && y.nom === D.nom ? "És la carpeta on són ara." : y && !potRebre(y) ? "Ja hi ha una carpeta amb aquest nom, i no s'hi poden posar fotos." : "");
  };
  const mira = () => {
    const x = err(), y = O.mode === "nova" && !x && jaHiEs();
    $("#ds-nota", m).innerHTML = x ? `<span style="color:var(--${O.mode === "nova" && O.nom.trim() === d0 ? "apagat" : "err"})">${h(x)}</span>` : y ? `<span style="color:var(--avis)">Aquesta carpeta ja existeix: s'hi afegeixen.</span>` : "";
    $("#ds-fes", m).disabled = !!x;
  };
  const pinta = () => {
    $("#ds-mode", m).innerHTML = [["nova", "carpeta-nova", "Una carpeta nova"], ["tens", "carpeta", "Una que ja tens"]].map(([v, ic, t]) => `<button data-v="${v}" class="${O.mode === v ? "on" : ""}" ${v === "tens" && !altres.length ? "disabled" : ""}>${ico(ic)}${t}</button>`).join("");
    $$("#ds-mode button", m).forEach((b) => (b.onclick = () => { O.mode = b.dataset.v; pinta(); }));
    $("#ds-on", m).innerHTML = O.mode === "nova" ? `<input type="text" id="ds-nom" value="${h(O.nom)}" placeholder="2026-12-05 Lloc" spellcheck="false" style="width:100%">`
      : `<select id="ds-tens" style="width:100%"><option value="">Tria la carpeta…</option>${altres.map((x) => `<option value="${h(x.nom)}" ${x.nom === O.desti ? "selected" : ""}>${h(x.nom)}${seva && x === seva ? " (d'aquests dies)" : ""}</option>`).join("")}</select>`;
    if ($("#ds-nom", m)) { const i = $("#ds-nom", m); i.oninput = () => { O.nom = i.value; mira(); }; i.onkeydown = (ev) => { if (ev.key === "Enter" && !err()) $("#ds-fes", m).click(); }; i.focus(); i.setSelectionRange(i.value.length, i.value.length); }
    else $("#ds-tens", m).onchange = (e) => { O.desti = e.target.value; mira(); };
    mira();
  };
  pinta();
  $("#ds-fes", m).onclick = async () => {
    if (err()) return;
    const y = jaHiEs(), on = y ? y.nom : desti();
    tancaModal();
    const e = await fesOrganitza("mou_fotos", { nom: D.nom, paths: tria.map((x) => x.path), desti: on, nova: !y, _titol: `${plural(tria.length, "foto")} a «${on}»` });
    avisaOrganitza(e, `${plural((e && e.resultat && e.resultat.fotos) || 0, "foto")} a ${h(on)}`, on);
  };
}
