// Charts for the data card: line, bars, columns, stacked, donut, gauge.
// Every chart is drawn as SVG with colors from CSS variables (--ac-series-1..4,
// --ac-bad) and sized by its viewBox, so it scales to its box. The `wide`
// flags decide the layout: a lone chart takes the full row only when its type
// is wide; donut and gauge always stay half width with a breakdown list beside
// them.
import { el, svgElement, svgText, svgRoot, formatValue as formatByFormat, formatMoneyCompact } from "./core.js";

/**
 * Label text for a chart value. `fmt` ("money" | "num" | "pct") wins when the
 * chart gives it; otherwise the older `format` field applies. With neither,
 * the value is money.
 */
function formatChartValue(value, chart) {
  const number = Number(value);
  if (chart.fmt === "pct") return Math.round(number * 10) / 10 + "%";
  if (chart.fmt === "num") return number >= 1000 ? Math.round(number / 100) / 10 + "k" : String(Math.round(number));
  if (chart.fmt === "money" || (!chart.fmt && !chart.format)) return number >= 1000 ? formatMoneyCompact(number) : "$" + Math.round(number * 100) / 100;
  return formatByFormat(number, chart.format);
}

export const CHART_TYPES = Object.freeze({
  line: { wide: true },
  bars: { wide: true },
  columns: { wide: true },
  stacked: { wide: true },
  donut: { wide: false },
  gauge: { wide: false },
});

/** True when a chart of this type may take the full row on its own. */
export function isWideChart(type) {
  return Boolean(CHART_TYPES[type] && CHART_TYPES[type].wide);
}

const seriesColor = (index) => `var(--ac-series-${(index % 4) + 1})`;
const toneColor = (tone) => (tone === "good" ? "var(--ac-good)" : tone === "bad" ? "var(--ac-bad)" : seriesColor(0));

function strongText(x, y, content, anchor) {
  return svgText(x, y, content, anchor, { class: "ac-strong" });
}

function worstRing(shape, index) {
  shape.setAttribute("class", "ac-worst");
  shape.setAttribute("data-ac", "worst");
  shape.setAttribute("data-index", String(index));
  return shape;
}

function indexOfLargest(values) {
  return values.indexOf(Math.max(...values));
}

/* ----------------------------------------------------------------- line */

function drawLine(chart, width, height) {
  const svg = svgRoot(width, height, chart.title);
  const values = chart.values || [];
  const previous = chart.prev || [];
  if (values.length < 2) return svg;
  const everything = values.concat(previous);
  const minimum = Math.min(...everything) * 0.95;
  const maximum = Math.max(...everything) * 1.04;
  const left = 44, right = 10, top = 14, bottom = 22;
  const point = (value, index, count) => [
    left + (index * (width - left - right)) / (count - 1),
    top + (height - top - bottom) * (1 - (value - minimum) / (maximum - minimum)),
  ];
  for (const gridValue of [minimum, (minimum + maximum) / 2, maximum]) {
    const y = point(gridValue, 0, 2)[1];
    svg.append(svgElement("line", { x1: left, x2: width - right, y1: y, y2: y, class: "ac-grid" }), svgText(left - 4, y + 4, formatChartValue(gridValue, chart), "end"));
  }
  if (chart.marker) {
    const x = point(0, chart.marker[0], values.length)[0];
    svg.append(svgElement("line", { x1: x, x2: x, y1: top - 4, y2: height - bottom, class: "ac-marker" }), svgText(x + 4, top + 2, chart.marker[1], "start", { class: "ac-strong" }));
  }
  if (previous.length > 1) {
    svg.append(svgElement("polyline", { points: previous.map((value, index) => point(value, index, previous.length).join(",")).join(" "), class: "ac-prev-line" }));
  }
  const points = values.map((value, index) => point(value, index, values.length));
  svg.append(svgElement("polyline", { points: points.map((p) => p.join(",")).join(" "), class: "ac-main-line" }));
  if (chart.better === "down") {
    const worst = indexOfLargest(values);
    const [x, y] = points[worst];
    svg.append(
      worstRing(svgElement("circle", { cx: x, cy: y, r: 5 }), worst),
      svgElement("circle", { cx: x, cy: y, r: 2.5, class: "ac-dot" }),
      strongText(x - 8, y + 3, formatChartValue(values[worst], chart), "end")
    );
  } else {
    const [x, y] = points[points.length - 1];
    svg.append(svgElement("circle", { cx: x, cy: y, r: 3.5, class: "ac-dot" }));
  }
  const labels = chart.labels || [];
  if (labels[0] !== undefined) svg.append(svgText(left, height - 6, labels[0]));
  if (labels[1] !== undefined) svg.append(svgText(width - right, height - 6, labels[1], "end"));
  return svg;
}

/* ----------------------------------------------------------------- bars */

function drawBars(chart, width) {
  const full = width > 400;
  const items = chart.items || [];
  const labelWidth = full ? 140 : 96;
  const valueWidth = 48;
  const rowHeight = full ? 30 : 26;
  const svg = svgRoot(width, items.length * rowHeight + 8, chart.title);
  const maximum = Math.max(...items.map((item) => item[1]), 1);
  const worst = chart.better === "down" ? indexOfLargest(items.map((item) => item[1])) : -1;
  items.forEach((item, index) => {
    const y = 4 + index * rowHeight;
    const length = ((width - labelWidth - valueWidth) * item[1]) / maximum;
    svg.append(svgText(labelWidth - 8, y + rowHeight / 2 + 4, item[0], "end"));
    svg.append(svgElement("rect", { x: labelWidth, y: y + 6, width: Math.max(length, 1), height: rowHeight - 12, rx: 3, fill: toneColor(item[2]) }));
    svg.append(strongText(labelWidth + length + 6, y + rowHeight / 2 + 4, formatChartValue(item[1], chart), "start"));
    if (index === worst) svg.append(worstRing(svgElement("rect", { x: labelWidth - 2, y: y + 4, width: Math.max(length, 1) + 4, height: rowHeight - 8, rx: 5 }), index));
  });
  return svg;
}

/* -------------------------------------------------------------- columns */

function drawColumns(chart, width, height) {
  const items = chart.items || [];
  const svg = svgRoot(width, height, chart.title);
  const left = 10, right = 10, top = 22, bottom = 22;
  const slot = (width - left - right) / Math.max(items.length, 1);
  const columnWidth = Math.min(slot * 0.6, 56);
  const maximum = Math.max(...items.map((item) => item[1]), 1);
  const worst = chart.better === "down" ? indexOfLargest(items.map((item) => item[1])) : -1;
  svg.append(svgElement("line", { x1: left, x2: width - right, y1: height - bottom, y2: height - bottom, class: "ac-grid" }));
  items.forEach((item, index) => {
    const centre = left + slot * index + slot / 2;
    const columnHeight = Math.max(((height - top - bottom) * item[1]) / maximum, 1);
    const y = height - bottom - columnHeight;
    svg.append(svgElement("rect", { x: centre - columnWidth / 2, y, width: columnWidth, height: columnHeight, rx: 2, fill: seriesColor(0) }));
    svg.append(strongText(centre, y - 6, formatChartValue(item[1], chart), "middle"));
    svg.append(svgText(centre, height - 6, item[0], "middle"));
    if (index === worst) svg.append(worstRing(svgElement("rect", { x: centre - columnWidth / 2 - 2, y: y - 2, width: columnWidth + 4, height: columnHeight + 4, rx: 4 }), index));
  });
  return svg;
}

/* -------------------------------------------------------------- stacked */

function drawStacked(chart, width, height) {
  const labels = chart.labels || [];
  const series = (chart.series || []).slice(0, 4);
  const svg = svgRoot(width, height, chart.title);
  const left = 10, right = 10, top = 22, bottom = 22;
  const slot = (width - left - right) / Math.max(labels.length, 1);
  const columnWidth = Math.min(slot * 0.6, 64);
  const totals = labels.map((label, index) => series.reduce((sum, entry) => sum + (entry.values[index] || 0), 0));
  const maximum = Math.max(...totals, 1);
  svg.append(svgElement("line", { x1: left, x2: width - right, y1: height - bottom, y2: height - bottom, class: "ac-grid" }));
  labels.forEach((label, index) => {
    const centre = left + slot * index + slot / 2;
    let y = height - bottom;
    series.forEach((entry, seriesIndex) => {
      const segment = ((height - top - bottom) * (entry.values[index] || 0)) / maximum;
      y -= segment;
      svg.append(svgElement("rect", { x: centre - columnWidth / 2, y, width: columnWidth, height: Math.max(segment, 0), fill: seriesColor(seriesIndex), class: "ac-segment" }));
    });
    svg.append(strongText(centre, y - 6, formatChartValue(totals[index], chart), "middle"));
    svg.append(svgText(centre, height - 6, label, "middle"));
  });
  return svg;
}

function stackedLegend(chart) {
  const legend = el("div", { className: "ac-legend", dataAc: "legend" });
  (chart.series || []).slice(0, 4).forEach((entry, index) => {
    legend.append(el("span", { className: "ac-legend-item" }, el("span", { className: "ac-swatch", style: `background:${seriesColor(index)}` }), entry.name));
  });
  return legend;
}

/* ----------------------------------------------------- donut and gauge */

function breakdownList(rows) {
  const list = el("div", { className: "ac-breakdown", dataAc: "breakdown" });
  for (const [swatch, label, value] of rows) {
    list.append(el("div", { className: "ac-breakdown-row" }, el("span", { className: "ac-swatch", style: `background:${swatch}` }), el("span", { className: "ac-breakdown-label", text: label }), el("span", { className: "ac-breakdown-value", text: value })));
  }
  return list;
}

function drawDonut(chart) {
  const items = (chart.items || []).slice(0, 4);
  const total = items.reduce((sum, item) => sum + item[1], 0) || 1;
  const svg = svgElement("svg", { viewBox: "0 0 120 120", class: "ac-ring", role: "img", "aria-label": chart.title });
  const outer = 52, inner = 34;
  const at = (angle, radius) => [60 + radius * Math.cos(angle), 60 + radius * Math.sin(angle)];
  let start = -Math.PI / 2;
  items.forEach((item, index) => {
    const end = start + (2 * Math.PI * item[1]) / total;
    const large = end - start > Math.PI ? 1 : 0;
    const [x0, y0] = at(start, outer), [x1, y1] = at(end, outer), [x2, y2] = at(end, inner), [x3, y3] = at(start, inner);
    svg.append(svgElement("path", { d: `M${x0},${y0}A${outer},${outer} 0 ${large} 1 ${x1},${y1}L${x2},${y2}A${inner},${inner} 0 ${large} 0 ${x3},${y3}Z`, fill: seriesColor(index), class: "ac-slice" }));
    start = end;
  });
  const center = svgText(60, 64, formatChartValue(total, chart), "middle", { "font-size": "13", "font-weight": "500", class: "ac-strong" });
  svg.append(center);
  const list = breakdownList(items.map((item, index) => [seriesColor(index), item[0], Math.round((100 * item[1]) / total) + "%"]));
  return el("div", { className: "ac-ring-row" }, svg, list);
}

function drawGauge(chart) {
  const maximum = Number(chart.max) > 0 ? Number(chart.max) : 1;
  const fraction = Math.min(Math.max(Number(chart.value) / maximum, 0), 1);
  const svg = svgElement("svg", { viewBox: "0 0 120 76", class: "ac-ring", role: "img", "aria-label": chart.title });
  const radius = 50, centerX = 60, centerY = 62;
  const at = (share, distance) => [centerX + distance * Math.cos(Math.PI - Math.PI * share), centerY - distance * Math.sin(Math.PI - Math.PI * share)];
  const [startX, startY] = at(0, radius), [endX, endY] = at(1, radius), [valueX, valueY] = at(fraction, radius);
  svg.append(svgElement("path", { d: `M${startX},${startY}A${radius},${radius} 0 0 1 ${endX},${endY}`, class: "ac-gauge-track" }));
  if (fraction > 0) svg.append(svgElement("path", { d: `M${startX},${startY}A${radius},${radius} 0 0 1 ${valueX},${valueY}`, class: "ac-gauge-value", stroke: seriesColor(0) }));
  if (chart.target !== undefined && chart.target !== null) {
    const share = Math.min(Math.max(Number(chart.target) / maximum, 0), 1);
    const [innerX, innerY] = at(share, radius - 11), [outerX, outerY] = at(share, radius + 11);
    svg.append(svgElement("line", { x1: innerX, y1: innerY, x2: outerX, y2: outerY, class: "ac-gauge-target", "data-ac": "target" }));
  }
  svg.append(svgText(centerX, centerY - 6, formatChartValue(chart.value, chart), "middle", { "font-size": "13", "font-weight": "500", class: "ac-strong" }));
  svg.append(svgText(centerX, centerY + 8, "of " + formatChartValue(maximum, chart), "middle", { "font-size": "9" }));
  const rows = (chart.items || []).map((item, index) => [seriesColor(index), item[0], formatChartValue(item[1], chart)]);
  return el("div", { className: "ac-ring-row" }, svg, breakdownList(rows));
}

/* ------------------------------------------------------------ the chart */

/**
 * Render one chart box (title, drawing, source line).
 * chart: one entry of data.charts (see docs/data-card.md).
 * context: { span: "full" | "half", source: data.source }
 * Returns an element with data-ac="chart".
 */
export function renderChart(chart, context) {
  const full = context.span === "full";
  const width = full ? 640 : 300;
  const height = full ? 180 : 150;
  const box = el("div", { className: "ac-chart", dataAc: "chart", attributes: { "data-type": chart.type, "data-span": full ? "full" : "half" } });
  box.append(el("div", { className: "ac-chart-title", text: chart.title }));
  let drawing = null;
  if (chart.type === "line") drawing = drawLine(chart, width, height);
  else if (chart.type === "bars") drawing = drawBars(chart, width);
  else if (chart.type === "columns") drawing = drawColumns(chart, width, height);
  else if (chart.type === "stacked") drawing = drawStacked(chart, width, height);
  else if (chart.type === "donut") drawing = drawDonut(chart);
  else if (chart.type === "gauge") drawing = drawGauge(chart);
  if (drawing) {
    drawing.classList.add("ac-drawing");
    box.append(drawing);
  }
  if (chart.type === "stacked") box.append(stackedLegend(chart));
  box.append(el("div", { className: "ac-source", dataAc: "source", text: `${chart.note} · ${context.source} · ${chart.basis}` }));
  return box;
}
