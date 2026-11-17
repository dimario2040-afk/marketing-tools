/**
 * Locale path — serves the English locale from the "/en" prefix.
 *
 * "/en/utm-builder" is rewritten to "/utm-builder" before routing and marked
 * as English, so routes stay locale-agnostic while public URLs stay
 * locale-specific. That keeps output prerenderable as plain directories
 * ("en/utm-builder/index.html") and gives a real URL to point hreflang at.
 *
 * Adds to res.locals:
 *   - currentPath — pathname without the locale prefix
 *   - localePath(lang) — link to the same page in the given locale
 */

const PREFIX = '/en';

/**
 * Build a locale-specific link for a path without a locale prefix.
 * @param {'en'|'ru'} lang
 * @param {string} pathname
 * @returns {string}
 */
function localePath(lang, pathname) {
  const clean = pathname === '/' ? '' : pathname.replace(/\/$/, '');
  if (lang === 'en') return clean ? PREFIX + clean : PREFIX;
  return clean || '/';
}

module.exports = function localePathMiddleware(req, res, next) {
  const sep = req.url.indexOf('?');
  const pathname = sep === -1 ? req.url : req.url.slice(0, sep);
  const search = sep === -1 ? '' : req.url.slice(sep);

  const hasPrefix = pathname === PREFIX || pathname.startsWith(PREFIX + '/');
  const stripped = hasPrefix ? (pathname.slice(PREFIX.length) || '/') : pathname;

  req.forceLang = hasPrefix ? 'en' : null;
  req.localePathname = stripped;

  res.locals.currentPath = stripped === '' ? '/' : stripped;
  res.locals.localePath = function (lang) {
    return localePath(lang, res.locals.currentPath);
  };

  if (hasPrefix) req.url = stripped + search;

  next();
};

module.exports.localePath = localePath;
