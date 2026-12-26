/* Fotos - arrencada.js
   Xips del menu, la targeta que entra i surt, missatges d'altres instancies i arrencada.
   S'ha de carregar l'ULTIM. */
"use strict";

function actualitzaXips() {
  $("#xip-config").hidden = !(S.ini.falta && S.ini.falta.length);
  const ant = S.carp ? (S.carp.estats.antiga || 0) + (S.carp.estats.sense_logo || 0) : 0;
  $("#xip-antigues").hidden = !ant;
  $("#xip-antigues").textContent = ant;
  $("#xip-antigues").title = ant ? `${ant} carpetes amb l'estructura d'abans` : "";
  const t = $("#xip-targeta");
  const n = S.imp ? S.imp.r.n_sense : null;
  t.hidden = !(S.targetes && S.targetes.length);
  t.textContent = n != null && n > 0 ? num(n) : "targeta";
  t.title = n != null ? `${n} fitxers de la targeta sense còpia` : "Hi ha una targeta posada";
}

/* Cada segon i mig: si entra una targeta, avisa (i, si ets a Importar, la mira) */
async function bucleNovetats() {
  for (;;) {
    await dorm(1500);
    try {
      const n = await api().novetats(!S.ini.biblioteca_hi_es);
      if (n.biblioteca_hi_es && !S.ini.biblioteca_hi_es) {        // s'ha connectat el disc de les fotos
        S.ini = { ...S.ini, ...(await api().estat_inicial()) };
        S.carp = null;
        toast(`${ico("albums")} <b>Ja veig la carpeta de les fotos</b> (${h(S.ini.biblioteca)})`, "ok");
        if (["inici", "carpetes"].includes(S.vista)) mostra(S.vista);
      }
      sincronitzaCua();
      const ara = n.targetes || [];
      const abans = S.targetes || [];
      const noves = ara.filter((x) => !abans.includes(x));
      S.targetes = ara;
      if (noves.length && abans !== null) {
        S.imp = null; S.impFonts = null;
        if (S.vista === "importar") VISTES.importar(true);
        else toast(`${ico("targeta")} <b>Targeta posada</b> (${h(noves.join(", "))})<br><small>Clica per mirar què hi ha de nou.</small>`, "ok", () => mostra("importar", true));
        if (S.vista === "inici") VISTES.inici();
      } else if (abans.length && !ara.length) {
        S.imp = null;
        if (S.vista === "importar") VISTES.importar();
        if (S.vista === "inici") VISTES.inici();
      }
      actualitzaXips();
    } catch (e) { /* la finestra s'esta tancant */ }
  }
}

async function arrenca() {
  S.ini = await api().estat_inicial();
  S.targetes = (S.ini.fonts || []).filter((x) => x.auto && x.connectada).map((x) => x.ruta);
  const v = S.ini.versio;
  $("#versio").innerHTML = v.commit ? `Versió ${h(v.commit)} · ${h(v.data)}` : "";
  lligaWidget();
  lligaVisor();
  actualitzaXips();
  mostra("inici");
  if (S.ini.feina && S.ini.feina.estat === "corrent") toast("Hi ha una feina en marxa: " + h(S.ini.feina.titol));
  bucleNovetats();
  if (S.ini.remot && (S.ini.config.actualitzacions || {}).en_obrir !== false) setTimeout(miraActualitzacions, 4000);
}

async function miraActualitzacions() {
  const r = await api().comprova_actualitzacio();
  if (!r || !r.pendents) return;
  const canvis = await api().novetats_versio();
  const m = modal(`<h2>Hi ha una versió nova</h2><p class="suau">${r.pendents === 1 ? "Hi ha 1 canvi nou" : `Hi ha ${r.pendents} canvis nous`}:</p>
    ${canvis.length ? `<ul>${canvis.map((x) => `<li>${h(x)}</li>`).join("")}</ul>` : ""}
    <p class="apagat petit">Tancaré la finestra, baixaré la versió nova i el tornaré a obrir. La teva configuració no es toca.</p>
    <div class="fila dreta mt2"><button class="btn fantasma" id="ac-no">Més tard</button><button class="btn prim" id="ac-si">${ico("refresca")}Actualitzar ara</button></div>`);
  $("#ac-no", m).onclick = tancaModal;
  $("#ac-si", m).onclick = async () => { tancaModal(); await actualitza(true); };
}

if (window.pywebview && window.pywebview.api) arrenca();
else window.addEventListener("pywebviewready", arrenca);
