// Sets the theme attributes on <html> before the first paint, from the accessibility choices that
// ACC-1 keeps on this device and, for each one on «Sistema», from the preferences of the system
// (ADR-0010). It is a plain script, loaded in <head> and not a module, so that it runs before the
// first paint and the page never flashes the wrong theme (G1). The tokens read these attributes.
// It is the only place that reads, keeps and applies the choices: the settings sheet goes through
// `window.cocottaAccessibility` (`src/shared/preferences/accessibility-preferences.d.ts`). It also
// applies what another tab of the page keeps, and keeps which account the choices have still to
// reach, when sending them failed (D-ACCSYNC and D-ACCSYNCFAIL).
(function () {
  var KEY = 'cocotta.acc1';
  var VERSION = 1;
  // The account that the choices of this device have still to reach. A key of its own, so that the
  // choices keep their version 1.
  var PENDING_KEY = 'cocotta.acc1.pending';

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

  var listeners = [];

  /** Calls `listener` after each change that another tab made, until the returned function. */
  function subscribe(listener) {
    listeners.push(listener);
    return function () {
      listeners = listeners.filter(function (other) {
        return other !== listener;
      });
    };
  }

  /** The account that the choices have still to reach, or `null`. A mark it cannot read is none. */
  function pendingAccount() {
    try {
      var mark = JSON.parse(window.localStorage.getItem(PENDING_KEY));
      return mark !== null &&
        typeof mark === 'object' &&
        mark.v === VERSION &&
        typeof mark.account === 'string' &&
        mark.account !== ''
        ? mark.account
        : null;
    } catch {
      return null;
    }
  }

  function markPending(account) {
    try {
      window.localStorage.setItem(
        PENDING_KEY,
        JSON.stringify({ v: VERSION, account: String(account) }),
      );
    } catch {
      // A device that cannot keep the mark sends the choices with the next change, or never.
    }
  }

  function clearPending(account) {
    if (pendingAccount() !== account) return;
    try {
      window.localStorage.removeItem(PENDING_KEY);
    } catch {
      // As above: nothing to do.
    }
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
  // Another tab of the page kept new choices, or cleared the storage (`key` is then `null`): this
  // one reads them with the same rules and applies them, so every tab shows the last choice.
  window.addEventListener('storage', function (event) {
    if (event.key !== KEY && event.key !== null) return;
    current = load();
    apply();
    listeners.slice().forEach(function (listener) {
      listener();
    });
  });
  window.cocottaAccessibility = Object.freeze({
    read: read,
    save: save,
    subscribe: subscribe,
    pendingAccount: pendingAccount,
    markPending: markPending,
    clearPending: clearPending,
  });
})();

// Asks for the lists of the home page while the JavaScript of the app is still on its way, so that the
// page has them sooner (ADR-0007). It has nothing to do with the theme: it is here because this is the
// only file that runs that early, and one more file would cost the page more than what this saves. The
// policy of the page refuses inline scripts (ADR-0014).
//
// It only tells the browser to go for them: the page asks for them as always, and gets these answers. For
// that, the addresses must be the ones that the page asks for, which `e2e/tests/first-load.spec.ts`
// checks. `window.cocottaEarlyLists` resolves once both are here, or have failed: what the home page does
// not need waits for it (`src/shared/page/page-loaded.ts`).
(function () {
  var script = document.currentScript;
  var api = script && script.getAttribute('data-api');
  if (!api || window.location.pathname !== '/') return;
  var lists = ['/public/recipes', '/public/collections'].map(function (path) {
    var link = document.createElement('link');
    link.rel = 'preload';
    link.setAttribute('as', 'fetch');
    // As `fetch` does without credentials, or the browser would ask again.
    link.crossOrigin = 'anonymous';
    link.href = api.replace(/\/$/, '') + path;
    var here = new Promise(function (resolve) {
      link.onload = link.onerror = resolve;
    });
    document.head.appendChild(link);
    return here;
  });
  window.cocottaEarlyLists = Promise.all(lists);
})();
