# Documents Integration — Agent Context

## Purpose
The documents of a Paperless-ngx on a dashboard: to sort, with a deadline, and a search in all of them, for the users
allowed. Talks to Paperless-ngx itself, no dependency. Ships its own Lovelace cards, served by the integration.

## Architecture

```
custom_components/documents/
├── __init__.py        # Setup; serves the cards, tells them when an account loads, changes or unloads
├── api.py             # PaperlessApi: the REST client, its errors, bounded answers
├── analysis.py        # Pure functions: names, amounts, search excerpts, a document as the card shows it
├── coordinator.py     # DocumentsCoordinator (entry.runtime_data): reads every 5 minutes, search, sort, paid, edit
├── websocket.py       # documents/subscribe, search, choices, sort, paid, edit; signs the links
├── http.py            # DocumentView: the first page (thumb) and the file (preview) of a document
├── sensor.py          # Documents to sort, documents, next deadline
├── config_flow.py     # Account, custom fields and users; reconfigure, reauthentication, options
├── diagnostics.py     # Counts and what is set up, no name
├── const.py           # Constants, VERSION
└── frontend/documents-card.js   # Assembled from src/documents-card/, not committed
```

## Rules
- These are personal documents: no title, name, address or token in the entities, the log, the errors or the
  diagnostics. Errors of aiohttp hold the address: `api.py` replaces them (`from None`, so that no trace shows it).
- Every command and the file view go through `loaded_entry`: administrators, plus the users of the options. An unknown
  account and a refused one get the same answer.
- Sorting only moves inbox tags; an edit keeps the inbox tags, the tags and the custom fields the card does not know.
- A custom field deleted in Paperless-ngx makes it refuse the whole query: check it is in `names.fields` first.
- Without a paid field, a deadline is dropped once past: nothing else would take it away.
- Search highlights are HTML: only `analysis.excerpt` reads them, into plain text pieces.
- API version 9 (`Accept` header), served by Paperless-ngx 2.16 and later; redirects are never followed (token).

## Release
The version is in `manifest.json`, `const.py` and `DOCUMENTS_CARD_VERSION`; see `CLAUDE.md`.
