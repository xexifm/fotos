/* Fotos - importar.js
   IMPORTAR: que hi ha a la targeta, de que ja tens copia i, de la resta, quines
   carpetes et proposo (per dies). Les pots partir o ajuntar, posar-los nom i crear-les:
       <biblioteca>\<nom>\TOTES\    totes, sense logo (i RAW i videos)
   El logo no es posa aqui: a Carpetes hi fas la tria i, en acceptar-la, les triades
   es posen a <biblioteca>\<nom>\ amb el logo. */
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
  // F: tots els fitxers en ordre (dia rere dia); un grup = un tros seguit de F
  const F = [];
  r.dies.forEach((d, i) => d.fitxers.forEach((x) => F.push({ ...x, di: i })));
  const iniDia = [];
  r.dies.forEach((d, i) => iniDia.push(i ? iniDia[i - 1] + r.dies[i - 1].fitxers.length : 0));
  const I = { r, F, iniDia, punts: new Set(), talls: new Set(), noms: {}, accio: {}, desti: {}, fora: new Set(), fets: {}, vist: new Set(),
    id: "a" + Date.now(),       // cada analisi te el seu: una feina d'una altra no marca grups d'aquesta
    fent: new Set(),            // els que s'estan copiant ara
    tocat: new Set(),           // els que has canviat tu (nom o desti): la proposta no els trepitja
    agrupa: r.opcions.agrupa || "viatge" };
  S.imp = I;
  I.talls = tallsPer(I.agrupa, []);
}

/* UNA CARPETA PER: viatge (els dies seguits), dia o sessio (cada pausa llarga). Es un punt de
   partida: despres es pot partir i ajuntar igual. Torna els talls (index a F). */
const AGRUPA = [["viatge", "Viatge", "els dies seguits van junts"], ["dia", "Dia", "cada dia, una carpeta"], ["sessio", "Sessió", ""]];
function tallsPer(mode, G) {
  const I = S.imp, F = I.F, out = new Set();
  if (mode === "dia") I.iniDia.forEach((j) => out.add(j));
  else if (mode === "sessio") blocsImp().forEach((b) => { const x = F[b.ini], a = F[b.ini - 1]; if (I.punts.has(b.ini) || !a || !x.t || !a.t || x.t - a.t >= 60 * (I.r.opcions.pausa || 60)) out.add(b.ini); });
  else I.r.grups.forEach((g) => out.add(I.iniDia[g.dies[0]]));
  // els que ja s'han copiat (o s'estan copiant) es queden com son
  for (const g of G) if (tancat(g.k)) { [...out].forEach((j) => { if (j > g.ini && j < g.fi) out.delete(j); }); out.add(g.ini); out.add(g.fi); }
  out.delete(0); out.delete(F.length);
  return out;
}
const igualsTalls = (a, b) => a.size === b.size && [...a].every((x) => b.has(x));
/* Despres de partir, ajuntar o canviar d'agrupacio: la proposta es torna a fer, menys on has escrit tu */
function reproposa() { const I = S.imp; for (const k of [...I.vist]) if (!I.tocat.has(k) && !tancat(k)) { I.vist.delete(k); delete I.noms[k]; delete I.accio[k]; delete I.desti[k]; } }
function htmlAgrupa(G) {
  const I = S.imp, T = AGRUPA.map(([v]) => tallsPer(v, G));
  if (T.every((t) => igualsTalls(t, T[0])) && igualsTalls(I.talls, T[0])) return "";        // surti el que surti, es el mateix
  const vius = AGRUPA.filter((_a, i) => igualsTalls(I.talls, T[i])).map(([v]) => v), on = vius.includes(I.agrupa) ? I.agrupa : vius[0];
  const p = textPausa(60 * (I.r.opcions.pausa || 60));
  const nota = on === "sessio" ? `una de nova cada cop que passes ${p} o més sense fer fotos` : on ? AGRUPA.find(([v]) => v === on)[2] : "ho has partit a mà; clica'n una per tornar a començar";
  return `<div class="fila agrupa"><b>Una carpeta per</b><div class="segment">${AGRUPA.map(([v, t], i) => `<button data-agrupa="${v}" class="${v === on ? "on" : ""}">${t} <em>${num(T[i].size + 1)}</em></button>`).join("")}</div><span class="suau petit">${nota}. Després pots partir-les o ajuntar-les.</span></div>`;
}

/* Els trossos on es pot partir: cada dia i, dins d'un dia, on hi ha una pausa llarga
   (dues sessions) o on has dit "nova carpeta des d'aquesta foto". */
function blocsImp() {
  const I = S.imp, F = I.F, pausa = 60 * (I.r.opcions.pausa || 60), out = [];
  F.forEach((x, j) => {
    const ant = F[j - 1];
    const nou = !ant || ant.di !== x.di || I.punts.has(j) || (x.t && ant.t && x.t - ant.t >= pausa);
    if (nou) out.push({ ini: j, fi: j + 1, di: x.di, pausa: ant && ant.di === x.di && x.t && ant.t ? x.t - ant.t : 0 });
    else out[out.length - 1].fi = j + 1;
  });
  for (const b of out) {
    const fx = F.slice(b.ini, b.fi);
    b.n_foto = fx.filter((x) => x.tipus === "foto" || x.tipus === "imatge").length;
    b.n_video = fx.filter((x) => x.tipus === "video").length;
    b.hores = [fx[0].hora, fx[fx.length - 1].hora];
    b.part = out.some((c) => c !== b && c.di === b.di);       // el dia te mes d'una sessio
  }
  return out;
}
const textPausa = (s) => (s >= 3600 ? `${Math.floor(s / 3600)} h${Math.round((s % 3600) / 60) ? ` ${Math.round((s % 3600) / 60)} min` : ""}` : `${Math.round(s / 60)} min`);

/* Un grup que ja s'ha copiat (o s'esta copiant) queda tancat: ni es parteix ni s'ajunta amb
   cap altre (si no, un de pendent semblaria copiat). */
const tancat = (k) => !!S.imp.fets[k] || S.imp.fent.has(k);
const nomGrup = (g) => { const I = S.imp, a = I.accio[g.k]; return a === "nova" ? (I.noms[g.k] || "").trim() : a === "afegir" ? I.desti[g.k] || "" : a === "sense_classificar" ? I.r.sense_classificar : ""; };

/* Els grups que una feina ha acabat (tambe la que continua despres d'una pausa) */
function posaFets(r) {
  const I = S.imp;
  if (!I) return;
  let canvi = false;
  for (const f of r.fetes || []) {
    const [id, k] = String(f.k || "").split(":");
    if (id !== I.id || !k || I.fets[k]) continue;
    I.fets[k] = f; I.fent.delete(k); canvi = true;
    const n = (f.copiats || 0) + (f.ja_hi_eren || 0);
    I.r.n_sense -= n; I.r.n_amb += n;
    if (f.accio !== "sense_classificar" && !I.r.carpetes.some((x) => x.toLowerCase() === f.nom.toLowerCase())) I.r.carpetes.unshift(f.nom);
  }
  if (canvi) { actualitzaXips(); if (S.vista === "importar") repintaImportar(); }
}
/* Els que tenen fotos que no s'han pogut copiar: es repeteix (les que ja hi son no es tornen a copiar) */
function repeteixGrup(k) {
  const I = S.imp, f = I.fets[k], n = (f.copiats || 0) + (f.ja_hi_eren || 0);
  I.r.n_sense += n; I.r.n_amb -= n;
  if (f.accio !== "sense_classificar") { I.accio[k] = "afegir"; I.desti[k] = f.nom; }
  I.tocat.add(k);
  delete I.fets[k];
  fesGrups([k]);
}
/* Una carpeta de la biblioteca ha canviat de nom (Carpetes): aqui tambe */
function canviaNomImp(vell, nou) {
  const I = S.imp;
  if (!I) return;
  const c = (x) => (x === vell ? nou : x);
  I.r.carpetes = [...new Set(I.r.carpetes.map(c))];
  I.r.dies.forEach((d) => { d.carpeta = c(d.carpeta); });
  I.r.grups.forEach((g) => { g.carpeta = c(g.carpeta); });
  I.r.amb_copia.forEach((x) => { x.carpeta = c(x.carpeta); });
  for (const k of Object.keys(I.desti)) I.desti[k] = c(I.desti[k]);
  for (const f of Object.values(I.fets)) if (f.nom === vell) { f.nom = nou; f.path = uneix(I.r.biblioteca, nou); }
}
function repintaImportar() { const y = vista().scrollTop; pintaCosImportar(); vista().scrollTop = y; }

/* Els grups d'ara (segons on hi ha talls) amb els seus valors */
function grupsImp() {
  const I = S.imp, d = I.r.dies, F = I.F, out = [], B = blocsImp();
  B.forEach((b, bi) => { if (!bi || I.talls.has(b.ini)) out.push({ blocs: [] }); out[out.length - 1].blocs.push(b); });
  for (const g of out) {
    g.ini = g.blocs[0].ini; g.fi = g.blocs[g.blocs.length - 1].fi;
    g.k = "g" + g.ini;
    g.dies = [...new Set(g.blocs.map((b) => b.di))];
    const di0 = g.dies[0], di1 = g.dies[g.dies.length - 1];
    const prop = I.r.grups.find((x) => x.dies[0] === di0) || {};
    // la proposta (afegir a una carpeta que ja tens) val si el grup son exactament aquells dies
    const sencer = prop.dies && g.ini === I.iniDia[prop.dies[0]] && g.fi === I.iniDia[prop.dies[prop.dies.length - 1]] + d[prop.dies[prop.dies.length - 1]].fitxers.length;
    if (!I.vist.has(g.k)) {
      I.vist.add(g.k);
      // o si son dies sencers i tots cauen a la mateixa carpeta
      const dies = g.ini === I.iniDia[di0] && g.fi === I.iniDia[di1] + d[di1].fitxers.length && g.dies.every((i) => d[i].carpeta === d[di0].carpeta) ? d[di0].carpeta : "";
      const sug = (prop.carpeta && sencer ? prop.carpeta : dies) || "";
      I.accio[g.k] = sug ? "afegir" : "nova";
      I.desti[g.k] = sug || "";
      I.noms[g.k] = I.noms[g.k] || d[di0].dia + " ";
    }
    g.suggerida = (sencer && prop.carpeta) || d[di0].carpeta || prop.carpeta || (I.r.grups.find((x) => x.dies.includes(di0)) || {}).carpeta || "";
    g.tots = F.slice(g.ini, g.fi);
    g.triats = g.tots.filter((x) => !I.fora.has(x.path));
    // els que es copiaran de debo (si has dit que els RAW o els videos no, no hi compten)
    g.fitxers = g.triats.filter((x) => (x.tipus !== "raw" || I.r.opcions.raw) && (x.tipus !== "video" || I.r.opcions.videos));
    g.fotos = g.fitxers.filter((x) => x.tipus === "foto" || x.tipus === "imatge");
    g.n_raw = g.fitxers.filter((x) => x.tipus === "raw").length;
    g.n_video = g.fitxers.filter((x) => x.tipus === "video").length;
    g.text = textDies(d[di0].dia, d[di1].dia);
    // nomes un tros del dia (una de dues sessions): amb les hores
    if (g.dies.length === 1 && g.blocs.length < B.filter((b) => b.di === di0).length) g.text += ` · ${g.tots[0].hora}–${g.tots[g.tots.length - 1].hora}`;
  }
  // dos grups amb el mateix nom: van a parar a la mateixa carpeta (es diu)
  const vius = out.filter((g) => !I.fets[g.k] && ["nova", "afegir"].includes(I.accio[g.k]) && nomGrup(g));
  for (const g of vius) g.ajunta = vius.some((x) => x !== g && nomGrup(x).toLowerCase() === nomGrup(g).toLowerCase());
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
  if (/^\d{4}-\d{2}(-\d{2})?$/.test(nom)) return "Falta el nom (p. ex. «" + nom + " Lisboa»).";
  return "";
}
function accioValida(g) {
  const I = S.imp, a = I.accio[g.k];
  if (a === "ignora") return !!g.triats.length;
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
  const pendents = G.filter((g) => !tancat(g.k));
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
    ${pendents.length ? htmlAgrupa(G) : ""}
    <div id="i-grups">${G.map((g, gi) => (gi && !tancat(g.k) && !tancat(G[gi - 1].k) ? `<div class="uneix"><button class="btn petit fantasma" data-uneix="${g.ini}" title="Que aquest grup i l'anterior siguin una sola carpeta">${ico("uneix")}Ajuntar amb l'anterior</button></div>` : gi ? `<div class="uneix buit"></div>` : "") + htmlGrup(g)).join("")}</div>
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
  const I = S.imp, r = I.r, k = g.k, a = I.accio[k], fet = I.fets[k], fent = I.fent.has(k), mal = fet && fet.errors && fet.errors.length;
  const fotos = g.fotos, mostra = fotos.slice(0, 6);
  const dies = g.blocs.map((b, j) => {
    const d = r.dies[b.di], mateix = j && g.blocs[j - 1].di === b.di;
    return (j ? `<div class="tall ${mateix ? "sessio" : ""}"><button data-talla="${b.ini}" title="${mateix ? `Partir el dia aquí: dues carpetes (${textPausa(b.pausa)} sense fotos)` : "Partir aquí: dues carpetes"}">${ico("tisores")}</button></div>` : "") +
      `<div class="dia ${b.part ? "part" : ""}"><b>${d.setmana} ${dataCurta(d.dia)}${b.part ? ` · ${b.hores[0]}` : ""}</b><small>${plural(b.n_foto, "foto")}${b.n_video ? ` · ${plural(b.n_video, "vídeo")}` : ""} · ${b.hores[0]}–${b.hores[1]}</small></div>`;
  }).join("");
  const exclosos = g.tots.length - g.triats.length;
  const nomCarpeta = nomGrup(g);
  const err = a === "nova" ? errorNom(I.noms[k]) : a === "afegir" && !I.desti[k] ? "Tria a quina carpeta." : "";
  const existeix = a === "nova" && r.carpetes.some((x) => x.toLowerCase() === nomCarpeta.toLowerCase());
  const arbre = a === "ignora" ? `<div class="apagat petit">No es copien i no te les tornaré a proposar. Ho pots desfer a Configuració › Importar.</div>`
    : !g.fitxers.length ? `<div class="arbre-desti"><span class="err">No hi ha res per copiar${g.triats.length ? ": només queden RAW o vídeos, i has dit que no es copiïn (a baix)" : " (ho has deixat tot fora)"}.</span></div>`
    : a === "sense_classificar" ? `<div class="arbre-desti">${h(r.biblioteca)}${sep()}<b>${h(r.sense_classificar)}</b>${sep()}   ${plural(g.fitxers.length, "fitxer")}, sense logo</div>`
    : `<div class="arbre-desti">${err ? `<span class="err">${h(err)}</span>` : `${h(r.biblioteca)}${sep()}<b>${h(nomCarpeta)}</b>${sep()}   <span class="apagat">la tria amb el logo (la fas després)</span>${existeix ? ` <span style="color:var(--avis)">· ja existeix: s'hi afegeixen</span>` : ""}${g.ajunta ? ` <span style="color:var(--avis)">· s'ajunta amb l'altre grup que va a la mateixa carpeta</span>` : ""}
      <br>└ ${h(r.estructura.totes)}${sep()}   ${plural(fotos.length, "foto")}${g.n_raw && r.opcions.raw ? ` + ${num(g.n_raw)} RAW` : ""}${g.n_video && r.opcions.videos ? ` + ${plural(g.n_video, "vídeo")}` : ""}, sense logo`}</div>`;
  return `<div class="targeta grup-foto ${fet && !mal ? "fet" : ""} ${mal ? "fet-mal" : ""} ${fent ? "fent" : ""} ${a === "ignora" ? "ignorat" : ""}" data-k="${k}">
    <div class="gf-cos">
      <div class="gf-mosaic" data-galeria="${k}" title="Veure-les totes">${mostra.map((x) => `<img loading="lazy" src="${h(x.mini)}" alt="">`).join("") || `<div class="buida"></div>`}
        <span class="n-fotos">${plural(fotos.length, "foto")}${exclosos ? ` <span class="apagat">(${num(exclosos)} fora)</span>` : ""}</span></div>
      <div class="gf-dades">
        <div class="gf-tit"><h2>${h(g.text)}</h2><span class="suau">${plural(g.dies.length, "dia")} · ${plural(fotos.length, "foto")}${g.n_raw ? ` · ${num(g.n_raw)} RAW` : ""}${g.n_video ? ` · ${plural(g.n_video, "vídeo")}` : ""}</span>
          ${g.suggerida && a !== "afegir" && !fet && !fent ? `<span class="etiqueta cel" title="Aquests dies cauen dins les dates d'aquesta carpeta">potser de «${h(g.suggerida)}»?</span>` : ""}</div>
        <div class="dies">${dies}</div>
        ${fent ? `<div class="info-caixa fila"><svg class="diafragma petit gira"><use href="#i-diafragma"/></svg><div><b>Copiant a ${h(nomCarpeta)}…</b> <span class="suau">El progrés és a Activitat. No treguis la targeta.</span></div></div>`
        : mal ? `<div class="avis-caixa"><b>${plural(fet.errors.length, "fitxer")} no s'${fet.errors.length === 1 ? "ha" : "han"} copiat</b> <span class="suau">a ${h(fet.nom)} (${num(fet.copiats + (fet.ja_hi_eren || 0))} sí):</span>
          <div class="petit suau">${fet.errors.slice(0, 5).map((x) => h(x.join(": "))).join("<br>")}${fet.errors.length > 5 ? "<br>…" : ""}</div>
          <div class="fila mt"><button class="btn petit prim" data-repeteix="${k}">${ico("refresca")}Tornar-ho a provar</button>${fet.path ? `<button class="btn petit" data-carpeta='${q(fet.path)}'>${ico("carpeta")}Obrir</button>` : ""}</div></div>`
        : fet ? `<div class="ok-caixa"><b>${ico("check")} Fet:</b> ${h(fet.nom)} <span class="suau">· ${num(fet.copiats)} copiades${fet.logo ? ` · ${num(fet.logo)} amb logo` : ""}${fet.ja_hi_eren ? ` · ${num(fet.ja_hi_eren)} ja hi eren` : ""}</span>
          <div class="fila mt" style="pointer-events:auto">${fet.path ? `<button class="btn petit" data-carpeta='${q(fet.path)}'>${ico("carpeta")}Obrir</button>` : ""}${fet.accio !== "sense_classificar" && fet.accio !== "ignora" ? `<button class="btn petit prim" data-ves='${q(["carpeta", fet.nom])}'>${ico("albums")}Fer la tria</button>` : ""}</div></div>` : `
        <div class="desti">
          <div class="segment">${[["nova", "carpeta-nova", "Carpeta nova"], ["afegir", "carpeta", "Afegir a una que tens"], ["sense_classificar", "imatge", "Sense classificar"], ["ignora", "amaga", "No importar"]]
            .map(([v, ic, t]) => `<button data-accio="${k}:${v}" class="${a === v ? "on" : ""}">${ico(ic)}${t}</button>`).join("")}</div>
          ${a === "nova" ? `<label class="nom-carpeta"><span>${h(nomDe(r.biblioteca))}${sep()}</span><input type="text" data-nom="${k}" value="${h(I.noms[k] || "")}" placeholder="2026-12-05 Lloc" spellcheck="false"></label>` : ""}
          ${a === "afegir" ? `<select data-desti="${k}"><option value="">Tria la carpeta…</option>${r.carpetes.map((x) => `<option ${x === I.desti[k] ? "selected" : ""}>${h(x)}</option>`).join("")}</select>` : ""}
          ${arbre}
        </div>
        <div class="gf-peu"><button class="btn petit" data-galeria="${k}">${ico("ull")}Veure les fotos</button><span class="espai"></span>
          <button class="btn ${a === "ignora" ? "" : "prim"}" data-fes="${k}" ${accioValida(g) ? "" : "disabled"}>${a === "ignora" ? `${ico("amaga")}No importar-les` : a === "afegir" ? `${ico("carpeta")}Afegir-les` : a === "sense_classificar" ? `${ico("imatge")}Copiar-les` : `${ico("carpeta-nova")}Crear la carpeta`}</button></div>`}
      </div></div></div>`;
}

function lligaImportar(G) {
  const I = S.imp, c = $("#i-cos");
  const repinta = repintaImportar;
  $$("[data-repeteix]", c).forEach((b) => (b.onclick = () => repeteixGrup(b.dataset.repeteix)));
  $$("[data-talla]", c).forEach((b) => (b.onclick = () => { I.talls.add(+b.dataset.talla); reproposa(); repinta(); }));
  $$("[data-uneix]", c).forEach((b) => (b.onclick = () => { I.talls.delete(+b.dataset.uneix); reproposa(); repinta(); }));
  $$("[data-agrupa]", c).forEach((b) => (b.onclick = () => {
    const v = b.dataset.agrupa;
    I.talls = tallsPer(v, G); I.agrupa = I.r.opcions.agrupa = v;
    reproposa(); repinta();
    api().desa_config({ importar: { agrupa: v } });        // la propera targeta, igual
  }));
  $$("[data-accio]", c).forEach((b) => (b.onclick = () => {
    const [k, v] = b.dataset.accio.split(":");
    I.accio[k] = v; I.tocat.add(k);
    if (v === "afegir" && !I.desti[k]) { const g = G.find((x) => x.k === k); I.desti[k] = (g && g.suggerida) || ""; }
    repinta();
    if (v === "nova") { const inp = $(`[data-nom="${k}"]`); if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); } }
  }));
  $$("[data-nom]", c).forEach((inp) => {
    inp.oninput = () => {
      I.noms[inp.dataset.nom] = inp.value; I.tocat.add(inp.dataset.nom);
      // nomes el que canvia (que no es perdi el focus)
      const card = inp.closest(".grup-foto"), g = grupsImp().find((x) => x.k === inp.dataset.nom);
      const nou = document.createElement("div"); nou.innerHTML = htmlGrup(g);
      $(".arbre-desti", card).replaceWith($(".arbre-desti", nou));
      $("[data-fes]", card).disabled = !accioValida(g);
      actualitzaBotoTotes();
    };
    inp.onkeydown = (ev) => { if (ev.key === "Enter" && accioValida(grupsImp().find((x) => x.k === inp.dataset.nom))) fesGrups([inp.dataset.nom]); };
  });
  $$("[data-desti]", c).forEach((s) => (s.onchange = () => { I.desti[s.dataset.desti] = s.value; I.tocat.add(s.dataset.desti); repinta(); }));
  $$("[data-galeria]", c).forEach((b) => (b.onclick = () => galeriaGrup(b.dataset.galeria)));
  $$("[data-fes]", c).forEach((b) => (b.onclick = () => fesGrups([b.dataset.fes])));
  if ($("#i-totes")) $("#i-totes").onclick = () => fesGrups(grupsImp().filter((g) => !tancat(g.k) && accioValida(g)).map((g) => g.k));
  if ($("#i-raw")) $("#i-raw").onchange = (e) => { I.r.opcions.raw = e.target.checked; api().desa_config({ importar: { raw: e.target.checked } }); repinta(); };
  if ($("#i-video")) $("#i-video").onchange = (e) => { I.r.opcions.videos = e.target.checked; api().desa_config({ importar: { videos: e.target.checked } }); repinta(); };
  if ($("#i-k-amb")) $("#i-k-amb").onclick = () => $("#i-amb") && $("#i-amb").scrollIntoView({ behavior: "smooth" });
  actualitzaBotoTotes();
}
function actualitzaBotoTotes() {
  const b = $("#i-totes");
  if (!b) return;
  const G = grupsImp().filter((g) => !tancat(g.k));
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
  const nomesMirar = tancat(k);         // ja copiat: aqui ja no hi ha res a canviar
  const marca = nomesMirar ? null : {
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
    // una segona sessio el mateix dia: nova carpeta a partir d'aquesta foto
    extra: {
      html: (x) => (I.F.findIndex((y) => y.path === x.path) > g.ini ? `<button class="btn" id="vs-extra" title="Les fotos d'abans d'aquesta en una carpeta, i aquesta i les següents en una altra">${ico("tisores")}Nova carpeta des d'aquí</button>` : ""),
      fes: (x) => {
        const j = I.F.findIndex((y) => y.path === x.path);
        if (j <= g.ini) return;
        I.punts.add(j); I.talls.add(j); reproposa();
        V.marca = null; tancaVisor(); tancaModal(); pintaCosImportar();
        toast(`Partit a les ${h(x.hora)}: ara són dues carpetes.`, "ok");
      },
    },
  };
  const m = modal(`<div class="fila mb"><div><h2 style="margin:0">${h(g.text)}</h2><div class="suau petit">${nomesMirar ? "Aquestes ja estan copiades: la tria la fas a la carpeta." : `Clica una foto per veure-la en gran. Amb la <b>X</b> la deixes fora: no s'importa (ni el seu RAW).<br>Dues sessions el mateix dia? Obre la primera foto de la segona i clica <b>Nova carpeta des d'aquí</b>.`}</div></div><span class="espai"></span>
    <button class="btn" id="gg-ok">${ico("check")}Fet</button></div><div id="gg"></div>`, { ample: true });
  const pinta = () => {
    $("#gg", m).innerHTML = `<div class="contactes">${fotos.map((x, i) => htmlFoto(x, i, { marca: nomesMirar ? "" : "treu", marcada: I.fora.has(x.path) })).join("")}</div>
      ${altres.length ? `<h3 class="mt">També ${altres.length === 1 ? "hi ha" : "hi ha"} ${plural(altres.length, "fitxer")} més</h3><div class="contactes petites">${altres.map((x, i) => htmlFoto({ ...x, mini: "" }, "a" + i, { tipus: x.tipus, marca: nomesMirar ? "" : "treu", marcada: I.fora.has(x.path) })).join("")}</div>` : ""}`;
    $$("#gg .foto", m).forEach((el) => {
      const i = el.dataset.i, x = String(i).startsWith("a") ? altres[+i.slice(1)] : fotos[+i];
      const gran = (f) => ({ ...f, gran: f.mini.replace("/m/p/", "/m/g/") });
      if (nomesMirar) { el.onclick = () => { if (!String(i).startsWith("a")) obreVisor(fotos.map(gran), +i); }; return; }
      el.onclick = (ev) => {
        if (ev.target.closest(".marc") || x.tipus === "raw" || x.tipus === "video") { if (x.tipus === "video" || x.tipus === "raw") { I.fora.has(x.path) ? I.fora.delete(x.path) : I.fora.add(x.path); pinta(); } else marca.canvia(x); return; }
        obreVisor(fotos.map(gran), +i, { ...marca, enTancar: pinta });
      };
    });
  };
  pinta();
  $("#gg-ok", m).onclick = () => { tancaModal(); pintaCosImportar(); };
  $("#modal").onclick = (e) => { if (e.target.id === "modal") { tancaModal(); pintaCosImportar(); } };
}

/* Crear (o afegir, o copiar a Sense classificar, o ignorar) els grups 'ks' */
async function fesGrups(ks) {
  const I = S.imp, G = grupsImp().filter((g) => ks.includes(g.k) && !tancat(g.k) && accioValida(g));
  if (!G.length) return;
  // ignorar: es fa ara mateix
  const ign = G.filter((g) => I.accio[g.k] === "ignora");
  if (ign.length) {
    await api().ignora(ign.flatMap((g) => g.triats.map(claudeFitxer)));
    ign.forEach((g) => { I.fets[g.k] = { nom: "No importades", accio: "ignora", copiats: 0 }; I.r.n_sense -= g.triats.length; I.r.n_ignorades += g.triats.length; });
    actualitzaXips();
  }
  const fer = G.filter((g) => I.accio[g.k] !== "ignora");
  if (!fer.length) { pintaCosImportar(); return; }
  if (fer.length > 1) {
    const ok = await confirma(`Fer ${fer.length} carpetes`, `<ul>${fer.map((g) => `<li><b>${h(I.accio[g.k] === "nova" ? I.noms[g.k].trim() : I.accio[g.k] === "afegir" ? I.desti[g.k] : I.r.sense_classificar)}</b> <span class="apagat">· ${plural(g.fotos.length, "foto")}${I.accio[g.k] === "afegir" ? " (s'hi afegeixen)" : ""}</span></li>`).join("")}</ul>
      <p class="apagat petit">Es copien a ${h(I.r.estructura.totes)}, sense logo. Després, a cada carpeta, tries les que hi vols amb el logo. De la targeta no s'esborra res.</p>`, "Endavant");
    if (!ok) return;
  }
  const grups = fer.map((g) => ({
    k: I.id + ":" + g.k, accio: I.accio[g.k], logo: false, nom: nomGrup(g),
    fitxers: g.fitxers.map((x) => x.path),
  }));
  const titol = grups.length === 1 ? (grups[0].accio === "sense_classificar" ? "Copiant a Sense classificar" : `Creant «${grups[0].nom}»`) : `Creant ${grups.length} carpetes`;
  fer.forEach((g) => I.fent.add(g.k));
  repintaImportar();
  let e = null;
  try {
    e = await feina("importa", { grups, opcions: { raw: I.r.opcions.raw, videos: I.r.opcions.videos }, _titol: titol }, { silenci: true });      // els fets, a posaFets
  } finally {
    fer.forEach((g) => I.fent.delete(g.k));
    if (S.vista === "importar") repintaImportar();
  }
  if (e && e.resultat) await refrescaCarpeta(...(e.resultat.fetes || []).filter((x) => x.accio !== "ignora").map((x) => x.nom));
  if (e && e.estat === "fet") {
    const fetes = (e.resultat.fetes || []);
    const fe = fetes.filter((x) => x.accio !== "sense_classificar");
    const mal = fetes.reduce((a, x) => a + (x.errors || []).length, 0);
    if (mal) toast(`<b>${plural(mal, "fitxer")} no s'${mal === 1 ? "ha" : "han"} pogut copiar</b><br><small>La resta sí. A Importar ho pots tornar a provar.</small>`, "err", () => mostra("importar"));
    else toast(`<b>${fetes.length === 1 ? "Fet" : `${fetes.length} carpetes fetes`}</b><br><small>${h(fetes.map((x) => x.nom).join(", "))}${fe.length === 1 ? " · clica per fer-hi la tria" : ""}</small>`, "ok", fe.length === 1 ? () => mostra("carpeta", fe[0].nom) : null);
  } else if (e && e.estat === "error") toast("<b>Error</b><br>" + h(e.error), "err", () => { S.actSel = e.id; mostra("activitat"); });
}
