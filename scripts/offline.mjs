import { readdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
const paths = (
  await readdir("dist", { recursive: true, withFileTypes: true })
).filter((e) => e.isFile() && e.name !== "sw.js");
const urls = [],
  optional = [],
  hash = createHash("sha256");
for (const e of paths) {
  const parent = e.parentPath.replaceAll("\\", "/");
  const file = parent + "/" + e.name;
  const [url] = [
    "./" +
      file
        .split("/dist/")
        .pop()
        .replace(/^dist\//, ""),
  ];
  const laterChapterAtlas =
    url.endsWith("/atlas.webp") &&
    (url.includes("/principal/") || url.includes("/samosa-goblin/"));
  if (["./art/gameplay-screen.png", "./art/campus-cover.jpg", "./art/campus-social.jpg", "./assets/characters/campus-student/atlas.webp"].includes(url) || (url.startsWith("./content/levels/") && !url.endsWith("/roll-call.json")) || ["./art/office.png","./art/canteen.png"].includes(url) || url.startsWith("./audio/voice/") || laterChapterAtlas) optional.push(url);
  else if (!url.startsWith("./voice/") && !url.startsWith("./content/packs/")) urls.push(url);
  hash.update(await readFile(file));
}
await writeFile(
  "dist/sw.js",
  `const key='campus-exe-'+${JSON.stringify(hash.digest("hex").slice(0, 16))};
self.addEventListener('install',e=>e.waitUntil(caches.open(key).then(c=>c.addAll(${JSON.stringify(urls)})).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('campus-exe-')&&k!==key).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
const optionalUrls=new Set(${JSON.stringify(optional)}.map(path=>new URL(path,self.registration.scope).href));
self.addEventListener('message',e=>{
  if(e.data!=='campus-download-voices')return;
  e.waitUntil(caches.open(key).then(async c=>{
    for(const url of optionalUrls) if(!await c.match(url,{ignoreVary:true}))await c.add(url);
    e.ports[0]?.postMessage(true);
  }).catch(()=>e.ports[0]?.postMessage(false)));
});
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
  e.respondWith(caches.open(key).then(async c=>{
    const cached=await c.match(e.request,{ignoreVary:true});
    if(new URL(e.request.url).pathname.endsWith('/content/releases.json')){
      try {
        const response=await fetch(e.request);
        if(response.ok){await c.put(e.request,response.clone());return response}
        return cached||response;
      } catch {return cached||Response.error()}
    }
    if(cached)return cached;
    if(e.request.mode==='navigate') {
      try{return await fetch(e.request)}catch{return (await c.match('./index.html'))||Response.error()}
    }
    if(!optionalUrls.has(e.request.url))return fetch(e.request);
    const response=await fetch(e.request.url);
    if(response.ok)await c.put(e.request.url,response.clone());
    return response;
  }));
});
`,
);
