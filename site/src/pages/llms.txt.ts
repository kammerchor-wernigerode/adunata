import { guideText, hasStableRelease } from '../guides'

const developmentNotice = 'Adunata ist noch in Entwicklung. Ein stabiles Release-Binary gibt es noch nicht. Bis zum ersten stabilen Release kann sich das Datenbankschema inkompatibel ändern, sodass ein Update vorhandene Daten nicht übernimmt. Das Container-Image `nightly` eignet sich für Testinstanzen, nicht für den Produktivbetrieb.\n\n'

const text = `# Adunata

> Adunata ist eine Webanwendung, mit der ein Chor oder Orchester per Mail zu Proben und Konzerten einlädt und Rückmeldungen zu Tagen, Schlafplätzen und Autos sammelt.

Base URL: https://adunata.kammerchor-wernigerode.de/

Einrichtung, Betrieb und Wartung übernimmt die Gruppe selbst. Die Software ist Open Source unter der AGPL 3.0.

${hasStableRelease ? '' : developmentNotice}## Seiten

- [Probenwochenende planen in Projektchor und Projektorchester](https://adunata.kammerchor-wernigerode.de/): Adunata zeigt, wer wann beim Probenwochenende da ist und wie viele Schlafplätze fehlen. Eingeladene antworten ohne App und ohne Konto.
- [Adunata selbst hosten](https://adunata.kammerchor-wernigerode.de/selbst-betreiben): Adunata selbst betreiben auf einem Linux-Server mit PostgreSQL, Reverse Proxy und Mailserver. Installation als NixOS-Modul, Container-Image oder Binary.

## Dokumentation auf Englisch

- [Installationsanleitung](${guideText('installation')})
- [Alle Einstellungen](${guideText('configuration')})
- [Quelltext und Issues](https://github.com/kammerchor-wernigerode/adunata)
`

export function GET() {
  return new Response(text)
}
