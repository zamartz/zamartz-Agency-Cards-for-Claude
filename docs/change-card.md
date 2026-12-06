# Change card

```js
AgencyCards.change(root, theme, data, actions);
```

| Argument | Type | Required | What it is |
|---|---|---|---|
| `root` | DOM element | yes | The card is drawn inside it. Anything already in it is replaced. |
| `theme` | object | yes | Same theme as the data card: see [Theme in data-card.md](data-card.md#theme). |
| `data` | object | yes | The change set. See [Data](#data). Filled example: `examples/alder-change-set.json`. |
| `actions` | object | yes | Its `change` object holds the button prompts. See [Button prompts](#button-prompts). |

It returns the card element, or `null` after drawing a one-line error (`[data-ac="error"]`) in its place. Buttons send through the host's global `sendPrompt(text)`.

## What it guarantees

- One step per click: draft, approve, publish, cancel. **Approve and publish are never chained**: Approve sends an approve-only message, and the Publish button exists only once the card is drawn at the `approved` stage.
- One note field serves as the approval reference, the edit feedback or the cancel reason.
- The on/off note always says what turns on or off. Publishing writes settings; it doesn't turn campaigns on or off unless a line says so.

## Data

| Field | Type | Required | On screen |
|---|---|---|---|
| `client_label` | string | yes | Eyebrow: `{client_label} · {platform} ad change manager`. |
| `client_key` | string | yes | `{client}` in prompts. Not shown. |
| `platform` | string | yes | Ad platform name, for example `Meta`. Eyebrow, on/off heading, Publish button, delivery heading. Available as `{platform}`. |
| `stage` | `"draft"` \| `"approved"` \| `"published"` \| `"partially_published"` \| `"failed"` \| `"cancelled"` | yes | Title, stepper, on/off heading and buttons. See [Stages](#stages). |
| `change_set_id` | string | yes | `{change_set}` in prompts. Not shown. |
| `approver` | string | yes | `{approver}` in prompts. Not shown. |
| `require_ref` | boolean | no | When true, Approve needs a note (the approval reference). Default `false`. |
| `on_off` | string | no | Extra on/off warnings. Each `Heads up: …` part becomes its own note under the on/off summary. |
| `lines` | Line[] | yes | One row per change. |
| `delivery` | Delivery[] | no | After publishing: what is live right now. |
| `held_off` | string[] | no | Campaign names left off on purpose. After publishing, each gets a `Turn on {name} too ↗` button. Each name is used on one line (line breaks become spaces) and cut at 400 characters (longer than ad platforms allow for a campaign name). |

### Line

| Field | Type | Required | On screen |
|---|---|---|---|
| `line_no` | number | no | Row number, two digits (`01`). Default: position in the list. |
| `level` | `"campaign"` \| `"adset"` \| `"ad"` | yes | `Campaign`, `Ad set` or `Ad`. |
| `field` | string | yes | What changes. Known fields get a label: `daily_budget_usd` Daily budget, `status` and `ad_status` On/off, `end_time` End date, `name` and `ad_name` Name, `create_ad` New ad, `ad_url_tags` URL parameters, `ad_primary_text` Primary text, `ad_headline` Headline, `ad_description` Description, `ad_cta` Call to action, `ad_link` Link. Others show as written. |
| `name` | string | yes | Object name, in the mono font. |
| `before` | string | no | Old value, struck through. |
| `requested` | string | yes | New value asked for. |
| `after` | string | no | Value actually written (after publishing); shown instead of `requested`. |
| `result` | `"pending"` \| `"ok"` \| `"noop"` \| `"invalid"` \| `"failed"` \| `"stale"` | yes | Pill: To do, Done, No change, Broken, Broken, Watch. Any `invalid` line hides Approve. |
| `reason` | string | no | Small line under the change. |
| `error` | string | no | As `reason`, in the danger color for `invalid` and `failed`. |

Values are written as: daily budgets `$60.00/day`; on/off `ACTIVE` → On, `PAUSED` → Off; empty → `(blank)`; anything else as given. `create_ad` lines show only the requested value.

### Delivery

| Field | Type | Required | On screen |
|---|---|---|---|
| `name` | string | yes | Campaign or ad set name, mono. |
| `delivering` | boolean | yes | `Delivering` pill when true. |
| `status` | `"ACTIVE"` \| `"PAUSED"` | yes | When not delivering: `On, not delivering` (ACTIVE) or `Off`. |

Listed under `Live in {platform} right now`.

## Stages

| Stage | Title (emphasis word in italics) | Stepper (Draft · Approve · Publish) | On/off heading | Note field | Buttons |
|---|---|---|---|---|---|
| `draft` | `{n} change(s) waiting for *approval*.` | current · to do · to do | Nothing sent to {platform} yet | yes | Approve (unless a line is `invalid`), Request edit, Cancel set |
| `approved` | `Approved and ready to *publish*.` | done · current · to do | Approved, not sent to {platform} yet | yes | Publish to {platform}, Cancel set |
| `published` | `Published. Here's what's *live*.` | done · done · current | Written to {platform} | no | Turn on {name} too (one per `held_off`), Read current state |
| `partially_published` | `Some changes *failed*.` | done · done · current | Written to {platform} | no | Turn on … too, Retry publish, Read current state |
| `failed` | `Publish *failed*.` | done · done · current | Written to {platform} | no | Turn on … too, Retry publish, Read current state |
| `cancelled` | `This set was *canceled*.` | current · to do · to do | Canceled, nothing sent to {platform} | no | none |

The on/off summary lists `Turns on` / `Turns off` (`Turned on` / `Turned off` after publishing) with each object, then `Everything else: Keeps its current on/off status`. When nothing turns on or off it reads `On/off: Nothing turns on or off. Everything keeps its current status.` After publishing only lines with result `ok` count; `invalid` and `noop` lines never do.

Every button label ends in ` ↗`. After a click the card shows `Sent: {message}` and the button reads `{label} · sent`.

## Button prompts

From `actions.change`. Variables: `{client}` (`client_key`), `{change_set}`, `{approver}`, `{platform}`, `{note}` (the note field, trimmed), `{campaign}` (for `turn_on`).

| Key | Button | When |
|---|---|---|
| `approve` | Approve | Note empty. Blocked with `Add the client's approval reference first.` when `require_ref` is true. |
| `approve_with_note` | Approve | Note filled. |
| `edit` | Request edit | Needs a note; blocked with `Say what to change first.` when empty. |
| `cancel` | Cancel set | Note empty. |
| `cancel_with_note` | Cancel set | Note filled: the reason. |
| `publish` | Publish to {platform} | `approved` stage only. |
| `retry` | Retry publish | `partially_published`, `failed`. |
| `read_state` | Read current state | After publishing. |
| `turn_on` | Turn on {campaign} too | After publishing, once per `held_off` name. |

A blocked button sends nothing and shows its message under the note field (`[data-ac=note-error]`); typing in the note clears it.

With `actions/actions.example.json` and `examples/alder-change-set.json`, Approve with an empty note sends:

> Approve change set alder-dec-budgets for alder as demo-approver. Approve only, don't publish.

## DOM hooks

| Selector | What |
|---|---|
| `.ac-card.ac-change` | Card root, with the theme variables and classes. |
| `[data-ac=header]` | Header: `[data-ac=logo]`, `[data-ac=eyebrow]`, `[data-ac=title]` (one `em`), `[data-ac=stepper]` > `[data-ac=stage-pill][data-state=done\|current\|todo]`, and `[data-ac=slant]` when on. |
| `[data-ac=onoff]` | On/off note: `[data-ac=onoff-head]`, `[data-ac=onoff-row]` (one per row, label then objects), `[data-ac=heads-up]` (one per heads-up). |
| `[data-ac=line][data-result]` | One per line: `[data-ac=line-label]` (`01 · Ad set · Daily budget`), `[data-ac=line-name]`, `[data-ac=line-before]`, `[data-ac=line-after]`, `[data-ac=line-pill]`. |
| `[data-ac=delivery]` | Delivery list, `[data-ac=delivery-row]` each. |
| `[data-ac=note]` | Note field wrapper with its `input` and `[data-ac=note-error]`. |
| `[data-ac=buttons]` > `button[data-action]` | `approve`, `edit`, `cancel`, `publish`, `retry`, `read`, `turn-on`. |
| `[data-ac=sent]` | `Sent: …` after a click. |
