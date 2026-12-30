// Exact same-origin GET allowlist only. Never cache an API, redirected response or credential.
const prefix='sm-gbi-howf-pages:static:',build='3233039ed0642f273b',cacheName=prefix+build
const url=path=>new URL(path,self.registration.scope).href
const shell=url('index.html'),root=url('./')
const initial=['index.html','style.css?v=perf-9','js/sm.js?v=perf-9','assets/jakarta.woff2','assets/icon.svg','assets/hero.webp'].map(url)
const optional=['attendance','schedule','report','admin','ibadah','metrics'].map(n=>url('js/ui-'+n+'.js?v=perf-9'))
const allowed=new Set([...initial,...optional,url('js/excel.js?v=perf-9'),url('js/exceljs.min.js')])
let opened
function store(){
 return opened??=caches.open(cacheName).catch(err=>{opened=null;throw err})
}
async function asset(key,install=false){
 const res=await fetch(key,{credentials:'omit',cache:'no-cache',redirect:'error'})
 if(res.ok&&res.type==='basic'&&res.url===key){
  try{await (await store()).put(key,res.clone())}catch(err){if(install)throw err}
 }
 return res
}
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const responses=await Promise.all(initial.map(key=>asset(key,true)))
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
 const key=r.url===root?shell:r.url
 if(!allowed.has(key))return
 event.respondWith((async()=>{
  const start=performance.now()
  const cached=await store().then(c=>c.match(key)).catch(()=>null)
  if(!cached)return asset(key)
  if(key!==shell||r.mode!=='navigate')return cached
  const headers=new Headers(cached.headers)
  headers.append('Server-Timing','howfcache;dur='+(performance.now()-start).toFixed(2))
  return new Response(cached.body,{status:cached.status,headers})
 })())
})
