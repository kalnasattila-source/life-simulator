// A gamerterem két nagy játéka több szálon számol, és ezt a böngésző csak "elkülönített" oldalon engedi. A GitHub Pages
// nem tud ilyen fejlécet küldeni, ezért ez a kis segéd (service worker) teszi rá az oldalakra és a szálak programjára.
// Minden más kérés érintetlenül megy tovább. Csak számítógépen kapcsoljuk be (shell.html).
"use strict";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET" || !request.url.startsWith(self.location.origin)) return;
  if (request.mode !== "navigate" && request.destination !== "worker") return;
  event.respondWith(fetch(request).then((answer) => {
    if (answer.type === "opaqueredirect" || answer.type === "error") return answer;
    const headers = new Headers(answer.headers);
    headers.set("Cross-Origin-Opener-Policy", "same-origin");
    headers.set("Cross-Origin-Embedder-Policy", "require-corp");
    headers.set("Cross-Origin-Resource-Policy", "same-origin");
    return new Response(answer.body, { status: answer.status, statusText: answer.statusText, headers });
  }));
});
