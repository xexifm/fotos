# Notes per a Claude (mantenir entre sessions)

Programa d'escriptori (Windows) per importar fotos de la targeta de la Nikon a la
biblioteca (`F:\FOTOS`) amb el logo XEXI FM. Germà del programa de MUSICA
(`Documents\MUSICA`, repo xexifm/musica): mateixa base (pywebview + feines en segon pla +
accés directe ancorable). Substitueix `F:\FOTOS\Marca aigua.bat` i `Organitza FOTOS.bat`
(no s'han esborrat: l'usuari decideix).

## Com provar-ho

```bash
python3 -m pytest -q proves                                    # nucli (fotos de mentida amb EXIF)
NODE_PATH=$(npm root -g) node proves/ui/errors.js              # la finestra, comportament (amb mock_api.js; 7 s)
NODE_PATH=$(npm root -g) node proves/ui/recorregut.js           # finestra + Python de debo, de la targeta a la copia (8 s)
NODE_PATH=$(npm root -g) node proves/ui/captures.js /tmp/cap   # captures de cada pantalla (4 blocs alhora; 13 s)
```

`FOTOS_DADES` canvia la carpeta de dades (les proves la posen a un temporal).

## Estructura de carpetes (decidit amb l'usuari, 8/12/2026)

```
<biblioteca>\AAAA-MM Lloc\          totes les fotos AMB logo (nom + "_xexifm".jpg); hi fa la tria
<biblioteca>\AAAA-MM Lloc\TOTES\    totes SENSE logo + RAW (NEF) + videos
```
Carpetes noves: `AAAA-MM-DD Lloc` (primer dia; 22/12/2026, n'hi ha moltes el mateix mes). Les antigues
`AAAA-MM` es poden reanomenar (Carpetes > "Posar-hi el dia": `carpetes.pla_noms` -> l'usuari ho mira ->
`reanomena`): dia = primera foto del mes del nom (data EXIF, dia que acaba a les 6h; sense `Analogiques`).
Es mouen les marques de `tries.json` (claus = rutes), la cau de dates, i a la copia de seguretat es
reanomena igual (ara o, si el disc no hi es, a la propera copia: `renoms.json`); si no, la copia,
que mai esborra, les tindria dues vegades. No es fa amb una copia en marxa. La llista s'ordena per `ordre` (`carpetes.descriu`: dia del nom, o la primera
foto si es d'aquell mes), no pel nom.

**Importar per sessions:** `importar.js` treballa amb `I.F` (tots els fitxers en ordre) i talls = index a `F`
(grup `k = "g"+ini`). Un dia es pot partir on hi ha una pausa >= `importar.pausa_sessio` (60 min; cada fitxer
porta `t`) o des de la galeria ("Nova carpeta des d'aqui", `I.punts`). `amb_copia`: la mes recent primer.
Un grup copiat o copiant-se (`tancat(k)`: `I.fets` / `I.fent`) no es parteix ni s'ajunta. Cada grup envia
`k = "<I.id>:<k>"` i `importa` el torna: `posaFets` (cridat per `segueixFeina`, tambe en les continuacions)
marca els fets per `k`, mai pel nom. `g.triats` = no deixats fora; `g.fitxers` = els que es copiaran.

**Una carpeta per viatge / dia / sessio** (27/12/2026; `tallsPer(mode)`, `importar.agrupa` es recorda): nomes canvia
els talls; despres es pot partir i ajuntar igual. `reproposa()` refa la proposta (nom, "afegir a") dels grups que
l'usuari no ha tocat (`I.tocat`); per dies, la carpeta suggerida es `dies[i].carpeta`.

**Organitzar carpetes ja importades** (27/12/2026; `nucli/organitza.py`, `js/organitza.js`): canviar el nom, moure
fotos (partir-la, o treure'n de "Sense classificar") i ajuntar-ne dues. Es mou la foto SENCERA (JPG + RAW + logo; si un
fitxer no es pot, tornen tots), amb les marques de `tries.json` i la cau de dates. Nom repetit: identica byte a byte ->
paperera; diferent -> tota la foto passa a `NOM_2`. Nomes amb `estat` nova o buida; no amb una copia en marxa. A la
finestra, `segueixFeina` crida `despresOrganitza` en acabar (tambe en les continuacions).
Els canvis per a la copia de seguretat van a `<dades>\renoms.json` (`exportar.renoms_pendents`, en ordre: carpetes i
fitxers); abans eren a `config copia.renoms`.

Abans (els .bat): tria sense logo a dalt + `+ XEXIFM\` (tria amb logo) + `TOTES\` (no sempre).
`carpetes.pla_carpeta` / `aplica` passen de l'antiga a la nova (pla -> l'usuari ho mira -> aplicar).

**Tria (decidit amb l'usuari, 8/12/2026):** importar NOMES copia a `TOTES` (sense logo). A la carpeta,
pestanya TOTES: il.luminades = a la carpeta amb logo, fosques = no (nomes a la graella: al visor la foto
no s'enfosqueix mai; `#visor.vs-dins` = fons i marc verds, `vs-canvi` = marc ambre). Marcar (cercle / X al visor) nomes
canvia una marca (Ctrl+Z desfa; es desa al moment, `desaTria`: mai dues desades alhora). "Acceptar la tria" ->
feina `tria` = `carpetes.aplica_tria(nom, posa, treu)`: logo a les noves, paperera a les tretes
(totes d'un sol cop, `sistema.a_la_paperera_varies`). Marques, fotos mirades i posicio: `<dades>\tries.json`
(`api.tria_llegeix/tria_desa`; `tries_a_mitges` per a Inici > "Per fer" i el filtre de Carpetes).
Mentre s'aplica, `S.triant[nom]`; el que l'usuari canvia mentrestant queda com a canvi pendent. Rafega = fotos amb <= 2 s de diferencia (mtime), es calcula a la finestra.
Despres d'un canvi, `refrescaCarpeta(nom)` (JS) torna a llegir nomes aquella carpeta (`api.carpeta_info`).
Altres subcarpetes (`Analogiques`) no es toquen mai.

## Arquitectura

| Fitxer | Que fa |
|---|---|
| `app/main.py` | Entrada. Instancia unica (port 47831), `--crea-acces`, `SetErrorMode` (lectors de targetes buits). |
| `app/api.py` | Metodes que crida la finestra. `FEINES`: tipus -> (titol, funcio, exclusiva). |
| `app/nucli/config.py` | `%LOCALAPPDATA%\Fotos\config.json`. Primer cop: busca `X:\FOTOS` amb el PNG del logo. `fonts()` = les de la config + qualsevol `X:\DCIM` extraible. |
| `app/nucli/fitxers.py` | Recorre carpetes, clau = NOM+mida (com el .bat), data EXIF (cau `dates.json`), dia que acaba a les 6h. |
| `app/nucli/importar.py` | `analitza` (que te copia, dies, grups proposats, carpeta existent suggerida) i `importa` (nomes TOTES). |
| `app/nucli/marca.py` | Port exacte del Marca aigua.bat: gira per EXIF, 10% costat llarg, baix-dreta, q95, EXIF amb orientacio 1, mateixa mtime. 4 fils. `contrast` (22/12/2026, 25 %): si el gris del logo (~123) s'assembla al fons sota les lletres, es desplaca el to (tot el PNG, alfa igual) fins a aquesta diferencia; si no, el logo queda identic. |
| `app/nucli/carpetes.py` | Llista/estat de carpetes, estructura nova, triar (`aplica_tria`), `logo_solta`. |
| `app/nucli/organitza.py` | Moure fotos entre carpetes i ajuntar-ne dues (`mou_fotos`, `ajunta`). |
| `app/nucli/miniatures.py` | Servidor local 127.0.0.1 (port aleatori) de miniatures (`p` 360 px, a cau), grans (`g` 1800) i a mida real (`o`, zoom: un JPEG es dona tal qual, el navegador el gira per l'EXIF). Nomes fitxers registrats; tokens amb sal per sessio. |
| `app/nucli/exportar.py` | `exporta` (Compartir: copies petites de les triades) i `copia_seguretat` (incremental, mai esborra; NO exclusiva, un lock propi: `GESTOR.en_marxa()` la compta en tancar/actualitzar). |
| `app/nucli/feines.py`, `instancia.py`, `sistema.py` | Copiats del de musica (sense Spotify/Soulseek/tasca programada). |
| `app/web/` | La finestra: `index.html`, `estil.css` (cambra fosca, ambre), `js/` (un fitxer per pantalla; `base.js` primer, `arrencada.js` l'ultim). |

## Regles

1. **Cap ruta fixa.** Tot a la configuracio.
2. **No es toca mai la targeta** (nomes es llegeix). Copiar: `.part` + `os.replace`, es verifica la mida,
   es conserva la data (`copystat`). Si ja hi ha un fitxer diferent amb el mateix nom: `NOM_2.ext`.
3. **Res s'esborra de debo.** Paperera de Windows si el disc es fix (`GetDriveTypeW == 3`); si no,
   `<biblioteca>\_per_esborrar\...`. Abans d'enviar un duplicat a la paperera: `filecmp` byte a byte.
   `sistema.a_la_paperera*` porta `FOF_WANTNUKEWARNING`: si no hi cap, el Windows ho pregunta.
4. Carpetes `no_tocar` (Sense classificar, `2026-01 Costa Rica*`): ni logo ni estructura, pero
   compten com a "ja copiades". `ignora` (XnViewMP, _per_esborrar): ni es llegeixen.
5. Els `.bat` en ASCII pur i CRLF.
6. Tot proces fill amb `sistema.popen/run` (CREATE_NO_WINDOW).
7. La configuracio es desa sola (no hi ha boto Desar).
9. **Port de la finestra**: `main._port_finestra()` (42031 o el seguent lliure). El pywebview, sense
   `http_port`, fa servir el 42001 a TOTS els programes: amb el de MUSICA obert, la finestra de
   Fotos carregava la pagina de MUSICA (8/12/2026).
8. CSS: `svg { width:16px }` per defecte (sense mida, les icones dins de text sortien gegants).
   El visor (`#visor`, z 45) va per sobre del modal (z 40).
   La foto del visor va `position:absolute; inset:0; object-fit:contain` (amb `max-height:100%` les
   verticals sortien tallades a WebView2). El zoom (`#vs-zimg`) NO pot heretar aquesta regla (abans ho
   feia i el zoom no ampliava): mida i `translate` per JS (`colocaZoom`, `V.zk` x sencera, `V.zf` centre).

10. **Escriure config/tries**: `config.actualitza({seccio: {clau: valor}})` (parcial), mai `carrega()` + `desa()`
   de tot en una feina llarga. Per llegir un JSON que despres es reescriu: `llegeix_json(..., estricte=True)`
   (si no es pot obrir, no es pot donar per buit: la configuracio s'esborrava sola).
11. Un error amb una foto no atura la resta; targeta treta, disc desconnectat o disc ple, si
   (`importar._val_la_pena_seguir`, i el mateix a `exportar._copia`).
12. `NOM_2.JPG` (copiada amb un altre nom) compta com a copia de `NOM.JPG` (`fitxers._RE_ALTRE_NOM`).
13. Moure o canviar el nom: `fitxers.canvia_lloc` (a Windows un fitxer obert, p. ex. fent-ne la miniatura, no es pot
   moure, ni la seva carpeta: s'hi insisteix 1,5 s).

## Pendent / idees

- Proposat a l'auditoria del 26/12/2026 i encara per parlar amb l'usuari (RAW sense JPG, estrelles, tria sense logo, exportar per a un client).
  No fer-ho sense que ho digui.
- Rebutjat (no tornar-ho a proposar): mirar l'espai abans d'importar, avisar que ja es pot formatar la
  targeta, refer el logo d'una carpeta.

- No s'ha pogut provar a Windows des de la sessio on es va escriure (Linux): finestra real,
  paperera, accés directe, deteccio de targetes (`GetDriveTypeW`), velocitat del logo.
- Repo: github.com/xexifm/fotos (creat el 8/12/2026). La carpeta del PC es va instal.lar sense `.git`
  (les eines remotes no hi poden escriure); `suport\Instalar.bat` la connecta (git init + fetch +
  reset, sense tocar els fitxers) i crea l'acces directe.
- Prova en sec amb les dades reals (8/12/2026, sense tocar res): 23 carpetes amb l'estructura d'abans,
  cap conflicte; la targeta te 131 fotos noves del 5-6/12/2026. Logo: ~0,6 s per foto de 24 MP (1 fil).
