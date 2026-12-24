// Every capture of screenshots/: the stills (stills.mjs) and the GIFs (animations.mjs), each with its dark twin. The
// screenshots test reads it to flag a file of screenshots/ that no script produces any more.
// A light shot and its dark twin, both in English.
const pair = (file, extra = {}) => [
  { file, theme: "light", ...extra },
  { file: `${file}-dark`, theme: "dark", ...extra },
];

export const FULL = 480;
export const MINI = 400;
const SORT = { state: "sort" };
export const SHOTS = [
  // Documents to sort, no deadline near.
  ...pair("card", { tag: "documents-card", config: {}, hass: SORT }),
  // A deadline within the week goes first.
  ...pair("card-deadline", { tag: "documents-card", config: {} }),
  // The search, its answer in.
  ...pair("card-search", { tag: "documents-card", config: {}, hass: SORT, clicks: ['[data-action="search"]'], typed: "insurance" }),
  // Correcting a document before filing it.
  ...pair("card-correct", { tag: "documents-card", config: {}, hass: SORT, clicks: ['[data-action="edit"]'] }),
  // Without the illustration.
  ...pair("card-classic", { tag: "documents-card", config: { illustration: false }, hass: SORT }),
  // The mini card: a document to sort, a deadline, and unfolded by its detail button.
  ...pair("mini-card", { tag: "documents-mini-card", config: {}, hass: SORT, width: MINI }),
  ...pair("mini-card-deadline", { tag: "documents-mini-card", config: {}, width: MINI }),
  ...pair("mini-card-zoom", { tag: "documents-mini-card", config: {}, hass: SORT, clicks: ['[data-action="zoom"]'] }),
];

export const GIFS = [
  // Documents to sort: the scanner works and the sheets fly to the cabinet.
  { name: "banner", tag: "documents-card", width: 480, banner: true, config: {}, hass: SORT },
  // A deadline near: its day is ringed on the calendar.
  { name: "banner-deadline", tag: "documents-card", width: 480, banner: true, config: {} },
];
