# Gurken-Sushi Man

Das ist Antons Computerspiel. Ein 3D-Browserspiel, das man direkt im Browser spielen kann.

**Spielen:** https://floh-c.github.io/antons-spiel/

## Die Spielidee

Du bist **Gurken-Sushi Man**, ein Gurken-Maki mit rotem G'/S-Umhang und einem goldenen Essstäbchen als Waffe.
In einer Sushi-Küche lauern böse Avocados. Wenn eine Avocado Dich 2 Sekunden lang sieht,
schießt sie ihren Kern auf Dich. Weich aus, versteck Dich hinter Kühlschrank, Herd, Kochinsel, Aquarium, Reissäcken oder Sake-Fässern und besiege alle Avocados!
Über niedrige Sachen wie Tisch, Hocker und Pflanzen können Avocados hinwegsehen und hinwegschießen.

## Steuerung

| Taste | Was passiert |
|---|---|
| Pfeil hoch / runter | vorwärts und rückwärts laufen |
| Pfeil links / rechts | er dreht sich um 90 Grad zu der Seite und läuft dorthin, die Kamera schwenkt hinter ihn |
| Pfeil hoch + links / rechts | vorwärts laufen und dabei eine Kurve gehen |
| Leertaste | mit dem goldenen Essstäbchen im Halbkreis (180 Grad) vor dem Körper schlagen |
| Leertaste oder Enter | Spiel starten (Enter: neu starten) |

## Regeln

- Gurken-Sushi Man hat **3 Herzen**. Ein Avocado-Kern zieht ein **halbes Herz** ab. Nach 6 Treffern ist das Spiel vorbei.
- Jede Avocado hat **100 Lebensenergie**. Ein Treffer mit dem Essstäbchen zieht **50** ab, also braucht man 2 Treffer.
- In der Küche liegen **4 Sojasoßenpäckchen**. Stell Dich daneben und drück die **Leertaste**, dann sind alle Herzen wieder voll. Sind die Herzen schon voll, gibt es stattdessen ein **goldenes Extra-Herz**. Es hält 2 Avocado-Treffer aus und geht vor den normalen Herzen kaputt. Jedes Päckchen gibt es nur einmal pro Runde.
- Sind die ersten **3 Avocados** besiegt, fallen **5 weitere** von der Decke (zweite Welle). Ein Schatten am Boden zeigt, wo sie landen. Danach kommt eine dritte Welle mit **3 Avocados, die herumlaufen**. Kurz bevor sie schießen, bleiben sie stehen. Die Wellen stehen in `AVOCADO_WAVES` oben in `game.js`.
- Sind alle 3 Wellen besiegt, leuchtet der **Kühlschrank**. Lauf hinein, dann wirst Du aufs **flache Dach** teleportiert. Dort wartet der **Avocado-Boss**: eine ganze Avocado mit Krone und **500 Lebensenergie** (10 Treffer mit dem Essstäbchen). Wer ihn berührt, verliert ein halbes Herz.
- Der Boss wirft alle **30 Sekunden** eine **halbe Avocado** auf Dich (die erste nach 10 Sekunden). Ein roter Ring zeigt, wo sie landet. Danach kämpft sie als normale Avocado mit.
- Hat der Boss nur noch die **Hälfte** seiner Leben, wird er wütend und rot. Dann rammt er alle 5 Sekunden einen **großen Kern** in den Boden, genau dort, wo Du gerade stehst. Ein roter Kreis warnt Dich vorher. Lauf weg!
- Auf dem Dach liegen 2 Sojasoßenpäckchen. Verlierst Du gegen den Boss, geht es mit Enter direkt wieder auf dem Dach los. Besiegst Du ihn, hast Du gewonnen. Die Boss-Werte stehen in `SETTINGS` (`bossHealth`, `bossThrowEvery` usw.).
- Bevor eine Avocado schießt, glüht ihr Kern rot und sie zittert. Dann schnell weg!

## Für Bastler

Die Spielregeln und Gurken-Sushi Man stecken in `game.js`, die Küche in `kitchen.js`.
Ganz oben in `game.js` gibt es `SETTINGS`, dort kann man z.B. die Geschwindigkeit,
die Lebensenergie oder die Zeit bis zum Schuss ändern. Die Positionen der Avocados stehen in `AVOCADO_SPAWNS`.

Lokal ausprobieren: im Ordner `python3 -m http.server` starten und http://localhost:8000 öffnen
(einfach die Datei doppelklicken klappt wegen der JavaScript-Module nicht).

Gebaut mit [Three.js](https://threejs.org/), ohne Build-Schritt.

Bei jeder neuen Version die Zahl `VERSION` in `game.js` und die `?v=...` Angaben in `index.html` und beim Import von `kitchen.js` um 1 erhöhen. Die Version steht klein unten rechts im Startfenster, und durch das `?v=` lädt der Browser sicher die neuen Dateien.
