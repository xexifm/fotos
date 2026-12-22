# -*- coding: utf-8 -*-
import datetime as dt
import os

from PIL import Image

from nucli import carpetes, config, exportar, fitxers, importar, marca


def test_grups_per_dies():
    d = dt.date
    dies = [d(2026, 9, 11), d(2026, 9, 12), d(2026, 9, 14), d(2026, 9, 20), d(2026, 12, 5)]
    assert importar.proposa_grups(dies, 1) == [[0, 1, 2], [3], [4]]
    assert importar.proposa_grups(dies, 0) == [[0, 1], [2], [3], [4]]
    assert importar.text_dies(d(2026, 12, 5), d(2026, 12, 6)) == "5-6 de desembre de 2026"
    assert importar.text_dies(d(2026, 8, 3), d(2026, 8, 3)) == "3 d'agost de 2026"
    assert importar.text_dies(d(2026, 1, 30), d(2026, 2, 2)) == "30 de gener - 2 de febrer de 2026"


def test_dia_acaba_a_les_6():
    assert fitxers.dia_de(dt.datetime(2026, 12, 7, 2, 0), 6) == dt.date(2026, 12, 6)
    assert fitxers.dia_de(dt.datetime(2026, 12, 7, 7, 0), 6) == dt.date(2026, 12, 7)


def test_analitza(entorn, f):
    r = importar.analitza(f)
    # 15 fotos x 2 (JPG + NEF) = 30 fitxers; les 7 de setembre ja hi son
    assert r["total"] == 30
    assert r["n_amb"] == 14
    assert r["n_sense"] == 16
    assert [x["carpeta"] for x in r["amb_copia"]] == ["2026-09 Catalunya nord"]
    # dies: 5/12, 6/12 (la de les 2 de la nit del 7 compta com el 6), 20/12
    assert [x["dia"] for x in r["dies"]] == ["2026-12-05", "2026-12-06", "2026-12-20"]
    assert r["dies"][1]["n_foto"] == 3 and r["dies"][1]["n_raw"] == 3
    # 5 i 6 junts; el 20 a part
    assert [g["dies"] for g in r["grups"]] == [[0, 1], [2]]
    assert r["grups"][0]["nom"] == "2026-12-05 "          # amb el primer dia (s'ordenen be encara que n'hi hagi moltes el mateix mes)
    assert all(isinstance(x["t"], int) for d in r["dies"] for x in d["fitxers"])     # per partir un dia en sessions
    assert "2026-09 Catalunya nord" in r["carpetes"]
    assert "Sense classificar" not in r["carpetes"] and "XnViewMP" not in r["carpetes"]


def test_analitza_proposa_carpeta_existent(entorn, f):
    # una foto de setembre que no es a TOTES: ha de proposar afegir-la a la carpeta
    from conftest import foto
    foto(os.path.join(entorn["card"], "100D3300", "DSC_0900.JPG"), dt.datetime(2026, 9, 12, 18))
    r = importar.analitza(f)
    g = [g for g in r["grups"] if r["dies"][g["dies"][0]]["dia"] == "2026-09-12"][0]
    assert g["carpeta"] == "2026-09 Catalunya nord"


def test_importa_fa_carpeta_totes_i_logo(entorn, f):
    r = importar.analitza(f)
    dies = [r["dies"][i] for i in r["grups"][0]["dies"]]
    paths = [x["path"] for d in dies for x in d["fitxers"]]
    res = importar.importa(f, [{"accio": "nova", "nom": "2026-12 Prova", "logo": True, "fitxers": paths}])
    desti = os.path.join(entorn["bib"], "2026-12 Prova")
    totes = sorted(os.listdir(os.path.join(desti, "TOTES")))
    assert len(totes) == 12 and "DSC_0012.NEF" in totes
    dalt = sorted(n for n in os.listdir(desti) if os.path.isfile(os.path.join(desti, n)))
    assert dalt == ["DSC_%04d_xexifm.jpg" % i for i in range(8, 14)]
    assert res["fetes"][0]["copiats"] == 12 and res["fetes"][0]["logo"] == 6
    # la data es conserva
    o = os.path.join(desti, "TOTES", "DSC_0008.JPG")
    assert int(os.path.getmtime(o)) == int(os.path.getmtime(paths[0]))
    assert int(os.path.getmtime(os.path.join(desti, "DSC_0008_xexifm.jpg"))) == int(os.path.getmtime(o))
    # tornar-ho a fer no repeteix res
    res2 = importar.importa(f, [{"accio": "nova", "nom": "2026-12 Prova", "logo": True, "fitxers": paths}])
    assert res2["fetes"][0]["copiats"] == 0 and res2["fetes"][0]["ja_hi_eren"] == 12 and res2["fetes"][0]["logo"] == 0
    # i ara ja tenen copia
    r2 = importar.analitza(f)
    assert r2["n_sense"] == 4


def test_importa_sense_raw(entorn, f):
    r = importar.analitza(f)
    paths = [x["path"] for x in r["dies"][2]["fitxers"]]
    importar.importa(f, [{"accio": "nova", "nom": "2026-12 Nadal", "logo": False, "fitxers": paths}], {"raw": False})
    assert sorted(os.listdir(os.path.join(entorn["bib"], "2026-12 Nadal", "TOTES"))) == ["DSC_0014.JPG", "DSC_0015.JPG"]


def test_nom_dolent(entorn, f):
    import pytest
    with pytest.raises(RuntimeError):
        importar.importa(f, [{"accio": "nova", "nom": "2026-12 A/B", "fitxers": []}])


def test_copia_segura_no_trepitja(tmp_path):
    a = tmp_path / "a" / "X.JPG"
    a.parent.mkdir()
    a.write_bytes(b"1234")
    d = tmp_path / "d"
    d.mkdir()
    (d / "X.JPG").write_bytes(b"diferent!")
    p, com = importar.copia_segura(str(a), str(d))
    assert com == "renomenat" and p.endswith("X_2.JPG") and (d / "X.JPG").read_bytes() == b"diferent!"
    p, com = importar.copia_segura(str(a), str(d))
    assert com == "ja_hi_era"


def test_marca_gira_i_posa_logo(entorn, tmp_path):
    from conftest import foto
    o = foto(str(tmp_path / "v.jpg"), dt.datetime(2026, 1, 1), color=(10, 10, 10), mida=(300, 200), orientacio=6)
    m = marca.opcions()
    d = str(tmp_path / "v_xexifm.jpg")
    assert marca.aplica(o, d, m)
    im = Image.open(d)
    assert im.size == (200, 300)                      # girada de debo
    assert im.getexif().get(0x0112) == 1
    assert im.getexif().get_ifd(0x8769).get(36867) == "2026:01:01 00:00:00"
    # el logo es a baix a la dreta: 10% de 300 = 30 px d'ample
    px = im.convert("RGB").load()
    assert px[200 - 15, 300 - 7][0] > 120             # blanc del logo
    assert px[20, 20][0] < 40                         # la resta, fosca
    assert not marca.aplica(o, d, m)                  # no sobreescriu


def test_carpetes_i_estructura_nova(entorn, f):
    l = carpetes.llista(f)
    per = {x["nom"]: x for x in l["carpetes"]}
    assert per["2026-09 Catalunya nord"]["estat"] == "antiga"
    assert per["Sense classificar"]["estat"] == "no_tocar"
    assert "XnViewMP" not in per
    p = carpetes.pla(f)
    assert [x["nom"] for x in p["carpetes"]] == ["2026-09 Catalunya nord"]
    cnt = p["carpetes"][0]["comptes"]
    assert cnt == {"puja": 2, "duplicat": 3, "logo": 1, "treu_antiga": 1}
    r = carpetes.aplica(f, ["2026-09 Catalunya nord"])
    cn = os.path.join(entorn["bib"], "2026-09 Catalunya nord")
    dalt = sorted(n for n in os.listdir(cn) if os.path.isfile(os.path.join(cn, n)))
    assert dalt == ["DSC_0001_xexifm.jpg", "DSC_0003_xexifm.jpg", "DSC_0005_xexifm.jpg"]
    assert not os.path.exists(os.path.join(cn, "+ XEXIFM"))
    assert os.path.isfile(os.path.join(cn, "Analogiques", "scan1.jpg"))   # no es toca
    assert len(os.listdir(os.path.join(cn, "TOTES"))) == 14
    # els duplicats no s'han perdut: son a _per_esborrar (fora de Windows)
    assert r["fetes"][0]["duplicats"] == 3
    assert sorted(os.listdir(os.path.join(entorn["bib"], "_per_esborrar", "2026-09 Catalunya nord"))) == \
        ["DSC_0001.JPG", "DSC_0003.JPG", "DSC_0005.JPG"]
    l2 = carpetes.llista(f)
    assert {x["nom"]: x for x in l2["carpetes"]}["2026-09 Catalunya nord"]["estat"] == "nova"
    assert "_per_esborrar" not in {x["nom"] for x in l2["carpetes"]}
    # i les fotos de la targeta continuen tenint copia
    assert importar.analitza(f)["n_amb"] == 14


def test_estructura_sense_totes(entorn, f):
    from conftest import foto
    lo = os.path.join(entorn["bib"], "2025-05 Lola 32")
    foto(os.path.join(lo, "DSC_0264.JPG"), dt.datetime(2025, 5, 3))
    foto(os.path.join(lo, "+ XEXIFM", "DSC_0264_xexifm.jpg"), dt.datetime(2025, 5, 3))
    foto(os.path.join(lo, "DSC_0271.JPG"), dt.datetime(2025, 5, 3))
    carpetes.aplica(f, ["2025-05 Lola 32"])
    assert sorted(os.listdir(os.path.join(lo, "TOTES"))) == ["DSC_0264.JPG", "DSC_0271.JPG"]
    assert sorted(n for n in os.listdir(lo) if os.path.isfile(os.path.join(lo, n))) == ["DSC_0264_xexifm.jpg", "DSC_0271_xexifm.jpg"]


def test_tria_no_toca_fora_de_la_carpeta(entorn, f):
    p = os.path.join(entorn["bib"], "Sense classificar", "IMG_1.JPG")
    carpetes.aplica_tria(f, "2026-09 Catalunya nord", treu=[p])
    assert os.path.exists(p)


def test_logo_solta(entorn, f, tmp_path):
    from conftest import foto
    d = tmp_path / "solta"
    foto(str(d / "a.jpg"), dt.datetime(2026, 1, 1))
    foto(str(d / "sub" / "b.jpg"), dt.datetime(2026, 1, 1))
    r = carpetes.logo_solta(f, str(d))
    assert os.listdir(os.path.join(str(d), "+ XEXIFM")) == ["a_xexifm.jpg"] and r["fetes"] == 1


def test_ignorar(entorn, f):
    r = importar.analitza(f)
    claus = [fitxers.clau(x["nom"], x["mida"]) for x in r["dies"][2]["fitxers"]]
    importar.ignora(claus)
    r2 = importar.analitza(f)
    assert r2["n_ignorades"] == 4 and len(r2["dies"]) == 2
    importar.ignora([], treu=True)
    assert len(importar.analitza(f)["dies"]) == 3


def test_config_primer_cop(tmp_path, monkeypatch):
    monkeypatch.setenv("FOTOS_DADES", str(tmp_path / "d"))
    c = config.carrega()
    assert c["estructura"]["totes"] == "TOTES" and c["marca"]["mida"] == 10
    assert "biblioteca" in config.falta_per_comencar(c)


def test_foto_retocada_no_allarga_el_viatge(entorn, f):
    # una foto de la tria modificada un mes despres no fa que el 20/12 sigui de Catalunya nord
    p = os.path.join(entorn["bib"], "2026-09 Catalunya nord", "DSC_0001.JPG")
    t = dt.datetime(2026, 12, 20, 12).timestamp()
    os.utime(p, (t, t))
    r = importar.analitza(f)
    assert all(g["carpeta"] == "" for g in r["grups"])


def test_importa_nomes_a_totes_i_tria(entorn, f):
    """Des del 8/12/2026: importar nomes copia a TOTES; el logo es posa en acceptar la tria."""
    r = importar.analitza(f)
    paths = [x["path"] for x in r["dies"][0]["fitxers"]]
    importar.importa(f, [{"accio": "nova", "nom": "2026-12 N", "fitxers": paths}])
    desti = os.path.join(entorn["bib"], "2026-12 N")
    assert not [n for n in os.listdir(desti) if os.path.isfile(os.path.join(desti, n))]
    fo = carpetes.fotos("2026-12 N")
    assert fo["dalt"] == [] and len(fo["totes"]) == 3 and not any(x["a_dalt"] for x in fo["totes"])
    # tria: dues a la carpeta
    t = [x["path"] for x in fo["totes"]]
    res = carpetes.aplica_tria(f, "2026-12 N", posa=t[:2])
    assert len(res["posades"]) == 2
    fo = carpetes.fotos("2026-12 N")
    assert len(fo["dalt"]) == 2 and [x["a_dalt"] for x in fo["totes"]] == [True, True, False]
    assert fo["totes"][0]["dalt_path"] == fo["dalt"][0]["path"] and fo["dalt"][0]["totes_path"] == t[0]
    assert fo["dalt"][0]["nom"].endswith("_xexifm.jpg")
    # canvi d'opinio: una fora i l'altra a dins, en una sola passada
    res = carpetes.aplica_tria(f, "2026-12 N", posa=[t[2]], treu=[fo["totes"][0]["dalt_path"]])
    assert len(res["tretes"]) == 1 and len(res["posades"]) == 1
    fo = carpetes.fotos("2026-12 N")
    assert [x["a_dalt"] for x in fo["totes"]] == [False, True, True]
    assert all(os.path.exists(p) for p in t)          # TOTES no es toca mai


def test_tria_no_toca_res_de_fora(entorn, f):
    r = importar.analitza(f)
    paths = [x["path"] for x in r["dies"][0]["fitxers"]]
    importar.importa(f, [{"accio": "nova", "nom": "2026-12 N", "fitxers": paths}])
    fo = carpetes.fotos("2026-12 N")
    p = os.path.join(entorn["bib"], "Sense classificar", "IMG_1.JPG")
    res = carpetes.aplica_tria(f, "2026-12 N", posa=[p], treu=[p, fo["totes"][0]["path"]])
    assert os.path.exists(p) and os.path.exists(fo["totes"][0]["path"])
    assert res["posades"] == [] and res["tretes"] == []


def test_tria_sense_logo_no_treu_res(entorn, f):
    """Si no troba el PNG del logo, peta abans de treure cap foto."""
    import pytest
    r = importar.analitza(f)
    paths = [x["path"] for x in r["dies"][0]["fitxers"]]
    importar.importa(f, [{"accio": "nova", "nom": "2026-12 N", "fitxers": paths}])
    fo = carpetes.fotos("2026-12 N")
    carpetes.aplica_tria(f, "2026-12 N", posa=[fo["totes"][0]["path"]])
    fo = carpetes.fotos("2026-12 N")
    config.actualitza({"marca": {"fitxer": os.path.join(entorn["bib"], "no_hi_es.png")}})
    os.rename(config.fitxer_marca(), config.fitxer_marca() + ".amagat") if os.path.isfile(config.fitxer_marca()) else None
    with pytest.raises(RuntimeError):
        carpetes.aplica_tria(f, "2026-12 N", posa=[fo["totes"][1]["path"]], treu=[fo["dalt"][0]["path"]])
    assert os.path.exists(fo["dalt"][0]["path"])


def _importa_n(f, nom="2026-12 N", logo=False):
    r = importar.analitza(f)
    paths = [x["path"] for x in r["dies"][0]["fitxers"]]
    importar.importa(f, [{"accio": "nova", "nom": nom, "logo": logo, "fitxers": paths}])
    return nom


def test_una_carpeta_igual_que_la_llista(entorn, f):
    nom = _importa_n(f, logo=True)
    l = {x["nom"]: x for x in carpetes.llista(f)["carpetes"]}
    for n in (nom, "2026-09 Catalunya nord"):
        u = dict(carpetes.una(n)); u.pop("portada"); a = dict(l[n]); a.pop("portada")
        assert u == a
    assert carpetes.una("no hi es") is None


def test_tria_es_desa(entorn, f):
    assert carpetes.llegeix_tria("X") == {}
    carpetes.desa_tria("X", {"canvis": [["a", True]], "vistes": ["a"], "pos": "a", "brossa": 1})
    assert carpetes.llegeix_tria("X") == {"canvis": [["a", True]], "vistes": ["a"], "pos": "a"}
    carpetes.desa_tria("X", {"canvis": []})
    assert carpetes.llegeix_tria("X") == {}


def test_exporta(entorn, f, tmp_path):
    nom = _importa_n(f, logo=True)
    r = exportar.exporta(f, nom, costat=30, qualitat=80, zip=True, carpeta=str(tmp_path / "exp"))
    assert r["n"] == 3 and os.path.isfile(r["zip"])
    assert sorted(os.listdir(r["desti"])) == ["DSC_%04d_xexifm.jpg" % i for i in (8, 9, 10)]
    from PIL import Image
    with Image.open(os.path.join(r["desti"], "DSC_0008_xexifm.jpg")) as im:
        assert max(im.size) == 30


def test_copia_de_seguretat(entorn, f, tmp_path):
    desti = str(tmp_path / "copia" / "FOTOS")
    os.makedirs(os.path.dirname(desti))
    r = exportar.copia_seguretat(f, desti)
    assert r["copiats"] == r["n"] and r["n"] > 10 and not r["errors"]
    assert not os.path.exists(os.path.join(desti, "XnViewMP"))      # les ignorades no
    assert exportar.estat_copia()["dies"] == 0
    # la segona vegada no copia res; un fitxer canviat guarda la versio vella
    p = os.path.join(entorn["bib"], "Sense classificar", "IMG_1.JPG")
    with open(p, "ab") as fh:
        fh.write(b"x")
    r = exportar.copia_seguretat(f, desti)
    assert r["copiats"] == 1 and r["versions"] == 1
    # una foto que s'esborra de la biblioteca es queda a la copia
    os.remove(p)
    r = exportar.copia_seguretat(f, desti)
    assert r["copiats"] == 0 and r["nomes_copia"] == 1
    assert os.path.isfile(os.path.join(desti, "Sense classificar", "IMG_1.JPG"))


def test_copia_no_dins_la_biblioteca(entorn, f):
    import pytest
    with pytest.raises(RuntimeError):
        exportar.copia_seguretat(f, os.path.join(entorn["bib"], "copia"))


def test_ja_en_tens_copia_les_mes_recents_primer(entorn, f):
    r = importar.analitza(f)
    paths = [x["path"] for i in r["grups"][0]["dies"] for x in r["dies"][i]["fitxers"]]
    importar.importa(f, [{"accio": "nova", "nom": "2026-12-05 Prova", "fitxers": paths}])
    r = importar.analitza(f)
    assert [x["carpeta"] for x in r["amb_copia"]] == ["2026-12-05 Prova", "2026-09 Catalunya nord"]


def test_carpetes_per_data(entorn, f):
    for n in ("2026-12 Abans", "2026-12-20 Despres", "2026-12-03 Primer"):
        os.makedirs(os.path.join(entorn["bib"], n))
    noms = [x["nom"] for x in carpetes.llista(f)["carpetes"] if x["any"]]
    assert noms.index("2026-12-20 Despres") < noms.index("2026-12-03 Primer") < noms.index("2026-12 Abans")


def test_zoom_dona_el_jpeg_tal_qual(entorn):
    from nucli import miniatures
    p = next(os.path.join(dp, n) for dp, _d, fn in os.walk(entorn["card"]) for n in fn if n.endswith(".JPG"))
    with open(p, "rb") as fh:
        assert miniatures.miniatura(p, "o") == fh.read()


def test_posa_el_dia_al_nom(entorn, f, tmp_path):
    bib = entorn["bib"]
    vell, nou = "2026-09 Catalunya nord", "2026-09-11 Catalunya nord"
    # copia de seguretat feta abans de reanomenar
    desti = str(tmp_path / "copia" / "FOTOS")
    os.makedirs(os.path.dirname(desti))
    exportar.copia_seguretat(f, desti)
    # unes marques de la tria (van per ruta)
    k = os.path.join(bib, vell, "TOTES", "DSC_0002.JPG")
    carpetes.desa_tria(vell, {"canvis": [[k, True]], "vistes": [k], "pos": k})
    P = carpetes.pla_noms(f)
    x = [x for x in P["carpetes"] if x["nom"] == vell][0]
    assert x["nou"] == nou and x["abans"] == 0              # Analogiques (escanejos) no compta
    assert all(y["nom"] != "Sense classificar" for y in P["carpetes"])
    r = carpetes.reanomena(f, [[vell, nou]])
    assert r["fetes"] == [[vell, nou]] and not r["errors"]
    assert os.path.isdir(os.path.join(bib, nou)) and not os.path.exists(os.path.join(bib, vell))
    # les marques segueixen la carpeta
    k2 = os.path.join(bib, nou, "TOTES", "DSC_0002.JPG")
    assert carpetes.llegeix_tria(nou) == {"canvis": [[k2, True]], "vistes": [k2], "pos": k2}
    assert carpetes.llegeix_tria(vell) == {}
    # i la copia de seguretat tambe es reanomena (no queda repetida)
    assert os.path.isdir(os.path.join(desti, nou)) and not os.path.exists(os.path.join(desti, vell))
    assert not config.carrega()["copia"]["renoms"]
    r = exportar.copia_seguretat(f, desti)
    assert r["copiats"] == 0
    # ja no es proposa; i una que ja existeix no es trepitja
    assert all(y["nom"] != nou for y in carpetes.pla_noms(f)["carpetes"])
    assert carpetes.reanomena(f, [["Sense classificar", nou]])["errors"]


def test_reanomena_amb_la_copia_desconnectada(entorn, f, tmp_path):
    desti = str(tmp_path / "copia" / "FOTOS")
    os.makedirs(os.path.dirname(desti))
    exportar.copia_seguretat(f, desti)
    os.rename(desti, desti + "_fora")                       # el disc no hi es
    carpetes.reanomena(f, [["2026-09 Catalunya nord", "2026-09-11 Catalunya nord"]])
    assert config.carrega()["copia"]["renoms"] == [["2026-09 Catalunya nord", "2026-09-11 Catalunya nord"]]
    os.rename(desti + "_fora", desti)                       # el torna a connectar
    r = exportar.copia_seguretat(f, desti)
    assert r["copiats"] == 0 and os.path.isdir(os.path.join(desti, "2026-09-11 Catalunya nord"))
    assert not config.carrega()["copia"]["renoms"]


def test_logo_que_no_es_perdi(tmp_path):
    from PIL import Image, ImageDraw
    # un logo gris (123) amb un halo, com el de debo
    lg = Image.new("RGBA", (200, 80), (0, 0, 0, 0))
    d = ImageDraw.Draw(lg)
    d.rectangle((10, 10, 190, 70), fill=(80, 80, 80, 60))
    d.rectangle((30, 25, 170, 55), fill=(123, 123, 123, 255))
    p = str(tmp_path / "logo.png")
    lg.save(p)
    m = {"fitxer": p, "mida": 50, "cantonada": "baix_dreta", "marge": 0, "opacitat": 100}

    def to_del_logo(fons, contrast):
        im = Image.new("RGB", (400, 300), (fons,) * 3)
        marca.posa(im, dict(m, contrast=contrast))
        return im.getpixel((300, 260))[0]           # al mig de les lletres

    assert to_del_logo(125, 0) == 123               # 0: com sempre
    assert abs(to_del_logo(125, 25) - 125) >= 60    # fons del mateix gris: es separa
    assert to_del_logo(150, 25) < 123               # fons clar: mes fosc
    assert to_del_logo(100, 25) > 123               # fons fosc: mes clar
    assert to_del_logo(20, 25) == 123               # ja es veu: no es toca
    assert to_del_logo(240, 25) == 123
