# -*- coding: utf-8 -*-
"""
ORGANITZAR carpetes ja importades: moure fotos d'una carpeta a una altra (partir-la, o treure
fotos de "Sense classificar") i ajuntar-ne dues. (Canviar el nom: carpetes.reanomena.)

Una foto es mou sencera: l'original de TOTES, el seu RAW (i tot el que es digui igual) i la
versio amb logo de dalt, si en te. Amb ella hi van les marques de la tria que encara no has
acceptat i les dates que ja se saben; i la copia de seguretat fa els mateixos moviments
(exportar.apunta_renoms) perque no ho torni a copiar tot.

Si a la carpeta on va ja n'hi ha una que es diu igual (la comptadora de la camera ha donat la
volta): si es identica byte a byte, la que sobra va a la paperera; si no, tota la foto (JPG,
RAW i logo) passa a dir-se NOM_2. Mai es trepitja res.

Nomes amb carpetes de l'estructura nova (i "Sense classificar", nomes per treure'n fotos).
"""
import filecmp
import os

from . import carpetes, config, exportar, fitxers
from .feines import escriu_report

BROSSA = ("thumbs.db", "desktop.ini")          # les fa el Windows sol


def _base(nom, sufix):
    b = os.path.splitext(nom)[0]
    return b[:-len(sufix)] if fitxers.es_amb_logo(nom, sufix) else b


def _iguals(a, b):
    try:
        return os.path.getsize(a) == os.path.getsize(b) and filecmp.cmp(a, b, shallow=False)
    except OSError:
        return False


def _fitxers(d):
    try:
        return sorted((e.path for e in os.scandir(d) if e.is_file() and e.name.lower() not in BROSSA
                       and not e.name.endswith(".part")), key=lambda p: p.lower())
    except OSError:
        return []


class _Desti:
    """Que hi ha a la carpeta on van les fotos: per saber si un nom es lliure sense mirar-ho cada cop."""

    def __init__(self, path, totes, sufix):
        self.path, self.dir_totes, self.sufix = path, os.path.join(path, totes), sufix
        self.orig, self.logo = {}, {}
        for p in _fitxers(self.dir_totes):
            self._apunta(self.orig, os.path.splitext(os.path.basename(p))[0], p)
        for p in _fitxers(path):
            if fitxers.es_amb_logo(os.path.basename(p), sufix):
                self._apunta(self.logo, _base(os.path.basename(p), sufix), p)

    @staticmethod
    def _apunta(d, base, p):
        d.setdefault(base.lower(), []).append(p)

    def _hi_va_tal_qual(self, base, orig, logos):
        hi_ha, hi_ha_logo = self.orig.get(base.lower(), []), self.logo.get(base.lower(), [])
        if not hi_ha and not hi_ha_logo:
            return True
        if not orig:                            # nomes la versio amb logo (sense original)
            return bool(hi_ha_logo) and all(_iguals(a, b) for a in logos for b in hi_ha_logo)
        if not hi_ha:
            return False                        # quedaria aparellada amb el logo d'una altra foto
        ext = lambda p: os.path.splitext(p)[1].lower()
        per_ext = {ext(p): p for p in hi_ha}
        repetida = False
        for o in orig:
            if ext(o) in per_ext:
                if not _iguals(o, per_ext[ext(o)]):
                    return False
                repetida = True
        # el RAW en una carpeta i el JPG a l'altra: la mateixa foto nomes si son del mateix moment
        return repetida or all(abs(os.path.getmtime(a) - os.path.getmtime(b)) <= 2 for a in orig for b in hi_ha)

    def nom_per(self, base, orig, logos):
        if self._hi_va_tal_qual(base, orig, logos):
            return base
        m = fitxers._RE_ALTRE_NOM.match(base)
        arrel, i = (m.group(1) if m else base), 2
        while True:
            b = "%s_%d" % (arrel, i)
            if b.lower() not in self.orig and b.lower() not in self.logo:
                return b
            i += 1


class _Feina:
    """El que s'ha mogut, per posar-ho tot al dia al final (tambe si s'atura a mitges)."""

    def __init__(self, f, c, nom, desti):
        self.f, self.c, self.nom, self.desti = f, c, nom, desti
        self.bib = config.biblioteca(c)
        self.mapa, self.tretes = {}, []         # {ruta d'abans: ruta d'ara}, repetides a la paperera
        self.fotos, self.renomenades, self.errors = 0, [], []
        self.mogudes = []                       # on son ara (una ruta per foto): per poder-ho desfer

    def mou_grup(self, D, base, orig, logos):
        """Una foto sencera (o tot o res: si un fitxer no es pot moure, els altres tornen)."""
        fets, sobren = [], []
        try:
            nou = D.nom_per(base, orig, logos)
            for p, d, cap in [(o, D.dir_totes, "") for o in orig] + [(l, D.path, D.sufix) for l in logos]:
                a = os.path.join(d, nou + cap + os.path.splitext(p)[1])
                if os.path.exists(a):
                    sobren.append(p)            # la mateixa ja hi es
                    continue
                os.makedirs(d, exist_ok=True)
                fitxers.canvia_lloc(p, a, insisteix=len(self.errors) < 5)
                fets.append((p, a))
        except OSError as e:
            for p, a in reversed(fets):
                try:
                    fitxers.canvia_lloc(a, p)
                except OSError:
                    self.mapa[p] = a            # no ha pogut tornar: com a minim, que consti on es
            if not os.path.isdir(self.bib):
                raise RuntimeError("S'ha desconnectat el disc de la biblioteca (%s)." % self.bib)
            self.errors.append([base, "%s (potser la tens oberta en un altre programa?)" % e])
            self.f.say("   !! %s: %s" % (base, e))
            return
        for p in sobren:
            try:
                carpetes.a_la_paperera(p, self.c)
                self.tretes.append(p)
            except OSError as e:
                self.errors.append([os.path.basename(p), str(e)])
        for p, a in fets:
            self.mapa[p] = a
            D._apunta(D.orig if os.path.dirname(a) == D.dir_totes else D.logo, nou, a)
        self.fotos += 1
        if fets:
            self.mogudes.append(fets[0][1])
        if nou != base:
            self.renomenades.append([base, nou])
            self.f.say("   %s ja hi era (una altra foto): passa a dir-se %s" % (base, nou))

    def posa_al_dia(self):
        if not self.mapa and not self.tretes:
            return
        rel = lambda p: os.path.relpath(p, self.bib)
        carpetes.mou_marques(self.nom, self.desti, self.mapa, self.tretes)
        fitxers.mou_cau_fitxers(self.mapa)
        exportar.apunta_renoms([[rel(a), rel(b)] for a, b in self.mapa.items()])

    def resultat(self, buida, es_desfa=False):
        escriu_report(self.f, "%s a %s" % (self.nom, self.desti),
                      [("Fotos", self.fotos), ("Fitxers", len(self.mapa)), ("Repetits", len(self.tretes)), ("Errors", len(self.errors))],
                      [("Amb un altre nom", "", ["%s -> %s" % (a, b) for a, b in self.renomenades] or None),
                       ("Errors", "", ["%s: %s" % (a, b) for a, b in self.errors] or None),
                       ("Mogudes", "", ["%s -> %s" % (os.path.relpath(a, self.bib), os.path.relpath(b, self.bib)) for a, b in self.mapa.items()] or None)])
        return {"es_desfa": es_desfa, "nom": self.nom, "desti": self.desti, "path": os.path.join(self.bib, self.desti), "fotos": self.fotos,
                "fitxers": len(self.mapa), "repetides": len(self.tretes), "renomenades": self.renomenades, "mogudes": self.mogudes,
                "errors": self.errors, "buida": buida}


def _es_sc(nom, c):
    return nom.lower() == (c["carpetes"].get("sense_classificar") or "Sense classificar").lower()


def _comprova(nom, c, desti=False):
    """Que la carpeta hi sigui i tingui l'estructura nova; si no, un missatge que s'entengui."""
    err = fitxers.nom_valid(nom)
    if err:
        raise RuntimeError(err)
    if config.coincideix(nom, c["carpetes"].get("ignora")) or _es_sc(nom, c) or config.coincideix(nom, c["carpetes"].get("no_tocar")):
        raise RuntimeError("%s es de les que el programa no toca (Configuracio > Carpetes)." % nom)
    x = carpetes.una(nom)
    if x is None:
        if desti:
            return
        raise RuntimeError("No trobo la carpeta %s." % nom)
    if x["estat"] not in ("nova", "buida"):
        raise RuntimeError("%s te l'estructura d'abans: primer passa-la a la nova." % nom)


def _sense_copia_en_marxa(funcio):
    """La copia de seguretat llegeix la biblioteca: mentre en va una, no es mou res de lloc."""
    def fes(*a, **k):
        if not exportar._una_copia.acquire(blocking=False):
            raise RuntimeError("Hi ha una copia de seguretat en marxa: espera que acabi (o pausa-la) per moure fotos.")
        try:
            return funcio(*a, **k)
        finally:
            exportar._una_copia.release()
    fes.__doc__ = funcio.__doc__
    return fes


def _treu_si_es_buida(path, c):
    """Si a la carpeta ja no hi queda cap fitxer (nomes els que hi fa el Windows), fora."""
    brossa, dirs = [], []
    for dp, _dn, fn in os.walk(path):
        dirs.append(dp)
        for n in fn:
            if n.lower() not in BROSSA:
                return False
            brossa.append(os.path.join(dp, n))
    try:
        for p in brossa:
            carpetes.a_la_paperera(p, c)
        for d in sorted(dirs, key=len, reverse=True):
            os.rmdir(d)
    except OSError:
        return False
    return True


@_sense_copia_en_marxa
def mou_fotos(f, nom, paths, desti, nova=False):
    """Passa unes fotos de 'nom' a 'desti'. paths: les que has triat (de TOTES; a "Sense classificar",
       les de la carpeta); amb cadascuna hi va tot el que es diu igual."""
    c = config.carrega()
    bib = config.biblioteca(c)
    totes, sufix, _a = carpetes._noms(c)
    desti = (desti or "").strip()
    src, dst = os.path.join(bib, nom), os.path.join(bib, desti)
    sc = _es_sc(nom, c)
    if not sc:
        _comprova(nom, c)
    elif not os.path.isdir(src):
        raise RuntimeError("No trobo la carpeta %s." % nom)
    _comprova(desti, c, desti=True)
    if os.path.normcase(os.path.abspath(src)) == os.path.normcase(os.path.abspath(dst)):
        raise RuntimeError("Ja son en aquesta carpeta.")
    if not nova and not os.path.isdir(dst):
        raise RuntimeError("No trobo la carpeta %s (li has canviat el nom?)." % desti)
    dir_orig = src if sc else os.path.join(src, totes)
    dins = {os.path.normcase(os.path.abspath(d)) for d in (dir_orig, src)}
    ordre = []
    for p in paths or []:
        if os.path.normcase(os.path.dirname(os.path.abspath(p))) not in dins:
            raise RuntimeError("%s no es de la carpeta %s." % (os.path.basename(p), nom))
        ordre.append(_base(os.path.basename(p), sufix).lower())
    ordre = list(dict.fromkeys(ordre))
    G = {b: ([], [], []) for b in ordre}        # base -> (originals, amb logo, [com s'escriu])
    for p in _fitxers(dir_orig):
        n = os.path.basename(p)
        b = os.path.splitext(n)[0]
        if b.lower() in G and not (sc and fitxers.es_amb_logo(n, sufix)):
            G[b.lower()][0].append(p); G[b.lower()][2].append(b)
    for p in _fitxers(src):
        n = os.path.basename(p)
        if fitxers.es_amb_logo(n, sufix) and _base(n, sufix).lower() in G:
            G[_base(n, sufix).lower()][1].append(p); G[_base(n, sufix).lower()][2].append(_base(n, sufix))
    f.say("== %d fotos: %s -> %s" % (len(ordre), nom, desti))
    F = _Feina(f, c, nom, desti)
    os.makedirs(os.path.join(dst, totes), exist_ok=True)
    D = _Desti(dst, totes, sufix)
    try:
        for i, b in enumerate(ordre):
            f.comprova()
            f.progres(i, len(ordre), "Movent %d de %d" % (i + 1, len(ordre)))
            orig, logos, com = G[b]
            if orig or logos:                   # (si es reprèn despres d'una pausa, les mogudes ja no hi son)
                F.mou_grup(D, com[0], orig, logos)
    finally:
        F.posa_al_dia()
    buida = False if sc else _treu_si_es_buida(src, c)
    _treu_si_es_buida(dst, c)                   # si no s'ha pogut moure res, que no en quedi una de buida
    f.say("OK %d fotos (%d fitxers) a %s%s" % (F.fotos, len(F.mapa), desti, "; %s ha quedat buida i ja no hi es" % nom if buida else ""))
    return F.resultat(buida, es_desfa=not sc)


@_sense_copia_en_marxa
def ajunta(f, nom, desti):
    """Tot el que hi ha a 'nom' passa a 'desti' (que es queda amb el seu nom) i 'nom' desapareix."""
    c = config.carrega()
    bib = config.biblioteca(c)
    totes, sufix, _a = carpetes._noms(c)
    _comprova(nom, c)
    _comprova(desti, c)
    src, dst = os.path.join(bib, nom), os.path.join(bib, desti)
    if os.path.normcase(os.path.abspath(src)) == os.path.normcase(os.path.abspath(dst)):
        raise RuntimeError("Son la mateixa carpeta.")
    G = {}
    for p in _fitxers(os.path.join(src, totes)):
        b = os.path.splitext(os.path.basename(p))[0]
        G.setdefault(b.lower(), ([], [], b))[0].append(p)
    for p in _fitxers(src):
        n = os.path.basename(p)
        if fitxers.es_amb_logo(n, sufix):
            G.setdefault(_base(n, sufix).lower(), ([], [], _base(n, sufix)))[1].append(p)
    f.say("== %s -> %s (%d fotos)" % (nom, desti, len(G)))
    F = _Feina(f, c, nom, desti)
    D = _Desti(dst, totes, sufix)
    try:
        for i, (orig, logos, com) in enumerate(G.values()):
            f.comprova()
            f.progres(i, len(G), "Movent %d de %d" % (i + 1, len(G)))
            F.mou_grup(D, com, orig, logos)
        # la resta (Analogiques, textos...), al mateix lloc de l'altra carpeta
        ja = {e[0] for e in F.errors}
        for dp, _dn, _fn in list(os.walk(src)):
            for p in _fitxers(dp):
                if _base(os.path.basename(p), sufix) in ja:
                    continue
                _mou_solt(F, p, os.path.join(dst, os.path.relpath(p, src)))
    finally:
        F.posa_al_dia()
    buida = _treu_si_es_buida(src, c)
    f.say("OK %d fotos (%d fitxers) a %s%s" % (F.fotos, len(F.mapa), desti, "" if buida else "; a %s encara hi queden coses" % nom))
    return F.resultat(buida)


def _mou_solt(F, p, a):
    try:
        if os.path.exists(a):
            if _iguals(p, a):
                carpetes.a_la_paperera(p, F.c)
                F.tretes.append(p)
                return
            base, ext = os.path.splitext(a)
            i = 2
            while os.path.exists("%s_%d%s" % (base, i, ext)):
                i += 1
            a = "%s_%d%s" % (base, i, ext)
        os.makedirs(os.path.dirname(a), exist_ok=True)
        fitxers.canvia_lloc(p, a, insisteix=len(F.errors) < 5)
        F.mapa[p] = a
    except OSError as e:
        F.errors.append([os.path.basename(p), str(e)])
        F.f.say("   !! %s: %s" % (p, e))
