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

  // --- agrupar amb un clic (27/12/2026)
  prova("agrupar per viatge, dia o sessio amb un clic", async (pg) => {
    await importar(pg);
    const g = () => pg.evaluate(() => grupsImp().map((x) => x.k).join());
    cal((await pg.textContent('[data-agrupa="viatge"]')).includes("2") && (await g()) === "g0,g264", "viatge: " + (await g()));
    await pg.click('[data-agrupa="dia"]');
    cal((await g()) === "g0,g82,g264", "dia: " + (await g()));
    await pg.click('[data-agrupa="sessio"]');
    cal((await g()) === "g0,g48,g82,g264", "sessio: " + (await g()));
    cal(await pg.evaluate(async () => (await pywebview.api.desa_config({})).config.importar.agrupa === "sessio"), "no es recorda");
    await pg.click('[data-uneix="48"]');
    cal(!/partit a m/.test(await pg.textContent(".agrupa")) && (await pg.$('[data-agrupa="dia"].on')), "ajuntant les dues sessions queda per dia");
    await pg.click('[data-uneix="264"]');
    cal(/partit a m/.test(await pg.textContent(".agrupa")) && !(await pg.$(".agrupa .on")), "canviat a ma: cap de marcada");
    await pg.click('[data-agrupa="viatge"]');
    cal((await g()) === "g0,g264", "tornar a viatge: " + (await g()));
  });

  prova("agrupar: el nom que has escrit es queda, i un grup copiat no es toca", async (pg) => {
    await importar(pg);
    await pg.fill('[data-nom="g264"]', "2026-12-24 Nadal");
    await pg.click('[data-fes="g264"]');
    await dorm(pg, 1900);
    await pg.fill('[data-nom="g0"]', "2026-12-05 Andorra");
    await pg.click('[data-agrupa="sessio"]');
    const r = await pg.evaluate(() => ({ g: grupsImp().map((x) => x.k).join(), nom: S.imp.noms.g0, nou: S.imp.noms.g82, fet: S.imp.fets.g264.nom }));
    cal(r.g === "g0,g48,g82,g264" && r.nom === "2026-12-05 Andorra" && r.nou === "2026-12-06 " && r.fet === "2026-12-24 Nadal", JSON.stringify(r));
  });

  prova("agrupar per dia: cada dia va a la carpeta que ja tens d'aquell dia", async (pg) => {
    await importar(pg);
    await pg.evaluate(() => { S.imp.r.dies[1].carpeta = "2026-09 Franki 34"; S.imp.r.dies[0].carpeta = ""; });
    await pg.click('[data-agrupa="dia"]');
    const r = await pg.evaluate(() => [S.imp.accio.g0, S.imp.accio.g82, S.imp.desti.g82]);
    cal(r.join() === "nova,afegir,2026-09 Franki 34", r.join());
    await pg.click('[data-agrupa="viatge"]');
    cal(await pg.evaluate(() => S.imp.accio.g0 === "nova" && grupsImp().length === 2), "en tornar a viatge no es refa la proposta");
  });

  // --- organitzar carpetes ja importades
  const obre = async (pg, nom) => { await pg.evaluate((n) => mostra("carpeta", n), nom); await pg.waitForSelector("#d-fotos .foto"); };
  prova("moure fotos: clic, Majuscules+clic, des del visor, i a una carpeta nova", async (pg) => {
    await obre(pg, "2026-09 Franki 34");
    await pg.click("#d-organitza"); await pg.click("#o-mou");
    await pg.waitForSelector("#m-fotos .foto");
    cal(await pg.evaluate(() => document.querySelector("#m-fes").disabled), "sense triar-ne cap es pot fer");
    await pg.click("#m-fotos .foto >> nth=2");
    await pg.click("#m-fotos .foto >> nth=6", { modifiers: ["Shift"] });
    await pg.click("#m-fotos .foto >> nth=4");
    cal(await pg.evaluate(() => S.mou.sel.size) === 4, "triades: " + (await pg.evaluate(() => S.mou.sel.size)));
    await pg.hover("#m-fotos .foto >> nth=0"); await pg.click("#m-fotos .foto >> nth=0 >> .veu");
    await pg.keyboard.press("x");
    await pg.keyboard.press("Escape");
    cal(await pg.evaluate(() => S.mou.sel.size === 5 && document.querySelectorAll(".foto.triada").length === 5), "des del visor no la tria");
    await pg.click("#m-fes");
    await pg.waitForSelector("#ds-nom");
    cal(await pg.evaluate(() => document.querySelector("#ds-fes").disabled), "sense nom es pot fer");
    await pg.fill("#ds-nom", "2026-09 catalunya nord");
    cal(/no s'hi poden/.test(await pg.textContent("#ds-nota")), "una d'estructura antiga: " + (await pg.textContent("#ds-nota")));
    await pg.fill("#ds-nom", "2025-12-05 Sopar");
    const p = await pg.evaluate(() => { const v = pywebview.api.comenca; pywebview.api.comenca = (t, p) => { if (t === "mou_fotos") window.__p = p; return v(t, p); }; });
    await pg.click("#ds-fes");
    await dorm(pg, 1900);
    const r = await pg.evaluate(() => ({ p: window.__p, mou: S.mou, carp: S.carp.carpetes.some((x) => x.nom === "2025-12-05 Sopar"), dins: S.dins.nom, vista: S.vista }));
    cal(r.p.paths.length === 5 && r.p.nova === true && r.p.desti === "2025-12-05 Sopar" && r.mou === null && r.carp && r.vista === "carpeta", JSON.stringify(r).slice(0, 300));
  });

  prova("moure: les marques de la tria de les dues carpetes es tornen a llegir (no es trepitgen)", async (pg) => {
    await pg.evaluate(() => { S.tries["2026-12 Andorra"] = nouTria(); });
    await obre(pg, "2026-09 Franki 34");
    await pg.evaluate(() => { localStorage.setItem("mock-tria:2026-12 Andorra", JSON.stringify({ canvis: [["F:\\FOTOS\\2026-12 Andorra\\TOTES\\DSC_0001.JPG", false]] })); });
    await pg.evaluate(() => { feina("mou_fotos", { nom: "2026-09 Franki 34", paths: ["x"], desti: "2026-12 Andorra", nova: false }); });
    await dorm(pg, 1900);
    await obre(pg, "2026-12 Andorra");
    cal(await pg.evaluate(() => triaDe("2026-12 Andorra").canvis.size) === 1, "la marca s'ha perdut");
  });

  prova("canviar el nom d'una carpeta", async (pg) => {
    await importar(pg);
    await obre(pg, "2026-09 Franki 34");
    await pg.click("#d-organitza"); await pg.click("#o-nom");
    await pg.waitForSelector("#cn-nom");
    await pg.fill("#cn-nom", "2026-06 london");
    cal(/Ja hi ha/.test(await pg.textContent("#cn-err")) && await pg.evaluate(() => document.querySelector("#cn-fes").disabled), "deixa posar un nom que ja hi es");
    await pg.fill("#cn-nom", "2026-09-05 Franki 34");
    await pg.keyboard.press("Enter");
    await dorm(pg, 1900);
    const r = await pg.evaluate(() => [S.vista, S.dins.nom, S.carp.carpetes.filter((x) => /Franki/.test(x.nom)).map((x) => x.nom).join(), S.imp.r.carpetes.filter((x) => /Franki/.test(x)).join()]);
    cal(r.join("|") === "carpeta|2026-09-05 Franki 34|2026-09-05 Franki 34|2026-09-05 Franki 34", r.join("|"));
  });

  prova("ajuntar dues carpetes: es queda el nom que tries", async (pg) => {
    await importar(pg);
    await obre(pg, "2026-09 Franki 34");
    await pg.click("#d-organitza"); await pg.click("#o-ajunta");
    await pg.waitForSelector("#aj-amb");
    cal(await pg.evaluate(() => [...document.querySelectorAll("#aj-amb option")].slice(1).map((x) => x.value).join() === "2026-12 Andorra"), "nomes les de l'estructura nova");
    await pg.selectOption("#aj-amb", "2026-12 Andorra");
    await pg.check('[name="aj-q"][value="2026-12 Andorra"]');
    await pg.click("#aj-fes");
    await dorm(pg, 1900);
    const r = await pg.evaluate(() => [S.vista, S.dins.nom, S.carp.carpetes.some((x) => x.nom === "2026-09 Franki 34"), S.imp.r.carpetes.includes("2026-09 Franki 34"), S.imp.r.carpetes.filter((x) => x === "2026-12 Andorra").length]);
    cal(r.join() === "carpeta,2026-12 Andorra,false,false,1", r.join());
  });

  prova("Sense classificar: per sessions, i amb els videos i RAW", async (pg) => {
    await obre(pg, "Sense classificar");
    cal(!(await pg.$("#d-organitza")), "s'hi pot canviar el nom");
    await pg.click("#d-mou");
    await pg.waitForSelector("#m-fotos .foto");
    cal((await pg.$$("[data-ses]")).length === 3 && (await pg.$$("#m-fotos .foto")).length === 26, "sessions / fitxers");
    await pg.click('[data-ses="1"]');
    cal(await pg.evaluate(() => S.mou.sel.size) === 8, "la sessio sencera");
    await pg.click('[data-ses="1"]');
    cal(await pg.evaluate(() => S.mou.sel.size) === 0, "deixar-la");
  });

  prova("desfer un moviment des d'Activitat", async (pg) => {
    await pg.evaluate(() => { feina("mou_fotos", { nom: "2026-09 Franki 34", paths: ["a", "b"], desti: "2026-12 Andorra", nova: false, _titol: "2 fotos" }); });
    await dorm(pg, 1700);
    await pg.evaluate(() => { const v = pywebview.api.comenca; pywebview.api.comenca = (t, p) => { window.__p = p; return v(t, p); }; mostra("activitat"); });
    await pg.click("#a-torna");
    await dorm(pg, 200);
    const p = await pg.evaluate(() => window.__p);
    cal(p.nom === "2026-12 Andorra" && p.desti === "2026-09 Franki 34" && p.paths.join() === "a,b", JSON.stringify(p));
  });

  await Promise.all(totes);
  await b.close(); srv.close();
  console.log(mal ? `\n${mal} malament` : "\ntot be");
  process.exit(mal ? 1 : 0);
})();
