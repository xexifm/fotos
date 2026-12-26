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
// importada (ja te TOTES) pero encara sense cap foto a la carpeta
const perTriar = (x) => x.estat === "nova" && x.n_totes > 0 && !x.n_logo;
// tries comencades i sense acceptar: {carpeta: quants canvis} (tries.json)
S.mitges = {};
const llegeixMitges = async () => { try { S.mitges = (await api().tries_a_mitges()) || {}; } catch (e) { S.mitges = {}; } };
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
  await llegeixMitges();
  if (S.vista === "carpetes") pintaCarpetes();
};

function pintaCarpetes() {
  const c = $("#c-cos");
  if (!c || !S.carp) return;
  const L = S.carp, est = L.estats || {};
  const txt = S.carpText.trim().toLowerCase();
  const passa = (x) => (S.carpFiltre === "totes" || x.estat === S.carpFiltre || (S.carpFiltre === "per_triar" && perTriar(x)) || (S.carpFiltre === "a_mitges" && S.mitges[x.nom])) && (!txt || x.nom.toLowerCase().includes(txt));
  const llista = L.carpetes.filter(passa);
  const antigues = (est.antiga || 0) + (est.sense_logo || 0);
  const senseDia = L.carpetes.filter(senseDiaAlNom).length;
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
      <div class="det">${S.mitges[x.nom] ? `<span style="color:var(--ambar)" title="Canvis marcats que encara no has acceptat">${num(S.mitges[x.nom])} per acceptar</span>` : ""}${x.estat === "antiga" ? `<span>${num(x.n_orig)} triades</span>` : (perTriar(x) ? `<span style="color:var(--ambar)">per triar</span>` : `<span>${num(x.n_logo)} amb logo</span>`)}${x.te_totes ? `<span>${num(x.n_totes)} a TOTES</span>` : ""}${x.n_video ? `<span>${plural(x.n_video, "vídeo")}</span>` : ""}<span>${mida(x.mida)}</span></div></div>`;
  }).join("");
  c.innerHTML = `
    ${antigues ? `<div class="avis-caixa mb fila"><div style="flex:1"><b>${plural(antigues, "carpeta")} amb l'estructura d'abans.</b>
        <span class="suau">A la nova, quan entres a la carpeta ja hi tens les fotos amb el logo, i a TOTES totes les altres.</span></div>
        <button class="btn prim" id="c-estructura">${ico("estructura")}Veure com quedaria</button></div>` : ""}
    ${senseDia && !localStorage.getItem("noms-amaga") ? `<div class="targeta mb fila" style="padding:12px 16px"><div style="flex:1"><b>${plural(senseDia, "carpeta")} sense el dia al nom.</b>
        <span class="suau">Amb el primer dia (<code>2026-09-11 Catalunya nord</code>) queden ben ordenades al Windows encara que n'hi hagi moltes el mateix mes.</span></div>
        <button class="btn fantasma petit" id="c-noms-no">Ara no</button><button class="btn" id="c-noms">${ico("calendari")}Posar-hi el dia</button></div>` : ""}
    <div class="fila mb"><div class="pastilles">${[["totes", "Totes", L.carpetes.length], ["per_triar", "Per triar", L.carpetes.filter(perTriar).length], ["a_mitges", "Tria a mitges", L.carpetes.filter((x) => S.mitges[x.nom]).length], ["nova", "Estructura nova", est.nova], ["antiga", "Estructura d'abans", est.antiga], ["sense_logo", "Sense logo", est.sense_logo], ["no_tocar", "No es toquen", est.no_tocar]]
      .filter(([v, , n]) => v === "totes" || n).map(([v, t, n]) => `<button class="pastilla ${S.carpFiltre === v ? "on" : ""}" data-filtre="${v}">${t} <em>${num(n || 0)}</em></button>`).join("")}</div>
      <span class="espai"></span><span class="fila" style="flex-wrap:nowrap;white-space:nowrap"><span class="apagat petit">${h(L.biblioteca)} · ${num(L.n_fitxers)} fitxers</span>
      <button class="ico" title="Obrir la carpeta" data-carpeta='${q(L.biblioteca)}'>${ico("carpeta")}</button></span></div>
    ${llista.length ? `<div class="albums">${albums}</div>` : `<div class="targeta buit-gran">Cap carpeta${txt ? " amb aquest nom" : ""}.</div>`}`;
  $$("[data-filtre]", c).forEach((b) => (b.onclick = () => { S.carpFiltre = b.dataset.filtre; pintaCarpetes(); }));
  $$("[data-obre-c]", c).forEach((b) => (b.onclick = () => mostra("carpeta", JSON.parse(b.dataset.obreC))));
  if ($("#c-estructura")) $("#c-estructura").onclick = () => obreEstructura();
  if ($("#c-noms")) $("#c-noms").onclick = () => obreNoms();
  if ($("#c-noms-no")) $("#c-noms-no").onclick = () => { localStorage.setItem("noms-amaga", "1"); pintaCarpetes(); };
}
// "2026-09 Catalunya nord": te mes pero no dia (les que no es toquen, a part)
const senseDiaAlNom = (x) => x.any && /^\d{4}-\d{2}(?!-\d)\b/.test(x.nom) && x.estat !== "no_tocar";

/* ================================================================== EL DIA AL NOM
   Les carpetes d'abans (2026-09 Catalunya nord) passen a portar el primer dia de les fotos
   (2026-09-11 Catalunya nord). Primer es mira i es veu com quedaria; es pot canviar el nom. */
async function obreNoms() {
  const tit = "Posar el dia al nom de les carpetes";
  const m = modal(`<h2>${tit}</h2><div class="buit-gran"><svg class="diafragma gira"><use href="#i-diafragma"/></svg>Mirant el primer dia de cada carpeta…<div class="apagat petit mt">El primer cop llegeix la data de cada foto i triga una mica.</div></div>`, { ample: true });
  const e = await feina("pla_noms", {});
  if (!teResultat(e)) { tancaModal(); return; }
  const P = e.resultat;
  if (!P.carpetes.length) { m.innerHTML = `<h2>${tit}</h2><p class="suau">No hi ha cap carpeta per canviar.</p><div class="fila dreta"><button class="btn" onclick="tancaModal()">Tancar</button></div>`; return; }
  const nou = {}, sel = new Set();
  P.carpetes.forEach((x) => { nou[x.nom] = x.nou; if (!x.conflicte) sel.add(x.nom); });
  const err = (x) => {
    const n = (nou[x.nom] || "").trim();
    if (!n) return "Posa-li un nom.";
    if (/[<>:"/\\|?*]/.test(n)) return "Caràcters no vàlids.";
    if (/[. ]$/.test(n)) return "No pot acabar amb un punt.";
    if (n === x.nom) return "És el mateix nom.";
    if (((S.carp && S.carp.carpetes) || []).some((y) => y.nom.toLowerCase() === n.toLowerCase() && y.nom !== x.nom)) return "Ja n'hi ha una amb aquest nom.";
    if (P.carpetes.some((y) => y !== x && sel.has(y.nom) && (nou[y.nom] || "").trim().toLowerCase() === n.toLowerCase())) return "Dues amb el mateix nom.";
    return "";
  };
  const valides = () => P.carpetes.filter((x) => sel.has(x.nom) && !err(x));
  const pinta = () => {
    m.innerHTML = `<div class="fila mb"><h2 style="margin:0">${tit}</h2><span class="espai"></span><button class="ico" onclick="tancaModal()">${ico("x")}</button></div>
      <p class="suau petit">Només canvia el nom de la carpeta (les fotos no es toquen), i es fa el mateix a la còpia de seguretat perquè no hi quedin repetides. El dia és el de la primera foto d'aquell mes; si no t'agrada, canvia'l. Tanca abans les finestres del Windows que tinguin obertes aquestes carpetes.</p>
      <div class="fila"><b>${plural(valides().length, "carpeta")} triades</b><span class="espai"></span><button class="btn fantasma petit" id="n-totes">Totes</button><button class="btn fantasma petit" id="n-cap">Cap</button></div>
      ${P.carpetes.map((x) => `<div class="pla-fila"><input type="checkbox" data-n='${q(x.nom)}' ${sel.has(x.nom) ? "checked" : ""}>
        ${x.portada ? `<img src="${h(x.portada)}" alt="">` : `<span class="buida"></span>`}
        <div><div class="fila" style="gap:10px"><span class="suau" style="min-width:190px">${h(x.nom)}</span>${ico("fletxa")}<input type="text" data-nou='${q(x.nom)}' value="${h(nou[x.nom])}" spellcheck="false" style="flex:1;max-width:380px"></div>
          <div class="ops"><span class="etiqueta">${x.dies[0] !== x.dies[1] ? `fotos del ${h(dataCurta(x.dies[0]))} al ${h(dataCurta(x.dies[1]))}` : `fotos del ${h(dataCurta(x.dies[0]))}`}</span>
          ${x.abans ? `<span class="etiqueta ambar" title="Fotos d'un mes anterior al del nom: no compten per al dia">${plural(x.abans, "foto")} d'un mes anterior</span>` : ""}
          ${x.conflicte ? `<span class="etiqueta err">${h(x.conflicte)}</span>` : err(x) && sel.has(x.nom) ? `<span class="etiqueta err">${h(err(x))}</span>` : ""}</div></div></div>`).join("")}
      ${P.sense.length ? `<p class="apagat petit mt">No es canvien: ${P.sense.map((x) => `${h(x.nom)} (${h(x.motiu)})`).join(", ")}.</p>` : ""}
      <div class="fila dreta mt2"><button class="btn fantasma" onclick="tancaModal()">Ara no</button><button class="btn prim" id="n-fes" ${valides().length ? "" : "disabled"}>${ico("check")}Canviar el nom a ${plural(valides().length, "carpeta")}</button></div>`;
    $$("[data-n]", m).forEach((x) => (x.onchange = () => { const k = JSON.parse(x.dataset.n); x.checked ? sel.add(k) : sel.delete(k); pinta(); }));
    $$("[data-nou]", m).forEach((x) => (x.onchange = () => { nou[JSON.parse(x.dataset.nou)] = x.value; pinta(); }));
    $("#n-totes", m).onclick = () => { P.carpetes.forEach((x) => sel.add(x.nom)); pinta(); };
    $("#n-cap", m).onclick = () => { sel.clear(); pinta(); };
    $("#n-fes", m).onclick = async () => {
      const canvis = valides().map((x) => [x.nom, nou[x.nom].trim()]);
      tancaModal();
      const e2 = await feina("reanomena", { canvis, _titol: canvis.length === 1 ? `Nom nou: ${canvis[0][1]}` : `Posant el dia a ${canvis.length} carpetes` }, { silenci: true });
      const r = (e2 && e2.resultat) || {}, errs = r.errors || [];
      S.dins = null; S.carp = null;            // (la resta, a despresOrganitza)
      if (S.vista === "carpetes") await VISTES.carpetes(true);
      if (e2 && e2.estat === "fet") toast(`<b>${plural((r.fetes || []).length, "carpeta")} amb el dia al nom.</b>${errs.length ? `<br><small>${plural(errs.length, "carpeta")} no: ${h(errs.map((x) => x[0] + " (" + x[1] + ")").join(", "))}</small>` : ""}`, errs.length ? "avis" : "ok");
      else if (e2 && e2.estat === "error") toast("<b>Error</b><br>" + h(e2.error), "err");
    };
  };
  pinta();
}


/* Despres d'un canvi a unes carpetes concretes: nomes es tornen a llegir aquestes
   (llegir tota la biblioteca al disc F: pot trigar uns quants segons). */
async function refrescaCarpeta(...noms) {
  if (!S.carp) return;
  for (const nom of [...new Set(noms)]) {
    let x = null;
    try { x = await api().carpeta_info(nom); } catch (e) { x = null; }
    if (!S.carp) return;
    const C = S.carp.carpetes, i = C.findIndex((y) => y.nom === nom), vell = i >= 0 ? C[i] : null;
    if (x) { if (i >= 0) C[i] = x; else C.push(x); } else if (i >= 0) C.splice(i, 1);
    S.carp.n_fitxers += (x ? x.n : 0) - (vell ? vell.n : 0);
  }
  S.carp.carpetes.sort((a, b) => (!a.any - !b.any) || ((a.ordre || a.nom.toLowerCase()) < (b.ordre || b.nom.toLowerCase()) ? 1 : -1));      // per data, la mes recent primer
  const est = {};
  S.carp.carpetes.forEach((x) => (est[x.estat] = (est[x.estat] || 0) + 1));
  S.carp.estats = est;
  actualitzaXips();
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
      await refrescaCarpeta(...noms);
      if (e2 && e2.estat === "fet") {
        const r = e2.resultat.fetes || [];
        const pap = r.some((x) => x.paperera === "per_esborrar");
        toast(`<b>${plural(r.length, "carpeta")} a l'estructura nova.</b><br><small>${num(r.reduce((a, x) => a + x.duplicats, 0))} còpies repetides ${pap ? "a la carpeta _per_esborrar de la biblioteca" : "a la paperera"}.</small>`, "ok");
      } else if (e2 && e2.estat === "error") toast("<b>Error</b><br>" + h(e2.error), "err");
      if (S.vista === "carpetes") pintaCarpetes();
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

   Per carpeta es guarda (al programa, tries.json): les marques {clau -> la vull?}, les
   fotos que ja has mirat al visor i l'ultima que miraves (per continuar-hi).
   La clau d'una foto es la seva ruta a TOTES (la de dalt hi apunta amb totes_path).
   RAFEGA: fotos seguides amb com a molt 2 segons entre l'una i l'altra. */
S.dinsPest = "totes";
S.dinsMida = 150;
S.dinsFiltre = "totes";
S.tries = {};

const clauFoto = (x) => (x.totes_path !== undefined ? x.totes_path || x.path : x.path);
const esDalt = (x) => (x.totes_path !== undefined ? true : !!x.a_dalt);   // on es ara
const nouTria = (d = {}) => ({ canvis: new Map(d.canvis || []), vistes: new Set(d.vistes || []), pos: d.pos || "", hist: [] });
const triaDe = (nom) => S.tries[nom] || (S.tries[nom] = nouTria());
async function carregaTria(nom) {
  if (S.tries[nom]) return S.tries[nom];
  let d = {};
  try { d = (await api().tria_llegeix(nom)) || {}; } catch (e) { d = {}; }
  // abans les marques es desaven a la finestra: es passen al programa
  try {
    const v = JSON.parse(localStorage.getItem("tria:" + nom) || "null");
    if (Array.isArray(v) && v.length && !(d.canvis || []).length) d.canvis = v;
    localStorage.removeItem("tria:" + nom);
  } catch (e) { /* res */ }
  S.tries[nom] = nouTria(d);
  return S.tries[nom];
}
function desaTria(nom) {
  const T = S.tries[nom];
  if (!T) return;
  T.brut = true;
  if (!T.desant) desaTriaAra(nom, T);
}
/* De seguida, i una darrere l'altra: si en canvies unes quantes mentre se'n desa una, despres
   es desa com ha quedat (mai dues alhora: podrien arribar a l'inreves). */
async function desaTriaAra(nom, T) {
  T.desant = true;
  let malament = 0;
  while (T.brut && malament < 5) {
    T.brut = false;
    let ok = false;
    try { ok = await api().tria_desa(nom, { canvis: [...T.canvis], vistes: [...T.vistes], pos: T.pos }); } catch (e) { ok = false; }
    if (ok === false) { T.brut = true; malament++; await dorm(400 * malament); } else malament = 0;
  }
  T.desant = false;
  if (malament) toast("<b>No puc desar les marques de la tria.</b><br><small>Accepta-la abans de tancar el programa, o torna-ho a provar.</small>", "err");
}
/* La vull a la carpeta? (el que hi ha ara, o el que he marcat) */
function vol(x) {
  const T = triaDe(S.dins.nom), k = clauFoto(x);
  return T.canvis.has(k) ? T.canvis.get(k) : esDalt(x);
}
const teCanvi = (x) => triaDe(S.dins.nom).canvis.has(clauFoto(x));
const mirada = (x) => triaDe(S.dins.nom).vistes.has(clauFoto(x));
function canviaTria(x) {
  const T = triaDe(S.dins.nom), k = clauFoto(x), nou = !vol(x);
  T.hist.push([k, T.canvis.has(k) ? T.canvis.get(k) : null]);
  if (nou === esDalt(x)) T.canvis.delete(k); else T.canvis.set(k, nou);
  T.vistes.add(k);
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
function miraFoto(x, nomesVista = false) {
  const T = triaDe(S.dins.nom), k = clauFoto(x);
  if (T.vistes.has(k) && (nomesVista || T.pos === k)) return;
  T.vistes.add(k);
  if (!nomesVista) T.pos = k;
  desaTria(S.dins.nom);
}
function resumTria() {
  const D = S.dins, T = triaDe(D.nom);
  const posa = D.totes.filter((x) => !x.a_dalt && T.canvis.get(x.path) === true);
  const treu = D.dalt.filter((x) => T.canvis.get(clauFoto(x)) === false);
  return { posa, treu, n: D.dalt.length - treu.length + posa.length };
}
function marcaRafegues(llista) {
  let g = [];
  const tanca = () => g.forEach((x, i) => (x.raf = g.length > 1 ? { grup: g, i } : null));
  llista.forEach((x) => {
    if (g.length && Math.abs(x.mtime - g[g.length - 1].mtime) > 2) { tanca(); g = []; }
    g.push(x);
  });
  tanca();
}
const FILTRES_TRIA = [["totes", "Totes"], ["dins", "A la carpeta"], ["fora", "Fora"], ["sense_mirar", "Sense mirar"], ["canvis", "Amb canvis"]];
function passaTria(x, f = S.dinsFiltre) {
  return f === "dins" ? vol(x) : f === "fora" ? !vol(x) : f === "sense_mirar" ? !mirada(x) : f === "canvis" ? teCanvi(x) : true;
}

VISTES.carpeta = async (nom) => {
  const y = S.dins && S.dins.nom === nom ? vista().scrollTop : 0;
  vista().innerHTML = `<div class="buit-gran"><svg class="diafragma gira"><use href="#i-diafragma"/></svg></div>`;
  const [r] = await Promise.all([api().fotos_carpeta(nom), carregaTria(nom)]);
  if (S.vista !== "carpeta") return;
  if (!r || r.error) { vista().innerHTML = capEina(h(nom), "") + `<div class="avis-caixa">${h(r ? r.error : "No l'he pogut llegir.")}</div>`; return; }
  if (!S.dins || S.dins.nom !== nom) S.dinsFiltre = "totes";
  if (S.mou && S.mou.nom !== nom) S.mou = null;
  S.dins = r;
  marcaRafegues(r.totes);
  marcaRafegues(r.dalt);
  // les marques de fotos que ja no hi son, o que ja estan com volies, fora
  const T = triaDe(nom), ara = new Map();
  r.totes.forEach((x) => ara.set(x.path, !!x.a_dalt));
  r.dalt.forEach((x) => ara.set(clauFoto(x), true));
  for (const [k, v] of [...T.canvis]) if (!ara.has(k) || ara.get(k) === v) T.canvis.delete(k);
  for (const k of [...T.vistes]) if (!ara.has(k)) T.vistes.delete(k);
  T.hist = T.hist.filter(([k]) => ara.has(k));
  desaTria(nom);
  pintaDins();
  vista().scrollTop = y;
};

function htmlTria(x, i) {
  const v = vol(x), c = teCanvi(x);
  return `<div class="foto tria ${v ? "dins" : "fora"} ${c ? "canvi" : ""} ${VERT.has(x.mini) ? "vert" : ""}" data-i="${i}">
    ${x.mini ? `<img loading="lazy" decoding="async" src="${h(x.mini)}" alt="">` : `<div class="sense">${ico("imatge")}</div>`}
    ${x.hora ? `<span class="hora">${h(x.hora)}</span>` : ""}${c ? `<span class="xip-canvi">${v ? "es posarà" : "es traurà"}</span>` : ""}
    ${x.raf ? `<span class="xip-raf" title="Ràfega: ${x.raf.grup.length} fotos seguides (C al visor per comparar-les)">${ico("albums")}${x.raf.i + 1}/${x.raf.grup.length}</span>` : ""}
    <button class="marc" title="${v ? "Treure-la de la carpeta (X)" : "Posar-la a la carpeta (X)"}">${ico(v ? "check" : "mes")}</button></div>`;
}

function pintaDins() {
  const D = S.dins, T = triaDe(D.nom), sc = D.sense_classificar;
  if (S.mou) return pintaMou();
  if (!D.totes.length) S.dinsPest = "dalt";
  const pest = S.dinsPest, totes = pest === "dalt" ? D.dalt : D.totes;
  const llista = totes.filter((x) => passaTria(x));
  const iPos = T.pos ? llista.findIndex((x) => clauFoto(x) === T.pos) : -1;
  const nMirades = totes.filter(mirada).length;
  const boto = !llista.length ? "" : iPos > 0
    ? `<button class="btn petit prim" id="d-segueix" title="Obre el visor a l'última foto que miraves">${ico("play")}Continuar on ho havies deixat (${num(iPos + 1)} de ${num(llista.length)})</button>`
    : `<button class="btn petit prim" id="d-segueix">${ico("play")}Mirar-les una per una</button>`;
  vista().innerHTML = `<div class="cap"><div><button class="btn petit fantasma tornar" data-ves='${q(["carpetes"])}'>${ico("esq")}Carpetes</button><h1>${h(D.nom)}</h1>
      <p id="d-resum"></p></div>
    <div class="accions"><span class="mida-mini" title="Mida de les miniatures">${ico("imatge")}<input type="range" id="d-mida" min="100" max="300" value="${S.dinsMida}"></span>
      ${sc ? `<button class="btn prim" id="d-mou" title="Passar-ne unes quantes a la seva carpeta" ${D.dalt.length || (D.altres || []).length ? "" : "disabled"}>${ico("fletxa")}Moure fotos…</button>`
        : D.estat !== "no_tocar" ? `<button class="btn" id="d-organitza" title="Canviar-li el nom, partir-la, moure'n fotos o ajuntar-la amb una altra">${ico("tisores")}Organitzar…</button>` : ""}
      <button class="btn" id="d-comparteix" title="Una còpia en petit de les fotos de la carpeta, per enviar-les">${ico("link")}Compartir…</button>
      <button class="btn" data-carpeta='${q(D.path)}'>${ico("carpeta")}Obrir</button></div></div>
    ${D.antiga || D.estat === "sense_logo" ? `<div class="avis-caixa mb fila"><div style="flex:1"><b>Aquesta carpeta té l'estructura d'abans.</b> <span class="suau">Passa-la a la nova perquè la tria funcioni amb el logo.</span></div><button class="btn prim" id="d-estr">${ico("estructura")}Passar-la a la nova</button></div>` : ""}
    <div class="pestanyes">${D.totes.length ? `<button data-p="totes" class="${pest === "totes" ? "on" : ""}">${ico("albums")}Tria · ${h(D.nom_totes)} <em>${num(D.totes.length)}</em></button>` : ""}
      <button data-p="dalt" class="${pest === "dalt" ? "on" : ""}">${ico("imatge")}${sc ? "Sense classificar" : "A la carpeta (amb logo)"} <em>${num(D.dalt.length)}</em></button></div>
    <p class="suau petit">${sc ? `Fotos que encara no són a cap carpeta. Amb <b>Moure fotos…</b> les passes a la que els toca, o en fas una de nova. Amb la <b>X</b> marques les que no vols: en acceptar-ho van a la paperera.` : pest === "totes"
      ? `Les <b>il·luminades</b> són les que van a la carpeta amb el logo; les fosques, no. Al visor: <b>X</b> la poses o la treus, <b>Z</b> (o clic) zoom per mirar l'enfocament, <b>C</b> compara una ràfega. Són només marques: no es toca res fins que acceptes la tria.`
      : `Les que ara són a la carpeta, amb el logo. Amb la <b>X</b> marques les que vols treure; en acceptar la tria van a la paperera i l'original es queda a ${h(D.nom_totes)}.`}</p>
    ${totes.length ? `<div class="tria-barra"><div class="pastilles">${FILTRES_TRIA.filter(([v]) => !sc || v !== "dins").map(([v, t]) => {
      const n = totes.filter((x) => passaTria(x, v)).length;
      return v === "totes" || n || S.dinsFiltre === v ? `<button class="pastilla ${S.dinsFiltre === v ? "on" : ""}" data-ft="${v}">${t} <em>${num(n)}</em></button>` : "";
    }).join("")}</div><span class="espai"></span><span class="apagat petit">${num(nMirades)} de ${num(totes.length)} mirades</span>${boto}</div>` : ""}
    ${llista.length ? `<div class="contactes" id="d-fotos" style="--m:${S.dinsMida}px">${llista.map((x, i) => htmlTria(x, i)).join("")}</div>`
      : `<div class="targeta buit-gran">${!totes.length ? (pest === "dalt" ? `Encara no hi ha cap foto a la carpeta. Tria-les a ${h(D.nom_totes)}.` : "No hi ha res.") : "Cap foto amb aquest filtre."}</div>`}
    <div class="barra-accio" id="d-barra" hidden></div>`;
  $$("[data-p]").forEach((b) => (b.onclick = () => { S.dinsPest = b.dataset.p; pintaDins(); }));
  $$("[data-ft]").forEach((b) => (b.onclick = () => { S.dinsFiltre = b.dataset.ft; pintaDins(); }));
  $("#d-mida").oninput = (e) => { S.dinsMida = +e.target.value; pintaRang(e.target); const g = $("#d-fotos"); if (g) g.style.setProperty("--m", S.dinsMida + "px"); };
  pintaRang($("#d-mida"));
  if ($("#d-estr")) $("#d-estr").onclick = () => obreEstructura([D.nom]);
  $("#d-comparteix").onclick = () => obreCompartir();
  if ($("#d-organitza")) $("#d-organitza").onclick = () => obreOrganitzar();
  if ($("#d-mou")) $("#d-mou").onclick = () => comencaMoure();
  const M = {
    tipus: "tria", es: vol, canvi: teCanvi, canvia: canviaTria, clau: clauFoto,
    desfes: desfesTria, mira: miraFoto,
    rafega: (x) => (x.raf ? x.raf.grup : null),
    resum: () => { const R = resumTria(); return `${plural(R.n, "foto")} a la carpeta${R.posa.length || R.treu.length ? ` · ${num(R.posa.length + R.treu.length)} canvis per acceptar` : ""}`; },
    enTancar: () => { const y = vista().scrollTop; pintaDins(); vista().scrollTop = y; },
  };
  if ($("#d-segueix")) $("#d-segueix").onclick = () => obreVisor(llista, Math.max(0, iPos), M);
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
  $("#d-resum").innerHTML = D.sense_classificar ? `${plural(D.dalt.length, "foto")}${(D.altres || []).length ? ` i ${plural(D.altres.length, "fitxer")} més` : ""} per classificar` : `${R.n ? `${plural(R.n, "foto")} a la carpeta` : "Encara no hi ha cap foto a la carpeta"} · ${plural(D.totes.length, "foto")} a ${h(D.nom_totes)}${D.totes.length && fora > 0 ? ` · ${plural(fora, "foto")} no triades` : ""}${D.n_raw || D.n_video ? ` <span class="apagat">· també hi ha ${[D.n_raw ? `${num(D.n_raw)} RAW` : "", D.n_video ? plural(D.n_video, "vídeo") : ""].filter(Boolean).join(" i ")}</span>` : ""}${D.raw_sols ? ` <span style="color:var(--avis)" title="El programa encara no sap ensenyar els RAW: només pots triar les fotos que tenen el JPG">· ${num(D.raw_sols)} RAW sense JPG: no es poden triar</span>` : ""}`;
  const fent = S.triant[D.nom];
  b.hidden = !T.canvis.size && !fent;
  if (b.hidden) { b.innerHTML = ""; return; }
  if (fent) {
    b.innerHTML = `<svg class="diafragma petit gira"><use href="#i-diafragma"/></svg><span><b>Aplicant la tria…</b> <span class="suau" id="d-prog">${h(fent)}</span></span><span class="espai"></span><span class="apagat petit">Pots continuar mirant fotos, o fer una altra cosa.</span>`;
    return;
  }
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
  if (S.vista !== "carpeta" || !S.dins || S.mou || !$("#visor").hidden || !$("#modal").hidden) return;
  if ((e.ctrlKey || e.metaKey) && (e.key === "z" || e.key === "Z") && !e.target.closest("input,textarea")) { e.preventDefault(); desfesDins(); }
});

S.triant = {};         // {carpeta: text del progres} mentre s'aplica la seva tria
async function aplicaTria() {
  const D = S.dins, T = triaDe(D.nom), R = resumTria();
  if (S.triant[D.nom] || (!R.posa.length && !R.treu.length)) return;
  const sense = R.treu.filter((x) => !x.totes_path).length;
  const ok = await confirma("Acceptar la tria",
    `${R.posa.length ? `<p><b>${plural(R.posa.length, "foto")}</b> es posen a la carpeta amb el logo.</p>` : ""}
     ${R.treu.length ? `<p><b>${plural(R.treu.length, "foto")}</b> amb el logo van a la paperera. L'original es queda a <b>${h(D.nom_totes)}</b>: si te'n penedeixes, la tornes a marcar.</p>` : ""}
     ${sense ? `<p style="color:var(--avis)">Compte: ${sense === 1 ? "una d'aquestes no té" : `${num(sense)} d'aquestes no tenen`} l'original a ${h(D.nom_totes)}.</p>` : ""}`, "Acceptar");
  if (!ok) return;
  const progres = (t) => { S.triant[D.nom] = t; if (S.vista === "carpeta" && S.dins && S.dins.nom === D.nom) { const p = $("#d-prog"); if (p) p.textContent = t; else refrescaTria(); } };
  progres("Començant");
  let e = null;
  try {
    e = await feina("tria", { nom: D.nom, posa: R.posa.map((x) => x.path), treu: R.treu.map((x) => x.path), _titol: `Tria de «${D.nom}»` },
      { silenci: true, enProgres: (x) => progres(x.estat === "en_cua" ? "A la cua: començarà quan acabi el que hi ha en marxa" : x.text || "") });
  } finally { delete S.triant[D.nom]; }
  if (e && e.resultat && e.estat !== "error") {
    const r = e.resultat;
    toast(`<b>Tria feta.</b><br><small>${[r.posades.length ? `${plural(r.posades.length, "foto")} a la carpeta amb el logo` : "", r.tretes.length ? `${plural(r.tretes.length, "foto")} fora (${r.on === "per_esborrar" ? "a _per_esborrar" : "a la paperera"})` : ""].filter(Boolean).join(" · ")}${r.errors && r.errors.length ? ` · ${plural(r.errors.length, "error")}` : ""}</small>`, r.errors && r.errors.length ? "avis" : "ok");
    T.hist = [];
    if (e.estat === "fet") {
      // el que s'ha fet ja no es un canvi pendent; si mentrestant has canviat d'idea amb alguna, ara si que ho es
      const mal = new Set((r.errors || []).map((x) => x[0]));
      const fet = (x, k, v) => { if (mal.has(x.nom)) return; if (T.canvis.get(k) === v) T.canvis.delete(k); else T.canvis.set(k, !v); };
      R.posa.forEach((x) => fet(x, x.path, true));
      R.treu.forEach((x) => fet(x, clauFoto(x), false));
      desaTria(D.nom);
    }
  } else if (e && e.estat === "error") toast("<b>Error</b><br>" + h(e.error), "err");
  refrescaCarpeta(D.nom);
  // en tornar a llegir la carpeta, les marques que ja s'han fet desapareixen soles
  if (S.vista === "carpeta" && S.dins && S.dins.nom === D.nom) VISTES.carpeta(D.nom);
}

/* ================================================================== COMPARTIR (exportar en petit) */
async function obreCompartir() {
  const D = S.dins, e = (S.ini.config && S.ini.config.exportar) || {};
  if (!D.dalt.length) { toast("Encara no hi ha cap foto a la carpeta. Fes primer la tria (i accepta-la).", "avis"); return; }
  const O = { costat: e.costat ?? 2048, zip: !!e.zip, carpeta: e.carpeta || "" };
  const MIDES_EXP = [[1080, "1080 px"], [1600, "1600 px"], [2048, "2048 px"], [3000, "3000 px"], [0, "Original"]];
  const NOTA = { 1080: "Instagram, xarxes: lleugeres (~0,2 MB).", 1600: "WhatsApp: es veuen bé al mòbil (~0,35 MB).", 2048: "Bona qualitat per a tot (~0,5 MB per foto).", 3000: "Per veure-les en una pantalla gran (~1,2 MB).", 0: "La mida de la foto amb logo (~8 MB): per imprimir." };
  const m = modal(`<h2>Compartir «${h(D.nom)}»</h2>
    <p class="suau">Una còpia en petit de les <b>${plural(D.dalt.length, "foto")}</b> de la carpeta (amb el logo), per enviar-les. La biblioteca no es toca.</p>
    <div class="segment mt" id="x-mida"></div><div class="apagat petit mt" id="x-nota"></div>
    <label class="fila mt" style="gap:8px"><input type="checkbox" id="x-zip" ${O.zip ? "checked" : ""}>També en un sol .zip (per correu o WeTransfer)</label>
    <div class="mt"><div class="petit suau" style="margin-bottom:4px">On:</div><div class="ruta"><input type="text" id="x-carpeta" value="${h(O.carpeta)}" placeholder="Imatges${sep()}Fotos per compartir"><button class="btn" id="x-tria">Tria…</button></div>
      <div class="apagat petit mt">Es crea una carpeta «${h(D.nom)}» a dins.</div></div>
    <div class="fila dreta mt2"><button class="btn fantasma" onclick="tancaModal()">Cancel·lar</button><button class="btn prim" id="x-fes">${ico("link")}Fer les còpies</button></div>`);
  const pintaMida = () => {
    $("#x-mida", m).innerHTML = MIDES_EXP.map(([v, t]) => `<button data-v="${v}" class="${v === O.costat ? "on" : ""}">${t}</button>`).join("");
    $("#x-nota", m).textContent = NOTA[O.costat] || "";
    $$("#x-mida button", m).forEach((b) => (b.onclick = () => { O.costat = +b.dataset.v; pintaMida(); }));
  };
  pintaMida();
  $("#x-tria", m).onclick = async () => { const p = await api().tria_carpeta($("#x-carpeta", m).value); if (p) $("#x-carpeta", m).value = p; };
  $("#x-fes", m).onclick = async () => {
    O.zip = $("#x-zip", m).checked; O.carpeta = $("#x-carpeta", m).value.trim();
    tancaModal();
    const r = await api().desa_config({ exportar: O });
    if (r && r.config) S.ini.config = r.config;
    const f = await feina("exporta", { nom: D.nom, costat: O.costat, zip: O.zip, carpeta: O.carpeta || null, _titol: `Compartir «${D.nom}»` }, { silenci: true });
    if (f && f.estat === "fet") {
      const x = f.resultat;
      toast(`<b>${plural(x.n, "foto")} a punt per compartir</b> (${mida(x.mida)})<br><small>${h(x.zip || x.desti)} · clica per obrir la carpeta${x.velles ? `<br>Compte: n'hi ha ${num(x.velles)} d'una altra vegada que ja no són a la tria.` : ""}</small>`, x.velles ? "avis" : "ok", () => api().obre_carpeta(x.zip ? x.zip.replace(/[\\/][^\\/]*$/, "") : x.desti));
    } else if (f && f.estat === "error") toast("<b>Error</b><br>" + h(f.error), "err");
  };
}
