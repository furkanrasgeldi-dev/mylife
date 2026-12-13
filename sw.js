// my life — bildirim servis çalışanı (yalnızca bildirimler; sayfaları önbelleğe almaz)
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });

var CFG_URL = './__push-cfg';
function readCfg() {
  return caches.open('mylife-push').then(function (c) { return c.match(CFG_URL); })
    .then(function (r) { return r ? r.json() : null; }).catch(function () { return null; });
}
self.addEventListener('message', function (e) {
  if (e.data && e.data.type === 'cfg') {
    e.waitUntil(caches.open('mylife-push').then(function (c) {
      return c.put(CFG_URL, new Response(JSON.stringify(e.data.cfg), { headers: { 'Content-Type': 'application/json' } }));
    }));
  }
});

function fetchItems() {
  return readCfg().then(function (cfg) {
    if (!cfg || !cfg.a) return [];
    return fetch(cfg.a, { method: 'POST', redirect: 'follow', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ op: 'pushPending', k: cfg.k, email: cfg.email }) })
      .then(function (r) { return r.json(); }).then(function (r) { return (r && r.items) || []; });
  }).catch(function () { return []; });
}

self.addEventListener('push', function (e) {
  e.waitUntil(fetchItems().then(function (items) {
    var opts = function (x, body) {
      return { body: body, tag: x.id, icon: 'icon.png', badge: 'icon.png', data: { go: x.go || 'home', seg: x.seg || '' } };
    };
    if (!items.length) return self.registration.showNotification('my life', opts({ id: 'mylife', go: 'notifs' }, 'Yeni bildirimlerin var. Görmek için dokun.'));
    if (items.length > 2) {
      return self.registration.showNotification(items.length + ' yeni bildirim',
        opts({ id: 'batch-' + items[0].id, go: 'notifs' }, items.map(function (x) { return x.t; }).join(' · ')));
    }
    return Promise.all(items.map(function (x) { return self.registration.showNotification(x.t, opts(x, x.m)); }));
  }));
});

self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var d = e.notification.data || {}, target = (d.go || 'home') + (d.seg ? ':' + d.seg : '');
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
    for (var i = 0; i < list.length; i++) {
      if ('focus' in list[i]) { list[i].postMessage({ type: 'go', target: target }); return list[i].focus(); }
    }
    return self.clients.openWindow('./#n=' + encodeURIComponent(target));
  }));
});
