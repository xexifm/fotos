/* Fotos - inici.js
   INICI: la targeta (si n'hi ha una de posada), la biblioteca en xifres i les
   ultimes carpetes. */
"use strict";

VISTES.inici = async () => {
  const falta = S.ini.falta || [];
  const fonts = (S.ini.fonts = await api().fonts());
  const con = fonts.filter((x) => x.connectada);
  vista().innerHTML = capEina("Fotos", "De la targeta a la carpeta de cada sessió, amb el logo XEXI FM.") + `
    ${falta.length ? posadaAPunt(falta) : ""}
    <div class="reixa c2">
      <div class="targeta kpi ${con.length ? "clicable" : ""}" id="h-targeta">
        <div class="fila"><span class="etiq">${ico("targeta")} Targeta</span><span class="espai"></span>${con.length ? `<span class="etiqueta ok">posada</span>` : `<span class="etiqueta">no n'hi ha cap</span>`}</div>
        ${con.length ? `<div class="valor" id="h-t-valor">${S.imp ? `${num(S.imp.r.n_sense)} <span style="font-size:16px;font-weight:500" class="suau">sense còpia</span>` : `${h(con.map((x) => x.ruta).join(", "))}`}</div>
          <div class="suau petit">${S.imp ? `${num(S.imp.r.total)} fitxers · ${num(S.imp.r.n_amb)} ja copiats` : "Clica per mirar què hi ha i què encara no tens copiat."}</div>
          <div class="fila mt"><button class="btn prim" data-ves='${q(["importar", true])}'>${ico("targeta")}${S.imp ? "Importar" : "Mirar la targeta"}</button></div>`
        : `<div class="suau mt">Quan posis la targeta de la càmera, el programa la veurà sol.</div>`}
      </div>
      <div class="targeta kpi clicable" id="h-bib"><div class="fila"><span class="etiq">${ico("albums")} Biblioteca</span><span class="espai"></span><span class="apagat petit">${h(S.ini.biblioteca || "")}</span></div>
        <div id="h-bib-cos"><div class="suau mt">Llegint…</div></div></div>
    </div>
    ${avisCopia()}
    <div id="h-resta"></div>`;
  if ($("#h-copia")) $("#h-copia").onclick = () => ferCopia();
  $("#h-bib").onclick = (e) => { if (!e.target.closest("button")) mostra("carpetes"); };
  if (con.length) $("#h-targeta").onclick = () => mostra("importar", true);
  if (!S.ini.biblioteca_hi_es) { $("#h-bib-cos").innerHTML = `<div class="suau mt">${S.ini.biblioteca ? `No trobo <b>${h(S.ini.biblioteca)}</b>. Connecta el disc: quan hi sigui, el programa ho veurà sol.` : "Tria la carpeta de fotos a Configuració."}</div>`; return; }
  if (!S.carp) {
    const e = await feina("carpetes", {}, { silenci: true });
    if (teResultat(e)) S.carp = e.resultat;
    actualitzaXips();
  }
  await llegeixMitges();
  if (S.vista !== "inici" || !S.carp) return;
  const C = S.carp.carpetes, est = S.carp.estats || {};
  const tot = (k) => C.reduce((a, x) => a + (x[k] || 0), 0);
  const antigues = (est.antiga || 0) + (est.sense_logo || 0);
  $("#h-bib-cos").innerHTML = `<div class="valor">${num(C.length)} <span style="font-size:16px;font-weight:500" class="suau">carpetes</span></div>
    <div class="suau petit">${num(tot("n_logo") + tot("n_orig"))} fotos triades · ${num(tot("n_totes"))} a TOTES · ${mida(tot("mida"))}</div>
    ${antigues ? `<div class="fila mt"><span class="etiqueta avis">${ico("estructura")}${plural(antigues, "carpeta")} amb l'estructura d'abans</span><button class="btn petit" id="h-estr">Passar-les a la nova</button></div>` : `<div class="fila mt"><span class="etiqueta ok">${ico("check")}Totes amb l'estructura nova</span></div>`}`;
  if ($("#h-estr")) $("#h-estr").onclick = (e) => { e.stopPropagation(); obreEstructura(); };
  // per anys
  const anys = {};
  C.forEach((x) => { if (x.any) { anys[x.any] = anys[x.any] || { c: 0, f: 0 }; anys[x.any].c++; anys[x.any].f += x.n_logo + x.n_orig; } });
  const ks = Object.keys(anys).sort();
  const maxF = Math.max(1, ...ks.map((k) => anys[k].f));
  const ultimes = [...C].filter((x) => x.estat !== "no_tocar" && x.any).sort((a, b) => (b.fins || b.nom).localeCompare(a.fins || a.nom)).slice(0, 8);
  // el que tens a mig fer: tries sense acceptar i carpetes importades sense triar
  const perFer = [...C.filter((x) => S.mitges[x.nom]).map((x) => [x, `<b style="color:var(--ambar)">${num(S.mitges[x.nom])}</b> ${S.mitges[x.nom] === 1 ? "canvi marcat" : "canvis marcats"} sense acceptar`, "Acabar la tria"]),
    ...C.filter((x) => perTriar(x) && !S.mitges[x.nom]).map((x) => [x, `${plural(x.n_totes, "foto")}, encara cap de triada`, "Fer la tria"])];
  $("#h-resta").innerHTML = `
    ${perFer.length ? `<div class="targeta mt" id="h-perfer"><div class="fila mb"><h2 style="margin:0">Per fer</h2><span class="espai"></span>${perFer.length > 5 ? `<button class="btn petit" id="h-perfer-totes">Totes (${num(perFer.length)}) ${ico("fletxa")}</button>` : ""}</div>
      ${perFer.slice(0, 5).map(([x, t, b]) => `<div class="perfer-fila">${x.portada ? `<img loading="lazy" src="${h(x.portada)}" alt="">` : `<span class="buida"></span>`}<div><b>${h(x.nom)}</b><div class="suau petit">${t}</div></div><button class="btn petit prim" data-obre-c='${q(x.nom)}'>${ico("albums")}${b}</button></div>`).join("")}</div>` : ""}
    <div class="targeta mt"><div class="fila mb"><h2 style="margin:0">Últimes carpetes</h2><span class="espai"></span><button class="btn petit" data-ves='${q(["carpetes"])}'>Totes ${ico("fletxa")}</button></div>
      <div class="albums">${ultimes.map((x) => `<div class="album" data-obre-c='${q(x.nom)}'><div class="tapa">${x.portada ? `<img loading="lazy" src="${h(x.portada)}" alt="">` : `<div class="sense">${ico("imatge")}</div>`}</div>
        <div class="nom">${h(x.nom)}</div><div class="det"><span>${num(x.n_logo || x.n_orig)} triades</span>${x.te_totes ? `<span>${num(x.n_totes)} a TOTES</span>` : ""}</div></div>`).join("")}</div></div>
    ${ks.length > 1 ? `<div class="targeta mt"><h2>Fotos triades per any</h2><div class="barres-v">${ks.map((k) => `<div class="col" title="${plural(anys[k].c, "carpeta")}"><small>${num(anys[k].f)}</small><div class="tub" style="height:${(anys[k].f / maxF) * 100}%"></div><b>${k}</b></div>`).join("")}</div></div>` : ""}`;
  if ($("#h-perfer-totes")) $("#h-perfer-totes").onclick = () => { S.carpFiltre = C.some(perTriar) ? "per_triar" : "a_mitges"; mostra("carpetes"); };
  $$("[data-obre-c]").forEach((b) => (b.onclick = () => mostra("carpeta", JSON.parse(b.dataset.obreC))));
};

/* Si no hi ha copia de seguretat, o fa massa dies de l'ultima */
function avisCopia() {
  const k = S.ini.copia;
  if (!k || !S.ini.biblioteca_hi_es) return "";
  if (!k.desti) return `<div class="info-caixa mt fila"><div style="flex:1"><b>No tens còpia de seguretat de les fotos.</b> <span class="suau">Si el disc es fa malbé, es perden totes.</span></div><button class="btn" data-cfg="copia">Configurar-la</button></div>`;
  if (k.dies != null && k.dies <= k.avisa_dies) return "";
  return `<div class="avis-caixa mt fila"><div style="flex:1"><b>${k.dies == null ? "Encara no has fet cap còpia de seguretat." : `Fa ${plural(k.dies, "dia")} de l'última còpia de seguretat.`}</b>
    <span class="suau">${k.connectat ? h(k.desti) : `Connecta el disc de la còpia (${h(k.desti)}).`}</span></div>
    <button class="btn prim" id="h-copia" ${k.connectat ? "" : "disabled"}>${ico("refresca")}Fer-la ara</button></div>`;
}

function posadaAPunt(falta) {
  const pas = (fet, t, sub, boto) => `<div class="pas ${fet ? "fet" : ""}"><span class="check">${fet ? ico("check") : ""}</span><div style="flex:1"><b>${t}</b><div class="suau petit">${sub}</div></div>${fet ? "" : boto}</div>`;
  return `<div class="targeta mb"><h2>Per començar</h2><div class="posada">
    ${pas(!falta.includes("biblioteca"), "La carpeta de les fotos", S.ini.biblioteca ? h(S.ini.biblioteca) + (S.ini.biblioteca_hi_es ? "" : " (no la trobo: és connectat el disc?)") : "On tens les carpetes dels viatges (p. ex. F:\\FOTOS).", `<button class="btn prim" data-cfg="carpetes">Triar-la</button>`)}
    ${pas(!falta.includes("marca"), "El logo", "El PNG de la marca d'aigua (XEXI-FM-watermark-universal.png).", `<button class="btn prim" data-ves='${q(["marca"])}'>Triar-lo</button>`)}
  </div></div>`;
}
