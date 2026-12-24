"""Reading Paperless-ngx's own words."""

from custom_components.documents.analysis import excerpt, guess, monetary


def test_amounts() -> None:
    assert monetary("EUR84.20") == {"value": 84.2, "currency": "EUR"}
    assert monetary("84.20", "USD") == {"value": 84.2, "currency": "USD"}
    assert monetary("-5") == {"value": -5.0, "currency": None}
    assert monetary("12 euros") is None
    assert monetary(None) is None


def test_an_excerpt_is_plain_text() -> None:
    """The matches are told apart, and no HTML of a document is left."""
    html = 'a <script>x</script>\n <span class="match term0">bill</span> &lt;b&gt; <img src=x>'
    assert excerpt(html) == [["a x ", False], ["bill", True], [" <b> ", False]]
    assert excerpt(None) == []


def test_the_fields_are_guessed_by_name_and_kind() -> None:
    fields = {
        1: {"name": "Échéance", "type": "date"},
        2: {"name": "Montant", "type": "monetary"},
        3: {"name": "Due note", "type": "string"},
        4: {"name": "Payé", "type": "boolean"},
    }
    assert guess(fields, "due_field", "date") == 1
    assert guess(fields, "amount_field", "monetary") == 2
    assert guess(fields, "paid_field", "boolean") == 4
    # Two that fit: the user chooses.
    assert guess({**fields, 5: {"name": "Due date", "type": "date"}}, "due_field", "date") is None
