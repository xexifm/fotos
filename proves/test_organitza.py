# -*- coding: utf-8 -*-
"""Moure fotos d'una carpeta a una altra i ajuntar-ne dues (nucli/organitza.py)."""
import datetime as dt
import os
import shutil

import pytest

from conftest import foto, raw
from nucli import carpetes, config, exportar, fitxers, importar, organitza

D = dt.datetime
MATI, TARDA = D(2026, 12, 5, 10), D(2026, 12, 5, 18)


def _carpeta(bib, nom, fotos, logo=(), color=100):
    """fotos: {numero: quan}. Amb RAW; 'logo': les que son a dalt."""
    for n, q in fotos.items():
        b = "DSC_%04d" % n
        foto(os.path.join(bib, nom, "TOTES", b + ".JPG"), q, (n % 255, color, 90))
        raw(os.path.join(bib, nom, "TOTES", b + ".NEF"), q)
        if n in logo:
            foto(os.path.join(bib, nom, b + "_xexifm.jpg"), q, (n % 255, color, 200))


def _ls(*p):
    d = os.path.join(*p)
    return sorted(os.listdir(d)) if os.path.isdir(d) else None


def _totes(bib, nom, *ns):
    return [os.path.join(bib, nom, "TOTES", "DSC_%04d.JPG" % n) for n in ns]


@pytest.fixture
def dues(entorn):
    """Un dia amb dues sessions a la mateixa carpeta: 1-3 al mati, 4-6 a la tarda."""
    bib = entorn["bib"]
    _carpeta(bib, "2026-12-05 Dia", {**{n: MATI + dt.timedelta(minutes=n) for n in (1, 2, 3)},
                                     **{n: TARDA + dt.timedelta(minutes=n) for n in (4, 5, 6)}}, logo=(1, 5))
    return bib


def test_partir_una_carpeta(dues, f):
    a, b, c = _totes(dues, "2026-12-05 Dia", 4, 5, 6)
    un = _totes(dues, "2026-12-05 Dia", 1)[0]
    carpetes.desa_tria("2026-12-05 Dia", {"canvis": [[a, True], [un, False]], "vistes": [a, un], "pos": a})
    mt = os.path.getmtime(b)
    r = organitza.mou_fotos(f, "2026-12-05 Dia", [a, b, c], "2026-12-05 Tarda", nova=True)
    assert (r["fotos"], r["fitxers"], r["buida"], r["errors"]) == (3, 7, False, [])
    assert _ls(dues, "2026-12-05 Tarda") == ["DSC_0005_xexifm.jpg", "TOTES"]
    assert _ls(dues, "2026-12-05 Tarda", "TOTES") == ["DSC_%04d.%s" % (n, e) for n in (4, 5, 6) for e in ("JPG", "NEF")]
    assert _ls(dues, "2026-12-05 Dia") == ["DSC_0001_xexifm.jpg", "TOTES"]
    assert len(_ls(dues, "2026-12-05 Dia", "TOTES")) == 6
    nova = os.path.join(dues, "2026-12-05 Tarda", "TOTES")
    assert os.path.getmtime(os.path.join(nova, "DSC_0005.JPG")) == mt
    # la tria a mitges va amb la foto
    t = carpetes.llegeix_tria("2026-12-05 Tarda")
    assert t["canvis"] == [[os.path.join(nova, "DSC_0004.JPG"), True]] and t["vistes"] == [os.path.join(nova, "DSC_0004.JPG")]
    v = carpetes.llegeix_tria("2026-12-05 Dia")
    assert v["canvis"] == [[un, False]] and v["vistes"] == [un] and not v["pos"]
    # desfer-ho
    r2 = organitza.mou_fotos(f, "2026-12-05 Tarda", r["mogudes"], "2026-12-05 Dia", nova=True)
    assert r2["buida"] and not os.path.exists(os.path.join(dues, "2026-12-05 Tarda"))
    assert len(_ls(dues, "2026-12-05 Dia", "TOTES")) == 12 and len(_ls(dues, "2026-12-05 Dia")) == 3


def test_la_targeta_continua_dient_que_en_tens_copia(entorn, f):
    r = importar.analitza(f)
    fx = [x["path"] for d in r["dies"][:2] for x in d["fitxers"]]
    importar.importa(f, [{"accio": "nova", "nom": "2026-12-05 Dos dies", "fitxers": fx}])
    abans = importar.analitza(f)["n_amb"]
    seg = [os.path.join(entorn["bib"], "2026-12-05 Dos dies", "TOTES", x["nom"]) for x in r["dies"][1]["fitxers"] if x["tipus"] == "foto"]
    organitza.mou_fotos(f, "2026-12-05 Dos dies", seg, "2026-12-06 Segon", nova=True)
    assert importar.analitza(f)["n_amb"] == abans


def test_mateix_nom_una_altra_foto(dues, f):
    """La comptadora ha donat la volta: DSC_0004 ja hi es i es una altra foto. No es trepitja: tota la foto passa a NOM_2."""
    _carpeta(dues, "2026-12-20 Altra", {4: D(2026, 12, 20, 12)}, logo=(4,), color=250)
    vella = open(os.path.join(dues, "2026-12-20 Altra", "TOTES", "DSC_0004.JPG"), "rb").read()
    r = organitza.mou_fotos(f, "2026-12-05 Dia", _totes(dues, "2026-12-05 Dia", 4, 5), "2026-12-20 Altra")
    assert r["renomenades"] == [["DSC_0004", "DSC_0004_2"]] and not r["repetides"]
    assert _ls(dues, "2026-12-20 Altra", "TOTES") == ["DSC_0004.JPG", "DSC_0004.NEF", "DSC_0004_2.JPG", "DSC_0004_2.NEF", "DSC_0005.JPG", "DSC_0005.NEF"]
    assert open(os.path.join(dues, "2026-12-20 Altra", "TOTES", "DSC_0004.JPG"), "rb").read() == vella
    dins = {x["nom"]: x["a_dalt"] for x in carpetes.fotos("2026-12-20 Altra")["totes"]}
    assert dins == {"DSC_0004.JPG": True, "DSC_0004_2.JPG": False, "DSC_0005.JPG": True}


def test_la_mateixa_foto_a_les_dues(dues, f):
    """Identica byte a byte: no en queden dues, i la que sobra es pot recuperar."""
    o = os.path.join(dues, "2026-12-05 Dia", "TOTES")
    d = os.path.join(dues, "2026-12-20 Altra", "TOTES")
    os.makedirs(d)
    for e in ("JPG", "NEF"):
        shutil.copy2(os.path.join(o, "DSC_0005." + e), d)
    r = organitza.mou_fotos(f, "2026-12-05 Dia", _totes(dues, "2026-12-05 Dia", 5), "2026-12-20 Altra")
    assert r["repetides"] == 2 and not r["renomenades"]
    assert _ls(d) == ["DSC_0005.JPG", "DSC_0005.NEF"] and _ls(dues, "2026-12-20 Altra") == ["DSC_0005_xexifm.jpg", "TOTES"]
    assert len(_ls(dues, "_per_esborrar", "2026-12-05 Dia", "TOTES")) == 2


def test_si_un_fitxer_no_es_pot_moure_la_foto_es_queda_sencera(dues, f, monkeypatch):
    real = os.rename

    def rename(a, b):
        if a.endswith("DSC_0004.NEF"):
            raise PermissionError("en us")
        return real(a, b)
    monkeypatch.setattr(fitxers.os, "rename", rename)
    r = organitza.mou_fotos(f, "2026-12-05 Dia", _totes(dues, "2026-12-05 Dia", 4, 6), "2026-12-05 Tarda", nova=True)
    assert r["fotos"] == 1 and [e[0] for e in r["errors"]] == ["DSC_0004"]
    assert {"DSC_0004.JPG", "DSC_0004.NEF"} <= set(_ls(dues, "2026-12-05 Dia", "TOTES"))
    assert _ls(dues, "2026-12-05 Tarda", "TOTES") == ["DSC_0006.JPG", "DSC_0006.NEF"]


def test_un_fitxer_en_us_un_moment(dues, f, monkeypatch):
    """A Windows, mentre es fa la miniatura d'una foto no es pot moure: s'hi insisteix."""
    real, cops = os.rename, []

    def rename(a, b):
        cops.append(a)
        if len(cops) <= 2:
            raise PermissionError("en us")
        return real(a, b)
    monkeypatch.setattr(fitxers.os, "rename", rename)
    r = organitza.mou_fotos(f, "2026-12-05 Dia", _totes(dues, "2026-12-05 Dia", 4), "2026-12-05 Tarda", nova=True)
    assert r["fotos"] == 1 and not r["errors"]
    cops.clear()
    assert carpetes.reanomena(f, [["2026-12-05 Tarda", "2026-12-05 Vespre"]])["fetes"]


def test_sense_classificar(entorn, f):
    bib = entorn["bib"]
    sc = os.path.join(bib, "Sense classificar")
    foto(os.path.join(sc, "DSC_0900.JPG"), MATI)
    raw(os.path.join(sc, "DSC_0900.NEF"), MATI)
    raw(os.path.join(sc, "VID_1.MOV"), MATI)
    x = carpetes.fotos("Sense classificar")
    assert x["sense_classificar"] and [y["nom"] for y in x["altres"]] == ["VID_1.MOV"]
    r = organitza.mou_fotos(f, "Sense classificar", [os.path.join(sc, "DSC_0900.JPG"), os.path.join(sc, "VID_1.MOV")], "2026-12-05 Lloc", nova=True)
    assert r["fotos"] == 2 and not r["buida"]
    assert _ls(bib, "2026-12-05 Lloc") == ["TOTES"] and _ls(bib, "2026-12-05 Lloc", "TOTES") == ["DSC_0900.JPG", "DSC_0900.NEF", "VID_1.MOV"]
    organitza.mou_fotos(f, "Sense classificar", [os.path.join(sc, "IMG_1.JPG")], "2026-12-05 Lloc")
    assert _ls(sc) == []                    # aquesta no desapareix mai


def test_ajunta(dues, f):
    _carpeta(dues, "2026-12-06 Endema", {5: D(2026, 12, 6, 11), 7: D(2026, 12, 6, 12)}, logo=(7,), color=250)
    foto(os.path.join(dues, "2026-12-06 Endema", "Analogiques", "scan.jpg"), MATI)
    p = _totes(dues, "2026-12-06 Endema", 5)[0]
    carpetes.desa_tria("2026-12-06 Endema", {"canvis": [[p, True]], "vistes": [], "pos": ""})
    r = organitza.ajunta(f, "2026-12-06 Endema", "2026-12-05 Dia")
    assert r["buida"] and r["fotos"] == 2 and r["renomenades"] == [["DSC_0005", "DSC_0005_2"]]
    assert not os.path.exists(os.path.join(dues, "2026-12-06 Endema"))
    assert _ls(dues, "2026-12-05 Dia") == ["Analogiques", "DSC_0001_xexifm.jpg", "DSC_0005_xexifm.jpg", "DSC_0007_xexifm.jpg", "TOTES"]
    assert len(_ls(dues, "2026-12-05 Dia", "TOTES")) == 16
    assert carpetes.llegeix_tria("2026-12-05 Dia")["canvis"] == [[os.path.join(dues, "2026-12-05 Dia", "TOTES", "DSC_0005_2.JPG"), True]]
    assert "2026-12-06 Endema" not in carpetes.tries_a_mitges()


@pytest.mark.parametrize("connectat", [True, False])
def test_la_copia_de_seguretat_fa_el_mateix(dues, f, tmp_path, connectat):
    """Moure, ajuntar i canviar el nom, i a la copia no s'ha de tornar a copiar res (ni quedar-hi repetit)."""
    desti = str(tmp_path / "G" / "copia")
    os.makedirs(os.path.dirname(desti))
    config.actualitza({"copia": {"desti": desti}})
    _carpeta(dues, "2026-12-06 Endema", {7: D(2026, 12, 6, 12)})
    exportar.copia_seguretat(f)
    if not connectat:
        os.rename(desti, desti + "_fora")
    organitza.mou_fotos(f, "2026-12-05 Dia", _totes(dues, "2026-12-05 Dia", 4, 5, 6), "2026-12-05 Tarda", nova=True)
    organitza.ajunta(f, "2026-12-06 Endema", "2026-12-05 Tarda")
    carpetes.reanomena(f, [["2026-12-05 Tarda", "2026-12-05 Vespre"]])
    if not connectat:
        assert exportar.renoms_pendents()
        os.rename(desti + "_fora", desti)
    r = exportar.copia_seguretat(f)
    assert r["copiats"] == 0 and r["nomes_copia"] == 0, r
    assert not exportar.renoms_pendents()
    fitxers_de = lambda d: sorted(os.path.relpath(os.path.join(dp, n), d) for dp, _x, fn in os.walk(d) for n in fn)
    assert [x for x in fitxers_de(desti) if x.startswith("2026-12")] == [x for x in fitxers_de(dues) if x.startswith("2026-12")]
    assert not os.path.exists(os.path.join(desti, "2026-12-06 Endema"))


def test_el_que_no_es_pot_fer(dues, f):
    una = _totes(dues, "2026-12-05 Dia", 1)
    for desti, nova in (("2026-09 Catalunya nord", False), ("Sense classificar", False), ("2026-12-05 Dia", False), ("No hi es", False),
                        ("..", True), ("a/b", True), ("2026-01 Costa Rica X", True), ("_per_esborrar", True)):
        with pytest.raises(RuntimeError):
            organitza.mou_fotos(f, "2026-12-05 Dia", una, desti, nova=nova)
    with pytest.raises(RuntimeError):       # una foto que no es d'aquesta carpeta
        organitza.mou_fotos(f, "2026-12-05 Dia", [os.path.join(dues, "Sense classificar", "IMG_1.JPG")], "2026-12-05 X", nova=True)
    with pytest.raises(RuntimeError):
        organitza.ajunta(f, "2026-09 Catalunya nord", "2026-12-05 Dia")
    assert exportar._una_copia.acquire(blocking=False)
    try:
        with pytest.raises(RuntimeError, match="copia de seguretat"):
            organitza.mou_fotos(f, "2026-12-05 Dia", una, "2026-12-05 X", nova=True)
    finally:
        exportar._una_copia.release()
    assert len(_ls(dues, "2026-12-05 Dia", "TOTES")) == 12
    assert not os.path.exists(os.path.join(dues, "2026-12-05 X"))


def test_reanomena_no_toca_les_que_no_s_han_de_tocar(dues, f):
    r = carpetes.reanomena(f, [["Sense classificar", "2026-12-05 Y"], ["2026-12-05 Dia", "_per_esborrar"], ["2026-12-05 Dia", "2026-12-05 dia"]])
    assert [e[0] for e in r["errors"]] == ["Sense classificar", "2026-12-05 Dia"]
    assert r["fetes"] == [["2026-12-05 Dia", "2026-12-05 dia"]]


def test_cada_dia_diu_a_quina_carpeta_aniria(dues, f):
    _carpeta(dues, "2026-12-04 Viatge llarg", {20: D(2026, 12, 4, 12), 21: D(2026, 12, 7, 12)})
    r = importar.analitza(f)
    assert {d["dia"]: d["carpeta"] for d in r["dies"]} == {"2026-12-05": "2026-12-05 Dia", "2026-12-06": "2026-12-04 Viatge llarg", "2026-12-20": ""}
    assert r["opcions"]["agrupa"] == "viatge"


def test_les_dates_que_ja_se_saben_hi_van(dues, f):
    p = _totes(dues, "2026-12-05 Dia", 4)[0]
    fitxers.posa_dates([dict(x) for x in fitxers.recorre(os.path.join(dues, "2026-12-05 Dia"))])
    organitza.mou_fotos(f, "2026-12-05 Dia", [p], "2026-12-05 Tarda", nova=True)
    claus = [k.split("|")[0] for k in fitxers._cau()]
    assert p not in claus and p.replace("2026-12-05 Dia", "2026-12-05 Tarda") in claus
