# Crazy Aim Duell · Version 0.2.1

Eigenständiges, frontales Echtzeit-Duell mit den eigenen Figuren aus Number Rush. Dieses Projekt ist **nicht** das bisherige Crazy Throw Duell. Das alte Wurfspiel (V0.7.0) wird dadurch nicht verändert.

## Spielen

- Handy im Querformat halten. Die gegnerische Figur ist deutlich sichtbar. Die eigene Figur wird transparent dargestellt und ist mit „DU“ beschriftet.
- Linker Joystick: Zielkreuz frei über das Spielfeld bewegen. Je weiter der Joystick bewegt wird, desto schneller bewegt sich das Zielkreuz. Beim Loslassen bleibt das Zielkreuz an seiner Position.
- Rechts oben: **WERFEN**. Jeder Tipp wirft sofort einen neuen Wattebausch zum aktuellen Zielpunkt. Kein Shop, keine Kosten, keine Nachladezeit. Kein automatisches Dauerfeuer beim Halten.
- Rechts unten: Steuerkreuz gedrückt halten, um die eigene Figur nach links, rechts, oben, unten oder diagonal zu bewegen. Zielkreuz und eigene Figur sind unabhängig voneinander und können per Multitouch gleichzeitig gesteuert werden.
- **Alternative Neigungssteuerung (V0.2):** Im Hauptmenü, in der Einführung oder im Duell „Neigung“ aktivieren. Wenn der Browser fragt, Zugriff auf Bewegung/Orientierung erlauben. Das Handy dabei wie gewohnt ruhig halten, damit die neutrale Haltung erfasst wird. Kippen bewegt nur die eigene Figur; der linke Joystick steuert weiterhin das Zielkreuz. Kleine Neigungen bis ca. 3° werden ignoriert. Die Bewegung wird bis ca. 20° stärker; die Maximalgeschwindigkeit entspricht dem Steuerkreuz. Beide Querformat-Richtungen und Hochformat werden berücksichtigt. Bei Ausrichtungswechsel wird neu kalibriert. Über „Neu kalibrieren“ kann die Neutralposition jederzeit zurückgesetzt werden. Über „Steuerkreuz“ wird auf die bisherige Bedienung gewechselt. Jeder Spieler wählt unabhängig. Rohe Sensordaten bleiben lokal; nur der Bewegungsvektor wird zum Host gesendet. Ohne Sensorfreigabe bzw. ohne Signal bleibt das Steuerkreuz verfügbar. Aktivierung gilt bis zum Neuladen der App.
- Ein Wurf trifft nach 0,42 Sekunden am festgelegten Zielpunkt ein. Die rote Warnmarkierung zeigt einen ankommenden Wurf. Der Gegner kann in dieser kurzen Flugzeit ausweichen. Es gibt keine automatische Verfolgung der Figur.
- Beide beginnen mit 100 LP. Jeder Treffer verursacht 5 LP Schaden. Nach 20 Treffern ist die gegnerische Figur besiegt. Kein Zeitlimit. Beide können gleichzeitig werfen; gleichzeitige tödliche Treffer ergeben ein Unentschieden.
- Ziel- und Ausweichgeschwindigkeit sind für beide menschlichen Spieler gleich. Der Bot bewegt sich eigenständig, zielt mit einer begrenzten Geschwindigkeit und wirft in unregelmäßigen Abständen. Er ist absichtlich nicht perfekt.
- Kein Zahlenspiel, kein Inventar, keine Schilde.

Am Desktop: **WASD** zum Zielen, **Pfeiltasten** zum Ausweichen, **Leertaste** zum Werfen. Die Bildschirmsteuerung ist auch mit der Maus bedienbar.

## Update auf GitHub Pages

1. ZIP entpacken.
2. Alle Dateien und Ordner direkt in der Wurzelebene des bestehenden Repository Crazy-Aim-Duell überschreiben; auch die neue Datei tilt.js mit hochladen. index.html muss direkt auf der obersten Ebene liegen.
3. Auf die erfolgreiche Bereitstellung durch GitHub Pages warten.
4. Beide Handys öffnen https://uwe77xxx.github.io/Crazy-Aim-Duell/ und aktualisieren die App; im Menü muss V0.2.1 stehen. Alte und neue Versionen können nicht zusammen spielen. Android: im Browser-Menü App installieren. iPhone: Safari → Teilen → Zum Home-Bildschirm. Die PWA fordert Querformat an; Betriebssystem und Browser entscheiden letztlich über die Ausrichtung.

Nicht in das bestehende Repository crazy-throw-duell hochladen!

### Wichtiger Installations-Fix V0.2.1 (Chrome / Android)

Die bisherige Manifest-ID "./" wird relativ zum Domain-Ursprung aufgelöst. Dadurch konnten mehrere eigene GitHub-Pages-Spiele dieselbe App-ID haben. V0.2.1 nutzt die eindeutige ID "/Crazy-Aim-Duell/" und die explizite Startdatei index.html. Das Spiel hat nun eine sichtbare Ladeanzeige mit Fehlerhinweis und Neu-laden-Button. Der Service Worker lädt die App vollständig und berücksichtigt ausschließlich seinen eigenen Projektpfad.

Nach dem Upload:
- Die defekte alte Crazy-Aim-Verknüpfung bzw. App entfernen (nicht Chrome oder die anderen Spiele deinstallieren).
- Den Spiel-Weblink in Chrome öffnen und aktualisieren, bis V0.2.1 angezeigt wird.
- Im Chrome-Menü App installieren / Zum Startbildschirm hinzufügen wählen und die neue Installation abschließen.
- Das neue Symbol öffnen. Bei Problemen zunächst den Weblink direkt in Chrome nutzen; bitte nicht pauschal sämtliche Website-Daten der gemeinsamen GitHub-Domain löschen, da andere Spiele betroffen sein können.

Die Manifest-ID-Kollision ist ein konkreter Konfigurationsfehler und eine plausible Ursache für die Startprobleme. Ob sie tatsächlich den jeweiligen Android-Launcherfehler verursacht hat, muss auf dem Gerät geprüft werden. Der neue Worker und Startpfad wurden automatisiert geprüft; ein realer Android-WebAPK-Start konnte nicht nachgestellt werden.


## Zwei Handys

**Einfacher Raumcode (empfohlen)**: Beide Handys öffnen dieselbe Version. „2 Handys“ → „Raumcode“. Handy 1 erstellt einen Raum und Handy 2 tritt mit dem sechsstelligen Code bei. Nach einer kurzen Einführung und beidseitiger Bereitschaft startet der gemeinsame 3-Sekunden-Countdown. Verbindung über WebRTC mit öffentlicher PeerJS-Signalisierung (PeerJS 1.5.5 via unpkg); Internet für den Aufbau erforderlich. Gleiches WLAN / Hotspot empfohlen. Kein eigener TURN-Server, keine Garantie für restriktive Netzwerke.

**Lokal / Hotspot**: Nach dem ersten Laden im selben WLAN/Hotspot nutzbar. Handy 1 erstellt Einladungscode, Handy 2 fügt diesen ein und erstellt Antwortcode. Antwort an Handy 1 zurückgeben. Keine zusätzliche Signalisierung im Netz; der Browser muss lokale WebRTC-Verbindungen erlauben. Die manuelle Kopplung kann durch WLAN-Client-Isolation, Browserregeln oder mDNS verhindert werden. Bluetooth ist nicht implementiert.

Host berechnet die Spielzustände verbindlich. Aktionen beider Spieler werden synchron verarbeitet. Bei erkannten Verbindungsabbrüchen pausiert die Simulation; Raumcode-Verbindungen können sich innerhalb derselben Spielsitzung wiederherstellen. Der Wake-Lock verhindert den Bildschirm-Sleep, soweit der Browser dies erlaubt. Browser-/OS-Unterbrechungen bleiben möglich. Namen und Figurenwahl werden lokal gespeichert. Beim Multiplayer werden sie an den jeweiligen Mitspieler übertragen; der PeerJS-Dienst dient dem Verbindungsaufbau. Kein Konto, keine Datenbank.

## Technische Struktur

- engine.js: host-seitige Bewegung, Flugzeit, Treffer, LP, gleichzeitige Würfe und Bot-Logik.
- app.js: deutsche Oberfläche, Avatarwahl, Joystick und Steuerkreuz mit unabhängigen Pointer-IDs, Animation, lokale Eingabe und Netzwerk-Synchronisierung.
- tilt.js: Sensordaten in Bildschirmachsen, Neutralreferenz, Geschwindigkeitskennlinie, Totzone, Glättung und sicherer Stopp bei Sensorausfall.
- net.js: bereits im Vorgänger verwendeter WebRTC-Transport, mit eigenem Namensraum und Kopplungscode-Format für dieses Spiel.
- avatars.js: die 15 eigenen Figuren aus dem Number-Rush-Vorprojekt.
- PWA: manifest.webmanifest, sw.js, eigene App-Icons, offline-fähige lokale Dateien.
- tests/engine.test.js, tests/tilt.test.js und tests/pwa.test.js: automatisierte Node-Tests ohne zusätzliche Pakete.

Lokal: python3 -m http.server 8080 ausführen. http://localhost:8080 öffnen. Die Dateien nicht direkt als file:// laden, da ES-Module und Service Worker einen Webserver benötigen.

Regeltests: npm test. Keine Installation zusätzlicher npm-Abhängigkeiten notwendig.

## Grenzen der Testversion

Trefferradius, Geschwindigkeit, Flugzeit und Bot-Verhalten sind erste Balancewerte. Der Host hat die volle Kontrolle über die Simulation; kein kryptografischer Manipulationsschutz. Ein Sicherheitslimit von 256 gleichzeitig fliegenden Bällen pro Spieler schützt nur vor automatisiertem Nachrichten-Flooding und ist kein Nachladetimer. Der Browser-Test war in der Arbeitsumgebung wegen fehlendem Zugriff auf den lokalen Webserver nicht möglich; die Spiel-Logik wurde automatisiert geprüft. Die Neigungssteuerung wurde mit simulierten Sensordaten für beide Querformatrichtungen und die Spielintegration geprüft. Die tatsächliche Sensorfreigabe, Richtungsempfindung und Bedienung müssen auf echten Android- und iOS-Geräten ausprobiert werden. Wenn der Sensor keine Daten liefert, wird die Bewegung gestoppt; beim ersten Ausbleiben des Signals wird das Steuerkreuz wieder angeboten.
