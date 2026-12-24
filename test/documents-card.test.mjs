import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { mockHass, NOW } from "../scripts/screenshots/mock.mjs";
import { load } from "./load.mjs";

const dc = load(["store", "STRINGS", "ICONS", "sceneSvg", "sceneStyle", "nightColour", "DocumentsCard", "DocumentsMiniCard", "DocumentsMiniCardEditor", "releaseSubscription"]);
beforeEach(() => {
  Object.assign(dc.store, { accounts: null, unsubscribe: null, pending: false, retry: null });
  dc.store.cards.clear();
});
const settle = () => new Promise((r) => setImmediate(r));
const text = (html) => html.replace(/<style>[\s\S]*?<\/style>/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
const card = async (Cls, { config = {}, ...opts } = {}) => {
  const el = new Cls();
  el._now = () => NOW;
  el._config = { type: "custom:x", ...config };
  el._hass = mockHass(opts);
  el._update = () => {};
  dc.store.cards.add(el);
  el._loadData();
  await settle();
  return el;
};
const render = (el) => {
  el._collect();
  return el._render();
};
const click = async (el, action, arg = "") => {
  render(el);
  el._click({ composedPath: () => [{ dataset: { action, arg: String(arg) } }], detail: 1 });
  await settle();
};
const sent = (el) => el._hass.calls.filter((m) => m.document);

test("one subscription for the cards of a page, dropped with the last one", async () => {
  const a = await card(dc.DocumentsCard);
  const b = await card(dc.DocumentsMiniCard);
  assert.equal(a._hass.calls.length, 1);
  assert.equal(b._hass.calls.length, 0);
  dc.store.cards.delete(a);
  dc.releaseSubscription();
  assert.equal(a._hass.calls.length, 1);
  dc.store.cards.delete(b);
  dc.releaseSubscription();
  assert.equal(a._hass.calls.at(-1).type, "unsubscribed");
});

test("documents to sort, then the deadlines", async () => {
  const el = await card(dc.DocumentsCard, { state: "sort" });
  assert.match(text(render(el)), /5 to sort.*Water bill, second quarter.*Water company · 18 minutes ago · 2 pages.*€84\.20.*July 12.*1 of 5.*School trip form.*Deadlines of the next 60 days.*in 19 days.*in 31 days.*1 more deadline/);
  await click(el, "pick", 3);
  assert.match(text(render(el)), /Home insurance renewal.*3 of 5/);
});

test("a deadline near goes first, a missed one is told", async () => {
  const el = await card(dc.DocumentsCard);
  assert.match(text(render(el)), /Deadline in 4 days.*Property tax.*City · June 27.*€612\.00.*Paid.*5 to sort/);
  el._config.due_soon = 3;
  assert.match(text(render(el)), /Water bill, second quarter.*1 of 5/);
  dc.store.unsubscribe = null;
  const late = await card(dc.DocumentsCard, { state: "late" });
  assert.match(text(render(late)), /Deadline passed.*Property tax.*2 days ago/);
});

test("the days are counted in Home Assistant's time zone", async () => {
  const el = await card(dc.DocumentsCard);
  assert.equal(el._daysTo("2026-06-24"), 1);
  el._hass.config.time_zone = "Pacific/Auckland";
  assert.equal(el._daysTo("2026-06-24"), 0);
});

test("filing, then putting back with the same inbox tags", async () => {
  const el = await card(dc.DocumentsCard, { state: "sort" });
  await click(el, "sort", 1);
  assert.match(text(render(el)), /Filed Undo/);
  await click(el, "undo");
  assert.deepEqual(JSON.parse(JSON.stringify(sent(el))), [
    { type: "documents/sort", account: "home", document: 1 },
    { type: "documents/sort", account: "home", document: 1, sorted: false, tags: [1] },
  ]);
  assert.doesNotMatch(text(render(el)), /Undo/);
});

test("paid, undone; nothing to tick without a field for it", async () => {
  const el = await card(dc.DocumentsCard);
  await click(el, "paid", 6);
  await click(el, "undo");
  assert.deepEqual(sent(el).map((m) => [m.type, m.paid]), [["documents/paid", undefined], ["documents/paid", false]]);
  dc.store.unsubscribe = null;
  const none = await card(dc.DocumentsCard, { has: { paid_field: false } });
  assert.doesNotMatch(render(none), /data-action="paid"/);
});

test("a refusal is told, and nothing is said to be done", async () => {
  const el = await card(dc.DocumentsCard, { state: "sort", fail: true });
  await click(el, "sort", 1);
  assert.match(text(render(el)), /could not be reached/);
  assert.equal(el._done, null);
});

test("correcting sends only what changed", async () => {
  const el = await card(dc.DocumentsCard, { state: "sort" });
  await click(el, "edit", 1);
  assert.match(text(render(el)), /Correct this document.*Correspondent.*Pay before.*Tags/);
  const type = (field, value) => el._input({ type: "change", target: { dataset: { field }, value } });
  type("title", "Water");
  type("correspondent", "11");
  type("amount", "");
  type("due", "2026-07-12");
  await click(el, "toggle", 3);
  await click(el, "save");
  assert.deepEqual(JSON.parse(JSON.stringify(sent(el))), [{ type: "documents/edit", account: "home", document: 1, title: "Water", correspondent: 11, amount: null, tags: [2, 3] }]);
  await click(el, "edit", 1);
  await click(el, "save");
  assert.equal(sent(el).length, 1);
});

test("a correction refused comes back with what was typed", async () => {
  const el = await card(dc.DocumentsCard, { state: "sort" });
  await click(el, "edit", 1);
  el._input({ type: "change", target: { dataset: { field: "title" }, value: "Water" } });
  el._hass.callWS = () => Promise.reject(new Error("refused"));
  await click(el, "save");
  await settle();
  const html = render(el);
  assert.match(text(html), /refused.*Correct this document/);
  assert.match(html, /value="Water"/);
});

test("a picture that failed stays hidden at the next render", async () => {
  const el = await card(dc.DocumentsCard, { state: "sort" });
  render(el);
  const src = dc.store.accounts[0].inbox[0].thumb;
  el._pictureFailed({ localName: "img", getAttribute: () => src, setAttribute: () => {} });
  assert.equal(render(el).match(/draggable="false" hidden/g).length, 1);
});

test("the search: excerpts escaped, filtered by tag, an old answer dropped", async () => {
  const el = await card(dc.DocumentsCard, { state: "sort" });
  await click(el, "search");
  el._search.text = "insurance";
  await el._ask("insurance");
  let html = render(el);
  assert.match(text(html), /14 results.*Insurance 4.*Home insurance contract.*See 2 more/);
  assert.match(html, /<mark>insurance<\/mark>/);
  el._search.documents[0].excerpt = [["<img src=x>", true]];
  assert.doesNotMatch(render(el), /<img src=x>/);
  await click(el, "tag", 4);
  html = text(render(el));
  assert.match(html, /School insurance/);
  assert.doesNotMatch(html, /Loan insurance/);
  // Typed on since.
  const before = el._search.documents;
  const old = el._ask("insurance");
  el._search.text = "insurance c";
  await old;
  assert.equal(el._search.documents, before);
});

test("titles and tags of the documents are escaped", async () => {
  const el = await card(dc.DocumentsCard, { state: "sort" });
  const [d] = dc.store.accounts[0].inbox;
  dc.store.accounts[0].inbox = [{ ...d, title: "<b>x</b>", from: "<i>", tags: [{ id: 2, name: '"><u>', color: "red;x" }] }];
  const html = render(el);
  assert.doesNotMatch(html, /<b>x|<i>|<u>|red;x/);
});

test("no account, not answered yet, offline, all sorted", async () => {
  for (const [opts, expected] of [
    [{ state: "none" }, /ask an administrator/],
    [{ state: "loading" }, /Loading/],
    [{ online: false }, /cannot be reached/],
    [{ state: "ok" }, /All sorted/],
  ]) {
    Object.assign(dc.store, { accounts: null, unsubscribe: null });
    assert.match(text(render(await card(dc.DocumentsCard, opts))), expected);
  }
});

test("the integration missing: no account, asked again later", async () => {
  const el = new dc.DocumentsCard();
  el._now = () => NOW;
  el._config = {};
  el._update = () => {};
  el._hass = { ...mockHass(), connection: { subscribeMessage: () => Promise.reject(new Error("unknown_command")) } };
  el._loadData();
  await settle();
  assert.match(text(render(el)), /Add the Documents integration/);
});

test("options leave sections out", async () => {
  const el = await card(dc.DocumentsCard, { config: { show_inbox: false, show_deadlines: false, show_search: false } });
  const html = render(el);
  assert.doesNotMatch(html, /data-action="(sort|pick|search|paid)"/);
});

test("the mini card: the deadline near, else the document to sort", async () => {
  assert.match(text(render(await card(dc.DocumentsMiniCard))), /Property tax.*€612\.00 · June 27.*in 4 days/);
  Object.assign(dc.store, { accounts: null, unsubscribe: null });
  assert.match(text(render(await card(dc.DocumentsMiniCard, { state: "sort" }))), /Water bill, second quarter.*File/);
});

test("the scene follows the state, day and night", () => {
  for (const state of ["sort", "due", "ok"]) for (const night of [false, true]) assert.doesNotMatch(dc.sceneSvg(state, night, { month: "JUN", day: "27", year: 2026 }), /undefined|NaN| id="/);
  assert.match(dc.sceneSvg("due", false, { day: "27" }), />27</);
});

test("the images of the scene: well-formed, darker by night, with the gradients they use", () => {
  for (const s of ["sort", "due", "ok"])
    for (const night of [false, true]) {
      const images = [...dc.sceneStyle(s, night).matchAll(/url\("data:image\/svg\+xml,([^"]+)"\)/g)].map((m) => decodeURIComponent(m[1]));
      assert.equal(images.length, 3);
      for (const svg of images) {
        assert.doesNotMatch(svg, /undefined|NaN|\[object/);
        const ids = new Set([...svg.matchAll(/ id='(\w+)'/g)].map((m) => m[1]));
        for (const [, id] of svg.matchAll(/url\(#(\w+)\)/g)) assert.ok(ids.has(id), id);
        assert.equal((svg.match(/<g[ >]/g) || []).length, (svg.match(/<\/g>/g) || []).length);
      }
    }
  assert.notEqual(dc.sceneStyle("sort", false), dc.sceneStyle("sort", true));
  assert.equal(dc.nightColour("#ffffff", true), "#363b4a");
});

test("the editor names every field", () => {
  const ed = new dc.DocumentsMiniCardEditor();
  ed.appendChild = () => {};
  ed._hass = mockHass();
  ed._config = { type: "custom:documents-mini-card" };
  ed._render();
  const fields = ed._form.schema.flatMap((x) => x.schema ?? [x]);
  assert.ok(fields.some((s) => s.name === "zoom"));
  for (const s of fields) assert.notEqual(ed._form.computeLabel(s), s.name);
});

test("every language has every text, with its placeholders", () => {
  const base = (k) => k.replace(/_(zero|one|two|few|many|other)$/, "");
  const marks = (s) => (s.match(/\{\w+\}/g) || []).sort().join();
  const en = Object.keys(dc.STRINGS.en);
  assert.equal(Object.keys(dc.STRINGS).length, 22);
  for (const [l, table] of Object.entries(dc.STRINGS)) {
    assert.deepEqual([...new Set(Object.keys(table).map(base))].sort(), [...new Set(en.map(base))].sort(), l);
    for (const [k, v] of Object.entries(table)) if (dc.STRINGS.en[k]) assert.equal(marks(v), marks(dc.STRINGS.en[k]), `${l}.${k}`);
  }
});
