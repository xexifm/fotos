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
F:\FOTOS\2026-12 Andorra\                 les fotos AMB el logo  ->  aquí fas la tria
F:\FOTOS\2026-12 Andorra\TOTES\           totes les fotos SENSE logo, i els RAW i els vídeos
```

Quan entres a la carpeta del viatge ja hi tens les fotos amb el logo. Les que no vols,
les treus (des del programa o a mà): l'original sempre es queda a `TOTES`.

## El dia a dia

1. **Posa la targeta.** El programa la detecta sol (qualsevol `DCIM` d'una unitat
   extraïble) i t'avisa.
2. **Importar.** Et diu quantes fotos de la targeta ja tens copiades (i on) i, de les
   que no, et proposa carpetes per dies: els dies seguits són el mateix viatge.
   - Amb les **tisores** parteixes un grup en dos; amb **Ajuntar amb l'anterior**, els ajuntes.
   - Posa-li el nom (`2026-12 Andorra`). Si els dies cauen dins d'una carpeta que ja
     tens, et proposa **afegir-les-hi**.
   - **Veure les fotos**: les veus totes; amb la **X** en deixes fora alguna (i el seu RAW).
   - També pots enviar-les a **Sense classificar** o dir que **no les importi** (no te
     les tornarà a proposar).
   - **Crear la carpeta** (o **Fer-les totes**): copia a `TOTES` i hi posa el logo.
     De la targeta no s'esborra res.
3. **Fer la tria.** A *Carpetes* obres el viatge: clica una foto per veure-la en gran,
   passa amb les fletxes i prem **X** a les que no vols. **Treure-les** les envia a la
   paperera. Si te'n penedeixes, a la pestanya `TOTES` les tornes a posar (amb el logo).

Quan totes les fotos de la targeta tenen còpia, t'ho diu: ja la pots formatar a la càmera.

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
