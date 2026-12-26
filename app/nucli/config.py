# -*- coding: utf-8 -*-
"""
Configuracio d'AQUEST ordinador.

No hi ha cap ruta fixa al codi. Tot el que depen de l'ordinador (on es la
biblioteca de fotos, d'on surten les fotos noves, la marca d'aigua...) es desa a:

    %LOCALAPPDATA%\\Fotos\\config.json

fora de la carpeta del programa, aixi sobreviu a les actualitzacions.
Per a les proves es pot canviar la carpeta amb la variable FOTOS_DADES.
"""
import copy
import fnmatch
import json
import os
import string
import tempfile
import threading
import time

ARREL_PROGRAMA = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
APP_ID = "xexifm.Fotos"          # identitat a la barra de tasques (AppUserModelID)
NOM_APP = "Fotos"


def carpeta_dades():
    d = os.environ.get("FOTOS_DADES")
    if not d:
        if os.name == "nt":
            d = os.path.join(os.environ.get("LOCALAPPDATA") or os.path.expanduser("~"), "Fotos")
        else:
            d = os.path.join(os.path.expanduser("~"), ".local", "share", "Fotos")
    os.makedirs(d, exist_ok=True)
    return d


def ruta_dades(*parts):
    p = os.path.join(carpeta_dades(), *parts)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    return p


# ---------------------------------------------------------------------------
#  JSON: l'unica manera d'escriure'n un (atomica, UTF-8)
# ---------------------------------------------------------------------------
def llegeix_json(path, defecte=None, estricte=False):
    """Si no hi es, 'defecte'. Si hi es pero esta malmes, se'n guarda una copia al costat
       (.malmes) i torna 'defecte'. Si hi es i no es pot obrir (l'antivirus el te agafat un
       moment), hi torna uns quants cops; amb 'estricte', si continua sense poder, peta:
       qui el llegeix per tornar-lo a escriure no s'ha de pensar que era buit."""
    for i in range(5):
        try:
            with open(path, encoding="utf-8") as fh:
                return json.load(fh)
        except FileNotFoundError:
            break
        except ValueError:                     # JSON o UTF-8 malmes
            try:
                os.replace(path, path + ".malmes")
            except OSError:
                pass
            break
        except OSError:
            if i == 4:
                if estricte:
                    raise
                break
            time.sleep(0.05 * (i + 1))
    return copy.deepcopy(defecte)


def escriu_json(path, dades):
    """Primer a un temporal i despres es reanomena: si es talla a mig desar,
       el fitxer bo continua alla."""
    os.makedirs(os.path.dirname(path) or ".", exist_ok=True)
    fd, tmp = tempfile.mkstemp(prefix=".tmp_", suffix=".json", dir=os.path.dirname(path) or ".")
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as fh:
            json.dump(dades, fh, ensure_ascii=False, indent=2)
        for i in range(5):
            try:
                os.replace(tmp, path)
                break
            except PermissionError:            # Windows: algu el te obert un moment
                if i == 4:
                    raise
                time.sleep(0.05 * (i + 1))
    except Exception:
        try:
            os.remove(tmp)
        except Exception:
            pass
        raise


# ---------------------------------------------------------------------------
#  Valors per defecte
# ---------------------------------------------------------------------------
VERSIO = 1
DEFECTE = {
    "versio": VERSIO,
    "carpetes": {
        "biblioteca": "",                   # p. ex. F:\FOTOS
        "fonts": [],                        # [{"ruta": "E:\\DCIM", "nom": "Targeta"}]
        "detecta_targetes": True,           # qualsevol X:\DCIM d'un disc extraible
        "sense_classificar": "Sense classificar",
        # carpetes de la biblioteca que el programa NO toca (ni logo ni estructura);
        # les seves fotos compten igualment com a "copiades"
        "no_tocar": ["Sense classificar", "2026-01 Costa Rica*"],
        # carpetes que ni es miren (programes, etc.)
        "ignora": ["XnViewMP", "_per_esborrar"],
    },
    "estructura": {
        "totes": "TOTES",                   # subcarpeta amb totes les fotos sense logo
        "sufix": "_xexifm",                 # sufix de les fotos amb logo
        "antiga": "+ XEXIFM",               # la subcarpeta de l'estructura d'abans
    },
    "importar": {
        "tall_hora": 6,                     # el "dia" acaba a les 6 del mati (festes de nit)
        "dies_buits": 1,                    # dies sense fotos que pot tenir un viatge al mig
        "pausa_sessio": 60,                 # minuts sense fotos dins un dia: s'hi pot partir la carpeta (dues sessions)
        "agrupa": "viatge",                 # una carpeta per: viatge (dies seguits) | dia | sessio
        "raw": True,                        # copiar els RAW (NEF) a TOTES
        "videos": True,                     # copiar els videos a TOTES
    },
    "marca": {
        "fitxer": "",                       # PNG amb transparencia (buit = el de la biblioteca)
        "mida": 10,                         # % del costat llarg de la foto
        "cantonada": "baix_dreta",          # baix_dreta | baix_esquerra | dalt_dreta | dalt_esquerra
        "marge": 0,                         # % de la foto
        "opacitat": 100,                    # %
        "contrast": 25,                     # % de diferencia minima de to amb el fons (0 = el logo sempre igual)
        "qualitat": 95,                     # JPEG
        "solta": "+ XEXIFM",                # on va el resultat de "Posar el logo a una carpeta"
    },
    "exportar": {                           # copies petites per compartir (WhatsApp, Instagram...)
        "carpeta": "",                      # buit = Imatges\\Fotos per compartir
        "costat": 2048,                     # px del costat llarg (0 = mida original)
        "qualitat": 85,
        "zip": False,
    },
    "copia": {                              # copia de seguretat de la biblioteca a un altre disc
        "desti": "",                        # p. ex. G:\\FOTOS (copia)
        "ultima": "",                       # quan es va acabar l'ultima (ISO)
        "avisa_dies": 30,                   # avisar a Inici si fa mes dies que no se'n fa
        "renoms": [],                       # (d'abans: ara a renoms.json, vegeu exportar.renoms_pendents)
    },
    "ignorades": [],                        # claus "NOM|mida" de fotos que no vols importar
    "actualitzacions": {"en_obrir": True},
}

EXT_FOTO = (".jpg", ".jpeg")
EXT_LOGO = (".jpg", ".jpeg", ".png", ".tif", ".tiff")       # a les que es pot posar el logo
EXT_RAW = (".nef", ".nrw", ".cr2", ".cr3", ".arw", ".dng", ".raf", ".orf", ".rw2", ".pef", ".srw")
EXT_VIDEO = (".mov", ".mp4", ".avi", ".mts", ".m2ts", ".3gp")
MARCA_NOM = "XEXI-FM-watermark-universal.png"

_bloq = threading.RLock()


def _fusiona(base, nou):
    out = copy.deepcopy(base)
    for k, v in (nou or {}).items():
        if isinstance(v, dict) and isinstance(out.get(k), dict):
            out[k] = _fusiona(out[k], v)
        else:
            out[k] = v
    return out


def ruta_config():
    return os.path.join(carpeta_dades(), "config.json")


_ultima = {}                 # {ruta: l'ultima configuracio bona} (per si un moment no es pot llegir)


def carrega():
    with _bloq:
        p = ruta_config()
        try:
            c = llegeix_json(p, None, estricte=True)
        except OSError:
            if p in _ultima:
                return copy.deepcopy(_ultima[p])
            raise RuntimeError("No puc llegir la configuracio (%s). Torna-ho a provar d'aqui a un moment." % p)
        nou = c is None
        c = _fusiona(DEFECTE, c or {})
        if nou:
            _primer_cop(c)
            desa(c)
        else:
            _ultima[p] = copy.deepcopy(c)
        return c


def desa(c):
    with _bloq:
        escriu_json(ruta_config(), c)
        _ultima[ruta_config()] = copy.deepcopy(c)


def actualitza(canvis):
    """Desa nomes el que canvia (la finestra envia {seccio: {clau: valor}})."""
    with _bloq:
        c = carrega()
        c = _fusiona(c, canvis or {})
        desa(c)
        return c


# ---------------------------------------------------------------------------
#  Primer cop: buscar la carpeta FOTOS i la targeta (venim dels .bat antics)
# ---------------------------------------------------------------------------
def unitats():
    """Les unitats de l'ordinador (A:..Z: a Windows; a Linux res)."""
    if os.name != "nt":
        return []
    out = []
    try:
        import ctypes
        mask = ctypes.windll.kernel32.GetLogicalDrives()
        for i, l in enumerate(string.ascii_uppercase):
            if mask & (1 << i):
                out.append(l + ":\\")
    except Exception:
        pass
    return out


def tipus_unitat(path):
    """2 = extraible (targeta, USB petit), 3 = fix, 4 = xarxa... (0 si no ho se)."""
    if os.name != "nt":
        return 0
    try:
        import ctypes
        arrel = os.path.splitdrive(os.path.abspath(path))[0] + "\\"
        return ctypes.windll.kernel32.GetDriveTypeW(arrel)
    except Exception:
        return 0


def busca_biblioteca():
    """Una carpeta FOTOS que tingui la marca d'aigua o el .bat d'abans."""
    for u in unitats():
        for nom in ("FOTOS", "Fotos", ""):
            d = os.path.join(u, nom) if nom else u
            try:
                if os.path.isfile(os.path.join(d, MARCA_NOM)) or os.path.isfile(os.path.join(d, "Marca aigua.bat")):
                    return d.rstrip("\\") if nom else d
            except OSError:
                continue
    return ""


def targetes():
    """Les carpetes DCIM que hi ha ara mateix a unitats extraibles."""
    out = []
    for u in unitats():
        if u.upper().startswith(("A:", "B:", "C:")):
            continue
        d = os.path.join(u, "DCIM")
        try:
            if os.path.isdir(d) and tipus_unitat(u) in (2, 0):
                out.append(d)
        except OSError:
            continue
    return out


def _primer_cop(c):
    c["carpetes"]["biblioteca"] = busca_biblioteca()
    if c["carpetes"]["biblioteca"]:
        m = os.path.join(c["carpetes"]["biblioteca"], MARCA_NOM)
        if os.path.isfile(m):
            c["marca"]["fitxer"] = m


# ---------------------------------------------------------------------------
#  Rutes derivades
# ---------------------------------------------------------------------------
def biblioteca(c=None):
    c = c or carrega()
    return (c["carpetes"].get("biblioteca") or "").strip().rstrip("\\/") or ""


def fitxer_marca(c=None):
    c = c or carrega()
    p = (c["marca"].get("fitxer") or "").strip().strip('"')
    if p and os.path.isfile(p):
        return p
    b = biblioteca(c)
    q = os.path.join(b, MARCA_NOM) if b else ""
    return q if q and os.path.isfile(q) else p


def fonts(c=None):
    """Les carpetes d'on surten les fotos noves: les de la configuracio i (si
       esta activat) les targetes que hi ha posades. [{ruta, nom, connectada, auto}]"""
    c = c or carrega()
    out, vistes = [], set()
    for x in c["carpetes"].get("fonts") or []:
        r = (x.get("ruta") or "").strip()
        if not r or os.path.normcase(r) in vistes:
            continue
        vistes.add(os.path.normcase(r))
        out.append({"ruta": r, "nom": x.get("nom") or os.path.basename(r.rstrip("\\/")) or r,
                    "connectada": os.path.isdir(r), "auto": False, "activa": x.get("activa", True)})
    if c["carpetes"].get("detecta_targetes", True):
        for r in targetes():
            if os.path.normcase(r) in vistes:
                continue
            vistes.add(os.path.normcase(r))
            out.append({"ruta": r, "nom": "Targeta " + r[:2], "connectada": True, "auto": True, "activa": True})
    return out


def coincideix(nom, patrons):
    return any(fnmatch.fnmatch(nom.lower(), (p or "").lower()) for p in patrons or [] if p)


def per_a_pantalla(c):
    return copy.deepcopy(c)


def falta_per_comencar(c=None):
    c = c or carrega()
    falta = []
    b = biblioteca(c)
    if not b or not os.path.isdir(b):
        falta.append("biblioteca")
    if not fitxer_marca(c) or not os.path.isfile(fitxer_marca(c)):
        falta.append("marca")
    return falta
