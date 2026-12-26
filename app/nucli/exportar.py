# -*- coding: utf-8 -*-
"""
EXPORTAR i COPIA DE SEGURETAT.

exporta(): les fotos triades d'una carpeta (les de dalt, amb el logo) en petit,
    per compartir-les (WhatsApp, Instagram, un correu...). Van a
    <carpeta d'exportar>\\<nom de la carpeta>\\ (per defecte Imatges\\Fotos per
    compartir) i, si es vol, tambe en un .zip. La biblioteca no es toca.

copia_seguretat(): copia la biblioteca a un altre disc. Nomes copia el que es
    nou o ha canviat (nom + mida + data), aixi que la primera vegada triga i les
    altres no. A la copia MAI s'esborra res: si un fitxer ha canviat, la versio
    vella de la copia es guarda a <desti>\\_versions_anteriors\\. Es pot aturar i
    continuar quan vulguis (el que ja hi es, no es torna a copiar).
"""
import datetime as dt
import os
import shutil
import threading
import time
import zipfile

from . import config, fitxers, importar
from .feines import escriu_report


# ---------------------------------------------------------------------------
#  Exportar per compartir
# ---------------------------------------------------------------------------
def carpeta_exportar(c=None):
    c = c or config.carrega()
    d = (c["exportar"].get("carpeta") or "").strip()
    if d:
        return d
    base = os.environ.get("USERPROFILE") or os.path.expanduser("~")
    imatges = os.path.join(base, "Pictures")
    return os.path.join(imatges if os.path.isdir(imatges) else base, "Fotos per compartir")


def redueix(origen, desti, costat, qualitat):
    """Una copia en petit (girada com toca, amb l'EXIF i la mateixa data)."""
    from PIL import Image, ImageOps
    with Image.open(origen) as im:
        if costat:
            try:
                im.draft("RGB", (costat, costat))
            except Exception:
                pass
        exif = im.getexif()
        icc = im.info.get("icc_profile")
        g = ImageOps.exif_transpose(im)
        if g.mode != "RGB":
            g = g.convert("RGB")
        if costat:
            g.thumbnail((costat, costat), Image.LANCZOS)
    exif[0x0112] = 1
    for t in (0x0201, 0x0202):
        exif.pop(t, None)
    kw = {"quality": int(qualitat), "exif": exif.tobytes()}
    if icc:
        kw["icc_profile"] = icc
    tmp = desti + ".part"
    try:
        g.save(tmp, "JPEG", **kw)
        os.replace(tmp, desti)
    except Exception:
        try:
            os.remove(tmp)
        except OSError:
            pass
        raise
    st = os.stat(origen)
    os.utime(desti, (st.st_atime, st.st_mtime))


def exporta(f, nom, costat=None, qualitat=None, zip=None, carpeta=None):
    from concurrent.futures import ThreadPoolExecutor
    c = config.carrega()
    e = c["exportar"]
    costat = int(e.get("costat", 2048) if costat is None else costat)
    qualitat = int(e.get("qualitat", 85) if qualitat is None else qualitat)
    fer_zip = bool(e.get("zip") if zip is None else zip)
    bib = config.biblioteca(c)
    path = os.path.join(bib, nom)
    sufix = c["estructura"].get("sufix") or ""
    if not os.path.isdir(path):
        raise RuntimeError("No trobo la carpeta %s" % nom)
    fotos = sorted([x.path for x in os.scandir(path) if x.is_file() and os.path.splitext(x.name)[1].lower() in config.EXT_LOGO],
                   key=lambda p: (os.path.getmtime(p), p.lower()))
    amb_logo = [p for p in fotos if fitxers.es_amb_logo(os.path.basename(p), sufix)]
    fotos = amb_logo or fotos
    if not fotos:
        raise RuntimeError("A %s no hi ha cap foto triada (les de dalt). Fes primer la tria." % nom)
    base = carpeta or carpeta_exportar(c)
    desti = os.path.join(base, nom)
    os.makedirs(desti, exist_ok=True)
    f.say("== %d fotos de %s -> %s (%s, qualitat %d)" % (len(fotos), nom, desti,
                                                       ("%d px" % costat) if costat else "mida original", qualitat))
    fetes, errs = [], []
    n = 0
    with ThreadPoolExecutor(max_workers=max(1, min(4, os.cpu_count() or 2))) as ex:
        futurs = {}
        pendents = list(fotos)
        while pendents or futurs:
            while pendents and len(futurs) < 8:
                p = pendents.pop(0)
                d = os.path.join(desti, os.path.splitext(os.path.basename(p))[0] + ".jpg")
                futurs[ex.submit(redueix, p, d, costat, qualitat)] = (p, d)
            fet = next(iter(futurs))
            p, d = futurs.pop(fet)
            n += 1
            try:
                fet.result()
                fetes.append(d)
            except Exception as err:
                errs.append((os.path.basename(p), str(err)))
                f.say("   !! %s: %s" % (os.path.basename(p), err))
            f.progres(n, len(fotos), "Exportant %d de %d" % (n, len(fotos)))
            if f.aturant:
                for x in futurs:
                    x.cancel()
                pendents = []
                f.comprova()
    zp = ""
    if fer_zip and fetes:
        zp = desti + ".zip"
        f.progres(text="Fent el zip")
        with zipfile.ZipFile(zp + ".part", "w", zipfile.ZIP_STORED) as z:      # els JPEG no es comprimeixen mes
            for d in fetes:
                z.write(d, os.path.join(nom, os.path.basename(d)))
        os.replace(zp + ".part", zp)
    # d'una altra vegada, que ara ja no son a la tria: no s'esborren, pero es diu
    ara = {os.path.normcase(d) for d in fetes} | {os.path.normcase(os.path.join(desti, os.path.splitext(n)[0] + ".jpg")) for n, _e in errs}
    velles = [x.name for x in os.scandir(desti) if x.is_file() and x.name.lower().endswith(".jpg")
              and os.path.normcase(x.path) not in ara and (not sufix or fitxers.es_amb_logo(x.name, sufix))]
    if velles:
        f.say("   Compte: a la carpeta n'hi ha %d d'una altra vegada que ja no son a la tria: %s" % (len(velles), ", ".join(sorted(velles)[:20])))
    mida = sum(os.path.getsize(d) for d in fetes if os.path.exists(d))
    f.say("OK %d fotos (%.1f MB)%s" % (len(fetes), mida / 1e6, (" i %s" % zp) if zp else ""))
    return {"nom": nom, "desti": desti, "zip": zp, "n": len(fetes), "mida": mida, "errors": errs,
            "costat": costat, "velles": len(velles)}


# ---------------------------------------------------------------------------
#  Copia de seguretat
# ---------------------------------------------------------------------------
VERSIONS = "_versions_anteriors"
_una_copia = threading.Lock()          # la copia no es exclusiva (va en paral.lel): pero nomes una alhora


def _dins(a, b):
    """a es b o es dins de b?"""
    a = os.path.normcase(os.path.abspath(a)).rstrip("\\/")
    b = os.path.normcase(os.path.abspath(b)).rstrip("\\/")
    return a == b or a.startswith(b + os.sep)


def estat_copia(c=None):
    c = c or config.carrega()
    k = c["copia"]
    d = (k.get("desti") or "").strip()
    u = k.get("ultima") or ""
    dies = None
    if u:
        try:
            dies = (dt.datetime.now() - dt.datetime.fromisoformat(u)).days
        except ValueError:
            pass
    return {"desti": d, "connectat": bool(d) and os.path.isdir(os.path.dirname(d.rstrip("\\/")) or d),
            "ultima": u, "dies": dies, "avisa_dies": int(k.get("avisa_dies") or 30),
            "n": k.get("n"), "mida": k.get("mida")}


def _recorre_tot(arrel, ignora):
    """Tots els fitxers (no nomes fotos) menys els de les carpetes ignorades."""
    out = []
    pila = [arrel]
    while pila:
        d = pila.pop()
        try:
            entrades = list(os.scandir(d))
        except OSError:
            continue
        for e in entrades:
            try:
                if e.is_dir(follow_symlinks=False):
                    if not e.name.startswith(("$", ".")) and e.name != "System Volume Information" \
                            and not config.coincideix(e.name, ignora):
                        pila.append(e.path)
                    continue
                if e.name.endswith(".part") or e.name.lower() in ("thumbs.db", "desktop.ini"):
                    continue
                st = e.stat()
                out.append((os.path.relpath(e.path, arrel), st.st_size, st.st_mtime))
            except OSError:
                continue
    out.sort()
    return out


def _versio_lliure(v):
    """Si avui ja se n'havia guardat una versio, amb un altre nom (mai s'esborra cap)."""
    base, ext = os.path.splitext(v)
    i = 2
    while os.path.exists(v):
        v = "%s (%d)%s" % (base, i, ext)
        i += 1
    return v


def copia_seguretat(f, desti=None):
    if not _una_copia.acquire(blocking=False):
        raise RuntimeError("Ja hi ha una copia de seguretat en marxa.")
    try:
        return _copia(f, desti)
    finally:
        _una_copia.release()


def _copia(f, desti=None):
    c = config.carrega()
    bib = config.biblioteca(c)
    desti = (desti or c["copia"].get("desti") or "").strip()
    if not bib or not os.path.isdir(bib):
        raise RuntimeError("No trobo la carpeta de fotos (%s)." % (bib or "sense triar"))
    if not desti:
        raise RuntimeError("Tria on vols la copia de seguretat (Configuracio > Copia de seguretat).")
    if _dins(desti, bib) or _dins(bib, desti):
        raise RuntimeError("La copia ha de ser fora de la biblioteca (i a un altre disc, si pot ser).")
    pare = os.path.dirname(desti.rstrip("\\/")) or desti
    if not os.path.isdir(pare):
        raise RuntimeError("No trobo %s. Es connectat el disc de la copia?" % pare)
    ignora = list(c["carpetes"].get("ignora") or []) + [VERSIONS]
    aplica_renoms(desti, f)
    f.say("== Mirant que hi ha a %s" % bib)
    f.progres(text="Mirant la biblioteca")
    tots = _recorre_tot(bib, ignora)
    f.say("   %d fitxers (%.1f GB)" % (len(tots), sum(x[1] for x in tots) / 1e9))
    f.comprova()
    feina = []
    for rel, mida, mtime in tots:
        d = os.path.join(desti, rel)
        try:
            st = os.stat(d)
            if st.st_size == mida and abs(st.st_mtime - mtime) < 2.5:      # FAT/exFAT: 2 s de precisio
                continue
            feina.append((rel, mida, "canviat"))
        except OSError:
            feina.append((rel, mida, "nou"))
    cal = sum(x[1] for x in feina)
    f.say("   %d per copiar (%.1f GB), %d ja hi eren" % (len(feina), cal / 1e9, len(tots) - len(feina)))
    if feina:
        os.makedirs(desti, exist_ok=True)
        lliure = shutil.disk_usage(desti).free
        if lliure < cal + 200 * 1024 * 1024:
            raise RuntimeError("Al disc de la copia hi ha %.1f GB lliures i en calen %.1f." % (lliure / 1e9, cal / 1e9))
    fet = 0
    t0 = time.time()
    copiats, versions, tretes, errs = 0, 0, 0, []
    for rel, mida, com in feina:
        f.comprova()
        o = os.path.join(bib, rel)
        d = os.path.join(desti, rel)
        seg = time.time() - t0
        vel = fet / seg if seg > 2 else 0
        resta = ((cal - fet) / vel) if vel else 0
        f.progres(fet, cal, "Copiant %s%s" % (rel, ("  (falten %d min)" % (resta // 60 + 1)) if resta else ""))
        try:
            os.makedirs(os.path.dirname(d), exist_ok=True)
            tmp = d + ".part"
            try:
                shutil.copyfile(o, tmp)
                shutil.copystat(o, tmp)
                if os.path.getsize(tmp) != os.path.getsize(o):
                    raise OSError("la copia no ha quedat sencera")
                # la versio d'abans nomes s'aparta quan la nova ja hi es, sencera
                if com == "canviat" and os.path.exists(d):
                    v = _versio_lliure(os.path.join(desti, VERSIONS, dt.date.today().isoformat(), rel))
                    os.makedirs(os.path.dirname(v), exist_ok=True)
                    os.replace(d, v)
                    versions += 1
                os.replace(tmp, d)
            except BaseException:
                importar.treu_fitxer(tmp)
                raise
            copiats += 1
        except Exception as e:
            if not os.path.isdir(bib):
                raise RuntimeError("S'ha desconnectat el disc de la biblioteca (%s). El que ja s'ha copiat es queda." % bib)
            if not os.path.isdir(pare):
                raise RuntimeError("S'ha desconnectat el disc de la copia (%s). El que ja s'ha copiat es queda." % pare)
            if importar.disc_ple(e):
                raise RuntimeError("El disc de la copia es ple. El que ja s'ha copiat es queda.")
            if not os.path.exists(o):          # treta o moguda mentre es feia la copia (la tria va alhora)
                tretes += 1
                fet += mida
                continue
            errs.append((rel, str(e)))
            f.say("   !! %s: %s" % (rel, e))
        fet += mida
    # el que hi ha a la copia i ja no a la biblioteca (no s'esborra: nomes es diu)
    a_la_copia = {x[0].lower() for x in _recorre_tot(desti, ignora)} if os.path.isdir(desti) else set()
    nomes_copia = len(a_la_copia - {x[0].lower() for x in tots})
    # nomes el que es de la copia: mentrestant (hores) pots haver canviat altres coses a Configuracio
    k = {"desti": desti, "n": len(tots), "mida": sum(x[1] for x in tots)}
    if not errs:
        k["ultima"] = dt.datetime.now().replace(microsecond=0).isoformat()
    config.actualitza({"copia": k})
    if tretes:
        f.say("   %d fitxers ja no hi eren quan els anava a copiar (tretes o mogudes mentrestant)" % tretes)
    seg = int(time.time() - t0)
    f.say("OK %d copiats, %d versions anteriors guardades, %d errors" % (copiats, versions, len(errs)))
    escriu_report(f, "Copia de seguretat", [
        ("Desti", desti), ("Fitxers a la biblioteca", len(tots)), ("Copiats ara", copiats),
        ("Versions anteriors", versions), ("Nomes a la copia", nomes_copia), ("Errors", len(errs)),
        ("Temps", "%d:%02d" % (seg // 60, seg % 60))],
        [("Errors", "", ["%s: %s" % e for e in errs] or None)])
    return {"desti": desti, "n": len(tots), "copiats": copiats, "ja_hi_eren": len(tots) - len(feina),
            "versions": versions, "nomes_copia": nomes_copia, "errors": errs, "mida": cal}


# ---------------------------------------------------------------------------
#  Carpetes reanomenades a la biblioteca: es reanomenen igual a la copia (si no,
#  la copia, que mai esborra, les tindria dues vegades). Si el disc no hi es, es
#  queden apuntades (<dades>\\renoms.json, en ordre) per a la propera copia. Tambe les fotos
#  que has passat d'una carpeta a una altra (organitza.py): [ruta d'abans, ruta d'ara].
# ---------------------------------------------------------------------------
_bloq_renoms = threading.RLock()


def renoms_pendents():
    """[[de, a], ...] que falta fer a la copia, en ordre. (Fins al 27/12/2026 eren a la configuracio.)"""
    with _bloq_renoms:
        l = [list(x) for x in (config.carrega()["copia"].get("renoms") or [])]
        return l + (config.llegeix_json(config.ruta_dades("renoms.json"), [], estricte=True) or [])


def _desa_renoms(l):
    with _bloq_renoms:
        config.escriu_json(config.ruta_dades("renoms.json"), l)
        if config.carrega()["copia"].get("renoms"):
            config.actualitza({"copia": {"renoms": []}})


def apunta_renoms(parells):
    desti = (config.carrega()["copia"].get("desti") or "").strip()
    if not desti:
        return                                  # encara no hi ha copia: la primera ja ho trobara tot a lloc
    with _bloq_renoms:
        _desa_renoms(renoms_pendents() + [list(x) for x in parells])
    if os.path.isdir(desti):
        try:
            aplica_renoms(desti)
        except Exception:
            pass


def aplica_renoms(desti, f=None):
    pend = renoms_pendents()
    if not pend or not desti or not os.path.isdir(desti):
        return 0
    fets, queden, solts, origens = 0, [], 0, set()
    for i, (de, a) in enumerate(pend):
        vell, nou = os.path.join(desti, de), os.path.join(desti, a)
        fitxer = os.path.isfile(vell)
        if not fitxer and not os.path.isdir(vell):
            continue                       # no hi era (o ja s'havia fet)
        if os.path.exists(nou) and vell.lower() != nou.lower():
            if f:
                f.say("   !! a la copia ja hi ha %s: no reanomeno %s" % (a, de))
            continue
        try:
            os.makedirs(os.path.dirname(nou), exist_ok=True)
            os.rename(vell, nou)
            fets += 1
            if fitxer:
                solts += 1
                origens.add(os.path.join(desti, de.replace("\\", "/").split("/")[0]))
            elif f:
                f.say("   a la copia: %s -> %s" % (de, a))
        except OSError as e:
            queden = pend[i:]              # els d'ara endavant poden dependre d'aquest: tots a la propera
            if f:
                f.say("   !! a la copia no puc reanomenar %s: %s" % (de, e))
            break
    if solts and f:
        f.say("   a la copia: %d fitxers canviats de carpeta" % solts)
    for d in origens:                      # les carpetes que han quedat buides (rmdir no treu res que tingui fitxers)
        for dp, _dn, _fn in list(os.walk(d, topdown=False)):
            try:
                os.rmdir(dp)
            except OSError:
                pass
    _desa_renoms(queden)
    return fets
