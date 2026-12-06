// Shared helpers for both cards: DOM and SVG builders, number formatting,
// theme to CSS variables, fonts, logo, prompt templating and the host bridge.
// Both card modules build on what this file exports.

const SVG_NAMESPACE = "http://www.w3.org/2000/svg";

/* ------------------------------------------------------------------ DOM */

/**
 * Create an HTML element.
 * properties: { className, style (cssText string), text, dataAc, attributes: {}, on: { event: handler } }
 * children: nodes or strings (strings become text nodes); null and false are skipped.
 */
export function el(tagName, properties = {}, ...children) {
  const element = document.createElement(tagName);
  applyProperties(element, properties);
  for (const child of children.flat()) {
    if (child === null || child === undefined || child === false) continue;
    element.append(typeof child === "string" || typeof child === "number" ? document.createTextNode(String(child)) : child);
  }
  return element;
}

function applyProperties(element, properties) {
  if (!properties) return;
  if (properties.className) element.setAttribute("class", properties.className);
  if (properties.style) element.style.cssText = properties.style;
  if (properties.dataAc) element.setAttribute("data-ac", properties.dataAc);
  if (properties.attributes) {
    for (const [name, value] of Object.entries(properties.attributes)) {
      if (value === null || value === undefined || value === false) continue;
      element.setAttribute(name, value === true ? "" : String(value));
    }
  }
  if (properties.on) {
    for (const [eventName, handler] of Object.entries(properties.on)) element.addEventListener(eventName, handler);
  }
  if (properties.text !== undefined && properties.text !== null) element.textContent = String(properties.text);
}

/** Create an SVG element with the given attributes. */
export function svgElement(tagName, attributes = {}) {
  const element = document.createElementNS(SVG_NAMESPACE, tagName);
  for (const [name, value] of Object.entries(attributes)) {
    if (value === null || value === undefined || value === false) continue;
    element.setAttribute(name, String(value));
  }
  return element;
}

/** SVG text label. anchor: "start" | "middle" | "end". Default fill is the host's secondary text color. */
export function svgText(x, y, content, anchor = "start", attributes = {}) {
  const text = svgElement("text", Object.assign({ x, y, "text-anchor": anchor, "font-size": "11", fill: "var(--text-secondary)" }, attributes));
  text.textContent = String(content);
  return text;
}

/** An <svg> root sized to its container width, keeping its aspect ratio. */
export function svgRoot(width, height, label, extraStyle = "") {
  return svgElement("svg", {
    viewBox: `0 0 ${width} ${height}`,
    style: `width:100%;height:auto;display:block;${extraStyle}`,
    role: "img",
    "aria-label": label || "",
  });
}

/* --------------------------------------------------------------- icons */

// Line icons (24px grid, stroke only). Colored by CSS through currentColor.
const ICON_SHAPES = {
  risk: [["path", { d: "M12 9v4M12 17h.01" }], ["path", { d: "M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" }]],
  watch: [["path", { d: "M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" }], ["circle", { cx: 12, cy: 12, r: 3 }]],
  resolved: [["circle", { cx: 12, cy: 12, r: 9 }], ["path", { d: "m8.5 12 2.5 2.5 4.5-5" }]],
  context: [["circle", { cx: 12, cy: 12, r: 9 }], ["path", { d: "M12 8h.01M11 12h1v4h1" }]],
  lock: [["rect", { x: 5, y: 11, width: 14, height: 10, rx: 2 }], ["path", { d: "M8 11V7a4 4 0 0 1 8 0v4" }]],
  upload: [["path", { d: "M7 18a4.6 4.4 0 0 1 0-9 5 4.5 0 0 1 11 2h1a3.5 3.5 0 0 1 0 7h-1" }], ["path", { d: "m9 15 3-3 3 3M12 12v9" }]],
};
Object.assign(ICON_SHAPES, {
  check: [["path", { d: "m5 12.5 4.5 4.5L19 7" }]],
  "user-check": [["circle", { cx: 9, cy: 7, r: 4 }], ["path", { d: "M3 21v-2a4 4 0 0 1 4-4h4M15 19l2 2 4-4" }]],
  forward: [["circle", { cx: 12, cy: 12, r: 9 }], ["path", { d: "M8 12h8M13 9l3 3-3 3" }]],
  package: [["path", { d: "M12 3 3 7.5v9L12 21l9-4.5v-9L12 3zM3 7.5 12 12l9-4.5M12 12v9" }]],
  "pull-request": [["circle", { cx: 6, cy: 6, r: 2 }], ["circle", { cx: 6, cy: 18, r: 2 }], ["circle", { cx: 18, cy: 18, r: 2 }], ["path", { d: "M6 8v8M11 6h5a2 2 0 0 1 2 2v8" }]],
  "message-check": [["path", { d: "M4 5h16v11H9l-5 4z" }], ["path", { d: "m9 10.5 2 2 4-4" }]],
  commit: [["circle", { cx: 12, cy: 12, r: 3 }], ["path", { d: "M3 12h6M15 12h6" }]],
  folder: [["path", { d: "M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" }]],
  zip: [["path", { d: "M6 3h8l5 5v13H6zM14 3v5h5M10 8h2M10 12h2M10 16h2" }]],
  list: [["path", { d: "M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01" }]],
});
ICON_SHAPES.alert = ICON_SHAPES.risk;

/** A stroked line icon as an inline SVG. Names: risk, watch, resolved, context, lock, upload, alert, and for the release card check, user-check, forward, package, pull-request, message-check, commit, folder, zip, list. */
export function lineIcon(name, size = 16) {
  const icon = svgElement("svg", { viewBox: "0 0 24 24", width: size, height: size, "aria-hidden": "true", focusable: "false", "data-icon": name });
  const group = svgElement("g", { fill: "none", stroke: "currentColor", "stroke-width": 2, "stroke-linecap": "round", "stroke-linejoin": "round" });
  for (const [tagName, attributes] of ICON_SHAPES[name] || ICON_SHAPES.context) group.append(svgElement(tagName, attributes));
  icon.append(group);
  return icon;
}

/* ---------------------------------------------------------- formatting */

/** Compact money, as the prototypes draw it: 57.4 → "$57", 18420 → "$18.4k". */
export function formatMoneyCompact(value) {
  const number = Number(value);
  return number >= 1000 ? "$" + Math.round(number / 100) / 10 + "k" : "$" + Math.round(number);
}

/** Compact number: 412 → "412", 171900 → "171.9k". */
export function formatNumberCompact(value) {
  const number = Number(value);
  return number >= 1000 ? Math.round(number / 100) / 10 + "k" : String(Math.round(number));
}

/** Percent from a percent number: 2.11 → "2.11%", 44 → "44%". */
export function formatPercent(value, decimals) {
  const number = Number(value);
  const digits = decimals !== undefined ? decimals : Number.isInteger(number) ? 0 : Math.min(2, String(number).split(".")[1].length);
  return number.toFixed(digits) + "%";
}

/** Whole number with thousands separators: 18420 → "18,420". */
export function formatInteger(value) {
  return Math.round(Number(value)).toLocaleString("en-US");
}

/** Money with fixed decimals: 40 → "$40.00". */
export function formatMoney(value, decimals = 2) {
  return "$" + Number(value).toFixed(decimals);
}

/** Axis and center labels for charts. format: "money" | "percent" | "number" (default). */
export function formatValue(value, format) {
  if (format === "money") return formatMoneyCompact(value);
  if (format === "percent") return formatPercent(value);
  return formatNumberCompact(value);
}

/** "up" → "▲", anything else → "▼". Direction only; color is decided separately (good/bad). */
export function arrowFor(direction) {
  return direction === "up" ? "▲" : "▼";
}

/** Direction of a signed change written as text: "−46%" or "-3%" → "down", otherwise "up". */
export function directionOfText(text) {
  return /^\s*[−-]/.test(String(text)) ? "down" : "up";
}

/* -------------------------------------------------------------- theme */

const REQUIRED_COLORS = ["ink", "accent", "highlight", "tint", "good", "bad"];
// A theme color: a hex color, a color name, or a color function. Nothing that
// can load a resource (no url() or image()), so a theme never reaches a host.
const COLOR_FUNCTIONS = ["rgb", "rgba", "hsl", "hsla", "hwb", "lab", "lch", "oklab", "oklch", "color", "color-mix"];
const COLOR_TEXT = /^[#a-z0-9%.,\s\/()+-]+$/i;
const GOOGLE_FONTS = "https://fonts.googleapis.com/";

function isColor(value) {
  if (typeof value !== "string" || !value.trim() || !COLOR_TEXT.test(value)) return false;
  const functions = value.match(/[a-z-]+(?=\()/gi) || [];
  if (!functions.every((name) => COLOR_FUNCTIONS.includes(name.toLowerCase()))) return false;
  if (typeof CSS !== "undefined" && typeof CSS.supports === "function") return CSS.supports("color", value);
  return true;
}

function isSafeLogo(value) {
  return /^data:image\//i.test(value) || /^https:\/\/[^\s]/i.test(value);
}

/**
 * Check a theme and fill in its defaults. Throws an Error naming the first
 * missing or unsafe field. Never borrows values from another theme.
 */
export function normalizeTheme(theme) {
  if (!theme || typeof theme !== "object") throw new Error("theme is missing");
  const colors = theme.colors || {};
  for (const key of REQUIRED_COLORS) {
    if (typeof colors[key] !== "string" || !colors[key].trim()) throw new Error(`theme.colors.${key} is missing`);
  }
  for (const [key, value] of Object.entries(colors)) {
    if (!isColor(value)) throw new Error(`theme.colors.${key} is not a color`);
  }
  if (!Array.isArray(theme.series) || theme.series.length === 0) throw new Error("theme.series needs at least one color");
  theme.series.forEach((value, index) => {
    if (!isColor(value)) throw new Error(`theme.series[${index}] is not a color`);
  });
  const fonts = theme.fonts || {};
  if (typeof fonts.body !== "string" || !fonts.body.trim()) throw new Error("theme.fonts.body is missing");
  for (const key of ["body", "display", "labels", "emphasis"]) {
    if (fonts[key] !== undefined && (typeof fonts[key] !== "string" || !/^[A-Za-z0-9 \-]+$/.test(fonts[key]))) {
      throw new Error(`theme.fonts.${key} is not a font family name`);
    }
  }
  if (fonts.href !== undefined && fonts.href !== false && !(typeof fonts.href === "string" && fonts.href.startsWith(GOOGLE_FONTS))) {
    throw new Error(`theme.fonts.href must start with ${GOOGLE_FONTS} (or be false)`);
  }
  const logo = typeof theme.logo === "string" && theme.logo.trim() ? theme.logo.trim() : null;
  if (logo && !isSafeLogo(logo)) throw new Error("theme.logo must be a data:image/ URI or an https: URL");
  const header = theme.header === "light" ? "light" : "dark";
  const motif = theme.motif || {};
  return {
    name: typeof theme.name === "string" ? theme.name : "",
    logo,
    logoSize: Number(theme.logo_size) > 0 ? Number(theme.logo_size) : null,
    header,
    colors: Object.assign({}, colors),
    series: [0, 1, 2, 3].map((index) => theme.series[index % theme.series.length]),
    fonts: {
      body: fonts.body,
      display: fonts.display || fonts.body,
      labels: fonts.labels || fonts.body,
      emphasis: fonts.emphasis || fonts.display || fonts.body,
      href: fonts.href,
    },
    // Small labels are uppercase and tracked only when the theme names a labels font.
    labelCaps: Boolean(fonts.labels),
    motif: { slant: motif.slant !== false, mark: motif.mark !== false },
  };
}

function kebab(key) {
  return key.replace(/_/g, "-").replace(/[A-Z]/g, (letter) => "-" + letter.toLowerCase());
}

function sansStack(family) {
  return `"${family}", var(--font-sans, system-ui, -apple-system, "Segoe UI", sans-serif)`;
}

function voiceStack(family) {
  return `"${family}", var(--font-voice, Georgia, serif)`;
}

/**
 * CSS custom properties for a normalized theme.
 * Always: --ac-ink, --ac-accent, --ac-highlight, --ac-tint, --ac-good, --ac-bad,
 * --ac-series-1..4, --ac-font-body, --ac-font-display, --ac-font-labels, --ac-font-emphasis.
 * When the theme gives them: one --ac-<name> per extra key in theme.colors
 * (surface, page, muted, on_accent, ink_soft, risk_tint, ... with _ written as -),
 * and --ac-logo-size.
 */
export function themeVariables(normalizedTheme) {
  const variables = {};
  for (const [key, value] of Object.entries(normalizedTheme.colors)) variables["--ac-" + kebab(key)] = value;
  normalizedTheme.series.forEach((value, index) => (variables[`--ac-series-${index + 1}`] = value));
  variables["--ac-font-body"] = sansStack(normalizedTheme.fonts.body);
  variables["--ac-font-display"] = normalizedTheme.fonts.display === normalizedTheme.fonts.body ? sansStack(normalizedTheme.fonts.display) : voiceStack(normalizedTheme.fonts.display);
  variables["--ac-font-labels"] = sansStack(normalizedTheme.fonts.labels);
  variables["--ac-font-emphasis"] = voiceStack(normalizedTheme.fonts.emphasis);
  if (normalizedTheme.logoSize) variables["--ac-logo-size"] = normalizedTheme.logoSize + "px";
  return variables;
}

/**
 * Put the theme on a card root: CSS variables, the header mode class
 * (ac-header-dark | ac-header-light), the motif classes
 * (ac-motif-slant, ac-motif-mark) when they are on, and ac-labels-caps when
 * the theme sets fonts.labels.
 */
export function applyTheme(cardElement, normalizedTheme) {
  for (const [name, value] of Object.entries(themeVariables(normalizedTheme))) cardElement.style.setProperty(name, value);
  cardElement.classList.add("ac-header-" + normalizedTheme.header);
  if (normalizedTheme.motif.slant) cardElement.classList.add("ac-motif-slant");
  if (normalizedTheme.motif.mark) cardElement.classList.add("ac-motif-mark");
  if (normalizedTheme.labelCaps) cardElement.classList.add("ac-labels-caps");
  return cardElement;
}

/* -------------------------------------------------------------- fonts */

/**
 * Google Fonts stylesheet URL for every family the theme uses (400, 500, 600
 * and italic 400). theme.fonts.href overrides it with your own Google Fonts
 * URL; false loads nothing.
 */
export function googleFontsHref(normalizedTheme) {
  const fonts = normalizedTheme.fonts;
  if (fonts.href === false) return null;
  if (typeof fonts.href === "string" && fonts.href) return fonts.href;
  const families = [...new Set([fonts.body, fonts.display, fonts.labels, fonts.emphasis])];
  const query = families.map((family) => "family=" + family.trim().replace(/ +/g, "+") + ":ital,wght@0,400;0,500;0,600;1,400").join("&");
  return "https://fonts.googleapis.com/css2?" + query + "&display=swap";
}

/** Add the theme's font stylesheet to <head>, once per page per URL. */
export function loadFonts(normalizedTheme) {
  const href = googleFontsHref(normalizedTheme);
  if (!href) return null;
  for (const link of document.querySelectorAll("link[data-ac-fonts]")) {
    if (link.getAttribute("href") === href) return link;
  }
  const link = el("link", { attributes: { rel: "stylesheet", href, "data-ac-fonts": "" } });
  document.head.append(link);
  return link;
}

/* --------------------------------------------------------------- logo */

/**
 * The theme logo as a span with a background image (data:image/ URI or https: URL).
 * Never inline SVG: the chat host centers inline SVG, which broke the header.
 */
export function logoElement(normalizedTheme) {
  if (!normalizedTheme.logo) return null;
  const escaped = normalizedTheme.logo.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/[\r\n]/g, "");
  const logo = el("span", { className: "ac-logo", dataAc: "logo", attributes: { "aria-hidden": "true" } });
  logo.style.backgroundImage = `url("${escaped}")`;
  return logo;
}

/* -------------------------------------------------------------- styles */

/** Inject the bundled stylesheet into <head> once per page. */
export function injectStyles(cssText, version) {
  if (document.querySelector("style[data-ac-styles]")) return;
  const style = el("style", { attributes: { "data-ac-styles": version || "" } });
  style.textContent = cssText;
  document.head.append(style);
}

/* ---------------------------------------------------------- templating */

/**
 * Fill {name} placeholders in one pass. Unknown names stay as written, and
 * text that comes in through a value is never filled again (so a note that
 * contains "{client}" is sent as typed).
 */
export function fillTemplate(template, values) {
  return String(template === null || template === undefined ? "" : template).replace(/\{([a-z_]+)\}/g, (match, key) =>
    Object.prototype.hasOwnProperty.call(values, key) && values[key] !== null && values[key] !== undefined ? String(values[key]) : match
  );
}

/**
 * Text from data that becomes a prompt, or part of one: control characters
 * and line breaks become single spaces, and it is cut to `maxLength`.
 */
export function promptText(value, maxLength) {
  const text = String(value === null || value === undefined ? "" : value).replace(/[\u0000-\u001f\u007f\u2028\u2029\s]+/g, " ").trim();
  return text.length > maxLength ? text.slice(0, maxLength).trimEnd() : text;
}

/** The four prompt variables of a data card: {client}, {source}, {period}, {compare}. */
export function dataTemplateValues(data) {
  return { client: data.client_key, source: data.source, period: data.period, compare: data.compare };
}

/** Facts that `when` conditions test on a data card. */
export function dataCardFacts(data) {
  return {
    risk: (data.flags || []).some((flag) => flag.tone === "risk"),
    ad_platform: Boolean(data.ad_platform),
    source: data.source,
  };
}

/**
 * Whether a `when` condition holds. `when` is a string or a list of strings,
 * all of which must hold. Each is `name` (a true fact: risk, ad_platform),
 * `name=value` (a fact equal to value, such as source=GA4), and either form
 * may start with `!` to negate it. Unknown names never hold.
 */
export function matchesWhen(when, facts) {
  if (when === undefined || when === null || when === "") return true;
  const conditions = Array.isArray(when) ? when : [when];
  return conditions.every((condition) => {
    let text = String(condition).trim();
    const negate = text.startsWith("!");
    if (negate) text = text.slice(1).trim();
    let holds;
    if (text.includes("=")) {
      const [name, ...rest] = text.split("=");
      holds = Object.prototype.hasOwnProperty.call(facts, name.trim()) && String(facts[name.trim()]) === rest.join("=").trim();
    } else {
      holds = Object.prototype.hasOwnProperty.call(facts, text) && facts[text] === true;
    }
    return negate ? !holds : holds;
  });
}

/* ---------------------------------------------------------- host bridge */

/** Send a message back to the chat through the host's sendPrompt(). */
export function sendToHost(message) {
  if (typeof window.sendPrompt === "function") {
    window.sendPrompt(message);
    return true;
  }
  console.warn("AgencyCards: sendPrompt() is not available here, so nothing was sent.");
  return false;
}

/* ------------------------------------------------------------ card root */

/**
 * Clear `root`, create the card element inside it with the theme applied,
 * and load the theme fonts. kindClass: "ac-data" | "ac-change".
 */
export function createCardRoot(root, normalizedTheme, kindClass) {
  const card = el("div", { className: "ac-card " + kindClass, attributes: { "data-theme": normalizedTheme.name || null } });
  applyTheme(card, normalizedTheme);
  loadFonts(normalizedTheme);
  root.replaceChildren(card);
  return card;
}

/** A one-line error in place of the card. */
export function renderError(root, message) {
  const line = el("div", { className: "ac-error", dataAc: "error", attributes: { role: "alert" }, text: "Agency Cards: " + message });
  root.replaceChildren(line);
  return line;
}

/**
 * Run a card renderer. On a bad root, theme or data it shows a one-line
 * error in the card's place and logs it, instead of throwing into the chat.
 */
export function renderSafely(root, theme, render) {
  if (!root || typeof root.replaceChildren !== "function") {
    console.error("AgencyCards: root must be a DOM element");
    return null;
  }
  try {
    normalizeTheme(theme);
    return render();
  } catch (error) {
    console.error("AgencyCards: " + error.message);
    renderError(root, error.message);
    return null;
  }
}
