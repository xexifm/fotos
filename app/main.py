# -*- coding: utf-8 -*-
"""
Fotos - de la targeta a les carpetes dels viatges, amb el logo XEXI FM.
Punt d'entrada.

    pythonw main.py                       obre la finestra (o porta al davant la que hi ha)
    pythonw main.py --crea-acces          crea l'acces directe (escriptori i menu Inici)
    python  main.py --debug               amb les eines de desenvolupador de la finestra
"""
import os
import sys

AQUI = os.path.dirname(os.path.abspath(__file__))
if AQUI not in sys.path:
    sys.path.insert(0, AQUI)

from nucli import config, instancia  # noqa: E402


def _missatge_error(titol, text):
    """Un error abans que hi hagi finestra (pythonw no te consola)."""
    try:
        if os.name == "nt":
            import ctypes
            ctypes.windll.user32.MessageBoxW(None, text, titol, 0x10)
            return
    except Exception:
        pass
    print("%s\n%s" % (titol, text), file=sys.stderr)


def _identitat_windows():
    """Que la barra de tasques ens tracti com a 'Fotos' i no com a 'Python'."""
    if os.name != "nt":
        return
    try:
        import ctypes
        ctypes.windll.shell32.SetCurrentProcessExplicitAppUserModelID(config.APP_ID)
    except Exception:
        pass


def _desa_pid():
    try:
        with open(config.ruta_dades("running.pid"), "w") as fh:
            fh.write(str(os.getpid()))
    except Exception:
        pass


def _esborra_pid():
    try:
        os.remove(config.ruta_dades("running.pid"))
    except Exception:
        pass


def _registre_errors():
    """Amb pythonw no hi ha consola: els errors van a errors.log (carpeta de dades)."""
    if sys.stderr is not None and getattr(sys.stderr, "isatty", lambda: False)():
        return
    try:
        p = config.ruta_dades("errors.log")
        if os.path.exists(p) and os.path.getsize(p) > 512 * 1024:
            os.replace(p, p + ".vell")
        fh = open(p, "a", encoding="utf-8", buffering=1)
        import time
        fh.write("\n==== %s  %s\n" % (time.strftime("%d/%m/%Y %H:%M:%S"), " ".join(sys.argv)))
        sys.stderr = fh
        if sys.stdout is None:
            sys.stdout = fh
    except Exception:
        pass


def main(argv):
    _registre_errors()
    _identitat_windows()
    args = list(argv)

    if "--crea-acces" in args:
        from nucli import sistema
        ok, err = sistema.crea_acces_directe()
        if not ok:
            _missatge_error("Fotos", "No he pogut crear l'acces directe:\n" + err)
        return 0 if ok else 1

    if instancia.envia({"accio": "mostra"}):
        return 0
    return obre_finestra(debug="--debug" in args)


def obre_finestra(debug=False):
    try:
        import webview
    except ImportError:
        _missatge_error("Fotos", "Falta la llibreria pywebview.\nObre el programa amb Fotos.bat perque "
                                 "s'instal.li sola.")
        return 1
    from nucli import sistema
    sistema.sense_errors_de_disc()
    from api import Api
    api = Api()
    servidor = instancia.Servidor(api.rep_missatge)
    if not servidor.comenca():
        # algu se'ns ha avancat: li passem el missatge
        instancia.envia({"accio": "mostra"})
        return 0
    _desa_pid()
    index = os.path.join(AQUI, "web", "index.html")
    finestra = webview.create_window(
        "Fotos", index, js_api=api, width=1340, height=880, min_size=(1020, 680),
        background_color="#0d0d10", text_select=True)
    api.posa_finestra(finestra)
    import threading
    try:
        finestra.events.shown += lambda: threading.Thread(target=sistema.prepara_finestra, daemon=True).start()
    except Exception:
        pass
    try:
        finestra.events.closing += _en_tancar
    except Exception:
        pass
    _neteja_temporals()
    magatzem = config.ruta_dades("webview", "x").rsplit(os.sep, 1)[0]
    _neteja_cau_web(magatzem)
    try:
        webview.start(debug=debug, http_server=True, private_mode=False, storage_path=magatzem,
                      http_port=_port_finestra())
    finally:
        from nucli.feines import GESTOR
        GESTOR.atura_tot()
        _esborra_pid()
    return 0


PORT_FINESTRA = 42031


def _port_finestra():
    """El port del servidor que fa la finestra. El pywebview fa servir sempre el 42001 si
       no li'n dius cap: amb el programa de MUSICA obert, la finestra de Fotos carregava
       la pagina de MUSICA. Un port fix (la configuracio que la finestra desa al navegador
       va per port) i, si esta ocupat, el seguent lliure."""
    import socket
    for p in range(PORT_FINESTRA, PORT_FINESTRA + 40):
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            try:
                if hasattr(socket, "SO_EXCLUSIVEADDRUSE"):
                    s.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
                s.bind(("127.0.0.1", p))
                return p
            except OSError:
                continue
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:     # qualsevol de lliure (no el 42001)
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def _en_tancar():
    """Abans de tancar: si hi ha una feina en marxa, pregunta. Tornar False atura el tancament."""
    from nucli import sistema
    from nucli.feines import GESTOR
    vives = GESTOR.en_marxa()
    if not vives:
        return True
    text = ("Hi ha una feina en marxa: %s.\n\nSi tanques, s'aturara (el que ja s'ha fet es queda, i la\n"
            "foto que estigues a mig copiar no queda a mitges).\n\nVols tancar igualment?" % " i ".join(f.titol for f in vives))
    return bool(sistema.pregunta_si_no("Fotos", text))


def _empremta_web():
    """Una empremta dels fitxers de la finestra (canvia quan s'actualitza el programa)."""
    import hashlib
    h = hashlib.sha1()
    web = os.path.join(AQUI, "web")
    for dp, _dn, fn in sorted(os.walk(web)):
        for n in sorted(fn):
            q = os.path.join(dp, n)
            try:
                st = os.stat(q)
            except OSError:
                continue
            h.update(("%s|%d|%d\n" % (os.path.relpath(q, web), st.st_size, int(st.st_mtime))).encode("utf-8"))
    return h.hexdigest()


def _neteja_cau_web(magatzem):
    """El WebView2 guarda els .js i .css a la memoria cau i, despres d'actualitzar,
       pot seguir fent servir els vells amb el Python nou (passava al de musica).
       Si la finestra ha canviat, buida la cau."""
    import shutil
    marca = os.path.join(magatzem, "versio_web.txt")
    ara = _empremta_web()
    try:
        abans = open(marca, encoding="utf-8").read().strip()
    except Exception:
        abans = ""
    if abans == ara:
        return
    for dp, dn, _fn in os.walk(magatzem):
        for d in list(dn):
            if d in ("Cache", "Code Cache", "GPUCache", "Service Worker"):
                shutil.rmtree(os.path.join(dp, d), ignore_errors=True)
                dn.remove(d)
    try:
        os.makedirs(magatzem, exist_ok=True)
        with open(marca, "w", encoding="utf-8") as fh:
            fh.write(ara)
    except Exception:
        pass


def _neteja_temporals():
    """Que la memoria cau de miniatures no creixi sense fi (en un fil: no fa esperar)."""
    import threading

    def neteja():
        try:
            from nucli import miniatures
            miniatures.neteja_cau()
        except Exception:
            pass
    threading.Thread(target=neteja, daemon=True).start()


if __name__ == "__main__":
    try:
        sys.exit(main(sys.argv[1:]))
    except SystemExit:
        raise
    except Exception:
        import traceback
        traceback.print_exc()
        _missatge_error("Fotos", "El programa no s'ha pogut obrir:\n\n%s\n\nTens el detall a:\n%s"
                        % (traceback.format_exc(limit=3)[-600:], config.ruta_dades("errors.log")))
        sys.exit(1)
