// ---------------------------------------------------------------------------
// The full card
// ---------------------------------------------------------------------------
import { ICONS } from "./core.js";
import { IllustratedCard } from "./base-card.js";
import { esc, num, svgIcon } from "./helpers.js";
import { ensureSubscription, releaseSubscription, store } from "./store.js";

const DAY = 86400000;
// The timeline's length, that of the deadlines the integration follows.
export const HORIZON = 60;
// Thumbnails beside the first document, deadlines and results shown before the others.
export const NEXT = 4;
export const DEADLINES = 2;
export const RESULTS = 4;
export const UNDO_MS = 5 * 60000;
const SEARCH_DELAY = 350;

export class DocumentsCard extends IllustratedCard {
  constructor() {
    super();
    // The document to sort shown first, when another one was picked; what the card did last, to undo it.
    this._current = null;
    this._done = null;
    this._busy = null;
    // The search ({ text, count, documents, tag, all, state }) and the form ({ id, choices, … }), or null.
    this._search = null;
    this._form = null;
    // A picture that does not come leaves the drawn page behind it, at the next renders too.
    this._broken = new Set();
    this.shadowRoot.addEventListener("error", (ev) => this._pictureFailed(ev.target), true);
    this.shadowRoot.addEventListener("change", (ev) => this._input(ev));
  }

  static getConfigElement() {
    return document.createElement("documents-card-editor");
  }

  getCardSize() {
    return this._isFolded() ? 3 : 10;
  }

  _title() {
    return this._t("documents");
  }

  // What the render depends on: language, theme, the accounts, the minute.
  _signature() {
    const h = this._hass;
    return [h.language, h.locale, h.themes?.darkMode, store.rev, Math.floor(this._now() / 60000)];
  }

  _loadData() {
    ensureSubscription(this._hass);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._form = null;
    this._search = null;
    // Moved in the page, a card leaves and comes back at once: the subscription is dropped only if it stays away.
    setTimeout(releaseSubscription, 5000);
  }

  _collect() {
    const wanted = String(this._config.account ?? "").toLowerCase();
    const all = store.accounts || [];
    this._account = (wanted ? all.find((a) => a.id.toLowerCase() === wanted || a.title.toLowerCase() === wanted) : all[0]) || null;
    const a = this._account;
    const deadlines = (this._config.show_deadlines === false ? null : a?.deadlines) || [];
    this._deadlines = deadlines.map((d) => ({ ...d, days: this._daysTo(d.due) }));
    this._inbox = (this._config.show_inbox === false ? null : a?.inbox) || [];
    const soon = num(this._config.due_soon) ?? 7;
    this._soon = this._deadlines[0]?.days <= soon ? this._deadlines[0] : null;
    if (this._current && !this._inbox.some((d) => d.id === this._current)) this._current = null;
    if (this._done && this._now() - this._done.at >= UNDO_MS) this._done = null;
  }

  _emptyText() {
    if (store.accounts === null) return this._t("loading");
    return this._account ? null : this._t("no_account");
  }

  // ── Words ──

  // The days from today to a date, both in Home Assistant's time zone.
  _daysTo(date) {
    const p = {};
    const tz = this._hass.config?.time_zone;
    const f = new Intl.DateTimeFormat("en-US", { year: "numeric", month: "numeric", day: "numeric", ...(tz ? { timeZone: tz } : {}) });
    for (const { type, value } of f.formatToParts(new Date(this._now()))) p[type] = Number(value);
    return Math.round((Date.parse(`${date}T00:00:00Z`) - Date.UTC(p.year, p.month - 1, p.day)) / DAY);
  }

  // "in 4 days", "tomorrow", "3 days ago".
  _when(days) {
    return this._relative(days, "day");
  }

  _relative(n, unit) {
    try {
      return new Intl.RelativeTimeFormat(this._loc(), { numeric: "auto" }).format(n, unit);
    } catch (_e) {
      return String(n);
    }
  }

  // "18 minutes ago", "yesterday", then the date.
  _ago(iso) {
    const ms = Date.parse(iso);
    if (!Number.isFinite(ms)) return "";
    const minutes = Math.round((ms - this._now()) / 60000);
    if (minutes > -60) return this._relative(Math.min(0, minutes), "minute");
    if (minutes > -720) return this._relative(Math.round(minutes / 60), "hour");
    const days = Math.round((ms - this._now()) / DAY);
    return days > -7 ? this._relative(Math.min(-1, days), "day") : this._day(iso.slice(0, 10));
  }

  // A date without a time: the same day in every time zone.
  _day(date, options = { day: "numeric", month: "long" }) {
    try {
      const year = date.slice(0, 4) !== new Date(this._now()).toISOString().slice(0, 4);
      return new Intl.DateTimeFormat(this._loc(), { ...options, ...(year ? { year: "numeric" } : {}), timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));
    } catch (_e) {
      return date;
    }
  }

  _money(a) {
    if (!a) return "";
    return a.currency ? this._num(a.value, { style: "currency", currency: a.currency, currencyDisplay: "narrowSymbol" }) : this._num(a.value, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  _name(d) {
    return d.title || this._t("untitled");
  }

  _level() {
    if (this._soon) return this._soon.days < 0 ? "alert" : "warn";
    return this._account.to_sort ? "info" : "ok";
  }

  _pillText() {
    if (this._soon) return this._soon.days < 0 ? this._t("missed") : this._t("deadline_when", { when: this._when(this._soon.days) });
    return this._account.to_sort ? this._p("to_sort", this._account.to_sort) : this._t("all_sorted");
  }

  _statsText() {
    const a = this._account;
    const total = this._p("docs", a.total);
    if (this._soon && a.to_sort) return [this._p("to_sort", a.to_sort), total];
    return [total, a.last_added ? this._t("last_scan", { when: this._ago(a.last_added) }) : ""].filter(Boolean);
  }

  _scene() {
    return this._soon ? "due" : this._account.to_sort ? "sort" : "ok";
  }

  // The calendar shows the next deadline, or today.
  _sceneInfo() {
    const next = this._deadlines[0];
    const at = next ? Date.parse(`${next.due.slice(0, 10)}T12:00:00Z`) : this._now();
    const part = (options) => this._date(at, options);
    return {
      month: part({ month: "short" }).replace(/\./g, "").toLocaleUpperCase(this._loc()),
      day: next ? this._num(Number(next.due.slice(8, 10))) : part({ day: "numeric" }).replace(/[^\p{Nd}]/gu, ""),
      year: new Date(this._now()).getFullYear(),
    };
  }

  _headButtons() {
    if (this._config.show_search === false || this._isFolded()) return "";
    return this._tool("search", this._search ? ICONS.close : ICONS.search, this._t(this._search ? "close" : "search"), ` aria-expanded="${!!this._search}"`);
  }

  // ── Pieces ──

  _pictureFailed(img) {
    if (img.localName !== "img") return;
    this._broken.add(img.getAttribute("src"));
    img.setAttribute("hidden", "");
  }

  // The first page of a document, over a drawn one that shows until it comes, or if it never does.
  _page(d, cls = "") {
    return `<span class="pg ${cls}"><svg viewBox="0 0 80 106" preserveAspectRatio="xMidYMin slice" aria-hidden="true"><path d="M10 14h30M10 22h20M10 44h60M10 51h60M10 58h52M10 65h60M10 72h40" stroke="#b9c0c5" stroke-width="2.5"/></svg><img src="${esc(d.thumb)}" alt="" loading="lazy" draggable="false"${this._broken.has(d.thumb) ? " hidden" : ""}></span>`;
  }

  _chips(d, max = 4) {
    const chip = (text, color) => `<span class="chip"${/^#[0-9a-f]{6}$/i.test(color || "") ? ` style="--c:${color}"` : ""}>${esc(text)}</span>`;
    return [d.kind ? chip(d.kind) : "", ...d.tags.slice(0, max).map((x) => chip(x.name, x.color))].join("");
  }

  _fact(label, value, cls = "") {
    return value ? `<span class="fact"><span class="sm">${esc(label)}</span><span class="nm ${cls}">${esc(value)}</span></span>` : "";
  }

  // The file opens in the browser, through Home Assistant: a link, that the companion apps open too.
  _openLink(d) {
    return `<a class="btn" href="${esc(d.file)}" target="_blank" rel="noopener noreferrer">${svgIcon(ICONS.open)}<span>${esc(this._t("open"))}</span></a>`;
  }

  // The document to sort: its first page on the pile, what is known of it, and what to do with it.
  _sortTile() {
    const list = this._inbox;
    if (!list.length) return "";
    const i = Math.max(0, list.findIndex((d) => d.id === this._current));
    const d = list[i];
    const sub = [d.from, this._ago(d.added), d.pages ? this._p("pages", d.pages) : ""].filter(Boolean).join(" · ");
    const facts = this._fact(this._t("amount"), this._money(d.amount)) + this._fact(this._t("due_by"), d.due && this._day(d.due));
    const busy = this._busy === d.id ? " disabled" : "";
    return `<div class="tile hot hero s-info" data-key="sort"><div class="top"><a class="pile${this._account.to_sort > 1 ? " more" : ""}" href="${esc(d.file)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(`${this._t("open")}: ${this._name(d)}`)}">${this._page(d)}</a>
        <div class="col"><span class="nm">${esc(this._name(d))}</span><span class="sm">${esc(sub)}</span>${facts ? `<div class="facts2">${facts}</div>` : ""}<div class="chips">${this._chips(d)}</div></div></div>
      <div class="acts"><span class="s-ok">${this._button("sort", this._t("file"), { icon: ICONS.check, primary: true, attr: `data-action="sort" data-arg="${d.id}"${busy}` })}</span>${this._button("edit", this._t("correct"), { icon: ICONS.edit, attr: `data-action="edit" data-arg="${d.id}"` })}${this._openLink(d)}
        <span class="sm count">${esc(this._t("n_of", { n: this._num(i + 1), total: this._num(this._account.to_sort) }))}</span></div></div>`;
  }

  // The next documents to sort: a tap brings one to the front.
  _others(all) {
    const shown = all ? null : (this._current ?? this._inbox[0]?.id);
    const list = this._inbox.filter((d) => d.id !== shown).slice(0, NEXT);
    if (!list.length) return "";
    return `<div class="g4">${list
      .map(
        (d) => `<button class="mini" data-key="n-${d.id}" data-action="pick" data-arg="${d.id}"><span class="tile shot">${this._page(d)}<span class="chips">${this._chips({ kind: "", tags: d.tags }, 1)}</span></span>
        <span class="nm" title="${esc(this._name(d))}">${esc(this._name(d))}</span><span class="sm">${esc(this._ago(d.added))}</span></button>`,
      )
      .join("")}</div>`;
  }

  _dueTile() {
    const d = this._soon;
    const paid = this._account.has.paid_field;
    const busy = this._busy === d.id ? " disabled" : "";
    return `<div class="tile hot hero s-${d.days < 0 ? "alert" : "warn"}" data-key="due"><div class="top"><a class="pile" href="${esc(d.file)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(`${this._t("open")}: ${this._name(d)}`)}">${this._page(d)}</a>
      <div class="col"><span class="nm">${esc(this._name(d))}</span><span class="sm">${esc([d.from, this._day(d.due)].filter(Boolean).join(" · "))}</span>
        <div class="facts2">${this._fact(this._t("amount"), this._money(d.amount))}${this._fact(this._t("deadline"), this._when(d.days), "ctx")}</div>
        <div class="acts">${paid ? `<span class="s-ok">${this._button("paid", this._t("paid_it"), { icon: ICONS.check, primary: true, attr: `data-action="paid" data-arg="${d.id}"${busy}` })}</span>` : ""}${this._openLink(d)}</div></div></div></div>`;
  }

  // The next 60 days as a line, a dot per deadline.
  _timeline() {
    const ahead = this._deadlines.filter((d) => d.days >= 0);
    if (!ahead.length) return "";
    const x = (days) => 2 + (96 * days) / HORIZON;
    const level = (d) => (d === this._soon ? "warn" : d.days <= 30 ? "info" : "na");
    // A label only where there is room for it.
    let last = 0;
    const labels = ahead.map((d) => {
      const at = Math.min(93, x(d.days));
      if (at - last < 16) return "";
      last = at;
      return `<span class="at" style="left:${at.toFixed(1)}%">${esc(this._day(d.due, { day: "numeric", month: "short" }))}</span>`;
    });
    return `<div class="tl" aria-hidden="true"><i class="rail"></i><i class="today"></i>${ahead.map((d) => `<i class="dot s-${level(d)}" style="left:${x(d.days).toFixed(1)}%"></i>`).join("")}</div>
      <div class="axis"><span>${esc(this._t("today"))}</span>${labels.join("")}</div>`;
  }

  _deadlineRow(d) {
    const level = d.days < 0 ? "alert" : d.days <= 7 ? "warn" : "info";
    return `<a class="line s-${level}" data-key="d-${d.id}" href="${esc(d.file)}" target="_blank" rel="noopener noreferrer"><span class="ci">${svgIcon(ICONS.calendar)}</span>
      <span class="col"><span class="nm">${esc(this._name(d))}</span><span class="sm">${esc([this._money(d.amount) || d.from, this._day(d.due)].filter(Boolean).join(" · "))}</span></span><span class="nm when ctx">${esc(this._when(d.days))}</span></a>`;
  }

  _deadlineList() {
    const list = this._deadlines.filter((d) => d !== this._soon);
    if (!this._deadlines.length) return "";
    const more = list.slice(DEADLINES);
    return `<div class="dues" data-key="dues">${this._soon ? "" : `<span class="sec">${esc(this._t("deadlines_60"))}</span>`}${this._timeline()}<div>${list.slice(0, DEADLINES).map((d) => this._deadlineRow(d)).join("")}</div>${
      more.length ? this._fold("dues", this._p("more_deadlines", more.length), "", more.map((d) => this._deadlineRow(d)).join("")) : ""
    }</div>`;
  }

  // ── Search ──

  _searchTile() {
    const s = this._search;
    const found = s.documents || [];
    const tags = new Map();
    for (const d of found) for (const x of d.tags) tags.set(x.id, { ...x, n: (tags.get(x.id)?.n || 0) + 1 });
    const filters = [...tags.values()].sort((a, b) => b.n - a.n).slice(0, 5);
    const list = s.tag ? found.filter((d) => d.tags.some((x) => x.id === s.tag)) : found;
    const shown = s.all ? list : list.slice(0, RESULTS);
    const color = (c) => (/^#[0-9a-f]{6}$/i.test(c || "") ? ` style="--c:${c}"` : "");
    const rows = shown
      .map(
        (d) => `<a class="line hit" data-key="h-${d.id}" href="${esc(d.file)}" target="_blank" rel="noopener noreferrer">${this._page(d, "small")}<span class="col"><span class="nm">${esc(this._name(d))}</span>${
          d.excerpt?.length ? `<span class="ex">${d.excerpt.map(([text, hit]) => (hit ? `<mark>${esc(text)}</mark>` : esc(text))).join("")}</span>` : ""
        }<span class="sm">${esc([d.from, d.created && this._day(d.created)].filter(Boolean).join(" · "))}</span></span><span class="chips">${this._chips({ kind: "", tags: d.tags }, 1)}</span></a>`,
      )
      .join("");
    const state = s.state === "error" ? this._t("offline") : s.state === "done" && !found.length ? this._t("no_result") : "";
    return `<label class="field s-info">${svgIcon(ICONS.search)}<input type="search" data-field="search" value="${esc(s.text)}" placeholder="${esc(this._t("search_all"))}" aria-label="${esc(this._t("search_all"))}" enterkeyhint="search" autocomplete="off"><span class="sm" role="status">${esc(
      s.state === "asking" ? "…" : s.state === "done" ? this._p("results", s.count) : "",
    )}</span></label>
      ${filters.length > 1 ? `<div class="chips filters"><button class="chip${s.tag ? "" : " on"}" data-action="tag" data-arg="0" aria-pressed="${!s.tag}">${esc(this._t("all"))}</button>${filters.map((x) => `<button class="chip${s.tag === x.id ? " on" : ""}" data-action="tag" data-arg="${x.id}" aria-pressed="${s.tag === x.id}"${color(x.color)}>${esc(x.name)} ${x.n}</button>`).join("")}</div>` : ""}
      ${state ? `<span class="sm">${esc(state)}</span>` : ""}<div>${rows}</div>
      ${list.length > shown.length ? `<div>${this._button("all", this._p("more_results", list.length - shown.length))}</div>` : s.count > found.length && !s.tag ? `<div><a class="btn" href="${esc(`${this._account.url}/documents?query=${encodeURIComponent(s.text)}`)}" target="_blank" rel="noopener noreferrer">${svgIcon(ICONS.open)}<span>${esc(this._t("in_paperless"))}</span></a></div>` : ""}`;
  }

  // Asked once the typing pauses; an answer to an older text is dropped.
  _find(text) {
    const s = this._search;
    s.text = text;
    clearTimeout(this._typing);
    if (!text.trim()) {
      Object.assign(s, { documents: null, state: null, tag: null, all: false });
      this._redraw();
      return;
    }
    this._typing = setTimeout(() => this._ask(text), SEARCH_DELAY);
  }

  async _ask(text) {
    const s = this._search;
    if (!s || s.text !== text) return;
    s.state = "asking";
    this._redraw();
    let answer = null;
    try {
      answer = await this._send("search", { query: text });
    } catch (_e) {
      // Told in place of the results.
    }
    if (this._search !== s || s.text !== text) return;
    Object.assign(s, answer ? { ...answer, state: "done" } : { documents: [], count: 0, state: "error" }, { tag: null, all: false });
    this._redraw();
  }

  // ── Correcting a document ──

  _formTile() {
    const f = this._form;
    const c = f.choices;
    const select = (field, items, value) =>
      `<select data-field="${field}"><option value="">${esc(this._t("none"))}</option>${items.map((x) => `<option value="${x.id}"${x.id === value ? " selected" : ""}>${esc(x.name)}</option>`).join("")}</select>`;
    const row = (label, control) => `<label class="fr"><span class="sm">${esc(label)}</span>${control}</label>`;
    const { has } = this._account;
    // The document's own tags first, then the others: a long list does not hide them.
    const tags = c ? [...c.tags].sort((a, b) => f.first.includes(b.id) - f.first.includes(a.id)) : [];
    return `<div class="tile hot form s-info" data-key="form"><div class="row"><span class="ci">${svgIcon(ICONS.edit)}</span><span class="col"><span class="nm">${esc(this._t("correct_title"))}</span></span>
        <button class="close" data-action="cancel" title="${esc(this._t("cancel"))}" aria-label="${esc(this._t("cancel"))}">${svgIcon(ICONS.close)}</button></div>
      ${row(this._t("f_title"), `<input type="text" data-field="title" maxlength="128" value="${esc(f.title)}">`)}
      ${
        c
          ? `<div class="two">${row(this._t("f_from"), select("correspondent", c.correspondents, f.correspondent))}${row(this._t("f_type"), select("document_type", c.types, f.document_type))}</div>
      ${has.due_field || has.amount_field ? `<div class="two">${has.due_field ? row(this._t("due_by"), `<input type="date" data-field="due" value="${esc(f.due ?? "")}">`) : ""}${has.amount_field ? row(this._t("amount"), `<input type="number" inputmode="decimal" step="0.01" data-field="amount" value="${esc(f.amount ?? "")}">`) : ""}</div>` : ""}
      ${tags.length ? `<div class="fr"><span class="sm">${esc(this._t("f_tags"))}</span><div class="chips pickable">${tags.map((x) => `<button class="chip${f.tags.includes(x.id) ? " on" : ""}" data-action="toggle" data-arg="${x.id}" aria-pressed="${f.tags.includes(x.id)}"${/^#[0-9a-f]{6}$/i.test(x.color || "") ? ` style="--c:${x.color}"` : ""}>${esc(x.name)}</button>`).join("")}</div></div>` : ""}`
          : `<span class="sm">${esc(this._t("loading"))}</span>`
      }
      <div class="acts"><span class="s-ok">${this._button("save", this._t("save"), { icon: ICONS.check, primary: true, attr: `data-action="save"${c && f.title.trim() ? "" : " disabled"}` })}</span></div></div>`;
  }

  async _edit(id) {
    const d = this._inbox.find((x) => x.id === id);
    if (!d) return;
    const tags = d.tags.map((x) => x.id);
    const f = { id, title: d.title, correspondent: d.correspondent, document_type: d.type, due: d.due, amount: d.amount?.value ?? null, tags, first: tags, choices: null };
    f.before = { ...f };
    this._form = f;
    this._redraw();
    try {
      f.choices = await this._send("choices");
    } catch (err) {
      if (this._form === f) this._form = null;
      this._refused(err);
    }
    this._redraw();
  }

  // Only what was changed is sent: someone else may be editing the rest in Paperless-ngx.
  async _save() {
    const f = this._form;
    if (this._busy) return;
    const changes = {};
    for (const key of ["title", "correspondent", "document_type", "due", "amount"]) if (f[key] !== f.before[key]) changes[key] = f[key];
    if (f.tags.join() !== f.before.tags.join()) changes.tags = f.tags;
    this._form = null;
    // Refused: the form comes back with what was typed.
    if (Object.keys(changes).length && !(await this._do(f.id, "edit", changes)) && !this._form) {
      this._form = f;
      this._redraw();
    }
  }

  _input(ev) {
    const { field } = ev.target.dataset || {};
    const { value } = ev.target;
    if (field === "search" && this._search && ev.type === "input") this._find(value);
    const f = this._form;
    if (!f || !field || field === "search") return;
    if (field === "title") {
      const could = !!f.title.trim();
      f.title = value;
      // Drawn again only when the button changes: the text being typed stays as it is.
      if (could !== !!value.trim()) this._redraw();
    } else if (field === "due") f.due = value || null;
    else f[field] = value === "" ? null : Number(value);
  }

  // ── Actions ──

  _send(command, data = {}) {
    return this._hass.callWS({ type: `documents/${command}`, account: this._account.id, ...data });
  }

  _refused(err) {
    this._error = this._t("failed", { msg: err?.message || String(err) });
  }

  // Runs a command on a document, once at a time; returns its answer, or undefined when it was refused.
  async _do(id, command, data = {}) {
    if (this._busy) return undefined;
    this._busy = id;
    this._error = null;
    this._redraw();
    let answer;
    try {
      answer = (await this._send(command, { document: id, ...data })) ?? {};
    } catch (err) {
      this._refused(err);
    }
    this._busy = null;
    this._redraw();
    return answer;
  }

  async _finish(id, command) {
    const d = [...this._inbox, ...this._deadlines].find((x) => x.id === id);
    const answer = await this._do(id, command);
    if (!answer || !d) return;
    this._done = { id, command, name: this._name(d), tags: answer.tags, at: this._now() };
    this._current = null;
    this._redraw();
    setTimeout(() => this._hass && this._redraw(), UNDO_MS + 100);
  }

  _doneTile() {
    const a = this._done;
    if (!a) return "";
    return `<div class="tile added s-ok" data-key="done" role="status"><div class="row"><span class="ci">${svgIcon(ICONS.check)}</span><span class="col"><span class="nm">${esc(a.name)}</span><span class="sm">${esc(this._t(a.command === "sort" ? "filed" : "marked_done"))}</span></span>${this._button("undo", this._t("undo"), { icon: ICONS.undo })}</div></div>`;
  }

  _undo() {
    const a = this._done;
    this._done = null;
    if (a.command === "sort") this._do(a.id, "sort", { sorted: false, tags: a.tags || [] });
    else this._do(a.id, "paid", { paid: false });
  }

  _action(name, arg) {
    const id = Number(arg);
    if (name === "search") {
      this._search = this._search ? null : { text: "", documents: null, count: 0, tag: null, all: false, state: null };
      this._form = null;
      this._redraw();
      if (this._search) this.shadowRoot.querySelector?.('[data-field="search"]')?.focus({ preventScroll: true });
      return;
    }
    if (name === "sort" || name === "paid") {
      this._finish(id, name);
      return;
    }
    if (name === "pick") this._current = id;
    else if (name === "edit") this._edit(id);
    else if (name === "cancel") this._form = null;
    else if (name === "toggle") this._form.tags = this._form.tags.includes(id) ? this._form.tags.filter((x) => x !== id) : [...this._form.tags, id];
    else if (name === "save") this._save();
    else if (name === "undo") this._undo();
    else if (name === "tag") this._search.tag = id || null;
    else if (name === "all") this._search.all = true;
    this._redraw();
  }

  _setZoom(zoomed) {
    if (!zoomed) {
      this._search = null;
      this._form = null;
    }
    super._setZoom(zoomed);
  }

  _body() {
    if (this._search) return this._searchTile();
    const offline = this._account.online ? "" : `<div class="note s-warn" role="status">${esc(this._t("offline"))}</div>`;
    if (this._form) return `${offline}${this._formTile()}`;
    if (!this._soon || this._current) {
      const nothing = !this._inbox.length && !this._deadlines.length && !this._done ? `<span class="sm">${esc(this._t("all_sorted"))}</span>` : "";
      return `${offline}${this._sortTile()}${this._doneTile()}${nothing}${this._others(false)}${this._deadlineList()}`;
    }
    return `${offline}${this._dueTile()}${this._doneTile()}${this._deadlineList()}${this._inbox.length ? `<span class="sec">${esc(this._p("to_sort", this._account.to_sort))}</span>${this._others(true)}` : ""}`;
  }
}
