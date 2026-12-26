// Comprova a la finestra (amb l'API simulada) els errors trobats a l'auditoria del 26/12/2026.
//     NODE_PATH=$(npm root -g) node proves/ui/errors.js
const { chromium } = require("playwright");
const http = require("http"), fs = require("fs"), path = require("path");
const WEB = path.join(__dirname, "..", "..", "app", "web");
const TIPUS = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml" };

(async () => {
  const srv = http.createServer((req, res) => {
    const f = path.join(WEB, decodeURIComponent(req.url.split("?")[0]));
    if (!f.startsWith(WEB) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { "Content-Type": TIPUS[path.extname(f)] || "application/octet-stream" });
    res.end(fs.readFileSync(f));
  }).listen(0);
  const b = await chromium.launch();
  let mal = 0;
  const totes = [];
  // totes alhora (cada una al seu navegador net) i amb un limit: si una s'encalla, no atura les altres
  const prova = (nom, fn) => totes.push(corre(nom, fn));
  const corre = async (nom, fn) => {
    const ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), pg = await ctx.newPage();
    pg.setDefaultTimeout(4000);
    const errs = [];
    pg.on("pageerror", (e) => errs.push(String(e)));
    await pg.addInitScript(fs.readFileSync(path.join(__dirname, "mock_api.js"), "utf8"));
    try {
    await pg.goto(`http://127.0.0.1:${srv.address().port}/index.html`);
    await pg.waitForFunction(() => typeof S !== "undefined" && S.ini);
      await Promise.race([fn(pg), new Promise((_r, no) => setTimeout(() => no(new Error("s'ha encallat")), 20000))]);
      if (errs.length) throw new Error(errs.join("\n"));
      console.log("ok   ", nom);
    } catch (e) { mal++; console.log("MALAMENT", nom, "\n        ", String(e.message || e).split("\n").slice(0, 3).join("\n         ")); }
    await ctx.close();
  };
  const cal = (c, t) => { if (!c) throw new Error(t); };
  const importar = async (pg) => { await pg.evaluate(() => mostra("importar")); await pg.waitForSelector("#i-grups .grup-foto"); };
  const dorm = (pg, ms) => pg.waitForTimeout(ms);

  prova("dos grups amb el mateix nom: tots dos queden fets", async (pg) => {
    await importar(pg);
    await pg.click('[data-talla="82"]');
    await pg.fill('[data-nom="g0"]', "2026-12-05 Andorra");
    await pg.fill('[data-nom="g82"]', "2026-12-05 Andorra");
    await pg.click('[data-accio="g264:ignora"]');
    await pg.evaluate(() => { fesGrups(["g0", "g82"]); });
    await pg.waitForSelector("#modal button.prim"); await pg.click("#modal button.prim");
    await dorm(pg, 1900);
    const f = await pg.evaluate(() => Object.keys(S.imp.fets).sort());
    cal(f.join() === "g0,g82", "fets: " + f);
  });

  prova("un grup fet no es pot ajuntar amb un de pendent (semblaria importat)", async (pg) => {
    await importar(pg);
    await pg.click('[data-talla="82"]');
    await pg.fill('[data-nom="g0"]', "2026-12-05 Andorra");
    await pg.click('[data-fes="g0"]');
    await dorm(pg, 300);
    cal(!(await pg.$('[data-uneix="82"]')), "mentre es copia, es pot ajuntar");
    cal(await pg.evaluate(() => { const x = document.querySelector('[data-fes="g0"]'); return !x || x.disabled; }), "mentre es copia es pot tornar a clicar");
    await dorm(pg, 1700);
    cal(await pg.evaluate(() => !!S.imp.fets.g0), "no ha quedat fet");
    cal(!(await pg.$('[data-uneix="82"]')), "es pot ajuntar un de fet amb un de pendent");
  });

  prova("els numeros de la targeta baixen despres d'importar", async (pg) => {
    await importar(pg);
    const abans = await pg.evaluate(() => S.imp.r.n_sense);
    await pg.fill('[data-nom="g0"]', "2026-12-05 Andorra");
    const n = await pg.evaluate(() => grupsImp()[0].fitxers.length);
    await pg.click('[data-fes="g0"]');
    await dorm(pg, 1900);
    const ara = await pg.evaluate(() => S.imp.r.n_sense);
    cal(ara === abans - n, `sense copia: ${abans} -> ${ara} (n'ha copiat ${n})`);
  });

  prova("si hi ha fotos que no s'han copiat, no surt com a fet i es pot repetir", async (pg) => {
    await importar(pg);
    await pg.evaluate(() => { window.__ERRORS_IMPORTA = [["DSC_1300.JPG", "no s'ha pogut llegir"]]; });
    await pg.fill('[data-nom="g0"]', "2026-12-05 Andorra");
    await pg.click('[data-fes="g0"]');
    await dorm(pg, 1900);
    cal(await pg.$('[data-repeteix="g0"]'), "no hi ha el boto per tornar-ho a provar");
  });

  prova("sense RAW: un grup que nomes te RAW no es pot 'fer' (no copiaria res)", async (pg) => {
    await importar(pg);
    await pg.evaluate(() => { S.imp.F.forEach((x) => { if (x.di === 2 && x.tipus === "foto") S.imp.fora.add(x.path); }); S.imp.r.opcions.raw = false; S.imp.noms.g264 = "2026-12-24 Nadal"; pintaCosImportar(); });
    cal(await pg.evaluate(() => document.querySelector('[data-fes="g264"]').disabled), "es pot fer i no copiaria res");
  });

  prova("les carpetes reanomenades ho estan tambe a Importar", async (pg) => {
    await importar(pg);
    await pg.evaluate(() => mostra("carpetes")); await pg.waitForSelector("#c-noms"); await pg.click("#c-noms");
    await pg.waitForSelector("#n-fes"); await pg.click("#n-fes"); await dorm(pg, 3000);
    const c = await pg.evaluate(() => S.imp ? S.imp.r.carpetes : null);
    cal(!c || !c.includes("2026-09 Catalunya nord"), "encara hi ha el nom d'abans");
  });

  prova("cada marca es desa al moment i en ordre", async (pg) => {
    await pg.evaluate(() => {
      window.__desades = [];
      const v = pywebview.api.tria_desa; let i = 0;
      pywebview.api.tria_desa = async (nom, d) => { const n = i++; window.__demanades++; await new Promise((r) => setTimeout(r, n === 1 ? 200 : 20)); window.__desades.push(d.canvis.length); return v(nom, d); };
      mostra("carpeta", "2026-09 Franki 34");
    });
    await pg.waitForSelector("#d-fotos .foto");
    await dorm(pg, 400);
    await pg.evaluate(() => { window.__desades = []; window.__demanades = 0; const N = S.dins.totes; canviaTria(N[0]); });
    await dorm(pg, 60);
    cal(await pg.evaluate(() => __demanades === 1), "la primera marca espera");
    await pg.evaluate(() => { const N = S.dins.totes; for (let i = 1; i < 6; i++) canviaTria(N[i]); });
    await dorm(pg, 700);
    const d = await pg.evaluate(() => __desades);
    cal(d[d.length - 1] === 6, "l'ultima desada no es la bona: " + d);
  });

  prova("mentre s'accepta la tria no es pot tornar a acceptar, i el que canvies d'idea es respecta", async (pg) => {
    await pg.evaluate(() => mostra("carpeta", "2026-09 Franki 34"));
    await pg.waitForSelector("#d-fotos .foto");
    const i = await pg.evaluate(() => S.dins.totes.findIndex((x) => !x.a_dalt));
    await pg.evaluate((i) => { canviaTria(S.dins.totes[i]); refrescaTria(); window.__k = S.dins.totes[i].path; }, i);
    await pg.click("#d-fes"); await pg.click("#modal button.prim");
    await dorm(pg, 300);
    cal(await pg.evaluate(() => { const x = document.querySelector("#d-fes"); return !x || x.disabled; }), "es pot tornar a acceptar");
    await pg.evaluate((i) => { canviaTria(S.dins.totes[i]); refrescaTria(); }, i);       // ara ja no la vull
    // l'API simulada: la carpeta ja la te
    await pg.evaluate(() => { const v = pywebview.api.fotos_carpeta; pywebview.api.fotos_carpeta = async (n) => { const r = await v(n); r.totes.find((x) => x.path === __k).a_dalt = true; return r; }; });
    await dorm(pg, 1800);
    cal(await pg.evaluate(() => S.tries[S.dins.nom].canvis.get(__k) === false), "la que has desmarcat mentrestant es queda posada sense dir res");
  });

  prova("dues feines alhora: Activitat ensenya la que toca i no es dona per acabada", async (pg) => {
    await pg.evaluate(() => { const v = pywebview.api.feina; pywebview.api.feina = async (id, a, b) => { const e = await v(id, a, b); if (e.tipus === "copia" && !window.__acaba) { e.estat = "corrent"; e.resultat = null; e.fet = 1; e.total = 100; } return e; }; });
    await pg.evaluate(() => { feina("copia", { _titol: "Copia llarga" }); });
    await dorm(pg, 300);
    await pg.evaluate(() => { feina("tria", { nom: "x", posa: [], treu: [], _titol: "Tria curta" }); });
    const vist = new Set();
    for (let i = 0; i < 6; i++) { await dorm(pg, 130); vist.add((await pg.textContent("#act-det")).replace(/ ·.*/, "")); }
    cal(vist.size === 1, "va canviant: " + [...vist].join(" / "));
    await dorm(pg, 1500);
    cal(/Copia llarga/.test(await pg.textContent("#act-det")), "en acabar la tria, la copia desapareix: " + (await pg.textContent("#act-det")));
    cal(await pg.evaluate(() => document.body.classList.contains("treballant")), "sembla que no hi hagi res en marxa");
  });

  prova("Inici i Carpetes diuen quines tries tens a mitges", async (pg) => {
    await pg.evaluate(() => { pywebview.api.tries_a_mitges = async () => ({ "2026-09 Franki 34": 12 }); mostra("inici"); });
    await dorm(pg, 1800);
    cal(/Franki 34[\s\S]*12/.test(await pg.evaluate(() => (document.querySelector("#h-perfer") || {}).textContent || "")), "Inici no ho diu");
    await pg.evaluate(() => mostra("carpetes"));
    await dorm(pg, 600);
    cal(await pg.$('[data-filtre="a_mitges"]'), "Carpetes no ho diu");
  });

  prova("connectar el disc de les fotos amb el programa obert", async (pg) => {
    await pg.evaluate(() => { window.__hi = false; const v = pywebview.api.estat_inicial; pywebview.api.estat_inicial = async () => ({ ...(await v()), biblioteca_hi_es: window.__hi, falta: window.__hi ? [] : ["biblioteca"] });
      pywebview.api.novetats = async () => ({ missatges: [], targetes: ["E:\\DCIM"], biblioteca_hi_es: window.__hi });
      S.ini.biblioteca_hi_es = false; S.ini.falta = ["biblioteca"]; S.carp = null; mostra("inici"); });
    await dorm(pg, 600);
    await pg.evaluate(() => { window.__hi = true; });
    await dorm(pg, 4500);
    cal(await pg.evaluate(() => S.ini.biblioteca_hi_es && !document.querySelector(".posada")), "encara diu que no la troba");
  });

  await Promise.all(totes);
  await b.close(); srv.close();
  console.log(mal ? `\n${mal} malament` : "\ntot be");
  process.exit(mal ? 1 : 0);
})();
