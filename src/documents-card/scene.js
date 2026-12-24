// ---------------------------------------------------------------------------
// The header's scene: a study, a scanner at work between shelves of binders and a filing cabinet, the scanned
// sheets flying into its drawer; the calendar shows the day of the next deadline
// ---------------------------------------------------------------------------

// Drawn by day in a 520 × 90 box, whose right half holds the scene and whose 10 px ground is at its bottom; by night the
// same colours are dimmed, the wall more than the objects in front of it, and the lights stay lit. Every animation lasts
// a divisor of 6 s, so that a 6 s recording loops. No SVG ids: several cards share a page safely.
export const SCENE_W = 520;
export const WALL = "#f1e6d3";

// A colour towards the night: darkened by `f`, then mixed with a deep blue.
export const dimColour = (hex, f, mix) => {
  const to = [14, 22, 44];
  const rgb = [1, 3, 5].map((i, k) => Math.round(Number.parseInt(hex.slice(i, i + 2), 16) * f * (1 - mix) + to[k] * mix));
  return `#${rgb.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
};
const dimSvg = (svg, f, mix) => svg.replace(/#[0-9a-f]{6}\b/gi, (hex) => dimColour(hex, f, mix));
export const wallColour = (night) => (night ? dimColour(WALL, 0.26, 0.3) : WALL);

// The wall and its panels.
const BACK =
  '<rect x="276" y="0" width="0.8" height="58" fill="#e6d7bd"/><rect x="300" y="0" width="0.8" height="58" fill="#e6d7bd"/><rect x="324" y="0" width="0.8" height="58" fill="#e6d7bd"/><rect x="348" y="0" width="0.8" height="58" fill="#e6d7bd"/><rect x="372" y="0" width="0.8" height="58" fill="#e6d7bd"/><rect x="396" y="0" width="0.8" height="58" fill="#e6d7bd"/><rect x="420" y="0" width="0.8" height="58" fill="#e6d7bd"/><rect x="444" y="0" width="0.8" height="58" fill="#e6d7bd"/><rect x="468" y="0" width="0.8" height="58" fill="#e6d7bd"/><rect x="492" y="0" width="0.8" height="58" fill="#e6d7bd"/><rect x="516" y="0" width="0.8" height="58" fill="#e6d7bd"/><rect x="262" y="56" width="258" height="24" fill="#e0cfb1"/><rect x="262" y="55" width="258" height="2.4" fill="#f9f1e2"/><rect x="294" y="61" width="40" height="14" fill="none" rx="1.5" stroke="#cdb893" stroke-width="1"/><rect x="342" y="61" width="40" height="14" fill="none" rx="1.5" stroke="#cdb893" stroke-width="1"/><rect x="390" y="61" width="40" height="14" fill="none" rx="1.5" stroke="#cdb893" stroke-width="1"/><rect x="438" y="61" width="40" height="14" fill="none" rx="1.5" stroke="#cdb893" stroke-width="1"/><rect x="486" y="61" width="40" height="14" fill="none" rx="1.5" stroke="#cdb893" stroke-width="1"/>';
// The shelf: binders, a box, a plant.
const SHELF =
  '<rect x="270" y="31" width="104" height="3.6" fill="#9c6a3f" rx="1"/><rect x="270" y="34.6" width="104" height="1.4" fill="#7a4f2c"/><path d="M280 36V41H285M364 36V41H359" fill="none" stroke="#7a4f2c" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><rect x="273" y="6" width="12.2" height="25" fill="#3b6ea8" rx="1.2"/><rect x="273" y="6" width="2.2" height="25" fill="#ffffff" rx="1" opacity=".2"/><rect x="275.6" y="9" width="7" height="11" fill="#fbf7ee" rx="0.8"/><circle cx="279.1" cy="27" r="1.7" fill="#f1e6d3"/><circle cx="279.1" cy="27" r="0.8" fill="#5b5146"/><rect x="286.2" y="4" width="12.2" height="27" fill="#b9483e" rx="1.2"/><rect x="286.2" y="4" width="2.2" height="27" fill="#ffffff" rx="1" opacity=".2"/><rect x="288.8" y="7" width="7" height="11" fill="#fbf7ee" rx="0.8"/><circle cx="292.3" cy="27" r="1.7" fill="#f1e6d3"/><circle cx="292.3" cy="27" r="0.8" fill="#5b5146"/><rect x="299.4" y="7" width="12.2" height="24" fill="#dc9c34" rx="1.2"/><rect x="299.4" y="7" width="2.2" height="24" fill="#ffffff" rx="1" opacity=".2"/><rect x="302" y="10" width="7" height="11" fill="#fbf7ee" rx="0.8"/><circle cx="305.5" cy="27" r="1.7" fill="#f1e6d3"/><circle cx="305.5" cy="27" r="0.8" fill="#5b5146"/><rect x="312.6" y="4" width="12.2" height="27" fill="#4b8d58" rx="1.2"/><rect x="312.6" y="4" width="2.2" height="27" fill="#ffffff" rx="1" opacity=".2"/><rect x="315.2" y="7" width="7" height="11" fill="#fbf7ee" rx="0.8"/><circle cx="318.7" cy="27" r="1.7" fill="#f1e6d3"/><circle cx="318.7" cy="27" r="0.8" fill="#5b5146"/><rect x="325.8" y="6" width="12.2" height="25" fill="#75609c" rx="1.2"/><rect x="325.8" y="6" width="2.2" height="25" fill="#ffffff" rx="1" opacity=".2"/><rect x="328.4" y="9" width="7" height="11" fill="#fbf7ee" rx="0.8"/><circle cx="331.9" cy="27" r="1.7" fill="#f1e6d3"/><circle cx="331.9" cy="27" r="0.8" fill="#5b5146"/><g transform="translate(351 31)"><rect x="-8" y="-9" width="16" height="9" fill="#c98f5a" rx="1"/><rect x="-8" y="-9" width="16" height="3" fill="#e0aa74" rx="1"/><rect x="-3" y="-5" width="6" height="2.4" fill="#fbf7ee"/></g><g transform="translate(366 31)"><path d="M-4 0L-3-6H3L4 0Z" fill="#d9d2c4"/><path d="M0-6Q-7-9-6-15Q0-13 0-6Q1-15 7-15Q6-8 0-6" fill="#5fa05b"/></g><rect x="277.8" y="11.5" width="3" height="6" fill="#8b7f6c" rx="0.4"/><rect x="291" y="9.5" width="3" height="6" fill="#8b7f6c" rx="0.4"/><rect x="304.2" y="12.5" width="3" height="6" fill="#8b7f6c" rx="0.4"/><rect x="317.4" y="9.5" width="3" height="6" fill="#8b7f6c" rx="0.4"/><rect x="330.6" y="11.5" width="3" height="6" fill="#8b7f6c" rx="0.4"/>';
// The desk.
const DESK =
  '<ellipse cx="325" cy="80" rx="56" ry="2.2" fill="#000000" opacity=".16"/><rect x="272" y="56" width="4.5" height="24" fill="#7a4f2c"/><rect x="376" y="56" width="4.5" height="24" fill="#7a4f2c"/><rect x="276" y="56" width="34" height="13" fill="#a97547"/><rect x="290" y="61" width="7" height="2" fill="#e9cf9c" rx="1"/><rect x="268" y="52" width="118" height="5" fill="#b98151" rx="1.2"/><rect x="268" y="52" width="118" height="1.4" fill="#d8a676" rx="1"/>';
// The lamp.
const LAMP =
  '<ellipse cx="281" cy="51.5" rx="7" ry="1.6" fill="#2f6d68"/><path d="M281 51L276 39 288 29" fill="none" stroke="#2f6d68" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="276" cy="39" r="1.6" fill="#235350"/>';
// The scanner, a sheet going through.
const SCANNER =
  '<rect x="302" y="38" width="50" height="14" fill="#eef1f2" rx="2.5"/><rect x="302" y="45" width="50" height="7" fill="#cfd6d9" rx="2"/><rect x="306" y="48" width="42" height="2.2" fill="#55626a" rx="1"/><path d="M305 38L311 25H349L346 38Z" fill="#5c6a73"/><path d="M307.5 37L313 27H346L343.5 37Z" fill="#dfe6e9"/><circle cx="347" cy="42" r="1.3" fill="#43a047"/><rect x="338" y="41" width="6" height="2" fill="#55626a" rx="0.8"/><g class="sheet"><g transform="translate(327 31.5) skewX(-14)"><rect x="-11" y="-3" width="22" height="8" fill="#ffffff" rx="0.6"/><rect x="-9" y="-1.5" width="8" height="1.6" fill="#1e88e5"/><rect x="-9" y="1.3" width="18" height="1" fill="#aeb6bb"/></g></g><path d="M308 50H346L350 54H303Z" fill="#ffffff" stroke="#c4bba9" stroke-width="0.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M311 51.5H342" fill="none" stroke="#aeb6bb" stroke-width="0.8" stroke-linecap="round" stroke-linejoin="round"/>';
// The tray, full while there are documents to sort.
const TRAY_FULL =
  '<rect x="358" y="48" width="24" height="4" fill="#54707d" rx="1"/><rect x="359" y="46" width="21" height="1.7" fill="#ffffff" rx="0.4" stroke="#c4bba9" stroke-width=".4"/><rect x="360" y="44" width="21" height="1.7" fill="#f3ead8" rx="0.4" stroke="#c4bba9" stroke-width=".4"/><rect x="359" y="42" width="21" height="1.7" fill="#ffffff" rx="0.4" stroke="#c4bba9" stroke-width=".4"/><rect x="360" y="40" width="21" height="1.7" fill="#f3ead8" rx="0.4" stroke="#c4bba9" stroke-width=".4"/><rect x="359" y="38" width="21" height="1.7" fill="#ffffff" rx="0.4" stroke="#c4bba9" stroke-width=".4"/>';
// The same, nearly empty.
const TRAY =
  '<rect x="358" y="48" width="24" height="4" fill="#54707d" rx="1"/><rect x="359" y="46" width="21" height="1.7" fill="#ffffff" rx="0.4" stroke="#c4bba9" stroke-width=".4"/><rect x="360" y="44" width="21" height="1.7" fill="#f3ead8" rx="0.4" stroke="#c4bba9" stroke-width=".4"/>';
// The calendar.
const CALENDAR =
  '<rect x="390" y="7" width="25" height="30" fill="#ffffff" rx="1.5" stroke="#c4bba9" stroke-width=".7"/><rect x="390" y="7" width="25" height="7.5" fill="#cf4436" rx="1.5"/><circle cx="396" cy="7" r="1.1" fill="#5b5146"/><circle cx="409" cy="7" r="1.1" fill="#5b5146"/>';
// The filing cabinet, a drawer open.
const CABINET =
  '<ellipse cx="452" cy="80" rx="34" ry="2.2" fill="#000000" opacity=".16"/><rect x="424" y="20" width="56" height="60" fill="#6f8794" rx="2"/><rect x="424" y="20" width="56" height="3" fill="#9db1bb" rx="2"/><rect x="476" y="23" width="4" height="57" fill="#5a707c"/><rect x="428" y="25" width="45" height="16" fill="#8aa1ad" rx="1.2"/><rect x="428" y="25" width="45" height="1.4" fill="#a9bcc6"/><rect x="441" y="29" width="19" height="5.5" fill="#fbf7ee" rx="0.8"/><rect x="444" y="36.5" width="13" height="2" fill="#46525a" rx="1"/><rect x="428" y="63" width="45" height="15" fill="#8aa1ad" rx="1.2"/><rect x="428" y="63" width="45" height="1.4" fill="#a9bcc6"/><rect x="441" y="67" width="19" height="5.5" fill="#fbf7ee" rx="0.8"/><rect x="444" y="74.5" width="13" height="2" fill="#46525a" rx="1"/><rect x="424" y="37" width="13" height="14" fill="#e4b33f" rx="1"/><rect x="432.6" y="34" width="13" height="14" fill="#6fa8dc" rx="1"/><rect x="441.2" y="36" width="13" height="14" fill="#e98b6d" rx="1"/><rect x="449.8" y="33" width="13" height="14" fill="#9bcf8b" rx="1"/><rect x="458.4" y="37" width="13" height="14" fill="#c7a6e0" rx="1"/><rect x="467" y="35" width="13" height="14" fill="#e4b33f" rx="1"/><path d="M418 47H484L479 61H423Z" fill="#46525a" opacity=".25"/><rect x="417" y="45" width="68" height="16" fill="#9ab0bb" rx="1.5"/><rect x="417" y="45" width="68" height="1.8" fill="#c0d0d8" rx="1"/><rect x="438" y="48" width="26" height="6.5" fill="#fbf7ee" rx="0.8"/><rect x="444" y="56.5" width="14" height="2.2" fill="#46525a" rx="1"/><rect x="446" y="50.4" width="13" height="1.4" fill="#8b7f6c"/><rect x="444.5" y="31" width="12" height="1.4" fill="#8b7f6c"/><rect x="444.5" y="69" width="12" height="1.4" fill="#8b7f6c"/>';
// The plant.
const PLANT =
  '<ellipse cx="501" cy="80" rx="12" ry="2.2" fill="#000000" opacity=".16"/><path d="M491 64H511L508 80H494Z" fill="#c4693f"/><rect x="489.5" y="62" width="23" height="4" fill="#d98055" rx="1"/><path d="M501 63Q494.5 48.7 488 44Q498.4 46 501 63Z" fill="#4b8d58"/><path d="M501 63Q507.5 48.7 514 42Q503.6 46 501 63Z" fill="#4b8d58"/><path d="M501 63Q497.5 49.3 494 32Q499.6 46 501 63Z" fill="#63a76b"/><path d="M501 63Q505 49.2 509 30Q502.6 46 501 63Z" fill="#5a9c62"/><path d="M501 63Q501 50 501 26Q501 46 501 63Z" fill="#77b97c"/>';
// The sheets on their way to the drawer.
const FLYING =
  '<path d="M352 30Q384 38 398 44T428 40" fill="none" stroke="#b59f78" stroke-width="1" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="2 3"/><g class="fly f0"><g transform="translate(369 30) rotate(16)" opacity="1"><rect x="-6" y="-7.5" width="12" height="15" fill="#ffffff" rx="1" stroke="#c4bba9" stroke-width=".7"/><rect x="-4" y="-5.3" width="4.2" height="2.6" fill="#1e88e5" rx="0.6"/><rect x="-4" y="-0.5" width="8" height="1" fill="#aeb6bb"/><rect x="-4" y="2.1" width="5" height="1" fill="#aeb6bb"/></g></g><g class="fly f1"><g transform="translate(393 46) rotate(-12)" opacity="1"><rect x="-5.5" y="-7" width="11" height="14" fill="#ffffff" rx="1" stroke="#c4bba9" stroke-width=".7"/><rect x="-3.5" y="-4.8" width="3.85" height="2.6" fill="#e53935" rx="0.6"/><rect x="-3.5" y="0" width="7" height="1" fill="#aeb6bb"/></g></g><g class="fly f2"><g transform="translate(420 36) rotate(18)" opacity="1"><rect x="-5" y="-6.5" width="10" height="13" fill="#ffffff" rx="1" stroke="#c4bba9" stroke-width=".7"/><rect x="-3" y="-4.3" width="3.5" height="2.6" fill="#43a047" rx="0.6"/><rect x="-3" y="0.5" width="6" height="1" fill="#aeb6bb"/></g></g>';
// The parquet.
const GROUND =
  '<rect x="0" y="0" width="16" height="10" fill="#9a6b40"/><rect x="0" y="0" width="16" height="1.5" fill="#c1905f"/><path d="M0 1.5l8 8.5M16 1.5l-8 8.5" fill="none" stroke="#7a5230" stroke-width="1" stroke-linecap="round" stroke-linejoin="round"/>';

// `state`: "sort" (documents to sort), "due" (a deadline is near) or "ok", then the day of the month on the calendar.
const draw = (state, night) => {
  const [kind, day = ""] = state.split(" ");
  const number = /^\d+$/.test(day) ? `<text x="402.5" y="29" font-size="13" font-weight="700" fill="#3b434a" text-anchor="middle">${day}</text>` : "";
  const ring = kind === "due" ? '<ellipse cx="402.5" cy="24.7" rx="10.5" ry="8" fill="none" stroke="#e53935" stroke-width="2"/>' : "";
  const front = `${SHELF}${DESK}${LAMP}${SCANNER}${kind === "sort" ? TRAY_FULL : TRAY}${CALENDAR}${number}${ring}${CABINET}${PLANT}${kind === "ok" ? "" : FLYING}`;
  // The scanner's light, the lamp's, and the calendar's badge stay lit at night.
  const beam = kind === "ok" ? "" : '<g class="beam"><path d="M309 45.5H345" fill="none" stroke="#4dd2ff" stroke-width="2.4" stroke-linecap="round"/><path d="M309 45.5H345" fill="none" stroke="#4dd2ff" stroke-width="6" stroke-linecap="round" opacity=".25"/></g>';
  const lamp = `<path d="M284 24L294 30 288 35 280 31Z" fill="#2f6d68"/><path d="M283 33L291 34 316 52H270Z" fill="#ffe08a" opacity="${night ? 0.38 : 0.22}"/>`;
  const badge = kind === "due" ? '<g class="badge-due"><circle cx="415" cy="8" r="4.5" fill="#f59b00"/><text x="415" y="10.6" font-size="7" font-weight="700" fill="#ffffff" text-anchor="middle">!</text></g>' : "";
  return `${night ? dimSvg(BACK, 0.26, 0.3) + dimSvg(front, 0.74, 0.1) : BACK + front}${beam}${lamp}${badge}`;
};

const scenes = new Map();
export const sceneSvg = (state, night) => {
  const key = `${state} ${night}`;
  if (!scenes.has(key)) scenes.set(key, `<svg class="scene" viewBox="0 0 ${SCENE_W} 80" aria-hidden="true" focusable="false">${draw(state, night)}</svg>`);
  return scenes.get(key);
};

// One tile of the ground, repeated over the whole width.
export const groundTile = (night) => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="10">${GROUND}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(night ? dimSvg(svg, 0.6, 0.32) : svg)}")`;
};
