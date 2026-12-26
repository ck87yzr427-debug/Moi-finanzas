const CACHE = "moi-finanzas-v1110-uso-diario";
const CORE = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icon-192.png",
  "./icon-512.png",
  "./icon-maskable-512.png",
  "./apple-touch-icon.png",
  "./supabase-config.js",
  "./work-assistants.js",
  "./finance-core.js",
  "./finance-ui.js",
  "./quote-core.js",
  "./revision-core.js",
  "./revision-ui.js",
  "./budget-style.js",
  "./brand-logo.js",
  "./receipt-core.js",
  "./receipt-ui.js",
  "./budget-pdf.js",
  "./vendor/pdf-lib-1.17.1.min.js"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(CORE))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE && !k.startsWith("moi-finanzas-data-")).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  if(event.request.method !== "GET") return;
  const req=event.request;

  if(req.mode === "navigate"){
    event.respondWith(
      fetch(req,{cache:"no-store"})
        .then(resp=>{
          const copy=resp.clone();
          caches.open(CACHE).then(cache=>cache.put("./index.html",copy));
          return resp;
        })
        .catch(()=>caches.match("./index.html"))
    );
    return;
  }

  const path=new URL(req.url).pathname;
  if(["supabase-config.js","work-assistants.js","finance-core.js","finance-ui.js","quote-core.js","budget-pdf.js","budget-style.js","brand-logo.js","receipt-core.js","receipt-ui.js","revision-core.js","revision-ui.js"].some(file=>path.endsWith("/"+file))){
    event.respondWith(fetch(req,{cache:"no-store"}).then(resp=>{
      if(resp && resp.status===200){
        const copy=resp.clone();
        caches.open(CACHE).then(cache=>cache.put(req,copy));
      }
      return resp;
    }).catch(()=>caches.match(req)));
    return;
  }

  event.respondWith(
    caches.match(req).then(cached=>cached || fetch(req).then(resp=>{
      if(resp && resp.status===200){
        const copy=resp.clone();
        caches.open(CACHE).then(cache=>cache.put(req,copy));
      }
      return resp;
    }))
  );
});
