// Exact same-origin GET allowlist only. Never cache an API, redirected response or credential.
const prefix='sm-gbi-howf-pages:static:',build='ae25dee0dcd22ba688',cacheName=prefix+build
const url=path=>new URL(path,self.registration.scope).href
const shell=url('index.html'),root=url('./')
const initial=['index.html','style.css?v=perf-11.1-gsm2','js/sm.js?v=perf-11.1','assets/jakarta.woff2','assets/icon.svg','assets/hero.webp'].map(url)
const optional=['attendance','schedule','report','admin','ibadah','metrics'].map(n=>url('js/ui-'+n+'.js?v=perf-11.1'))
const allowed=new Set([...initial,...optional,url('js/excel.js?v=perf-11.1'),url('js/exceljs.min.js')])
// Keep only this build's static HTML in worker memory. No requests or API data.
let opened,html10
function serveHtml10(res,start,hit){
 const headers=new Headers(res.headers)
 headers.append('Server-Timing','howfcache;dur='+(performance.now()-start).toFixed(2)+(hit?', howfmemory;dur=0':''))
 return new Response(res.body,{status:res.status,headers})
}
function store(){
 return opened??=caches.open(cacheName).catch(err=>{opened=null;throw err})
}
async function asset(key,install=false){
 // A CDN can still serve the previous index while a new worker is installing.
 const verifyShell=key===shell&&install
 const source=verifyShell?shell+'?build='+build:key
 const options={credentials:'omit',cache:'no-cache',redirect:'error'}
 if(verifyShell)options.integrity='sha256-lcAYH3TzV8FxSpx8zPun+3+9If+7xvHgwyo0/j5uejw='
 const res=await fetch(source,options)
 if(res.ok&&res.type==='basic'&&res.url===source){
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
  const navigation=key===shell&&r.mode==='navigate'
  if(navigation&&html10)return serveHtml10(html10,start,true)
  const cached=await store().then(c=>c.match(key)).catch(()=>null)
  if(!cached&&navigation)return fetch(r)
  if(!cached)return asset(key)
  if(!navigation)return cached
  // Keep the original stream on the fast path. Warm the next navigation off-path.
  const saved=cached.clone()
  event.waitUntil(saved.arrayBuffer().then(body=>{
   if(body.byteLength<65536)html10={body,status:saved.status,headers:saved.headers}
  }).catch(()=>{}))
  return serveHtml10(cached,start,false)
 })())
})
