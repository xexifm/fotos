# -*- coding: utf-8 -*-
"""
IMPORTAR: de la targeta (o qualsevol font) a la biblioteca.

1. analitza(): de cada foto de la targeta mira si ja en tens copia a la
   biblioteca (nom + mida). Les que no, les agrupa per DIES i proposa
   carpetes: els dies seguits (amb com a molt 'dies_buits' dies sense fotos
   al mig) son el mateix viatge. Si un grup cau dins les dates d'una carpeta
   que ja tens, et proposa afegir-les-hi.
2. importa(): per a cada grup que confirmes:
      <biblioteca>\\<nom>\\TOTES\\   totes les fotos, sense logo (i RAW i videos)
   El logo NO es posa aqui (des del 8/12/2026): a Carpetes l'usuari fa la tria i,
   en acceptar-la, carpetes.aplica_tria() posa el logo a les triades (a dalt).
   Un grup amb logo=True encara es fa com abans.
   No esborra ni toca res de la targeta.
"""
import datetime as dt
import errno
import os
import re
import shutil
import time

from . import config, fitxers, marca, miniatures
from .feines import escriu_report

MESOS = ["gener", "febrer", "marc", "abril", "maig", "juny", "juliol", "agost", "setembre", "octubre", "novembre", "desembre"]


# ---------------------------------------------------------------------------
#  Analitzar
# ---------------------------------------------------------------------------
def _span_carpetes(idx, tall, totes="TOTES"):
    """Per a cada carpeta de la biblioteca, els dies que hi ha fotos. Si te TOTES,
       nomes es miren aquestes: son les originals (una foto de la tria retocada
       mesos despres allargaria les dates del viatge)."""
    out = {}
    for top, fx in idx["carpetes"].items():
        if not top:
            continue
        orig = [x for x in fx if x["rel"].split(os.sep)[1:2] == [totes] and len(x["rel"].split(os.sep)) > 2]
        dies = set()
        for x in orig or fx:
            if x["tipus"] in ("foto", "raw", "video"):
                dies.add(fitxers.dia_de(dt.datetime.fromtimestamp(x["mtime"]), tall))
        if dies:
            out[top] = sorted(dies)
    return out


def _dies_de_carpeta(dies):
    """Com feia el .bat: de la primera a l'ultima, si no estan a mes d'un mes;
       si no, nomes els dies que hi ha fotos."""
    if not dies:
        return set()
    if (dies[-1] - dies[0]).days > 31:
        return set(dies)
    return {dies[0] + dt.timedelta(days=i) for i in range((dies[-1] - dies[0]).days + 1)}


def proposa_grups(dies, dies_buits=1):
    """Llista de dates ordenades -> llista de grups (llistes d'index)."""
    grups = []
    for i, d in enumerate(dies):
        if grups and (d - dies[grups[-1][-1]]).days <= 1 + max(0, int(dies_buits)):
            grups[-1].append(i)
        else:
            grups.append([i])
    return grups


def text_dies(d0, d1):
    """'5 de desembre de 2026' / '5-6 de desembre de 2026' / '30 de gener - 2 de febrer de 2026'."""
    def de(m):
        return "d'" if MESOS[m - 1][0] in "ao" else "de "
    if d0 == d1:
        return "%d %s%s de %d" % (d0.day, de(d0.month), MESOS[d0.month - 1], d0.year)
    if (d0.year, d0.month) == (d1.year, d1.month):
        return "%d-%d %s%s de %d" % (d0.day, d1.day, de(d0.month), MESOS[d0.month - 1], d0.year)
    if d0.year == d1.year:
        return "%d %s%s - %d %s%s de %d" % (d0.day, de(d0.month), MESOS[d0.month - 1], d1.day, de(d1.month), MESOS[d1.month - 1], d1.year)
    return "%s - %s" % (d0.strftime("%d/%m/%Y"), d1.strftime("%d/%m/%Y"))


def analitza(f, fonts=None):
    c = config.carrega()
    tall = int(c["importar"].get("tall_hora", 6) or 0)
    totes_fonts = config.fonts(c)
    if fonts:
        triades = [x for x in totes_fonts if x["ruta"] in fonts] + \
                  [{"ruta": r, "nom": os.path.basename(r.rstrip("\\/")) or r, "connectada": os.path.isdir(r), "auto": False}
                   for r in fonts if r not in [y["ruta"] for y in totes_fonts]]
    else:
        triades = [x for x in totes_fonts if x["connectada"] and x.get("activa", True)]
    connectades = [x for x in triades if os.path.isdir(x["ruta"])]
    if not connectades:
        raise RuntimeError("No trobo cap targeta ni carpeta de fotos noves. Posa la targeta (o tria la carpeta a Configuracio > Carpetes).")

    f.say("== Mirant que hi ha a la biblioteca")
    f.progres(text="Llegint la biblioteca")
    idx = fitxers.index_biblioteca(c, f)
    f.say("   %d fitxers a %s" % (idx["n"], idx["arrel"]))

    tots = []
    for font in connectades:
        f.say("== Llegint %s" % font["ruta"])
        fx = fitxers.recorre(font["ruta"], f=f)
        for x in fx:
            x["font"] = font["ruta"]
        f.say("   %d fitxers" % len(fx))
        tots.extend(fx)
    f.say("== Mirant les dates de les fotos")
    fitxers.posa_dates(tots, f=f)

    ignorades = set(c.get("ignorades") or [])
    sc = c["carpetes"].get("sense_classificar") or "Sense classificar"
    amb, sense, ign = {}, [], []
    vist = set()
    for x in tots:
        k = fitxers.clau(x["nom"], x["mida"])
        x["clau"] = k
        if k in vist:             # la mateixa foto a dues fonts
            continue
        vist.add(k)
        if k in idx["claus"]:
            rel = idx["claus"][k][0]
            top = rel.split(os.sep)[0] if os.sep in rel else "(arrel)"
            amb.setdefault(top, []).append(x)
        elif k in ignorades:
            ign.append(x)
        else:
            sense.append(x)

    # --- les que ja tenen copia, per carpeta
    amb_copia = []
    for top, fx in amb.items():
        ds = sorted({fitxers.dia_de(x["data"], tall) for x in fx})
        amb_copia.append({"carpeta": top, "n": len(fx), "n_foto": sum(1 for x in fx if x["tipus"] == "foto"),
                          "des": ds[0].isoformat(), "fins": ds[-1].isoformat(), "text": text_dies(ds[0], ds[-1]),
                          "sense_classificar": top == sc, "mini": miniatures.url(next((x["path"] for x in fx if x["tipus"] == "foto"), ""))})
    amb_copia.sort(key=lambda x: (x["fins"], x["des"], x["carpeta"]), reverse=True)      # les mes recents primer

    # --- les que no, per dies
    per_dia = {}
    for x in sense:
        per_dia.setdefault(fitxers.dia_de(x["data"], tall), []).append(x)
    dies_ord = sorted(per_dia)
    dies = []
    for d in dies_ord:
        fx = sorted(per_dia[d], key=lambda x: (x["data"], x["nom"]))
        fotos = [x for x in fx if x["tipus"] in ("foto", "imatge")]
        dies.append({
            "carpeta": "", "dia": d.isoformat(), "text": text_dies(d, d), "setmana": ["dl", "dt", "dc", "dj", "dv", "ds", "dg"][d.weekday()],
            "n": len(fx), "n_foto": len(fotos), "n_raw": sum(1 for x in fx if x["tipus"] == "raw"),
            "n_video": sum(1 for x in fx if x["tipus"] == "video"),
            "hores": [fx[0]["data"].strftime("%H:%M"), fx[-1]["data"].strftime("%H:%M")],
            "fitxers": [{"path": x["path"], "nom": x["nom"], "mida": x["mida"], "tipus": x["tipus"],
                         "hora": x["data"].strftime("%H:%M"), "t": int(x["data"].timestamp()), "mini": miniatures.url(x["path"]) if x["tipus"] in ("foto", "imatge") else ""}
                        for x in fx],
        })

    # --- proposta de carpetes
    spans = _span_carpetes(idx, tall, c["estructura"].get("totes") or "TOTES")
    dies_carpeta = {top: _dies_de_carpeta(ds) for top, ds in spans.items()}
    no_tocar = c["carpetes"].get("no_tocar") or []
    grups = []
    for g in proposa_grups(dies_ord, c["importar"].get("dies_buits", 1)):
        d0, d1 = dies_ord[g[0]], dies_ord[g[-1]]
        # una carpeta que ja tens d'aquests dies? (i, si s'agrupa per dies, d'aquell dia)
        millor, punts = "", 0
        for top, conj in dies_carpeta.items():
            if top == sc or config.coincideix(top, no_tocar):
                continue
            dins = [i for i in g if dies_ord[i] in conj]
            if len(dins) > punts:
                millor, punts = top, len(dins)
            for i in dins:                      # la que te menys dies: la mes seva
                ara = dies[i]["carpeta"]
                if not ara or len(conj) < len(dies_carpeta[ara]):
                    dies[i]["carpeta"] = top
        grups.append({"dies": g, "carpeta": millor, "nom": millor or d0.strftime("%Y-%m-%d "),
                      "text": text_dies(d0, d1)})

    carpetes = sorted([t for t in idx["carpetes"] if t and t != sc and not config.coincideix(t, no_tocar)],
                      key=lambda x: x.lower(), reverse=True)
    # tambe les carpetes buides (encara sense fotos)
    try:
        for e in os.scandir(idx["arrel"]):
            if e.is_dir() and e.name not in carpetes and e.name != sc and not e.name.startswith(("$", ".")) \
                    and e.name != "System Volume Information" and not config.coincideix(e.name, (c["carpetes"].get("ignora") or []) + no_tocar):
                carpetes.append(e.name)
    except OSError:
        pass

    n_sense = sum(d["n"] for d in dies)
    f.say("")
    f.say("OK %d fitxers: %d ja tenen copia, %d no%s." % (len(vist), sum(len(v) for v in amb.values()), n_sense,
                                                         (", %d ignorats" % len(ign)) if ign else ""))
    return {
        "fonts": [{"ruta": x["ruta"], "nom": x["nom"], "n": sum(1 for y in tots if y["font"] == x["ruta"])} for x in connectades],
        "total": len(vist), "n_amb": sum(len(v) for v in amb.values()), "n_sense": n_sense, "n_ignorades": len(ign),
        "ignorades": [x["clau"] for x in ign],
        "amb_copia": amb_copia, "dies": dies, "grups": grups, "carpetes": carpetes,
        "biblioteca": idx["arrel"], "sense_classificar": sc,
        "estructura": {"totes": c["estructura"]["totes"], "sufix": c["estructura"]["sufix"]},
        "opcions": {"agrupa": c["importar"].get("agrupa") or "viatge", "raw": c["importar"].get("raw", True), "videos": c["importar"].get("videos", True),
                    "pausa": int(c["importar"].get("pausa_sessio", 60) or 60)},
    }


# ---------------------------------------------------------------------------
#  Copiar
# ---------------------------------------------------------------------------
def copia_segura(origen, carpeta, nom=None):
    """Copia un fitxer a una carpeta sense trepitjar res. Torna (desti, com):
       com = 'copiat' | 'ja_hi_era' | 'renomenat'."""
    nom = nom or os.path.basename(origen)
    desti = os.path.join(carpeta, nom)
    mida = os.path.getsize(origen)
    com = "copiat"
    if os.path.exists(desti):
        if os.path.getsize(desti) == mida:
            return desti, "ja_hi_era"
        base, ext = os.path.splitext(nom)
        i = 2
        while os.path.exists(os.path.join(carpeta, "%s_%d%s" % (base, i, ext))):
            if os.path.getsize(os.path.join(carpeta, "%s_%d%s" % (base, i, ext))) == mida:
                return os.path.join(carpeta, "%s_%d%s" % (base, i, ext)), "ja_hi_era"
            i += 1
        desti = os.path.join(carpeta, "%s_%d%s" % (base, i, ext))
        com = "renomenat"
    os.makedirs(carpeta, exist_ok=True)
    tmp = desti + ".part"
    try:
        shutil.copyfile(origen, tmp)
        shutil.copystat(origen, tmp)
        if os.path.getsize(tmp) != mida:
            raise OSError("la copia de %s no ha quedat sencera" % nom)
        os.replace(tmp, desti)
    except BaseException:
        treu_fitxer(tmp)                       # que no quedi res a mitges
        raise
    return desti, com


def treu_fitxer(p):
    try:
        os.remove(p)
    except OSError:
        pass


def disc_ple(e):
    return isinstance(e, OSError) and (e.errno == errno.ENOSPC or getattr(e, "winerror", None) in (39, 112))


def _val_la_pena_seguir(e, origen, bib):
    """Un error amb una foto no atura la resta; si s'ha tret la targeta, s'ha desconnectat el
       disc o no hi cap res mes, si (si no, sortiria "fet" amb un error per foto)."""
    if disc_ple(e):
        raise RuntimeError("El disc de la biblioteca es ple: no hi caben mes fotos. Fes-hi lloc i torna-ho a fer: "
                           "continuara on s'ha quedat.")
    if not os.path.isdir(bib):
        raise RuntimeError("S'ha desconnectat el disc de la biblioteca (%s)." % bib)
    if not os.path.isdir(os.path.dirname(origen)):
        raise RuntimeError("S'ha tret la targeta a mitges. Torna-la a posar i torna-ho a fer: continuara on s'ha quedat.")


def _filtra(fx, c):
    ok = []
    for p in fx:
        t = fitxers.tipus_de(os.path.splitext(p)[1])
        if t == "raw" and not c["importar"].get("raw", True):
            continue
        if t == "video" and not c["importar"].get("videos", True):
            continue
        if t:
            ok.append(p)
    return ok


def importa(f, grups, opcions=None):
    """grups: [{accio: 'nova'|'afegir'|'sense_classificar', nom, logo, fitxers: [paths]}]"""
    c = config.carrega()
    if opcions:
        c["importar"].update({k: v for k, v in opcions.items() if k in ("raw", "videos")})
    bib = config.biblioteca(c)
    if not bib or not os.path.isdir(bib):
        raise RuntimeError("No trobo la carpeta de fotos (%s). Mira-ho a Configuracio." % (bib or "sense triar"))
    totes_nom = c["estructura"]["totes"] or "TOTES"
    sufix = c["estructura"]["sufix"] or ""
    m = marca.opcions(c)
    # primer es comprova tot (que no peti a mitges)
    for g in grups:
        if g.get("accio") in ("nova", "afegir"):
            err = fitxers.nom_valid(g.get("nom"))
            if err:
                raise RuntimeError("%s (%s)" % (err, g.get("nom") or "sense nom"))
        if g.get("accio") == "afegir" and not os.path.isdir(os.path.join(bib, g["nom"].strip())):
            raise RuntimeError("No trobo la carpeta %s (li has canviat el nom?). Torna a mirar la targeta i tria-la." % g["nom"])
        if g.get("logo") and g.get("accio") != "sense_classificar":
            marca.logo(m["fitxer"])
    fetes = []
    f.parcial = {"fetes": fetes}
    total = sum(len(_filtra(g.get("fitxers") or [], c)) for g in grups)
    n = 0
    t0 = time.time()
    resum_errors = []
    for g in grups:
        fx = _filtra(g.get("fitxers") or [], c)
        if not fx:
            continue
        if g.get("accio") == "sense_classificar":
            desti = os.path.join(bib, c["carpetes"].get("sense_classificar") or "Sense classificar")
            dir_totes, logo_si = desti, False
            nom = os.path.basename(desti)
        else:
            nom = g["nom"].strip()
            desti = os.path.join(bib, nom)
            dir_totes = os.path.join(desti, totes_nom)
            logo_si = bool(g.get("logo", False))
        ja_hi_era = os.path.isdir(desti)
        f.say("")
        f.say("== %s  (%d fitxers)%s" % (nom, len(fx), "  [ja existia: hi afegeixo]" if ja_hi_era and g.get("accio") == "nova" else ""))
        os.makedirs(dir_totes, exist_ok=True)
        R = {"k": g.get("k") or "", "nom": nom, "path": desti, "copiats": 0, "ja_hi_eren": 0, "renomenats": [], "logo": 0, "logo_ja": 0,
             "errors": [], "accio": g.get("accio"), "mini": ""}
        copiats = []
        for p in fx:
            f.comprova()
            n += 1
            f.progres(n, total, "Copiant %s (%d de %d)" % (nom, n, total))
            try:
                d, com = copia_segura(p, dir_totes)
            except Exception as e:
                _val_la_pena_seguir(e, p, bib)
                R["errors"].append([os.path.basename(p), str(e)])
                f.say("   !! %s: %s" % (os.path.basename(p), e))
                continue
            if com == "ja_hi_era":
                R["ja_hi_eren"] += 1
            else:
                R["copiats"] += 1
            if com == "renomenat":
                R["renomenats"].append([os.path.basename(p), os.path.basename(d)])
                f.say("   %s ja hi era (diferent): copiat com a %s" % (os.path.basename(p), os.path.basename(d)))
            copiats.append(d)
        f.say("   TOTES: %d copiats, %d ja hi eren" % (R["copiats"], R["ja_hi_eren"]))
        if logo_si:
            parelles = [(d, os.path.join(desti, marca.nom_amb_logo(os.path.basename(d), sufix)))
                        for d in copiats if os.path.splitext(d)[1].lower() in config.EXT_LOGO]
            fe, ja, errs = marca.en_lot(f, parelles, m, "Posant el logo (%s)" % nom)
            R["logo"], R["logo_ja"] = fe, ja
            R["errors"] += [list(x) for x in errs]
            primera = next((d for _o, d in parelles if os.path.exists(d)), "")
            R["mini"] = miniatures.url(primera)
            f.say("   Logo: %d fetes%s" % (fe, (", %d ja hi eren" % ja) if ja else ""))
        else:
            R["mini"] = miniatures.url(next((d for d in copiats if os.path.splitext(d)[1].lower() in config.EXT_LOGO), ""))
        resum_errors += ["%s: %s - %s" % (nom, a, b) for a, b in R["errors"]]
        fetes.append(R)
        f.say("OK %s" % nom)
    seg = int(time.time() - t0)
    escriu_report(f, "Importar fotos", [
        ("Carpetes", len(fetes)),
        ("Copiats a %s" % totes_nom, sum(x["copiats"] for x in fetes)),
        ("Amb logo", sum(x["logo"] for x in fetes)),
        ("Errors", len(resum_errors)),
        ("Temps", "%d:%02d" % (seg // 60, seg % 60)),
    ], [("Carpetes", "", ["%s  (%d copiats, %d amb logo)" % (x["path"], x["copiats"], x["logo"]) for x in fetes]),
        ("Errors", "", resum_errors or None)])
    return {"fetes": fetes}


# ---------------------------------------------------------------------------
#  Ignorar (que no te les torni a proposar)
# ---------------------------------------------------------------------------
def ignora(claus, treu=False):
    with config._bloq:
        act = list(config.carrega().get("ignorades") or [])
        if treu:
            act = [k for k in act if k not in set(claus)] if claus else []
        else:
            ja = set(act)
            act += [k for k in claus if k not in ja]
        config.actualitza({"ignorades": act})
    return len(act)


def nom_suggerit(dia_iso):
    d = dt.date.fromisoformat(dia_iso)
    return d.strftime("%Y-%m-%d ")


def es_nom_carpeta(nom):
    return bool(re.match(r"^\d{4}-\d{2}\b", nom or ""))
