// Service Worker v2 — clean Android notifications without legacy right-side icon
self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  let payload = {
    title: "Nova notificação",
    body: "",
    url: "/avisos",
    tag: undefined,
    icon: undefined,
    badge: undefined,
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      if (parsed && typeof parsed === "object") {
        payload = {
          title: typeof parsed.title === "string" && parsed.title.trim() ? parsed.title.trim() : payload.title,
          body: typeof parsed.body === "string" ? parsed.body.trim() : "",
          url:
            typeof parsed.url === "string" && parsed.url.startsWith("/") && !parsed.url.startsWith("//")
              ? parsed.url
              : "/avisos",
          tag: typeof parsed.tag === "string" && parsed.tag.trim() ? parsed.tag.trim() : undefined,
          icon: typeof parsed.icon === "string" && parsed.icon.trim() ? parsed.icon.trim() : undefined,
          badge: typeof parsed.badge === "string" && parsed.badge.trim() ? parsed.badge.trim() : undefined,
        };
      }
    } catch {
      const text = event.data.text();
      if (text) payload.body = text;
    }
  }

  const options = {
    body: payload.body,
    tag: payload.tag,
    renotify: Boolean(payload.tag),
    vibrate: [150, 75, 150],
    data: { url: payload.url },
  };
  if (payload.icon) options.icon = payload.icon;
  if (payload.badge) options.badge = payload.badge;

  event.waitUntil(self.registration.showNotification(payload.title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const rawUrl = event.notification?.data?.url;
  const targetPath =
    typeof rawUrl === "string" && rawUrl.startsWith("/") && !rawUrl.startsWith("//")
      ? rawUrl
      : "/avisos";

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windowClients) => {
      const targetFullUrl = new URL(targetPath, self.location.origin).href;
      for (const client of windowClients) {
        if (client.url.startsWith(self.location.origin)) {
          if ("navigate" in client && typeof client.navigate === "function") {
            return client.navigate(targetFullUrl).then((navigated) => (navigated ? navigated.focus() : client.focus()));
          }
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetFullUrl);
      }
      return undefined;
    }),
  );
});
