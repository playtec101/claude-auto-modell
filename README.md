# Auto-Modell für Claude Code (Community)

Automatische Auswahl von Modellfamilie und Denktiefe pro Aufgabe, mit Rücksicht auf den Prompt-Cache. Dies ist eine **datenschutzbereinigte öffentliche Variante**, keine Kopie eines produktiven privaten Systems. Die privaten Regeln, Kurzbefehle und lokalen Protokolle wurden durch neutrale Beispiele ersetzt bzw. entfernt. Keine Geräte, Konten, Adressen, Logs oder Zugangsdaten sind enthalten. Kein offizielles Anthropic-Produkt.

## Vorbedingungen

- Claude Code CLI oder die Desktop-Code-Ansicht (nicht der normale Claude-Chat).
- Claude Code **2.1.354 oder neuer** empfohlen für Opus/Sonnet 5.6 laut offizieller Modelldokumentation. Die Mod-API ist versionsabhängig; derselbe Code kann bei späteren Änderungen Anpassungen benötigen.
- Aktives Claude-Konto mit Zugriff auf die gewünschten Modelle; keine eigene Proxy-Infrastruktur oder API-Schlüssel im Repository. Modellverfügbarkeit hängt vom Konto, Provider, Organisationsregeln und Fallback ab.
- Git optional für das Klonen. Node.js, npm, Docker, NAS und Compiler sind für das Laden des Moduls nicht nötig; Claude Code lädt TypeScript direkt.
- Die Mod-Ausführung muss für das Konto erlaubt sein. Eine Drittanbieter-Mod hat Zugriff auf die Claude-Code-Mod-API. Quellcode vorher prüfen; keine erteilten Berechtigungen erweitern.

## Nachbau und Start

1. Installiere Claude Code gemäß https://code.claude.com/docs/en/setup. Prüfe `claude --version`; aktualisiere erforderlichenfalls mit `claude update`.
2. Lade dieses Repository als ZIP herunter, entpacke es oder klone es mit der auf der GitHub-Seite unter Code angezeigten URL. Wechsle im Terminal in den entpackten Repository-Ordner.
3. Dateiübersicht:

   - `.claude-plugin/plugin.json` – Name, Version, Lizenz, Mindestversion und Typdeklaration.
   - `.claude-plugin/marketplace.json` – optionaler lokaler Installationskatalog.
   - `hooks/hooks.json` – lädt die Hook-Moduldatei.
   - `hooks/register.tsx` – Klassifizierung, Cache- und Modelllogik, UI und Schaltbefehl.
   - `types/index.d.ts` – Zustands- und Datentypen.
   - `hooks/routing.test.ts` – synthetische Tests mit gemockter Mod-API.
   - `LICENSE` – MIT-Lizenz des Upstream-Projekts.

4. Zunächst isoliert prüfen, nicht gleichzeitig mit einer vorhandenen Modell-Routing-Mod:

   ```sh
   claude plugin validate . --strict
   claude plugin test
   claude --plugin-dir ./
   ```

5. In der Test-Sitzung `/auto-modell status` ausführen. Standardmäßig ist Auto-Modell an; `/auto-modell off` deaktiviert, `/auto-modell on` aktiviert. Die Anzeige nennt Stufe, Modell und Effort. Vor der ersten Antwort kann nur der Alias erscheinen; danach kann die gemeldete tatsächliche Modellversion angezeigt werden.
6. Erst wenn die Tests und eine echte Test-Sitzung erfolgreich sind, bei Bedarf dauerhaft auf Benutzer-Ebene installieren. Aus dem Terminal im Repo:

   ```sh
   claude plugin marketplace add ./
   claude plugin install auto-modell@auto-modell-community
   ```

   Starte Claude Code neu. Bei Konflikten mit einer anderen Routing-Mod deaktiviere diese zuerst. Zum Rückbau: `claude plugin uninstall auto-modell@auto-modell-community` und optional `claude plugin marketplace remove auto-modell-community`. Ein geladener Session-Test endet einfach mit dem Schließen der Test-Sitzung. Keine anderen Plugins entfernen.

## Regeln

| Aufgabe | Zielmodell (Alias) | Effort |
| --- | --- | --- |
| Einfache Abfrage oder Formatierung | haiku | ohne Effort-Parameter |
| Normale Umsetzung mit klarer Ursache | sonnet | medium |
| Komplexe Analyse, unbekannte Fehlerursache | opus | high |
| Sicherheitsrelevante Änderung | opus | high |

Ein Aufruf an Haiku kategorisiert bis zu 6000 Zeichen der letzten Benutzernachricht (16 Ausgabetokens, Timeout 4000 ms). Eng definierte neutrale Routinefragen werden lokal zugeordnet. Reine Folgeantworten behalten die vorherige Stufe, bei einer schweren Aufgabe läuft die bloße Bestätigung als normal weiter. Nicht eindeutig klassifizierte Aufgaben werden unverändert mit dem ursprünglichen Modell und Effort bearbeitet; Hinweise auf Sicherheits- oder Komplexitätsaufgaben können im Fehlerfall eine höhere Stufe bestimmen. Bau-/Änderungsaufträge sollen nicht als leicht gelten.

Ein Upgrade geschieht ohne Cache-Hürde. Bei einem Kontext von mehr als 90.000 Tokens behält ein Downgrade bis zu zwei aufeinanderfolgende einfache/normale Anfragen das warme Modell und senkt nur den Effort. Ab der dritten solchen Anfrage wird heruntergestuft. Sondervarianten (z. B. [1m]) sowie unbekannte kleine Modellreihen bleiben erhalten; Fable oder eine als stärker erkannte Reihe kann bei schweren/sicheren Aufgaben bleiben. Subagenten werden nicht umgelenkt. Wenn das System eine ältere Modellversion zurückgibt, berücksichtigt die Mod den tatsächlichen Fallback statt wiederholt einen unpassenden Alias zu erzwingen.

Die Konstante NEWEST_OPUS lautet `claude-opus-5-6`. Der reguläre Zielwert ist dennoch `opus`; Claude Code liefert das freigegebene Modell, nicht zwingend 5.6. Laut [offizieller Modellkonfiguration](https://code.claude.com/docs/en/model-config) entsprechen bei der Anthropic API zum Stand dieser Anleitung opus = Opus 5.6, sonnet = Sonnet 5.6, haiku = Haiku 5.5. Bei anderen Providern oder Einschränkungen kann das abweichen. Die UI dient als Kontrolle, nicht als Garantie für verfügbare Modelle. Bei späteren Versionen die Konstante und Tests nach Prüfung anpassen.

## Funktionsprüfung

Im Testprojekt ausschließlich neutrale Beispieltexte verwenden. Die Tabelle zeigt das bei freier Modellwahl und kleinem Kontext erwartete Ziel:

1. „Wie viel Uhr ist es?“ -> Haiku (lokal erkannt).
2. „Erstelle eine README für dieses leere Testprojekt“ -> Sonnet, medium.
3. „Entwirf ein Konzept für die Migration eines Beispielprojekts“ -> Opus, high.
4. „Wie sichere ich eine Testdatei?“ -> keine echte Sicherungsänderung. Bei „Ändere den Backup-Plan des Testprojekts“ -> Opus, high; nicht an realen Daten testen.
5. „Ja“ nach einer schweren Aufgabe -> normal; ein neuer Auftrag soll erneut klassifiziert werden.
6. Auto off -> unveränderte Menüauswahl. Auto on -> Routing wieder aktiv.
7. Testberichte auf Fehlermeldungen prüfen. Wenn eine Variante im Menü nicht verfügbar ist, nicht erzwingen. Mit `/status` und Router-Anzeige die tatsächliche Modellversion vergleichen. Die Unit-Tests bilden das Routing mit synthetischen Modellausgaben nach; sie beweisen keine Live-Verfügbarkeit oder Kosteneinsparung.

### Prüfstand dieser öffentlichen Variante

Die Version 0.5.2 wurde in einem frischen, isolierten Checkout mit Claude Code 2.1.354 geprüft: strikte Plugin-Validierung erfolgreich (optionales Katalog-Icon fehlt), nativer Plugin-Test-Runner erfolgreich, tatsächliches Laden des Moduls und Status-Befehl erfolgreich, Installation und vollständige Deinstallation einschließlich lokalem Marketplace erfolgreich. Zusätzlich: 18 separate simulierte Hook-Szenarien des Ausgangsstands incl. Timeout, Cache, Effort, Alias und Subagenten bestanden. Der Test-Runner nutzt gemockte Modellantworten; echte Modellanfragen wurden bewusst ohne Konto und Kosten nicht ausgeführt. Vor regulärer Nutzung die Live-Verfügbarkeit in der eigenen Sitzung prüfen.

## Datenschutz und Grenzen

Die Haiku-Klassifizierung ist ein zusätzlicher Claude-Modellaufruf und übermittelt einen Ausschnitt der Anfrage an den in der Sitzung konfigurierten Anbieter. Die öffentliche Variante schreibt selbst kein Entscheidungsprotokoll. Claude Code kann eigene Sitzungshistorie führen; vertrauliche Daten sollten nicht in Beispielanfragen stehen. Die Regeln ersetzen weder Freigaben noch technische Zugriffskontrollen. Die KI kann falsch klassifizieren; bei besonders wichtigen Aufgaben bewusst das gewünschte Modell auswählen und Auto-Modell ausschalten. Cache- und Kostenwirkung hängen von Arbeitslast und Konto ab: ohne Messung keine Einspargarantie. 

## Quellen

- Originalidee und Ausgangscode: [danniely/claude-auto-model](https://github.com/danniely/claude-auto-model), MIT; Lizenz vollständig in LICENSE. Öffentliche Änderung: Haiku-Ziel, Sicherheitsstufe, 90k-Cachegrenze, 3er-Schwelle, generische Routineprofile und Anzeige der Rückgabeversion.
- [Claude Code – Mod erstellen](https://code.claude.com/docs/en/plugins/mods/create)
- [Claude Code – Mod-API](https://code.claude.com/docs/en/plugins/mods/reference)
- [Claude Code – Modelle](https://code.claude.com/docs/en/model-config)
- [Claude Code – Plugins installieren](https://code.claude.com/docs/en/plugins/install)

Stand: 23. Dezember 2026.
