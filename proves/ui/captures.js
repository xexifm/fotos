// Captures de la finestra amb una API simulada (sense Python ni Windows).
//     NODE_PATH=$(npm root -g) node proves/ui/captures.js [carpeta_sortida]
// Serveix app/web, hi injecta mock_api.js i fa una captura de cada pantalla.
// Si hi ha errors de JavaScript, els escriu i acaba amb codi 1.
const { chromium } = require("playwright");
const http = require("http");
const fs = require("fs");
const path = require("path");

const WEB = path.join(__dirname, "..", "..", "app", "web");
const SORTIDA = process.argv[2] || path.join(__dirname, "captures");
const TIPUS = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml" };

(async () => {
  fs.mkdirSync(SORTIDA, { recursive: true });
  const srv = http.createServer((req, res) => {
    const f = path.join(WEB, decodeURIComponent(req.url.split("?")[0]));
    if (!f.startsWith(WEB) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { "Content-Type": TIPUS[path.extname(f)] || "application/octet-stream" });
    res.end(fs.readFileSync(f));
  }).listen(0);
  const url = `http://127.0.0.1:${srv.address().port}/index.html`;
  const mock = fs.readFileSync(path.join(__dirname, "mock_api.js"), "utf8");
  const errors = [];
  const b = await chromium.launch();
  // quatre blocs alhora, cadascun al seu navegador net
  const bloc = async (fn) => {
    const pg = await (await b.newContext({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: 1 })).newPage();
    pg.on("pageerror", (e) => errors.push(String(e)));
    pg.on("console", (m) => { if (m.type() === "error" && !/net::ERR_/.test(m.text())) errors.push(m.text()); });
    if (process.env.PREVI_JPG) await pg.addInitScript(`window.__PREVI = "data:image/jpeg;base64,${fs.readFileSync(process.env.PREVI_JPG).toString("base64")}";`);
    if (process.env.LOGO_PNG) await pg.addInitScript(`window.__LOGO = "data:image/png;base64,${fs.readFileSync(process.env.LOGO_PNG).toString("base64")}";`);
    await pg.addInitScript(mock);
    await pg.goto(url);
    await pg.waitForTimeout(1500);
    const espera = (ms) => pg.waitForTimeout(ms);
    const foto = async (nom) => { await pg.screenshot({ path: path.join(SORTIDA, nom + ".png") }); };
    await fn(pg, espera, foto);
  };
  await Promise.all([
    bloc(async (pg, espera, foto) => {
      await foto("inici");
      await pg.evaluate(() => mostra("importar"));
      await espera(2200);
      await foto("importar");
      await pg.fill('[data-nom="g0"]', "2026-12-05 Andorra");
      await espera(200);
      await pg.evaluate(() => { vista().scrollTop = 420; });
      await espera(300);
      await foto("importar-nom");
      await pg.click(".tall.sessio button");          // dues sessions el 5/12
      await pg.click('[data-talla="82"]');            // i el 6/12 a part
      await espera(300);
      await pg.evaluate(() => { vista().scrollTop = 300; });
      await foto("importar-partit");
      await pg.click('[data-galeria="g0"] >> nth=0');
      await espera(500);
      await pg.click(".foto .marc >> nth=2");
      await espera(200);
      await foto("importar-galeria");
      await pg.click(".foto >> nth=0");
      await espera(400);
      await foto("visor");
      await pg.keyboard.press("Escape");
      await pg.click("#gg-ok");
      await espera(200);
      await pg.evaluate(() => { vista().scrollTop = 0; });
      await pg.fill('[data-nom="g48"]', "2026-12-05 Sopar");
      await pg.fill('[data-nom="g82"]', "2026-12-06 Andorra 2");
      await pg.click('[data-accio="g264:sense_classificar"]');
      await espera(200);
      await pg.click("#i-totes");
      await espera(400);
      await foto("importar-confirma");
      await pg.click("button.prim >> text=Endavant");
      await espera(1800);
      await pg.evaluate(() => { vista().scrollTop = 0; });
      await foto("importar-fet");
    }),
    bloc(async (pg, espera, foto) => {
      await pg.evaluate(() => mostra("carpetes"));
      await espera(1700);
      await foto("carpetes");
      await pg.click("#c-estructura");
      await espera(1600);
      await foto("estructura");
      await pg.evaluate(() => tancaModal());
      await pg.click("#c-noms");
      await espera(2500);
      await foto("noms");
      await pg.evaluate(() => tancaModal());
      // organitzar una carpeta ja importada
      await pg.evaluate(() => mostra("carpeta", "2026-09 Franki 34"));
      await espera(600);
      await pg.click("#d-organitza");
      await espera(200);
      await foto("organitzar");
      await pg.click("#o-ajunta");
      await pg.selectOption("#aj-amb", "2026-12 Andorra");
      await espera(200);
      await foto("organitzar-ajuntar");
      await pg.evaluate(() => { tancaModal(); obreCanviaNom(); });
      await espera(200);
      await foto("organitzar-nom");
      await pg.evaluate(() => { tancaModal(); mostra("carpeta", "Sense classificar"); });
      await espera(600);
      await foto("sense-classificar");
      await pg.click("#d-mou");
      await pg.click('[data-ses="0"]');
      await espera(300);
      await foto("moure");
      await pg.click("#m-fes");
      await espera(200);
      await foto("moure-desti");
      await pg.fill("#ds-nom", "2025-09-04 Sopar");
      await pg.click("#ds-fes");
      await espera(1900);
      await foto("moure-fet");
      await pg.evaluate(() => mostra("activitat"));
      await espera(500);
      await foto("moure-activitat");
    }),
    bloc(async (pg, espera, foto) => {
      await pg.evaluate(() => mostra("carpeta", "2026-09 Franki 34"));
      await espera(800);
      await pg.evaluate(() => { localStorage.clear(); S.tries = {}; });
      await pg.click("#d-fotos .foto .marc >> nth=1");
      await pg.click("#d-fotos .foto .marc >> nth=4");
      await espera(300);
      await foto("tria");
      await pg.click("#d-fotos .foto >> nth=3");     // una de vertical al visor
      await espera(500);
      await foto("tria-visor-vertical");
      await pg.keyboard.press("x");
      await espera(200);
      await foto("tria-visor-marcada");
      await pg.keyboard.press("Control+z");
      await pg.keyboard.press("ArrowRight");
      await pg.keyboard.press("ArrowRight");
      await espera(300);
      await pg.mouse.click(700, 300);                 // zoom on es clica
      await espera(500);
      await foto("tria-zoom");
      await pg.mouse.move(500, 400);
      for (let i = 0; i < 4; i++) { await pg.mouse.wheel(0, 200); await espera(60); }    // roda enrere: menys zoom
      await espera(300);
      await foto("tria-zoom-roda");
      await pg.keyboard.press("z");
      await pg.keyboard.press("c");                   // comparar la rafega
      await espera(500);
      await foto("tria-rafega");
      await pg.keyboard.press("2");
      await espera(200);
      await foto("tria-rafega-marcada");
      await pg.keyboard.press("Control+z");
      await pg.keyboard.press("Escape");
      await pg.keyboard.press("Escape");
      await espera(300);
      await foto("tria-tornada");
      await pg.click('[data-ft="sense_mirar"]');
      await espera(300);
      await foto("tria-filtre");
      await pg.click('[data-ft="totes"]');
      await pg.click("#d-comparteix");
      await espera(300);
      await foto("compartir");
      await pg.evaluate(() => tancaModal());
      await pg.click('[data-p="dalt"]');
      await espera(400);
      await foto("tria-dalt");
      await pg.click('[data-p="totes"]');
      await pg.click("#d-fes");
      await espera(300);
      await foto("tria-acceptar");
      await pg.click("#modal button.prim");
      await espera(1800);
      await foto("tria-feta");
      await pg.evaluate(() => mostra("activitat"));
      await espera(800);
      await foto("activitat");
    }),
    bloc(async (pg, espera, foto) => {
      await pg.evaluate(() => mostra("marca"));
      await espera(1200);
      await foto("marca");
      for (const s of ["carpetes", "importar", "estructura", "copia", "programa"]) {
        await pg.evaluate((s) => mostra("config", s), s);
        await espera(500);
        await foto("config-" + s);
      }
      await pg.evaluate(() => { S.ini.falta = ["biblioteca", "marca"]; mostra("inici"); });
      await espera(800);
      await foto("inici-posada");
    }),
  ]);
  await b.close();
  srv.close();
  if (errors.length) { console.error("ERRORS DE JS:\n" + errors.join("\n")); process.exit(1); }
  console.log("Captures a " + SORTIDA);
})();
