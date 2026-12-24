// ---------------------------------------------------------------------------
// The mini card: the next deadline when it is near, else the first document to sort; its detail button unfolds the full
// card
// ---------------------------------------------------------------------------
import { ICONS } from "./core.js";
import { DocumentsCard } from "./full-card.js";
import { esc } from "./helpers.js";

export class DocumentsMiniCard extends DocumentsCard {
  static get mini() {
    return true;
  }

  static getConfigElement() {
    return document.createElement("documents-mini-card-editor");
  }

  _miniLine() {
    const note = this._error ? `<div class="one after">${this._errorNote()}</div>` : "";
    const line = (level, d, sub, right) => `<div class="row one s-${level}"><span class="col"><span class="nm">${esc(this._name(d))}</span><span class="sm">${esc(sub.filter(Boolean).join(" · "))}</span></span>${right}</div>${note}`;
    if (this._soon) {
      const d = this._soon;
      return line(d.days < 0 ? "alert" : "warn", d, [this._money(d.amount) || d.from, this._day(d.due)], `<span class="nm when ctx">${esc(this._when(d.days))}</span>`);
    }
    const d = this._inbox[0];
    if (!d) return note;
    const busy = this._busy === d.id ? " disabled" : "";
    return line("ok", d, [this._money(d.amount) || d.from, this._ago(d.added)], this._button("sort", this._t("file"), { icon: ICONS.check, primary: true, attr: `data-action="sort" data-arg="${d.id}"${busy}` }));
  }
}
