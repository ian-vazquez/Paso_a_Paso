/**
 * main.js — entry point. Wires up the language toggle and renders the two v1
 * sections ("Open now" and "Opening soon").
 *
 * The scholarship data is imported, not fetched, so Vite bundles it into the
 * page: no extra request, no loading state, and nothing to fail on a weak
 * phone connection.
 */

// styles.css is loaded by the <link> in index.html, not imported here, so the
// page is styled before this module runs (no flash of unstyled content).
import { resolveInitialLang, setLang, getLang } from './i18n.js';
import { toISODate, openNow, openingSoon } from './search.js';
import { renderOpenNow, renderOpeningSoon } from './render.js';
import scholarships from '../data/scholarships.json';

/**
 * Spanish is live (Ian, Nov 27 2026). This is the off switch: set it to true
 * and the page always renders in English, whatever the browser language or a
 * saved choice, and the EN/ES toggle is hidden.
 */
const ENGLISH_ONLY = false;

/** Reflects the active language on the two toggle buttons. */
function syncLangToggle() {
  const active = getLang();
  for (const button of document.querySelectorAll('[data-set-lang]')) {
    const isActive = button.dataset.setLang === active;
    button.setAttribute('aria-pressed', String(isActive));
  }
}

/**
 * "Today" is the student's own calendar day, read on every render, so an
 * entry whose deadline has ended drops off on the next load with no data change.
 */
function renderLists() {
  const today = toISODate(new Date());
  renderOpenNow(document.getElementById('open-now-list'), openNow(scholarships, today));
  renderOpeningSoon(document.getElementById('opening-soon-list'), openingSoon(scholarships, today));
}

/**
 * Switching language rebuilds every card, and Spanish text is longer, so a
 * plain re-render would leave the reader somewhere else on the page. Before
 * switching we find the card or heading sitting at the line just under the
 * sticky header and how far through it that line falls (say 40%). Afterwards
 * we scroll so the same point of the same element is back on that line, even
 * though the element is now taller or shorter.
 */
const ANCHOR_CANDIDATES = 'main h1, main > p, main h2, .month-heading, .card, .site-footer';

function readingLine() {
  return document.querySelector('.site-header').getBoundingClientRect().bottom;
}

function captureScrollAnchor() {
  if (window.scrollY === 0) return null; // at the top: stay at the top
  const line = readingLine();
  for (const node of document.querySelectorAll(ANCHOR_CANDIDATES)) {
    if (node.offsetParent === null) continue; // hidden (e.g. an empty section)
    const rect = node.getBoundingClientRect();
    if (rect.bottom > line) {
      const fraction = rect.height ? Math.max(0, (line - rect.top) / rect.height) : 0;
      return { node, entryId: node.dataset.entryId, fraction, offset: rect.top - line };
    }
  }
  return null;
}

function restoreScrollAnchor(anchor) {
  if (!anchor) return;
  // Cards are rebuilt, so find the new one by entry id; headings persist.
  const node = anchor.entryId
    ? document.querySelector(`.card[data-entry-id="${CSS.escape(anchor.entryId)}"]`)
    : anchor.node;
  if (!node?.isConnected) return;
  const rect = node.getBoundingClientRect();
  const line = readingLine();
  // Element started below the line: keep its gap. Otherwise keep the same
  // proportional point of it on the line.
  const target = anchor.offset > 0 ? line + anchor.offset : line - anchor.fraction * rect.height;
  window.scrollBy({ top: rect.top - target, behavior: 'instant' });
}

function initLangToggle() {
  for (const button of document.querySelectorAll('[data-set-lang]')) {
    button.addEventListener('click', () => {
      if (button.dataset.setLang === getLang()) return;
      const anchor = captureScrollAnchor();
      setLang(button.dataset.setLang); // re-renders synchronously
      restoreScrollAnchor(anchor);
    });
  }
  // setLang fires this, so the buttons and cards stay in sync no matter who switched.
  document.addEventListener('languagechange', () => {
    syncLangToggle();
    renderLists();
  });
}

function init() {
  if (ENGLISH_ONLY) document.querySelector('.lang-toggle').hidden = true;
  initLangToggle();
  // persist: false so we never save a language the user did not choose.
  setLang(ENGLISH_ONLY ? 'en' : resolveInitialLang(), { persist: false });
}

init();
