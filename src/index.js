// Entry point. Exposes exactly one global, window.AgencyCards.
import { injectStyles, renderSafely } from "./core.js";
import { renderDataCard } from "./data-card.js";
import { renderChangeCard } from "./change-card.js";
import { renderReleaseCard } from "./release-card.js";
import dataCardStyles from "./styles.css";
import changeCardStyles from "./styles-change.css";
import releaseCardStyles from "./styles-release.css";

const STYLES = dataCardStyles + "\n" + changeCardStyles + "\n" + releaseCardStyles;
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
  /** Render a release card into `root`. See docs/release-card.md. */
  release(root, theme, data, actions) {
    injectStyles(STYLES, VERSION);
    return renderSafely(root, theme, () => renderReleaseCard(root, theme, data, actions));
  },
});

window.AgencyCards = AgencyCards;
