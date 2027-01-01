# Changelog

## 1.2.0 - 2027-01-01

### Features
- **`animations: false`**: stops everything that moves in one card, its animations and its transitions, and keeps its states and its buttons. In YAML and in the visual editor, for the full card and the mini card. Nothing changes without it, and the reduced motion setting of the system still stops them everywhere.

### Performance
- The JavaScript files of the release are minified: they are about a quarter smaller, so dashboards download and read them faster. Nothing else changes.
- The card shows faster the first time after an update, away from home above all: Home Assistant now sends the files of the integration compressed, 30 KB instead of 120 KB

## 1.1.1 - 2026-12-27

### Fixes
- With the classic header (`illustration: false`), a page scrolled to its end no longer moves up when the card is drawn again.

## 1.1.0 - 2026-12-24

### Features

- The header is drawn anew: a study with its binders, the scanner on its desk, a banker's lamp and an open filing cabinet, by day and by night
- The calendar of the header names the month of the next deadline, or today's

### Fixes

- On narrow cards, the calendar is no longer under the search button

## 1.0.0 - 2026-12-24

### Features

- Documents to sort from Paperless-ngx with their first page, filed with one tap, undone for 5 minutes
- Title, correspondent, type, tags, deadline and amount corrected from the dashboard
- Deadlines of the next 60 days from a custom field, with a *Paid* button
- Search in the text of every document, with the passage found and filters by tag
- Shown to the administrators only, or to the users chosen
- `documents-card` and `documents-mini-card`, shipped with the integration, under an illustrated study
- Sensors: documents to sort, documents, next deadline
- 22 languages
