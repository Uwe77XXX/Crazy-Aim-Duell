# Crazy Aim Duell · Version 0.4.1

Eigenständiges, frontales Echtzeit-Duell mit den eigenen Figuren aus Number Rush. Dieses Projekt ist **nicht** das bisherige Crazy Throw Duell. Das alte Wurfspiel (V0.7.0) wird dadurch nicht verändert.

## Singleplayer: Zieljagd (V0.4.1)

Im Hauptmenü **Singleplayer · Zieljagd** wählen. Dieser Modus ist vollständig lokal und unabhängig von Bot-Duell und Multiplayer.

- Auf dem Feld ist keine eigene Figur sichtbar; es gibt kein Ausweichen, keine LP, keinen Bot.
- Die Spielfläche nutzt jetzt die volle Bildschirmbreite. Joystick links unten und Wurfknopf rechts unten liegen halbtransparent auf dem Spielfeld. Die Spielfeldkoordinaten passen sich beim Drehen des Geräts an, ohne die Figuren oder kreisförmigen Trefferflächen zu verzerren. Es gibt keine seitlichen Bedienfelder.
- Links mit dem Joystick zielen, rechts Wattebäusche werfen. Am Desktop: WASD oder Pfeiltasten zum Zielen, Leertaste zum Werfen. Kein automatisches Dauerfeuer. Wattebäusche bleiben kostenlos. Das Magazin fasst 20 Schüsse, jeder Level beginnt voll. **NACHLADEN gedrückt halten** (am Desktop auch R): alle 0,5 Sekunden kommt ein Wattebausch zurück, maximal 20. Nachladen ist jederzeit möglich, auch mit teilweise gefülltem Magazin. Beim Loslassen, Abbruch oder Pause endet das Nachladen, unvollständige halbe Sekunden verfallen. Während des Haltens kann nicht geworfen werden; Zielen bleibt möglich. Bei leerem Magazin wird nicht automatisch nachgeladen. Rechts unter dem Wurfknopf zwischen Watte und Turbo umschalten; am Desktop auch Taste 1/2.
- Verschiedene bekannte Number-Rush-Figuren erscheinen zufällig: stationäre Ziele (10 Punkte, ein Treffer), herunterfallende Ziele (20 Punkte, zwei Treffer), seitlich schnell laufende Ziele (30 Punkte, drei Treffer). Die Figuren sind größer und ohne farbige Kreise sichtbar. Ihre unsichtbare Trefferfläche bleibt unverändert. Unter jeder Figur stehen die verbliebenen Punkte, z. B. 30 → 20 → 10 → verschwunden.
- Die Wattebäusche fliegen 0,34 Sekunden zum Zielpunkt. Treffer werden bei Ankunft geprüft. Ein normaler positiver Treffer reduziert die Restpunkte um bis zu 10, ein goldener Turbo-Bausch um bis zu 20. Die ursprüngliche volle Punktzahl wird erst gutgeschrieben, wenn die Figur vollständig abgeschossen ist und verschwindet. Teiltreffer zählen zur Genauigkeit, geben aber keine Punkte. Fehlschüsse und entkommene Figuren bringen keine Punkte und kosten keine Punkte.
- Figuren mit roter −20-Anzeige sind Minuspunkte-Ziele. Nach den drei ersten positiven Zielen können sie häufiger zufällig erscheinen (20–30 % der Zielart-Auswahl, wenn noch Platz für rote Ziele ist). In Level 1 bis 4 ist maximal eines gleichzeitig, ab Level 5 maximal zwei sichtbar. Jeder Treffer kostet unmittelbar 20 Level- und Gesamtpunkte, auch unter null. Die Strafe ist unabhängig von der verwendeten Waffe. Das rote Ziel bleibt bis zu seinem regulären Verschwinden bestehen, auch wenn es mehrfach getroffen wird. Ignoriert man es, läuft es ohne Abzug ab. Minuspunkte können ein bereits erreichtes Levelziel wieder unterschreiten.
- 3 Sekunden Countdown, anschließend 60 Sekunden pro Level. Das Levelziel ist 100, 150, 200, ... bis 550 Punkte in Level 10. Das gesamte Zeitfenster steht für weitere Punkte zur Verfügung, auch wenn das Mindestziel schon erreicht wurde.
- Nach Ablauf: bei erfülltem Ziel nächstes Level mit frischen 60 Sekunden; bei nicht erfülltem Ziel endet der Durchlauf. Nach Level 10 ist die Zieljagd gewonnen. Die Levelpunkte starten bei null, die Gesamtpunkte werden über die Level addiert. Schnellere, kleinere und mehr Ziele steigern den Schwierigkeitsgrad.
- Zwischen bestandenen Leveln gibt es einen Shop ohne Zeitlimit. Je 10 erspielte Netto-Levelpunkte gibt es eine Münze (abgerundet). Die Trefferquote ist die Zahl der positiven Treffer geteilt durch alle tatsächlich abgefeuerten Schüsse. Rote Ziele und Fehlschüsse zählen nicht als positive Treffer. Die Prozentzahl wird auf ganze Prozent gerundet. Bei mindestens 60 % Genauigkeit kommen 2 Bonusmünzen, ab 75 % 5 und ab 90 % 10 hinzu. Nur die jeweils höchste Bonusstufe wird vergeben.
- Ein Turbo-Bausch-Paket mit 5 Schüssen kostet 10 Münzen. Pakete zu 5, 10 und 15 Schüssen lassen sich beliebig mehrfach innerhalb des Guthabens kaufen. Normale Watte bleibt kostenlos (20 Schuss, manuell nachladen). Turbo-Bäusche sind verbrauchbar; jeder abgefeuerte Turbo-Schuss kostet genau einen aus dem Vorrat, auch bei Fehlschüssen. Turbo lässt sich auch bei leerem Wattemagazin verwenden, hat keine eigene Nachladezeit und wird durch die Nachladefunktion nicht aufgefüllt. Während man den Nachladebutton hält, ist das Werfen mit beiden Waffen blockiert. Bei leerem Turbo-Vorrat wird auf Watte zurückgeschaltet.
- Restmünzen und Turbo-Munition bleiben über die Level eines Durchlaufs erhalten. Ein neuer Durchlauf startet bei null Münzen und ohne Turbo. Käufe ziehen niemals Levelpunkte oder Highscore ab. Bei verlorenem Level endet der Durchlauf.
- Zehn neue Arenen: Garten, Sonnenstrand, Spielplatz, Küche, Wald, Werkstatt, Schneedörfchen, Tropenlagune, Mondstation und Neon-Dachterrasse. Originale generierte Hintergrundbilder sind als WebP im Projekt enthalten und offline verfügbar. Die Figuren bleiben unverzerrt und die halbtransparente Steuerung bleibt auf der Spielfläche.
- Die eigene instrumentale, verspielte Hintergrundmusik (32 Sekunden) läuft während des Levelspiels als Wiederholung. In der Anleitung und dem Pausenmenü kann sie ein- und ausgeschaltet werden. Beim Pausieren, Verlassen bzw. Ergebnis stoppt sie. Die Musik wurde eigens für die Zieljagd erstellt; die Datei befindet sich lokal unter assets/solo-music.mp3.
- Levelergebnis, Gesamtpunkte, Trefferquote und persönliche Bestleistung werden angezeigt. Der Rekord (höchste erreichte Gesamtpunktzahl) bleibt lokal auf dem Gerät gespeichert; keine Online-Rangliste. Positive Treffer zählen zur Trefferquote, Minuspunkte-Treffer nicht. Bei Pause oder Wechsel zu einer anderen App steht die Zeit still.

## Duell spielen

- Handy im Querformat halten. Die gegnerische Figur ist deutlich sichtbar. Die eigene Figur wird transparent dargestellt und ist mit „DU“ beschriftet. Beide Figuren haben keine Trefferumrandung mehr; rote Warnmarkierungen ankommender Würfe bleiben erhalten.
- Linker Joystick: Zielkreuz frei über das Spielfeld bewegen. Je weiter der Joystick bewegt wird, desto schneller bewegt sich das Zielkreuz. Beim Loslassen bleibt das Zielkreuz an seiner Position.
- Rechts oben: **WERFEN**. Jeder Tipp wirft sofort einen neuen Wattebausch zum aktuellen Zielpunkt. Kein Shop und keine Kosten. Jeder startet mit 20 Wattebäuschen. Den Button **NACHLADEN** gedrückt halten: alle 0,5 Sekunden ein Schuss, maximal 20; jederzeit nachladen, währenddessen nicht werfen. Bot und Mensch nutzen dieselben Magazinregeln, und im Multiplayer verwaltet der Host beide Magazine. Bei Verbindungsabbruch, Loslassen oder Verlassen endet das Nachladen. Kein automatisches Dauerfeuer beim Halten.
- Rechts unten: Steuerkreuz gedrückt halten, um die eigene Figur nach links, rechts, oben, unten oder diagonal zu bewegen. Zielkreuz und eigene Figur sind unabhängig voneinander und können per Multitouch gleichzeitig gesteuert werden.
- **Alternative Neigungssteuerung (V0.2):** Im Hauptmenü, in der Einführung oder im Duell „Neigung“ aktivieren. Wenn der Browser fragt, Zugriff auf Bewegung/Orientierung erlauben. Das Handy dabei wie gewohnt ruhig halten, damit die neutrale Haltung erfasst wird. Kippen bewegt nur die eigene Figur; der linke Joystick steuert weiterhin das Zielkreuz. Kleine Neigungen bis ca. 3° werden ignoriert. Die Bewegung wird bis ca. 20° stärker; die Maximalgeschwindigkeit entspricht dem Steuerkreuz. Beide Querformat-Richtungen und Hochformat werden berücksichtigt. Bei Ausrichtungswechsel wird neu kalibriert. Über „Neu kalibrieren“ kann die Neutralposition jederzeit zurückgesetzt werden. Über „Steuerkreuz“ wird auf die bisherige Bedienung gewechselt. Jeder Spieler wählt unabhängig. Rohe Sensordaten bleiben lokal; nur der Bewegungsvektor wird zum Host gesendet. Ohne Sensorfreigabe bzw. ohne Signal bleibt das Steuerkreuz verfügbar. Aktivierung gilt bis zum Neuladen der App.
- Ein Wurf trifft nach 0,42 Sekunden am festgelegten Zielpunkt ein. Die rote Warnmarkierung zeigt einen ankommenden Wurf. Der Gegner kann in dieser kurzen Flugzeit ausweichen. Es gibt keine automatische Verfolgung der Figur.
- Beide beginnen mit 100 LP. Jeder Treffer verursacht 5 LP Schaden. Nach 20 Treffern ist die gegnerische Figur besiegt. Kein Zeitlimit. Beide können gleichzeitig werfen; gleichzeitige tödliche Treffer ergeben ein Unentschieden.
- Ziel- und Ausweichgeschwindigkeit sind für beide menschlichen Spieler gleich. Der Bot bewegt sich eigenständig, zielt mit einer begrenzten Geschwindigkeit und wirft in unregelmäßigen Abständen. Er ist absichtlich nicht perfekt.
- Kein Zahlenspiel, kein Inventar, keine Schilde.

Am Desktop: **WASD** zum Zielen, **Pfeiltasten** zum Ausweichen, **Leertaste** zum Werfen, **R** gedrückt halten zum Nachladen. Die Bildschirmsteuerung ist auch mit der Maus bedienbar.

## Update auf GitHub Pages

1. ZIP entpacken.
2. Alle Dateien und Ordner direkt in der Wurzelebene des bestehenden Repository Crazy-Aim-Duell überschreiben; unbedingt den gesamten Ordner assets mit den zehn neuen Bildern und der Musik sowie solo.js und solo-ui.js mit hochladen. index.html muss direkt auf der obersten Ebene liegen.
3. Auf die erfolgreiche Bereitstellung durch GitHub Pages warten.
4. Beide Handys öffnen https://uwe77xxx.github.io/Crazy-Aim-Duell/ und aktualisieren die App; im Menü muss V0.4.1 stehen. Alte und neue Versionen können nicht zusammen spielen. Android: im Browser-Menü App installieren. iPhone: Safari → Teilen → Zum Home-Bildschirm. Die PWA erzwingt beim Start keine Ausrichtung. Für das Duell das Handy von Hand ins Querformat drehen (automatisches Drehen ggf. einschalten).

Nicht in das bestehende Repository crazy-throw-duell hochladen!

### Kompatibilitätsupdate V0.2.2 (Chrome / Android)

Bei einem Android-Gerät war V0.2.1 korrekt als WebAPK registriert, startete aber nicht über das installierte Symbol. Die direkte Browser-Nutzung und andere WebAPKs funktionierten. Bei den funktionierenden Apps war im Unterschied zu Crazy Aim keine native Ausrichtung im Manifest festgelegt. V0.2.2 entfernt daher die erzwungene Ausrichtung beim Start, verwendet wie die funktionierenden Apps die Projekt-URL als Startadresse (./) und verzichtet auf den Versionsparameter am Manifest-Link. Die eindeutige App-ID /Crazy-Aim-Duell/ und der eigene Cache-Namensraum bleiben erhalten. Die Startanzeige und der Neu-laden-Button aus V0.2.1 bleiben ebenfalls verfügbar. Die Startkonfiguration bleibt in V0.4.1 unverändert; Bot-Duell, Multiplayer und deren Neigungssteuerung bleiben erhalten.

Der Start über das installierte Symbol wurde inzwischen vom Nutzer als funktionierend bestätigt. V0.4.1 behält das Manifest unverändert. Eine funktionierende Installation muss nicht deinstalliert werden.

Nach dem Upload:
- Vorhandene funktionierende Installation behalten, App schließen und neu öffnen. Bei Bedarf die Seite in Chrome aktualisieren.
- https://uwe77xxx.github.io/Crazy-Aim-Duell/ in Chrome öffnen und aktualisieren, bis V0.4.1 angezeigt wird.
- Im Chrome-Menü App installieren wählen; nach der Installation zuerst aufrecht gehalten öffnen, dann zum Spielen quer drehen. Automatische Bildschirmdrehung bei Bedarf aktivieren.
- Bei weiterhin ausbleibendem Start in Chrome chrome://webapks öffnen. Für Crazy Aim sollen Start URL und Scope auf /Crazy-Aim-Duell/ enden, die Manifest URL soll keinen Versionsparameter haben und Orientation soll leer sein.
- Die funktionierende Verknüpfung kann weiter verwendet werden. Bitte nicht pauschal sämtliche Website-Daten der gemeinsamen GitHub-Domain löschen, da andere Spiele betroffen sein können.

Die frühere Ursache wurde nicht abschließend nachgewiesen; die funktionierende Manifest-Konfiguration bleibt erhalten. V0.4.1 wurde automatisiert geprüft; Musiklautstärke, Shop-Layout und Spielbalance sind auf dem tatsächlichen Gerät zu testen.

## Zwei Handys

**Einfacher Raumcode (empfohlen)**: Beide Handys öffnen dieselbe Version. „2 Handys“ → „Raumcode“. Handy 1 erstellt einen Raum und Handy 2 tritt mit dem sechsstelligen Code bei. Nach einer kurzen Einführung und beidseitiger Bereitschaft startet der gemeinsame 3-Sekunden-Countdown. Verbindung über WebRTC mit öffentlicher PeerJS-Signalisierung (PeerJS 1.5.5 via unpkg); Internet für den Aufbau erforderlich. Gleiches WLAN / Hotspot empfohlen. Kein eigener TURN-Server, keine Garantie für restriktive Netzwerke.

**Lokal / Hotspot**: Nach dem ersten Laden im selben WLAN/Hotspot nutzbar. Handy 1 erstellt Einladungscode, Handy 2 fügt diesen ein und erstellt Antwortcode. Antwort an Handy 1 zurückgeben. Keine zusätzliche Signalisierung im Netz; der Browser muss lokale WebRTC-Verbindungen erlauben. Die manuelle Kopplung kann durch WLAN-Client-Isolation, Browserregeln oder mDNS verhindert werden. Bluetooth ist nicht implementiert.

Host berechnet die Spielzustände verbindlich. Aktionen beider Spieler werden synchron verarbeitet. Bei erkannten Verbindungsabbrüchen pausiert die Simulation; Raumcode-Verbindungen können sich innerhalb derselben Spielsitzung wiederherstellen. Der Wake-Lock verhindert den Bildschirm-Sleep, soweit der Browser dies erlaubt. Browser-/OS-Unterbrechungen bleiben möglich. Namen und Figurenwahl werden lokal gespeichert. Beim Multiplayer werden sie an den jeweiligen Mitspieler übertragen; der PeerJS-Dienst dient dem Verbindungsaufbau. Kein Konto, keine Datenbank.

## Technische Struktur

- engine.js: host-seitige Bewegung, Flugzeit, Treffer, LP, gleichzeitige Würfe und Bot-Logik.
- app.js: deutsche Oberfläche, Avatarwahl, Joystick und Steuerkreuz mit unabhängigen Pointer-IDs, Animation, lokale Eingabe und Netzwerk-Synchronisierung.
- solo.js: unabhängige Zieljagd-Simulation mit Leveln, Zielen, Flugzeit, Punktezählung, Magazin, Sondermunition und Shopökonomie.
- solo-ui.js: Zieljagd-Anleitung, Countdown, Spielfeld, Joystick, Pause, Ergebnisse, Shop, Musik und lokaler Rekord.
- tilt.js: Sensordaten in Bildschirmachsen, Neutralreferenz, Geschwindigkeitskennlinie, Totzone, Glättung und sicherer Stopp bei Sensorausfall.
- net.js: bereits im Vorgänger verwendeter WebRTC-Transport, mit eigenem Namensraum und Kopplungscode-Format für dieses Spiel.
- avatars.js: die 15 eigenen Figuren aus dem Number-Rush-Vorprojekt.
- PWA: manifest.webmanifest, sw.js, eigene App-Icons, offline-fähige lokale Dateien.
- tests/: automatisierte Node-Tests ohne zusätzliche Pakete (Duell, Neigung, PWA, Zieljagd-Simulation und Zieljagd-Controller mit vereinfachter DOM-Testumgebung).

Lokal: python3 -m http.server 8080 ausführen. http://localhost:8080 öffnen. Die Dateien nicht direkt als file:// laden, da ES-Module und Service Worker einen Webserver benötigen.

Regeltests: npm test. Keine Installation zusätzlicher npm-Abhängigkeiten notwendig.

## Grenzen der Testversion

Trefferradius, Geschwindigkeit, Flugzeit und Bot-Verhalten sind erste Balancewerte. Der Host hat die volle Kontrolle über die Simulation; kein kryptografischer Manipulationsschutz. Ein Sicherheitslimit von 256 gleichzeitig fliegenden Bällen pro Spieler schützt nur vor automatisiertem Nachrichten-Flooding und ist kein Nachladetimer. Die Spiel-Logik, Host-Magazinsynchronisierung und beide UI-Controller wurden automatisiert geprüft. Ein echter Browser- und Mobilgerätetest war in der Arbeitsumgebung nicht möglich, da das Chromium-Programm fehlt. Die Levelbalance, Musiklautstärke und das konkrete Layout müssen auf echten Geräten ausprobiert werden. Die Neigungssteuerung wurde mit simulierten Sensordaten für beide Querformatrichtungen und die Spielintegration geprüft. Die tatsächliche Sensorfreigabe, Richtungsempfindung und Bedienung müssen auf echten Android- und iOS-Geräten ausprobiert werden. Wenn der Sensor keine Daten liefert, wird die Bewegung gestoppt; beim ersten Ausbleiben des Signals wird das Steuerkreuz wieder angeboten.
