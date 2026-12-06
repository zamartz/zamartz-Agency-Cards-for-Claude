// Data card. AgencyCards.data(root, theme, data, actions); see docs/data-card.md.
import {
  el, lineIcon, logoElement, normalizeTheme, createCardRoot, arrowFor, directionOfText,
  fillTemplate, dataTemplateValues, dataCardFacts, matchesWhen, sendToHost, promptText,
} from "./core.js";
import { renderChart, isWideChart } from "./charts.js";

const FLAG_LABELS = { risk: "Risk", watch: "Watch", resolved: "Resolved", context: "Context" };
const EMPTY_COUNT_TEXT = "Tick what you need; they're built together";
// An Investigate prompt comes from the data, not the actions: one line, capped.
const INVESTIGATE_MAX = 500;

function requireData(data) {
  if (!data || typeof data !== "object") throw new Error("data is missing");
  for (const field of ["client_label", "client_key", "source", "period", "compare", "dek", "bottom"]) {
    if (typeof data[field] !== "string" || !data[field]) throw new Error(`data.${field} is missing`);
  }
  if (!Array.isArray(data.title) || data.title.length !== 3) throw new Error("data.title needs three parts");
  if (!Array.isArray(data.kpis) || data.kpis.length === 0) throw new Error("data.kpis is missing");
}

/* --------------------------------------------------------------- header */

function buildHeader(data, theme) {
  const logo = logoElement(theme);
  const header = el("div", { className: "ac-header", dataAc: "header" });
  if (theme.motif.slant) header.append(el("div", { className: "ac-slant", dataAc: "slant", attributes: { "aria-hidden": "true" } }));
  if (theme.motif.mark) header.append(el("div", { className: "ac-mark", dataAc: "mark", text: "///", attributes: { "aria-hidden": "true" } }));
  header.append(
    el("div", { className: "ac-hd ac-brandline" }, logo, el("span", { className: "ac-eyebrow", dataAc: "eyebrow", text: `${data.client_label} · ${data.source} · ${data.period} vs ${data.compare}` })),
    el("div", { className: "ac-hd ac-title", dataAc: "title" }, data.title[0], el("em", { text: data.title[1] }), data.title[2]),
    el("div", { className: "ac-hd ac-dek", dataAc: "dek", text: data.dek })
  );
  return header;
}

/* ----------------------------------------------------------------- KPIs */

function buildKpis(data) {
  const row = el("div", { className: "ac-kpis", dataAc: "kpis", style: `--ac-kpi-count:${data.kpis.length}` });
  for (const kpi of data.kpis) {
    const arrowClass = kpi.hero ? "ac-arrow ac-white" : kpi.good ? "ac-arrow ac-good" : "ac-arrow ac-bad";
    row.append(
      el("div", { className: "ac-kpi", dataAc: "kpi", attributes: { "data-hero": kpi.hero ? "" : null } },
        el("div", { className: "ac-kpi-label", dataAc: "kpi-label", text: kpi.label }),
        el("div", { className: "ac-kpi-value", dataAc: "kpi-value", text: kpi.value }),
        el("div", { className: "ac-kpi-delta", dataAc: "kpi-delta" },
          el("span", { className: arrowClass, dataAc: "arrow", text: arrowFor(kpi.dir), attributes: { "aria-hidden": "true" } }),
          `${kpi.delta} vs ${kpi.prev}`),
        el("div", { className: "ac-kpi-basis", dataAc: "kpi-basis", text: kpi.basis }))
    );
  }
  return row;
}

/* ---------------------------------------------------------------- flags */

function buildFlags(data, onInvestigate, values) {
  const list = el("div", { className: "ac-sec ac-flags", dataAc: "flags" });
  for (const flag of data.flags) {
    const tone = FLAG_LABELS[flag.tone] ? flag.tone : "context";
    const element = el("div", { className: "ac-flag", dataAc: "flag", attributes: { "data-tone": tone } },
      lineIcon(tone, 16),
      el("span", { className: "ac-flag-text" }, el("b", { text: FLAG_LABELS[tone] + ": " }), flag.text));
    if (flag.investigate) {
      element.append(el("button", { className: "ac-go", dataAc: "investigate", text: "Investigate ↗", attributes: { type: "button" }, on: { click: () => onInvestigate(promptText(fillTemplate(flag.investigate, values), INVESTIGATE_MAX)) } }));
    }
    list.append(element);
  }
  return list;
}

/* --------------------------------------------------------------- charts */

function buildCharts(data) {
  const charts = data.charts.slice(0, 2);
  const lone = charts.length === 1 && isWideChart(charts[0].type);
  const row = el("div", { className: "ac-charts" + (lone ? " ac-one-wide" : ""), dataAc: "charts" });
  for (const chart of charts) row.append(renderChart(chart, { span: lone ? "full" : "half", source: data.source }));
  return el("div", { className: "ac-sec ac-charts-sec" }, row);
}

/* ---------------------------------------------------------------- table */

function buildCell(cell, isTotal) {
  const td = el("td");
  if (Array.isArray(cell)) {
    td.append(el("span", { className: "ac-arrow " + (cell[1] ? "ac-good" : "ac-bad"), dataAc: "arrow", text: arrowFor(directionOfText(cell[0])), attributes: { "aria-hidden": "true" } }), String(cell[0]));
  } else if (cell && typeof cell === "object" && cell.pill) {
    td.append(el("span", { className: "ac-pill", dataAc: "pill", text: cell.pill, attributes: { "data-health": cell.pill } }));
  } else {
    td.textContent = cell === null || cell === undefined ? "" : String(cell);
  }
  return td;
}

function buildTable(data) {
  const table = data.table;
  const element = el("table", { className: "ac-table", dataAc: "table" });
  const headRow = el("tr");
  table.cols.forEach((column, index) => headRow.append(el("th", { className: index > 1 ? "ac-num" : "", text: column })));
  element.append(headRow);
  const addRow = (row, isTotal) => {
    const cells = Array.isArray(row) ? row : row.cells || [];
    const line = el("tr", { dataAc: isTotal ? "total" : null, className: isTotal ? "ac-total" : "" });
    cells.forEach((cell, index) => {
      const td = buildCell(cell, isTotal);
      if (index > 1) td.className = "ac-num";
      line.append(td);
    });
    element.append(line);
  };
  table.rows.forEach((row) => addRow(row, false));
  if (table.total) addRow(table.total, true);
  const pulled = data.pulled ? ` · pulled ${data.pulled}` : "";
  return el("div", { className: "ac-sec ac-table-row", dataAc: "table-row" },
    el("div", { className: "ac-chart-title ac-table-title", dataAc: "table-title", text: table.title }),
    el("div", { className: "ac-table-scroll" }, element),
    el("div", { className: "ac-source", dataAc: "source", text: `Source: ${data.source} · ${table.basis}${pulled}` }));
}

/* -------------------------------------------------------------- actions */

function buildActions(data, actions, sentLine, announce) {
  const facts = dataCardFacts(data);
  const values = dataTemplateValues(data);
  const visible = (entries) => (Array.isArray(entries) ? entries : []).filter((entry) => matchesWhen(entry.when, facts));
  const steps = visible(actions.steps);
  const groups = { files: visible(actions.files), messages: visible(actions.messages) };

  const footer = el("div", { className: "ac-actions", dataAc: "actions" });

  if (steps.length) {
    const stepRow = el("div", { className: "ac-steps", dataAc: "steps" });
    for (const step of steps) {
      stepRow.append(el("button", { text: step.label, attributes: { type: "button" }, on: { click: () => announce(fillTemplate(step.prompt, values)) } }));
    }
    footer.append(el("div", { className: "ac-group-label", text: "Next steps" }), stepRow);
  }

  const tiles = [];
  const ticked = {};
  const chosen = {};
  const refresh = () => {
    const picked = tiles.filter((tile) => ticked[tile.entry.key]);
    build.disabled = picked.length === 0;
    build.textContent = picked.length ? `Build ${picked.length} selected` : "Build selected";
    count.textContent = picked.length ? picked.map((tile) => tile.entry.label).join(" · ") : EMPTY_COUNT_TEXT;
    handoff.replaceChildren();
    if (!picked.length) return;
    const order = [];
    const kits = {};
    for (const tile of picked) {
      const name = handoffName(tile.entry, chosen[tile.entry.key]);
      if (!kits[name]) {
        kits[name] = [];
        order.push(name);
      }
      if (tile.entry.kit && !kits[name].includes(tile.entry.kit)) kits[name].push(tile.entry.kit);
    }
    handoff.append("Hands off to: ");
    order.forEach((name, index) => {
      if (index) handoff.append(" · ");
      handoff.append(el("b", { text: name }));
      if (kits[name].length) handoff.append(` (${kits[name].join(", ")})`);
    });
  };

  const buildTile = (entry, group) => {
    const formats = Array.isArray(entry.format) ? entry.format : null;
    chosen[entry.key] = formats ? formats[0] : entry.format;
    const checkbox = el("input", { attributes: { type: "checkbox" } });
    const tile = el("div", { className: "ac-tile", dataAc: "tile", attributes: { "data-key": entry.key } },
      el("label", {}, checkbox, el("span", {}, entry.label, entry.tag ? el("span", { className: "ac-tag", text: entry.tag }) : null, entry.hint ? el("small", { text: entry.hint }) : null)));
    const set = (value) => {
      ticked[entry.key] = value;
      checkbox.checked = value;
      tile.classList.toggle("on", value);
      refresh();
    };
    checkbox.addEventListener("change", () => set(checkbox.checked));
    if (formats) {
      const select = el("select", { attributes: { "aria-label": entry.label + " format" } }, formats.map((format) => el("option", { text: format, attributes: { value: format } })));
      select.addEventListener("change", () => {
        chosen[entry.key] = select.value;
        set(true);
      });
      tile.append(select);
    }
    tiles.push({ entry, group });
    return tile;
  };

  const columns = el("div", { className: "ac-cols" });
  const labels = { files: "Files", messages: "Messages" };
  for (const group of ["files", "messages"]) {
    if (!groups[group].length) continue;
    const tileList = el("div", { className: "ac-tiles", dataAc: group }, groups[group].map((entry) => buildTile(entry, group)));
    columns.append(el("div", { className: "ac-col ac-col-" + group }, el("div", { className: "ac-group-label", text: labels[group] }), tileList));
  }

  const count = el("span", { className: "ac-count", dataAc: "count", text: EMPTY_COUNT_TEXT });
  const handoff = el("div", { className: "ac-handoff", dataAc: "handoff" });
  const build = el("button", { className: "ac-build", dataAc: "build", text: "Build selected", attributes: { type: "button", disabled: true } });

  const tileValues = (tile) => Object.assign({}, values, { format: chosen[tile.entry.key], skill: tile.entry.skill, kit: tile.entry.kit });
  build.addEventListener("click", () => {
    const picked = tiles.filter((tile) => ticked[tile.entry.key]);
    const config = actions.build || {};
    const phrases = picked.filter((tile) => tile.entry.prompt).map((tile) => fillTemplate(tile.entry.prompt, tileValues(tile)));
    const items = phrases.length ? phrases.join(config.separator !== undefined ? config.separator : "; ") : config.empty !== undefined ? config.empty : "nothing else";
    const anyFile = picked.some((tile) => tile.group === "files");
    let message = fillTemplate(config.prompt || "Build in one pass: {items}.", Object.assign({}, values, { items }));
    for (const tile of picked) {
      const followup = !anyFile && tile.entry.followup_without_files ? tile.entry.followup_without_files : tile.entry.followup;
      if (followup) message += " " + fillTemplate(followup, tileValues(tile));
    }
    announce(message);
  });

  if (tiles.length) {
    footer.append(columns, el("div", { className: "ac-bar" }, build, count), handoff);
    refresh();
  }
  footer.append(sentLine);
  return footer;
}

function handoffName(entry, format) {
  if (typeof entry.skill === "string" && entry.skill) return entry.skill;
  if (entry.connector) return `${format} connector` + (entry.approval ? ", after your approval" : "");
  return "written here in chat";
}

/* ------------------------------------------------------------ the card */

export function renderDataCard(root, theme, data, actions) {
  requireData(data);
  const normalized = normalizeTheme(theme);
  const card = createCardRoot(root, normalized, "ac-data");
  card.setAttribute("role", "region");
  card.setAttribute("aria-label", `${data.source} overview for ${data.client_label}, ${data.period}`);

  const sentLine = el("div", { className: "ac-sent", dataAc: "sent" });
  const announce = (message) => {
    if (sendToHost(message)) sentLine.textContent = "Sent: " + message;
  };

  card.append(buildHeader(data, normalized), buildKpis(data));
  if (Array.isArray(data.flags) && data.flags.length) card.append(buildFlags(data, announce, dataTemplateValues(data)));
  if (Array.isArray(data.charts) && data.charts.length) card.append(buildCharts(data));
  if (data.table && Array.isArray(data.table.cols) && Array.isArray(data.table.rows)) card.append(buildTable(data));
  card.append(el("div", { className: "ac-sec ac-bottom-sec" }, el("div", { className: "ac-bottom", dataAc: "bottom" }, el("b", { text: "Bottom line: " }), data.bottom)));
  if (actions && typeof actions === "object") card.append(buildActions(data, actions, sentLine, announce));
  else card.append(el("div", { className: "ac-sec" }, sentLine));
  return card;
}
