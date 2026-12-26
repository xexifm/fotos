# -*- coding: utf-8 -*-
"""El Python de debo (app/api.py) per HTTP, amb una targeta i una biblioteca de mentida, perque
recorregut.js hi faci passar la finestra de debo. Nomes per a les proves.
    python3 servidor.py <carpeta temporal buida>      (escriu el port i s'espera)"""
import datetime as dt
import json
import os
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

T = os.path.abspath(sys.argv[1])
os.environ["FOTOS_DADES"] = os.path.join(T, "dades")
AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(AQUI, ".."), os.path.join(AQUI, "..", "..", "app")]
from conftest import foto, logo, raw            # noqa: E402

WEB = os.path.join(AQUI, "..", "..", "app", "web")
BIB, CARD, G = os.path.join(T, "FOTOS"), os.path.join(T, "E", "DCIM"), os.path.join(T, "G")
os.makedirs(BIB); os.makedirs(G)
LOGO = logo(os.path.join(BIB, "logo.png"))
D = dt.datetime
# el mateix dia, dues sessions (10 h i 18 h) i, l'endema, una altra; la 7 i la 8, verticals
n = 0
for quan, k in ((D(2026, 12, 5, 10), 6), (D(2026, 12, 5, 18), 4), (D(2026, 12, 6, 12), 3)):
    for i in range(k):
        n += 1
        q = quan + dt.timedelta(minutes=3 * i)
        foto(os.path.join(CARD, "100D3300", "DSC_%04d.JPG" % n), q, (n * 18, 120, 160), (600, 400), 6 if n in (7, 8) else 1)
        raw(os.path.join(CARD, "100D3300", "DSC_%04d.NEF" % n), q)

from nucli import config                         # noqa: E402
config.actualitza({"carpetes": {"biblioteca": BIB, "fonts": [{"ruta": CARD, "nom": "Targeta"}], "detecta_targetes": False},
                   "marca": {"fitxer": LOGO}, "exportar": {"carpeta": os.path.join(T, "compartir")},
                   "copia": {"desti": os.path.join(G, "copia")}, "actualitzacions": {"en_obrir": False}})
from api import Api                              # noqa: E402
API = Api()
TIPUS = {".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml"}


class H(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def _dona(self, codi, tipus, cos):
        self.send_response(codi)
        self.send_header("Content-Type", tipus)
        self.end_headers()
        self.wfile.write(cos)

    def do_GET(self):
        p = os.path.join(WEB, self.path.split("?")[0].lstrip("/"))
        if not os.path.isfile(p):
            return self._dona(404, "text/plain", b"")
        self._dona(200, TIPUS.get(os.path.splitext(p)[1], "application/octet-stream"), open(p, "rb").read())

    def do_POST(self):
        nom = self.path.rsplit("/", 1)[1]
        args = json.loads(self.rfile.read(int(self.headers["Content-Length"])) or b"[]")
        try:
            self._dona(200, "application/json", json.dumps({"r": getattr(API, nom)(*args)}).encode())
        except Exception as e:
            self._dona(200, "application/json", json.dumps({"e": "%s: %s" % (type(e).__name__, e)}).encode())


s = ThreadingHTTPServer(("127.0.0.1", 0), H)
print(s.server_address[1], flush=True)
s.serve_forever()
