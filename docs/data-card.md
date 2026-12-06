# Data card

```js
AgencyCards.data(root, theme, data, actions);
```

| Argument | Type | Required | What it is |
|---|---|---|---|
| `root` | DOM element | yes | The card is drawn inside it. Anything already in it is replaced. |
| `theme` | object | yes | Colors, fonts, logo. See [Theme](#theme). |
| `data` | object | yes | What the card shows. See [Data](#data). Filled example: `examples/alder-google-ads.json`, `examples/alder-ga4.json`. |
| `actions` | object | no | Next-step buttons and deliverables. See [Actions](#actions). Without it the actions footer is left out. |

It returns the card element, or `null` after drawing a one-line error (`[data-ac="error"]`) in its place when the root, theme or data is unusable. Errors are also logged with `console.error`; nothing is thrown into the chat.

Buttons send their message through the host's global `sendPrompt(text)`. When there is no `sendPrompt` (outside Claude), the card logs a warning and sends nothing.

## Reading order

Header (eyebrow, verdict title with one emphasis word, dek) → KPI row → flags → chart row → raw table row → bottom line → actions footer. Under 600px wide the KPIs go 2-up, everything else stacks into one column, and the header slant shrinks to a corner tab.

## Data

| Field | Type | Required | On screen |
|---|---|---|---|
| `client_label` | string | yes | First part of the eyebrow, for example `Alder (demo)`. |
| `client_key` | string | yes | Short client name used in prompts as `{client}`. Not shown. |
| `source` | string | yes | Data source, for example `Google Ads` or `GA4`. In the eyebrow, every chart and table source line, and prompts as `{source}`. `when` conditions can test it (`source=GA4`). |
| `period` | string | yes | Reporting period, for example `Nov 29 – Dec 5`. Eyebrow and `{period}`. |
| `compare` | string | yes | What it's compared with, for example `prior 7 days`. Eyebrow (`… vs prior 7 days`) and `{compare}`. |
| `ad_platform` | boolean | no | `true` on ad platform cards. Turns on actions with `when: "ad_platform"`. Default `false`. |
| `title` | [string, string, string] | yes | The verdict. Text before, the one emphasis word (italic, emphasis font, `highlight` color), text after. |
| `dek` | string | yes | One or two sentences under the title: what to do about the verdict. |
| `pulled` | string | no | When the data was pulled. Ends the table source line (`pulled …`). |
| `kpis` | KPI[] | yes | 3 or 4 KPIs. Exactly one should be `hero`. |
| `flags` | Flag[] | no | Callouts under the KPIs, in the order given. |
| `charts` | Chart[] | no | Up to two charts in one row. Extra entries are ignored. |
| `table` | Table | no | The raw-numbers table. Without it the table row is removed. |
| `bottom` | string | yes | The bottom line, shown after a bold `Bottom line:`. |

The eyebrow reads `{client_label} · {source} · {period} vs {compare}`.

### KPI

| Field | Type | Required | On screen |
|---|---|---|---|
| `label` | string | yes | KPI name. |
| `value` | string | yes | The number, already formatted (`$44.71`, `3.1x`). |
| `prev` | string | yes | The comparison value, shown as `… vs {prev}`. |
| `delta` | string | yes | The change, already formatted (`−22.0%`, `+$10.33`). |
| `dir` | `"up"` \| `"down"` | yes | Arrow direction: ▲ or ▼. Direction only. |
| `good` | boolean | yes | Arrow color: `good` or `bad` from the theme. Never decided by direction, so a falling cost is a green ▼. The hero's arrow is always white. |
| `hero` | boolean | no | The one KPI drawn on the `accent` color. |
| `basis` | string | yes | `Measured`, `Modeled`, `Benchmarked` or `Qualitative`. Shown under the delta. |

### Flag

| Field | Type | Required | On screen |
|---|---|---|---|
| `tone` | `"risk"` \| `"watch"` \| `"resolved"` \| `"context"` | yes | Full tint background with a leading line icon and a bold `Risk:` / `Watch:` / `Resolved:` / `Context:` label. No bar down one side. `context` is a plain bordered box. A `risk` flag turns on actions with `when: "risk"`. |
| `text` | string | yes | The flag text. |
| `investigate` | string | no | Prompt template. When present the flag gets an `Investigate ↗` button that sends it (templated, see [Prompt templates](#prompt-templates)). |

### Chart

Every chart has these fields:

| Field | Type | Required | On screen |
|---|---|---|---|
| `type` | `"line"` \| `"bars"` \| `"columns"` \| `"stacked"` \| `"donut"` \| `"gauge"` | yes | Chart kind. |
| `title` | string | yes | Chart title, also its accessible name. |
| `note` | string | yes | Start of the source line under the chart. |
| `basis` | string | yes | End of the source line. The line reads `{note} · {source} · {basis}`. |
| `fmt` | `"money"` \| `"num"` \| `"pct"` | no | How axis, value and center labels are written. `money`: `$840.5`, `$57`, `$18.4k`. `num`: `412`, `171.9k`. `pct`: `2.1%`. Default `money`. |
| `format` | `"money"` \| `"number"` \| `"percent"` | no | Older form of `fmt`, used only when `fmt` is not given. `money` rounds to whole dollars (`$57`, `$18.4k`); `percent` keeps up to two decimals (`2.11%`). With neither `fmt` nor `format`, labels are money. |
| `better` | `"up"` \| `"down"` | no | `down` means lower is better: the worst (highest) point or bar is ringed in the `bad` color. Default `up`. |

Layout: at most two charts, side by side. A lone chart takes the full row only when its type is wide (`line`, `bars`, `columns`, `stacked`). `donut` and `gauge` always stay half width, with a breakdown list beside them.

By type:

| Type | Fields | Drawing |
|---|---|---|
| `line` | `values`: number[] (required); `prev`: number[] (optional, same length, drawn dashed); `labels`: [first, last] (required, under the ends of the x axis); `marker`: [index, label] (optional, a dotted vertical line with a label) | Line in series color 1. With `better: "down"` the highest point is ringed and labeled; otherwise the last point gets a dot. Three gridlines with axis labels. |
| `bars` | `items`: [label, number, tone?][]; `tone` is `"good"` or `"bad"` (optional) | Horizontal bars, one per item, labeled with the value. A bar with `tone` is drawn in the `good` or `bad` color; without it, in series color 1. |
| `columns` | `items`: [label, number][] | Vertical columns, one per item. |
| `stacked` | `labels`: string[] (one per column); `series`: { `name`: string, `values`: number[] }[] (up to 4, one value per label) | Stacked columns, series colors 1 to 4, with a legend. |
| `donut` | `items`: [label, number][] (up to 4) | Ring in series colors 1 to 4 with the total in the center, and a breakdown list (swatch, label, share %) beside it. |
| `gauge` | `value`: number; `max`: number; `target`: number (optional); `items`: [label, number][] (breakdown list) | Half-circle gauge filled to `value / max`, a tick at `target`, and the breakdown list beside it. |

### Table

| Field | Type | Required | On screen |
|---|---|---|---|
| `title` | string | yes | Table title above it. |
| `cols` | string[] | yes | Column headers, over a rule. Columns after the second are right-aligned (numbers). |
| `rows` | Row[] | yes | One per line. |
| `total` | Row | no | Total row, bold, with a rule above it. |
| `basis` | string | yes | Source line: `Source: {source} · {basis} · pulled {pulled}`. |

The table always takes its own full row.

A **Row** is either a list of cells or an object `{ "cells": Cell[], "image": string }`. `image` is reserved for product or creative thumbnails in a later minor version; v1 ignores it and draws nothing for it.

A **Cell** is one of:

- a string: shown as is (`"$8,120"`); `""` leaves it empty;
- `{ "pill": "Healthy" | "Watch" | "Broken" | "Not checked" }`: a health pill;
- `[text, good]`: a change with an arrow. Direction from the text (a leading `−` or `-` is ▼, anything else ▲); color from `good` (`true` good, `false` bad).

## Theme

```json
{
  "name": "Alder",
  "logo": "data:image/svg+xml,…",
  "logo_size": 28,
  "header": "light",
  "colors": { "ink": "#2A2018", "accent": "#A65731", "highlight": "#A65731", "tint": "#EFDDCF", "good": "#5F6B45", "bad": "#9B4029" },
  "series": ["#A65731", "#5E6E76", "#A99C80", "#D4C4A6"],
  "fonts": { "display": "Spectral", "body": "Hanken Grotesk", "labels": "Spline Sans Mono" },
  "motif": { "slant": false, "mark": false }
}
```

| Field | Type | Required | What it does |
|---|---|---|---|
| `name` | string | no | Written to the card's `data-theme` attribute. |
| `logo` | string | no | Single-color square logo as a `data:image/` URI or an `https:` URL; anything else is refused with an error. Drawn as a background image on a span, never inline SVG. |
| `logo_size` | number | no | Logo size in px. |
| `header` | `"dark"` \| `"light"` | no | `dark` (default): an `ink` band with light text. `light`: the `page` color with `ink` text. |
| `colors.ink` | color | yes | Text on light surfaces and dark surfaces. |
| `colors.accent` | color | yes | Hero KPI, primary buttons, first series, focus rings. |
| `colors.highlight` | color | yes | The emphasis word in each title (and the header mark). |
| `colors.tint` | color | yes | Light accent wash: bottom line, ticked tiles, light text on a dark header. |
| `colors.good`, `colors.bad` | color | yes | Meaning only (good or bad change, the worst point). Never a series color. |
| `colors.surface`, `colors.page`, `colors.muted` | color | no | Card surface, light header and page, secondary text. Without them the card uses the chat's own neutrals (`--surface-2`, `--bg-neutral`, `--text-secondary`), so it follows light and dark mode. |
| other `colors.*` | color | no | Optional fine-tuning; each becomes `--ac-<name>` (`_` written as `-`): `on_accent` (text on accent), `ink_soft`, `risk_tint`, `watch_tint`, `resolved_tint`, `healthy_tint`, `watch_pill`, `broken_tint`. When left out the stylesheet mixes them from the required colors. |
| `series` | color[] | yes | 1 to 4 chart colors (repeated when fewer than 4). |
| `fonts.body` | Google Fonts family | yes | Everything, including all numbers. |
| `fonts.display` | family | no | Titles. Default `body`. |
| `fonts.labels` | family | no | Small labels (eyebrow, KPI basis, footer group labels). When set, those labels are also uppercase and tracked; without it they stay in sentence case in the body font. |
| `fonts.emphasis` | family | no | The italic emphasis word. Default `display`. |
| `fonts.href` | string \| `false` | no | Your own Google Fonts stylesheet URL (it must start with `https://fonts.googleapis.com/`), or `false` to load none. By default one Google Fonts `<link>` (weights 400, 500, 600 and italic 400) is added to the page once. |
| `motif.slant`, `motif.mark` | boolean | no | The header slant and the corner mark. On unless set to `false`. |

On the card root (`.ac-card`) the theme becomes CSS variables: `--ac-ink`, `--ac-accent`, `--ac-highlight`, `--ac-tint`, `--ac-good`, `--ac-bad`, `--ac-series-1` to `--ac-series-4`, `--ac-font-body`, `--ac-font-display`, `--ac-font-labels`, `--ac-font-emphasis`, one `--ac-<name>` per optional color, and `--ac-logo-size`. It also gets the class `ac-header-dark` or `ac-header-light`, plus `ac-motif-slant` and `ac-motif-mark` when those are on, and `ac-labels-caps` when `fonts.labels` is set.

Colors must be CSS colors: hex, a color name, or `rgb()`, `hsl()`, `hwb()`, `lab()`, `lch()`, `oklab()`, `oklch()`, `color()` or `color-mix()`. Anything else (for example `url(…)`) is refused with an error, so a theme never makes the card load something from another host.

## Actions

```json
{ "steps": [], "files": [], "messages": [], "build": {}, "change": {} }
```

Filled example: `actions/actions.example.json`. `change` is used by the change card (see `docs/change-card.md`). `release` is used by the release card (see `docs/release-card.md`).

### Steps (Next steps)

One-click, read-only buttons. Clicking one sends its prompt.

| Field | Type | Required | What it does |
|---|---|---|---|
| `label` | string | yes | Button text. |
| `prompt` | string | yes | Prompt template sent on click. |
| `when` | condition | no | Show the button only when it holds. See [Conditions](#conditions). |

### Files and messages (deliverables)

Checkbox tiles under **Files** and **Messages**. One **Build** button builds everything ticked in one message; its label counts what's ticked (`Build 3 selected`), and the labels of the ticked tiles are listed beside it. A **Hands off to** line names the skill (and kits) for whatever is ticked.

| Field | Type | Required | What it does |
|---|---|---|---|
| `key` | string | yes | Unique id of the tile. |
| `label` | string | yes | Tile title. |
| `hint` | string | no | Small line under the title. Keep it to a few words. |
| `tag` | string | no | Small tag after the title, for example `Risk flag`. |
| `format` | string \| string[] | no | The file type built, or a list: the tile then gets a dropdown that sizes to its content (choosing from it ticks the tile). Available as `{format}` (the chosen option). |
| `skill` | string \| null | no | The skill that takes over, shown in the Hands off line and available as `{skill}`. `null`: written in chat (`written here in chat`), or with `connector: true`, `{format} connector` (`…, after your approval` when `approval` is true). |
| `kit` | string | no | Which part of the skill, listed in brackets after the skill. Available as `{kit}`. |
| `connector` | boolean | no | With `skill: null`: handed to the connector named by the chosen format. |
| `approval` | boolean | no | The result is shown for a yes before anything is posted or sent. |
| `when` | condition | no | Show the tile only when it holds. |
| `prompt` | string | no | Phrase added to the build list (see below). |
| `followup` | string | no | Sentence added after the build list. |
| `followup_without_files` | string | no | Used instead of `followup` when no file tile is ticked. |

The Build message is `build.prompt` with `{items}` set to the `prompt` phrases of the ticked tiles (files first, then messages, in their listed order) joined by `build.separator`, or `build.empty` when there are none; then the `followup` of each ticked tile, in order, each after a space.

| `build` field | Type | Required | What it does |
|---|---|---|---|
| `prompt` | string | yes | Template with `{items}` and the four card variables. |
| `separator` | string | no | Between items. Default `"; "`. |
| `empty` | string | no | `{items}` when nothing but follow-ups is ticked. Default `"nothing else"`. |

Example, with Data export, Summary (as PDF) and Client email draft ticked on `alder-google-ads.json` with `actions/actions.example.json`:

> From the alder Google Ads Nov 29 – Dec 5 vs prior 7 days card, build in one pass: a data export (your-brand-skill, spreadsheet template); a one-page summary as PDF (your-brand-skill, report template). Then draft a client email with the your-email-skill skill, attaching the files above. Draft only, never send.

### Conditions

`when` is a string or a list of strings that must all hold:

- `risk`: the card has a flag with tone `risk`;
- `ad_platform`: `data.ad_platform` is true;
- `source=GA4`: `data.source` is exactly `GA4` (any field and value work: `name=value`);
- a leading `!` negates: `!source=GA4`, `!ad_platform`.

Unknown names never hold, so a misspelt condition hides the tile instead of showing it everywhere.

### Prompt templates

Prompts can use `{client}` (`client_key`), `{source}`, `{period}` and `{compare}`, and in deliverables `{format}`, `{skill}`, `{kit}`. Placeholders are filled in one pass: unknown ones stay as written, and text that arrives through a value is never filled again.

A flag's `investigate` prompt comes from the data rather than the actions, so it is sent as one line (line breaks become spaces) and cut at 500 characters.

## DOM hooks

The tests and your own CSS can rely on these attributes.

| Selector | What |
|---|---|
| `.ac-card.ac-data` | Card root (inside `root`), with the theme variables and classes. |
| `[data-ac=header]` | Header band; inside it `[data-ac=logo]`, `[data-ac=eyebrow]`, `[data-ac=title]` (one `em` for the emphasis word), `[data-ac=dek]`, and the motif `[data-ac=slant]` and `[data-ac=mark]` when on. |
| `[data-ac=kpis]` > `[data-ac=kpi]` | KPI tiles; the hero has `data-hero`. Inside: `[data-ac=kpi-label]`, `[data-ac=kpi-value]`, `[data-ac=kpi-delta]` (holding `[data-ac=arrow]`), `[data-ac=kpi-basis]`. |
| `[data-ac=flags]` > `[data-ac=flag][data-tone]` | Flags. The first child is the icon `svg`; `[data-ac=investigate]` is the button. |
| `[data-ac=charts]` > `[data-ac=chart][data-type][data-span=full\|half]` | Chart boxes. Inside: `[data-ac=breakdown]` (donut, gauge, one child per item), `[data-ac=worst]` (the ring for `better: "down"`), `[data-ac=source]`. |
| `[data-ac=table-row]` | The table row: `[data-ac=table-title]`, `table[data-ac=table]` with `tr[data-ac=total]`, `[data-ac=pill][data-health]`, `[data-ac=source]`. |
| `[data-ac=bottom]` | Bottom line. |
| `[data-ac=actions]` | Footer: `[data-ac=steps]` (buttons), `[data-ac=files]` and `[data-ac=messages]` (each holding `[data-ac=tile][data-key]` with a checkbox and maybe a `select`), `[data-ac=build]`, `[data-ac=count]`, `[data-ac=handoff]`, `[data-ac=sent]` (`Sent: …` after any button). |
