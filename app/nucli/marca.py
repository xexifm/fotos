# -*- coding: utf-8 -*-
"""
La marca d'aigua XEXI FM.

Fa el mateix que el "Marca aigua.bat" (i, abans, el XnView):
  - gira la foto segons l'EXIF (els pixels de debo) i deixa l'orientacio a 1;
  - la marca fa el 10% del costat llarg, a baix a la dreta, sense marge, opaca;
  - JPEG de qualitat 95, amb l'EXIF de la foto (sense la miniatura vella) i la
    mateixa data de modificacio que l'original.
  - (nou, 22/12/2026) si el gris del logo es perd amb la foto en aquell raco, es fa
    una mica mes fosc o mes clar ('contrast'; 0 = sempre igual, com el .bat).
Tot es pot canviar a la pantalla Marca d'aigua.
"""
import base64
import io
import os
import threading

from . import config

_cau_logo = {}
_bloq = threading.Lock()

CANTONADES = ("baix_dreta", "baix_esquerra", "dalt_dreta", "dalt_esquerra")


def opcions(c=None, canvis=None):
    c = c or config.carrega()
    m = dict(c["marca"])
    m.update(canvis or {})
    m["fitxer"] = (m.get("fitxer") or "").strip().strip('"') or config.fitxer_marca(c)
    return m


def logo(path):
    """El PNG de la marca (RGBA), carregat un sol cop."""
    from PIL import Image
    if not path or not os.path.isfile(path):
        raise RuntimeError("No trobo la marca d'aigua (%s). Tria-la a Marca d'aigua." % (path or "cap fitxer triat"))
    st = os.stat(path)
    k = (path, st.st_mtime, st.st_size)
    with _bloq:
        if k not in _cau_logo:
            with Image.open(path) as im:
                _cau_logo.clear()
                _cau_logo[k] = {"img": im.convert("RGBA"), "mides": {}}
        return _cau_logo[k]


def _logo_a_mida(L, tw, th, opacitat):
    from PIL import Image
    k = (tw, th, opacitat)
    with _bloq:
        if k in L["mides"]:
            return L["mides"][k]
    lg = L["img"].resize((tw, th), Image.LANCZOS)
    if opacitat < 100:
        a = lg.getchannel("A").point(lambda v: int(v * opacitat / 100))
        lg.putalpha(a)
    with _bloq:
        if len(L["mides"]) > 12:
            L["mides"].clear()
        L["mides"][k] = lg
    return lg


def posa(im, m):
    """Posa la marca a una imatge PIL (RGB, ja girada). Torna la imatge."""
    L = logo(m["fitxer"])
    W, H = im.size
    tw = max(1, int(round(float(m.get("mida", 10)) / 100.0 * max(W, H))))
    th = max(1, int(round(tw * L["img"].height / float(L["img"].width))))
    lg = _logo_a_mida(L, tw, th, int(m.get("opacitat", 100)))
    mx = int(round(float(m.get("marge", 0)) / 100.0 * W))
    my = int(round(float(m.get("marge", 0)) / 100.0 * H))
    cant = m.get("cantonada") or "baix_dreta"
    x = mx if "esquerra" in cant else W - tw - mx
    y = my if "dalt" in cant else H - th - my
    lg = contrasta(lg, im.crop((x, y, x + tw, y + th)), float(m.get("contrast", 0) or 0))
    im.paste(lg, (x, y), lg)
    return im


def to_de(lg, fons):
    """(to del logo, to del fons sota les lletres), de 0 a 255."""
    from PIL import ImageStat
    lletres = lg.getchannel("A").point(lambda a: 255 if a > 200 else 0)
    if not lletres.getbbox():
        return None, None
    t = ImageStat.Stat(lg.convert("L"), lletres).mean[0]
    f = ImageStat.Stat(fons.convert("L"), lletres).mean[0]
    return t, f


def contrasta(lg, fons, minim):
    """Si el gris del logo s'assembla massa al de la foto en aquell racó (i es perd), el
       fa una mica mes fosc o mes clar, nomes el que cal perque hi hagi 'minim' (% de 0
       a 100) de diferencia. La resta de fotos queden exactament igual que abans."""
    if minim <= 0:
        return lg
    t, f = to_de(lg, fons)
    if t is None:
        return lg
    d = minim * 2.55
    if abs(t - f) >= d:
        return lg
    # cap on hi ha mes marge: mes fosc si el fons es clar, mes clar si es fosc
    nou = f - d if f >= 128 else f + d
    nou = max(0.0, min(255.0, nou))
    delta = int(round(nou - t))
    if not delta:
        return lg
    r, g, b, a = lg.split()
    desplaca = lambda v: max(0, min(255, v + delta))
    from PIL import Image
    return Image.merge("RGBA", (r.point(desplaca), g.point(desplaca), b.point(desplaca), a))


def _obre_girada(path):
    from PIL import Image, ImageOps
    im = Image.open(path)
    im.load()
    exif = im.getexif()
    icc = im.info.get("icc_profile")
    g = ImageOps.exif_transpose(im)
    xmp = g.info.get("xmp")
    if g.mode != "RGB":
        g = g.convert("RGB")
    if g is not im:
        im.close()
    return g, exif, icc, xmp


def aplica(origen, desti, m):
    """Fa la foto amb la marca. No sobreescriu: si 'desti' ja hi es, no fa res
       i torna False."""
    if os.path.exists(desti):
        return False
    im, exif, icc, xmp = _obre_girada(origen)
    try:
        posa(im, m)
        exif[0x0112] = 1                      # orientacio: ja l'hem girada de debo
        for t in (0x0201, 0x0202):            # la miniatura vella (IFD1) fora
            exif.pop(t, None)
        kw = {"quality": int(m.get("qualitat", 95)), "exif": exif.tobytes()}
        if icc:
            kw["icc_profile"] = icc
        if xmp:
            kw["xmp"] = xmp
        os.makedirs(os.path.dirname(desti) or ".", exist_ok=True)
        tmp = desti + ".part"
        try:
            try:
                im.save(tmp, "JPEG", **kw)
            except Exception:
                kw.pop("xmp", None)
                im.save(tmp, "JPEG", **kw)
            os.replace(tmp, desti)
        except Exception:
            try:                              # que no quedi un .part a mitges
                os.remove(tmp)
            except OSError:
                pass
            raise
    finally:
        im.close()
    try:
        st = os.stat(origen)
        os.utime(desti, (st.st_atime, st.st_mtime))
    except OSError:
        pass
    return True


def nom_amb_logo(nom, sufix):
    return os.path.splitext(nom)[0] + (sufix or "") + ".jpg"


def previsualitza(path, canvis=None, costat=1500):
    """La foto amb la marca, en petit, per veure com queda (data: URL)."""
    from PIL import Image, ImageOps
    m = opcions(canvis=canvis)
    with Image.open(path) as im:
        try:
            im.draft("RGB", (costat, costat))
        except Exception:
            pass
        g = ImageOps.exif_transpose(im)
        g = g.convert("RGB")
    g.thumbnail((costat, costat), Image.LANCZOS)
    posa(g, m)
    b = io.BytesIO()
    g.save(b, "JPEG", quality=88)
    return "data:image/jpeg;base64," + base64.b64encode(b.getvalue()).decode("ascii")


def logo_en_png(path, costat=420):
    """El PNG de la marca en petit (per ensenyar-lo a la configuracio)."""
    from PIL import Image
    with Image.open(path) as im:
        im = im.convert("RGBA")
        im.thumbnail((costat, costat))
        b = io.BytesIO()
        im.save(b, "PNG")
    return "data:image/png;base64," + base64.b64encode(b.getvalue()).decode("ascii")


# ---------------------------------------------------------------------------
#  Moltes alhora (la foto gran de la Nikon triga ~0,5 s; amb 4 fils va 3x mes rapid)
# ---------------------------------------------------------------------------
def en_lot(f, parelles, m, etiqueta="Posant el logo", en_fet=None):
    """parelles: [(origen, desti)]. Torna (fetes, ja_hi_eren, errors[(nom, motiu)])."""
    from concurrent.futures import ThreadPoolExecutor, as_completed
    logo(m["fitxer"])                         # que peti ara si no hi es
    fetes = ja = 0
    errors = []
    total = len(parelles)
    if not total:
        return 0, 0, []
    f.say("   %s a %d fotos..." % (etiqueta, total))
    fils = max(1, min(4, (os.cpu_count() or 2)))
    n = 0
    with ThreadPoolExecutor(max_workers=fils) as ex:
        futurs = {}
        pendents = list(parelles)
        # no les enviem totes de cop: aixi es pot aturar a mig cami
        while pendents or futurs:
            while pendents and len(futurs) < fils * 2:
                o, d = pendents.pop(0)
                futurs[ex.submit(aplica, o, d, m)] = (o, d)
            fet = next(as_completed(list(futurs)))
            o, d = futurs.pop(fet)
            n += 1
            try:
                if fet.result():
                    fetes += 1
                else:
                    ja += 1
                if en_fet:
                    en_fet(o, d)
            except Exception as e:
                errors.append((os.path.basename(o), str(e)))
                f.say("   !! %s: %s" % (os.path.basename(o), e))
            f.progres(n, total, "%s: %d de %d" % (etiqueta, n, total))
            if f.aturant:
                for x in futurs:
                    x.cancel()
                pendents = []
                f.comprova()
    return fetes, ja, errors
