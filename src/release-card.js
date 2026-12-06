// Release card: a release waiting for a yes, with Review tiles and actions in
// two groups. AgencyCards.release(root, theme, data, actions); the data shape
// and the DOM hooks are written down in docs/release-card.md.
import { el, normalizeTheme, createCardRoot, logoElement, lineIcon, fillTemplate, matchesWhen, sendToHost, promptText } from "./core.js";

const STAGES = ["review", "your_yes", "dry_run_ok", "released", "held"];
const NOTE_MAX = 300;
const MAX_KPIS = 4;
// One icon per step state: ticked, a person (waiting on someone), still to come, handled outside.
const STEP_ICONS = { done: "check", now: "user-check", next: "forward", outside: "package" };
// The values that go into every prompt: one word, no spaces, so data cannot add a sentence.
const PROMPT_VALUE = /^[A-Za-z0-9._@+\/-]{1,100}$/;
// Names have no @ + /; a version is a semantic version: 2.4.0 or 2.4.0-rc.1.
const NAME_VALUE = /^[A-Za-z0-9._-]{1,100}$/;
const VERSION_VALUE = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/;
const text = (value) => typeof value === "string" && value !== "";
let noteCounter = 0;

function requireText(object, path, name) {
  if (!object || typeof object[name] !== "string" || !object[name].trim()) throw new Error(`${path}.${name} is missing`);
}

function requireEntries(list, path, names) {
  list.forEach((entry, index) => {
    if (!entry || typeof entry !== "object") throw new Error(`${path}[${index}] is missing`);
    for (const name of names) requireText(entry, `${path}[${index}]`, name);
  });
}

function checkData(data, actions) {
  if (!data || typeof data !== "object") throw new Error("data is missing");
  if (!data.header || typeof data.header !== "object") throw new Error("data.header is missing");
  for (const name of ["eyebrow", "title", "emphasis"]) requireText(data.header, "data.header", name);
  for (const name of ["project_key", "version", "release_id", "approver", "covers", "not_covers"]) requireText(data, "data", name);
  if (!PROMPT_VALUE.test(data.approver)) throw new Error("data.approver may hold only letters, digits and . _ @ + / - (1 to 100)");
  for (const name of ["project_key", "release_id"]) {
    if (!NAME_VALUE.test(data[name])) throw new Error(`data.${name} may hold only letters, digits and . _ - (1 to 100)`);
  }
  if (!VERSION_VALUE.test(data.version) || data.version.length > 100) throw new Error("data.version must be a version such as 2.4.0 or 2.4.0-rc.1");
  if (!STAGES.includes(data.stage)) throw new Error("data.stage is not a known stage");
  if (!Array.isArray(data.kpis)) throw new Error("data.kpis is missing");
  if (!Array.isArray(data.process)) throw new Error("data.process is missing");
  if (!Array.isArray(data.repos) || data.repos.length === 0) throw new Error("data.repos is missing");
  requireEntries(data.kpis, "data.kpis", ["label", "value"]);
  requireEntries(data.process, "data.process", ["label", "state"]);
  requireEntries(data.repos, "data.repos", ["name"]);
  data.repos.forEach((repo, index) => {
    if (repo.visibility !== "public" && repo.visibility !== "private") throw new Error(`data.repos[${index}].visibility must be "public" or "private"`);
  });
  if (!data.header.title.includes(data.header.emphasis)) throw new Error("data.header.emphasis is not in data.header.title");
  if (data.process.filter((step) => step && step.state === "now").length !== 1) throw new Error('data.process needs exactly one step with state "now"');
  const menu = actions && actions.release;
  if (!menu || typeof menu !== "object") throw new Error("actions.release is missing");
  for (const name of ["review", "needs_word", "read_only"]) {
    if (!Array.isArray(menu[name])) throw new Error(`actions.release.${name} is missing`);
  }
  requireEntries(menu.review, "actions.release.review", ["key", "label", "prompt"]);
  menu.review.forEach((tile, index) => {
    if (tile.pushes) throw new Error(`actions.release.review[${index}].pushes is not allowed on a Review tile`);
  });
  requireEntries(menu.needs_word, "actions.release.needs_word", ["key", "label", "hint", "prompt"]);
  requireEntries(menu.read_only, "actions.release.read_only", ["key", "label", "hint", "prompt"]);
  // An optional command label is checked like a prompt value, though it is never sent in one.
  for (const group of ["needs_word", "read_only"]) {
    menu[group].forEach((action, index) => {
      if (action.command !== undefined && typeof action.command === "string" && !PROMPT_VALUE.test(action.command)) {
        throw new Error(`actions.release.${group}[${index}].command may hold only letters, digits and . _ @ + / - (1 to 100)`);
      }
    });
  }
  return menu;
}

/* -------------------------------------------------------------- header */

function buildHeader(data, theme) {
  const { eyebrow, title, emphasis, dek } = data.header;
  const header = el("div", { className: "ac-header", dataAc: "header" });
  if (theme.motif.slant) header.append(el("div", { className: "ac-slant", dataAc: "slant", attributes: { "aria-hidden": "true" } }));
  if (theme.motif.mark) header.append(el("div", { className: "ac-mark", dataAc: "mark", text: "///", attributes: { "aria-hidden": "true" } }));
  const at = title.indexOf(emphasis);
  header.append(
    el("div", { className: "ac-hd ac-brandline" }, logoElement(theme), el("span", { className: "ac-eyebrow", dataAc: "eyebrow", text: eyebrow })),
    el("div", { className: "ac-hd ac-title", dataAc: "title" }, title.slice(0, at), el("em", { text: emphasis }), title.slice(at + emphasis.length))
  );
  if (typeof dek === "string" && dek) header.append(el("div", { className: "ac-hd ac-dek", dataAc: "dek", text: dek }));
  return header;
}

/* ---------------------------------------------------------------- KPIs */

function buildKpis(data) {
  const kpis = data.kpis.slice(0, MAX_KPIS);
  const row = el("div", { className: "ac-kpis", dataAc: "kpis", style: `--ac-kpi-count:${kpis.length}` });
  for (const kpi of kpis) {
    row.append(
      el("div", { className: "ac-kpi", dataAc: "kpi", attributes: { "data-tone": ["good", "bad", "watch"].includes(kpi.tone) ? kpi.tone : null } },
        el("div", { className: "ac-kpi-value", dataAc: "kpi-value", text: kpi.value }),
        el("div", { className: "ac-kpi-label", dataAc: "kpi-label" }, el("span", { text: kpi.label })),
        text(kpi.hint) ? el("div", { className: "ac-kpi-delta", dataAc: "kpi-hint", text: kpi.hint }) : null)
    );
  }
  return row;
}

/* ------------------------------------------------------------- process */

function buildProcess(data) {
  const row = el("div", { className: "ac-rel-process", dataAc: "process" }, el("div", { className: "ac-rel-heading ac-rel-process-heading", text: "Process" }));
  data.process.forEach((step, index) => {
    row.append(
      el("div", { className: "ac-rel-step", dataAc: "step", attributes: { "data-state": step.state } },
        el("span", { className: "ac-rel-step-mark", attributes: { "aria-hidden": "true" } }, lineIcon(STEP_ICONS[step.state] || "forward", 16)),
        el("span", { className: "ac-rel-step-label", dataAc: "step-label", text: step.label }),
        text(step.command) ? el("span", { className: "ac-rel-step-command", dataAc: "step-command", text: step.command }) : null)
    );
    if (index < data.process.length - 1) row.append(el("span", { className: "ac-rel-arrow", attributes: { "aria-hidden": "true" }, text: "→" }));
  });
  return row;
}

/* --------------------------------------------------------------- repos */

function buildRepos(data) {
  const list = el("div", { className: "ac-rel-repos", dataAc: "repos" });
  for (const repo of data.repos) {
    const isPublic = repo.visibility === "public";
    list.append(
      el("div", { className: "ac-rel-repo", dataAc: "repo", attributes: { "data-visibility": isPublic ? "public" : "private" } },
        el("div", { className: "ac-rel-repo-head" },
          el("span", { className: "ac-rel-repo-name", dataAc: "repo-name", text: repo.name }),
          el("span", { className: "ac-pill " + (isPublic ? "ac-pill-public" : "ac-pill-private"), dataAc: "repo-pill", text: isPublic ? "Public" : "Private" })),
        el("ul", { className: "ac-rel-repo-lines" }, (Array.isArray(repo.lines) ? repo.lines.filter(text) : []).map((line) => el("li", { className: "ac-rel-repo-line", dataAc: "repo-line", text: line }))))
    );
  }
  return list;
}

/* --------------------------------------------------------- footer */

function buildFooter(data, menu) {
  const facts = { stage: data.stage, has_public: data.repos.some((repo) => repo.visibility === "public") };
  const drawn = (entry) => matchesWhen(entry.when, facts) && !(entry.pushes && data.stage !== "dry_run_ok");
  const noteConfig = menu.note && typeof menu.note === "object" ? menu.note : {};

  const noteId = "ac-release-note-" + ++noteCounter;
  const errorId = noteId + "-error";
  const input = el("input", { attributes: { id: noteId, type: "text", maxlength: NOTE_MAX, placeholder: text(noteConfig.placeholder) ? noteConfig.placeholder : "One line", "aria-describedby": errorId, autocomplete: "off" } });
  const noteError = el("div", { className: "ac-note-error", dataAc: "note-error", attributes: { id: errorId, "aria-live": "polite" } });
  input.addEventListener("input", () => (noteError.textContent = ""));
  const sent = el("div", { className: "ac-sent ac-rel-sent", dataAc: "sent", attributes: { "aria-live": "polite" } });

  const values = { project: data.project_key, version: data.version, release: data.release_id, approver: data.approver, stage: data.stage };
  const messageFor = (entry) => {
    const note = promptText(input.value, NOTE_MAX);
    const template = note && entry.prompt_with_note ? entry.prompt_with_note : entry.prompt;
    return promptText(fillTemplate(template, Object.assign({}, values, { note })), Infinity);
  };
  const send = (entry, labelNode, label) => {
    if (entry.needs_note && !promptText(input.value, NOTE_MAX)) {
      noteError.textContent = text(entry.note_error) ? entry.note_error : "Add a note first.";
      return;
    }
    const message = messageFor(entry);
    if (sendToHost(message)) {
      sent.textContent = "Sent: " + message;
      labelNode.textContent = label + " · sent";
      return true;
    }
    sent.textContent = "Not sent: this chat did not give the card a way to send messages.";
    return false;
  };

  // Review tiles: the whole tile is the button.
  const review = el("div", { className: "ac-rel-review", dataAc: "review" }, el("div", { className: "ac-rel-heading", text: "Review" }));
  const tiles = el("div", { className: "ac-rel-tiles" });
  for (const tile of menu.review.filter(drawn)) {
    const label = el("span", { className: "ac-rel-tile-label", text: tile.label });
    const button = el("button", { className: "ac-rel-tile-button", attributes: { type: "button" } },
      el("span", { className: "ac-rel-tile-row" }, el("span", { className: "ac-rel-tile-icon" }, lineIcon(tile.icon || "context", 16)), label),
      text(tile.hint) ? el("small", { className: "ac-rel-tile-hint", text: tile.hint }) : null);
    button.addEventListener("click", () => send(tile, label, tile.label));
    tiles.append(el("div", { className: "ac-rel-tile", dataAc: "tile", attributes: { "data-key": tile.key, "data-tone": ["good", "bad", "watch"].includes(tile.tone) ? tile.tone : null } }, button));
  }
  review.append(tiles);

  // Actions: one note, then two groups.
  const act = el("div", { className: "ac-rel-act", dataAc: "act" }, el("div", { className: "ac-rel-heading", text: "Actions" }));
  act.append(el("div", { className: "ac-note ac-rel-note", dataAc: "note" }, el("label", { className: "ac-note-label ac-sr-only", attributes: { for: noteId }, text: text(noteConfig.label) ? noteConfig.label : "Note" }), input, noteError));
  let primaryUsed = false;
  const buildGroup = (key, title, entries) => {
    const group = el("div", { className: "ac-rel-group", dataAc: "group", attributes: { "data-group": key } }, el("div", { className: "ac-rel-group-title", dataAc: "group-title", text: title }));
    for (const entry of entries.filter(drawn)) {
      const primary = Boolean(entry.primary) && !primaryUsed;
      if (primary) primaryUsed = true;
      const button = el("button", { className: "ac-button" + (primary ? " ac-button-primary" : ""), attributes: { type: "button", "data-pushes": entry.pushes ? "" : null }, text: entry.label + " ↗" });
      // A push, tag or merge is sent once; the button stays disabled after.
      button.addEventListener("click", () => {
        if (send(entry, button, entry.label) && entry.pushes) button.disabled = true;
      });
      group.append(el("div", { className: "ac-rel-action", dataAc: "action", attributes: { "data-key": entry.key } }, button, el("span", { className: "ac-rel-action-hint", dataAc: "action-hint" }, text(entry.hint) ? entry.hint : "", text(entry.command) && PROMPT_VALUE.test(entry.command) ? [" ", el("span", { className: "ac-rel-action-command", dataAc: "action-command", text: entry.command })] : null)));
    }
    return group;
  };
  act.append(buildGroup("needs_word", "Needs your word", menu.needs_word), buildGroup("read_only", "Read only", menu.read_only));

  return el("div", { className: "ac-rel-footer", dataAc: "actions" }, review, act, sent);
}

/* ---------------------------------------------------------------- card */

// The release card draws its text in the theme's ink on a light surface. On a
// dark host surface the ink would not read, so the card uses the host's own
// text colors there (class ac-rel-dark).
function surfaceIsDark(card) {
  const match = (getComputedStyle(card).backgroundColor || "").match(/[\d.]+/g);
  if (!match || match.length < 3 || (match.length > 3 && Number(match[3]) < 0.5)) return false;
  const [r, g, b] = match.slice(0, 3).map((value) => {
    const channel = Number(value) / 255;
    return channel <= 0.03928 ? channel / 12.92 : Math.pow((channel + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.18;
}

export function renderReleaseCard(root, theme, data, actions) {
  const normalized = normalizeTheme(theme);
  const menu = checkData(data, actions);
  const card = createCardRoot(root, normalized, "ac-release");
  if (surfaceIsDark(card)) card.classList.add("ac-rel-dark");
  card.setAttribute("role", "group");
  card.setAttribute("aria-label", `${data.project_key} ${data.version} release, ${data.stage.replace(/_/g, " ")}`);
  card.append(buildHeader(data, normalized), buildKpis(data), buildProcess(data), buildRepos(data), buildFooter(data, menu));
  card.append(
    el("div", { className: "ac-rel-handoff", dataAc: "handoff" },
      text(data.handoff) ? [el("span", { dataAc: "handoff-line", text: data.handoff }), " "] : null,
      el("span", { dataAc: "covers" }, el("span", { className: "ac-rel-lead", text: "Your yes covers: " }), data.covers),
      " ",
      el("span", { dataAc: "not-covers" }, el("span", { className: "ac-rel-lead", text: "It does not cover: " }), data.not_covers))
  );
  return card;
}
