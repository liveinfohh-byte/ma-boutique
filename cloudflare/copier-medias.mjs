// Au moment de la mise en ligne : copie les photos et vidéos des produits avec le site (gratuit et illimité chez Cloudflare)
// et remplace leurs adresses. En cas de souci, la mise en ligne continue : la boutique reprend alors le fichier à la source (script.js et https.js).
import { readFile, writeFile, readdir, mkdir } from "node:fs/promises";
import path from "node:path";

const SORTIE = process.argv[2] || "site-en-ligne";
const SITE = "https://discount-live.fr";
const BASE = "https://gkubrzlkurovvrhjsbwt.supabase.co";
const PUBLIC = BASE + "/storage/v1/object/public/";
const CLE = "sb_publishable_nhSAmYZw3Lq6yZRQ--OlGw_BBZhvQzG"; // déjà publique dans script.js
const PHOTO = /https:\/\/gkubrzlkurovvrhjsbwt\.supabase\.co\/storage\/v1\/object\/public\/((?:photos|videos)\/[\w-]+(?:\/[\w-]+)*\.(?:jpe?g|png|webp|gif|avif|mp4|webm|mov))/gi;
const MAX_FICHIERS = 8000, MAX_TAILLE = 24 * 1024 * 1024, MAX_TOTAL = 1200 * 1024 * 1024;
const chemins = new Set();
const relever = (t) => { for (const m of t.matchAll(PHOTO)) chemins.add(m[1]); };
const lire = (u, o = {}) => fetch(u, { ...o, signal: AbortSignal.timeout(60000) });

// 1. Les pages : adresses des photos et des vidéos
const pages = [];
for (const d of ["", "produit"]) {
  for (const f of await readdir(path.join(SORTIE, d)).catch(() => [])) if (/\.(html|xml)$/.test(f)) pages.push(path.join(SORTIE, d, f));
}
for (const p of pages) {
  const t = await readFile(p, "utf8");
  relever(t);
  const n = t.replaceAll(PUBLIC + "photos/", SITE + "/medias/photos/").replaceAll(PUBLIC + "videos/", SITE + "/medias/videos/");
  if (n !== t) await writeFile(p, n);
}

// 2. La boutique : on allume l'interrupteur
const js = path.join(SORTIE, "script.js"), code = await readFile(js, "utf8");
if (!code.includes("const MEDIAS_CLOUDFLARE = false;")) throw new Error("Interrupteur introuvable dans script.js");
await writeFile(js, code.replace("const MEDIAS_CLOUDFLARE = false;", "const MEDIAS_CLOUDFLARE = true;"));

// 3. Les photos et vidéos du catalogue
try {
  const r = await lire(BASE + "/rest/v1/produits?select=image_url,couleurs,details", { headers: { apikey: CLE, Authorization: "Bearer " + CLE } });
  if (!r.ok) throw new Error("réponse " + r.status);
  relever(JSON.stringify(await r.json()).replaceAll("\\", ""));
} catch (e) { console.warn("Catalogue non lu :", e.message); }

let copies = 0, dejaLa = 0, ratees = 0, total = 0;
async function copier(c) {
  // d'abord chez nous (déjà copiée la dernière fois), sinon à la source
  for (const u of [SITE + "/medias/" + c, PUBLIC + c]) {
    try {
      const r = await lire(u);
      if (!r.ok || !(r.headers.get("content-type") || "").startsWith(c.startsWith("videos/") ? "video/" : "image/")) continue;
      const b = Buffer.from(await r.arrayBuffer());
      if (!b.length || b.length > MAX_TAILLE || total + b.length > MAX_TOTAL) continue;
      total += b.length;
      const f = path.join(SORTIE, "medias", c);
      await mkdir(path.dirname(f), { recursive: true });
      await writeFile(f, b);
      copies++; if (u.startsWith(SITE)) dejaLa++;
      return;
    } catch { /* on essaie l'adresse suivante */ }
  }
  ratees++;
}
const recents = (d) => [...chemins].filter((c) => c.startsWith(d)).sort().reverse();
const file = [...recents("photos/"), ...recents("videos/")].slice(0, MAX_FICHIERS); // les photos d'abord, les plus récentes en premier
await Promise.all(Array.from({ length: 8 }, async () => { while (file.length) await copier(file.shift()); }));
console.log(`Photos et vidéos copiées : ${copies} (dont ${dejaLa} déjà chez Cloudflare), non copiées : ${ratees}`);
