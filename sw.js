const root=new URL('./',self.registration.scope).href
const version='island-rally-web-startup-1'
const legacy='island-rally-web-6.1.2'
const assets=['manifest.webmanifest','icon192.png','icon512.png'].map(x=>root+x)

// Only complete Island Rally builds may replace the offline copy.
async function valid(response){
 if(!response||response.status!==200||response.redirected||
   !/^text\/html\b/i.test(response.headers.get('content-type')||''))return false
 try{
  const html=await response.clone().text()
  return html.length>100000 && html.includes('<title>数学赛车 · 海岛站</title>') &&
   html.includes('<article id=card>') && html.includes('rally-language') &&
   html.trimEnd().endsWith('</script></html>')
 }catch{return false}
}
async function network(){
 const abort=new AbortController()
 const timer=setTimeout(()=>abort.abort(),10000)
 try{
  const res=await fetch(root,{cache:'no-cache',redirect:'error',signal:abort.signal})
  if(await valid(res))return res
 }catch{}finally{clearTimeout(timer)}
}
async function openCache(){try{return await caches.open(version)}catch{return null}}
async function read(c,key){try{return await c?.match(key)}catch{return null}}
async function storeGame(c,res){
 if(c&&res)await c.put(root,res.clone()).catch(()=>{})
}
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const c=await caches.open(version)
 let game=await network()
 if(!game){
  const previous=await caches.match(root,{cacheName:legacy})
  if(!await valid(previous))throw Error('No verified game available')
  game=previous
 }
 await c.put(root,game)
 await c.addAll(assets.map(x=>new Request(x,{cache:'reload'}))).catch(()=>{})
 await self.skipWaiting()
})()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 await self.clients.claim()
 if(await read(await openCache(),root))await caches.delete(legacy).catch(()=>{})
})()))
function unavailable(){
 return new Response(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Island Rally</title>
 <style>body{background:#082843;color:white;display:grid;place-content:center;min-height:90vh;text-align:center;font:17px system-ui}h1{color:#ffdc56}a{background:#ffdc56;color:#082843;border-radius:24px;padding:12px;display:block;font-weight:bold}</style>
 <h1>🏁 Island Rally</h1><p>Check your connection and try again.<br>请检查网络后重试。</p><a href="./">Retry · 重试</a>`,
 {status:503,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}})
}
self.addEventListener('fetch',event=>{
 const req=event.request
 if(req.method!=='GET')return
 const url=new URL(req.url)
 url.search='';url.hash=''
 if(assets.includes(url.href)){
  event.respondWith((async()=>await read(await openCache(),url.href)||fetch(req))())
  return
 }
 if(req.mode!=='navigate'||![root,root+'index.html'].includes(url.href))return
 // A warm navigation never waits for GitHub. Updates apply on the next launch.
 const cache=openCache()
 const saved=cache.then(c=>read(c,root))
 const fresh=network()
 event.respondWith(saved.then(async hit=>hit||await fresh||unavailable()))
 event.waitUntil(Promise.all([cache,fresh,saved]).then(async ([c,res,hit])=>{
  const tag=res?.headers.get('etag')
  if(tag&&hit?.headers.get('etag')===tag)return
  await storeGame(c,res)
 }))
})