// API simulada per provar la finestra en un navegador normal (sense Python).
// La carrega proves/ui/captures.js abans de l'app; no es fa servir mai al programa real.
(function () {
  // "fotos" de mentida: paisatges en SVG
  const PAL = [["#f6d365", "#fda085", "#3b2f4a"], ["#89f7fe", "#66a6ff", "#1d3b2a"], ["#ffecd2", "#fcb69f", "#5b3a29"], ["#a1c4fd", "#c2e9fb", "#2f4f4f"],
    ["#fbc2eb", "#a6c1ee", "#3a2d4f"], ["#ff9a9e", "#fecfef", "#40243a"], ["#84fab0", "#8fd3f4", "#21433a"], ["#fddb92", "#d1fdff", "#4a4a2f"], ["#e0c3fc", "#8ec5fc", "#262b4f"], ["#f093fb", "#f5576c", "#2b1530"]];
  const foto = (i) => {
    const [a, b, c] = PAL[i % PAL.length], s = (i * 37) % 100;
    return "data:image/svg+xml;utf8," + encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 300 200'><defs><linearGradient id='g' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='${a}'/><stop offset='1' stop-color='${b}'/></linearGradient></defs><rect width='300' height='200' fill='url(#g)'/><circle cx='${60 + s * 1.8}' cy='${50 + (s % 30)}' r='${14 + (s % 9)}' fill='rgba(255,255,255,.7)'/><path d='M0 ${140 - (s % 25)} L${70 + s % 40} ${80 + s % 30} L${150 + s % 30} ${130 - s % 20} L${220 - s % 20} ${70 + s % 35} L300 ${120 + s % 20} V200 H0z' fill='${c}' opacity='.85'/><path d='M0 170 Q150 ${140 + s % 30} 300 165 V200 H0z' fill='rgba(0,0,0,.35)'/></svg>`);
  };
  // una de vertical (per veure que el visor la mostra sencera)
  const fotoVertical = (i) => "data:image/svg+xml;utf8," + encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='1200' height='1800' viewBox='0 0 200 300'><rect width='200' height='300' fill='${PAL[i % PAL.length][0]}'/><rect x='10' y='10' width='180' height='280' fill='none' stroke='#fff' stroke-width='4'/><text x='100' y='40' font-size='22' text-anchor='middle' fill='#fff'>DALT</text><text x='100' y='280' font-size='22' text-anchor='middle' fill='#fff'>BAIX</text></svg>`);
  const B = "F:\\FOTOS";
  const cfg = {
    versio: 1,
    carpetes: { biblioteca: B, fonts: [{ ruta: "C:\\Users\\SERGI\\Pictures\\Mòbil", nom: "Mòbil" }], detecta_targetes: true, sense_classificar: "Sense classificar", no_tocar: ["Sense classificar", "2026-01 Costa Rica*"], ignora: ["XnViewMP", "_per_esborrar"] },
    estructura: { totes: "TOTES", sufix: "_xexifm", antiga: "+ XEXIFM" },
    importar: { tall_hora: 6, dies_buits: 1, raw: true, videos: true },
    marca: { fitxer: B + "\\XEXI-FM-watermark-universal.png", mida: 10, cantonada: "baix_dreta", marge: 0, opacitat: 100, qualitat: 95, solta: "+ XEXIFM" },
    ignorades: [], actualitzacions: { en_obrir: true },
    exportar: { carpeta: "", costat: 2048, qualitat: 85, zip: false },
    copia: { desti: window.__SENSE_COPIA ? "" : "G:\\FOTOS (còpia)", ultima: "2026-10-20T20:00:00", avisa_dies: 30 },
  };
  const copia = { desti: cfg.copia.desti, connectat: true, ultima: cfg.copia.ultima, dies: 49, avisa_dies: 30 };
  const fonts = [{ ruta: "E:\\DCIM", nom: "Targeta E:", connectada: true, auto: true, activa: true }, { ruta: "C:\\Users\\SERGI\\Pictures\\Mòbil", nom: "Mòbil", connectada: false, auto: false, activa: true }];
  const ini = {
    versio: { commit: "3f9c2a1", data: "08/12/2026 21:40", missatge: "Programa nou de fotos", branca: "main", git: true },
    config: cfg, biblioteca: B, biblioteca_hi_es: true, fonts, marca: cfg.marca.fitxer, falta: window.__FALTA || [], windows: true, feina: null,
    dades: "C:\\Users\\SERGI\\AppData\\Local\\Fotos", remot: false, copia,
  };
  let n = 0;
  const fitx = (dia, hora, i, tipus = "foto") => ({ t: Math.round(Date.parse(`${dia}T${hora}:00`) / 1000), path: `E:\\DCIM\\101D3300\\DSC_${String(1300 + i).padStart(4, "0")}.${tipus === "raw" ? "NEF" : tipus === "video" ? "MOV" : "JPG"}`, nom: `DSC_${String(1300 + i).padStart(4, "0")}.${tipus === "raw" ? "NEF" : tipus === "video" ? "MOV" : "JPG"}`, mida: 8000000 + i, tipus, hora, mini: tipus === "foto" ? foto(i) : "" });
  // 'pausa': a partir de la foto 'pausa' (si n'hi ha), tot 5 hores mes tard (dues sessions el mateix dia)
  const dia = (iso, sem, nf, h0, h1, ini_, video = 0, pausa = 0) => {
    const f = [];
    for (let i = 0; i < nf; i++) { const mn = Math.floor(h0 * 60 + ((h1 - h0) * 60 * i) / nf + (pausa && i >= pausa ? 300 : 0)), hh = `${String(Math.floor(mn / 60)).padStart(2, "0")}:${String(mn % 60).padStart(2, "0")}`; f.push(fitx(iso, hh, ini_ + i)); f.push(fitx(iso, hh, ini_ + i, "raw")); }
    for (let i = 0; i < video; i++) f.push(fitx(iso, "18:00", ini_ + 90 + i, "video"));
    return { dia: iso, text: "", setmana: sem, n: f.length, n_foto: nf, n_raw: nf, n_video: video, hores: [`${String(h0).padStart(2, "0")}:02`, `${String(h1).padStart(2, "0")}:41`], fitxers: f };
  };
  const anal = {
    fonts: [{ ruta: "E:\\DCIM", nom: "Targeta E:", n: 1538 }], total: 1538, n_amb: 1262, n_sense: 276, n_ignorades: 0, ignorades: [],
    amb_copia: [
      { carpeta: "2026-09 Catalunya nord", n: 1112, n_foto: 556, des: "2026-09-11", fins: "2026-09-13", text: "11-13 de setembre de 2026", sense_classificar: false, mini: foto(3) },
      { carpeta: "2026-09 Franki 34", n: 148, n_foto: 74, des: "2026-09-05", fins: "2026-09-05", text: "5 de setembre de 2026", sense_classificar: false, mini: foto(7) },
      { carpeta: "Sense classificar", n: 2, n_foto: 1, des: "2026-09-15", fins: "2026-09-15", text: "15 de setembre de 2026", sense_classificar: true, mini: foto(5) }],
    dies: [dia("2026-12-05", "ds", 41, 10, 14, 0, 0, 24), dia("2026-12-06", "dg", 90, 9, 23, 41, 2), dia("2026-12-24", "dj", 6, 20, 23, 140)],
    grups: [{ dies: [0, 1], carpeta: "", nom: "2026-12-05 ", text: "5-6 de desembre de 2026" }, { dies: [2], carpeta: "", nom: "2026-12-24 ", text: "24 de desembre de 2026" }],
    carpetes: ["2026-09 Franki 34", "2026-09 Catalunya nord", "2026-06 London", "2026-05 Llafranc", "2026-05 Leo", "2026-05 Jordi 60"],
    biblioteca: B, sense_classificar: "Sense classificar", estructura: { totes: "TOTES", sufix: "_xexifm" }, opcions: { raw: true, videos: true, pausa: 60 },
  };
  const NOMS = [["2026-12 Andorra", "nova", 0, 131], ["2026-09 Franki 34", "nova", 74, 140], ["2026-09 Catalunya nord", "antiga", 68, 556], ["2026-06 London", "antiga", 49, 131], ["2026-05 Llafranc", "antiga", 61, 296], ["2026-05 Leo", "antiga", 12, 20],
    ["2026-05 Jordi 60", "antiga", 40, 197], ["2026-03 Dinar Badalona", "antiga", 18, 65], ["2026-02 Calçotada Cim", "antiga", 37, 225], ["2026-01 Costa Rica + NY", "no_tocar", 1843, 0], ["2025-12 Santa Llúcia", "antiga", 22, 0],
    ["2025-09 Scarlex", "antiga", 14, 0], ["2025-08 Escòcia", "antiga", 106, 0], ["2025-07 Taüll", "sense_logo", 30, 0], ["2025-06 Born Ariza", "antiga", 20, 0], ["2025-05 Llafranc", "antiga", 44, 0], ["Sense classificar", "no_tocar", 247, 0]];
  const carp = (x, i) => ({ nom: x[0], estat: x[1], any: +x[0].slice(0, 4) || null, mes: +x[0].slice(5, 7) || null, n_logo: x[1] === "nova" ? x[2] : 0, n_orig: x[1] === "nova" ? 0 : x[2], n_antiga: x[1] === "antiga" ? x[2] : 0, n_totes: x[3], n_raw: x[3], n_video: i === 3 ? 4 : 0, n: x[2] * 2 + x[3] * 2, te_totes: x[3] > 0, altres: i === 8 ? ["Analogiques"] : [], des: x[0].slice(0, 7) + "-05", fins: x[0].slice(0, 7) + "-07", mida: (x[2] + x[3] * 3) * 9e6, portada: foto(i * 3 + 1) });
  const llista = { biblioteca: B, carpetes: NOMS.map(carp), estats: { nova: 1, antiga: 12, sense_logo: 1, no_tocar: 2 }, n_fitxers: 9017, n_arrel: 0 };
  const pla = { carpetes: NOMS.filter((x) => x[1] === "antiga" || x[1] === "sense_logo").slice(0, 6).map((x, i) => ({ nom: x[0], estat: x[1], portada: foto(i * 3 + 4), comptes: x[1] === "sense_logo" ? { a_totes: x[2], logo: x[2] } : { puja: x[2], duplicat: x[3] ? x[2] : 0, a_totes: x[3] ? 0 : x[2], logo: i === 1 ? 2 : 0, treu_antiga: 1 }, te_totes: x[3] > 0, altres: [], conflictes: [] })), noms: { totes: "TOTES", antiga: "+ XEXIFM", sufix: "_xexifm" } };
  const dins = (nom) => {
    if (nom === "Sense classificar") {
      const l = []; for (let i = 0; i < 24; i++) l.push({ path: `${B}\\${nom}\\IMG_${i}.JPG`, nom: `IMG_${i}.JPG`, mida: 1, mtime: 1757000000 + i * 60 + Math.floor(i / 8) * 86400 * 3, mini: foto(i), gran: foto(i), hora: "04/09 17:" + (10 + i), logo: false, base: "img_" + i, totes_path: "" });
      return { nom, path: B + "\\" + nom, dalt: l, totes: [], nom_totes: "TOTES", estat: "no_tocar", antiga: false, sense_classificar: true, n_raw: 1, n_video: 1, raw_sols: 1,
        altres: [{ path: `${B}\\${nom}\\VID_1.MOV`, nom: "VID_1.MOV", mida: 1, mtime: 1757000900, tipus: "video", hora: "04/09 17:25" }, { path: `${B}\\${nom}\\DSC_9.NEF`, nom: "DSC_9.NEF", mida: 1, mtime: 1757000960, tipus: "raw", hora: "04/09 17:26" }] };
    }
    const dalt = [], totes = [];
    for (let i = 0; i < 140; i++) {
      const x = { path: `${B}\\${nom}\\TOTES\\DSC_${String(i + 1).padStart(4, "0")}.JPG`, nom: `DSC_${String(i + 1).padStart(4, "0")}.JPG`, mida: 1, mtime: 1764930000 + i * 40 - (i % 9 > 5 ? (i % 9 - 5) * 39 : 0), base: "", mini: i % 5 === 3 ? fotoVertical(i) : foto(i), gran: i % 5 === 3 ? fotoVertical(i) : foto(i), real: i % 5 === 3 ? fotoVertical(i) : foto(i), hora: `05/12 ${String(10 + Math.floor(i / 12)).padStart(2, "0")}:${String((i * 7) % 60).padStart(2, "0")}`, a_dalt: i % 2 === 0, dalt_path: "" };
      totes.push(x);
      if (x.a_dalt) { x.dalt_path = `${B}\\${nom}\\DSC_${String(i + 1).padStart(4, "0")}_xexifm.jpg`; dalt.push({ ...x, path: x.dalt_path, nom: `DSC_${String(i + 1).padStart(4, "0")}_xexifm.jpg`, logo: true, totes_path: x.path, dalt_path: undefined, a_dalt: undefined }); }
    }
    return { nom, path: B + "\\" + nom, dalt, totes, nom_totes: "TOTES", estat: "nova", antiga: false, altres: [], n_raw: 140, n_video: 0, raw_sols: 0, sense_classificar: false };
  };
  const RESULTATS = {
    analitza: () => anal, carpetes: () => llista, pla_estructura: () => pla,
    pla_noms: () => ({
      carpetes: NOMS.filter((x) => x[1] !== "no_tocar" && /^\d{4}-\d{2} /.test(x[0])).slice(0, 7).map((x, i) => ({
        nom: x[0], nou: x[0].slice(0, 7) + "-" + String(3 + i * 3).padStart(2, "0") + x[0].slice(7), dies: [x[0].slice(0, 7) + "-" + String(3 + i * 3).padStart(2, "0"), x[0].slice(0, 7) + "-" + String(5 + i * 3).padStart(2, "0")],
        abans: i === 2 ? 1 : 0, portada: foto(i * 3 + 2), ...(i === 4 ? { conflicte: "ja hi ha una carpeta amb aquest nom" } : {}) })),
      sense: [{ nom: "2025-12 Santa Llúcia", motiu: "cap foto d'aquest mes" }],
    }),
    reanomena: (p) => { p.canvis.forEach(([a, b]) => { const x = llista.carpetes.find((y) => y.nom === a); if (x) x.nom = b; }); return { fetes: p.canvis, errors: [] }; },
    mou_fotos: (p) => { if (!llista.carpetes.some((x) => x.nom === p.desti)) llista.carpetes.push({ ...llista.carpetes[1], nom: p.desti, n_logo: 0, n_totes: p.paths.length });
      return { nom: p.nom, desti: p.desti, path: B + "\\" + p.desti, fotos: p.paths.length, fitxers: p.paths.length * 2, repetides: 0, renomenades: window.__RENOMENADES || [], mogudes: p.paths, errors: [], buida: false, es_desfa: p.nom !== "Sense classificar" }; },
    ajunta: (p) => { llista.carpetes.splice(llista.carpetes.findIndex((x) => x.nom === p.nom), 1); return { nom: p.nom, desti: p.desti, path: B + "\\" + p.desti, fotos: 131, fitxers: 262, repetides: 0, renomenades: [], mogudes: [], errors: [], buida: true }; },
    importa: (p) => ({ fetes: p.grups.map((g, i) => ({ k: g.k, nom: g.nom, path: B + "\\" + g.nom, copiats: g.fitxers.length, ja_hi_eren: 0, renomenats: [], logo: g.logo ? g.fitxers.filter((x) => /JPG$/i.test(x)).length : 0, logo_ja: 0, errors: window.__ERRORS_IMPORTA || [], accio: g.accio, mini: foto(i + 2) })) }),
    estructura: (p) => ({ fetes: p.noms.map((x) => ({ nom: x, pujades: 40, a_totes: 0, duplicats: 40, logo: 1, errors: [], paperera: "paperera" })) }),
    exporta: (p) => ({ nom: p.nom, desti: "C:\\Users\\SERGI\\Pictures\\Fotos per compartir\\" + p.nom, zip: "", n: 70, mida: 35e6, errors: [], costat: p.costat }),
    copia: () => ({ desti: cfg.copia.desti, n: 23000, copiats: 131, ja_hi_eren: 22869, versions: 0, nomes_copia: 4, errors: [], mida: 4e9 }),
    tria: (p) => ({ posades: p.posa, tretes: p.treu, noves: p.posa.length, errors: [], on: "paperera", per_esborrar: B + "\\_per_esborrar" }),
    logo_solta: (p) => ({ carpeta: p.carpeta, desti: p.carpeta + "\\+ XEXIFM", fetes: 23, ja: 0, errors: [] }),
  };
  const feines = {};
  let seq = 0;
  window.pywebview = {
    api: {
      estat_inicial: async () => JSON.parse(JSON.stringify(ini)),
      fonts: async () => fonts,
      novetats: async () => ({ missatges: [], targetes: ["E:\\DCIM"] }),
      desa_config: async (c) => { for (const [k, v] of Object.entries(c)) Object.assign(cfg[k] = cfg[k] || {}, v); return { config: cfg, biblioteca: B, biblioteca_hi_es: true, fonts, marca: cfg.marca.fitxer, falta: [] }; },
      tria_carpeta: async () => "C:\\Users\\SERGI\\Pictures\\Exportades", tria_fitxer: async () => "",
      comenca: async (tipus, params) => { const id = tipus + "-" + ++seq; feines[id] = { tipus, params, t0: Date.now(), dur: tipus === "analitza" ? (window.__LENT ? 60000 : 900) : 1200 }; return { id }; },
      feina: async (id) => {
        const f = feines[id]; const t = Date.now() - f.t0; const fet = t >= f.dur;
        return { id, tipus: f.tipus, titol: f.params._titol || f.tipus, estat: fet ? "fet" : "corrent", fet: Math.min(f.dur, t), total: f.dur, text: f.tipus === "analitza" ? "Mirant les dates de les fotos" : "Copiant",
          log: fet ? ["== Fet", "OK"] : [], log_n: fet ? 2 : 0, error: "", resultat: fet ? RESULTATS[f.tipus](f.params) : null, segons: Math.round(t / 1000), report: "", parcial: null };
      },
      cua: async () => [], pausa: async () => true, reprendre: async () => true, elimina: async () => true, buida_cua: async () => 0, feina_actual: async () => null, atura: async () => true,
      fotos_carpeta: async (nom) => dins(nom), carpeta_info: async (nom) => llista.carpetes.find((x) => x.nom === nom) || null,
      tria_llegeix: async (nom) => JSON.parse(localStorage.getItem("mock-tria:" + nom) || "{}"), tria_desa: async (nom, d) => { localStorage.setItem("mock-tria:" + nom, JSON.stringify(d || {})); return true; },
      estat_copia: async () => copia, tries_a_mitges: async () => ({}), miniatura: async () => "", ignora: async () => 0,
      previsualitza_marca: async (p, c) => ({ src: window.__PREVI || foto(4) }), logo_marca: async () => window.__LOGO || "",
      mostres_marca: async () => [0, 1, 2, 3, 4, 5].map((i) => ({ path: "x" + i, nom: "DSC_" + i, mini: foto(i * 2) })),
      obre: async () => true, mostra: async () => true, obre_carpeta: async () => true,
      reports: async () => [{ nom: "2026-12-08 214000 - Importar fotos", path: "r1", mida: 100 }], cerca_reports: async () => [], llegeix_report: async () => "REPORT",
      acces_directe: async () => ({ ok: true }), comprova_actualitzacio: async () => ({ pendents: 0 }), novetats_versio: async () => [], actualitza: async () => ({ ok: true }),
    },
  };
})();
