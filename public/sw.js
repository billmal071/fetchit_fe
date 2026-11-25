/* Web Push service worker. Plain JS, no dependencies. */

var DEFAULT_TITLE = 'FetchIt';
var DEFAULT_BODY = 'You have a new notification.';

/** Only same-origin relative app paths are allowed; anything else becomes '/'. */
function safeUrl(value) {
  if (typeof value !== 'string') return '/';
  // Must start with a single '/', not '//' (protocol-relative) or '/\' (browser-normalised to '//').
  if (value.charAt(0) !== '/') return '/';
  if (value.charAt(1) === '/' || value.charAt(1) === '\\') return '/';
  // Control characters and any backslash (browsers treat a backslash as '/') are rejected.
  if (/[\u0000-\u001f\u007f\\]/.test(value)) return '/';
  try {
    var parsed = new URL(value, self.location.origin);
    if (parsed.origin !== self.location.origin) return '/';
    // The URL parser collapses dot segments, so '/.//evil.com' becomes the
    // protocol-relative '//evil.com'. Re-check the normalised path.
    if (parsed.pathname.charAt(1) === '/' || parsed.pathname.charAt(1) === '\\') return '/';
    return parsed.pathname + parsed.search + parsed.hash;
  } catch (e) {
    return '/';
  }
}

self.addEventListener('install', function () {
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', function (event) {
  var payload = {};
  try {
    if (event.data) payload = event.data.json() || {};
  } catch (e) {
    payload = {};
  }
  if (typeof payload !== 'object' || payload === null) payload = {};

  var title = typeof payload.title === 'string' && payload.title ? payload.title : DEFAULT_TITLE;
  var options = {
    body: typeof payload.body === 'string' && payload.body ? payload.body : DEFAULT_BODY,
    data: { url: safeUrl(payload.url) },
  };
  if (typeof payload.tag === 'string' && payload.tag) options.tag = payload.tag;

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  var data = event.notification.data;
  var target = safeUrl(data && data.url);
  var absolute = new URL(target, self.location.origin).href;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
      for (var i = 0; i < list.length; i++) {
        var client = list[i];
        if (client.url && new URL(client.url).origin === self.location.origin) {
          // navigate() can reject (e.g. uncontrolled client); fall back to opening a window.
          var focused = 'focus' in client ? client.focus() : Promise.resolve(client);
          return Promise.resolve(focused).then(function (c) {
            var w = c || client;
            if ('navigate' in w) {
              return w.navigate(absolute).catch(function () {
                return self.clients.openWindow(absolute);
              });
            }
            return self.clients.openWindow(absolute);
          });
        }
      }
      return self.clients.openWindow(absolute);
    })
  );
});
