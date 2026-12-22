const prefix='island-rally-web-',version=prefix+'6.0.1'
const root=new URL('./',self.registration.scope).href
const assets=['manifest.webmanifest','icon192.png','icon512.png'].map(x=>root+x)
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(version)
 await cache.addAll([root,...assets].map(x=>new Request(x,{cache:'reload'})))
 await self.skipWaiting()
})()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==version)await caches.delete(key)
 await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
 const req=event.request,url=new URL(req.url)
 if(req.method!=='GET')return
 url.search='';url.hash=''
 if(assets.includes(url.href))event.respondWith(caches.open(version).then(async c=>(await c.match(url.href))||fetch(req)))
 else if(req.mode==='navigate'&&[root,root+'index.html'].includes(url.href))event.respondWith((async()=>{
  const c=await caches.open(version)
  try{
   const res=await fetch(req,{cache:'no-cache',signal:AbortSignal.timeout(5000)})
   if(res.ok&&res.headers.get('content-type')?.includes('text/html')){
    await c.put(root,res.clone()).catch(()=>{})
    return res
   }
   return await c.match(root)||res
  }catch{return await c.match(root)||Response.error()}
 })())
})
