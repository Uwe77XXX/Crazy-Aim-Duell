# Crazy Aim Duell · Version 0.1.0

Eigenständiges, frontales Echtzeit-Duell mit den eigenen Figuren aus Number Rush. Dieses Projekt ist **nicht** das bisherige Crazy Throw Duell. Das alte Wurfspiel (V0.7.0) wird dadurch nicht verändert.

## Spielen

- Handy im Querformat halten. Die gegnerische Figur ist deutlich sichtbar. Die eigene Figur wird transparent dargestellt und ist mit „DU“ beschriftet.
- Linker Joystick: Zielkreuz frei über das Spielfeld bewegen. Je weiter der Joystick bewegt wird, desto schneller bewegt sich das Zielkreuz. Beim Loslassen bleibt das Zielkreuz an seiner Position.
- Rechts oben: **WERFEN**. Jeder Tipp wirft sofort einen neuen Wattebausch zum aktuellen Zielpunkt. Kein Shop, keine Kosten, keine Nachladezeit. Kein automatisches Dauerfeuer beim Halten.
- Rechts unten: Steuerkreuz gedrückt halten, um die eigene Figur nach links, rechts, oben, unten oder diagonal zu bewegen. Zielkreuz und eigene Figur sind unabhängig voneinander und können per Multitouch gleichzeitig gesteuert werden.
- Ein Wurf trifft nach 0,42 Sekunden am festgelegten Zielpunkt ein. Die rote Warnmarkierung zeigt einen ankommenden Wurf. Der Gegner kann in dieser kurzen Flugzeit ausweichen. Es gibt keine automatische Verfolgung der Figur.
- Beide beginnen mit 100 LP. Jeder Treffer verursacht 5 LP Schaden. Nach 20 Treffern ist die gegnerische Figur besiegt. Kein Zeitlimit. Beide können gleichzeitig werfen; gleichzeitige tödliche Treffer ergeben ein Unentschieden.
- Ziel- und Ausweichgeschwindigkeit sind für beide menschlichen Spieler gleich. Der Bot bewegt sich eigenständig, zielt mit einer begrenzten Geschwindigkeit und wirft in unregelmäßigen Abständen. Er ist absichtlich nicht perfekt.
- Kein Zahlenspiel, kein Inventar, keine Schilde.

Am Desktop: **WASD** zum Zielen, **Pfeiltasten** zum Ausweichen, **Leertaste** zum Werfen. Die Bildschirmsteuerung ist auch mit der Maus bedienbar.

## Neues GitHub-Repository

1. ZIP entpacken.
2. **Neues**, öffentliches Repository crazy-aim-duell erstellen.
3. Alle Dateien und Ordner aus dem Archiv direkt in die Wurzelebene des neuen Repositories hochladen. index.html muss direkt auf der obersten Ebene liegen.
4. Settings → Pages → Deploy from a branch → main / (root) → Save.
5. Nach erfolgreicher Bereitstellung lautet die voraussichtliche Adresse: https://<GitHub-Name>.github.io/crazy-aim-duell/
6. Auf beiden Handys öffnen. Android: im Browser-Menü App installieren. iPhone: Safari → Teilen → Zum Home-Bildschirm. Die PWA fordert Querformat an; Betriebssystem und Browser entscheiden letztlich über die Ausrichtung.

Nicht in das bestehende Repository crazy-throw-duell hochladen!

## Zwei Handys

**Einfacher Raumcode (empfohlen)**: Beide Handys öffnen dieselbe Version. „2 Handys“ → „Raumcode“. Handy 1 erstellt einen Raum und Handy 2 tritt mit dem sechsstelligen Code bei. Nach einer kurzen Einführung und beidseitiger Bereitschaft startet der gemeinsame 3-Sekunden-Countdown. Verbindung über WebRTC mit öffentlicher PeerJS-Signalisierung (PeerJS 1.5.5 via unpkg); Internet für den Aufbau erforderlich. Gleiches WLAN / Hotspot empfohlen. Kein eigener TURN-Server, keine Garantie für restriktive Netzwerke.

**Lokal / Hotspot**: Nach dem ersten Laden im selben WLAN/Hotspot nutzbar. Handy 1 erstellt Einladungscode, Handy 2 fügt diesen ein und erstellt Antwortcode. Antwort an Handy 1 zurückgeben. Keine zusätzliche Signalisierung im Netz; der Browser muss lokale WebRTC-Verbindungen erlauben. Die manuelle Kopplung kann durch WLAN-Client-Isolation, Browserregeln oder mDNS verhindert werden. Bluetooth ist nicht implementiert.

Host berechnet die Spielzustände verbindlich. Aktionen beider Spieler werden synchron verarbeitet. Bei erkannten Verbindungsabbrüchen pausiert die Simulation; Raumcode-Verbindungen können sich innerhalb derselben Spielsitzung wiederherstellen. Der Wake-Lock verhindert den Bildschirm-Sleep, soweit der Browser dies erlaubt. Browser-/OS-Unterbrechungen bleiben möglich. Namen und Figurenwahl werden lokal gespeichert. Beim Multiplayer werden sie an den jeweiligen Mitspieler übertragen; der PeerJS-Dienst dient dem Verbindungsaufbau. Kein Konto, keine Datenbank.

## Technische Struktur

- engine.js: host-seitige Bewegung, Flugzeit, Treffer, LP, gleichzeitige Würfe und Bot-Logik.
- app.js: deutsche Oberfläche, Avatarwahl, Joystick und Steuerkreuz mit unabhängigen Pointer-IDs, Animation, lokale Eingabe und Netzwerk-Synchronisierung.
- net.js: bereits im Vorgänger verwendeter WebRTC-Transport, mit eigenem Namensraum und Kopplungscode-Format für dieses Spiel.
- avatars.js: die 15 eigenen Figuren aus dem Number-Rush-Vorprojekt.
- PWA: manifest.webmanifest, sw.js, eigene App-Icons, offline-fähige lokale Dateien.
- tests/engine.test.js: automatisierte Node-Tests ohne zusätzliche Pakete.

Lokal: python3 -m http.server 8080 ausführen. http://localhost:8080 öffnen. Die Dateien nicht direkt als file:// laden, da ES-Module und Service Worker einen Webserver benötigen.

Regeltests: npm test. Keine Installation zusätzlicher npm-Abhängigkeiten notwendig.

## Grenzen der ersten Version

Trefferradius, Geschwindigkeit, Flugzeit und Bot-Verhalten sind erste Balancewerte. Der Host hat die volle Kontrolle über die Simulation; kein kryptografischer Manipulationsschutz. Ein Sicherheitslimit von 256 gleichzeitig fliegenden Bällen pro Spieler schützt nur vor automatisiertem Nachrichten-Flooding und ist kein Nachladetimer. Der Browser-Test war in der Arbeitsumgebung wegen fehlendem Zugriff auf den lokalen Webserver nicht möglich; die Spiel-Logik wurde automatisiert geprüft. Das tatsächliche Erlebnis im Querformat und die Kopplung zwischen zwei Smartphones bitte nach GitHub-Pages-Veröffentlichung testen.
