"""Constants for the Documents integration."""

from __future__ import annotations

from datetime import timedelta
from typing import Final

DOMAIN: Final = "documents"
VERSION: Final = "1.0.0"

# The custom fields of Paperless-ngx that hold the deadline (a date), the amount (monetary) and whether it is done
# (a boolean): their id, or None.
CONF_DUE: Final = "due_field"
CONF_AMOUNT: Final = "amount_field"
CONF_PAID: Final = "paid_field"
# The kind of custom field each one takes.
FIELD_TYPES: Final = {CONF_DUE: "date", CONF_AMOUNT: "monetary", CONF_PAID: "boolean"}
# The users who may see and sort the documents, besides the administrators (none given: administrators only).
CONF_USERS: Final = "users"

UPDATE_INTERVAL: Final = timedelta(minutes=5)
# The names (tags, correspondents, types, fields) are read again this often, or as soon as an unknown one shows up.
NAMES_INTERVAL: Final = timedelta(hours=1)
# How many documents to sort, and results of a search, are sent to the card.
INBOX_SIZE: Final = 12
SEARCH_SIZE: Final = 25
# The deadlines followed: past ones not done for a month, and the two months ahead.
DUE_PAST: Final = timedelta(days=30)
DUE_AHEAD: Final = timedelta(days=60)

# The links to the pictures and the files are signed for a day, and sent again every six hours.
LINK_LIFE: Final = timedelta(hours=24)
LINK_RENEW: Final = timedelta(hours=6)

FRONTEND_URL: Final = "/documents_static"
CARD_FILENAME: Final = "documents-card.js"
