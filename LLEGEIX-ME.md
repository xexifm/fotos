# Fotos

Programa per passar les fotos de la targeta de la càmera a la carpeta de cada viatge,
amb el logo XEXI FM. Substitueix els antics `Marca aigua.bat` i `Organitza FOTOS.bat`.

## Obrir-lo

- **Doble clic a `Fotos.bat`**. El primer cop prepara el Python i les llibreries
  (un parell de minuts); després s'obre directament.
- **El primer cop, `suport\Instalar.bat`**: connecta la carpeta a GitHub (perquè
  *Actualitzar* funcioni), prepara el Python i crea l'accés directe. En un ordinador
  nou, aquest sol `.bat` baixa el programa sencer de github.com/xexifm/fotos.
- **`Actualitzar.bat`** (o Configuració › Programa) baixa l'última versió.
- Per tenir-lo a la barra de tasques: **Configuració › Programa › Accés directe**, i
  després clic dret a l'accés directe de l'escriptori › *Ancora a la barra de tasques*.

## Com queden les carpetes

```
F:\FOTOS\2026-12 Andorra\                 les fotos triades, AMB el logo
F:\FOTOS\2026-12 Andorra\TOTES\           totes les fotos SENSE logo, i els RAW i els vídeos
```

En importar, tot va a `TOTES`. La tria la fas al programa i, quan l'acceptes, les
triades es posen a la carpeta amb el logo. L'original sempre es queda a `TOTES`.

## El dia a dia

1. **Posa la targeta.** El programa la detecta sol (qualsevol `DCIM` d'una unitat
   extraïble) i t'avisa.
2. **Importar.** Et diu quantes fotos de la targeta ja tens copiades (i on) i, de les
   que no, et proposa carpetes. A dalt tries **una carpeta per**: *Viatge* (els dies seguits
   van junts), *Dia* o *Sessió* (una de nova cada cop que passes una hora o més sense fer
   fotos). El programa ho recorda per a la propera targeta. Després ho pots retocar:
   - Amb les **tisores** parteixes un grup en dos; amb **Ajuntar amb l'anterior**, els ajuntes.
   - **Dues sessions el mateix dia**: si dins un dia passa més d'una hora sense fotos, hi
     surten unes tisores ambre per partir-lo. Si no, a **Veure les fotos** obre la primera
     foto de la segona sessió i clica **Nova carpeta des d'aquí**.
   - Posa-li el nom (`2026-12-05 Andorra`: el nom ja porta el primer dia, perquè quedin
     ben ordenades encara que n'hi hagi moltes el mateix mes). Si els dies cauen dins d'una carpeta que ja
     tens, et proposa **afegir-les-hi**.
   - **Veure les fotos**: les veus totes; amb la **X** en deixes fora alguna (i el seu RAW).
   - També pots enviar-les a **Sense classificar** o dir que **no les importi** (no te
     les tornarà a proposar).
   - **Crear la carpeta** (o **Fer-les totes**): copia a `TOTES`, sense logo.
     De la targeta no s'esborra res. Si algun fitxer no s'ha pogut copiar, el grup ho diu
     i el pots **tornar a provar**; si treus la targeta a mitges, s'atura i continua després.
3. **Fer la tria.** A *Carpetes* (filtre **Per triar**) obres el viatge. A la pestanya
   `TOTES`, les il·luminades són les que van a la carpeta i les fosques les que no.
   Al visor la foto es veu sempre igual: si és a la carpeta, el voltant es posa **verd**.
   **Mirar-les una per una** (o **Continuar on ho havies deixat**) obre el visor:
   - **X** (o Espai): la poses o la treus. **Ctrl+Z**: desfer.
   - **Z** o clic a la foto: zoom a mida real, per mirar si està enfocada. Amb la **roda**
     del ratolí (o **+** i **-**) en poses més o menys; arrossega per moure't, un clic surt.
     Passant de foto, el zoom es queda al mateix lloc.
   - **C**: si la foto és d'una ràfega (fotos fetes amb menys de 2 s), les veus totes una
     al costat de l'altra; amb **1, 2, 3…** tries quines.
   - Filtres: només les de la carpeta, les de fora, les que encara no has mirat o les canviades.
   Tot són marques (es guarden encara que tanquis el programa): fins que no prems
   **Acceptar la tria** no es toca res. Llavors es posa el logo a les noves i les que
   treus van a la paperera. Te'n penedeixes? Les tornes a marcar.
   A *Inici* › **Per fer** hi ha les tries sense acabar i les carpetes que encara no has triat.
   (Els RAW sense JPG encara no es poden veure ni triar: la carpeta et diu quants n'hi ha.)
4. **Compartir** (dins la carpeta): una còpia en petit de les triades (2048 px per
   defecte, o en un .zip) a `Imatges\Fotos per compartir`, per enviar-les.

## Organitzar les carpetes que ja tens

Dins de cada carpeta, el botó **Organitzar…**:

- **Canviar-li el nom.**
- **Moure fotos o partir-la**: tria fotos (clic; `Majúscules` + clic per a un tros seguit) o
  una sessió sencera amb **Triar la sessió**, i passa-les a una carpeta nova o a una que ja
  tens. L'ull de cada foto la mostra en gran, i allà pots triar des d'aquella fins al final.
- **Ajuntar-la amb una altra**: les dues queden en una de sola, amb el nom que diguis.

A **Sense classificar** hi ha directament **Moure fotos…**, per anar-la buidant.

Amb cada foto hi van el seu RAW, la versió amb logo i la tria que hi hagis fet, i a la còpia
de seguretat es fa el mateix. Si a l'altra carpeta ja n'hi ha una que es diu igual, no es
trepitja: passa a dir-se `DSC_0001_2`. Si t'equivoques movent fotos, a *Activitat* hi ha
**Desfer**. Les carpetes amb l'estructura d'abans s'han de passar primer a la nova.

## El dia al nom de les carpetes

Les carpetes noves ja porten el primer dia (`2026-12-05 Andorra`). Les d'abans
(`2026-09 Catalunya nord`) les pots canviar a *Carpetes* › **Posar-hi el dia**: et diu com
quedaria cadascuna (el dia de la primera foto d'aquell mes), pots canviar el nom o desmarcar-ne
alguna (també hi és a Configuració › Estructura), i en acceptar només canvia el nom de la carpeta. A la còpia de seguretat es fa el
mateix (si el disc no hi és, a la propera còpia), perquè no hi quedin repetides.

## Còpia de seguretat

Configuració › **Còpia de seguretat**: tria una carpeta d'un altre disc i **Fer la còpia
ara**. Només copia el que és nou o ha canviat, i a la còpia no s'esborra mai res (si un
fitxer ha canviat, la versió vella va a `_versions_anteriors`). A Inici t'avisa si fa més
de 30 dies de l'última.

## Les carpetes d'abans

Les carpetes fetes amb els `.bat` tenen la tria sense logo a dalt i la versió amb logo a
`+ XEXIFM`. A *Carpetes* › **Veure com quedaria** et diu, carpeta per carpeta, què faria
per passar-les a l'estructura nova (no toca res fins que dius que sí):

- les fotos de `+ XEXIFM` pugen a la carpeta;
- les de la tria sense logo van a `TOTES` (si ja hi eren, la de dalt va a la paperera,
  després de comprovar que són idèntiques byte a byte);
- les que no tenien logo, se'l posen;
- les altres subcarpetes (`Analogiques`...) no es toquen;
- les carpetes de *No es toquen* (Configuració) es deixen tal qual (`Sense classificar`,
  `2026-01 Costa Rica*`).

Si el disc no té paperera (alguns discos USB), el que va a la paperera es desa a
`F:\FOTOS\_per_esborrar`, perquè ho esborris tu quan vulguis.

## Marca d'aigua

A la pantalla **Marca d'aigua** veus com queda el logo en una foto de debo i en pots
canviar la mida, la cantonada, el marge, l'opacitat i la qualitat. Per defecte, els
valors de sempre: 10 % del costat llarg, a baix a la dreta, opaca, JPEG 95, sufix `_xexifm`.

**Posar el logo a una carpeta…** fa el que feia arrossegar una carpeta damunt del
`Marca aigua.bat`: les fotos d'aquella carpeta (no les subcarpetes) amb el logo a `+ XEXIFM`.

## On es desa cada cosa

- La configuració, els reports i les miniatures: `%LOCALAPPDATA%\Fotos` (fora del programa).
- El programa no guarda res a les carpetes de fotos fora de les que crea.
