self.addEventListener('push', function(event) {
  const data = event.data ? event.data.json() : { title: 'Новое сообщение', body: 'Открой чат' };
  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: 'https://via.placeholder.com/192',
      badge: 'https://via.placeholder.com/192',
      vibrate: [200, 100, 200]
    })
  );
});

self.addEventListener('notificationclick', function(event) {
  event.notification.close();
  event.waitUntil(clients.openWindow('/'));
});
