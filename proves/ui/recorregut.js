// El cami sencer amb la finestra i el Python de debo: targeta -> dues sessions el mateix dia -> tria ->
// acceptar -> compartir -> copia de seguretat, i mira que ha quedat al disc.
//     NODE_PATH=$(npm root -g) node proves/ui/recorregut.js [carpeta de captures]
const { chromium } = require("playwright");
const { spawn } = require("child_process");
const fs = require("fs"), os = require("os"), path = require("path");
const T = fs.mkdtempSync(path.join(os.tmpdir(), "fotos-recorregut-")), CAP = process.argv[2];

(async () => {
  const py = spawn("python3", [path.join(__dirname, "servidor.py"), T], { stdio: ["ignore", "pipe", "inherit"] });
  const port = await new Promise((si) => py.stdout.once("data", (d) => si(+d)));
  const b = await chromium.launch();
  const pg = await (await b.newContext({ viewport: { width: 1400, height: 900 } })).newPage();
  pg.setDefaultTimeout(6000);
  const errs = [];
  let codi = 0;
  pg.on("pageerror", (e) => errs.push(String(e)));
  await pg.addInitScript(() => {
    window.pywebview = { api: new Proxy({}, { get: (_t, nom) => async (...a) => {
      const x = await (await fetch("/api/" + String(nom), { method: "POST", body: JSON.stringify(a) })).json();
      if (x.e) throw new Error(String(nom) + ": " + x.e);
      return x.r;
    } }) };
  });
  const cal = (c, t) => { if (!c) throw new Error(t); console.log("ok   ", t); };
  const ls = (...p) => { const d = path.join(T, ...p); return fs.existsSync(d) ? fs.readdirSync(d).sort() : []; };
  const espera = async (f, t) => { for (let i = 0; i < 80; i++) { if (await f()) return; await pg.waitForTimeout(100); } throw new Error("no arriba: " + t); };
  const foto = async (n) => { if (CAP) { fs.mkdirSync(CAP, { recursive: true }); await pg.screenshot({ path: path.join(CAP, n + ".png") }); } };
  try {
    await pg.goto(`http://127.0.0.1:${port}/index.html`);
    await pg.waitForFunction(() => typeof S !== "undefined" && S.ini);
    // --- importar: el 5 partit en dues sessions; el 6 amb la tarda del 5
    await pg.evaluate(() => mostra("importar"));
    await pg.waitForSelector("#i-grups .grup-foto");
    cal((await pg.evaluate(() => grupsImp().length)) === 1, "proposa una sola carpeta per als dos dies seguits");
    await pg.click('[data-agrupa="sessio"]');
    cal((await pg.evaluate(() => grupsImp().map((g) => g.fotos.length).join())) === "6,4,3", "per sessio: 6, 4 i 3 fotos");
    await pg.click('[data-agrupa="viatge"]');
    await pg.click(".tall.sessio button");
    cal((await pg.evaluate(() => grupsImp().map((g) => g.fotos.length).join())) === "6,7", "partida per la pausa: 6 i 7 fotos");
    const ks = await pg.evaluate(() => grupsImp().map((g) => g.k));
    await pg.fill(`[data-nom="${ks[0]}"]`, "2026-12-05 Mati");
    await pg.fill(`[data-nom="${ks[1]}"]`, "2026-12-05 Tarda");
    await pg.click("#i-totes");
    await pg.click("#modal button.prim");
    await espera(() => pg.evaluate(() => Object.keys(S.imp.fets).length === 2), "els dos grups fets");
    await foto("1-importat");
    cal(ls("FOTOS", "2026-12-05 Mati", "TOTES").length === 12 && ls("FOTOS", "2026-12-05 Tarda", "TOTES").length === 14, "JPG i RAW a TOTES de cada sessio");
    cal((await pg.evaluate(() => S.imp.r.n_sense)) === 0, "a la targeta no queda res sense copia");
    // --- inici: el que queda per fer
    await pg.evaluate(() => mostra("inici"));
    await pg.waitForSelector("#h-perfer");
    cal((await pg.$$("#h-perfer .perfer-fila")).length === 2, "a Inici, dues carpetes per triar");
    await foto("2-inici");
    // --- la tria: 3 fotes marcades (una de vertical), una desfeta; es tanca i es torna a obrir sense acceptar
    await pg.click('#h-perfer [data-obre-c*="Tarda"]');
    await pg.waitForSelector("#d-fotos .foto");
    for (const i of [0, 2, 3]) await pg.click(`#d-fotos .foto >> nth=${i} >> .marc`);
    await pg.keyboard.press("Control+z");
    await espera(async () => /Tarda/.test(fs.existsSync(path.join(T, "dades", "tries.json")) ? fs.readFileSync(path.join(T, "dades", "tries.json"), "utf8") : ""), "les marques desades");
    await pg.waitForTimeout(300);
    await pg.reload();
    await pg.waitForFunction(() => typeof S !== "undefined" && S.ini);
    await pg.waitForSelector("#h-perfer");
    cal(/2\s*canvis marcats/.test(await pg.textContent("#h-perfer")), "en tornar a obrir, la tria a mitges hi es (2 canvis)");
    await pg.evaluate(() => mostra("carpeta", "2026-12-05 Tarda"));
    await pg.waitForSelector("#d-fes");
    cal(ls("FOTOS", "2026-12-05 Tarda").join() === "TOTES", "sense acceptar, al disc no hi ha res mes");
    await pg.click("#d-fes");
    await pg.click("#modal button.prim");
    await espera(() => ls("FOTOS", "2026-12-05 Tarda").length === 3, "les dues amb logo");
    cal(ls("FOTOS", "2026-12-05 Tarda").join() === "DSC_0007_xexifm.jpg,DSC_0009_xexifm.jpg,TOTES", "acceptada: les dues triades, amb logo, a la carpeta");
    await espera(() => pg.evaluate(() => S.dins && S.dins.dalt.length === 2 && !triaDe(S.dins.nom).canvis.size), "la pantalla al dia");
    cal(true, "la pantalla al dia i cap canvi pendent");
    await foto("3-tria");
    // --- compartir i copia de seguretat
    await pg.click("#d-comparteix"); await pg.click("#x-fes");
    await espera(() => ls("compartir", "2026-12-05 Tarda").length === 2, "les copies per compartir");
    cal(true, "compartir: dues copies");
    await pg.evaluate(() => { ferCopia(); });
    await espera(() => /"ultima": "2/.test(fs.readFileSync(path.join(T, "dades", "config.json"), "utf8")), "la copia acabada");
    cal(ls("G", "copia", "2026-12-05 Tarda", "TOTES").length === 14 && ls("G", "copia", "2026-12-05 Tarda").length === 3, "la copia de seguretat ho te tot");
    // --- treure'n una: a la paperera, i l'original es queda
    await pg.evaluate(() => mostra("carpeta", "2026-12-05 Tarda"));
    await pg.waitForSelector("#d-fotos .foto.dins");
    await pg.click("#d-fotos .foto.dins .marc"); await pg.click("#d-fes"); await pg.click("#modal button.prim");
    await espera(() => ls("FOTOS", "2026-12-05 Tarda").length === 2, "una de treta");
    cal(ls("FOTOS", "2026-12-05 Tarda", "TOTES").length === 14 && ls("FOTOS", "_per_esborrar", "2026-12-05 Tarda").length === 1, "treta: es pot recuperar i l'original es a TOTES");
    // --- organitzar: l'endema (3 fotos de la Tarda) a una carpeta nova, ajuntar-la amb la del Mati i canviar-li el nom
    await pg.click("#d-organitza"); await pg.click("#o-mou");
    await pg.waitForSelector("[data-ses]");
    cal((await pg.$$("[data-ses]")).length === 2, "moure fotos: hi veu les dues sessions");
    await foto("4-moure");
    await pg.click('[data-ses="1"]'); await pg.click("#m-fes");
    await pg.fill("#ds-nom", "2026-12-06 Endema"); await foto("5-desti"); await pg.click("#ds-fes");
    await espera(() => ls("FOTOS", "2026-12-06 Endema", "TOTES").length === 6, "les tres (amb RAW) a la carpeta nova");
    cal(ls("FOTOS", "2026-12-05 Tarda", "TOTES").length === 8, "partida: 3 fotos amb el seu RAW a la carpeta nova, i 4 es queden");
    await espera(() => pg.evaluate(() => S.dins && S.dins.nom === "2026-12-05 Tarda" && S.dins.totes.length === 4), "la carpeta al dia");
    await pg.evaluate(() => mostra("carpeta", "2026-12-06 Endema"));
    await pg.waitForFunction(() => S.dins && S.dins.nom === "2026-12-06 Endema" && document.querySelector("#d-organitza"));
    await pg.click("#d-organitza"); await pg.click("#o-ajunta");
    await pg.selectOption("#aj-amb", "2026-12-05 Mati"); await foto("6-ajuntar"); await pg.click("#aj-fes");
    await espera(() => !fs.existsSync(path.join(T, "FOTOS", "2026-12-06 Endema")), "l'altra desapareix");
    cal(ls("FOTOS", "2026-12-05 Mati", "TOTES").length === 18, "ajuntades: 6 + 3 fotos amb el seu RAW");
    await espera(() => pg.evaluate(() => S.dins && S.dins.nom === "2026-12-05 Mati" && S.dins.totes.length === 9), "et porta a la que queda");
    await pg.click("#d-organitza"); await pg.click("#o-nom");
    await pg.fill("#cn-nom", "2026-12-05 Casament"); await pg.click("#cn-fes");
    await espera(() => pg.evaluate(() => S.dins && S.dins.nom === "2026-12-05 Casament"), "el nom nou");
    cal(ls("FOTOS").join() === "2026-12-05 Casament,2026-12-05 Tarda,_per_esborrar,logo.png", "a la biblioteca, les dues carpetes que toca");
    cal(ls("G", "copia", "2026-12-05 Casament", "TOTES").length === 18 && !ls("G", "copia").some((x) => /Mati|Endema/.test(x)), "i a la copia de seguretat, igual");
    await pg.evaluate(() => { window.__c = null; feina("copia", {}, { silenci: true }).then((e) => { window.__c = e.resultat; }); });
    await espera(() => pg.evaluate(() => !!window.__c), "la segona copia");
    cal((await pg.evaluate(() => window.__c.copiats)) === 0, "la segona copia no torna a copiar res");
    // --- la mateixa targeta un altre cop: res de nou, i la targeta intacta
    await pg.evaluate(() => { mostra("importar"); analitzaTargeta(); });
    await espera(() => pg.evaluate(() => S.imp && !S.impEnMarxa && S.imp.r.n_sense === 0), "tornar a mirar la targeta");
    cal(ls("E", "DCIM", "100D3300").length === 26, "tornar a mirar la targeta: tot te copia, i a la targeta no s'ha tocat res");
    const part = fs.readdirSync(T, { recursive: true }).filter((x) => /\.part$/.test(String(x)));
    cal(!part.length, "cap fitxer a mitges");
    cal(!errs.length, "cap error de JavaScript " + errs.join(" "));
  } catch (e) { codi = 1; console.log("MALAMENT", String(e.message || e).split("\n").slice(0, 4).join("\n     "), errs.join("\n")); await foto("error"); }
  await b.close();
  py.kill();
  fs.rmSync(T, { recursive: true, force: true });
  process.exit(codi);
})();
