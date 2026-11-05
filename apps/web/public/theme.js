// Sets the theme attributes on <html> from the preferences of the system. It is a plain script,
// loaded in <head> and not a module, so that it runs before the first paint and the page never
// flashes the wrong theme (G1). The tokens read these attributes.
(function () {
  var PREFERENCES = [
    { attribute: 'data-theme', query: '(prefers-color-scheme: dark)', on: 'dark', off: 'light' },
    { attribute: 'data-contrast', query: '(prefers-contrast: more)', on: 'more', off: 'normal' },
    {
      attribute: 'data-motion',
      query: '(prefers-reduced-motion: reduce)',
      on: 'reduce',
      off: 'full',
    },
  ];

  PREFERENCES.forEach(function (preference) {
    var media = window.matchMedia(preference.query);

    function apply() {
      document.documentElement.setAttribute(
        preference.attribute,
        media.matches ? preference.on : preference.off,
      );
    }

    apply();
    media.addEventListener('change', apply);
  });
})();
