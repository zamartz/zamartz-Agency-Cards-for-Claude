# Agency Cards for Claude

Branded, interactive cards for Claude chats. You hand a card some data, and it renders a clean overview with buttons that send the next step back to Claude. It's built for analytics and paid media teams who check a lot of numbers and want every check to look the same, wherever it came from.

There are three cards:

- **Data card.** Headline, KPIs, flags, up to two charts, a raw-numbers table, a bottom line, next-step buttons and a deliverables checklist (tick several, build them together).
- **Change card.** A step-by-step approval view for a proposed change: draft, approve, publish, cancel. One step per click, and the note field takes an approval reference, edit feedback or a cancel reason.
- **Release card.** A release waiting for a yes: KPIs, the process so far, one box per repo, Review tiles and actions in two groups. A yes asks for a dry run; a push or tag button only appears once the dry run has passed.

| Data card · paid media | Data card · analytics | Change card |
|---|---|---|
| ![Google Ads data card for Alder, a demo store, with a risk flag and deliverables ticked](docs/images/alder-gads.png) | ![GA4 monthly data card for Alder with one full-width trend chart](docs/images/alder-ga4.png) | ![Change card for Alder showing four changes waiting for approval](docs/images/alder-change.png) |

All three are themed as Alder, a made-up outdoor brand, to show what a fork looks like with its own logo, palette and type. Same data and layout as the default theme; only `themes/alder.json` changes.

The cards are formatting only. They don't connect to any ad platform, analytics tool or automation, and they don't store anything. Claude does the work with whatever tools you've connected; the card just shows the result and sends your choice back as a message.

## Make it yours

The cards ship with the Zamartz theme (`themes/zamartz.json`), which is what you see in our demos. Fork the repo, copy `themes/alder.json` (the example theme in the screenshots) to your own theme file, and pass its contents to the card:

```json
{
  "name": "Alder",
  "logo": "data:image/svg+xml,%3Csvg ... %3E",
  "logo_size": 28,
  "header": "light",
  "colors": {
    "ink": "#2A2018",
    "accent": "#A65731",
    "highlight": "#A65731",
    "tint": "#EFDDCF",
    "surface": "#FBF7EE",
    "page": "#EFE7D7",
    "muted": "#7C7260",
    "good": "#5F6B45",
    "bad": "#9B4029",
    "on_accent": "#FFFFFF"
  },
  "series": ["#A65731", "#5E6E76", "#A99C80", "#D4C4A6"],
  "fonts": { "display": "Spectral", "body": "Hanken Grotesk", "labels": "Spline Sans Mono" },
  "motif": { "slant": false, "mark": false }
}
```

- **logo / logo_size:** a single-color SVG as a `data:image/` URI or an `https:` URL, and its size in pixels. Keep it square.
- **header:** `dark` (an `ink` band with light text, the default theme) or `light` (your `page` color with `ink` text, as Alder does).
- **colors:** `ink`, `accent`, `highlight`, `tint`, `good` and `bad` are required. `ink` is text and dark surfaces, `accent` the hero KPI, primary buttons and first series, `highlight` the one emphasized word in each title. `good` and `bad` are only ever used for meaning (a good or bad change), never as series colors. Any other color you add becomes a `--ac-<name>` variable.
- **series:** one to four chart colors.
- **fonts:** any Google Fonts family. `body` is required and sets everything else, including all numbers; `display` sets titles and `labels` the small section labels (set it and those labels also go uppercase and tracked). Leave `display` or `labels` out to use `body`.
- **motif:** the default theme's header slant and corner mark. Turn either off with `false`.

The full list of theme fields is in [docs/data-card.md](docs/data-card.md#theme).

Buttons and deliverables live in an actions file; `actions/actions.example.json` is the one to copy. This is where you tell the card which of your skills takes over for each deliverable, and in what file format. An abridged view:

```json
{
  "steps": [
    { "label": "Show the raw data", "prompt": "Show the raw data behind the {client} {source} {period} vs {compare} card as a table. Read only." },
    { "label": "Plan a change", "when": "ad_platform", "prompt": "Suggest changes for {client} based on the {source} {period} card. Suggestions only, change nothing." }
  ],
  "files": [
    { "key": "sheet", "label": "Data export", "hint": "Spreadsheet, every row", "format": "xlsx", "skill": "your-brand-skill", "kit": "spreadsheet template", "prompt": "a data export ({skill}, {kit})" },
    { "key": "issue", "label": "Issue note", "tag": "Risk flag", "format": "pdf", "skill": "your-brand-skill", "kit": "report template", "when": "risk", "prompt": "a short note on the risk flag ({skill}, {kit})" }
  ],
  "messages": [
    { "key": "update", "label": "Team update", "format": ["Markdown", "Plain text"], "skill": null, "prompt": "a team update in {format}" },
    { "key": "email", "label": "Client email draft", "format": "draft", "skill": "your-email-skill", "approval": true, "followup": "Then draft a client email with the {skill} skill, attaching the files above. Draft only, never send." }
  ],
  "build": { "prompt": "From the {client} {source} {period} vs {compare} card, build in one pass: {items}.", "separator": "; ", "empty": "nothing else" },
  "change": { "approve": "Approve change set {change_set} for {client} as {approver}. Approve only, don't publish." }
}
```

- **label / hint:** what the tile says. Keep hints to a few words.
- **format:** the file type that's built (`xlsx`, `pdf`), or a list when the person picks one from a dropdown.
- **skill / kit:** the skill that takes over, and which part of it. The card shows these in a "Hands off to" line and names them in the prompt, so the right skill runs every time. `null` means Claude writes it in chat.
- **when:** only show the button or tile when it applies (`risk` when a card has a Risk flag, `ad_platform` on ad platform cards, `source=GA4`, `!source=GA4`).
- **approval:** the result is shown for a yes before anything is posted or sent.
- **change:** the message each change card button sends, with `{change_set}`, `{client}`, `{approver}` and `{note}` filled in.

Prompts can also use `{client}`, `{source}`, `{period}` and `{compare}`, filled in at render time. Add the deliverables your team actually ships, and delete the ones you don't. Every field is described in [docs/data-card.md](docs/data-card.md#actions) and [docs/change-card.md](docs/change-card.md).

## Use it in Claude

Your Claude skill loads the card from jsDelivr and passes it your theme, data and actions:

```html
<div id="card"></div>
<script src="https://cdn.jsdelivr.net/gh/zamartz/zamartz-Agency-Cards-for-Claude@v1.1.1/dist/cards.min.js"></script>
<script>
  AgencyCards.data(document.getElementById("card"), THEME, DATA, ACTIONS);
  // or, for a change set: AgencyCards.change(document.getElementById("card"), THEME, CHANGE, ACTIONS);
  // or, for a release: AgencyCards.release(document.getElementById("card"), THEME, RELEASE, ACTIONS);
</script>
```

If you forked the repo, swap `zamartz/zamartz-Agency-Cards-for-Claude` in that URL for `YOUR-ORG/YOUR-FORK-NAME` and tag your own releases. Pin an exact release tag such as `@v1.1.1`, with no moving major tag like `@v1`: jsDelivr serves a tag like `v1` as a fixed version, so it will not follow later releases, and `@main` would change a card mid-week. The data shape for each card is in [docs/data-card.md](docs/data-card.md), [docs/change-card.md](docs/change-card.md) and [docs/release-card.md](docs/release-card.md), with a filled example for a fictional store in `examples/`.

## Preview page

`examples/preview.html` is a small demo page that loads `dist/cards.min.js`. It lets you switch example, theme, width and light or dark, and shows the message each button would send. Serve the repo folder over HTTP and open it, for example `npx --yes serve .`.

## Layout rules the cards keep

- One verdict per card, in the title. The dek says what to do about it.
- Three or four KPIs, one hero. The arrow shows direction; its color shows good or bad, so a lower cost per order is a green ▼.
- Every number carries its basis: Measured, Modeled, Benchmarked or Qualitative.
- Two chart slots per row. Line, bar and column charts can take the full row when they're alone; donuts and gauges stay half width and get a breakdown list beside them.
- The raw-numbers table always gets its own full row, with a total and a source line.
- Next steps only look things up. Deliverables build something, so they're checkboxes.

## What's not in here

No client data, account IDs, automation logic or the prompts we use to run our own work. The examples use Alder, a made-up store. Your data, connections and workflows stay in your own skills and tools.

## License

The code is MIT: use it, fork it, rebrand it. The Zamartz name, logo and theme in `themes/zamartz.json` aren't covered by the MIT license (see [LICENSE](LICENSE)), so swap in your own before you use the cards for your clients. The web fonts the themes load are open source under the SIL Open Font License.
