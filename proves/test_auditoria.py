# -*- coding: utf-8 -*-
"""Errors trobats a l'auditoria del 26/12/2026 (cada prova en reprodueix un)."""
import datetime as dt
import os
import shutil
import time

import pytest

from conftest import foto, raw
from nucli import carpetes, config, exportar, feines, fitxers, importar


def _espera(cond, segons=5):
    fi = time.time() + segons
    while time.time() < fi:
        if cond():
            return True
        time.sleep(0.02)
    return False


# ------------------------------------------------------------------ importar
def test_copiada_amb_un_altre_nom_no_es_torna_a_proposar(entorn, f):
    """La comptadora de la camera ha tornat a zero: DSC_0001 ja hi era (una altra foto) i la nova
       va quedar com a DSC_0001_2. La targeta ha de dir que ja en tens copia."""
    totes = os.path.join(entorn["bib"], "2026-12-20 Sopar", "TOTES")
    foto(os.path.join(totes, "DSC_0777.JPG"), dt.datetime(2026, 12, 20, 21), mida=(80, 40))
    nova = foto(os.path.join(entorn["card"], "101D3300", "DSC_0777.JPG"), dt.datetime(2026, 12, 21, 21), mida=(300, 200))
    importar.importa(f, [{"accio": "afegir", "nom": "2026-12-20 Sopar", "fitxers": [nova]}])
    assert os.path.isfile(os.path.join(totes, "DSC_0777_2.JPG"))
    r = importar.analitza(f)
    assert nova not in [x["path"] for d in r["dies"] for x in d["fitxers"]]


def test_dos_grups_al_mateix_lloc_es_distingeixen(entorn, f):
    r = importar.analitza(f)
    a, b = [[x["path"] for x in r["dies"][i]["fitxers"]] for i in (0, 1)]
    res = importar.importa(f, [{"k": "g0", "accio": "nova", "nom": "2026-12-05 Dos", "fitxers": a},
                               {"k": "g9", "accio": "nova", "nom": "2026-12-05 Dos", "fitxers": b}])
    assert [x["k"] for x in res["fetes"]] == ["g0", "g9"]


def test_afegir_a_una_carpeta_que_ja_no_hi_es(entorn, f):
    r = importar.analitza(f)
    with pytest.raises(RuntimeError):
        importar.importa(f, [{"accio": "afegir", "nom": "2026-07 Reanomenada", "fitxers": [r["dies"][0]["fitxers"][0]["path"]]}])
    assert not os.path.exists(os.path.join(entorn["bib"], "2026-07 Reanomenada"))


def test_targeta_treta_a_mitges_para(entorn, f):
    r = importar.analitza(f)
    fx = [x["path"] for d in r["dies"] for x in d["fitxers"]]
    shutil.rmtree(os.path.dirname(entorn["card"]))
    with pytest.raises(RuntimeError, match="targeta"):
        importar.importa(f, [{"accio": "nova", "nom": "2026-12-05 A mitges", "fitxers": fx}])


def test_copia_que_falla_no_deixa_part(entorn, tmp_path, monkeypatch):
    o = foto(str(tmp_path / "o" / "A.JPG"), dt.datetime(2026, 1, 1))

    def peta(a, b):
        with open(b, "wb") as fh:
            fh.write(b"mig")
        raise OSError("lectura")
    monkeypatch.setattr(importar.shutil, "copyfile", peta)
    d = str(tmp_path / "d")
    with pytest.raises(OSError):
        importar.copia_segura(o, d)
    assert os.listdir(d) == []


# ------------------------------------------------------------------ configuracio i marques
def test_config_que_no_es_pot_llegir_un_moment_no_es_perd(entorn, monkeypatch):
    abans = open(config.ruta_config(), encoding="utf-8").read()
    obre = open

    def ocupat(p, *a, **k):
        if str(p) == config.ruta_config():
            raise PermissionError("l'antivirus el te obert")
        return obre(p, *a, **k)
    monkeypatch.setattr("builtins.open", ocupat)
    c = config.carrega()
    monkeypatch.undo()
    assert c["carpetes"]["biblioteca"] == entorn["bib"]
    assert obre(os.path.join(os.path.dirname(entorn["bib"]), "dades", "config.json"), encoding="utf-8").read() == abans


def test_config_malmesa_se_n_guarda_una_copia(entorn):
    with open(config.ruta_config(), "w") as fh:
        fh.write('{"carpetes": {"bib')
    config.carrega()
    assert any(n.startswith("config.json.malmes") for n in os.listdir(config.carpeta_dades()))


# ------------------------------------------------------------------ copia de seguretat
def _amb_copia(tmp_path):
    desti = str(tmp_path / "G" / "copia")
    os.makedirs(os.path.dirname(desti), exist_ok=True)
    config.actualitza({"copia": {"desti": desti}})
    return desti


def test_copia_que_falla_conserva_la_versio_que_hi_havia(entorn, f, tmp_path, monkeypatch):
    desti = _amb_copia(tmp_path)
    p = foto(os.path.join(entorn["bib"], "2026-05 X", "TOTES", "A.JPG"), dt.datetime(2026, 5, 1))
    exportar.copia_seguretat(f)
    foto(p, dt.datetime(2026, 5, 2), mida=(200, 100))
    copia = os.path.join(desti, "2026-05 X", "TOTES", "A.JPG")
    vella = open(copia, "rb").read()
    bo = shutil.copyfile
    monkeypatch.setattr(exportar.shutil, "copyfile", lambda a, b: (_ for _ in ()).throw(OSError("lectura")) if a == p else bo(a, b))
    r = exportar.copia_seguretat(f)
    assert len(r["errors"]) == 1
    assert os.path.isfile(copia) and open(copia, "rb").read() == vella


def test_copia_amb_una_foto_treta_mentrestant_no_es_un_error(entorn, f, tmp_path, monkeypatch):
    """La copia va alhora amb la tria: una foto que s'en va a la paperera a mig fer no compta com a error."""
    _amb_copia(tmp_path)
    p = foto(os.path.join(entorn["bib"], "2026-05 X", "ZZ_xexifm.jpg"), dt.datetime(2026, 5, 1))
    recorre = exportar._recorre_tot

    def i_despres_la_treu(arrel, ign):
        out = recorre(arrel, ign)
        if arrel == entorn["bib"] and os.path.exists(p):
            os.remove(p)
        return out
    monkeypatch.setattr(exportar, "_recorre_tot", i_despres_la_treu)
    r = exportar.copia_seguretat(f)
    assert r["errors"] == []
    assert config.carrega()["copia"]["ultima"]


def test_copia_si_es_desconnecta_el_disc_para(entorn, f, tmp_path, monkeypatch):
    desti = _amb_copia(tmp_path)

    def desconnecta(a, b):
        shutil.rmtree(os.path.dirname(desti), ignore_errors=True)
        raise OSError("dispositiu no preparat")
    monkeypatch.setattr(exportar.shutil, "copyfile", desconnecta)
    with pytest.raises(RuntimeError):
        exportar.copia_seguretat(f)
    assert not config.carrega()["copia"]["ultima"]


def test_copia_no_trepitja_la_configuracio(entorn, f, tmp_path, monkeypatch):
    """La copia dura hores: el que es canvii a Configuracio mentrestant s'ha de quedar."""
    _amb_copia(tmp_path)
    bo = shutil.copyfile

    def i_mentrestant(a, b):
        config.actualitza({"importar": {"raw": False}})
        importar.ignora(["X.JPG|1"])
        return bo(a, b)
    monkeypatch.setattr(exportar.shutil, "copyfile", i_mentrestant)
    exportar.copia_seguretat(f)
    c = config.carrega()
    assert c["importar"]["raw"] is False and c["ignorades"] == ["X.JPG|1"] and c["copia"]["ultima"]


# ------------------------------------------------------------------ feines
def test_la_copia_en_pausa_no_bloqueja_la_resta():
    G = feines.Gestor()

    def llarga(f):
        while True:
            f.comprova()
            time.sleep(0.01)
    a = G.comenca("copia", "Copia", llarga, exclusiva=False)
    G.pausa(a)
    assert _espera(lambda: a.estat == "aturada")
    b = G.troba(a.continua_a)
    G.reprendre(b)
    assert _espera(lambda: b.estat == "corrent")
    c = G.comenca("tria", "Tria", lambda f: "fet", exclusiva=True)
    assert _espera(lambda: c.estat == "fet"), c.estat
    assert [x.id for x in G.en_marxa()] == [b.id]
    G.atura_tot()
    assert b.estat == "aturada"


# ------------------------------------------------------------------ marca d'aigua
def test_mostres_marca_de_la_targeta(entorn):
    import api
    shutil.rmtree(entorn["bib"] + "/2026-09 Catalunya nord", ignore_errors=True)
    m = api.Api().mostres_marca()
    assert any(entorn["card"] in x["path"] for x in m)


def test_exportar_diu_si_n_hi_ha_de_velles(entorn, f, tmp_path):
    d = os.path.join(entorn["bib"], "2026-05 X")
    for n in ("A", "B"):
        foto(os.path.join(d, n + "_xexifm.jpg"), dt.datetime(2026, 5, 1))
    out = str(tmp_path / "out")
    exportar.exporta(f, "2026-05 X", costat=40, carpeta=out)
    os.remove(os.path.join(d, "B_xexifm.jpg"))
    r = exportar.exporta(f, "2026-05 X", costat=40, carpeta=out)
    assert r["n"] == 1 and r["velles"] == 1
