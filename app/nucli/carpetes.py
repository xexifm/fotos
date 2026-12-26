# -*- coding: utf-8 -*-
"""
Les carpetes de la biblioteca.

ESTRUCTURA NOVA (la que fa el programa en importar):
    2026-06 London\\                 les fotos AMB logo (despres hi fas la tria)
    2026-06 London\\TOTES\\          totes les fotos SENSE logo (+ RAW i videos)

ESTRUCTURA ANTIGA (la dels .bat):
    2026-06 London\\                 la tria, sense logo
    2026-06 London\\+ XEXIFM\\       la tria amb logo
    2026-06 London\\TOTES\\          totes (no sempre hi era)

Passar a la nova (pla() -> l'usuari ho mira -> aplica()):
  - les de "+ XEXIFM" pugen a la carpeta;
  - les de la tria sense logo van a TOTES; si TOTES ja en tenia una copia
    identica (es comprova byte a byte), la de sobre va a la paperera;
  - les de la tria que no tenien logo, se'l posen;
  - "+ XEXIFM" buida, fora. Les altres subcarpetes (Analogiques...) no es toquen.

TRIAR (des del 8/12/2026): importar nomes copia a TOTES. A la finestra marques
quines vols a la carpeta (nomes son marques, les pots desfer; es desen a
tries.json) i en acceptar-ho aplica_tria() posa el logo a les noves i envia a la
paperera les que treus (l'original sempre es queda a TOTES).
"""
import datetime as dt
import filecmp
import os
import re
import shutil
import threading

from . import config, fitxers, marca, miniatures, sistema
from .feines import escriu_report


def _noms(c):
    return (c["estructura"].get("totes") or "TOTES", c["estructura"].get("sufix") or "",
            c["estructura"].get("antiga") or "+ XEXIFM")


def _es_foto(x):
    return x["tipus"] in ("foto", "imatge")


def descriu(nom, fx, c):
    """L'estat d'una carpeta a partir dels seus fitxers (de fitxers.index_biblioteca)."""
    totes, sufix, antiga = _noms(c)
    arrel, logo, orig, sub_antiga, sub_totes, altres = [], [], [], [], [], {}
    for x in fx:
        parts = x["rel"].split(os.sep)
        if len(parts) == 2:
            arrel.append(x)
            (logo if fitxers.es_amb_logo(x["nom"], sufix) else orig).append(x)
        elif parts[1] == antiga:
            sub_antiga.append(x)
        elif parts[1] == totes:
            sub_totes.append(x)
        else:
            altres[parts[1]] = altres.get(parts[1], 0) + 1
    no_tocar = config.coincideix(nom, c["carpetes"].get("no_tocar") or []) or nom == c["carpetes"].get("sense_classificar")
    orig_logo = [x for x in orig if os.path.splitext(x["nom"])[1].lower() in config.EXT_LOGO]
    if no_tocar:
        estat = "no_tocar"
    elif sub_antiga:
        estat = "antiga"
    elif orig_logo:
        estat = "sense_logo"
    elif logo or sub_totes:
        estat = "nova"
    else:
        estat = "buida"
    dates = sorted(dt.datetime.fromtimestamp(x["mtime"]) for x in fx if x["tipus"] in ("foto", "raw", "video"))
    m = re.match(r"^(\d{4})-(\d{2})", nom)
    portada = next((x["path"] for x in logo), "") or next((x["path"] for x in orig_logo), "") or \
        next((x["path"] for x in sub_antiga if _es_foto(x)), "") or next((x["path"] for x in sub_totes if _es_foto(x)), "")
    # per ordenar: la data de la carpeta (la del nom si en te dia; si no, la primera foto si es d'aquell mes)
    des = dates[0].date().isoformat() if dates else ""
    md = re.match(r"^(\d{4}-\d{2}-\d{2})\b", nom)
    dia = md.group(1) if md else des if m and des.startswith(nom[:7]) else nom[:7] + "-00" if m else ""
    ordre = dia + " " + nom.lower()
    return {
        "nom": nom, "estat": estat, "ordre": ordre, "any": int(m.group(1)) if m else None, "mes": int(m.group(2)) if m else None,
        "n_logo": len(logo), "n_orig": len(orig), "n_antiga": len(sub_antiga),
        "n_totes": sum(1 for x in sub_totes if _es_foto(x)), "n_raw": sum(1 for x in fx if x["tipus"] == "raw"),
        "n_video": sum(1 for x in fx if x["tipus"] == "video"), "n": len(fx),
        "te_totes": bool(sub_totes), "altres": sorted(altres),
        "des": dates[0].date().isoformat() if dates else "", "fins": dates[-1].date().isoformat() if dates else "",
        "mida": sum(x["mida"] for x in fx),
        "portada": miniatures.url(portada),
    }


def una(nom):
    """L'estat d'UNA carpeta, llegint nomes aquella (molt mes rapid que llista())."""
    c = config.carrega()
    bib = config.biblioteca(c)
    path = os.path.join(bib, nom)
    if not os.path.isdir(path):
        return None
    fx = fitxers.recorre(path, c["carpetes"].get("ignora") or [])
    for x in fx:
        x["rel"] = os.path.join(nom, x["rel"])
    return descriu(nom, fx, c)


def llista(f):
    c = config.carrega()
    f.say("== Llegint la biblioteca")
    idx = fitxers.index_biblioteca(c, f)
    ign = c["carpetes"].get("ignora") or []
    noms = set(k for k in idx["carpetes"] if k)
    try:
        for e in os.scandir(idx["arrel"]):
            if e.is_dir() and not config.coincideix(e.name, ign) and not e.name.startswith(("$", ".")) \
                    and e.name != "System Volume Information":
                noms.add(e.name)
    except OSError:
        pass
    carpetes = [descriu(n, idx["carpetes"].get(n, []), c) for n in noms]
    carpetes.sort(key=lambda x: x["ordre"], reverse=True)          # per data (la mes recent primer)
    carpetes.sort(key=lambda x: x["any"] is None)        # les que no son d'un any (Sense classificar...), al final
    n_estat = {}
    for x in carpetes:
        n_estat[x["estat"]] = n_estat.get(x["estat"], 0) + 1
    f.say("OK %d carpetes" % len(carpetes))
    return {"biblioteca": idx["arrel"], "carpetes": carpetes, "estats": n_estat,
            "n_fitxers": idx["n"], "n_arrel": len(idx["carpetes"].get("", []))}


# ---------------------------------------------------------------------------
#  El dia al nom: "2026-09 Catalunya nord" -> "2026-09-11 Catalunya nord" (el primer
#  dia de les fotos), perque al Windows quedin ordenades encara que n'hi hagi moltes
#  el mateix mes. Primer el pla (pla_noms), l'usuari el mira, i despres reanomena().
# ---------------------------------------------------------------------------
_RE_SENSE_DIA = re.compile(r"^(\d{4})-(\d{2})(?!-\d)(\b.*)$")


def pla_noms(f):
    c = config.carrega()
    bib = config.biblioteca(c)
    tall = int(c["importar"].get("tall_hora", 6) or 0)
    sc = c["carpetes"].get("sense_classificar")
    no_tocar = c["carpetes"].get("no_tocar") or []
    totes, _sufix, antiga = _noms(c)
    idx = fitxers.index_biblioteca(c, f)
    noms = sorted([n for n in idx["carpetes"] if n and _RE_SENSE_DIA.match(n) and n != sc and not config.coincideix(n, no_tocar)],
                  reverse=True)
    existents = {n.lower() for n in idx["carpetes"]}
    try:
        existents |= {e.name.lower() for e in os.scandir(bib) if e.is_dir()}
    except OSError:
        pass
    out, sense = [], []
    for i, nom in enumerate(noms):
        f.comprova()
        f.progres(i, len(noms), nom)
        # nomes les de la carpeta, TOTES i la d'abans (no Analogiques i altres: els escanejos tenen una altra data)
        fx = [dict(x) for x in idx["carpetes"][nom] if x["tipus"] in ("foto", "imatge", "raw", "video")
              and (len(x["rel"].split(os.sep)) == 2 or x["rel"].split(os.sep)[1] in (totes, antiga))]
        fitxers.posa_dates(fx)
        m = _RE_SENSE_DIA.match(nom)
        mes = "%s-%s" % (m.group(1), m.group(2))
        dies = sorted({fitxers.dia_de(x["data"], tall).isoformat() for x in fx})
        del_mes = [d for d in dies if d.startswith(mes)]
        if not del_mes:
            sense.append({"nom": nom, "motiu": "cap foto d'aquest mes" if dies else "no hi ha fotos"})
            continue
        nou = del_mes[0] + m.group(3)
        abans = sum(1 for x in fx if fitxers.dia_de(x["data"], tall).isoformat() < del_mes[0])
        x = {"nom": nom, "nou": nou, "dies": [del_mes[0], dies[-1]], "abans": abans,
             "portada": miniatures.url(next((y["path"] for y in idx["carpetes"][nom] if _es_foto(y)), ""))}
        if nou.lower() in existents:
            x["conflicte"] = "ja hi ha una carpeta amb aquest nom"
        out.append(x)
    fitxers.desa_cau()
    f.say("OK %d carpetes a les que es pot posar el dia%s" % (len(out), (", %d sense" % len(sense)) if sense else ""))
    return {"carpetes": out, "sense": sense}


def reanomena(f, canvis):
    """canvis: [[nom, nou], ...]. Reanomena les carpetes (i les marques de la tria,
       les dates que ja se saben i, ara o a la propera copia, la copia de seguretat)."""
    from . import exportar
    c = config.carrega()
    bib = config.biblioteca(c)
    if not exportar._una_copia.acquire(blocking=False):
        raise RuntimeError("Hi ha una copia de seguretat en marxa: espera que acabi per reanomenar carpetes.")
    fets, errors = [], []
    f.parcial = {"fetes": fets, "errors": errors}
    try:
        for i, (nom, nou) in enumerate(canvis):
            f.comprova()
            f.progres(i, len(canvis), nom)
            nou = (nou or "").strip()
            vell_p, nou_p = os.path.join(bib, nom), os.path.join(bib, nou)
            no_tocar, ign = c["carpetes"].get("no_tocar") or [], c["carpetes"].get("ignora") or []
            err = fitxers.nom_valid(nou) or \
                ("es de les que el programa no toca" if config.coincideix(nom, no_tocar) else "") or \
                ("aquest nom es d'una carpeta que el programa no llegeix" if config.coincideix(nou, ign) or config.coincideix(nou, no_tocar) else "")
            if err:
                errors.append([nom, err]); continue
            if not os.path.isdir(vell_p):
                errors.append([nom, "no la trobo"]); continue
            if os.path.exists(nou_p) and nom.lower() != nou.lower():      # (nomes majuscules: es la mateixa)
                errors.append([nom, "ja hi ha una carpeta %s" % nou]); continue
            try:
                fitxers.canvia_lloc(vell_p, nou_p)
            except OSError as e:
                errors.append([nom, "%s (potser la tens oberta en una finestra?)" % e])
                f.say("   !! %s: %s" % (nom, e))
                continue
            f.say("   %s -> %s" % (nom, nou))
            fets.append([nom, nou])
            fitxers.mou_cau(vell_p, nou_p)
            _mou_tria(nom, nou, vell_p, nou_p)
    finally:
        try:
            if fets:
                exportar.apunta_renoms(fets)
        finally:
            exportar._una_copia.release()
    f.say("")
    f.say("OK %d carpetes reanomenades%s" % (len(fets), (", %d no" % len(errors)) if errors else ""))
    return {"fetes": fets, "errors": errors}


def mou_marques(nom, desti, mapa, tretes=()):
    """Unes fotos han passat de la carpeta 'nom' a 'desti' (organitza.py): les marques de la tria
       que encara no s'havien acceptat hi van amb elles. mapa: {ruta d'abans: ruta d'ara}."""
    fora = set(tretes)
    with _bloq_tries:
        p = config.ruta_dades("tries.json")
        t = config.llegeix_json(p, {}, estricte=True) or {}
        d = t.get(nom)
        if not d:
            return
        a = t.get(desti) or {}
        for k, clau in (("canvis", lambda x: x[0]), ("vistes", lambda x: x)):
            tots = d.get(k) or []
            d[k] = [x for x in tots if clau(x) not in mapa and clau(x) not in fora]
            a[k] = (a.get(k) or []) + [[mapa[x[0]], x[1]] if k == "canvis" else mapa[x] for x in tots if clau(x) in mapa]
        if d.get("pos") in mapa or d.get("pos") in fora:
            d["pos"] = ""
        for n, x in ((nom, d), (desti, a)):
            if x.get("canvis") or x.get("vistes"):
                t[n] = x
            else:
                t.pop(n, None)
        config.escriu_json(p, t)


def _mou_tria(nom, nou, vell_p, nou_p):
    """Les marques de la tria van per carpeta i per ruta: a la carpeta nova."""
    pre_v, pre_n = vell_p.rstrip("\\/") + os.sep, nou_p.rstrip("\\/") + os.sep
    mou = lambda k: pre_n + k[len(pre_v):] if isinstance(k, str) and k.startswith(pre_v) else k
    with _bloq_tries:
        p = config.ruta_dades("tries.json")
        t = config.llegeix_json(p, {}, estricte=True) or {}
        if nom not in t:
            return
        d = t.pop(nom)
        d["canvis"] = [[mou(k), v] for k, v in d.get("canvis") or []]
        d["vistes"] = [mou(k) for k in d.get("vistes") or []]
        if d.get("pos"):
            d["pos"] = mou(d["pos"])
        t[nou] = d
        config.escriu_json(p, t)


# ---------------------------------------------------------------------------
#  Paperera: la de Windows si el disc en te; si no (targetes, alguns USB), una
#  carpeta _per_esborrar a la biblioteca, que esborres tu quan vulguis.
# ---------------------------------------------------------------------------
def a_la_paperera(path, c=None):
    c = c or config.carrega()
    if sistema.ES_WIN and config.tipus_unitat(path) == 3:
        sistema.a_la_paperera(path)
        return "paperera"
    bib = config.biblioteca(c)
    try:
        rel = os.path.relpath(path, bib)
        if rel.startswith(".."):
            raise ValueError
    except ValueError:
        rel = os.path.basename(path)
    desti = os.path.join(bib, "_per_esborrar", rel)
    os.makedirs(os.path.dirname(desti), exist_ok=True)
    if os.path.exists(desti):
        base, ext = os.path.splitext(desti)
        i = 2
        while os.path.exists("%s (%d)%s" % (base, i, ext)):
            i += 1
        desti = "%s (%d)%s" % (base, i, ext)
    shutil.move(path, desti)
    return "per_esborrar"


def a_la_paperera_varies(paths, c=None):
    """Com a_la_paperera, pero d'un sol cop (a Windows, una sola crida per a totes).
       Torna (enviades, on, errors[(nom, motiu)])."""
    c = c or config.carrega()
    paths = [p for p in paths if os.path.isfile(p)]
    if not paths:
        return [], "", []
    if sistema.ES_WIN and config.tipus_unitat(paths[0]) == 3:
        fetes = sistema.a_la_paperera_varies(paths)
        errs = [(os.path.basename(p), "no s'ha pogut enviar a la paperera") for p in paths if p not in fetes]
        return fetes, "paperera", errs
    fetes, on, errs = [], "", []
    for p in paths:
        try:
            on = a_la_paperera(p, c)
            fetes.append(p)
        except Exception as e:
            errs.append((os.path.basename(p), str(e)))
    return fetes, on, errs


def _mou(o, d):
    os.makedirs(os.path.dirname(d), exist_ok=True)
    if os.path.exists(d):
        raise OSError("ja hi ha %s" % d)
    os.replace(o, d) if os.path.splitdrive(o)[0] == os.path.splitdrive(d)[0] else shutil.move(o, d)


# ---------------------------------------------------------------------------
#  Passar a l'estructura nova
# ---------------------------------------------------------------------------
def pla_carpeta(path, c):
    """Que caldria fer per passar una carpeta a l'estructura nova. Nomes mira."""
    totes, sufix, antiga = _noms(c)
    dir_ant = os.path.join(path, antiga)
    dir_tot = os.path.join(path, totes)
    ops = []

    def fitxers_de(d):
        try:
            return sorted([e for e in os.scandir(d) if e.is_file() and fitxers.tipus_de(os.path.splitext(e.name)[1])],
                          key=lambda e: e.name.lower())
        except OSError:
            return []
    arrel = fitxers_de(path)
    noms_arrel = {e.name.lower(): e for e in arrel}
    ants = fitxers_de(dir_ant)
    noms_ant = {e.name.lower() for e in ants}
    tots = {e.name.lower(): e for e in fitxers_de(dir_tot)}
    for e in ants:
        if e.name.lower() in noms_arrel:
            a = noms_arrel[e.name.lower()]
            ops.append({"op": "duplicat_logo", "de": e.path, "igual": a.path} if a.stat().st_size == e.stat().st_size
                       else {"op": "conflicte", "de": e.path, "motiu": "ja n'hi ha una amb el mateix nom a la carpeta"})
        else:
            ops.append({"op": "puja", "de": e.path, "a": os.path.join(path, e.name)})
    for e in arrel:
        if fitxers.es_amb_logo(e.name, sufix):
            continue
        ext = os.path.splitext(e.name)[1].lower()
        amb_logo = marca.nom_amb_logo(e.name, sufix)
        te_logo = amb_logo.lower() in noms_ant or amb_logo.lower() in noms_arrel
        if e.name.lower() in tots:
            t = tots[e.name.lower()]
            if t.stat().st_size == e.stat().st_size:
                ops.append({"op": "duplicat", "de": e.path, "igual": t.path})
            else:
                base, x = os.path.splitext(e.name)
                ops.append({"op": "a_totes", "de": e.path, "a": os.path.join(dir_tot, base + "_2" + x)})
            font = t.path if t.stat().st_size == e.stat().st_size else os.path.join(dir_tot, os.path.splitext(e.name)[0] + "_2" + ext)
        else:
            ops.append({"op": "a_totes", "de": e.path, "a": os.path.join(dir_tot, e.name)})
            font = os.path.join(dir_tot, e.name)
        if ext in config.EXT_LOGO and not te_logo:
            ops.append({"op": "logo", "de": font, "a": os.path.join(path, amb_logo)})
    if os.path.isdir(dir_ant):
        ops.append({"op": "treu_antiga", "de": dir_ant})
    return ops


def pla(f, noms=None):
    c = config.carrega()
    bib = config.biblioteca(c)
    l = llista(f)
    triables = [x for x in l["carpetes"] if x["estat"] in ("antiga", "sense_logo")]
    if noms:
        triables = [x for x in triables if x["nom"] in noms]
    out = []
    for x in triables:
        f.comprova()
        ops = pla_carpeta(os.path.join(bib, x["nom"]), c)
        if not ops:
            continue
        cnt = {}
        for o in ops:
            cnt[o["op"]] = cnt.get(o["op"], 0) + 1
        out.append({"nom": x["nom"], "estat": x["estat"], "portada": x["portada"], "comptes": cnt,
                    "te_totes": x["te_totes"], "altres": x["altres"],
                    "conflictes": [os.path.basename(o["de"]) + ": " + o["motiu"] for o in ops if o["op"] == "conflicte"]})
    f.say("OK %d carpetes per passar a l'estructura nova" % len(out))
    return {"carpetes": out, "noms": {"totes": c["estructura"]["totes"], "antiga": c["estructura"]["antiga"],
                                      "sufix": c["estructura"]["sufix"]}}


def aplica(f, noms):
    """Passa les carpetes 'noms' a l'estructura nova."""
    c = config.carrega()
    bib = config.biblioteca(c)
    m = marca.opcions(c)
    fetes = []
    f.parcial = {"fetes": fetes}
    for i, nom in enumerate(noms):
        f.comprova()
        path = os.path.join(bib, nom)
        if not os.path.isdir(path):
            continue
        ops = pla_carpeta(path, c)
        f.say("")
        f.say("== %s" % nom)
        f.progres(i, len(noms), nom)
        R = {"nom": nom, "pujades": 0, "a_totes": 0, "duplicats": 0, "logo": 0, "errors": [], "paperera": ""}
        logos = []
        for o in ops:
            try:
                if o["op"] == "puja":
                    _mou(o["de"], o["a"])
                    R["pujades"] += 1
                elif o["op"] == "a_totes":
                    _mou(o["de"], o["a"])
                    R["a_totes"] += 1
                elif o["op"] == "duplicat":
                    if filecmp.cmp(o["de"], o["igual"], shallow=False):
                        R["paperera"] = a_la_paperera(o["de"], c)
                        R["duplicats"] += 1
                    else:            # mateixa mida pero no iguals: no s'esborra res, va a TOTES amb un altre nom
                        base, x = os.path.splitext(o["igual"])
                        d = base + "_2" + x
                        _mou(o["de"], d)
                        R["a_totes"] += 1
                        f.say("   %s no era identica a la de TOTES: la guardo com a %s" % (os.path.basename(o["de"]), os.path.basename(d)))
                elif o["op"] == "duplicat_logo":
                    if filecmp.cmp(o["de"], o["igual"], shallow=False):
                        R["paperera"] = a_la_paperera(o["de"], c)
                        R["duplicats"] += 1
                    else:
                        R["errors"].append([os.path.basename(o["de"]), "a la carpeta n'hi ha una de diferent amb el mateix nom"])
                elif o["op"] == "logo":
                    logos.append((o["de"], o["a"]))
                elif o["op"] == "conflicte":
                    R["errors"].append([os.path.basename(o["de"]), o["motiu"]])
            except Exception as e:
                R["errors"].append([os.path.basename(o.get("de", "")), str(e)])
                f.say("   !! %s: %s" % (os.path.basename(o.get("de", "")), e))
        if logos:
            fe, _ja, errs = marca.en_lot(f, [(a, b) for a, b in logos if os.path.exists(a)], m, "Posant el logo (%s)" % nom)
            R["logo"] = fe
            R["errors"] += [list(x) for x in errs]
        dir_ant = os.path.join(path, c["estructura"]["antiga"])
        if os.path.isdir(dir_ant):
            try:
                os.rmdir(dir_ant)
            except OSError:
                resta = os.listdir(dir_ant)
                f.say("   %s no ha quedat buida (%d fitxers): no la toco." % (c["estructura"]["antiga"], len(resta)))
        f.say("OK %s: %d pujades, %d a TOTES, %d duplicades fora, %d logos" % (nom, R["pujades"], R["a_totes"], R["duplicats"], R["logo"]))
        fetes.append(R)
    escriu_report(f, "Estructura nova", [("Carpetes", len(fetes)),
                                        ("Duplicades fora", sum(x["duplicats"] for x in fetes)),
                                        ("Errors", sum(len(x["errors"]) for x in fetes))],
                  [("Carpetes", "", ["%s: %d pujades, %d a TOTES, %d duplicades a la paperera, %d logos"
                                     % (x["nom"], x["pujades"], x["a_totes"], x["duplicats"], x["logo"]) for x in fetes])])
    return {"fetes": fetes}


# ---------------------------------------------------------------------------
#  Una carpeta per dins: triar
# ---------------------------------------------------------------------------
def fotos(nom):
    """Les fotos d'una carpeta: les de dalt (amb logo) i les de TOTES."""
    c = config.carrega()
    bib = config.biblioteca(c)
    totes, sufix, antiga = _noms(c)
    path = os.path.join(bib, nom)
    if not os.path.isdir(path):
        raise RuntimeError("No trobo la carpeta %s" % nom)

    def llegeix(d):
        out = []
        try:
            for e in os.scandir(d):
                if e.is_file() and os.path.splitext(e.name)[1].lower() in config.EXT_LOGO:
                    st = e.stat()
                    out.append({"path": e.path, "nom": e.name, "mida": st.st_size, "mtime": st.st_mtime})
        except OSError:
            pass
        out.sort(key=lambda x: (x["mtime"], x["nom"]))
        return out
    dalt = llegeix(path)
    baix = llegeix(os.path.join(path, totes))
    sl = len(sufix)
    per_base = {}                     # base (sense sufix) -> la de dalt; la que te logo mana
    for x in dalt:
        x["logo"] = fitxers.es_amb_logo(x["nom"], sufix)
        x["base"] = os.path.splitext(x["nom"])[0][:-sl] if (x["logo"] and sl) else os.path.splitext(x["nom"])[0]
        x["mini"], x["gran"], x["real"] = miniatures.url(x["path"], "p"), miniatures.url(x["path"], "g"), miniatures.url(x["path"], "o")
        x["hora"] = dt.datetime.fromtimestamp(x["mtime"]).strftime("%d/%m %H:%M")
        if x["logo"] or x["base"].lower() not in per_base:
            per_base[x["base"].lower()] = x
    de_totes = {}
    for x in baix:
        b = os.path.splitext(x["nom"])[0]
        x["base"] = b
        d = per_base.get(b.lower())
        x["a_dalt"] = bool(d)
        x["dalt_path"] = d["path"] if d else ""          # la de dalt (amb logo) que li correspon
        de_totes.setdefault(b.lower(), x["path"])
        x["mini"], x["gran"], x["real"] = miniatures.url(x["path"], "p"), miniatures.url(x["path"], "g"), miniatures.url(x["path"], "o")
        x["hora"] = dt.datetime.fromtimestamp(x["mtime"]).strftime("%d/%m %H:%M")
    for x in dalt:
        x["totes_path"] = de_totes.get(x["base"].lower(), "")   # l'original a TOTES
    l = descriu(nom, [dict(x, rel=os.path.relpath(x["path"], bib), tipus=fitxers.tipus_de(os.path.splitext(x["nom"])[1]))
                      for x in dalt + baix], c)
    # els RAW i els videos: no es trien, pero es diu que hi son. 'altres': els que no tenen cap foto que
    # es digui igual (videos, RAW sense JPG): per moure'ls de carpeta (organitza.py) s'han de veure
    sc = nom.lower() == (c["carpetes"].get("sense_classificar") or "").lower()
    n_raw, n_video, altres = 0, 0, []
    amb_foto = set(de_totes) | ({x["base"].lower() for x in dalt} if sc else set())
    try:
        for e in os.scandir(path if sc else os.path.join(path, totes)):
            t = fitxers.tipus_de(os.path.splitext(e.name)[1])
            if t not in ("raw", "video") or not e.is_file():
                continue
            n_raw, n_video = n_raw + (t == "raw"), n_video + (t == "video")
            if os.path.splitext(e.name)[0].lower() not in amb_foto:
                st = e.stat()
                altres.append({"path": e.path, "nom": e.name, "mida": st.st_size, "mtime": st.st_mtime, "tipus": t,
                               "hora": dt.datetime.fromtimestamp(st.st_mtime).strftime("%d/%m %H:%M")})
    except OSError:
        pass
    altres.sort(key=lambda x: (x["mtime"], x["nom"]))
    return {"nom": nom, "path": path, "dalt": dalt, "totes": baix, "nom_totes": totes, "estat": l["estat"],
            "n_raw": n_raw, "n_video": n_video, "raw_sols": sum(1 for x in altres if x["tipus"] == "raw"),
            "altres": altres, "sense_classificar": sc,
            "antiga": os.path.isdir(os.path.join(path, antiga))}


def aplica_tria(f, nom, posa=None, treu=None):
    """Accepta la tria que s'ha fet a la finestra (fins ara nomes eren marques).
       treu: fotos de dalt (amb logo) que ja no vols -> paperera (l'original es queda a TOTES).
       posa: fotos de TOTES que vols a la carpeta -> se'ls posa el logo i van a dalt.
       Tot es pot desfer: el que treus ho tornes a posar des de TOTES."""
    posa, treu = list(posa or []), list(treu or [])
    c = config.carrega()
    bib = config.biblioteca(c)
    totes, sufix, _a = _noms(c)
    path = os.path.join(bib, nom)
    if not os.path.isdir(path):
        raise RuntimeError("No trobo la carpeta %s" % nom)
    dalt_n = os.path.normcase(os.path.abspath(path))
    totes_n = os.path.normcase(os.path.abspath(os.path.join(path, totes)))
    m = marca.opcions(c)
    if posa:
        marca.logo(m["fitxer"])          # si no troba el logo, que peti ARA (abans de treure res)
    fora, on, errs = [], "", []
    if treu:
        f.say("== Traient %d fotos de la carpeta" % len(treu))
        f.progres(text="Traient fotos")
        bones = []
        for p in treu:
            if os.path.dirname(os.path.normcase(os.path.abspath(p))) != dalt_n:
                f.say("   !! %s no es de la carpeta: no la toco" % p)
            else:
                bones.append(p)
        f.comprova()
        fora, on, errs = a_la_paperera_varies(bones, c)    # una que no es pot treure no atura la resta
        for n, e in errs:
            f.say("   !! %s: %s" % (n, e))
    parelles, noves = [], 0
    if posa:
        f.say("== Posant %d fotos a la carpeta, amb el logo" % len(posa))
        for p in posa:
            if os.path.dirname(os.path.normcase(os.path.abspath(p))) != totes_n:
                f.say("   !! %s no es de %s: no la toco" % (p, totes))
                continue
            parelles.append((p, os.path.join(path, marca.nom_amb_logo(os.path.basename(p), sufix))))
        noves, _ja, e2 = marca.en_lot(f, parelles, m, "Posant el logo")
        errs += e2
    posades = [d for _o, d in parelles if os.path.exists(d)]
    f.say("OK %s: %d a la carpeta amb el logo, %d fora (%s)" % (
        nom, len(posades), len(fora), "a la paperera" if on == "paperera" else "a _per_esborrar" if on else "-"))
    escriu_report(f, "Tria de %s" % nom, [("Posades amb logo", len(posades)), ("Tretes", len(fora)), ("Errors", len(errs))],
                  [("Errors", "", ["%s: %s" % e for e in errs] or None)])
    return {"posades": posades, "tretes": fora, "noves": noves, "errors": errs, "on": on,
            "per_esborrar": os.path.join(bib, "_per_esborrar")}


# ---------------------------------------------------------------------------
#  Les marques de la tria (el que encara no s'ha acceptat), les fotos que ja has
#  mirat i on eres. Es desen a <dades>\\tries.json: sobreviuen a tancar el programa.
# ---------------------------------------------------------------------------
_bloq_tries = threading.Lock()


def llegeix_tria(nom):
    with _bloq_tries:
        t = config.llegeix_json(config.ruta_dades("tries.json"), {}) or {}
    return t.get(nom) or {}


def tries_a_mitges():
    """{carpeta: quants canvis hi ha marcats sense acceptar} (per a Inici i Carpetes)."""
    with _bloq_tries:
        t = config.llegeix_json(config.ruta_dades("tries.json"), {}) or {}
    return {nom: len(d.get("canvis") or []) for nom, d in t.items() if isinstance(d, dict) and d.get("canvis")}


def desa_tria(nom, dades):
    """dades: {canvis: [[clau, bool]], vistes: [clau], pos: clau}. Buit = s'esborra."""
    with _bloq_tries:
        p = config.ruta_dades("tries.json")
        t = config.llegeix_json(p, {}, estricte=True) or {}
        d = {k: v for k, v in (dades or {}).items() if k in ("canvis", "vistes", "pos") and v}
        if d:
            t[nom] = d
        else:
            t.pop(nom, None)
        config.escriu_json(p, t)
    return True


def logo_solta(f, carpeta, desti=None):
    """El que feia arrossegar una carpeta damunt del Marca aigua.bat: posa el logo a
       les fotos d'aquella carpeta (no a les subcarpetes) i les deixa a 'desti'
       (per defecte, la subcarpeta de la configuracio: "+ XEXIFM")."""
    c = config.carrega()
    m = marca.opcions(c)
    sufix = c["estructura"]["sufix"] or ""
    if not os.path.isdir(carpeta):
        raise RuntimeError("No trobo la carpeta %s" % carpeta)
    desti = desti or os.path.join(carpeta, c["marca"].get("solta") or "+ XEXIFM")
    parelles = []
    for e in sorted(os.scandir(carpeta), key=lambda e: e.name.lower()):
        if e.is_file() and os.path.splitext(e.name)[1].lower() in config.EXT_LOGO and not fitxers.es_amb_logo(e.name, sufix):
            parelles.append((e.path, os.path.join(desti, marca.nom_amb_logo(e.name, sufix))))
    if not parelles:
        raise RuntimeError("A %s no hi ha fotos (les de les subcarpetes no es miren)." % carpeta)
    f.say("== %s -> %s" % (carpeta, desti))
    fe, ja, errs = marca.en_lot(f, parelles, m)
    f.say("OK %d fetes, %d ja hi eren, %d errors" % (fe, ja, len(errs)))
    escriu_report(f, "Logo a una carpeta", [("Carpeta", carpeta), ("Fetes", fe), ("Ja hi eren", ja), ("Errors", len(errs))],
                  [("Errors", "", ["%s: %s" % e for e in errs] or None)])
    return {"carpeta": carpeta, "desti": desti, "fetes": fe, "ja": ja, "errors": errs,
            "mini": miniatures.url(next((d for _o, d in parelles if os.path.exists(d)), ""))}
