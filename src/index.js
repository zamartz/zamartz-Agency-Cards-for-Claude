// Entry point. Exposes exactly one global, window.AgencyCards.
import { injectStyles, renderSafely } from "./core.js";
import { renderDataCard } from "./data-card.js";
import { renderChangeCard } from "./change-card.js";
import dataCardStyles from "./styles.css";
import changeCardStyles from "./styles-change.css";

const STYLES = dataCardStyles + "\n" + changeCardStyles;
const VERSION = typeof __AGENCY_CARDS_VERSION__ === "string" ? __AGENCY_CARDS_VERSION__ : "dev";

const AgencyCards = Object.freeze({
  version: VERSION,
  /** Render a data card into `root`. See docs/data-card.md. */
  data(root, theme, data, actions) {
    injectStyles(STYLES, VERSION);
    return renderSafely(root, theme, () => renderDataCard(root, theme, data, actions));
  },
  /** Render a change card into `root`. See docs/change-card.md. */
  change(root, theme, data, actions) {
    injectStyles(STYLES, VERSION);
    return renderSafely(root, theme, () => renderChangeCard(root, theme, data, actions));
  },
});

window.AgencyCards = AgencyCards;
