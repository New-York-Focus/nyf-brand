// Runs only when no file in public/ matches the request (files are served without it): a plain 404 that nothing keeps,
// so an address asked for before its version is released (a project's preview, say) works as soon as it is. Without
// this, the 404 would carry _headers' year-long cache.
export default {
  fetch: () => new Response("Not found\n", {
    status: 404,
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex" },
  }),
};
