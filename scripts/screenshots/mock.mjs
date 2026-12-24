// A mock Documents integration for the screenshots and the tests: the invented papers of a home, on a fixed clock
// (NOW), as the integration sends them to the card. The first pages are drawn here: no real document.
export const NOW = Date.parse("2026-06-23T18:30:00+02:00");
const DAY = 86400000;
const date = (days) => new Date(NOW + days * DAY).toISOString().slice(0, 10);
const TAGS = { house: { id: 2, name: "House", color: "#2f9e5b" }, taxes: { id: 3, name: "Taxes", color: "#d9822b" }, school: { id: 4, name: "School", color: "#7a5cc0" }, car: { id: 5, name: "Car", color: "#1e6fb8" }, insurance: { id: 6, name: "Insurance", color: "#c0476b" } };
const PEOPLE = { 10: "Water company", 11: "City", 12: "Oak Insurance", 13: "Hill School", 14: "Garage", 15: "Bank" };
const TYPES = { 20: "Bill", 21: "Letter", 22: "Contract" };

// A first page: a letterhead of the sender's colour, a title, lines, and a table with a total for a bill.
const page = (id, color, kind) => {
  const lines = (y, n, last = 40) => Array.from({ length: n }, (_, i) => `<path d="M12 ${y + i * 6}h${i === n - 1 ? last : 76}" stroke="#b4bcc2" stroke-width="2"/>`).join("");
  const top = `<rect width="100" height="132" fill="#ffffff"/><circle cx="19" cy="18" r="7" fill="${color}"/><path d="M31 15h${22 + (id % 3) * 6}" stroke="${color}" stroke-width="3.5"/><path d="M31 21h20" stroke="#c6cdd1" stroke-width="2"/>`;
  const bill = `<path d="M12 40h34" stroke="#4a545b" stroke-width="4"/>${lines(50, 3)}<rect x="12" y="70" width="76" height="8" fill="${color}" opacity=".25"/>${[83, 91].map((y) => `<path d="M14 ${y}h38M72 ${y}h14" stroke="#b4bcc2" stroke-width="2"/>`).join("")}<rect x="54" y="99" width="34" height="11" rx="2" fill="${color}"/><path d="M60 104.5h22" stroke="#ffffff" stroke-width="2.5"/>${lines(118, 1, 50)}`;
  const letter = `<path d="M58 34h30M58 40h22" stroke="#b4bcc2" stroke-width="2"/><path d="M12 52h${40 + (id % 2) * 10}" stroke="#4a545b" stroke-width="4"/>${lines(62, 5)}${lines(96, 2)}<path d="M60 120c4-8 7 4 11-3s6 2 14-3" fill="none" stroke="#3f5f8a" stroke-width="1.6"/>`;
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 132">${top}${kind === "Bill" ? bill : letter}</svg>`)}`;
};

const doc = (id, title, from, type, tags, more = {}) => {
  const [first] = tags;
  const { added = 60, due = null, amount = null, ...rest } = more;
  return {
    id, title, correspondent: from, from: PEOPLE[from], type, kind: TYPES[type], tags: tags.map((k) => TAGS[k]), inbox: false,
    created: date(-Math.ceil(added / 1440) - 1), added: new Date(NOW - added * 60000).toISOString(), pages: 2,
    due: due === null ? null : date(due), amount: amount === null ? null : { value: amount, currency: "EUR" }, paid: false,
    thumb: page(id, TAGS[first].color, TYPES[type]), file: `/api/documents/home/${id}/preview`, ...rest,
  };
};
const WATER = doc(1, "Water bill, second quarter", 10, 20, ["house"], { added: 18, due: 19, amount: 84.2 });
const INBOX = [
  WATER,
  doc(2, "School trip form", 13, 21, ["school"], { added: 130, pages: 1 }),
  doc(3, "Home insurance renewal", 12, 22, ["insurance"], { added: 1500, pages: 6 }),
  doc(4, "Car service invoice", 14, 20, ["car"], { added: 3000, amount: 214.9 }),
  doc(5, "Bank statement, May", 15, 21, ["house"], { added: 4400, pages: 3 }),
];
const TAX = doc(6, "Property tax", 11, 20, ["taxes"], { added: 40000, due: 4, amount: 612 });
const LATER = [
  WATER,
  doc(7, "Car insurance", 12, 20, ["insurance", "car"], { added: 30000, due: 31, amount: 318.4 }),
  doc(8, "School canteen", 13, 20, ["school"], { added: 20000, due: 52, amount: 96 }),
];
const HITS = [
  [12, "Home insurance contract", 22, ["insurance", "house"], 170000, [["…your home ", false], ["insurance", true], [" covers water damage, theft and fire, with an excess of…", false]]],
  [12, "Car insurance certificate", 21, ["insurance", "car"], 260000, [["…certificate of ", false], ["insurance", true], [", valid until 31 March…", false]]],
  [15, "Loan insurance", 22, ["insurance"], 520000, [["…the borrower's ", false], ["insurance", true], [" is included in the monthly…", false]]],
  [13, "School insurance", 21, ["school"], 380000, [["…proof of ", false], ["insurance", true], [" is asked for every outing…", false]]],
  [14, "Garage quote", 20, ["car"], 90000, [["…to be sent to your ", false], ["insurance", true], [" before the repair…", false]]],
  [12, "Home insurance notice", 21, ["insurance", "house"], 610000, [["…your ", false], ["insurance", true], [" premium changes on 1 January…", false]]],
].map(([from, title, type, tags, added, excerpt], i) => doc(30 + i, title, from, type, tags, { added, excerpt }));

// `state`: "due" (a deadline within the week), "sort" (documents to sort alone), "ok" (nothing to do), "late" (a
// deadline missed), "none" (no account for this user) or "loading". `fail`: every command is refused. `calls` keeps them.
export const mockHass = ({ dark = false, state = "due", fail = false, online = true, has = {}, calls = [] } = {}) => {
  const due = state === "late" ? { ...TAX, due: date(-2) } : TAX;
  const account = {
    id: "home", title: "Home", url: "https://paperless.example.com", online, total: 1284, to_sort: state === "ok" ? 0 : INBOX.length,
    last_added: WATER.added, has: { due_field: true, amount_field: true, paid_field: true, ...has },
    inbox: state === "ok" ? [] : INBOX, deadlines: state === "sort" ? LATER : state === "ok" ? [] : [due, ...LATER],
  };
  return {
    language: "en",
    locale: { language: "en", number_format: "language", time_format: "24" },
    themes: { darkMode: dark },
    user: { is_admin: true, name: "Admin" },
    config: { components: ["documents"], time_zone: "Europe/Paris" },
    states: {},
    calls,
    connection: {
      subscribeMessage: async (callback, message) => {
        calls.push(message);
        if (state !== "loading") callback({ accounts: state === "none" ? [] : [account] });
        return () => calls.push({ type: "unsubscribed" });
      },
    },
    callWS: async (message) => {
      calls.push(message);
      if (fail) throw { code: "paperless_error", message: "Paperless-ngx could not be reached" };
      if (message.type === "documents/search") return { count: 14, documents: HITS };
      if (message.type === "documents/choices") {
        const list = (o) => Object.entries(o).map(([id, name]) => ({ id: Number(id), name }));
        return { correspondents: list(PEOPLE), types: list(TYPES), tags: Object.values(TAGS) };
      }
      return message.type === "documents/sort" ? { tags: [1] } : {};
    },
  };
};
