# ha-documents

<!-- ha-marketplace:exclude-start -->
[![Marketplace](https://img.shields.io/badge/Marketplace-Custom-41BDF5.svg)](https://www.home-assistant.io/integrations/marketplace/)
[![HACS Validation](https://github.com/juju35/ha-documents/actions/workflows/hacs.yml/badge.svg)](https://github.com/juju35/ha-documents/actions/workflows/hacs.yml)
[![Validate](https://github.com/juju35/ha-documents/actions/workflows/validate.yml/badge.svg)](https://github.com/juju35/ha-documents/actions/workflows/validate.yml)
[![Lint](https://github.com/juju35/ha-documents/actions/workflows/lint.yml/badge.svg)](https://github.com/juju35/ha-documents/actions/workflows/lint.yml)
[![Release](https://img.shields.io/github/v/release/juju35/ha-documents)](https://github.com/juju35/ha-documents/releases/latest)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://github.com/juju35/ha-documents/blob/main/LICENSE)
[![Buy Me a Coffee](https://img.shields.io/badge/Buy%20Me%20a%20Coffee-FFDD00?logo=buymeacoffee&logoColor=black)](https://buymeacoffee.com/julienstep9)
<!-- ha-marketplace:exclude-end -->

<p align="center"><img src="https://raw.githubusercontent.com/juju35/ha-documents/main/custom_components/documents/brand/icon.png" alt="Documents" width="120"></p>

<p align="center">💛 <b>Free and open source.</b> Support my work with a coffee or a <a href="https://github.com/juju35/ha-documents">star on GitHub ⭐</a><br>
<a href="https://buymeacoffee.com/julienstep9"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me a Coffee" height="36"></a></p>

<p align="center">
  <a href="https://docs.paperless-ngx.com"><img src="https://raw.githubusercontent.com/juju35/ha-documents/main/images/paperless-ngx.png" alt="Paperless-ngx" height="48"></a>
</p>

Home Assistant integration that brings the **papers of the house** kept in [Paperless-ngx](https://docs.paperless-ngx.com) to your dashboards, with Lovelace cards included: the documents **to sort** with their first page, the **deadlines** to come, and a **search** in the text of all of them.

[![Open your Home Assistant instance and open a repository inside the Marketplace.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=juju35&repository=ha-documents&category=integration)

| Card | Type | What it shows |
|---|---|---|
| [Documents](#card) | `custom:documents-card` | The document to sort with its first page, amount and tags, the next ones, the deadlines of the next 60 days, and the search |
| [Documents mini](#mini-card) | `custom:documents-mini-card` | The document to sort or the next deadline on one line, with a zoom to the full card |

| To sort | A deadline near |
|---|---|
| <picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/juju35/ha-documents/main/screenshots/card-dark.png"><img src="https://raw.githubusercontent.com/juju35/ha-documents/main/screenshots/card.png" alt="Documents to sort" width="400"></picture> | <picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/juju35/ha-documents/main/screenshots/card-deadline-dark.png"><img src="https://raw.githubusercontent.com/juju35/ha-documents/main/screenshots/card-deadline.png" alt="A deadline near" width="400"></picture> |

## Features

- **To sort**: the documents that still have an inbox tag, with their first page, correspondent, amount, tags and how long ago they came in; **File** takes the inbox tag off, and can be undone for 5 minutes
- **Correct** a document before filing it: title, correspondent, type, tags, deadline and amount, without leaving the dashboard
- **Deadlines**: a line of the next 60 days with a dot per document to pay or to answer; one within a week goes first, with its *Paid* button
- **Search** in the text of every document: the passage found is shown with the words highlighted, and a tap on a tag narrows the results
- **Open** a document in the browser, through Home Assistant: Paperless-ngx itself does not have to be reachable from outside
- **Kept to the users you choose**: the administrators only by default; the others see nothing, neither the documents nor that there are any
- `custom:documents-card` and `custom:documents-mini-card`, **shipped with the integration** and loaded automatically, with a visual editor
- **Sensors** for your automations: documents to sort, documents, next deadline; none holds a title
- **Illustrated header**: a study where the scanner works while there are documents to sort, the next deadline on the calendar, ringed when it is near; night with a dark theme
- **Local**: Home Assistant talks to your own Paperless-ngx, and to nothing else
- English, French, German, Spanish, Serbian (Cyrillic and Latin), Italian, Dutch, Portuguese, Polish, Romanian, Danish, Swedish, Bulgarian, Russian, Ukrainian, Hungarian, Slovak, Czech, Slovenian, Latvian and Greek

## Prerequisites

- Home Assistant 2025.8 or later
- [Paperless-ngx](https://docs.paperless-ngx.com) 2.16 or later, reachable from Home Assistant
- For **to sort**: a tag marked *Inbox tag* in Paperless-ngx, given to the new documents
- For the **deadlines**: a custom field of the *Date* type in Paperless-ngx; optional, a *Monetary* one for the amount and a *Boolean* one for what is paid

Home Assistant's own [Paperless-ngx integration](https://www.home-assistant.io/integrations/paperless_ngx/) counts the documents and is not needed here; both can be installed.

<!-- ha-marketplace:exclude-start -->
## Installation

### Via the Marketplace (recommended)

Click the button below to add the repository directly:

[![Add to the Marketplace](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=juju35&repository=ha-documents&category=integration)

Then click **Install** and restart Home Assistant.

Or manually:

1. Open **Settings → Marketplace → Add from link** (top right; this needs a GitHub account connected)
2. Add `https://github.com/juju35/ha-documents` — Type: **Integration**
3. Open **Documents** and click **Install**
4. Restart Home Assistant

The cards are **part of the integration**: at startup they are added to the dashboard resources (`/documents_static/documents-card.js`, module). After an install or an update, restart Home Assistant and refresh the browser (clear the companion app cache if needed).

If your dashboards are in YAML mode, the cards are loaded on every page without going through the resources.

### Manual

1. Download `documents.zip` from the [latest release](https://github.com/juju35/ha-documents/releases/latest) (the repository alone does not hold the built cards)
2. Unzip it into `/config/custom_components/documents/`
3. Restart Home Assistant
<!-- ha-marketplace:exclude-end -->

## Configuration

### Integration

[![Add integration](https://my.home-assistant.io/badges/config_flow_start.svg)](https://my.home-assistant.io/redirect/config_flow_start/?domain=documents)

1. **Settings → Devices & services → Add integration → Documents**: the address of Paperless-ngx and an API token (in Paperless-ngx, your name at the top right, then *My profile*). The integration sees and changes what the user of this token may see and change.
2. Choose the custom fields and the users. They can be changed later with **Configure**.

| Field | Description |
|---|---|
| Deadline field | A *Date* custom field. Without it, no deadlines |
| Amount field | A *Monetary* custom field, shown with the document |
| Paid field | A *Boolean* custom field, ticked by the *Paid* button; a document with this box ticked leaves the deadlines. With it, a deadline missed stays for 30 days; without it, a deadline goes once its day is past |
| Also show to | The users who see, search and sort the documents in the cards, besides the administrators |

### Card

Add the **Documents** card from the card picker: every option is in the visual editor. In YAML:

```yaml
type: custom:documents-card
```

```yaml
type: custom:documents-mini-card
due_soon: 14
```

Every option, at its default:

```yaml
type: custom:documents-card
title: Documents
due_soon: 7
show_title: true
show_subtitle: true
show_inbox: true
show_deadlines: true
show_search: true
illustration: true
illustration_theme: auto
```

| Option | Type | Default | Description |
|---|---|---|---|
| `account` | string | the first one | Both: the account to show, when several are set up (its name or the entry's id) |
| `due_soon` | number | `7` | Both: from how many days a deadline goes before the documents to sort |
| `title` | string | Documents (translated) | Both: title of the card |
| `show_title` | boolean | `true` | Both: show the title |
| `show_subtitle` | boolean | `true` | Both: the line under the title |
| `show_inbox` | boolean | `true` | Both: the documents to sort |
| `show_deadlines` | boolean | `true` | Both: the deadlines |
| `show_search` | boolean | `true` | Both: the search button |
| `illustration` | boolean | `true` | Both: the illustrated header |
| `animations` | boolean | `true` | Both: the animations and the transitions: `false` stops everything that moves in this card, as the reduced motion setting of the system does for all of them |
| `illustration_theme` | string | `auto` | Both: `auto` (Home Assistant's theme), `day` or `night` |
| `zoom` | boolean | `true` | Mini card: the detail button |
| `language` | string | Home Assistant's | Both: force a language of the card |

### Entities

The names below are for an account called *Alex*, in English; the ids follow the language of Home Assistant.

| Entity | What it gives |
|---|---|
| `sensor.alex_documents_to_sort` | Documents with an inbox tag |
| `sensor.alex_documents` | Every document |
| `sensor.alex_next_deadline` | The day of the next deadline, or of the oldest one missed; only with a deadline field |

```yaml
automation:
  - alias: Papers to sort on Sunday
    triggers:
      - trigger: time
        at: "18:00:00"
    conditions:
      - condition: time
        weekday: [sun]
      - condition: numeric_state
        entity_id: sensor.alex_documents_to_sort
        above: 0
    actions:
      - action: notify.mobile_app_phone
        data:
          message: "{{ states('sensor.alex_documents_to_sort') }} documents to sort"
```

### Diagnostics

**Settings → Devices & services → Documents → ⋮ → Download diagnostics** gives counts and what is set up. The address, the token, the titles and the names are left out: the file can be attached to an issue.

## Screenshots

To sort:

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-documents/main/screenshots/card.png" alt="documents to sort" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-documents/main/screenshots/card-dark.png" alt="documents to sort, dark theme" width="400"> |

A deadline within the week:

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-documents/main/screenshots/card-deadline.png" alt="a deadline near" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-documents/main/screenshots/card-deadline-dark.png" alt="a deadline near, dark theme" width="400"> |

The search:

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-documents/main/screenshots/card-search.png" alt="search" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-documents/main/screenshots/card-search-dark.png" alt="search, dark theme" width="400"> |

Correcting a document:

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-documents/main/screenshots/card-correct.png" alt="correcting a document" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-documents/main/screenshots/card-correct-dark.png" alt="correcting a document, dark theme" width="400"> |

Classic header (`illustration: false`):

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-documents/main/screenshots/card-classic.png" alt="classic header" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-documents/main/screenshots/card-classic-dark.png" alt="classic header, dark theme" width="400"> |

### Mini card

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-documents/main/screenshots/mini-card.png" alt="mini card, a document to sort" width="380"> | <img src="https://raw.githubusercontent.com/juju35/ha-documents/main/screenshots/mini-card-dark.png" alt="mini card, a document to sort, dark theme" width="380"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-documents/main/screenshots/mini-card-deadline.png" alt="mini card, a deadline" width="380"> | <img src="https://raw.githubusercontent.com/juju35/ha-documents/main/screenshots/mini-card-deadline-dark.png" alt="mini card, a deadline, dark theme" width="380"> |

Unfolded with its detail button:

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-documents/main/screenshots/mini-card-zoom.png" alt="mini card unfolded" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-documents/main/screenshots/mini-card-zoom-dark.png" alt="mini card unfolded, dark theme" width="400"> |

### Animations

A 6-second loop. When the system asks for reduced motion, everything stays still.

Documents to sort:

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-documents/main/screenshots/banner.gif" alt="header animation, documents to sort" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-documents/main/screenshots/banner-dark.gif" alt="header animation, documents to sort, dark theme" width="400"> |

A deadline near:

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-documents/main/screenshots/banner-deadline.gif" alt="header animation, a deadline near" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-documents/main/screenshots/banner-deadline-dark.gif" alt="header animation, a deadline near, dark theme" width="400"> |

## How it works

- **Updates**: Paperless-ngx is asked every 5 minutes, and right after a change made from a card
- **What is read**: the latest documents to sort and the deadlines of the next 60 days, with those missed; the text of the documents is only searched by Paperless-ngx, never copied
- **How many**: the 12 latest documents to sort are in the card, the next ones come as you file; a search gives the first 25 results, then a link to Paperless-ngx
- **What is written**: only what you tap. *File* takes the inbox tags off, *Paid* ticks the paid field, *Correct* sends the fields you changed and leaves the others as they are
- **Who sees it**: Home Assistant checks the user at each request, for the documents, the search and the files. The links to the pages and the files are signed and expire within a day; whoever is given one can open that document until then
- **The sensors** are visible to every user of Home Assistant, like any entity: they hold counts and a date, no title
- **Paperless-ngx down**: the cards keep the last documents and say that they may be out of date

Paperless-ngx is a project of its own; this one is not affiliated with it. The documents of the screenshots are invented.

To change the address or the token: **⋮ → Reconfigure**. When Paperless-ngx refuses the token, Home Assistant asks for another one by itself.

To remove it, delete the entry in **Settings → Devices & services → Documents**: nothing is changed in Paperless-ngx.

To debug:

```yaml
logger:
  logs:
    custom_components.documents: debug
```

## Development

The cards' source is split into ES modules under `src/documents-card/` (entry `src/documents-card/index.js`). `npm run build` assembles them into `custom_components/documents/frontend/documents-card.js`, which is not committed: build it before the tests, the screenshots and the release (modules share one scope once assembled, so top-level names stay unique; a new module must be listed in `index.js`).

```bash
npm ci && npm run build
pip install -r requirements_test.txt && pytest
node --test test/*.test.mjs
npm run screenshots   # the stills and the GIFs, light and dark (needs ffmpeg), into screenshots/
```

Python tests live in `tests/` (pytest); the cards' JavaScript tests live in `test/`. The screenshots are rendered by the **Screenshots** workflow on each pull request and committed to its branch by the screenshots bot.

### Releasing

1. Bump the version in `custom_components/documents/manifest.json`, `VERSION` in `custom_components/documents/const.py` and `DOCUMENTS_CARD_VERSION` in `src/documents-card/core.js`
2. Add a `## <version> - <date>` section at the top of [CHANGELOG.md](https://github.com/juju35/ha-documents/blob/main/CHANGELOG.md)
3. Merge to `main`, then run the **Release** workflow by hand (`gh workflow run release.yml`): it creates the tag and the GitHub release with the changelog sections as notes

## Translations

The integration and the cards follow the language of Home Assistant (the cards' `language` option can force another one). Currently supported:

| Language | Code |
|---|---|
| English | `en` |
| Français | `fr` |
| Deutsch | `de` |
| Español | `es` |
| Српски | `sr` |
| Srpski (latinica) | `sr-Latn` |
| Italiano | `it` |
| Nederlands | `nl` |
| Português (Portugal) | `pt` |
| Polski | `pl` |
| Română | `ro` |
| Dansk | `da` |
| Svenska | `sv` |
| Български | `bg` |
| Русский | `ru` |
| Українська | `uk` |
| Magyar | `hu` |
| Slovenčina | `sk` |
| Čeština | `cs` |
| Slovenščina | `sl` |
| Latviešu | `lv` |
| Ελληνικά | `el` |

Brazilian Portuguese (`pt-BR`): the integration has its own texts; the cards use the European Portuguese ones.

Contributions for additional languages are welcome!

## License

[MIT](https://github.com/juju35/ha-documents/blob/main/LICENSE)

## Support

If you find this project useful, you can support its development:

<a href="https://buymeacoffee.com/julienstep9"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me a Coffee" height="50"></a>
