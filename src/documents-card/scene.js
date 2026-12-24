// ---------------------------------------------------------------------------
// The header's scene: a study, the scanner on its desk under a shelf of binders, a calendar and a filing cabinet
// ---------------------------------------------------------------------------
import { FLYING, GRADIENTS, GROUND_TILE, OBJECTS, TRAY, TRAY_FULL, WALL_TILE } from "./scene-art.js";

// Drawn by day in a 520 × 90 box, whose right half holds the scene and whose 10 px ground is at its bottom. What never
// moves (scene-art.js) ships as images set in the style sheet: the wall and the ground repeat over any width, the
// objects are anchored to the right edge. What moves or tells the state is drawn over them in a light inline SVG, without
// ids: several cards share a page safely. Every animation lasts a divisor of 6 s, so that a 6 s recording loops.
export const SCENE_W = 520;

// A colour by night: the wall (`back`) and the skies go deep blue, the objects are only dimmed, their whites a bit more.
export const nightColour = (hex, back) => {
  const rgb = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));
  const light = (rgb[0] + rgb[1] + rgb[2]) / 3;
  const sky = rgb[2] - rgb[0] > 22 && light > 172;
  const [keep, to, mix] = back || sky ? [0.3, [22, 36, 70], 0.42] : [light > 205 ? 0.62 : 0.7, [26, 36, 62], 0.13];
  return `#${rgb.map((v, i) => Math.round(v * keep * (1 - mix) + to[i] * mix).toString(16).padStart(2, "0")).join("")}`;
};
const tone = (svg, night, back = false) => (night ? svg.replace(/#[0-9a-f]{6}\b/gi, (hex) => nightColour(hex, back)) : svg);

// The text and line settings every drawing shares.
const PEN = 'stroke-linecap="round" stroke-linejoin="round" font-family="Roboto,Arial,sans-serif" font-weight="700" text-anchor="middle"';
const image = (width, height, body) => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><g ${PEN}>${body}</g></svg>`;
  return `url("data:image/svg+xml,${svg.replace(/"/g, "'").replace(/[%#<>]/g, encodeURIComponent)}")`;
};
const tile = ({ width, back, front }, height, night) => `${image(width, height, tone(back, night, true) + tone(front, night))} right 0 top 0 / ${width}px ${height}px repeat-x`;

const sheets = new Map();
// The style rules of the images, set apart from the header: they are long and change only with the state and the night.
export const sceneStyle = (state, night) => {
  const key = `${state} ${night}`;
  if (!sheets.has(key)) {
    const objects = `<defs>${GRADIENTS}</defs>${OBJECTS.join("")}`;
    sheets.set(
      key,
      `  .banner { background: ${tile(WALL_TILE, 80, night)}; }
  .scene-art { background: ${image(SCENE_W, 80, tone(objects, night))} 0 0 / ${SCENE_W}px 80px no-repeat; }
  .strip { background: ${tile(GROUND_TILE, 10, night)}; }`,
    );
  }
  return sheets.get(key);
};

const line = (d, stroke, w, extra = "") => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${w}"${extra}/>`;
const label = (x, y, size, fill, text) => `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}">${text}</text>`;

// `state`: "sort" (documents to sort), "due" (a deadline is near) or "ok"; then the calendar's month and day, the next
// deadline's or today's, and the year of the open drawer.
export const sceneSvg = (state, night, { month = "", day = "", year = 0 } = {}) => {
  const ok = state === "ok";
  const ink = "#2b3540";
  const drawers = year ? label(474, 31.6, 4.2, "#3c4854", year - 1) + label(474, 51.4, 5.2, "#3c4854", year) : "";
  const date = `${label(429, 9.6, Math.min(6, 24 / Math.max(1, month.length)).toFixed(1), "#ffffff", month)}${label(429, 28.5, 15.5, ink, day)}`;
  const things = tone(`${ok ? TRAY : TRAY_FULL}${drawers}${date}${ok ? "" : FLYING}`, night);
  // What stays lit by night: the scanner's beam, the lamp, the marks.
  const beam = ok ? "" : '<g class="beam"><path d="M323 38.5H368" fill="none" stroke="#4fd0ff" stroke-width="2.2"/><path d="M323 38.5H368" fill="none" stroke="#e3f8ff" stroke-width=".9"/></g>';
  const lit = night ? '<path d="M271 35Q272 26 284 26T297 35Q284 38 271 35Z" fill="#2f9068"/><ellipse cx="284" cy="35.6" rx="11" ry="1.2" fill="#fff3c4"/>' : "";
  const lamp = `<path d="M271.5 36.5L262 50H306L296.5 36.5Q284 38.5 271.5 36.5Z" fill="#ffe6a0" opacity="${night ? 0.4 : 0.3}"/>${lit}`;
  const due = '<ellipse cx="429" cy="23.4" rx="11.5" ry="8.5" fill="none" stroke="#e53935" stroke-width="2"/><g class="badge-due"><circle cx="443" cy="7.5" r="6.2" fill="#f59b00" stroke="#ffffff" stroke-width="1.3"/>'.concat(label(443, 11, 9.6, "#ffffff", "!"), "</g>");
  const done = '<circle cx="400" cy="38" r="5.6" fill="#43a047" stroke="#ffffff" stroke-width="1.2"/>'.concat(line("M397.4 38l2 2 3.4-3.9", "#ffffff", 1.6));
  const body = `${things}${beam}${lamp}${state === "due" ? due : ""}${ok ? done : ""}`;
  return `<svg class="scene" viewBox="0 0 ${SCENE_W} 80" aria-hidden="true" focusable="false"><g ${PEN}>${body}</g></svg>`;
};
