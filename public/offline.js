// Cache only the public shell. Personal records live in the browser's local storage.
const cacheName = "tempo-shell-v2";
const shell = [
  "./",
  "./index.html",
  "./app.js",
  "./health.js",
  "./style.css",
  "./hills.svg",
];
self.addEventListener("install", (e) =>
  e.waitUntil(caches.open(cacheName).then((c) => c.addAll(shell))),
);
self.addEventListener("fetch", (event) => {
  if (
    !shell.some(
      (path) => new URL(path, self.location).href === event.request.url,
    )
  )
    return;
  event.respondWith(
    fetch(event.request)
      .then(async (response) => {
        if (response.ok)
          await (
            await caches.open(cacheName)
          ).put(event.request, response.clone());
        return response;
      })
      .catch(async () => (await caches.open(cacheName)).match(event.request)),
  );
});
