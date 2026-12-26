# -*- coding: utf-8 -*-
"""
Llegir carpetes de fotos: la targeta (o qualsevol font) i la biblioteca.

- Una foto es reconeix pel NOM i la MIDA (com feia l'Organitza FOTOS.bat):
  si a la biblioteca hi ha un fitxer amb el mateix nom i la mateixa mida, ja
  en tens copia. (La comptadora de la camera torna a DSC_0001 de tant en
  tant, pero la mida mai coincideix.)
- La DATA d'una foto es la de l'EXIF (quan es va fer); si no en te, la de
  modificacio del fitxer. Els RAW i els videos agafen la del JPG del mateix nom.
- El DIA acaba a les 6 del mati (configurable): les fotos d'una festa a les 2
  de la nit son del dia de la festa.
"""
import datetime as dt
import os
import re
import threading
import time

from . import config

_cau_dates = None
_bloq = threading.Lock()


def clau(nom, mida):
    return "%s|%d" % (nom.upper(), int(mida))


def tipus_de(ext):
    ext = ext.lower()
    if ext in config.EXT_FOTO:
        return "foto"
    if ext in config.EXT_RAW:
        return "raw"
    if ext in config.EXT_VIDEO:
        return "video"
    if ext in config.EXT_LOGO:
        return "imatge"
    return ""


def es_amb_logo(nom, sufix):
    base = os.path.splitext(nom)[0]
    return bool(sufix) and base.lower().endswith(sufix.lower())


# ---------------------------------------------------------------------------
#  Recorregut
# ---------------------------------------------------------------------------
def recorre(arrel, ignora=(), recursiu=True, f=None):
    """Tots els fitxers de fotos/videos d'una carpeta: dicts amb
       path, nom, mida, mtime, ext, tipus, rel (relativa a l'arrel)."""
    out = []
    pila = [arrel]
    while pila:
        d = pila.pop()
        if f is not None:
            f.comprova()
        try:
            entrades = list(os.scandir(d))
        except OSError:
            continue
        for e in entrades:
            try:
                if e.is_dir(follow_symlinks=False):
                    if recursiu and not e.name.startswith(("$", ".")) and e.name != "System Volume Information" \
                            and not config.coincideix(e.name, ignora):
                        pila.append(e.path)
                    continue
                ext = os.path.splitext(e.name)[1].lower()
                t = tipus_de(ext)
                if not t:
                    continue
                st = e.stat()
                out.append({"path": e.path, "nom": e.name, "mida": st.st_size, "mtime": st.st_mtime,
                            "ext": ext, "tipus": t, "rel": os.path.relpath(e.path, arrel)})
            except OSError:
                continue
    out.sort(key=lambda x: x["path"].lower())
    return out


# ---------------------------------------------------------------------------
#  Dates
# ---------------------------------------------------------------------------
def _cau():
    global _cau_dates
    if _cau_dates is None:
        _cau_dates = config.llegeix_json(config.ruta_dades("dates.json"), {}) or {}
    return _cau_dates


def desa_cau():
    with _bloq:
        c = _cau()
        if len(c) > 60000:            # que no creixi sense fi
            for k in list(c)[: len(c) - 40000]:
                c.pop(k, None)
        try:
            config.escriu_json(config.ruta_dades("dates.json"), c)
        except Exception:
            pass


def mou_cau(vell, nou):
    """Una carpeta reanomenada: les dates que ja se saben, a les rutes noves."""
    vell = vell.rstrip("\\/") + os.sep
    nou = nou.rstrip("\\/") + os.sep
    with _bloq:
        c = _cau()
        for k in [k for k in c if k.startswith(vell)]:
            c[nou + k[len(vell):]] = c.pop(k)
    desa_cau()


def canvia_lloc(de, a, insisteix=True):
    """os.rename, pero amb paciencia: a Windows no es pot moure un fitxer (ni la seva carpeta) mentre
       algu el llegeix, i podem ser nosaltres mateixos fent-ne la miniatura (o l'antivirus)."""
    for espera in (0.05, 0.1, 0.2, 0.4, 0.8, 0) if insisteix else (0,):
        try:
            return os.rename(de, a)
        except PermissionError:
            if not espera:
                raise
            time.sleep(espera)


def mou_cau_fitxers(mapa):
    """Uns fitxers moguts ({ruta d'abans: ruta d'ara}): les dates que ja se saben, amb la ruta nova."""
    if not mapa:
        return
    with _bloq:
        c = _cau()
        for k in list(c):
            path, _, resta = k.partition("|")
            if path in mapa:
                c[mapa[path] + "|" + resta] = c.pop(k)
    desa_cau()


def data_exif(path):
    """La data en que es va fer la foto (text 'AAAA-MM-DD HH:MM:SS') o ''."""
    try:
        from PIL import Image
        with Image.open(path) as im:
            ex = im.getexif()
            v = ex.get_ifd(0x8769).get(36867) or ex.get(306) or ""
        v = str(v).strip().replace("\x00", "")
        if len(v) >= 19 and v[4] == ":":
            return "%s-%s-%s %s" % (v[0:4], v[5:7], v[8:10], v[11:19])
    except Exception:
        pass
    return ""


def data_de(x, exif=True):
    """Posa x['data'] (datetime) a un fitxer de recorre()."""
    k = "%s|%d|%d" % (x["path"], x["mida"], int(x["mtime"]))
    c = _cau()
    t = c.get(k)
    if t is None:
        t = data_exif(x["path"]) if (exif and x["tipus"] in ("foto", "imatge")) else ""
        with _bloq:
            c[k] = t
    if t:
        try:
            return dt.datetime.strptime(t, "%Y-%m-%d %H:%M:%S")
        except ValueError:
            pass
    return dt.datetime.fromtimestamp(x["mtime"])


def posa_dates(fitxers, exif=True, f=None):
    """Data de cada fitxer. Els RAW i els videos agafen la del JPG germa
       (mateix nom, mateixa carpeta) si n'hi ha."""
    germans = {}
    for i, x in enumerate(fitxers):
        if f is not None and i % 50 == 0:
            f.comprova()
            f.progres(i, len(fitxers))
        if x["tipus"] in ("foto", "imatge"):
            x["data"] = data_de(x, exif)
            germans[os.path.splitext(x["path"])[0].lower()] = x["data"]
    for x in fitxers:
        if "data" not in x:
            x["data"] = germans.get(os.path.splitext(x["path"])[0].lower()) or dt.datetime.fromtimestamp(x["mtime"])
    desa_cau()
    return fitxers


def dia_de(data, tall=6):
    return (data - dt.timedelta(hours=tall or 0)).date()


# ---------------------------------------------------------------------------
#  Biblioteca
# ---------------------------------------------------------------------------
# "DSC_0001_2.JPG": copiada amb un altre nom perque ja n'hi havia una de diferent que es
# deia igual (importar.copia_segura). El DSC_0001 de la camera no hi entra (4 xifres).
_RE_ALTRE_NOM = re.compile(r"^(.+)_([2-9]|[1-9]\d{1,2})$")


def index_biblioteca(c=None, f=None):
    """Que hi ha a la biblioteca: {clau: [ruta relativa, ...]} i, per a cada
       carpeta de primer nivell, els seus fitxers. Les que es van copiar amb un altre
       nom (NOM_2) tambe compten amb el nom que tenen a la targeta."""
    c = c or config.carrega()
    arrel = config.biblioteca(c)
    if not arrel or not os.path.isdir(arrel):
        raise RuntimeError("No trobo la carpeta de fotos (%s). Mira-ho a Configuracio." % (arrel or "sense triar"))
    fitxers = recorre(arrel, c["carpetes"].get("ignora") or [], f=f)
    claus = {}
    per_carpeta = {}
    for x in fitxers:
        claus.setdefault(clau(x["nom"], x["mida"]), []).append(x["rel"])
        base, ext = os.path.splitext(x["nom"])
        m = _RE_ALTRE_NOM.match(base)
        if m:
            claus.setdefault(clau(m.group(1) + ext, x["mida"]), []).append(x["rel"])
        parts = x["rel"].split(os.sep)
        top = parts[0] if len(parts) > 1 else ""
        per_carpeta.setdefault(top, []).append(x)
    return {"arrel": arrel, "claus": claus, "carpetes": per_carpeta, "n": len(fitxers)}


def nom_valid(nom):
    """Un nom de carpeta que Windows accepti. Torna el problema o ''."""
    nom = (nom or "").strip()
    if not nom:
        return "Posa-li un nom."
    dolents = [ch for ch in '<>:"/\\|?*' if ch in nom]
    if dolents:
        return "El nom no pot tenir %s" % " ".join(dolents)
    if nom.endswith(".") or nom != nom.strip():
        return "El nom no pot acabar amb un punt o un espai."
    if nom.upper() in ("CON", "PRN", "AUX", "NUL") or (len(nom) == 4 and nom[:3].upper() in ("COM", "LPT") and nom[3].isdigit()):
        return "Windows no deixa fer servir aquest nom."
    return ""
