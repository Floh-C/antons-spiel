# Gurken-Sushi Man

Das ist Antons Computerspiel. Ein 3D-Browserspiel, das man direkt im Browser spielen kann.

**Spielen:** https://floh-c.github.io/antons-spiel/

## Die Spielidee

Du bist **Gurken-Sushi Man**, ein Gurken-Maki mit rotem G/M-Umhang und einem goldenen Essstäbchen als Waffe.
In einer Sushi-Küche lauern böse Avocados. Wenn eine Avocado Dich 2 Sekunden lang sieht,
schießt sie ihren Kern auf Dich. Weich aus, versteck Dich hinter Kühlschrank, Herd und Kochinsel und besiege alle Avocados!

## Steuerung

| Taste | Was passiert |
|---|---|
| Pfeil hoch / runter | vorwärts und rückwärts laufen |
| Pfeil links / rechts | drehen |
| Leertaste | mit dem goldenen Essstäbchen kämpfen |
| Leertaste oder Enter | Spiel starten (Enter: neu starten) |

## Regeln

- Gurken-Sushi Man hat **3 Herzen**. Ein Avocado-Kern zieht ein **halbes Herz** ab. Nach 6 Treffern ist das Spiel vorbei.
- Jede Avocado hat **100 Lebensenergie**. Ein Treffer mit dem Essstäbchen zieht **50** ab, also braucht man 2 Treffer.
- Bevor eine Avocado schießt, glüht ihr Kern rot und sie zittert. Dann schnell weg!

## Für Bastler

Die Spielregeln und Gurken-Sushi Man stecken in `game.js`, die Küche in `kitchen.js`.
Ganz oben in `game.js` gibt es `SETTINGS`, dort kann man z.B. die Geschwindigkeit,
die Lebensenergie oder die Zeit bis zum Schuss ändern. Die Positionen der Avocados stehen in `AVOCADO_SPAWNS`.

Lokal ausprobieren: im Ordner `python3 -m http.server` starten und http://localhost:8000 öffnen
(einfach die Datei doppelklicken klappt wegen der JavaScript-Module nicht).

Gebaut mit [Three.js](https://threejs.org/), ohne Build-Schritt.
