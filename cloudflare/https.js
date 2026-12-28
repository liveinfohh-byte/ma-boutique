// Renvoie toujours les visiteuses vers la version sécurisée (https) du site,
// et envoie les vidéos par morceaux (obligatoire pour les lire sur iPhone).
// Photos et vidéos sont copiées avec le site par copier-medias.mjs.
const RESERVE = "https://gkubrzlkurovvrhjsbwt.supabase.co/storage/v1/object/public/";
const VIDEO = /^\/medias\/(videos\/[\w-]+(?:\/[\w-]+)*\.(?:mp4|webm|mov))$/i;

// Ne laisse passer que les octets de debut à fin (compris), sans garder la vidéo en mémoire
function morceau(corps, debut, fin) {
  const lecteur = corps.getReader();
  let position = 0;
  return new ReadableStream({
    async pull(sortie) {
      for (;;) {
        const { done, value } = await lecteur.read();
        if (done) { sortie.close(); return; }
        const a = Math.max(0, debut - position), b = Math.min(value.length, fin + 1 - position);
        position += value.length;
        if (b > a) sortie.enqueue(value.subarray(a, b));
        if (position > fin) { sortie.close(); await lecteur.cancel().catch(() => {}); return; }
        if (b > a) return;
      }
    },
    cancel(raison) { return lecteur.cancel(raison); }
  });
}

async function video(request, env, url, chemin) {
  if (request.method !== "GET" && request.method !== "HEAD") return new Response("Méthode refusée", { status: 405 });
  const plage = request.headers.get("Range");
  let r = await env.ASSETS.fetch(new Request(url.origin + url.pathname));
  if (r.status !== 200 || !(r.headers.get("Content-Type") || "").startsWith("video/")) {
    // vidéo ajoutée à l'instant, pas encore copiée : on la prend à la source
    if (r.body) await r.body.cancel().catch(() => {});
    r = await fetch(RESERVE + chemin, { method: request.method, headers: plage ? { Range: plage } : {} });
    if (r.status !== 200 && r.status !== 206) return new Response("Introuvable", { status: 404, headers: { "Cache-Control": "no-store" } });
    const s = new Headers({ "Cache-Control": "public, max-age=3600", "Accept-Ranges": "bytes" });
    for (const nom of ["Content-Type", "Content-Length", "Content-Range"]) { const v = r.headers.get(nom); if (v) s.set(nom, v); }
    return new Response(r.body, { status: r.status, headers: s });
  }
  let corps = r.body, taille = Number(r.headers.get("Content-Length")) || 0;
  if (!taille) { const b = await r.arrayBuffer(); taille = b.byteLength; corps = new Response(b).body; }
  const etag = r.headers.get("ETag") || "";
  const TYPE = { mp4: "video/mp4", webm: "video/webm", mov: "video/quicktime" };
  const ext = (url.pathname.split(".").pop() || "").toLowerCase();
  const h = new Headers({ "Content-Type": TYPE[ext] || "application/octet-stream", "Accept-Ranges": "bytes", "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" });
  if (etag) h.set("ETag", etag);
  const fermer = async (statut) => { if (corps) await corps.cancel().catch(() => {}); return new Response(null, { status: statut, headers: h }); };
  if (etag && request.headers.get("If-None-Match") === etag) return fermer(304);
  const siPlage = request.headers.get("If-Range");
  const m = plage && (!siPlage || siPlage === etag) && /^bytes=(\d*)-(\d*)$/.exec(plage.trim());
  let debut = 0, fin = taille - 1, partiel = false;
  if (m && (m[1] || m[2])) {
    partiel = true;
    if (m[1]) { debut = Number(m[1]); if (m[2]) fin = Math.min(fin, Number(m[2])); }
    else debut = Math.max(0, taille - Number(m[2]));
    if (debut > fin) { h.set("Content-Range", "bytes */" + taille); return fermer(416); }
    h.set("Content-Range", `bytes ${debut}-${fin}/${taille}`);
  }
  const longueur = fin - debut + 1;
  h.set("Content-Length", String(longueur));
  if (request.method === "HEAD") return fermer(partiel ? 206 : 200);
  if (longueur !== taille) {
    corps = morceau(corps, debut, fin);
    if (typeof FixedLengthStream !== "undefined") corps = corps.pipeThrough(new FixedLengthStream(longueur));
  }
  return new Response(corps, { status: partiel ? 206 : 200, headers: h });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.protocol === "http:") {
      url.protocol = "https:";
      return Response.redirect(url.toString(), 301);
    }
    const v = VIDEO.exec(url.pathname);
    if (v) return video(request, env, url, v[1]);
    if (url.pathname === "/") {
      url.pathname = "/index.html";
      return env.ASSETS.fetch(new Request(url, request));
    }
    return env.ASSETS.fetch(request);
  }
};
