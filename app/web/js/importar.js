/* Fotos - importar.js
   IMPORTAR: que hi ha a la targeta, de que ja tens copia i, de la resta, quines
   carpetes et proposo (per dies). Les pots partir o ajuntar, posar-los nom i crear-les:
       <biblioteca>\<nom>\          les fotos amb el logo (despres hi fas la tria)
       <biblioteca>\<nom>\TOTES\    totes, sense logo (i RAW i videos) */
"use strict";

S.impFonts = null;      // les fonts triades (null = totes les connectades)

VISTES.importar = async (auto = false) => {
  S.ini.fonts = await api().fonts();
  pintaImportar();
  const hiHa = S.ini.fonts.some((x) => x.connectada);
  if ((auto === true || (!S.imp && hiHa)) && !S.impEnMarxa) analitzaTargeta();
};

function fontsTriades() {
  const con = S.ini.fonts.filter((x) => x.connectada).map((x) => x.ruta);
  if (!S.impFonts) return con;
  return S.impFonts.filter((r) => con.includes(r));
}

function pintaImportar() {
  const fonts = S.ini.fonts, triades = fontsTriades();
  const I = S.imp;
  vista().innerHTML = capEina("Importar", "Mira què hi ha a la targeta, què ja tens copiat i et proposa carpetes per a la resta. No toca res de la targeta.", "importar",
    `<button class="btn" id="i-mira" ${triades.length ? "" : "disabled"}>${ico("refresca")}${I ? "Tornar a mirar" : "Mirar la targeta"}</button>`) +
    `<div class="font-xips mb">${fonts.length ? fonts.map((x) => `<span class="font-xip ${x.connectada ? "connectada" : "off"} ${triades.includes(x.ruta) ? "on" : ""}" data-font='${q(x.ruta)}' title="${h(x.ruta)}">
        <span class="punt"></span>${ico(x.auto || /dcim/i.test(x.ruta) ? "targeta" : "carpeta")}<span><b>${h(x.nom)}</b> <small>${x.connectada ? h(x.ruta) : "no connectada"}</small></span></span>`).join("")
      : `<span class="suau">No hi ha cap targeta posada.</span>`}
      <button class="font-xip" data-cfg="carpetes" title="Afegir una carpeta d'on importar (el mòbil, una altra càmera...)">${ico("mes")}<span>Una altra carpeta…</span></button></div>
    <div id="i-cos"></div>`;
  $("#i-mira").onclick = () => analitzaTargeta();
  $$("[data-font]").forEach((b) => (b.onclick = () => {
    const r = JSON.parse(b.dataset.font);
    if (!S.ini.fonts.find((x) => x.ruta === r).connectada) return;
    const act = fontsTriades();
    S.impFonts = act.includes(r) ? act.filter((x) => x !== r) : [...act, r];
    pintaImportar();
  }));
  pintaCosImportar();
}

async function analitzaTargeta() {
  const fonts = fontsTriades();
  if (!fonts.length) return toast("Posa la targeta (o tria una carpeta).", "avis");
  S.impEnMarxa = true;
  const pintaProgres = (e) => {
    const c = $("#i-cos");
    if (!c || S.vista !== "importar") return;
    const pct = e && e.total ? Math.round((100 * e.fet) / e.total) : null;
    c.innerHTML = `<div class="targeta buit-gran"><svg class="diafragma gira"><use href="#i-diafragma"/></svg>
      <b>Mirant la targeta…</b><div class="suau mt petit">${h((e && e.text) || "Llegint")}${pct != null ? ` · ${pct}%` : ""}</div>
      <div class="barra gran mt ${pct == null ? "indet" : ""}" style="max-width:360px;margin:16px auto 0"><i style="width:${pct || 0}%"></i></div>
      <p class="apagat petit mt">El primer cop llegeix la data de cada foto i triga una mica; després ja ho recorda.</p></div>`;
  };
  if (S.vista === "importar") pintaProgres(null);
  const e = await feina("analitza", { fonts }, { enProgres: pintaProgres });
  S.impEnMarxa = false;
  if (!teResultat(e) || e.estat !== "fet") { if (S.vista === "importar") pintaImportar(); return; }
  preparaImp(e.resultat);
  actualitzaXips();
  if (S.vista === "importar") pintaImportar();
}

function preparaImp(r) {
  const I = { r, talls: new Set(), noms: {}, accio: {}, desti: {}, logo: {}, fora: new Set(), fets: {}, vist: new Set() };
  r.grups.forEach((g) => { if (g.dies[0] > 0) I.talls.add(g.dies[0]); });
  S.imp = I;
}

/* Els grups d'ara (segons on hi ha talls) amb els seus valors */
function grupsImp() {
  const I = S.imp, d = I.r.dies, out = [];
  d.forEach((_dia, i) => { if (i === 0 || I.talls.has(i)) out.push({ dies: [] }); out[out.length - 1].dies.push(i); });
  for (const g of out) {
    g.k = d[g.dies[0]].dia;
    const prop = I.r.grups.find((x) => x.dies[0] === g.dies[0]) || {};
    if (!I.vist.has(g.k)) {
      I.vist.add(g.k);
      const sug = prop.carpeta && prop.dies.length === g.dies.length ? prop.carpeta : "";
      I.accio[g.k] = sug ? "afegir" : "nova";
      I.desti[g.k] = sug || "";
      I.noms[g.k] = I.noms[g.k] || d[g.dies[0]].dia.slice(0, 7) + " ";
      I.logo[g.k] = !sug;
    }
    g.suggerida = prop.carpeta || "";
    g.tots = g.dies.flatMap((i) => d[i].fitxers);
    g.fitxers = g.tots.filter((x) => !I.fora.has(x.path));
    g.fotos = g.fitxers.filter((x) => x.tipus === "foto" || x.tipus === "imatge");
    g.n_raw = g.fitxers.filter((x) => x.tipus === "raw").length;
    g.n_video = g.fitxers.filter((x) => x.tipus === "video").length;
    const d0 = d[g.dies[0]].dia, d1 = d[g.dies[g.dies.length - 1]].dia;
    g.text = textDies(d0, d1);
  }
  return out;
}
function textDies(a, b) {
  const [y0, m0, d0] = a.split("-").map(Number), [y1, m1, d1] = b.split("-").map(Number);
  const de = (m) => ("ao".includes(MESOS[m - 1][0]) ? "d'" : "de ");
  if (a === b) return `${d0} ${de(m0)}${MESOS[m0 - 1]} de ${y0}`;
  if (y0 === y1 && m0 === m1) return `${d0}-${d1} ${de(m0)}${MESOS[m0 - 1]} de ${y0}`;
  if (y0 === y1) return `${d0} ${de(m0)}${MESOS[m0 - 1]} - ${d1} ${de(m1)}${MESOS[m1 - 1]} de ${y0}`;
  return `${dataCurta(a)} - ${dataCurta(b)}`;
}
const claudeFitxer = (x) => `${x.nom.toUpperCase()}|${x.mida}`;

function errorNom(nom) {
  nom = (nom || "").trim();
  if (!nom) return "Posa-li un nom.";
  if (/[<>:"/\\|?*]/.test(nom)) return "El nom no pot tenir < > : \" / \\ | ? *";
  if (/[. ]$/.test(nom)) return "No pot acabar amb un punt.";
  if (/^\d{4}-\d{2}$/.test(nom)) return "Falta el nom (p. ex. «" + nom + " Lisboa»).";
  return "";
}
function accioValida(g) {
  const I = S.imp, a = I.accio[g.k];
  if (!g.fitxers.length) return false;
  if (a === "nova") return !errorNom(I.noms[g.k]);
  if (a === "afegir") return !!I.desti[g.k];
  return true;
}

function pintaCosImportar() {
  const c = $("#i-cos");
  if (!c) return;
  if (S.impEnMarxa) { c.innerHTML = `<div class="targeta buit-gran"><svg class="diafragma gira"><use href="#i-diafragma"/></svg><b>Mirant la targeta…</b></div>`; return; }
  if (!S.imp) {
    const hiHa = S.ini.fonts.some((x) => x.connectada);
    c.innerHTML = `<div class="targeta buit-gran"><svg class="diafragma"><use href="#i-diafragma"/></svg>
      ${hiHa ? `<b>Clica «Mirar la targeta» per començar.</b>` : `<b>Posa la targeta de la càmera</b><div class="suau mt">El programa la detecta sola (qualsevol carpeta DCIM d'una unitat extraïble).<br>També pots importar d'una altra carpeta: el mòbil, una altra càmera…</div>`}</div>`;
    return;
  }
  const I = S.imp, r = I.r, G = grupsImp();
  const pendents = G.filter((g) => !I.fets[g.k]);
  const valids = pendents.filter(accioValida);
  const pct = r.total ? (100 * r.n_amb) / r.total : 0;
  c.innerHTML = `
    <div class="resum-targeta">
      <div class="targeta kpi"><div class="etiq">A ${r.fonts.length === 1 ? "la targeta" : "les fonts"}</div><div class="valor">${num(r.total)}</div>
        <div class="pista dos mt" title="Verd: ja en tens còpia"><i class="ok" style="width:${pct}%"></i><i class="ambar" style="width:${100 - pct}%"></i></div>
        <div class="peu-kpi">${r.fonts.map((x) => `<span class="etiqueta">${ico("targeta")}${h(x.nom)} · ${num(x.n)}</span>`).join("")}</div></div>
      <div class="targeta kpi ok clicable" id="i-k-amb"><div class="etiq">Ja en tens còpia</div><div class="valor">${num(r.n_amb)}</div><div class="apagat petit">a ${plural(r.amb_copia.length, "carpeta")}</div></div>
      <div class="targeta kpi ambar"><div class="etiq">Sense còpia</div><div class="valor">${num(r.n_sense)}</div><div class="apagat petit">${plural(r.dies.length, "dia")} · ${plural(G.length, "carpeta proposada", "carpetes proposades")}</div></div>
      <div class="targeta kpi"><div class="etiq">Ignorades</div><div class="valor">${num(r.n_ignorades)}</div><div class="apagat petit">${r.n_ignorades ? `<a href="#" data-cfg="importar">tornar-les a proposar</a>` : "les que dius que no vols"}</div></div>
    </div>
    ${!r.dies.length ? `<div class="ok-caixa mt"><b>${ico("check")} Totes les fotos ${r.fonts.length === 1 ? "de la targeta" : "d'aquí"} tenen còpia.</b> <span class="suau">Ja pots buidar la targeta (millor formatant-la a la càmera).</span></div>` : ""}
    <div id="i-grups">${G.map((g, gi) => (gi ? `<div class="uneix"><button class="btn petit fantasma" data-uneix="${g.dies[0]}" title="Que aquest grup i l'anterior siguin una sola carpeta">${ico("uneix")}Ajuntar amb l'anterior</button></div>` : "") + htmlGrup(g)).join("")}</div>
    ${r.amb_copia.length ? `<div class="targeta mt2" id="i-amb"><h2>Ja en tens còpia <span class="etiqueta ok">${num(r.n_amb)}</span></h2>
      <div class="ja-copia">${r.amb_copia.map((x) => `<div class="fila-c">${x.mini ? `<img class="mini-foto" style="width:60px;height:40px;border-radius:5px;object-fit:cover" src="${h(x.mini)}" alt="">` : `<span></span>`}
        <div><b>${h(x.carpeta)}</b><div class="apagat petit">${h(x.text)}${x.sense_classificar ? " · sense classificar" : ""}</div></div>
        <span class="num-t suau">${plural(x.n, "fitxer")}</span>
        <span>${x.carpeta !== "(arrel)" ? `<button class="ico" title="Obrir la carpeta" data-carpeta='${q(uneix(r.biblioteca, x.carpeta))}'>${ico("carpeta")}</button>${!x.sense_classificar ? `<button class="ico" title="Veure-la i fer-hi la tria" data-ves='${q(["carpeta", x.carpeta])}'>${ico("fletxa")}</button>` : ""}` : ""}</span></div>`).join("")}</div></div>` : ""}
    ${pendents.length ? `<div class="barra-accio"><div class="fila petit suau">
        <label class="fila" style="gap:7px"><input type="checkbox" id="i-raw" ${r.opcions.raw ? "checked" : ""}>Copiar els RAW a ${h(r.estructura.totes)}</label>
        <label class="fila" style="gap:7px"><input type="checkbox" id="i-video" ${r.opcions.videos ? "checked" : ""}>i els vídeos</label></div>
      <span class="espai"></span><span class="suau petit" id="i-falta"></span>
      <button class="btn prim gran" id="i-totes" ${valids.length ? "" : "disabled"}>${ico("carpeta-nova")}${valids.length === pendents.length ? (pendents.length === 1 ? "Fer-ho" : `Fer-les totes (${pendents.length})`) : `Fer les que estan a punt (${valids.length})`}</button></div>` : ""}`;
  lligaImportar(G);
}

function htmlGrup(g) {
  const I = S.imp, r = I.r, k = g.k, a = I.accio[k], fet = I.fets[k];
  const fotos = g.fotos, mostra = fotos.slice(0, 6);
  const dies = g.dies.map((i, j) => {
    const d = r.dies[i];
    return (j ? `<div class="tall"><button data-talla="${i}" title="Partir aquí: dues carpetes">${ico("tisores")}</button></div>` : "") +
      `<div class="dia"><b>${d.setmana} ${dataCurta(d.dia)}</b><small>${d.n_foto} fotos${d.n_video ? ` · ${d.n_video} vídeos` : ""} · ${d.hores[0]}–${d.hores[1]}</small></div>`;
  }).join("");
  const exclosos = g.tots.length - g.fitxers.length;
  const nomCarpeta = a === "nova" ? (I.noms[k] || "").trim() : a === "afegir" ? I.desti[k] : a === "sense_classificar" ? r.sense_classificar : "";
  const err = a === "nova" ? errorNom(I.noms[k]) : a === "afegir" && !I.desti[k] ? "Tria a quina carpeta." : "";
  const existeix = a === "nova" && r.carpetes.some((x) => x.toLowerCase() === nomCarpeta.toLowerCase());
  const arbre = a === "ignora" ? `<div class="apagat petit">No es copien i no te les tornaré a proposar. Ho pots desfer a Configuració › Importar.</div>`
    : a === "sense_classificar" ? `<div class="arbre-desti">${h(r.biblioteca)}${sep()}<b>${h(r.sense_classificar)}</b>${sep()}   ${plural(g.fitxers.length, "fitxer")}, sense logo</div>`
    : `<div class="arbre-desti">${err ? `<span class="err">${h(err)}</span>` : `${h(r.biblioteca)}${sep()}<b>${h(nomCarpeta)}</b>${sep()}   ${I.logo[k] ? `${plural(fotos.length, "foto")} amb el logo (per fer la tria)` : `<span>sense fotos a dalt</span>`}${existeix ? ` <span style="color:var(--avis)">· ja existeix: s'hi afegeixen</span>` : ""}
      <br>└ ${h(r.estructura.totes)}${sep()}   ${plural(fotos.length, "foto")}${g.n_raw && r.opcions.raw ? ` + ${num(g.n_raw)} RAW` : ""}${g.n_video && r.opcions.videos ? ` + ${plural(g.n_video, "vídeo")}` : ""}, sense logo`}</div>`;
  return `<div class="targeta grup-foto ${fet ? "fet" : ""} ${a === "ignora" ? "ignorat" : ""}" data-k="${k}">
    <div class="gf-cos">
      <div class="gf-mosaic" data-galeria="${k}" title="Veure-les totes">${mostra.map((x) => `<img loading="lazy" src="${h(x.mini)}" alt="">`).join("") || `<div class="buida"></div>`}
        <span class="n-fotos">${plural(fotos.length, "foto")}${exclosos ? ` <span class="apagat">(${num(exclosos)} fora)</span>` : ""}</span></div>
      <div class="gf-dades">
        <div class="gf-tit"><h2>${h(g.text)}</h2><span class="suau">${plural(g.dies.length, "dia")} · ${plural(fotos.length, "foto")}${g.n_raw ? ` · ${num(g.n_raw)} RAW` : ""}${g.n_video ? ` · ${plural(g.n_video, "vídeo")}` : ""}</span>
          ${g.suggerida && a !== "afegir" && !fet ? `<span class="etiqueta cel" title="Aquests dies cauen dins les dates d'aquesta carpeta">potser de «${h(g.suggerida)}»?</span>` : ""}</div>
        <div class="dies">${dies}</div>
        ${fet ? `<div class="ok-caixa"><b>${ico("check")} Fet:</b> ${h(fet.nom)} <span class="suau">· ${num(fet.copiats)} copiades${fet.logo ? ` · ${num(fet.logo)} amb logo` : ""}${fet.ja_hi_eren ? ` · ${num(fet.ja_hi_eren)} ja hi eren` : ""}${fet.errors && fet.errors.length ? ` · <span style="color:var(--err)">${fet.errors.length} errors</span>` : ""}</span>
          <div class="fila mt" style="pointer-events:auto">${fet.path ? `<button class="btn petit" data-carpeta='${q(fet.path)}'>${ico("carpeta")}Obrir</button>` : ""}${fet.accio !== "sense_classificar" && fet.accio !== "ignora" ? `<button class="btn petit prim" data-ves='${q(["carpeta", fet.nom])}'>${ico("albums")}Fer la tria</button>` : ""}</div></div>` : `
        <div class="desti">
          <div class="segment">${[["nova", "carpeta-nova", "Carpeta nova"], ["afegir", "carpeta", "Afegir a una que tens"], ["sense_classificar", "imatge", "Sense classificar"], ["ignora", "amaga", "No importar"]]
            .map(([v, ic, t]) => `<button data-accio="${k}:${v}" class="${a === v ? "on" : ""}">${ico(ic)}${t}</button>`).join("")}</div>
          ${a === "nova" ? `<label class="nom-carpeta"><span>${h(nomDe(r.biblioteca))}${sep()}</span><input type="text" data-nom="${k}" value="${h(I.noms[k] || "")}" placeholder="2026-12 Lloc" spellcheck="false"></label>` : ""}
          ${a === "afegir" ? `<select data-desti="${k}"><option value="">Tria la carpeta…</option>${r.carpetes.map((x) => `<option ${x === I.desti[k] ? "selected" : ""}>${h(x)}</option>`).join("")}</select>` : ""}
          ${a === "nova" || a === "afegir" ? `<label class="fila petit" style="gap:8px"><input type="checkbox" data-logo="${k}" ${I.logo[k] ? "checked" : ""}>Posar-les també a la carpeta amb el logo (per fer-hi la tria)</label>` : ""}
          ${arbre}
        </div>
        <div class="gf-peu"><button class="btn petit" data-galeria="${k}">${ico("ull")}Veure les fotos</button><span class="espai"></span>
          <button class="btn ${a === "ignora" ? "" : "prim"}" data-fes="${k}" ${accioValida(g) ? "" : "disabled"}>${a === "ignora" ? `${ico("amaga")}No importar-les` : a === "afegir" ? `${ico("carpeta")}Afegir-les` : a === "sense_classificar" ? `${ico("imatge")}Copiar-les` : `${ico("carpeta-nova")}Crear la carpeta`}</button></div>`}
      </div></div></div>`;
}

function lligaImportar(G) {
  const I = S.imp, c = $("#i-cos");
  const repinta = () => { const y = vista().scrollTop; pintaCosImportar(); vista().scrollTop = y; };
  $$("[data-talla]", c).forEach((b) => (b.onclick = () => { I.talls.add(+b.dataset.talla); repinta(); }));
  $$("[data-uneix]", c).forEach((b) => (b.onclick = () => { I.talls.delete(+b.dataset.uneix); repinta(); }));
  $$("[data-accio]", c).forEach((b) => (b.onclick = () => {
    const [k, v] = b.dataset.accio.split(":");
    I.accio[k] = v;
    if (v === "afegir" && !I.desti[k]) { const g = G.find((x) => x.k === k); I.desti[k] = (g && g.suggerida) || ""; }
    I.logo[k] = v === "nova" ? true : v === "afegir" ? false : I.logo[k];
    repinta();
    if (v === "nova") { const inp = $(`[data-nom="${k}"]`); if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); } }
  }));
  $$("[data-nom]", c).forEach((inp) => {
    inp.oninput = () => {
      I.noms[inp.dataset.nom] = inp.value;
      // nomes el que canvia (que no es perdi el focus)
      const card = inp.closest(".grup-foto"), g = grupsImp().find((x) => x.k === inp.dataset.nom);
      const nou = document.createElement("div"); nou.innerHTML = htmlGrup(g);
      $(".arbre-desti", card).replaceWith($(".arbre-desti", nou));
      $("[data-fes]", card).disabled = !accioValida(g);
      actualitzaBotoTotes();
    };
    inp.onkeydown = (ev) => { if (ev.key === "Enter" && accioValida(grupsImp().find((x) => x.k === inp.dataset.nom))) fesGrups([inp.dataset.nom]); };
  });
  $$("[data-desti]", c).forEach((s) => (s.onchange = () => { I.desti[s.dataset.desti] = s.value; repinta(); }));
  $$("[data-logo]", c).forEach((x) => (x.onchange = () => { I.logo[x.dataset.logo] = x.checked; repinta(); }));
  $$("[data-galeria]", c).forEach((b) => (b.onclick = () => galeriaGrup(b.dataset.galeria)));
  $$("[data-fes]", c).forEach((b) => (b.onclick = () => fesGrups([b.dataset.fes])));
  if ($("#i-totes")) $("#i-totes").onclick = () => fesGrups(grupsImp().filter((g) => !I.fets[g.k] && accioValida(g)).map((g) => g.k));
  if ($("#i-raw")) $("#i-raw").onchange = (e) => { I.r.opcions.raw = e.target.checked; api().desa_config({ importar: { raw: e.target.checked } }); repinta(); };
  if ($("#i-video")) $("#i-video").onchange = (e) => { I.r.opcions.videos = e.target.checked; api().desa_config({ importar: { videos: e.target.checked } }); repinta(); };
  if ($("#i-k-amb")) $("#i-k-amb").onclick = () => $("#i-amb") && $("#i-amb").scrollIntoView({ behavior: "smooth" });
  actualitzaBotoTotes();
}
function actualitzaBotoTotes() {
  const b = $("#i-totes");
  if (!b) return;
  const G = grupsImp().filter((g) => !S.imp.fets[g.k]);
  const v = G.filter(accioValida);
  b.disabled = !v.length;
  b.innerHTML = `${ico("carpeta-nova")}${v.length === G.length ? (G.length === 1 ? "Fer-ho" : `Fer-les totes (${G.length})`) : `Fer les que estan a punt (${v.length})`}`;
  const sense = G.filter((g) => S.imp.accio[g.k] === "nova" && errorNom(S.imp.noms[g.k])).length;
  if ($("#i-falta")) $("#i-falta").textContent = sense ? `${plural(sense, "carpeta")} sense nom` : "";
}

/* Totes les fotos d'un grup: les veus en gran i pots deixar-ne fora (la X) */
function galeriaGrup(k) {
  const I = S.imp, g = grupsImp().find((x) => x.k === k);
  if (!g) return;
  const fotos = g.tots.filter((x) => x.tipus === "foto" || x.tipus === "imatge");
  const altres = g.tots.filter((x) => x.tipus === "video" || (x.tipus === "raw" && !fotos.some((f) => f.nom.replace(/\.[^.]+$/, "").toUpperCase() === x.nom.replace(/\.[^.]+$/, "").toUpperCase())));
  const marca = {
    tipus: "treu",
    es: (x) => I.fora.has(x.path),
    canvia: (x) => {
      const fora = !I.fora.has(x.path);
      // amb la foto, el seu RAW
      const base = x.nom.replace(/\.[^.]+$/, "").toUpperCase();
      g.tots.filter((y) => y.path === x.path || (y.tipus === "raw" && y.nom.replace(/\.[^.]+$/, "").toUpperCase() === base)).forEach((y) => (fora ? I.fora.add(y.path) : I.fora.delete(y.path)));
      pinta();
    },
    resum: () => `${num(fotos.filter((x) => I.fora.has(x.path)).length)} fora`,
  };
  const m = modal(`<div class="fila mb"><div><h2 style="margin:0">${h(g.text)}</h2><div class="suau petit">Clica una foto per veure-la en gran. Amb la <b>X</b> la deixes fora: no s'importa (ni el seu RAW).</div></div><span class="espai"></span>
    <button class="btn" id="gg-ok">${ico("check")}Fet</button></div><div id="gg"></div>`, { ample: true });
  const pinta = () => {
    $("#gg", m).innerHTML = `<div class="contactes">${fotos.map((x, i) => htmlFoto(x, i, { marca: "treu", marcada: I.fora.has(x.path) })).join("")}</div>
      ${altres.length ? `<h3 class="mt">També ${altres.length === 1 ? "hi ha" : "hi ha"} ${plural(altres.length, "fitxer")} més</h3><div class="contactes petites">${altres.map((x, i) => htmlFoto({ ...x, mini: "" }, "a" + i, { tipus: x.tipus, marca: "treu", marcada: I.fora.has(x.path) })).join("")}</div>` : ""}`;
    $$("#gg .foto", m).forEach((el) => {
      const i = el.dataset.i, x = String(i).startsWith("a") ? altres[+i.slice(1)] : fotos[+i];
      el.onclick = (ev) => {
        if (ev.target.closest(".marc") || x.tipus === "raw" || x.tipus === "video") { if (x.tipus === "video" || x.tipus === "raw") { I.fora.has(x.path) ? I.fora.delete(x.path) : I.fora.add(x.path); pinta(); } else marca.canvia(x); return; }
        obreVisor(fotos.map((f) => ({ ...f, gran: f.mini.replace("/m/p/", "/m/g/") })), +i, { ...marca, enTancar: pinta });
      };
    });
  };
  pinta();
  $("#gg-ok", m).onclick = () => { tancaModal(); pintaCosImportar(); };
  $("#modal").onclick = (e) => { if (e.target.id === "modal") { tancaModal(); pintaCosImportar(); } };
}

/* Crear (o afegir, o copiar a Sense classificar, o ignorar) els grups 'ks' */
async function fesGrups(ks) {
  const I = S.imp, G = grupsImp().filter((g) => ks.includes(g.k) && !I.fets[g.k] && accioValida(g));
  if (!G.length) return;
  // ignorar: es fa ara mateix
  const ign = G.filter((g) => I.accio[g.k] === "ignora");
  if (ign.length) {
    await api().ignora(ign.flatMap((g) => g.fitxers.map(claudeFitxer)));
    ign.forEach((g) => (I.fets[g.k] = { nom: "No importades", accio: "ignora", copiats: 0 }));
  }
  const fer = G.filter((g) => I.accio[g.k] !== "ignora");
  if (!fer.length) { pintaCosImportar(); return; }
  if (fer.length > 1) {
    const ok = await confirma(`Fer ${fer.length} carpetes`, `<ul>${fer.map((g) => `<li><b>${h(I.accio[g.k] === "nova" ? I.noms[g.k].trim() : I.accio[g.k] === "afegir" ? I.desti[g.k] : I.r.sense_classificar)}</b> <span class="apagat">· ${plural(g.fotos.length, "foto")}${I.accio[g.k] === "afegir" ? " (s'hi afegeixen)" : ""}</span></li>`).join("")}</ul>
      <p class="apagat petit">Es copien a ${h(I.r.estructura.totes)} i, les que tenen el logo marcat, també a la carpeta amb el logo. De la targeta no s'esborra res.</p>`, "Endavant");
    if (!ok) return;
  }
  const grups = fer.map((g) => ({
    k: g.k, accio: I.accio[g.k], logo: !!I.logo[g.k] && I.accio[g.k] !== "sense_classificar",
    nom: I.accio[g.k] === "nova" ? I.noms[g.k].trim() : I.accio[g.k] === "afegir" ? I.desti[g.k] : I.r.sense_classificar,
    fitxers: g.fitxers.map((x) => x.path),
  }));
  const titol = grups.length === 1 ? (grups[0].accio === "sense_classificar" ? "Copiant a Sense classificar" : `Creant «${grups[0].nom}»`) : `Creant ${grups.length} carpetes`;
  const posa = (r) => {
    for (const f of r.fetes || []) {
      const g = grups.find((x) => x.nom === f.nom || (x.accio === "sense_classificar" && f.accio === "sense_classificar"));
      if (g && !I.fets[g.k]) I.fets[g.k] = f;
    }
    if (S.vista === "importar") pintaCosImportar();
  };
  const e = await feina("importa", { grups, opcions: { raw: I.r.opcions.raw, videos: I.r.opcions.videos }, _titol: titol }, { enParcial: posa, silenci: true });
  if (e && e.resultat) posa(e.resultat);
  S.carp = null;
  if (e && e.estat === "fet") {
    const fetes = (e.resultat.fetes || []);
    const fe = fetes.filter((x) => x.accio !== "sense_classificar");
    toast(`<b>${fetes.length === 1 ? "Fet" : `${fetes.length} carpetes fetes`}</b><br><small>${h(fetes.map((x) => x.nom).join(", "))}${fe.length === 1 ? " · clica per fer-hi la tria" : ""}</small>`, "ok", fe.length === 1 ? () => mostra("carpeta", fe[0].nom) : null);
  } else if (e && e.estat === "error") toast("<b>Error</b><br>" + h(e.error), "err", () => { S.actSel = e.id; mostra("activitat"); });
}
