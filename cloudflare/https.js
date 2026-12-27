// Renvoie toujours les visiteuses vers la version sécurisée (https) du site,
// et sert les vidéos depuis la mémoire de Cloudflare (les photos sont copiées par copier-medias.mjs).
const RESERVE = "https://gkubrzlkurovvrhjsbwt.supabase.co/storage/v1/object/public/";
const MEDIA = /^\/medias\/((?:photos|videos)\/[\w-]+(?:\/[\w-]+)*\.(?:jpe?g|png|webp|gif|avif|mp4|webm|mov))$/i;

async function media(request, chemin) {
  if (request.method !== "GET" && request.method !== "HEAD") return new Response("Méthode refusée", { status: 405 });
  const entetes = new Headers();
  for (const nom of ["Range", "If-None-Match", "If-Modified-Since", "If-Range"]) {
    const v = request.headers.get(nom);
    if (v) entetes.set(nom, v);
  }
  const r = await fetch(RESERVE + chemin, {
    method: request.method,
    headers: entetes,
    cf: { cacheEverything: true, cacheTtlByStatus: { "200-299": 31536000, "400-499": 60, "500-599": 0 } }
  });
  if (r.status !== 200 && r.status !== 206 && r.status !== 304 && r.status !== 416) {
    return new Response("Introuvable", { status: r.status >= 500 ? 502 : 404, headers: { "Cache-Control": "no-store" } });
  }
  const h = new Headers();
  for (const nom of ["Content-Type", "Content-Length", "Content-Range", "Accept-Ranges", "ETag", "Last-Modified"]) {
    const v = r.headers.get(nom);
    if (v) h.set(nom, v);
  }
  h.set("Cache-Control", "public, max-age=31536000, immutable");
  h.set("X-Content-Type-Options", "nosniff");
  h.set("X-Memoire", r.headers.get("CF-Cache-Status") || "-");
  return new Response(r.body, { status: r.status, headers: h });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.protocol === "http:") {
      url.protocol = "https:";
      return Response.redirect(url.toString(), 301);
    }
    const m = MEDIA.exec(url.pathname);
    if (m) return media(request, m[1]);
    if (url.pathname === "/") {
      url.pathname = "/index.html";
      return env.ASSETS.fetch(new Request(url, request));
    }
    return env.ASSETS.fetch(request);
  }
};
