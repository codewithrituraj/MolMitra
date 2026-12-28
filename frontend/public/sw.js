self.addEventListener("push", (event) => {
  if (!event.data) return;
  let payload = { title: "Molmitra Price Alert", body: "A tracked price dropped.", url: "/notifications" };
  try {
    payload = { ...payload, ...event.data.json() };
  } catch {
    payload.body = event.data.text();
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      data: { url: payload.url || "/notifications" },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = event.notification?.data?.url || "/notifications";
  event.waitUntil(clients.openWindow(targetUrl));
});
