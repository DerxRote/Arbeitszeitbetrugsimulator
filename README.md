# Arbeitszeitbetrugssimulator 3000

Eine alte, abgeranzte Stempeluhr für den Browser: https://azb.pfleger.work

- **Einstempeln / Ausstempeln**: Die Uhr zeigt die echte Uhrzeit, das Zählwerk die echte Zeit seit dem Einstempeln.
- **Biercounter**: „+ Prost“ und „−“.
- **Gölb**: Krankmeldung holen. Auf der Uhr erscheint „KRANK GEMELDET“, Bier zählen geht trotzdem.
- **Stempelkarte**: die letzten Schichten mit Kommen, Gehen, Stunden und Bier.
- Alles bleibt in einem Cookie (`azbs`) im Browser gespeichert, auch wenn der Browser zu ist, bis ausgestempelt wird.
- Solange der Gölb aktiv ist, steht der Arbeitszeit-Zähler still.
- Beim Bier: Krug ploppt auf, goldenes Leuchten, Blasen steigen.
- **Thors heiliges Regio-Bier**: zählt als Bier, Blitz und Donner, dafür gibt's 1 Woche Gölb (läuft danach von selbst ab).
- Alle 25 bis 55 Sekunden fährt ein kleiner Panzer oder ein Öltanker durch, es regnet Schrauben, oder die Drohnenabwehr holt Bierdrohnen vom Himmel, aus denen dann Bier spritzt (zum Ausprobieren in der Konsole: `azbs.happen("tank")`, `"tanker"`, `"screws"`, `"flak"`).
- **Aussehen** oben umschaltbar: Werkhalle, ☘ Irland (Landschaft, Guinness-Knopf, Klabautermann läuft durch, Kleeblatt-Regen) und ⚽ FCA (rot-grün-weiß, Fußballplatz, rollender Ball). Wird im Cookie gemerkt.
- 8 Ostereier (Zähler unten auf der Seite).

Nur Spaß, kein echtes Zeiterfassungssystem. Keine Werbung, kein Tracking, Schriften lokal.

| Pfad | Zweck |
|---|---|
| `public/index.html` | Die Stempeluhr |
| `public/css/style.css` | Aussehen (Rost, Kratzer, Zählwerk, Zettel) |
| `public/js/app.js` | Uhr, Timer, Bier, Gölb, Cookie, Ostereier, Töne |
| `public/impressum.html`, `public/datenschutz.html` | Rechtstexte |
| `wrangler.jsonc` | Cloudflare-Einstellungen, Domain `azb.pfleger.work` |

## Ostereier (Spoiler)

<details>
<summary>Aufklappen</summary>

1. **Chef-Taste**: `Esc` drücken oder das Zifferblatt lange gedrückt halten. Sofort eine langweilige Tabelle.
2. **Elite-Stempler**: um 13:37 Uhr einstempeln.
3. **Generalüberholung**: Konami-Code (↑ ↑ ↓ ↓ ← → ← → B A), am Handy die Pfeile wischen.
4. **Schild ab**: das kleine Herstellerschild 7× antippen.
5. **Klopfen hilft**: 10× schnell aufs Gehäuse hauen.
6. **Hopfen-Held**: 10 Bier. Die Uhr hat dann auch einen sitzen.
7. **Gute Besserung**: Gölb holen und 3 Bier trinken.
8. **Rekord**: nach weniger als einer Minute wieder ausstempeln.

Ohne Zähler: Freitag ab 13 Uhr hängt ein Zettel an der Wand, nach 10 Stunden meldet sich das Arbeitszeitgesetz, Doppelklick aufs Typenschild.
</details>

## Cloudflare einrichten (einmalig)

Workers & Pages → Create application → Import a repository → `Arbeitszeitbetrugsimulator`. Name `arbeitszeitbetrugsimulator`, Build-Befehl leer, Deploy-Befehl `npx wrangler deploy`. Die Domain `azb.pfleger.work` richtet `wrangler.jsonc` beim Deploy selbst ein.

Lokal ansehen: `npm install`, dann `npx wrangler dev`.
