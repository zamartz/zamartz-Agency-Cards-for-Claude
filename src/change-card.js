// Change card: one step per click (draft, approve, publish, cancel) for an ad
// change set. AgencyCards.change(root, theme, data, actions); the data shape
// and the DOM hooks are written down in docs/change-card.md.
import { el, normalizeTheme, createCardRoot, logoElement, lineIcon, formatMoney, fillTemplate, sendToHost, promptText } from "./core.js";

const STAGES = ["draft", "approved", "published", "partially_published", "failed", "cancelled"];
const PUBLISHED_STAGES = ["published", "partially_published", "failed"];
const HELD_OFF_MAX = 400;

// Title for each stage: the words before the emphasis word, the emphasis word.
function titleParts(stage, lineCount) {
  const plural = lineCount === 1 ? "" : "s";
  return {
    draft: [`${lineCount} change${plural} waiting for `, "approval"],
    approved: ["Approved and ready to ", "publish"],
    published: ["Published. Here's what's ", "live"],
    partially_published: ["Some changes ", "failed"],
    failed: ["Publish ", "failed"],
    cancelled: ["This set was ", "canceled"],
  }[stage];
}

const STEP_LABELS = ["Draft", "Approve", "Publish"];

// Pill text and tone for each line result. Tones are styled in styles-change.css.
const RESULT_PILLS = {
  pending: ["To do", "pending"],
  ok: ["Done", "ok"],
  noop: ["No change", "noop"],
  invalid: ["Broken", "broken"],
  failed: ["Broken", "broken"],
  stale: ["Watch", "watch"],
};

const FIELD_LABELS = {
  daily_budget_usd: "Daily budget",
  status: "On/off",
  end_time: "End date",
  name: "Name",
  create_ad: "New ad",
  ad_status: "On/off",
  ad_name: "Name",
  ad_url_tags: "URL parameters",
  ad_primary_text: "Primary text",
  ad_headline: "Headline",
  ad_description: "Description",
  ad_cta: "Call to action",
  ad_link: "Link",
};

const LEVEL_LABELS = { adset: "Ad set", campaign: "Campaign", ad: "Ad" };

const NOTE_LABEL = "Note: approval reference, what to change, or why you're canceling";
const NOTE_PLACEHOLDER = "Re: December budget changes";

let noteCounter = 0;

function formatValue(field, value) {
  if (field === "daily_budget_usd" && value) return formatMoney(value) + "/day";
  if (field === "status" || field === "ad_status") return value === "ACTIVE" ? "On" : value === "PAUSED" ? "Off" : value || "(blank)";
  return value || "(blank)";
}

function levelLabel(level) {
  return LEVEL_LABELS[level] || level;
}

function requireText(data, name) {
  if (typeof data[name] !== "string" || !data[name].trim()) throw new Error(`data.${name} is missing`);
}

function checkData(data, actions) {
  if (!data || typeof data !== "object") throw new Error("data is missing");
  for (const name of ["client_label", "client_key", "platform", "change_set_id", "approver"]) requireText(data, name);
  if (!STAGES.includes(data.stage)) throw new Error("data.stage is not a known stage");
  if (!Array.isArray(data.lines)) throw new Error("data.lines is missing");
  data.lines.forEach((line, index) => {
    for (const name of ["level", "field", "name", "result"]) {
      if (typeof line[name] !== "string") throw new Error(`data.lines[${index}].${name} is missing`);
    }
  });
  const prompts = actions && actions.change;
  if (!prompts || typeof prompts !== "object") throw new Error("actions.change is missing");
  const needed = {
    draft: ["approve", "approve_with_note", "edit", "cancel", "cancel_with_note"],
    approved: ["publish", "cancel", "cancel_with_note"],
    published: ["read_state", "turn_on"],
    partially_published: ["read_state", "turn_on", "retry"],
    failed: ["read_state", "turn_on", "retry"],
    cancelled: [],
  }[data.stage];
  for (const key of needed) {
    if (typeof prompts[key] !== "string" || !prompts[key]) throw new Error(`actions.change.${key} is missing`);
  }
  return prompts;
}

/* -------------------------------------------------------------- header */

function buildHeader(data, theme, isPublished) {
  const header = el("div", { className: "ac-header", dataAc: "header" });
  if (theme.motif.slant) header.append(el("div", { className: "ac-slant", dataAc: "slant", attributes: { "aria-hidden": "true" } }));
  header.append(el("div", { className: "ac-eyebrow-row" }, logoElement(theme), el("span", { className: "ac-eyebrow", dataAc: "eyebrow", text: `${data.client_label} · ${data.platform} ad change manager` })));

  const [lead, emphasis] = titleParts(data.stage, data.lines.length);
  header.append(el("div", { className: "ac-title", dataAc: "title" }, lead, el("em", { text: emphasis }), "."));

  const current = isPublished ? 2 : data.stage === "approved" ? 1 : 0;
  const stepper = el("div", { className: "ac-stepper", dataAc: "stepper" });
  STEP_LABELS.forEach((label, index) => {
    const state = index < current ? "done" : index === current ? "current" : "todo";
    stepper.append(el("span", { className: "ac-step", dataAc: "stage-pill", attributes: { "data-state": state }, text: label }));
  });
  header.append(stepper);
  return header;
}

/* ---------------------------------------------------------- on/off note */

function splitHeadsUp(text) {
  const parts = String(text || "").match(/Heads up:[^]*?(?=Heads up:|$)/g) || [];
  return parts.map((part) => part.replace(/^Heads up:\s*/, "").trim()).filter(Boolean);
}

function onOffHeading(data, isPublished) {
  if (isPublished) return `Written to ${data.platform}`;
  if (data.stage === "approved") return `Approved, not sent to ${data.platform} yet`;
  if (data.stage === "cancelled") return `Canceled, nothing sent to ${data.platform}`;
  return `Nothing sent to ${data.platform} yet`;
}

function buildObjectLine(line) {
  return el("div", {}, el("span", { className: "ac-muted", text: `${levelLabel(line.level)} · ` }), el("span", { className: "ac-mono", text: line.name }));
}

function buildOnOff(data, isPublished, headsUp) {
  const section = el("div", { className: "ac-onoff", dataAc: "onoff" });
  section.append(el("div", { className: "ac-onoff-head", dataAc: "onoff-head" }, el("span", { className: "ac-onoff-icon" }, lineIcon(isPublished ? "upload" : "lock", 18)), el("span", { text: onOffHeading(data, isPublished) })));

  const asks = data.lines.filter((line) => (line.field === "status" || line.field === "ad_status") && line.result !== "invalid" && line.result !== "noop" && (!isPublished || line.result === "ok"));
  const turnsOn = asks.filter((line) => line.requested === "ACTIVE");
  const turnsOff = asks.filter((line) => line.requested === "PAUSED");
  const verb = isPublished ? "Turned" : "Turns";
  const anyChange = turnsOn.length > 0 || turnsOff.length > 0;

  const grid = el("div", { className: "ac-onoff-grid" });
  const addRow = (label, children) => grid.append(el("div", { className: "ac-onoff-row", dataAc: "onoff-row" }, el("span", { className: "ac-muted", text: label }), el("div", {}, children)));
  if (turnsOn.length) addRow(`${verb} on`, turnsOn.map(buildObjectLine));
  if (turnsOff.length) addRow(`${verb} off`, turnsOff.map(buildObjectLine));
  addRow(anyChange ? "Everything else" : "On/off", el("div", { text: anyChange ? "Keeps its current on/off status" : "Nothing turns on or off. Everything keeps its current status." }));
  section.append(grid);

  for (const note of headsUp) {
    section.append(el("div", { className: "ac-heads-up" }, el("span", { className: "ac-heads-up-icon" }, lineIcon("alert", 16)), el("span", { dataAc: "heads-up", text: note.charAt(0).toUpperCase() + note.slice(1) })));
  }
  return section;
}

/* ---------------------------------------------------------------- lines */

function buildLine(line, index, headsUp) {
  const [pillText, pillTone] = RESULT_PILLS[line.result] || RESULT_PILLS.pending;
  const number = String(line.line_no || index + 1).padStart(2, "0");
  const left = el("div", { className: "ac-line-main" });
  left.append(el("div", { className: "ac-line-label ac-muted", dataAc: "line-label", text: `${number} · ${levelLabel(line.level)} · ${FIELD_LABELS[line.field] || line.field}` }));
  left.append(el("div", { className: "ac-line-name ac-mono", dataAc: "line-name", text: line.name }));

  const change = el("div", { className: "ac-line-change" });
  if (line.field === "create_ad") {
    change.append(el("span", { className: "ac-line-after", dataAc: "line-after", text: line.requested }));
  } else {
    change.append(
      el("span", { className: "ac-line-before", dataAc: "line-before", text: formatValue(line.field, line.before) }),
      el("span", { className: "ac-line-arrow", attributes: { "aria-hidden": "true" }, text: "→" }),
      el("span", { className: "ac-line-after", dataAc: "line-after", text: formatValue(line.field, line.after || line.requested) })
    );
  }
  left.append(change);

  const why = line.reason || line.error || "";
  const repeated = headsUp.some((note) => note.includes(line.name));
  if (why && !repeated) {
    const isProblem = line.result === "invalid" || line.result === "failed";
    left.append(el("div", { className: "ac-line-why" + (isProblem ? " ac-line-why-problem" : ""), text: why }));
  }

  return el("div", { className: "ac-line", dataAc: "line", attributes: { "data-result": line.result } }, left, el("span", { className: "ac-pill ac-pill-" + pillTone, dataAc: "line-pill", text: pillText }));
}

/* ------------------------------------------------------------- delivery */

function buildDelivery(data) {
  const section = el("div", { className: "ac-delivery", dataAc: "delivery" }, el("div", { className: "ac-delivery-head ac-muted", text: `Live in ${data.platform} right now` }));
  for (const item of data.delivery) {
    const [text, tone] = item.delivering ? ["Delivering", "good"] : item.status === "ACTIVE" ? ["On, not delivering", "watch"] : ["Off", "noop"];
    section.append(el("div", { className: "ac-delivery-row", dataAc: "delivery-row" }, el("span", { className: "ac-mono", text: item.name }), el("span", { className: "ac-pill ac-pill-" + tone, text })));
  }
  return section;
}

/* -------------------------------------------------------------- actions */

function buildActions(data, prompts, theme) {
  const stage = data.stage;
  if (stage === "cancelled") return null;
  const hasNote = stage === "draft" || stage === "approved";
  const area = el("div", { className: "ac-actions", dataAc: "actions" });

  const noteId = "ac-change-note-" + ++noteCounter;
  const errorId = noteId + "-error";
  const input = el("input", { attributes: { id: noteId, type: "text", placeholder: NOTE_PLACEHOLDER, "aria-describedby": errorId, autocomplete: "off" } });
  const noteError = el("div", { className: "ac-note-error", dataAc: "note-error", attributes: { id: errorId, "aria-live": "polite" } });
  if (hasNote) {
    input.addEventListener("input", () => (noteError.textContent = ""));
    area.append(el("div", { className: "ac-note", dataAc: "note" }, el("label", { className: "ac-note-label ac-muted", attributes: { for: noteId }, text: NOTE_LABEL }), input, noteError));
  }

  const sent = el("div", { className: "ac-sent ac-muted", dataAc: "sent", attributes: { "aria-live": "polite" } });
  const buttons = el("div", { className: "ac-buttons", dataAc: "buttons" });
  const noteText = () => input.value.trim();
  const values = (extra) => Object.assign({ client: data.client_key, change_set: data.change_set_id, approver: data.approver, platform: data.platform }, extra);

  const addButton = (action, label, primary, getMessage) => {
    const button = el("button", { className: "ac-button" + (primary ? " ac-button-primary" : ""), attributes: { type: "button", "data-action": action }, text: label + " ↗" });
    button.addEventListener("click", () => {
      const message = getMessage();
      if (message === null) return;
      if (sendToHost(message)) {
        sent.textContent = "Sent: " + message;
        button.textContent = label + " · sent";
      } else {
        sent.textContent = "Not sent: this chat did not give the card a way to send messages.";
      }
    });
    buttons.append(button);
  };

  const cancelMessage = () => {
    const note = noteText();
    return note ? fillTemplate(prompts.cancel_with_note, values({ note })) : fillTemplate(prompts.cancel, values());
  };

  if (stage === "draft") {
    if (!data.lines.some((line) => line.result === "invalid")) {
      addButton("approve", "Approve", true, () => {
        const note = noteText();
        if (data.require_ref && !note) {
          noteError.textContent = "Add the client's approval reference first.";
          return null;
        }
        return note ? fillTemplate(prompts.approve_with_note, values({ note })) : fillTemplate(prompts.approve, values());
      });
    }
    addButton("edit", "Request edit", false, () => {
      const note = noteText();
      if (!note) {
        noteError.textContent = "Say what to change first.";
        return null;
      }
      return fillTemplate(prompts.edit, values({ note }));
    });
    addButton("cancel", "Cancel set", false, cancelMessage);
  } else if (stage === "approved") {
    addButton("publish", `Publish to ${data.platform}`, true, () => fillTemplate(prompts.publish, values()));
    addButton("cancel", "Cancel set", false, cancelMessage);
  } else {
    // Campaign names come from the data: one line each, capped.
    for (const campaign of (data.held_off || []).map((name) => promptText(name, HELD_OFF_MAX))) {
      addButton("turn-on", `Turn on ${campaign} too`, false, () => fillTemplate(prompts.turn_on, values({ campaign })));
    }
    if (stage !== "published") addButton("retry", "Retry publish", true, () => fillTemplate(prompts.retry, values()));
    addButton("read", "Read current state", false, () => fillTemplate(prompts.read_state, values()));
  }

  area.append(buttons, sent);
  return area;
}

/* ----------------------------------------------------------------- card */

export function renderChangeCard(root, theme, data, actions) {
  const normalized = normalizeTheme(theme);
  const prompts = checkData(data, actions);
  const isPublished = PUBLISHED_STAGES.includes(data.stage);
  const headsUp = splitHeadsUp(data.on_off);

  const card = createCardRoot(root, normalized, "ac-change");
  card.setAttribute("role", "group");
  card.setAttribute("aria-label", `${data.client_label} change set, ${data.stage.replace("_", " ")}, ${data.lines.length} ${data.lines.length === 1 ? "line" : "lines"}`);

  card.append(buildHeader(data, normalized, isPublished), buildOnOff(data, isPublished, headsUp));
  card.append(el("div", { className: "ac-lines", dataAc: "lines" }, data.lines.map((line, index) => buildLine(line, index, headsUp))));
  if (Array.isArray(data.delivery) && data.delivery.length) card.append(buildDelivery(data));
  const actionArea = buildActions(data, prompts, normalized);
  if (actionArea) card.append(actionArea);
  return card;
}
