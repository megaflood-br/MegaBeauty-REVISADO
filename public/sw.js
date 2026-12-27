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
    icon: "/icons/icon-192.png",
    badge: "/icons/icon-192.png",
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      if (parsed && typeof parsed === "object") {
        payload = {
          title: typeof parsed.title === "string" && parsed.title.trim() ? parsed.title.trim() : payload.title,
          body: typeof parsed.body === "string" ? parsed.body.trim() : "",
          url: typeof parsed.url === "string" && parsed.url.startsWith("/") && !parsed.url.startsWith("//")
            ? parsed.url
            : "/avisos",
          tag: typeof parsed.tag === "string" && parsed.tag.trim() ? parsed.tag.trim() : undefined,
          icon: typeof parsed.icon === "string" && parsed.icon.trim() ? parsed.icon.trim() : payload.icon,
          badge: typeof parsed.badge === "string" && parsed.badge.trim() ? parsed.badge.trim() : payload.badge,
        };
      }
    } catch {
      const text = event.data.text();
      if (text) payload.body = text;
    }
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: payload.icon,
      badge: payload.badge,
      tag: payload.tag,
      renotify: Boolean(payload.tag),
      vibrate: [150, 75, 150],
      data: { url: payload.url },
    }),
  );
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
