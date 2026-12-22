/* Fotos - marca.js
   MARCA D'AIGUA: com queda el logo (en una foto de debo), els valors, i posar el
   logo a una carpeta qualsevol (el que feia arrossegar-la damunt del Marca aigua.bat). */
"use strict";

S.mrc = { mostres: null, sel: null };

VISTES.marca = async () => {
  const c = S.ini.config, m = c.marca, e = c.estructura;
  vista().innerHTML = capEina("Marca d'aigua", "El logo XEXI FM que es posa a les fotos. Els canvis es desen sols i valen per a tot el que facis a partir d'ara.", "",
    `<button class="btn" id="m-solta">${ico("carpeta")}Posar el logo a una carpeta…</button>`) +
    `<div class="marca-graella">
      <div><div class="previ" id="m-previ"><div class="buit-gran"><svg class="diafragma gira"><use href="#i-diafragma"/></svg>Preparant una foto…</div></div>
        <div class="mostres" id="m-mostres"></div></div>
      <div class="targeta">
        <div class="ctl"><label>Logo (PNG amb transparència)</label>
          <div class="logo-png" id="m-logo"></div>
          <div class="ruta"><input type="text" id="m-fitxer" value="${h(m.fitxer || S.ini.marca || "")}" placeholder="XEXI-FM-watermark-universal.png"><button class="btn" id="m-tria">Tria…</button></div></div>
        <div class="ctl"><div class="fila"><label for="m-mida">Mida</label><output id="o-mida">${m.mida} %</output></div>
          <input type="range" id="m-mida" min="3" max="30" step="0.5" value="${m.mida}"><small class="apagat">del costat llarg de la foto</small></div>
        <div class="ctl"><div class="fila"><label>Cantonada</label>
          <div class="cantonades">${["dalt_esquerra", "dalt_dreta", "baix_esquerra", "baix_dreta"].map((x) => `<button data-c="${x}" class="${m.cantonada === x ? "on" : ""}" title="${x.replace("_", " ")}"><i></i></button>`).join("")}</div></div></div>
        <div class="ctl"><div class="fila"><label for="m-marge">Marge</label><output id="o-marge">${m.marge} %</output></div><input type="range" id="m-marge" min="0" max="6" step="0.25" value="${m.marge}"></div>
        <div class="ctl"><div class="fila"><label for="m-opac">Opacitat</label><output id="o-opac">${m.opacitat} %</output></div><input type="range" id="m-opac" min="15" max="100" step="5" value="${m.opacitat}"></div>
        <div class="ctl"><div class="fila"><label for="m-cont">Que no es perdi</label><output id="o-cont">${textContrast(m.contrast ?? 25)}</output></div><input type="range" id="m-cont" min="0" max="50" step="5" value="${m.contrast ?? 25}">
          <small class="apagat">Si el gris del logo s'assembla massa al de la foto en aquell racó, el fa una mica més fosc o més clar, només el que cal. A les altres fotos queda igual.</small></div>
        <div class="ctl"><div class="fila"><label for="m-q">Qualitat JPEG</label><output id="o-q">${m.qualitat}</output></div><input type="range" id="m-q" min="80" max="100" step="1" value="${m.qualitat}">
          <small class="apagat">95 és el que feies servir amb el XnView: no es nota i ocupa menys de la meitat que l'original.</small></div>
        <div class="ctl"><div class="fila"><label for="m-sufix">Nom de les fotos amb logo</label><span class="mono suau">DSC_0001<b id="o-sufix" style="color:var(--text)">${h(e.sufix)}</b>.jpg</span></div>
          <input type="text" id="m-sufix" value="${h(e.sufix)}"></div>
        <div class="fila mt"><span class="desat" id="m-desat">${ico("check")}Es desa sol</span><span class="espai"></span><button class="btn petit fantasma" id="m-defecte">Valors de sempre</button></div>
      </div></div>`;
  const C = { ...m };
  let temps = null;
  const desa = (canvis, estructura = null) => {
    Object.assign(C, canvis);
    clearTimeout(temps);
    $("#m-desat").classList.remove("fet");
    temps = setTimeout(async () => {
      const r = await api().desa_config(estructura ? { estructura, marca: C } : { marca: C });
      S.ini.config = r.config; S.ini.marca = r.marca; S.ini.falta = r.falta;
      $("#m-desat") && $("#m-desat").classList.add("fet");
      actualitzaXips();
      previ();
    }, 250);
  };
  const rang = (id, clau, fmt) => {
    const el = $(id); pintaRang(el);
    el.oninput = () => { pintaRang(el); $(id.replace("m-", "o-")).textContent = fmt(el.value); desa({ [clau]: +el.value }); };
  };
  rang("#m-mida", "mida", (v) => `${v} %`);
  rang("#m-marge", "marge", (v) => `${v} %`);
  $("#m-opac").id = "m-opac"; rang("#m-opac", "opacitat", (v) => `${v} %`);
  rang("#m-q", "qualitat", (v) => v);
  rang("#m-cont", "contrast", textContrast);
  $$(".cantonades button").forEach((b) => (b.onclick = () => { $$(".cantonades button").forEach((x) => x.classList.toggle("on", x === b)); desa({ cantonada: b.dataset.c }); }));
  $("#m-sufix").oninput = (ev) => { $("#o-sufix").textContent = ev.target.value; desa({}, { sufix: ev.target.value }); };
  $("#m-fitxer").onchange = (ev) => { desa({ fitxer: ev.target.value.trim() }); pintaLogo(ev.target.value.trim()); };
  $("#m-tria").onclick = async () => { const p = await api().tria_fitxer($("#m-fitxer").value); if (p) { $("#m-fitxer").value = p; desa({ fitxer: p }); pintaLogo(p); } };
  $("#m-defecte").onclick = () => {
    const d = { mida: 10, cantonada: "baix_dreta", marge: 0, opacitat: 100, qualitat: 95, contrast: 25 };
    desa(d);
    setTimeout(() => VISTES.marca(), 400);
  };
  $("#m-solta").onclick = logoACarpeta;
  pintaLogo(m.fitxer || S.ini.marca);
  if (!S.mrc.mostres) S.mrc.mostres = await api().mostres_marca();
  if (S.vista !== "marca") return;
  const M = S.mrc.mostres || [];
  if (!S.mrc.sel && M.length) S.mrc.sel = M[0].path;
  $("#m-mostres").innerHTML = M.map((x) => `<img src="${h(x.mini)}" title="${h(x.nom)}" data-p='${q(x.path)}' class="${x.path === S.mrc.sel ? "on" : ""}" alt="">`).join("");
  $$("#m-mostres img").forEach((im) => (im.onclick = () => { S.mrc.sel = JSON.parse(im.dataset.p); $$("#m-mostres img").forEach((x) => x.classList.toggle("on", x === im)); previ(); }));
  previ();

  async function previ() {
    const p = $("#m-previ");
    if (!p) return;
    if (!S.mrc.sel) { p.innerHTML = `<div class="buit-gran">No trobo cap foto per fer la prova.<br><span class="apagat petit">Posa la targeta o tria la carpeta de fotos a Configuració.</span></div>`; return; }
    if (!$("#m-previ img")) p.innerHTML = `<img alt=""><svg class="diafragma petit gira carrega"><use href="#i-diafragma"/></svg>`;
    const car = $(".carrega", p); if (car) car.style.display = "";
    const r = await api().previsualitza_marca(S.mrc.sel, C);
    if (!$("#m-previ")) return;
    if (r.error) { p.innerHTML = `<div class="avis-caixa" style="margin:20px">${h(r.error)}</div>`; return; }
    $("#m-previ img").src = r.src;
    if ($(".carrega", p)) $(".carrega", p).style.display = "none";
  }
};
function textContrast(v) { v = +v; return !v ? "no: sempre igual" : v <= 15 ? `poc (${v} %)` : v <= 30 ? `normal (${v} %)` : `molt (${v} %)`; }
async function pintaLogo(path) {
  const el = $("#m-logo");
  if (!el) return;
  const src = await api().logo_marca(path || "");
  el.innerHTML = src ? `<img src="${src}" alt="logo">` : `<span class="suau petit">No trobo el PNG del logo.</span>`;
}
async function logoACarpeta() {
  const p = await api().tria_carpeta("");
  if (!p) return;
  const nomSub = S.ini.config.marca.solta || "+ XEXIFM";
  if (!(await confirma("Posar el logo a una carpeta", `Posaré el logo a les fotos de <b>${h(p)}</b> (no a les de les subcarpetes) i les deixaré a <b>${h(nomSub)}</b>, a dins. Els originals no es toquen.`, "Endavant"))) return;
  const e = await feina("logo_solta", { carpeta: p, _titol: `Logo a ${nomDe(p)}` }, { silenci: true });
  if (e && e.estat === "fet") toast(`${plural(e.resultat.fetes, "foto")} amb el logo a «${h(nomSub)}».`, "ok", () => api().obre_carpeta(e.resultat.desti));
  else if (e && e.estat === "error") toast("<b>Error</b><br>" + h(e.error), "err");
}
