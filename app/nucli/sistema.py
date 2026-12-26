# -*- coding: utf-8 -*-
"""
Tot el que toca Windows: obrir fitxers i carpetes, la paperera, les
notificacions, l'acces directe, la identitat de la finestra a la barra de
tasques i l'actualitzacio amb git.

Com que el programa corre amb pythonw (sense consola), TOTS els processos
fills s'han d'engegar amb CREATE_NO_WINDOW: si no, cada git o powershell
faria aparèixer una finestra negra.
"""
import os
import shutil
import subprocess
import sys

from . import config

ES_WIN = os.name == "nt"
SENSE_FINESTRA = 0x08000000 if ES_WIN else 0
DESLLIGAT = 0x00000008 | 0x00000200 if ES_WIN else 0   # DETACHED_PROCESS | NEW_PROCESS_GROUP


def popen(cmd, **kw):
    if ES_WIN:
        kw.setdefault("creationflags", SENSE_FINESTRA)
    return subprocess.Popen(cmd, **kw)


def run(cmd, timeout=60, **kw):
    if ES_WIN:
        kw.setdefault("creationflags", SENSE_FINESTRA)
    kw.setdefault("stdout", subprocess.PIPE)
    kw.setdefault("stderr", subprocess.STDOUT)
    return subprocess.run(cmd, timeout=timeout, text=True, encoding="utf-8", errors="replace", **kw)


def obre(path):
    """Obre un fitxer o carpeta amb el programa per defecte."""
    if not path:
        return False
    try:
        if ES_WIN:
            os.startfile(path)
        elif sys.platform == "darwin":
            subprocess.Popen(["open", path])
        else:
            subprocess.Popen(["xdg-open", path])
        return True
    except Exception:
        return False


def mostra_a_explorador(path):
    if ES_WIN and os.path.exists(path):
        subprocess.Popen(["explorer", "/select,", os.path.normpath(path)])
        return True
    return obre(os.path.dirname(path))


def a_la_paperera(path):
    """Envia un fitxer (o carpeta) a la paperera de Windows: es pot recuperar.
       Si no hi cabes o estigues desactivada, el Windows ho pregunta abans d'esborrar-la
       de debo (FOF_WANTNUKEWARNING): si dius que no, es queda on era.
       Fora de Windows (proves), el mou a <dades>/paperera."""
    if not os.path.exists(path):
        return
    if ES_WIN:
        import ctypes
        from ctypes import wintypes

        class SHFILEOPSTRUCTW(ctypes.Structure):
            _fields_ = [("hwnd", wintypes.HWND), ("wFunc", wintypes.UINT), ("pFrom", wintypes.LPCWSTR),
                        ("pTo", wintypes.LPCWSTR), ("fFlags", ctypes.c_ushort), ("fAnyOperationsAborted", wintypes.BOOL),
                        ("hNameMappings", ctypes.c_void_p), ("lpszProgressTitle", wintypes.LPCWSTR)]
        FO_DELETE, FOF_SILENT, FOF_NOCONFIRMATION, FOF_ALLOWUNDO, FOF_NOERRORUI, FOF_WANTNUKEWARNING = 3, 4, 0x10, 0x40, 0x400, 0x4000
        op = SHFILEOPSTRUCTW(None, FO_DELETE, os.path.abspath(path) + "\0", None,
                             FOF_SILENT | FOF_NOCONFIRMATION | FOF_ALLOWUNDO | FOF_NOERRORUI | FOF_WANTNUKEWARNING, False, None, None)
        r = ctypes.windll.shell32.SHFileOperationW(ctypes.byref(op))
        if r != 0 and os.path.exists(path):
            raise OSError("no he pogut enviar %s a la paperera (codi %s)" % (os.path.basename(path), r))
        return
    desti = os.path.join(config.ruta_dades("paperera", "x").rsplit(os.sep, 1)[0], os.path.basename(path))
    base, ext = os.path.splitext(desti)
    i = 2
    while os.path.exists(desti):
        desti = "%s (%d)%s" % (base, i, ext)
        i += 1
    os.makedirs(os.path.dirname(desti), exist_ok=True)
    shutil.move(path, desti)


def a_la_paperera_varies(paths):
    """Moltes alhora a la paperera de Windows: una sola crida (molt mes rapid que una per una).
       Torna les que ja no hi son (les que s'han enviat)."""
    paths = [p for p in paths if os.path.exists(p)]
    if not paths:
        return []
    if not ES_WIN:
        for p in paths:
            a_la_paperera(p)
        return paths
    import ctypes
    from ctypes import wintypes

    class SHFILEOPSTRUCTW(ctypes.Structure):
        _fields_ = [("hwnd", wintypes.HWND), ("wFunc", wintypes.UINT), ("pFrom", ctypes.c_wchar_p),
                    ("pTo", wintypes.LPCWSTR), ("fFlags", ctypes.c_ushort), ("fAnyOperationsAborted", wintypes.BOOL),
                    ("hNameMappings", ctypes.c_void_p), ("lpszProgressTitle", wintypes.LPCWSTR)]
    FO_DELETE, FOF_SILENT, FOF_NOCONFIRMATION, FOF_ALLOWUNDO, FOF_NOERRORUI, FOF_WANTNUKEWARNING = 3, 4, 0x10, 0x40, 0x400, 0x4000
    llista = "\0".join(os.path.abspath(p) for p in paths) + "\0\0"     # acabada amb doble nul
    buf = ctypes.create_unicode_buffer(llista, len(llista))
    op = SHFILEOPSTRUCTW(None, FO_DELETE, ctypes.cast(buf, ctypes.c_wchar_p), None,
                         FOF_SILENT | FOF_NOCONFIRMATION | FOF_ALLOWUNDO | FOF_NOERRORUI | FOF_WANTNUKEWARNING, False, None, None)
    ctypes.windll.shell32.SHFileOperationW(ctypes.byref(op))
    return [p for p in paths if not os.path.exists(p)]


def amaga(path):
    """Marca una carpeta com a amagada (Windows)."""
    if ES_WIN and os.path.exists(path):
        try:
            import ctypes
            ctypes.windll.kernel32.SetFileAttributesW(path, 0x2)
        except Exception:
            pass


# ---------------------------------------------------------------------------
#  Python que fa corre el programa (per a l'acces directe)
# ---------------------------------------------------------------------------
def pythonw():
    exe = sys.executable
    if ES_WIN:
        w = os.path.join(os.path.dirname(exe), "pythonw.exe")
        if os.path.isfile(w):
            return w
    return exe


def main_py():
    return os.path.join(config.ARREL_PROGRAMA, "app", "main.py")


def icona():
    return os.path.join(config.ARREL_PROGRAMA, "suport", "fotos.ico")


# ---------------------------------------------------------------------------
#  Llancador estable (no depen d'on sigui la carpeta del programa)
#
#  L'acces directe i el boto ancorat a la barra no
#  apunten mai al programa directament (si mous la carpeta del programa es
#  trencarien: icona en blanc i no s'obre res). Apunten a:
#      %LOCALAPPDATA%\Fotos\Fotos.vbs   <- obre el programa
#      %LOCALAPPDATA%\Fotos\fotos.ico   <- la icona del diafragma
#  que el programa torna a escriure CADA COP que s'obre, amb la ruta d'on es ara.
# ---------------------------------------------------------------------------
def wscript():
    return os.path.join(os.environ.get("SystemRoot", r"C:\Windows"), "System32", "wscript.exe")


def ruta_llancador():
    return os.path.join(config.carpeta_dades(), "Fotos.vbs")


def ruta_icona_estable():
    return os.path.join(config.carpeta_dades(), "fotos.ico")


def text_llancador(pyw, main):
    """El .vbs que obre el programa (i passa els arguments, p. ex. --auto)."""
    cmd = '"""%s"" ""%s"""' % (pyw.replace('"', ""), main.replace('"', ""))
    return "\r\n".join([
        "' Fotos: obre el programa. Aquest fitxer el torna a escriure el programa",
        "' cada cop que s'obre, aixi funciona encara que moguis la seva carpeta.",
        "Dim sh, fs, args, i",
        'Set sh = CreateObject("WScript.Shell")',
        'Set fs = CreateObject("Scripting.FileSystemObject")',
        'If Not fs.FileExists("%s") Or Not fs.FileExists("%s") Then' % (main.replace('"', ""), pyw.replace('"', "")),
        '  MsgBox "No trobo el programa Fotos on era:" & vbCrLf & "%s" & vbCrLf & vbCrLf & '
        '"Si has mogut la carpeta del programa, obre-lo un cop amb Fotos.bat de la carpeta nova '
        'i tot tornara a funcionar.", 48, "Fotos"' % main.replace('"', ""),
        "  WScript.Quit 1",
        "End If",
        'args = ""',
        "For i = 0 To WScript.Arguments.Count - 1",
        '  args = args & " """ & WScript.Arguments(i) & """"',
        "Next",
        "sh.Run %s & args, 1, False" % cmd,
        "",
    ])


def prepara_llancador():
    """Escriu el .vbs i copia la icona a la carpeta de dades. Torna (vbs, ico)."""
    vbs, ico = ruta_llancador(), ruta_icona_estable()
    text = text_llancador(pythonw(), main_py())
    try:
        actual = open(vbs, encoding="utf-16").read() if os.path.exists(vbs) else ""
    except Exception:
        actual = ""
    if actual.replace("\r\n", "\n") != text.replace("\r\n", "\n"):
        with open(vbs, "w", encoding="utf-16", newline="") as fh:     # UTF-16: rutes amb accents
            fh.write(text)
    try:
        if not os.path.exists(ico) or os.path.getsize(ico) != os.path.getsize(icona()):
            shutil.copyfile(icona(), ico)
    except Exception:
        pass
    return vbs, ico


def ordre_llancador(args=""):
    return '"%s" "%s"%s' % (wscript(), ruta_llancador(), (" " + args) if args else "")


def _ps(script, timeout=60):
    return run(["powershell.exe", "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass",
                "-Command", script], timeout=timeout)


def _q(s):
    return "'" + str(s).replace("'", "''") + "'"


# ---------------------------------------------------------------------------
#  Notificacio de Windows
# ---------------------------------------------------------------------------
def notifica(titol, text):
    if not ES_WIN:
        return
    app = config.APP_ID if os.path.exists(ruta_acces("inici")) else \
        "{1AC14E77-02E7-4E5D-B744-2EB1AE5198B7}\\WindowsPowerShell\\v1.0\\powershell.exe"
    from xml.sax.saxutils import escape
    xml = ("<toast><visual><binding template='ToastGeneric'><text>%s</text><text>%s</text>"
           "</binding></visual></toast>") % (escape(titol), escape(text))
    script = (
        "[Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime] | Out-Null;"
        "[Windows.Data.Xml.Dom.XmlDocument, Windows.Data.Xml.Dom.XmlDocument, ContentType = WindowsRuntime] | Out-Null;"
        "$x = New-Object Windows.Data.Xml.Dom.XmlDocument; $x.LoadXml(%s);"
        "[Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier(%s).Show("
        "[Windows.UI.Notifications.ToastNotification]::new($x))" % (_q(xml), _q(app)))
    try:
        _ps(script, 30)
    except Exception:
        pass


def notifica_fons(titol, text):
    """Com notifica(), pero sense fer esperar qui la crida."""
    import threading
    threading.Thread(target=notifica, args=(titol, text), daemon=True).start()


def finestra_al_davant():
    """True si la finestra del programa es la que l'usuari te davant."""
    if not ES_WIN:
        return True
    try:
        import ctypes
        return ctypes.windll.user32.GetForegroundWindow() in finestres_meves()
    except Exception:
        return True


def pregunta_si_no(titol, text):
    """Pregunta Si/No amb un quadre de Windows (sincron, des de qualsevol fil)."""
    if not ES_WIN:
        return True
    import ctypes
    hwnds = finestres_meves()
    r = ctypes.windll.user32.MessageBoxW(hwnds[0] if hwnds else None, text, titol, 0x4 | 0x30 | 0x100)
    return r == 6       # IDYES


# ---------------------------------------------------------------------------
#  Acces directe (per ancorar-lo a la barra de tasques)
# ---------------------------------------------------------------------------
def ruta_acces(on):
    if on == "inici":
        base = os.path.join(os.environ.get("APPDATA", ""), "Microsoft", "Windows", "Start Menu", "Programs")
    else:
        base = os.path.join(os.path.expanduser("~"), "Desktop")
        try:
            import ctypes
            from ctypes import wintypes
            buf = ctypes.create_unicode_buffer(wintypes.MAX_PATH)
            ctypes.windll.shell32.SHGetFolderPathW(None, 0x0010, None, 0, buf)   # CSIDL_DESKTOPDIRECTORY
            if buf.value:
                base = buf.value
        except Exception:
            pass
    return os.path.join(base, "Fotos.lnk")


def crea_acces_directe(llocs=("escriptori", "inici")):
    """Crea l'acces directe a l'escriptori i al menu Inici, amb la icona i el
       mateix AppUserModelID que la finestra: aixi, un cop ancorat, la finestra
       oberta i la icona ancorada son el MATEIX boto de la barra."""
    if not ES_WIN:
        return False, "Nomes a Windows."
    prepara_llancador()
    fets, errors = [], []
    for on in llocs:
        lnk = ruta_acces(on)
        try:
            _crea_lnk(lnk)
            fets.append(lnk)
        except Exception as e:
            errors.append("%s: %s" % (on, e))
    return bool(fets), "; ".join(errors)


def actualitza_accessos():
    """En obrir el programa: refa el llancador i l'acces directe del menu Inici
       (i el de l'escriptori, si ja hi era), perque apuntin al lloc d'ara.
       Windows fa servir el del menu Inici (mateix AppUserModelID) quan ancores
       la finestra a la barra."""
    if not ES_WIN:
        return
    prepara_llancador()
    llocs = ["inici"] + (["escriptori"] if os.path.exists(ruta_acces("escriptori")) else [])
    crea_acces_directe(llocs)


def _crea_lnk(lnk):
    import pythoncom
    from win32com.propsys import propsys, pscon
    from win32com.shell import shell
    os.makedirs(os.path.dirname(lnk), exist_ok=True)
    sl = pythoncom.CoCreateInstance(shell.CLSID_ShellLink, None, pythoncom.CLSCTX_INPROC_SERVER,
                                    shell.IID_IShellLink)
    sl.SetPath(wscript())
    sl.SetArguments('"%s"' % ruta_llancador())
    sl.SetWorkingDirectory(config.carpeta_dades())
    sl.SetIconLocation(ruta_icona_estable(), 0)
    sl.SetDescription("Fotos")
    store = sl.QueryInterface(propsys.IID_IPropertyStore)
    store.SetValue(pscon.PKEY_AppUserModel_ID, propsys.PROPVARIANTType(config.APP_ID))
    store.Commit()
    sl.QueryInterface(pythoncom.IID_IPersistFile).Save(lnk, 0)


# ---------------------------------------------------------------------------
#  Versio i actualitzacio (git, com el programa de musica)
# ---------------------------------------------------------------------------
def _git(*args, timeout=60):
    # Sense finestra no es pot preguntar res: si el repositori es privat i encara no
    # has entrat a GitHub en aquest ordinador, que falli de seguida en lloc de quedar
    # penjat (l'Actualitzar.bat, amb consola, si que et deixa entrar-hi).
    env = dict(os.environ, GIT_TERMINAL_PROMPT="0", GCM_INTERACTIVE="never")
    return run(["git", "-C", config.ARREL_PROGRAMA] + list(args), timeout=timeout, env=env)


def versio():
    try:
        r = _git("log", "-1", "--format=%h|%cd|%s", "--date=format:%d/%m/%Y %H:%M", timeout=15)
        if r.returncode != 0:
            raise RuntimeError(r.stdout)
        h, d, s = (r.stdout.strip().split("|", 2) + ["", "", ""])[:3]
        b = _git("rev-parse", "--abbrev-ref", "HEAD", timeout=15).stdout.strip()
        return {"commit": h, "data": d, "missatge": s, "branca": b, "git": bool(h)}
    except Exception:
        return {"commit": "", "data": "", "missatge": "", "branca": "", "git": False}


def hi_ha_actualitzacio():
    """Quants canvis nous hi ha a GitHub (0 si cap, None si no ho se)."""
    try:
        if _git("fetch", "--quiet", timeout=60).returncode != 0:
            return None
        r = _git("rev-list", "--count", "HEAD..@{u}", timeout=15)
        return int(r.stdout.strip()) if r.returncode == 0 else None
    except Exception:
        return None


def canvis_nous(maxim=12):
    """Els missatges dels canvis que hi ha a GitHub i encara no tens."""
    try:
        r = _git("log", "--format=%s", "-n", str(maxim), "HEAD..@{u}", timeout=15)
        return [x for x in r.stdout.splitlines() if x.strip()] if r.returncode == 0 else []
    except Exception:
        return []


def llanca_actualitzador():
    bat = os.path.join(config.ARREL_PROGRAMA, "Actualitzar.bat")
    if not (ES_WIN and os.path.isfile(bat)):
        return False
    # Una consola nova amb "cmd /c": quan l'actualitzacio acaba, es tanca sola.
    # (Abans era "start", que obre els .bat amb /k i deixava la finestra oberta.)
    subprocess.Popen(["cmd", "/c", bat], cwd=config.ARREL_PROGRAMA,
                     creationflags=0x00000010 | 0x00000200)     # CREATE_NEW_CONSOLE | NEW_PROCESS_GROUP
    return True


# ---------------------------------------------------------------------------
#  Identitat de la finestra a la barra de tasques
#
#  Sense aixo, Windows veu "Python" (pythonw.exe): surt la seva icona i, si
#  l'ancores, ancora el Python. Es posen a la finestra les propietats que llegeix
#  la barra quan fas "Ancora a la barra de tasques":
#    - AppUserModel.ID: el mateix que l'acces directe -> un sol boto
#    - RelaunchCommand / DisplayName / Icon: que ha d'obrir el boto ancorat
#  i la icona del diafragma (WM_SETICON).
# ---------------------------------------------------------------------------
def finestres_meves():
    """Els HWND de les finestres visibles d'aquest proces."""
    if not ES_WIN:
        return []
    import ctypes
    from ctypes import wintypes
    u32 = ctypes.windll.user32
    pid = os.getpid()
    trobades = []

    @ctypes.WINFUNCTYPE(wintypes.BOOL, wintypes.HWND, wintypes.LPARAM)
    def cb(hwnd, _l):
        p = wintypes.DWORD()
        u32.GetWindowThreadProcessId(hwnd, ctypes.byref(p))
        if p.value == pid and u32.IsWindowVisible(hwnd) and not u32.GetWindow(hwnd, 4):  # sense propietari
            trobades.append(hwnd)
        return True
    u32.EnumWindows(cb, 0)
    return trobades


def posa_icona(hwnd, ico):
    import ctypes
    u32 = ctypes.windll.user32
    u32.LoadImageW.restype = ctypes.c_void_p
    for mida, tipus in ((16, 0), (32, 1), (48, 1)):
        h = u32.LoadImageW(None, ico, 1, mida, mida, 0x10)     # IMAGE_ICON, LR_LOADFROMFILE
        if h:
            u32.SendMessageW(ctypes.c_void_p(hwnd), 0x80, tipus, ctypes.c_void_p(h))   # WM_SETICON


def identitat_finestra(hwnd):
    import pythoncom
    from win32com.propsys import propsys
    store = propsys.SHGetPropertyStoreForWindow(hwnd, propsys.IID_IPropertyStore)
    valors = (("System.AppUserModel.ID", config.APP_ID),
              ("System.AppUserModel.RelaunchCommand", ordre_llancador()),
              ("System.AppUserModel.RelaunchDisplayNameResource", "Fotos"),
              ("System.AppUserModel.RelaunchIconResource", ruta_icona_estable() + ",0"))
    for nom, v in valors:
        clau = propsys.PSGetPropertyKeyFromName(nom)
        store.SetValue(clau, propsys.PROPVARIANTType(v, pythoncom.VT_LPWSTR))
    store.Commit()


def prepara_finestra(intents=40):
    """Posa icona i identitat a la finestra del programa (quan ja existeix)."""
    if not ES_WIN:
        return False
    import time
    try:
        import pythoncom
        pythoncom.CoInitialize()        # som en un fil a part: el COM s'ha d'iniciar
    except Exception:
        pass
    try:
        actualitza_accessos()
    except Exception:
        pass
    for _ in range(intents):
        hwnds = finestres_meves()
        if hwnds:
            for hwnd in hwnds:
                try:
                    posa_icona(hwnd, ruta_icona_estable() if os.path.exists(ruta_icona_estable()) else icona())
                except Exception:
                    pass
                try:
                    identitat_finestra(hwnd)
                except Exception:
                    pass
            return True
        time.sleep(0.25)
    return False


def te_remot():
    """True si el programa esta connectat a GitHub (aleshores es pot actualitzar)."""
    try:
        r = _git("remote", timeout=15)
        return r.returncode == 0 and bool(r.stdout.strip())
    except Exception:
        return False


def sense_errors_de_disc():
    """Que Windows no pregunti 'No hi ha cap disc a la unitat' quan mirem si hi ha
       una targeta posada a un lector buit."""
    if ES_WIN:
        try:
            import ctypes
            ctypes.windll.kernel32.SetErrorMode(0x0001 | 0x8000)     # SEM_FAILCRITICALERRORS | SEM_NOOPENFILEERRORBOX
        except Exception:
            pass
