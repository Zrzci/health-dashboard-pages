self.addEventListener("install", () => {
  self.skipWaiting();
});
self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});
// Only automatic updates need this guard. A 204 keeps the previous document
// open if the connection drops or the new release is not available yet.
async function updateDashboard(request, expected) {
  const keepOpen = () => new Response(null, {status: 204, headers: {"Cache-Control": "no-store"}});
  try {
    const response = await fetch(request, {cache: "no-store", redirect: "error"});
    if (response.status !== 200 || !response.headers.get("content-type")?.includes("text/html")) return keepOpen();
    // Validate the completed encrypted response before replacing a working page.
    const body = await response.clone().blob();
    const head = await body.slice(0, 16384).text();
    const version = head.match(/data-mh-build="(\d{13})"/)?.[1];
    if (!version || version < expected || !(await body.slice(-512).text()).includes("</html>")) return keepOpen();
    return response;
  } catch {
    return keepOpen();
  }
}
self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  const expected = url.searchParams.get("mh_update");
  if (event.request.mode === "navigate" && /^\d{13}$/.test(expected) &&
      (url.pathname === new URL("./", self.location.href).pathname ||
       url.pathname === new URL("./index.html", self.location.href).pathname)) {
    event.respondWith(updateDashboard(event.request, expected));
    return;
  }
  event.respondWith(fetch(event.request));
});
