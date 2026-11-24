// Sets the theme attributes on <html> before the first paint, from the accessibility choices that
// ACC-1 keeps on this device and, for each one on «Sistema», from the preferences of the system
// (ADR-0010). It is a plain script, loaded in <head> and not a module, so that it runs before the
// first paint and the page never flashes the wrong theme (G1). The tokens read these attributes.
// It is the only place that reads, keeps and applies the choices: the settings sheet goes through
// `window.cocottaAccessibility` (`src/shared/preferences/accessibility-preferences.d.ts`).
(function () {
  var KEY = 'cocotta.acc1';
  var VERSION = 1;

  // The first value of each list is the default (D-ACCSYSTEM and D-ACCSIZE).
  var CHOICES = {
    theme: ['system', 'light', 'dark'],
    contrast: ['system', 'normal', 'more'],
    motion: ['system', 'full', 'reduce'],
    textScale: [1, 1.25, 1.5, 1.75, 2],
  };

  // On «Sistema», each of these follows one preference of the system. Any other choice is already
  // the value of its attribute, as G1's tokens README writes them.
  var FOLLOWED = [
    {
      setting: 'theme',
      attribute: 'data-theme',
      query: '(prefers-color-scheme: dark)',
      on: 'dark',
      off: 'light',
    },
    {
      setting: 'contrast',
      attribute: 'data-contrast',
      query: '(prefers-contrast: more)',
      on: 'more',
      off: 'normal',
    },
    {
      setting: 'motion',
      attribute: 'data-motion',
      query: '(prefers-reduced-motion: reduce)',
      on: 'reduce',
      off: 'full',
    },
  ];

  var root = document.documentElement;

  // `index.html` hands over what comes from the tokens, filled in at build, so that no G1 value is
  // written here: the threshold of G2's compact mode and the surfaces for `theme-color`.
  var config = document.currentScript || document.querySelector('script[data-compact-from-scale]');
  function configured(name) {
    return config ? config.getAttribute(name) : null;
  }
  var compactFromScale = Number(configured('data-compact-from-scale') || NaN);
  var surfaces = { light: configured('data-surface-light'), dark: configured('data-surface-dark') };

  /** Each valid choice of `source`, and the default of every other one. */
  function pick(source) {
    var choices = {};
    Object.keys(CHOICES).forEach(function (setting) {
      var valid = CHOICES[setting];
      choices[setting] = valid.indexOf(source[setting]) >= 0 ? source[setting] : valid[0];
    });
    return choices;
  }

  /** What the device keeps. Nothing, an unknown version or a storage that throws is «Sistema». */
  function load() {
    try {
      var stored = JSON.parse(window.localStorage.getItem(KEY));
      return pick(
        stored !== null && typeof stored === 'object' && stored.v === VERSION ? stored : {},
      );
    } catch {
      return pick({});
    }
  }

  var current = load();
  var queries = FOLLOWED.map(function (preference) {
    return window.matchMedia(preference.query);
  });

  /** ACC-1 multiplies the browser's own size once, on the root, and writes nothing at 1 (G1 § 4). */
  function applyTextScale() {
    if (current.textScale === 1) {
      root.style.removeProperty('font-size');
      if (root.getAttribute('style') === '') root.removeAttribute('style');
    } else {
      root.style.setProperty('font-size', current.textScale * 100 + '%');
    }
    // G2 § 12: `e` is the computed root divided by 16, the browser's own size included, uncapped.
    var scale = parseFloat(window.getComputedStyle(root).fontSize) / 16;
    if (compactFromScale > 0 && scale >= compactFromScale) {
      root.setAttribute('data-text-scale', 'compact');
    } else {
      root.removeAttribute('data-text-scale');
    }
  }

  /** The bar of the browser takes the surface of the theme that shows (D-ACCTHEME). */
  function applyThemeColor() {
    var surface = surfaces[root.getAttribute('data-theme')];
    if (!surface) return;
    var tags = document.querySelectorAll('meta[name="theme-color"]');
    for (var index = 0; index < tags.length; index += 1)
      tags[index].setAttribute('content', surface);
  }

  function apply() {
    FOLLOWED.forEach(function (preference, index) {
      var choice = current[preference.setting];
      var followed = queries[index].matches ? preference.on : preference.off;
      root.setAttribute(preference.attribute, choice === 'system' ? followed : choice);
    });
    applyTextScale();
    applyThemeColor();
  }

  function read() {
    return pick(current);
  }

  function save(choices) {
    current = pick(choices || {});
    try {
      var stored = { v: VERSION };
      Object.keys(current).forEach(function (setting) {
        stored[setting] = current[setting];
      });
      window.localStorage.setItem(KEY, JSON.stringify(stored));
    } catch {
      // A private window, or a full or blocked storage: the choices still apply to this page.
    }
    apply();
    return read();
  }

  apply();
  queries.forEach(function (query) {
    query.addEventListener('change', apply);
  });
  window.cocottaAccessibility = Object.freeze({ read: read, save: save });
})();
