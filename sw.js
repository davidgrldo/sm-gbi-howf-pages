// Only exact public asset URLs are eligible. Never handle POST, OAuth, redirects or API data.
const prefix='sm-gbi-howf-pages:static:'
const build='9886ae414f7323d86f'
const cacheName=prefix+build
const url=path=>new URL(path,self.registration.scope).href
const shell=url('index.html')
const initial=['index.html','style.css?v=perf-3','js/config.js','js/boot.js?v=perf-3','js/sm.js?v=perf-3','assets/jakarta.woff2','assets/icon.svg','assets/hero.webp'].map(url)
const allowed=new Set([...initial,url('js/excel.js?v=perf-3'),url('js/exceljs.min.js')])
async function asset(key){
 const res=await fetch(key,{credentials:'omit',cache:'no-cache',redirect:'error'})
 if(res.ok&&res.type==='basic'&&res.url===key){
  const store=await caches.open(cacheName)
  await store.put(key,res.clone())
 }
 return res
}
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const responses=await Promise.all(initial.map(asset))
 if(!responses.every(r=>r.ok))throw Error('Aset belum lengkap')
 await self.skipWaiting()
})()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 const keys=await caches.keys()
 await Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==cacheName).map(k=>caches.delete(k)))
 await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
 const r=event.request
 if(r.method!=='GET'||r.headers.has('authorization')||r.headers.has('range'))return
 const key=r.url===url('./')?shell:r.url
 if(!allowed.has(key))return
 event.respondWith((async()=>{
  const cached=await caches.match(key,{cacheName})
  return cached||asset(key)
 })())
})
