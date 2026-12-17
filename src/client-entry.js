/**
 * Browser entry for the settings tab (the esbuild entry point; Node never
 * imports this file — the tests import `client.js` directly).
 *
 * Pulls the page's CSS sheet as a text module (the build config maps
 * `loader: { '.css': 'text' }`) and injects it once as a `<style>` tag before
 * the plugin face is handed to the module system, so the first render is
 * already styled. Node's own `type: 'text'` import support sits behind
 * `--experimental-import-text`, which is why the CSS import lives in this
 * entry file instead of `client.js`.
 *
 * @module dsh-local-qol/client-entry
 */
import cssText from './client.css'
import { apply, inject, name, toDraft } from './client.js'

// Inject the page sheet once per document; a remounted/updated section
// REPLACES the existing sheet so a hot plugin update never leaves the old
// stylesheet attached (the stale-sheet symptom is new class names with old
// geometry, e.g. mapping rows falling back to stacked block layout).
if (typeof document !== 'undefined') {
  const existing = document.querySelector('style[data-dsh-qol]')
  if (existing !== null) {
    existing.textContent = cssText
  } else {
    const style = document.createElement('style')
    style.setAttribute('data-dsh-qol', '')
    style.textContent = cssText
    document.head.appendChild(style)
  }
}

export { apply, inject, name, toDraft }
