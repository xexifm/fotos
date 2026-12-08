# -*- coding: utf-8 -*-
"""Una targeta i una biblioteca de mentida, amb fotos petites de debo (amb EXIF)."""
import datetime as dt
import os
import sys

import pytest

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(AQUI, "..", "app"))


class FeinaFalsa:
    def __init__(self):
        self.log = []
        self.parcial = None
        self.fet = self.total = 0
        self.aturant = False
        self.report = ""

    def say(self, m=""):
        self.log.append(str(m))

    def progres(self, fet=None, total=None, text=None):
        if fet is not None:
            self.fet = fet
        if total is not None:
            self.total = total

    def comprova(self):
        pass

    def instantania(self):
        return None


def foto(path, quan, color=(120, 160, 200), mida=(60, 40), orientacio=1):
    from PIL import Image
    os.makedirs(os.path.dirname(path), exist_ok=True)
    im = Image.new("RGB", mida, color)
    ex = Image.Exif()
    ex[0x0112] = orientacio
    ex[306] = quan.strftime("%Y:%m:%d %H:%M:%S")
    ex.get_ifd(0x8769)[36867] = quan.strftime("%Y:%m:%d %H:%M:%S")
    im.save(path, "JPEG", exif=ex.tobytes(), quality=90)
    t = quan.timestamp()
    os.utime(path, (t, t))
    return path


def raw(path, quan, n=2000):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "wb") as fh:
        fh.write(os.urandom(n))
    t = quan.timestamp()
    os.utime(path, (t, t))
    return path


def logo(path):
    from PIL import Image
    im = Image.new("RGBA", (100, 45), (0, 0, 0, 0))
    for x in range(10, 90):
        for y in range(15, 30):
            im.putpixel((x, y), (255, 255, 255, 230))
    im.save(path)
    return path


@pytest.fixture
def entorn(tmp_path, monkeypatch):
    dades = tmp_path / "dades"
    monkeypatch.setenv("FOTOS_DADES", str(dades))
    bib = tmp_path / "FOTOS"
    card = tmp_path / "E" / "DCIM" / "100D3300"
    bib.mkdir()
    logo(str(bib / "XEXI-FM-watermark-universal.png"))
    from nucli import config, fitxers
    fitxers._cau_dates = None
    c = config.carrega()
    c["carpetes"]["biblioteca"] = str(bib)
    c["carpetes"]["fonts"] = [{"ruta": str(tmp_path / "E" / "DCIM"), "nom": "Targeta"}]
    c["carpetes"]["detecta_targetes"] = False
    c["marca"]["fitxer"] = str(bib / "XEXI-FM-watermark-universal.png")
    config.desa(c)

    d = dt.datetime
    # targeta: un viatge ja importat (estructura antiga), dos dies nous i una foto solta
    fets = {}
    n = 1
    for dia, hores in ((d(2026, 9, 11, 10), 3), (d(2026, 9, 12, 11), 4), (d(2026, 12, 5, 12), 3), (d(2026, 12, 6, 23), 2),
                       (d(2026, 12, 7, 2), 1), (d(2026, 12, 20, 9), 2)):
        for h in range(hores):
            q = dia + dt.timedelta(minutes=17 * h)
            nom = "DSC_%04d" % n
            fets[nom] = (foto(str(card / (nom + ".JPG")), q, color=(n * 9 % 255, 90, 140)), raw(str(card / (nom + ".NEF")), q))
            n += 1
    # biblioteca: "2026-09 Catalunya nord" (antiga: tria + "+ XEXIFM" + TOTES amb les 7 de setembre)
    import shutil
    cn = bib / "2026-09 Catalunya nord"
    (cn / "TOTES").mkdir(parents=True)
    (cn / "+ XEXIFM").mkdir()
    for i in range(1, 8):
        nom = "DSC_%04d" % i
        for p in fets[nom]:
            shutil.copy2(p, cn / "TOTES" / os.path.basename(p))
    for i in (1, 3, 5):
        nom = "DSC_%04d" % i
        shutil.copy2(fets[nom][0], cn / (nom + ".JPG"))
    for i in (1, 3):     # la 5 no te logo
        nom = "DSC_%04d" % i
        shutil.copy2(fets[nom][0], cn / "+ XEXIFM" / (nom + "_xexifm.jpg"))
    (cn / "Analogiques").mkdir()
    foto(str(cn / "Analogiques" / "scan1.jpg"), d(2026, 1, 1))
    # una carpeta "no tocar"
    foto(str(bib / "Sense classificar" / "IMG_1.JPG"), d(2025, 1, 1))
    (bib / "XnViewMP").mkdir()
    foto(str(bib / "XnViewMP" / "icona.jpg"), d(2020, 1, 1))
    return {"bib": str(bib), "card": str(tmp_path / "E" / "DCIM"), "fets": fets, "tmp": tmp_path, "config": config}


@pytest.fixture
def f():
    return FeinaFalsa()
