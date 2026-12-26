# -*- coding: utf-8 -*-
"""
El pont entre la finestra (HTML/JS) i el programa (Python).

Cada metode public d'aquesta classe es pot cridar des de JavaScript com
`pywebview.api.nom(...)` i torna un Promise. Tot el que triga es fa com a
Feina (nucli/feines.py): el metode torna l'id i la finestra en va
preguntant l'estat.
"""
import os
import threading

from nucli import carpetes, config, exportar, importar, marca, miniatures, organitza, sistema
from nucli.feines import GESTOR, llista_reports

# tipus de feina -> (titol, funcio, exclusiva)
FEINES = {
    "analitza": ("Mirant que hi ha a la targeta", importar.analitza, False),
    "importa": ("Creant les carpetes", importar.importa, True),
    "carpetes": ("Llegint la biblioteca", carpetes.llista, False),
    "pla_estructura": ("Mirant com passar a l'estructura nova", carpetes.pla, False),
    "estructura": ("Passant a l'estructura nova", carpetes.aplica, True),
    "pla_noms": ("Mirant el primer dia de cada carpeta", carpetes.pla_noms, False),
    "reanomena": ("Posant el dia al nom de les carpetes", carpetes.reanomena, True),
    "mou_fotos": ("Movent fotos de carpeta", organitza.mou_fotos, True),
    "ajunta": ("Ajuntant dues carpetes", organitza.ajunta, True),
    "tria": ("Aplicant la tria", carpetes.aplica_tria, True),
    "exporta": ("Exportant per compartir", exportar.exporta, True),
    # nomes llegeix la biblioteca: pot anar mentre importes o tries (pot durar hores)
    "copia": ("Copia de seguretat", exportar.copia_seguretat, False),
    "logo_solta": ("Posant el logo a una carpeta", carpetes.logo_solta, True),
}


class Api:
    def __init__(self):
        self._finestra = None
        self._missatges = []
        self._bloq = threading.Lock()
        GESTOR.en_acabar.append(self._avis_fi)

    def posa_finestra(self, w):
        object.__setattr__(self, "_finestra", w)

    # ------------------------------------------------------------------ inici
    def estat_inicial(self):
        c = config.carrega()
        return {
            "versio": sistema.versio(),
            "config": config.per_a_pantalla(c),
            "biblioteca": config.biblioteca(c),
            "biblioteca_hi_es": bool(config.biblioteca(c)) and os.path.isdir(config.biblioteca(c)),
            "fonts": config.fonts(c),
            "marca": config.fitxer_marca(c),
            "falta": config.falta_per_comencar(c),
            "windows": sistema.ES_WIN,
            "feina": GESTOR.actual.estat_dict(10 ** 9) if GESTOR.actual else None,
            "dades": config.carpeta_dades(),
            "remot": sistema.te_remot(),
            "copia": exportar.estat_copia(c),
        }

    def fonts(self):
        """Les fonts i si estan connectades (la targeta pot entrar i sortir)."""
        return config.fonts()

    # ---------------------------------------------------------- configuracio
    def desa_config(self, canvis):
        c = config.actualitza(canvis or {})
        return {"config": config.per_a_pantalla(c), "biblioteca": config.biblioteca(c),
                "biblioteca_hi_es": bool(config.biblioteca(c)) and os.path.isdir(config.biblioteca(c)),
                "fonts": config.fonts(c), "marca": config.fitxer_marca(c), "falta": config.falta_per_comencar(c)}

    def tria_carpeta(self, actual=""):
        import webview
        w = self._finestra or webview.windows[0]
        r = w.create_file_dialog(webview.FileDialog.FOLDER, directory=actual or "")
        return (r[0] if isinstance(r, (list, tuple)) else r) if r else ""

    def tria_fitxer(self, actual="", filtre="Imatges PNG (*.png)"):
        import webview
        w = self._finestra or webview.windows[0]
        d = os.path.dirname(actual) if actual else ""
        r = w.create_file_dialog(webview.FileDialog.OPEN, directory=d, file_types=(filtre, "Tots (*.*)"))
        return (r[0] if isinstance(r, (list, tuple)) else r) if r else ""

    # ------------------------------------------------------------------ feines
    def comenca(self, tipus, params=None):
        params = dict(params or {})
        if tipus not in FEINES:
            return {"error": "Feina desconeguda: %s" % tipus}
        titol, fn, excl = FEINES[tipus]
        try:
            f = GESTOR.comenca(tipus, params.pop("_titol", titol), fn, exclusiva=excl, **params)
        except RuntimeError as e:
            return {"error": str(e)}
        return {"id": f.id, "en_cua": f.estat == "en_cua",
                "davant": GESTOR.actual.titol if f.estat == "en_cua" and GESTOR.actual else ""}

    def cua(self):
        return GESTOR.en_cua()

    def pausa(self, fid):
        f = GESTOR.troba(fid)
        return bool(f and GESTOR.pausa(f))

    def reprendre(self, fid):
        f = GESTOR.troba(fid)
        return bool(f and GESTOR.reprendre(f))

    def elimina(self, fid):
        f = GESTOR.troba(fid)
        if f:
            f.aturar()
        return True

    def buida_cua(self):
        n = len(GESTOR.cua)
        GESTOR.buida_cua()
        return n

    def feina(self, fid, desde=0, ja=None):
        f = GESTOR.troba(fid)
        return f.estat_dict(desde, ja) if f else None

    def feina_actual(self):
        f = GESTOR.actual
        return f.estat_dict(10 ** 9) if f else None

    def atura(self, fid=None):
        f = GESTOR.troba(fid) if fid else GESTOR.actual
        if f:
            f.aturar()
        return True

    # ------------------------------------------------------------ fotos
    def fotos_carpeta(self, nom):
        try:
            return carpetes.fotos(nom)
        except Exception as e:
            return {"error": str(e)}

    def carpeta_info(self, nom):
        """L'estat d'una sola carpeta (despres d'un canvi, sense tornar a llegir tota la biblioteca)."""
        try:
            return carpetes.una(nom)
        except Exception:
            return None

    def tries_a_mitges(self):
        try:
            return carpetes.tries_a_mitges()
        except Exception:
            return {}

    def tria_llegeix(self, nom):
        return carpetes.llegeix_tria(nom)

    def tria_desa(self, nom, dades):
        try:
            return carpetes.desa_tria(nom, dades)
        except Exception:
            return False

    def estat_copia(self):
        return exportar.estat_copia()

    def miniatura(self, path, mida="p"):
        return miniatures.url(path, mida)

    def ignora(self, claus, treu=False):
        return importar.ignora(claus or [], bool(treu))

    def previsualitza_marca(self, path, canvis=None):
        try:
            return {"src": marca.previsualitza(path, canvis)}
        except Exception as e:
            return {"error": str(e)}

    def logo_marca(self, path=""):
        try:
            return marca.logo_en_png(path or config.fitxer_marca())
        except Exception:
            return ""

    def mostres_marca(self):
        """Unes quantes fotos per veure com queda la marca (de la targeta o la biblioteca)."""
        out = []
        c = config.carrega()
        llocs = [x["ruta"] for x in config.fonts(c) if x["connectada"]]
        bib = config.biblioteca(c)
        sufix = (c["estructura"].get("sufix") or "").lower()
        if bib and os.path.isdir(bib):
            try:
                carp = sorted([e.path for e in os.scandir(bib) if e.is_dir() and e.name[:2] in ("19", "20")], reverse=True)
            except OSError:
                carp = []
            for d in carp[:6]:
                llocs.append(os.path.join(d, c["estructura"].get("totes") or "TOTES"))
                llocs.append(d)
        for d in llocs:
            # la primera foto que hi hagi (a la targeta son a subcarpetes: DCIM\\100D3300)
            for i, (dp, dn, fn) in enumerate(os.walk(d)):
                dn.sort()
                n = next((n for n in sorted(fn) if os.path.splitext(n)[1].lower() in config.EXT_FOTO
                          and not os.path.splitext(n)[0].lower().endswith(sufix or "\0")), "")
                if n:
                    p = os.path.join(dp, n)
                    if p not in [x["path"] for x in out]:
                        out.append({"path": p, "nom": n, "mini": miniatures.url(p)})
                if n or i >= 12:
                    break
            if len(out) >= 8:
                break
        return out

    # ------------------------------------------------------------ obrir coses
    def obre(self, path):
        return sistema.obre(path)

    def mostra(self, path):
        return sistema.mostra_a_explorador(path)

    def obre_carpeta(self, path):
        if path == "biblioteca":
            path = config.biblioteca()
        elif path == "dades":
            path = config.carpeta_dades()
        return sistema.obre(path) if path and os.path.exists(path) else False

    def _avis_fi(self, f):
        """Notificacio de Windows quan acaba una feina llarga i no mires el programa."""
        if (not f.exclusiva and f.tipus != "copia") or (f.fi or 0) - f.inici < 45 or sistema.finestra_al_davant():
            return
        r = f.resultat or {}
        if f.estat == "error":
            text = f.error[:180]
        elif f.tipus == "copia" and f.estat == "fet":
            text = "%d fitxers copiats a %s" % (r.get("copiats", 0), r.get("desti", ""))
        elif f.tipus == "importa":
            fetes = r.get("fetes", [])
            text = "%d carpetes: %s" % (len(fetes), ", ".join(x["nom"] for x in fetes)[:150])
        else:
            text = {"fet": "Fet.", "aturada": "Aturat."}.get(f.estat, f.estat)
        sistema.notifica_fons("Fotos: " + f.titol, text)

    # ------------------------------------------------------------ reports
    def reports(self):
        return llista_reports()

    def cerca_reports(self, text):
        text = (text or "").strip().lower()
        if len(text) < 3:
            return []
        out = []
        for r in llista_reports():
            try:
                with open(r["path"], encoding="utf-8", errors="replace") as fh:
                    if text in fh.read().lower():
                        out.append(r["path"])
            except Exception:
                pass
        return out

    def llegeix_report(self, path):
        d = os.path.join(config.carpeta_dades(), "reports")
        if not os.path.normcase(os.path.abspath(path)).startswith(os.path.normcase(d)):
            return ""
        try:
            with open(path, encoding="utf-8") as fh:
                return fh.read()
        except Exception:
            return ""

    # ------------------------------------------------------------ programa
    def acces_directe(self):
        ok, err = sistema.crea_acces_directe()
        return {"ok": ok, "error": err}

    def comprova_actualitzacio(self):
        return {"pendents": sistema.hi_ha_actualitzacio(), "versio": sistema.versio()}

    def novetats_versio(self):
        return sistema.canvis_nous()

    def actualitza(self, atura=False):
        vives = GESTOR.en_marxa()
        if vives or GESTOR.cua:
            if not atura:
                return {"ok": False, "ocupat": " i ".join(f.titol for f in vives) or "la cua de feines",
                        "error": "Hi ha una feina en marxa."}
            GESTOR.atura_tot()
            if GESTOR.en_marxa():
                return {"ok": False, "error": "La feina no s'ha aturat a temps. Torna-ho a provar d'aqui a uns segons."}
        if not sistema.llanca_actualitzador():
            return {"ok": False, "error": "No trobo l'Actualitzar.bat (nomes funciona a Windows)."}
        threading.Timer(0.8, self._tanca).start()
        return {"ok": True}

    def _tanca(self):
        try:
            if self._finestra:
                self._finestra.destroy()
        except Exception:
            os._exit(0)

    # ------------------------------------------------------------ altres instancies
    def rep_missatge(self, msg):
        with self._bloq:
            self._missatges.append({"tipus": msg.get("accio") or "mostra"})
        self._porta_al_davant()

    def _porta_al_davant(self):
        w = self._finestra
        if not w:
            return
        try:
            w.restore()
            w.show()
            w.on_top = True
            w.on_top = False
        except Exception:
            pass

    def novetats(self, mira_biblioteca=False):
        """Cada segon i mig: missatges d'altres instancies i si ha entrat o sortit una targeta.
           mira_biblioteca: nomes quan no hi era (per saber si s'ha connectat el disc)."""
        with self._bloq:
            m, self._missatges = self._missatges, []
        return {"missatges": m, "targetes": config.targetes(), "biblioteca_hi_es": self._mira_biblioteca() if mira_biblioteca else None}

    def _mira_biblioteca(self):
        b = config.biblioteca()
        return bool(b) and os.path.isdir(b)
