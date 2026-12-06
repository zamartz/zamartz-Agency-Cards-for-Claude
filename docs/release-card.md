# Release card

```js
AgencyCards.release(root, theme, data, actions);
```

| Argument | Type | Required | What it is |
|---|---|---|---|
| `root` | DOM element | yes | The card is drawn inside it. Anything already in it is replaced. |
| `theme` | object | yes | Same theme as the other cards: see [Theme in data-card.md](data-card.md#theme). |
| `data` | object | yes | The release. See [Data](#data). Filled example: `examples/alder-release.json`. |
| `actions` | object | yes | Its `release` object holds the Review tiles and the action buttons. See [Release actions](#release-actions). |

It returns the card element, or `null` after drawing a one-line error (`[data-ac="error"]`) in its place. Two errors are specific to this card: `data.header.emphasis is not in data.header.title` and `data.process needs exactly one step with state "now"`. A missing required field reads `data.{field} is missing`, as on the change card, also inside KPIs, steps, repos, tiles and actions (`data.process[0] is missing`, `actions.release.needs_word[0].prompt is missing`). `project_key`, `version`, `release_id` and `approver` go into prompts, so each is checked and anything else draws the error: `project_key` and `release_id` are 1 to 100 letters, digits or `. _ -`; `approver` also allows `@ + /`; `version` is a semantic version such as `2.4.0` or `2.4.0-rc.1`. None may hold a space. A `visibility` other than `public` or `private` draws the error too. Buttons send through the host's global `sendPrompt(text)`, one message per click.

## What it guarantees

- **A yes never pushes in the same click.** An action marked `pushes` (it pushes, tags or merges) is drawn only when `data.stage` is `"dry_run_ok"`, whatever its `when` says. At every other stage the strongest button is the one the actions give, and in the example that is a dry run.
- One note field serves every button: the reason for a hold, the changes asked for, or a word sent with a yes. It is one line, capped at 300 characters.
- A Review tile cannot have `pushes`: the card draws the error `actions.release.review[n].pushes is not allowed on a Review tile`.
- An optional text field that is not a string (a KPI `hint`, a step `command`, a tile or action `hint`, a note `label`) is not drawn, as with `dek`; a non-string entry in a repo's `lines` is skipped.
- An action with `needs_note` sends nothing while the note is empty and says so under the field.
- Every text from `data` and `actions` is written as text, never parsed as HTML. Nothing is loaded from the network except the theme fonts from Google Fonts.
- The card says what the yes covers and what it does not, in the data's own words.

## Reading order

Header, KPIs (value, then label, then hint), Process (a heading, then the chips), one box per repo, then the footer (Review as a two-column grid of tiles on the left, Actions on the right; stacked when the card is narrow), then the hand-off line, drawn as one paragraph on the footer's background. The footer's two columns are headed **Review** and **Actions** (plain headings, no `data-ac` hook); the Actions column holds the note field, then **Needs your word**, then **Read only**. The note is one box with no visible label: what you see is `note.placeholder`, and `note.label` is read by screen readers, so write the same words in both (the example does). Each action is a row card: the button on the left, its hint beside it.

## Data

| Field | Type | Required | On screen |
|---|---|---|---|
| `header` | Header | yes | Dark header band. See [Header](#header). |
| `project_key` | string | yes | `{project}` in prompts. Not shown. 1 to 100 letters, digits or `. _ -`. |
| `version` | string | yes | `{version}` in prompts. Not shown (write it in the header if it should be). A semantic version: `2.4.0` or `2.4.0-rc.1`. |
| `release_id` | string | yes | `{release}` in prompts. Not shown. 1 to 100 letters, digits or `. _ -`. |
| `approver` | string | yes | `{approver}` in prompts. Not shown. 1 to 100 letters, digits or `. _ @ + / -`. |
| `stage` | `"review"` \| `"your_yes"` \| `"dry_run_ok"` \| `"released"` \| `"held"` | yes | Not shown as text. Decides which `pushes` actions are drawn, is the `stage` fact for `when`, is `{stage}` in prompts and goes into the card's `aria-label`. |
| `kpis` | KPI[] | yes | 2 to 4 tiles in one row (2-up under 600px). Extra entries are ignored. |
| `process` | Step[] | yes | The Process row. Exactly one step must be `now`. |
| `repos` | Repo[] | yes | One box per repo, in the order given. At least one. |
| `handoff` | string | no | An opening sentence for the hand-off paragraph, drawn as text before `Your yes covers`. Left out or not a string: nothing is drawn. |
| `covers` | string | yes | Hand-off line: `Your yes covers: {covers}` |
| `not_covers` | string | yes | Hand-off line, after it: `It does not cover: {not_covers}` |

### Header

| Field | Type | Required | On screen |
|---|---|---|---|
| `eyebrow` | string | yes | Small line above the title, for example `Alder (demo) · Release`. |
| `title` | string | yes | The title. |
| `emphasis` | string | yes | One word (or short phrase) of `title`, drawn in italics as the emphasis. Its first occurrence is used. If it is not in `title` the card draws an error instead. |
| `dek` | string | no | One or two sentences under the title. |

### KPI

| Field | Type | Required | On screen |
|---|---|---|---|
| `label` | string | yes | Tile name, under the value. |
| `value` | string | yes | The figure, already written (`14`, `128 / 128`). |
| `hint` | string | no | Small line under the label. |
| `tone` | `"good"` \| `"bad"` \| `"watch"` | no | Kept as `data-tone` on the tile. Draws nothing: the release card shows no tone color, so the value stays ink. |

### Step

| Field | Type | Required | On screen |
|---|---|---|---|
| `label` | string | yes | Step name. |
| `state` | `"done"` \| `"now"` \| `"next"` \| `"outside"` | yes | Chips wrap in a row with an arrow between each pair. `done`: green tint with a tick. `now`: yellow highlight with a dark outline and a person icon, the only emphasised chip. `next`: outlined, with an icon. `outside`: done by someone or something outside this release (muted, dashed outline). |
| `command` | string | no | A short command label beside the step name, in the mono font. Shown as written; never run, never sent. |

### Repo

| Field | Type | Required | On screen |
|---|---|---|---|
| `name` | string | yes | Box title, in the body font, with the pill right after it. |
| `visibility` | `"public"` \| `"private"` | yes | The pill: `Public` (class `ac-pill-public`) or `Private` (class `ac-pill-private`). The pill comes from this field only, never from the name. |
| `lines` | string[] | yes | What changes in this repo, one bullet each. May be empty. |

## Release actions

```json
{ "release": { "note": {}, "review": [], "needs_word": [], "read_only": [] } }
```

Filled example: the `release` object in `actions/actions.example.json`. The menu lives in the actions so the same data can be shown with another team's buttons.

| Field | Type | Required | What it does |
|---|---|---|---|
| `note` | object | no | `label` and `placeholder` of the note field. Defaults: `Note` and `One line`. |
| `review` | Tile[] | yes | Tiles under **Review**. May be empty. |
| `needs_word` | Action[] | yes | Buttons under **Needs your word**. May be empty. |
| `read_only` | Action[] | yes | Buttons under **Read only**. May be empty. |

### Tile

| Field | Type | Required | What it does |
|---|---|---|---|
| `key` | string | yes | Unique id (`data-key`). |
| `label` | string | yes | Tile title. |
| `hint` | string | no | Small line under the title. |
| `icon` | string | no | A line icon: `watch`, `resolved`, `context`, `lock`, `upload`, `risk`, `pull-request`, `message-check`, `commit`, `folder`, `zip` or `list`. Unknown names draw `context`. |
| `tone` | `"good"` \| `"bad"` \| `"watch"` | no | Kept as `data-tone` on the tile. Draws nothing. |
| `prompt` | string | yes | Sent on click when the note is empty. |
| `prompt_with_note` | string | no | Sent instead when the note is filled. Without it the note is left out. |
| `when` | condition | no | Show the tile only when it holds. See [Conditions](#conditions). |

### Action

| Field | Type | Required | What it does |
|---|---|---|---|
| `key` | string | yes | Unique id (`data-key`). |
| `label` | string | yes | Button text (then ` ↗`). |
| `hint` | string | yes | One line beside the button: what it does and does not do. |
| `primary` | boolean | no | Drawn as the primary button. Only the first drawn action with `primary` counts. |
| `needs_note` | boolean | no | Blocked while the note is empty. |
| `note_error` | string | no | The message when blocked. Default `Add a note first.` |
| `command` | string | no | A short command label drawn in mono after the hint. Checked like a prompt value (1 to 100 letters, digits or `. _ @ + / -`, no spaces), otherwise the card draws the one-line error `actions.release.{group}[n].command may hold only…`; never put in a prompt. Not a string: not drawn. |
| `pushes` | boolean | no | The action pushes, tags or merges. Drawn only at stage `dry_run_ok`, and disabled once it has sent. |
| `prompt` | string | yes | Sent on click when the note is empty (or always, with `needs_note`). |
| `prompt_with_note` | string | no | Sent instead when the note is filled. Without it the note is left out. |
| `when` | condition | no | Show the action only when it holds. |

### Conditions

As on the data card (`name`, `name=value`, either with a leading `!`, or a list that must all hold). Facts on a release card: `stage` (the data's stage) and `has_public` (true when any repo is public).

### Prompt templates

Variables: `{project}`, `{version}`, `{release}`, `{approver}`, `{stage}` and `{note}` (the note field, trimmed, line breaks as spaces, at most 300 characters). Filled in one pass: a note that contains `{project}` is sent as typed. Unknown names stay as written.

With `actions/actions.example.json` and `examples/alder-release.json`, **Release dry run** with an empty note sends:

> Release alder-storefront-plugin 2.4.0 as a dry run only, approved by demo-approver. Build and check everything locally. Don't push, tag or merge.

Every action button label ends in ` ↗`; a Review tile shows its label as written. After a click the card shows `Sent: {message}` and the button reads `{label} · sent`.

## DOM hooks

| Selector | What |
|---|---|
| `.ac-card.ac-release` | Card root, with the theme variables and classes. |
| `[data-ac=header]` | Header: `[data-ac=logo]`, `[data-ac=eyebrow]`, `[data-ac=title]` (one `em`), `[data-ac=dek]`, and `[data-ac=slant]` / `[data-ac=mark]` when the theme has them. |
| `[data-ac=kpis]` > `[data-ac=kpi]` | KPI tiles, `data-tone` when set. Inside: `[data-ac=kpi-label]`, `[data-ac=kpi-value]`, `[data-ac=kpi-hint]`. |
| `[data-ac=process]` > `[data-ac=step][data-state]` | Steps. Inside: `[data-ac=step-label]`, `[data-ac=step-command]` when set. |
| `[data-ac=repos]` > `[data-ac=repo][data-visibility]` | Repo boxes. Inside: `[data-ac=repo-name]`, `[data-ac=repo-pill]`, `[data-ac=repo-line]` (one per line). |
| `[data-ac=actions]` | Footer. `[data-ac=review]` holds `[data-ac=tile][data-key]` (each with one `button`); `[data-ac=act]` holds `[data-ac=note]` (its `input` and `[data-ac=note-error]`), then `[data-ac=group][data-group=needs_word]` and `[data-ac=group][data-group=read_only]`, each with `[data-ac=group-title]` and `[data-ac=action][data-key]` rows (a `button`, `ac-button-primary` when primary, `data-pushes` when it pushes, and `[data-ac=action-hint]`). `[data-ac=sent]` shows `Sent: …` after any button. |
| `[data-ac=handoff]` | Hand-off line: `[data-ac=covers]` then `[data-ac=not-covers]`. |
