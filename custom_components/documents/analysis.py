"""What the card needs of a document, out of Paperless-ngx's own words. Pure functions."""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from html import unescape
from typing import Any

# « EUR84.20 », « 84.20 »: the currency comes first when there is one.
MONETARY = re.compile(r"^([A-Z]{3})?(-?\d+(?:\.\d{1,2})?)$")
MATCH = re.compile(r"<span class=\"match[^\"]*\">(.*?)</span>", re.DOTALL)
TAG = re.compile(r"<[^>]*>")
# The names people give to the fields the integration looks for, in the languages of the card.
GUESSES = {
    "due_field": (
        r"due|deadline|échéance|echeance|payer avant|fällig|vencim|scaden|verval|termin|forfald|förfall|срок"
        r"|lejár|splat|határid|λήξη"
    ),
    "amount_field": (
        r"amount|total|montant|betrag|summe|importe|importo|bedrag|valor|kwota|beløb|belopp|сумм|összeg|suma|ποσό"
    ),
    "paid_field": (
        r"paid|done|pay[ée]|réglé|bezahlt|pagad|pagat|betaald|pago|zapłac|betalt|betald|оплач|fizet|zaplac|πληρ"
    ),
}


@dataclass
class Names:
    """The tags, correspondents, document types and custom fields, by id."""

    tags: dict[int, dict[str, Any]] = field(default_factory=dict)
    correspondents: dict[int, str] = field(default_factory=dict)
    types: dict[int, str] = field(default_factory=dict)
    fields: dict[int, dict[str, Any]] = field(default_factory=dict)

    @property
    def inbox(self) -> set[int]:
        """The tags that make a document « to sort »."""
        return {tag_id for tag_id, tag in self.tags.items() if tag["inbox"]}

    def unknown(self, raw: dict[str, Any]) -> set[tuple[str, int]]:
        """The names of a document that are not known: created since, or hidden from the token's user."""
        used = {
            *(("tag", i) for i in raw.get("tags") or () if i not in self.tags),
            *(("correspondent", i) for i in (raw.get("correspondent"),) if i not in self.correspondents),
            *(("type", i) for i in (raw.get("document_type"),) if i not in self.types),
        }
        return {(kind, i) for kind, i in used if i is not None}


def names_of(tags: list[dict], correspondents: list[dict], types: list[dict], fields: list[dict]) -> Names:
    """Index the lists by id."""
    return Names(
        tags={
            t["id"]: {
                "name": str(t.get("name", "")),
                "color": _color(t.get("color")),
                "inbox": bool(t.get("is_inbox_tag")),
            }
            for t in tags
        },
        correspondents={c["id"]: str(c.get("name", "")) for c in correspondents},
        types={t["id"]: str(t.get("name", "")) for t in types},
        fields={
            f["id"]: {
                "name": str(f.get("name", "")),
                "type": f.get("data_type"),
                "currency": (f.get("extra_data") or {}).get("default_currency") or None,
            }
            for f in fields
        },
    )


def _color(value: Any) -> str | None:
    """A colour that can go in a style, or nothing."""
    return value if isinstance(value, str) and re.fullmatch(r"#[0-9a-fA-F]{6}", value) else None


def guess(fields: dict[int, dict[str, Any]], key: str, data_type: str) -> int | None:
    """The custom field that looks like the one wanted: the only one with a fitting name."""
    found = [
        i for i, f in fields.items() if f["type"] == data_type and re.search(GUESSES[key], f["name"], re.IGNORECASE)
    ]
    return found[0] if len(found) == 1 else None


def monetary(value: Any, currency: str | None = None) -> dict[str, Any] | None:
    """An amount and its currency."""
    if (match := MONETARY.match(str(value or "").strip())) is None:
        return None
    return {"value": float(match[2]), "currency": match[1] or currency}


def excerpt(html: Any) -> list[list[Any]]:
    """The excerpt of a search as pieces of plain text, each one with whether it matched: no HTML reaches the card."""
    text = str(html or "")
    pieces: list[list[Any]] = []
    end = 0
    for match in MATCH.finditer(text):
        pieces += [[text[end : match.start()], False], [match[1], True]]
        end = match.end()
    pieces.append([text[end:], False])
    clean = [[re.sub(r"\s+", " ", unescape(TAG.sub("", piece))), hit] for piece, hit in pieces]
    return [piece for piece in clean if piece[0]]


def document(raw: dict[str, Any], names: Names, settings: dict[str, Any]) -> dict[str, Any]:
    """A document as the card shows it."""
    values = {f.get("field"): f.get("value") for f in raw.get("custom_fields") or ()}
    amount_field = settings.get("amount_field")
    currency = (names.fields.get(amount_field) or {}).get("currency")
    tags = [
        {"id": tag_id, "name": tag["name"], "color": tag["color"]}
        for tag_id in raw.get("tags") or ()
        if (tag := names.tags.get(tag_id)) and not tag["inbox"]
    ]
    due = values.get(settings.get("due_field"))
    result = {
        "id": raw["id"],
        "title": str(raw.get("title") or ""),
        "correspondent": raw.get("correspondent"),
        "from": names.correspondents.get(raw.get("correspondent")),
        "type": raw.get("document_type"),
        "kind": names.types.get(raw.get("document_type")),
        "tags": tags,
        "inbox": bool(names.inbox & set(raw.get("tags") or ())),
        "created": str(raw.get("created") or "")[:10] or None,
        "added": raw.get("added"),
        "pages": raw.get("page_count"),
        "due": due if isinstance(due, str) else None,
        "amount": monetary(values.get(amount_field), currency),
        "paid": bool(values.get(settings.get("paid_field"))),
    }
    if hit := raw.get("__search_hit__"):
        result["excerpt"] = excerpt(hit.get("highlights"))
    return result
