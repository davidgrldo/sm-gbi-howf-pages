// Exact same-origin GET allowlist only. Never cache an API, redirected response or credential.
const prefix='sm-gbi-howf-pages:static:',build='84c510ea67a0c256',cacheName=prefix+build
const url=path=>new URL(path,self.registration.scope).href
const shell=url('index.html'),root=url('./')
const core=[{"url":"style.css?v=07e61cddb3c2a7cc","integrity":"sha256-B+Yc3bPCp8w0Oo7xBPKnXwrNM4cMUJ40lSfwDgZQGcA="},{"url":"js/sm.js?v=5d2a2308a8b82e59","integrity":"sha256-XSojCKi4Llll2kmdRO+zeBcyraPOhW6HN8s8CmiWPMM="},{"url":"assets/jakarta.woff2?v=153fc85b70298bee","integrity":"sha256-FT/IW3Api+6x1hpfcjMxZJ5/I7t3MCpm5hyz4vvbXnk="},{"url":"assets/icon.svg?v=2743bf3e2b99a18a","integrity":"sha256-J0O/PiuZoYouahImC3+vgUBEFOXvHcoGefWEtfzOmoU="},{"url":"assets/hero.webp?v=7ea368386ec2a108","integrity":"sha256-fqNoOG7CoQgnqRXRdUGwJ1esmGajz3eUSDgsQPUKD+4="}],optional=[{"url":"js/ui-attendance.js?v=b39d6429a0c171fe","integrity":"sha256-s51kKaDBcf6Swdjr8ruOP+7d75Nraz8McudDWQzU8RY="},{"url":"js/ui-schedule.js?v=71854550d07f995b","integrity":"sha256-cYVFUNB/mVub7BPZSG717WDh0UvUB5EI6Wlymz1s32I="},{"url":"js/ui-report.js?v=3ee2e974a5b4a979","integrity":"sha256-PuLpdKW0qXlSfUo5H4OmVv+EQYHnZWCRhP0sc/o/Nf4="},{"url":"js/ui-admin.js?v=5596034da9cd1b3a","integrity":"sha256-VZYDTanNGzosoK3LnBZQMtJpw5cN9DRLtYXeXeppy/k="},{"url":"js/ui-ibadah.js?v=d7c8e890bbcb8559","integrity":"sha256-18jokLvLhVlwh4IsGQ1j85XYWifBS5FChz15Sc+qK1E="},{"url":"js/ui-metrics.js?v=165a9411fb5fee99","integrity":"sha256-FlqUEftf7plA4PQgdcTIafyLh/6hpY3+V1JPFxYxOlg="},{"url":"js/ui-awards.js?v=308735491bc79183","integrity":"sha256-MIc1SRvHkYOAUNE5VZH+56qjvijELEqOkF3Pcjsk82s="},{"url":"js/excel.js?v=771672975e886bbe","integrity":"sha256-dxZyl16Ia76DOPfDPjqMEea1wRM0Y8D91H6nUg4xhDA="},{"url":"js/exceljs.min.js?v=6a117e88e5f031b6","integrity":"sha256-ahF+iOXwMbY9Z0G5tEHSv2YiEsLtS+8Y+mi4OBLFLZA="}]
const initial=[shell,...core.map(entry=>url(entry.url))]
const allowed=new Map([[shell,'sha256-J/kawC3Bix+1I9cJGuD6/d9CQXgexSBmpINS9VwS3wA='],...[...core,...optional].map(entry=>[url(entry.url),entry.integrity])])
self.addEventListener('message',event=>{
 if(event.data==='howf:build')event.ports[0]?.postMessage(build)
})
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
 options.integrity=allowed.get(key)
 const res=await fetch(source,options)
 if(!res.ok||res.type!=='basic'||res.url!==source)throw Error('Aset tidak valid')
 try{await (await store()).put(key,res.clone())}catch(err){if(install)throw err}
 return res
}
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const results=await Promise.allSettled(initial.map(key=>asset(key,true)))
 if(results.some(result=>result.status==='rejected')){
  await caches.delete(cacheName)
  throw Error('Aset belum lengkap')
 }
 await self.skipWaiting()
})()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 await self.clients.claim()
 const keys=await caches.keys()
 await Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==cacheName).map(k=>caches.delete(k)))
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
