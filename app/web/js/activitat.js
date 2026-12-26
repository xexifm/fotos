/* Fotos - activitat.js
   Activitat: a l'esquerra totes les feines (la que corre, la cua i les anteriors),
   sempre al mateix lloc; a la dreta, en gran, la que tries. */
"use strict";

const ESTAT_TXT = { corrent: "En marxa", en_cua: "A la cua", pausada: "En pausa", fet: "Fet", error: "Error", aturada: "Aturat" };
const ESTAT_CLS = { corrent: "corre", en_cua: "avis", pausada: "pausa", fet: "ok", error: "err", aturada: "avis" };
// els botons d'una feina, segons com esta (a la fitxa de la llista i al detall)
function botonsFeina(R, gran = false) {
  const b = (acc, icona, text, titol, cls = "") => gran
    ? `<button class="btn ${cls}" data-acc="${acc}" data-id="${h(R.id)}" title="${h(titol)}">${ico(icona)}${text}</button>`
    : `<button class="ico petit" data-acc="${acc}" data-id="${h(R.id)}" title="${h(titol)}">${ico(icona)}</button>`;
  if (R.estat === "corrent") return b("pausa", "pausa", "Pausar", "Pausar: s'atura, el que ja s'ha fet es queda i el que falta queda a la cua") + b("elimina", "x", "Eliminar", "Eliminar: s'atura i no es continua", gran ? "perill" : "");
  if (R.estat === "en_cua") return b("reprendre", "play", "Passar davant", "Passar davant de tot (si no hi ha res en marxa, comença ara)") + b("pausa", "pausa", "Pausar", "Deixar-la en pausa: no començarà sola") + b("elimina", "x", "Treure", "Treure-la de la cua");
  if (R.estat === "pausada") return b("reprendre", "play", "Reprendre", "Reprendre: passa davant de tot (si no hi ha res en marxa, comença ara)", gran ? "prim" : "") + b("elimina", "x", "Eliminar", "Eliminar-la (no es continuarà)");
  return "";
}
function lligaBotonsFeina(arrel) {
  $$("[data-acc]", arrel).forEach((b) => (b.onclick = (ev) => {
    ev.stopPropagation(); ev.preventDefault();
    const R = S.feines[b.dataset.id];
    if (R) ACCIO_FEINA[b.dataset.acc](R);
  }));
}
// grups plegables (es recorda quins)
S.plegats = (() => { try { return new Set(JSON.parse(localStorage.getItem("activitat:plegats") || "[]")); } catch (e) { return new Set(); } })();
function plega(clau) {
  S.plegats.has(clau) ? S.plegats.delete(clau) : S.plegats.add(clau);
  try { localStorage.setItem("activitat:plegats", JSON.stringify([...S.plegats])); } catch (e) { /* res */ }
  pintaLlistaFeines();
}

/* ================================================================== ACTIVITAT
   Feines d'aquesta sessio (ara, a la cua, fetes) i els REPORTS de totes les
   anteriors (abans era una pantalla a part), amb un cercador per a totes dues. */
const nomReport = (r) => {
  const m = (r.nom || "").match(/^(\d{4})-(\d\d)-(\d\d)[ _](\d\d)(\d\d)\d\d[ _]-[ _](.*)$/);
  return m ? { titol: m[6].replace(/_/g, " "), quan: `${m[3]}/${m[2]}/${m[1]} ${m[4]}:${m[5]}` } : { titol: r.nom, quan: "" };
};
VISTES.activitat = async () => {
  vista().innerHTML = capEina("Activitat", "El que fa el programa ara mateix, el que espera torn i tot el que ha fet (amb el seu report).", "") +
    `<div class="act-graella"><div class="targeta act-llista"><input type="search" id="act-cerca" placeholder="Busca feines i reports..." value="${h(S.actCerca || "")}">
      <div id="act-llista"></div></div><div id="act-detall"></div></div>`;
  if (!S.actSel || (!S.feines[S.actSel] && !String(S.actSel).startsWith("r:"))) S.actSel = (S.feinaAct && S.feinaAct.id) || S.ordreFeines[0] || null;
  $("#act-cerca").oninput = (ev) => {
    S.actCerca = ev.target.value; clearTimeout(S._ac);
    S._ac = setTimeout(async () => {   // tambe dins dels reports (que no surti nomes pel nom)
      S.actTrobats = S.actCerca.trim().length >= 3 ? new Set(await api().cerca_reports(S.actCerca.trim())) : null;
      pintaLlistaFeines();
    }, 300);
  };
  pintaLlistaFeines();
  pintaDetallFeina();
  S.reports = await api().reports();
  if (S.vista !== "activitat") return;
  if (!S.actSel && S.reports.length) S.actSel = "r:" + S.reports[0].path;
  pintaLlistaFeines();
  if (String(S.actSel).startsWith("r:")) pintaDetallFeina();
};
VISTES.reports = () => mostra("activitat");     // la pantalla de Reports ara es dins d'Activitat
function pintaLlistaFeines() {
  const c = $("#act-llista");
  if (!c) return;
  const txt = (S.actCerca || "").trim().toLowerCase();
  const passa = (t) => !txt || t.toLowerCase().includes(txt);
  const tots = S.ordreFeines.map((id) => S.feines[id]).filter((R) => R && passa(R.titol));
  const ordre = S.ordreCua || [];
  const posCua = (R) => (ordre.indexOf(R.id) + 1 || 999);
  const ara = tots.filter((R) => R.estat === "corrent");
  const cua = tots.filter((R) => ["en_cua", "pausada"].includes(R.estat)).sort((a, b) => posCua(a) - posCua(b));
  const abans = tots.filter((R) => !["corrent", "en_cua", "pausada"].includes(R.estat));
  const deSessio = new Set(Object.values(S.feines).map((R) => R.e && R.e.report).filter(Boolean));
  const reps = (S.reports || []).filter((r) => !deSessio.has(r.path) && (passa(r.nom) || (S.actTrobats && S.actTrobats.has(r.path))));
  const fila = (R) => {
    const e = R.e || {};
    const pct = R.estat === "corrent" && e.total ? ` · ${Math.round((100 * e.fet) / e.total)}%` : "";
    const txt = e.pausada_com ? "En pausa (continua a la cua)" : ESTAT_TXT[R.estat] || R.estat;
    return `<a class="act-item ${S.actSel === R.id ? "on" : ""}" data-sel="${h(R.id)}"><span class="act-punt ${ESTAT_CLS[R.estat] || ""}"></span>
      <span class="act-txt"><b>${h(R.titol)}</b><small>${txt}${pct}${e.segons && !["en_cua", "pausada"].includes(R.estat) ? " · " + mmss(e.segons) : ""}</small></span>
      <span class="act-botons">${botonsFeina(R)}</span></a>`;
  };
  const filaRep = (r) => {
    const n = nomReport(r), err = /\(error\)/i.test(n.titol), at = /\(aturat\)/i.test(n.titol);
    return `<a class="act-item ${S.actSel === "r:" + r.path ? "on" : ""}" data-sel="${h("r:" + r.path)}"><span class="act-punt ${err ? "err" : at ? "avis" : "ok"} buit"></span>
      <span class="act-txt"><b>${h(n.titol)}</b><small>${h(n.quan)}</small></span></a>`;
  };
  const grup = (clau, t, n, cos, extra = "", buit = "") => {
    const plegat = S.plegats.has(clau);
    return `<div class="act-grup ${plegat ? "plegat" : ""}"><div class="fila act-cap-grup" data-plega="${clau}"><span class="act-fletxa">${plegat ? "▸" : "▾"}</span><span class="act-sep">${t}${n != null ? ` (${n})` : ""}</span><span class="espai"></span>${extra}</div>
      ${plegat ? "" : cos || `<p class="apagat petit act-buit">${buit}</p>`}</div>`;
  };
  const html = grup("ara", "Ara", null, ara.map(fila).join(""), "", "Res en marxa.") +
    grup("cua", "En cua", cua.length, cua.map(fila).join(""), cua.length > 1 ? `<button class="btn petit" data-buida>Buidar</button>` : "", "No hi ha res esperant.") +
    grup("anteriors", "Anteriors", abans.length + reps.length, abans.map(fila).join("") + reps.slice(0, 300).map(filaRep).join(""), "", txt ? "Res no coincideix amb la cerca." : "Encara no hi ha res.");
  c.innerHTML = html;
  $$("[data-plega]", c).forEach((x) => (x.onclick = (ev) => { if (ev.target.closest("button")) return; plega(x.dataset.plega); }));
  lligaBotonsFeina(c);
  $$("[data-sel]", c).forEach((a) => (a.onclick = () => { S.actSel = a.dataset.sel; pintaLlistaFeines(); pintaDetallFeina(); }));
  $$("[data-buida]", c).forEach((b) => (b.onclick = () => api().buida_cua()));
}
async function pintaReport(path) {
  const d = $("#act-detall");
  const r = (S.reports || []).find((x) => x.path === path) || { nom: path.split(/[\\/]/).pop(), path };
  const n = nomReport(r);
  d.innerHTML = `<div class="targeta"><div class="fila mb"><div><b>${h(n.titol)}</b><div class="suau petit">${h(n.quan)}</div></div><span class="espai"></span>
      <button class="btn" id="rp-obre">${ico("reports")}Obrir al Bloc de notes</button></div><div class="pre report-text" id="rp-text">Llegint...</div></div>`;
  $("#rp-obre").onclick = () => api().obre(path);
  const text = await api().llegeix_report(path);
  if (S.actSel !== "r:" + path || !$("#rp-text")) return;
  const t = (S.actCerca || "").trim();
  $("#rp-text").innerHTML = t.length >= 3 ? h(text).replace(new RegExp(t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/[&<>"']/g, (x) => h(x)), "gi"), (m) => `<mark>${m}</mark>`) : h(text);
  const primer = $("#rp-text mark");
  if (primer) primer.scrollIntoView({ block: "center" });
}
function pintaDetallFeina() {
  const d = $("#act-detall");
  if (!d) return;
  if (String(S.actSel).startsWith("r:")) return pintaReport(S.actSel.slice(2));
  const R = S.feines[S.actSel];
  if (!R) { d.innerHTML = `<div class="targeta buit-gran"><svg class="diafragma"><use href="#i-diafragma"/></svg>Ara mateix no hi ha res en marxa.</div>`; return; }
  const e = R.e || {};
  const acabada = !["corrent", "en_cua"].includes(R.estat);
  d.innerHTML = `<div class="targeta"><div class="fila mb"><svg class="diafragma petit ${R.estat === "corrent" ? "gira" : ""}"><use href="#i-diafragma"/></svg><div><b>${h(R.titol)}</b><div class="suau petit" id="a-estat">${ESTAT_TXT[R.estat] || ""}</div></div><span class="espai"></span>
      ${e.report ? `<button class="btn" data-obre-report='${q(e.report)}'>${ico("reports")}Report</button>` : ""}
      ${botonsFeina(R, true)}</div>
    ${R.estat === "en_cua" ? `<div class="info-caixa">Espera torn: començarà sola quan acabi el que hi ha en marxa (només en pot anar una que toqui fitxers alhora). Amb <b>Passar davant</b> serà la següent.</div>` : ""}
    ${R.estat === "pausada" ? `<div class="info-caixa">En pausa: no començarà sola. Amb <b>Reprendre</b> passa davant de tot (i si no hi ha res en marxa, comença ara). Només farà el que faltava.</div>` : ""}
    ${e.pausada_com ? `<div class="info-caixa mb">L'has posada en pausa: el que ja s'havia fet es queda, i el que faltava és a la cua, en pausa.</div>` : ""}
    ${R.estat === "error" ? `<div class="avis-caixa mb">${h(e.error)}</div>` : ""}
    ${!["en_cua", "pausada"].includes(R.estat) ? `<details class="desplegable" ${acabada ? "" : "open"}><summary>Registre${acabada ? " (el que ha anat passant)" : ""}</summary><div class="consola mt" id="consola"></div></details>` : ""}</div>
    <div id="a-resultat" class="mt"></div>`;
  lligaBotonsFeina(d);
  $$("[data-obre-report]", d).forEach((b) => (b.onclick = () => api().obre(JSON.parse(b.dataset.obreReport))));
  if (["en_cua", "pausada"].includes(R.estat)) return;
  pintaConsola(acabada && e.logComplet ? e.logComplet : R.log, R.e);
  if (acabada) pintaResultat({ ...e, params: R.params });
  else if (Object.keys(R.parcial).length) pintaResultat({ tipus: R.tipus, estat: "corrent", resultat: R.parcial, params: R.params });
}
function pintaConsola(log, e) {
  const c = $("#consola");
  if (!c) return;
  const avall = c.scrollHeight - c.scrollTop - c.clientHeight < 40;
  c.innerHTML = log.slice(-1500).map((l) => {
    const cls = /^\s*(OK|Fet)/.test(l) ? "ok" : /^\s*(!!|xx|\[!\])/.test(l) ? "err" : /^==/.test(l) ? "titol" : "";
    return cls ? `<span class="${cls}">${h(l)}</span>` : h(l);
  }).join("\n");
  if (avall) c.scrollTop = c.scrollHeight;
  if (e && $("#a-estat")) $("#a-estat").textContent = e.estat === "corrent" ? `${e.total ? `${num(e.fet)} de ${num(e.total)} · ` : ""}${mmss(e.segons)}` : ({ fet: "Acabat", error: "Error: " + e.error, aturada: "Aturat" }[e.estat]) + " · " + mmss(e.segons);
}
/* Una seccio del resultat: totes iguals i totes es pleguen (es recorda quines). */
function seccio(clau, titol, n, cos, { extra = "", plegada = false, gira = false } = {}) {
  const k = "sec:" + clau;
  const plegat = S.plegats.has(k) || (plegada && !S.desplegats.has(k));
  return `<div class="targeta mt seccio ${plegat ? "plegat" : ""}"><div class="fila sec-cap" data-sec="${k}" data-sec-def="${plegada ? 1 : 0}">
      <span class="act-fletxa">${plegat ? "▸" : "▾"}</span>${gira ? `<svg class="diafragma petit gira"><use href="#i-diafragma"/></svg>` : ""}<h2>${titol}${n != null ? ` <span class="sec-n">${num(n)}</span>` : ""}</h2><span class="espai"></span>${extra}</div>
    ${plegat ? "" : `<div class="sec-cos">${cos}</div>`}</div>`;
}
S.desplegats = new Set();
function lligaSeccions(arrel) {
  $$("[data-sec]", arrel).forEach((x) => (x.onclick = (ev) => {
    if (ev.target.closest("button")) return;
    const k = x.dataset.sec;
    if (x.dataset.secDef === "1") { S.desplegats.has(k) ? S.desplegats.delete(k) : S.desplegats.add(k); }
    else plega(k);
    pintaDetallFeina();
  }));
}
function pintaResultat(e) {
  const r = e.resultat, d = $("#a-resultat");
  if (!r || !d) return;
  const enMarxa = e.estat === "corrent";
  if (e.tipus === "importa" || e.tipus === "estructura") {
    const fetes = r.fetes || [];
    const fila = (x) => e.tipus === "importa"
      ? `<div class="fet-carpeta">${x.mini ? `<img src="${h(x.mini)}" alt="">` : `<span class="buida"></span>`}
          <div><b>${h(x.nom)}</b><div class="suau petit">${num(x.copiats)} copiades${x.ja_hi_eren ? ` · ${num(x.ja_hi_eren)} ja hi eren` : ""}${x.logo ? ` · ${num(x.logo)} amb logo` : ""}${(x.renomenats || []).length ? ` · ${x.renomenats.length} amb un altre nom` : ""}</div>
          ${(x.errors || []).length ? `<div class="petit" style="color:var(--err)">${x.errors.map((y) => h(y.join(": "))).join("<br>")}</div>` : ""}</div>
          <div class="fila">${x.path ? `<button class="btn petit" data-carpeta='${q(x.path)}'>${ico("carpeta")}Obrir</button>` : ""}${x.accio !== "sense_classificar" ? `<button class="btn petit prim" data-ves='${q(["carpeta", x.nom])}'>${ico("albums")}Fer la tria</button>` : ""}</div></div>`
      : `<div class="fet-carpeta"><span class="buida"></span><div><b>${h(x.nom)}</b><div class="suau petit">${num(x.pujades)} pujades · ${num(x.a_totes)} a TOTES · ${num(x.duplicats)} repetides fora · ${num(x.logo)} logos nous</div>
          ${(x.errors || []).length ? `<div class="petit" style="color:var(--err)">${x.errors.map((y) => h(y.join(": "))).join("<br>")}</div>` : ""}</div>
          <div class="fila"><button class="btn petit" data-ves='${q(["carpeta", x.nom])}'>${ico("albums")}Veure-la</button></div></div>`;
    d.innerHTML = seccio("fetes", enMarxa ? "Fetes fins ara" : "Carpetes", fetes.length,
      fetes.length ? fetes.map(fila).join("") : `<p class="suau">${enMarxa ? "Encara cap: surten a mesura que s'acaben." : "Cap."}</p>`, { gira: enMarxa });
    lligaSeccions(d);
  } else if (e.tipus === "tria") {
    const p = (r.posades || []).length, t = (r.tretes || []).length;
    d.innerHTML = `<div class="targeta"><h2>${plural(p, "foto")} a la carpeta amb el logo${t ? ` · ${plural(t, "foto")} fora` : ""}</h2>
      ${(r.errors || []).length ? `<p class="petit" style="color:var(--err)">${r.errors.map((y) => h(y.join(": "))).join("<br>")}</p>` : ""}
      ${t && r.on === "per_esborrar" ? `<p class="suau">Les tretes són a <span class="mono">${h(r.per_esborrar)}</span> (aquest disc no té paperera). <button class="btn petit" data-carpeta='${q(r.per_esborrar)}'>${ico("carpeta")}Obrir</button></p>` : t ? `<p class="suau">Les tretes són a la paperera de Windows; l'original es queda a TOTES.</p>` : ""}
      ${e.params && e.params.nom ? `<button class="btn prim" data-ves='${q(["carpeta", e.params.nom])}'>${ico("albums")}Tornar a la carpeta</button>` : ""}</div>`;
  } else if (e.tipus === "mou_fotos" || e.tipus === "ajunta") {
    const errs = r.errors || [], torna = r.es_desfa && (r.mogudes || []).length && !enMarxa;
    d.innerHTML = `<div class="targeta"><h2>${plural(r.fotos || 0, "foto")} a ${h(r.desti)}</h2>
      <p class="suau">${plural(r.fitxers || 0, "fitxer")} de «${h(r.nom)}»${r.buida ? ", que ha quedat buida i ja no hi és" : ""}${r.repetides ? ` · ${plural(r.repetides, "repetit")} a la paperera` : ""}.</p>
      ${(r.renomenades || []).length ? `<p class="petit suau">Amb un altre nom (n'hi havia una altra que es deia igual): ${r.renomenades.slice(0, 20).map(([a, b]) => `${h(a)} → ${h(b)}`).join(", ")}${r.renomenades.length > 20 ? "…" : ""}</p>` : ""}
      ${errs.length ? `<p class="petit" style="color:var(--err)">${errs.map((y) => h(y.join(": "))).join("<br>")}</p>` : ""}
      <div class="fila"><button class="btn prim" data-ves='${q(["carpeta", r.desti])}'>${ico("albums")}Veure la carpeta</button>${torna ? `<button class="btn" id="a-torna">${ico("refresca")}Desfer: tornar-les a «${h(r.nom)}»</button>` : ""}</div></div>`;
    if (torna) $("#a-torna").onclick = async (ev) => {
      ev.currentTarget.disabled = true;
      const f = await feina("mou_fotos", { nom: r.desti, paths: r.mogudes, desti: r.nom, nova: true, _titol: `Tornant ${plural(r.mogudes.length, "foto")} a «${r.nom}»` }, { silenci: true });
      avisaOrganitza(f, `Tornades a ${h(r.nom)}`, r.nom);
    };
  } else if (e.tipus === "reanomena") {
    d.innerHTML = `<div class="targeta">${(r.fetes || []).map(([a, b]) => `<div>${h(a)} → <b>${h(b)}</b></div>`).join("") || "<p class=\"suau\">Cap carpeta.</p>"}
      ${(r.errors || []).length ? `<p class="petit" style="color:var(--err)">${r.errors.map((y) => h(y.join(": "))).join("<br>")}</p>` : ""}</div>`;
  } else if (e.tipus === "exporta") {
    d.innerHTML = `<div class="targeta"><h2>${plural(r.n || 0, "foto")} per compartir</h2><p class="suau">${h(r.zip || r.desti)} · ${mida(r.mida || 0)}</p>
      ${(r.errors || []).length ? `<p class="petit" style="color:var(--err)">${r.errors.map((y) => h(y.join(": "))).join("<br>")}</p>` : ""}
      <button class="btn" data-carpeta='${q(r.desti)}'>${ico("carpeta")}Obrir</button></div>`;
  } else if (e.tipus === "copia") {
    d.innerHTML = `<div class="targeta"><h2>Còpia de seguretat${enMarxa ? "" : r.errors && r.errors.length ? " amb errors" : " feta"}</h2>
      <p class="suau">${h(r.desti)} · ${num(r.copiats || 0)} copiats ara · ${num(r.ja_hi_eren || 0)} ja hi eren${r.versions ? ` · ${num(r.versions)} versions anteriors guardades` : ""}${r.nomes_copia ? ` · ${num(r.nomes_copia)} només a la còpia` : ""}</p>
      ${(r.errors || []).length ? `<p class="petit" style="color:var(--err)">${r.errors.slice(0, 20).map((y) => h(y.join(": "))).join("<br>")}</p>` : ""}
      <button class="btn" data-carpeta='${q(r.desti)}'>${ico("carpeta")}Obrir la còpia</button></div>`;
  } else if (e.tipus === "logo_solta") {
    d.innerHTML = `<div class="targeta"><h2>${plural(r.fetes || 0, "foto")} amb el logo</h2><p class="suau">${h(r.desti)}${r.ja ? ` · ${num(r.ja)} ja hi eren` : ""}</p>
      <button class="btn" data-carpeta='${q(r.desti)}'>${ico("carpeta")}Obrir</button></div>`;
  }
}
