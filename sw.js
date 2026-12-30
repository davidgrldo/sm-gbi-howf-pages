// Exact same-origin GET allowlist only. Never cache an API, redirected response or credential.
const prefix='sm-gbi-howf-pages:static:',build='ffd56e59a1e32ba9',cacheName=prefix+build
const url=path=>new URL(path,self.registration.scope).href
const shell=url('index.html'),root=url('./')
const core=[{"url":"style.css?v=1affeee481674a6b","integrity":"sha256-Gv/u5IFnSmsDb7nLFlSsRi4ibACMQIjXLysVynh5FDQ="},{"url":"js/sm.js?v=a155cbead4e7b065","integrity":"sha256-oVXL6tTnsGW42GGvGbwtyg6KSDh55PPWfBHFhWalsuM="},{"url":"assets/jakarta.woff2?v=153fc85b70298bee","integrity":"sha256-FT/IW3Api+6x1hpfcjMxZJ5/I7t3MCpm5hyz4vvbXnk="},{"url":"assets/icon.svg?v=2743bf3e2b99a18a","integrity":"sha256-J0O/PiuZoYouahImC3+vgUBEFOXvHcoGefWEtfzOmoU="},{"url":"assets/hero.webp?v=7ea368386ec2a108","integrity":"sha256-fqNoOG7CoQgnqRXRdUGwJ1esmGajz3eUSDgsQPUKD+4="}],optional=[{"url":"js/ui-attendance.js?v=ba8e91d88093b520","integrity":"sha256-uo6R2ICTtSCIyyggv+ZFxlfjPwl3jplnB6ZcYKtNHro="},{"url":"js/ui-schedule.js?v=67e7b82a53d4dcde","integrity":"sha256-Z+e4KlPU3N7BPs0k4GZHDqU6kuyr0HsICSTnZI0Mc+U="},{"url":"js/ui-report.js?v=efa4045e9f1d5cf8","integrity":"sha256-76QEXp8dXPjO/hNcUaRGK2ij02GiAZiHg7PSxUZ0uJw="},{"url":"js/ui-admin.js?v=7e904a0e4d662813","integrity":"sha256-fpBKDk1mKBMVELul+Oz0fcPcNMS96AnKEbpuDYxsQps="},{"url":"js/ui-ibadah.js?v=e7cca9bedd9a537e","integrity":"sha256-58ypvt2aU36oZJMjgdjxiP8D8ISSEXqL+1apfFwmcrQ="},{"url":"js/ui-metrics.js?v=165a9411fb5fee99","integrity":"sha256-FlqUEftf7plA4PQgdcTIafyLh/6hpY3+V1JPFxYxOlg="},{"url":"js/ui-awards.js?v=a3a5b0915684cdf1","integrity":"sha256-o6WwkVaEzfE1R9m0RxHkOGgCGUCaay8qPzRJKPm3R8A="},{"url":"js/excel.js?v=508f742b8a56b59e","integrity":"sha256-UI90K4pWtZ61sbBjJTUcl2+YQcjfvPHVPCx5eTT8Qts="},{"url":"js/exceljs.min.js?v=6a117e88e5f031b6","integrity":"sha256-ahF+iOXwMbY9Z0G5tEHSv2YiEsLtS+8Y+mi4OBLFLZA="}]
const initial=[shell,...core.map(entry=>url(entry.url))]
const allowed=new Map([[shell,'sha256-xInC26J9ZK48pCzrcaD2mFyagUgDSoUt/JvDEdT6mSQ='],...[...core,...optional].map(entry=>[url(entry.url),entry.integrity])])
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
