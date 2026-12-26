/* Fotos - config.js
   CONFIGURACIO: el que depen d'aquest ordinador. Una seccio a la vegada; es desa sol. */
"use strict";

VISTES.config = async (anar) => {
  S.ini = { ...S.ini, ...(await api().estat_inicial()) };
  const c = S.ini.config, k = c.carpetes, im = c.importar, e = c.estructura;
  const interr = (key, on) => `<label class="interruptor"><input type="checkbox" data-k="${key}" ${on ? "checked" : ""}><i></i></label>`;
  const fila = (nom, ajuda, control) => `<div class="cf-fila"><div class="cf-txt"><b>${nom}</b>${ajuda ? `<small>${ajuda}</small>` : ""}</div><div class="cf-ctl">${control}</div></div>`;
  const num_ = (key, val, unitat = "", min = 0, max = 99) => `<span class="cf-num"><input type="number" data-k="${key}" value="${h(val ?? "")}" min="${min}" max="${max}" step="1">${unitat ? `<em>${unitat}</em>` : ""}</span>`;
  const text = (key, val, w = 200) => `<input type="text" data-k="${key}" value="${h(val ?? "")}" style="width:${w}px">`;
  const SECCIONS = [
    ["carpetes", "carpeta", "Carpetes", !S.ini.biblioteca_hi_es],
    ["importar", "targeta", "Importar", false],
    ["estructura", "estructura", "Estructura", false],
    ["copia", "refresca", "Còpia de seguretat", false],
    ["programa", "config", "Programa", false],
  ];
  const ALIES = { marca: "estructura", carpeta: "carpetes" };
  let actual = ALIES[anar] || anar;
  if (!SECCIONS.some((x) => x[0] === actual)) { try { actual = localStorage.getItem("cfg:sec"); } catch (err) { actual = null; } }
  if (!SECCIONS.some((x) => x[0] === actual)) actual = "carpetes";
  const sec = (id, titol, desc, cos) => `<section class="cf-sec" id="sec-${id}" ${id === actual ? "" : "hidden"}><div class="cf-sec-cap"><h2>${titol}</h2>${desc ? `<p>${desc}</p>` : ""}</div>${cos}</section>`;
  const grup = (titol, cos) => `<div class="cf-grup">${titol ? `<h3>${titol}</h3>` : ""}<div class="targeta cf-files">${cos}</div></div>`;
  const fonts = S.ini.fonts || [];

  vista().innerHTML = `
    <div class="cap"><div><h1>Configuració</h1><p>Es desa sola a <span class="mono">${h(S.ini.dades)}</span>, fora del programa (les actualitzacions no la toquen).</p></div>
      <div class="accions"><span class="desat" id="cf-estat">${ico("check")}Els canvis es desen sols</span></div></div>
    <div class="cf-marc">
      <nav class="cf-menu">${SECCIONS.map(([id, ic, t, falta]) => `<a data-sec="${id}" class="${id === actual ? "on" : ""}">${ico(ic)}<span>${t}</span>${falta ? `<i class="cf-falta" title="Falta configurar-ho"></i>` : ""}</a>`).join("")}</nav>
      <div class="cf-cos">

    ${sec("carpetes", "Carpetes", "On tens les fotos i d'on en surten de noves.",
      grup("Biblioteca",
        fila("Carpeta de les fotos", S.ini.biblioteca_hi_es ? "On són les carpetes dels viatges." : `<span style="color:var(--avis)">No la trobo.</span> És connectat el disc?`,
          `<div class="ruta"><input type="text" data-k="carpetes.biblioteca" value="${h(k.biblioteca)}" placeholder="F:\\FOTOS"><button class="btn" data-tria="carpetes.biblioteca">Tria…</button></div>`) +
        fila("Sense classificar", "La carpeta per a les fotos que no són de cap viatge.", text("carpetes.sense_classificar", k.sense_classificar))) +
      grup("D'on surten les fotos noves",
        fila("Detectar les targetes soles", "Qualsevol carpeta DCIM d'una unitat extraïble (la targeta de la Nikon, un USB…).", interr("carpetes.detecta_targetes", k.detecta_targetes)) +
        fila("Altres carpetes", "El mòbil, una altra càmera, una carpeta de descàrregues…",
          `<div class="cf-fonts">${(k.fonts || []).map((x, i) => {
            const f = fonts.find((y) => y.ruta === x.ruta);
            return `<div class="cf-font"><span class="punt ${f && f.connectada ? "on" : ""}" title="${f && f.connectada ? "connectada" : "no connectada"}"></span><span class="mono" title="${h(x.ruta)}" style="overflow:hidden;text-overflow:ellipsis">${h(x.ruta)}</span><button class="ico petit" data-treu-font="${i}" title="Treure-la">${ico("x")}</button></div>`;
          }).join("")}<button class="btn petit" id="cf-afegeix-font">${ico("mes")}Afegir una carpeta…</button></div>`)) +
      grup("Carpetes que el programa no toca",
        fila("No es toquen", "Ni logo ni estructura nova (sí que compten com a «ja copiades»). Una per línia; * vol dir «qualsevol cosa».", `<textarea data-k="carpetes.no_tocar" data-llista rows="3">${h((k.no_tocar || []).join("\n"))}</textarea>`) +
        fila("No es miren", "Ni tan sols es llegeixen (programes com el XnView).", `<textarea data-k="carpetes.ignora" data-llista rows="2">${h((k.ignora || []).join("\n"))}</textarea>`)))}

    ${sec("importar", "Importar", "Com es proposen les carpetes i què es copia.",
      grup("Proposta de carpetes",
        fila("El dia acaba a les", "Les fotos d'una festa a les 2 de la nit són del dia de la festa.", num_("importar.tall_hora", im.tall_hora, "h", 0, 12)) +
        fila("Dies sense fotos dins d'un viatge", "Si entre dos dies amb fotos n'hi ha més que aquests, et proposo dues carpetes (després les pots ajuntar o partir).", num_("importar.dies_buits", im.dies_buits, "dies", 0, 30)) +
        fila("Pausa entre dues sessions", "Si dins un mateix dia passa aquesta estona sense fotos, et deixo partir-lo en dues carpetes (les tisores entre les dues sessions).", num_("importar.pausa_sessio", im.pausa_sessio ?? 60, "min", 10, 600))) +
      grup("Què es copia a TOTES",
        fila("Els RAW (NEF)", "Encara que només et quedis el JPG, és la còpia de seguretat de la foto.", interr("importar.raw", im.raw)) +
        fila("Els vídeos", "Només a TOTES (sense logo).", interr("importar.videos", im.videos))) +
      grup("Fotos que has dit que no vols",
        fila("Ignorades", `${plural((c.ignorades || []).length, "fitxer")}. No te les torno a proposar.`, `<button class="btn" id="cf-desig" ${(c.ignorades || []).length ? "" : "disabled"}>${ico("refresca")}Tornar-les a proposar</button>`)))}

    ${sec("estructura", "Estructura", "Com són les carpetes que fa el programa. El logo es configura a la pantalla Marca d'aigua.",
      `<div class="arbre mb"><b>2026-06 London</b>${sep()}         <i>les fotos amb el logo (hi fas la tria)  ·  DSC_1036${h(e.sufix)}.jpg</i>
└ <b>${h(e.totes)}</b>${sep()}              <i>totes, sense logo, i els RAW i els vídeos</i></div>` +
      grup("",
        fila("Subcarpeta amb totes", "", text("estructura.totes", e.totes)) +
        fila("Sufix de les fotos amb logo", "S'afegeix al nom. Serveix per distingir-les a primer cop d'ull.", text("estructura.sufix", e.sufix)) +
        fila("Subcarpeta d'abans", "La de l'estructura antiga (per passar-la a la nova).", text("estructura.antiga", e.antiga)) +
        fila("El dia al nom de les carpetes", "Les que només porten el mes (2026-09 Catalunya nord) passen a portar el primer dia de les fotos. Abans veus com quedaria.", `<button class="btn" id="cf-noms">${ico("calendari")}Mirar-ho</button>`) +
        fila("Logo a una carpeta qualsevol", "On deixa les fotos «Posar el logo a una carpeta…» (dins la mateixa carpeta).", text("marca.solta", c.marca.solta))))}

    ${sec("copia", "Còpia de seguretat", "Totes les fotos són a un sol disc. Si es fa malbé, es perden: millor tenir-ne una còpia a un altre disc.",
      grup("",
        fila("On", "Una carpeta d'un altre disc (un USB gran, un disc extern…). Hi copio la biblioteca tal com és.",
          `<div class="ruta"><input type="text" data-k="copia.desti" value="${h(c.copia.desti || "")}" placeholder="G:${sep()}FOTOS (còpia)"><button class="btn" data-tria="copia.desti">Tria…</button></div>`) +
        fila("Avisar-me si fa més de", "A Inici et recordo que la facis.", num_("copia.avisa_dies", c.copia.avisa_dies, "dies", 1, 365)) +
        fila("Estat", estatCopia(S.ini.copia), `<button class="btn prim" id="cp-fes" ${c.copia.desti ? "" : "disabled"}>${ico("refresca")}Fer la còpia ara</button>`)) +
      `<div class="cf-nota suau petit">Només es copia el que és nou o ha canviat: la primera vegada triga (hores, si la biblioteca és gran) i les altres, minuts. La pots aturar i continuar quan vulguis. A la còpia <b>no s'esborra mai res</b>: si una foto ha canviat, la versió vella es guarda a <span class="mono">_versions_anteriors</span>.</div>`)}

    ${sec("programa", "Programa", "",
      grup("",
        fila("Versió", h(S.ini.versio.missatge || ""), `<span><b>${h(S.ini.versio.commit || "-")}</b> <span class="suau">· ${h(S.ini.versio.data || "")}</span></span>`) +
        (S.ini.remot ? fila("Mirar si n'hi ha de noves en obrir", "Cada cop que obres el programa mira GitHub i et pregunta si l'actualitzes.", interr("actualitzacions.en_obrir", (c.actualitzacions || {}).en_obrir !== false)) +
          fila("Actualitzacions", "", `<button class="btn" id="pr-comprova">${ico("refresca")}Buscar-ne ara</button>`) : "") +
        `<div id="pr-res" class="cf-nota" ${S.ini.remot ? "" : "hidden"}></div>`) +
      grup("Eines",
        fila("Accés directe", "A l'escriptori i al menú Inici, amb la icona del diafragma, per ancorar-lo a la barra de tasques.", `<button class="btn" id="pr-acces">Crear-lo</button>`) +
        fila("Carpeta de dades", "Configuració, reports i miniatures.", `<button class="btn" data-carpeta='${q("dades")}'>${ico("carpeta")}Obrir</button>`)))}
      </div></div>`;

  $$("[data-tria]").forEach((b) => (b.onclick = async () => {
    const inp = $(`input[data-k="${b.dataset.tria}"]`);
    const r = await api().tria_carpeta(inp.value || inp.placeholder);
    if (r) { inp.value = r; inp.dispatchEvent(new Event("change")); }
  }));
  const desaAra = (x) => {
    clearTimeout(S._cfg);
    S._cfg = setTimeout(async () => {
      await desaConfig();
      const el = $("#cf-estat");
      if (el) { el.classList.add("fet"); el.innerHTML = `${ico("check")}Desat`; setTimeout(() => { el.classList.remove("fet"); el.innerHTML = `${ico("check")}Els canvis es desen sols`; }, 1800); }
      if (x && x.dataset.k === "carpetes.biblioteca") { S.carp = null; S.imp = null; mostra("config", "carpetes"); }
      if (x && x.dataset.k === "copia.desti") mostra("config", "copia");
    }, x && (x.type === "text" || x.tagName === "TEXTAREA") ? 500 : 150);
  };
  $$("[data-k]").forEach((x) => x.addEventListener("change", () => desaAra(x)));
  $$(".cf-menu [data-sec]").forEach((x) => (x.onclick = () => {
    $$(".cf-menu [data-sec]").forEach((y) => y.classList.toggle("on", y === x));
    $$(".cf-sec").forEach((t) => (t.hidden = t.id !== "sec-" + x.dataset.sec));
    try { localStorage.setItem("cfg:sec", x.dataset.sec); } catch (err) { /* res */ }
    vista().scrollTop = 0;
  }));
  $("#cf-afegeix-font").onclick = async () => {
    const p = await api().tria_carpeta("");
    if (!p) return;
    const l = [...(c.carpetes.fonts || []).filter((x) => x.ruta !== p), { ruta: p, nom: nomDe(p) }];
    await api().desa_config({ carpetes: { fonts: l } });
    S.impFonts = null;
    mostra("config", "carpetes");
  };
  $$("[data-treu-font]").forEach((b) => (b.onclick = async () => {
    const l = (c.carpetes.fonts || []).filter((_x, i) => i !== +b.dataset.treuFont);
    await api().desa_config({ carpetes: { fonts: l } });
    mostra("config", "carpetes");
  }));
  $("#cf-noms").onclick = () => obreNoms();
  $("#cf-desig").onclick = async () => { await api().ignora([], true); toast("Te les tornaré a proposar.", "ok"); S.imp = null; mostra("config", "importar"); };
  if ($("#pr-comprova")) $("#pr-comprova").onclick = async () => {
    $("#pr-res").hidden = false;
    $("#pr-res").innerHTML = `<span class="suau">Mirant GitHub…</span>`;
    const r = await api().comprova_actualitzacio();
    $("#pr-res").innerHTML = r.pendents == null ? `<span class="suau">No ho he pogut comprovar (sense connexió o sense git).</span>` :
      r.pendents === 0 ? `<span class="etiqueta ok">Tens l'última versió</span>` :
        `<div class="info-caixa fila"><b>Hi ha ${r.pendents} canvis nous.</b><span class="espai"></span><button class="btn prim" id="pr-actualitza">Actualitzar ara</button></div>`;
    if ($("#pr-actualitza")) $("#pr-actualitza").onclick = () => actualitza();
  };
  if ($("#cp-fes")) $("#cp-fes").onclick = () => ferCopia();
  $("#pr-acces").onclick = async () => {
    const r = await api().acces_directe();
    if (r.ok) modal(`<h2>Accés directe creat</h2><p class="suau">N'hi ha un a l'escriptori i un al menú Inici, amb la icona del diafragma.</p>
      <p>Per tenir-lo a la barra de tasques: clic dret damunt de l'accés directe de l'escriptori › «Ancora a la barra de tasques» (al Windows 11, primer «Mostra més opcions»).</p>
      <div class="fila dreta mt2"><button class="btn prim" onclick="tancaModal()">Entesos</button></div>`);
    else toast("No s'ha pogut crear: " + h(r.error), "err");
  };
};

function estatCopia(k) {
  if (!k || !k.desti) return "Encara no l'has configurada.";
  const quan = k.dies == null ? "<span style=\"color:var(--avis)\">encara no se n'ha fet cap</span>" : k.dies === 0 ? "l'última, avui" : `l'última, fa ${plural(k.dies, "dia")}`;
  return `${quan}${k.connectat ? "" : " · <span style=\"color:var(--avis)\">el disc no està connectat</span>"}`;
}
async function ferCopia() {
  const e = await feina("copia", { _titol: "Còpia de seguretat" }, { silenci: true });
  const r = await api().estat_inicial();
  S.ini.copia = r.copia; S.ini.config = r.config;
  if (e && e.estat === "fet") toast(`<b>Còpia de seguretat feta.</b><br><small>${num(e.resultat.copiats)} fitxers copiats ara${e.resultat.errors.length ? ` · ${plural(e.resultat.errors.length, "error")}` : ""}</small>`, e.resultat.errors.length ? "avis" : "ok");
  else if (e && e.estat === "error") toast("<b>Còpia de seguretat</b><br>" + h(e.error), "err");
  if (S.vista === "inici") VISTES.inici();
  if (S.vista === "config") mostra("config", "copia");
}

async function desaConfig() {
  const canvis = {};
  $$("[data-k]").forEach((x) => {
    const [sec, cl] = x.dataset.k.split(".");
    canvis[sec] = canvis[sec] || {};
    let v = x.type === "checkbox" ? x.checked : x.value;
    if (x.dataset.llista !== undefined) v = v.split(/\r?\n/).map((y) => y.trim()).filter(Boolean);
    if (x.type === "number") { v = parseInt(v, 10); if (isNaN(v)) return; }
    canvis[sec][cl] = v;
  });
  const r = await api().desa_config(canvis);
  S.ini = { ...S.ini, ...r };
  actualitzaXips();
}
async function actualitza(preguntat = false) {
  if (!preguntat && !(await confirma("Actualitzar el programa", "Tancaré la finestra, baixaré l'última versió de GitHub i el tornaré a obrir. La teva configuració no es toca.", "Actualitzar"))) return false;
  let r = await api().actualitza(false);
  if (!r.ok && r.ocupat) {
    if (!(await confirma("Hi ha una feina en marxa", `Ara mateix està en marxa <b>${h(r.ocupat)}</b>. Si actualitzes, l'aturo: el que ja s'ha fet es queda.`, "Aturar-la i actualitzar"))) return false;
    r = await api().actualitza(true);
  }
  if (!r.ok) toast(h(r.error), "err");
  return r.ok;
}
