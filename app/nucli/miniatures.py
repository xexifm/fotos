# -*- coding: utf-8 -*-
"""
Miniatures per a la finestra.

Un servidor local (nomes 127.0.0.1, port aleatori) que dona les fotos en petit
(320 px, es desen a la memoria cau) o en gran (1600 px, per veure-les a
pantalla completa). Nomes serveix fitxers que el programa ha registrat abans
(url()), mai una ruta qualsevol que li demanin.
"""
import hashlib
import io
import os
import threading
from collections import OrderedDict
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

from . import config

MIDES = {"p": 360, "g": 1800}
_REG = {}
_srv = None
_port = 0
_bloq = threading.Lock()
_feina = threading.Semaphore(4)
_grans = OrderedDict()          # memoria de les ultimes grans


_SAL = os.urandom(16)            # cada sessio, adreces diferents: no es poden endevinar a partir de la ruta


def _tok(path):
    return hashlib.sha1(_SAL + os.path.normcase(os.path.abspath(path)).encode("utf-8", "surrogatepass")).hexdigest()[:20]


def url(path, mida="p"):
    """L'adreca de la miniatura d'una foto (i la registra)."""
    if not path:
        return ""
    if os.path.splitext(path)[1].lower() not in config.EXT_LOGO:
        return ""
    t = _tok(path)
    _REG[t] = path
    return "http://127.0.0.1:%d/m/%s/%s.jpg" % (port(), mida, t)


def port():
    global _srv, _port
    with _bloq:
        if _srv is None:
            _srv = ThreadingHTTPServer(("127.0.0.1", 0), _H)
            _srv.daemon_threads = True
            _port = _srv.server_address[1]
            threading.Thread(target=_srv.serve_forever, daemon=True, name="miniatures").start()
        return _port


def _cau(path, mida):
    try:
        st = os.stat(path)
    except OSError:
        return None, None
    k = hashlib.sha1(("%s|%d|%d|%s" % (os.path.normcase(path), st.st_size, int(st.st_mtime), mida)).encode("utf-8", "surrogatepass")).hexdigest()
    return os.path.join(config.carpeta_dades(), "miniatures", k[:2], k + ".jpg"), k


def fes(path, costat, qualitat=82):
    """La foto reduida (girada com toca) en bytes JPEG."""
    from PIL import Image, ImageOps
    with Image.open(path) as im:
        try:
            im.draft("RGB", (costat, costat))      # els JPEG es descodifiquen ja petits: molt mes rapid
        except Exception:
            pass
        im = ImageOps.exif_transpose(im)
        if im.mode not in ("RGB", "L"):
            im = im.convert("RGB")
        im.thumbnail((costat, costat), Image.LANCZOS if costat <= 400 else Image.BICUBIC)
        b = io.BytesIO()
        im.save(b, "JPEG", quality=qualitat)
        return b.getvalue()


def miniatura(path, mida="p"):
    costat = MIDES.get(mida, 360)
    if mida == "p":
        cau, _k = _cau(path, mida)
        if cau and os.path.isfile(cau):
            with open(cau, "rb") as fh:
                return fh.read()
        with _feina:
            dades = fes(path, costat)
        if cau:
            try:
                os.makedirs(os.path.dirname(cau), exist_ok=True)
                with open(cau, "wb") as fh:
                    fh.write(dades)
            except OSError:
                pass
        return dades
    k = (path, mida)
    if k in _grans:
        _grans.move_to_end(k)
        return _grans[k]
    with _feina:
        dades = fes(path, costat, 88)
    _grans[k] = dades
    while len(_grans) > 24:
        _grans.popitem(last=False)
    return dades


class _H(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def do_GET(self):
        parts = self.path.split("?")[0].strip("/").split("/")
        path = None
        if len(parts) == 3 and parts[0] == "m":
            path = _REG.get(parts[2].split(".")[0])
        if not path or not os.path.isfile(path):
            self.send_error(404)
            return
        try:
            dades = miniatura(path, parts[1])
        except Exception:
            self.send_error(415)
            return
        self.send_response(200)
        self.send_header("Content-Type", "image/jpeg")
        self.send_header("Content-Length", str(len(dades)))
        self.send_header("Cache-Control", "max-age=3600")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.end_headers()
        try:
            self.wfile.write(dades)
        except OSError:
            pass


def neteja_cau(max_mb=600):
    """Si la memoria cau de miniatures es fa massa gran, s'esborren les mes velles."""
    d = os.path.join(config.carpeta_dades(), "miniatures")
    if not os.path.isdir(d):
        return
    tots = []
    for dp, _dn, fn in os.walk(d):
        for n in fn:
            p = os.path.join(dp, n)
            try:
                st = os.stat(p)
                tots.append((st.st_atime, st.st_size, p))
            except OSError:
                pass
    total = sum(x[1] for x in tots)
    for _t, mida, p in sorted(tots):
        if total <= max_mb * 1024 * 1024:
            break
        try:
            os.remove(p)
            total -= mida
        except OSError:
            pass
