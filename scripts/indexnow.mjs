/**
 * Tells Bing, Yandex and other IndexNow search engines that pages are new or
 * changed, so they are crawled within minutes instead of days. (Google does not
 * use IndexNow: for Google, submit the sitemap in Search Console.)
 *
 *   node scripts/indexnow.mjs            # sends every URL in the live sitemap
 *   node scripts/indexnow.mjs /guide     # sends only the paths you list
 *
 * RUN IT ONLY AFTER A DEPLOY: the engines fetch https://dihat.in/16fa5d8bad6ffd9a22d0237c6fde3563.txt to
 * check the key, so it has to be live first. The key is not a secret; it is a
 * public file by design.
 */
const KEY = "16fa5d8bad6ffd9a22d0237c6fde3563";
const HOST = "dihat.in";
const BASE = `https://${HOST}`;

let urls = process.argv.slice(2).map((p) => BASE + (p.startsWith("/") ? p : "/" + p));
if (urls.length === 0) {
  const xml = await (await fetch(`${BASE}/sitemap.xml`)).text();
  urls = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
}
if (urls.length === 0) throw new Error("No URLs to send");

const res = await fetch("https://api.indexnow.org/IndexNow", {
  method: "POST",
  headers: { "Content-Type": "application/json; charset=utf-8" },
  body: JSON.stringify({ host: HOST, key: KEY, keyLocation: `${BASE}/${KEY}.txt`, urlList: urls }),
});
console.log(`IndexNow: sent ${urls.length} URLs, answer ${res.status} ${res.statusText}`);
console.log("200 or 202 means accepted. 403 means the key file is not live yet; 422 means a URL is not on this host.");
