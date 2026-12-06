const retiredSetupPaths = new Set(["alpha", "alpha.html", "tester", "tester.html"]);

export function onRequest({ params, next }) {
  if (!retiredSetupPaths.has(params.retiredSetupPath)) return next();

  return new Response("Page not found.\n", {
    status: 404,
    headers: {
      "Cache-Control": "no-store",
      "Content-Type": "text/plain; charset=utf-8",
    },
  });
}
