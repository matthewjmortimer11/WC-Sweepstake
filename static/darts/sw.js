// Bump on every release. Install the entire new version before retiring the old one.
const version='wheesht-darts-7'
const files=['/darts',...['darts.js','open-darts.js','open-darts.css','open-source.txt','app.webmanifest','192.png','512.png','180.png',
  'bricolage-grotesque.woff2','hanken-grotesk.woff2'].map(file=>'/darts/assets/'+file)]
async function install(){
  const cache=await caches.open(version)
  await cache.addAll(files.map(path=>new Request(path,{cache:'reload'})))
  await self.skipWaiting()
}
self.oninstall=e=>e.waitUntil(install())
self.onactivate=e=>e.waitUntil((async()=>{
  await self.clients.claim()
  for(const name of await caches.keys()){
    if(name.startsWith('wheesht-darts-')&&name!==version)await caches.delete(name)
  }
})())
self.onfetch=e=>{
  const url=new URL(e.request.url)
  if(e.request.method!=='GET'||url.origin!==location.origin)return
  const path=url.pathname==='/darts/'?'/darts':url.pathname
  if(!files.includes(path))return
  e.respondWith((async()=>{
    const cache=await caches.open(version)
    const saved=await cache.match(path)
    if(saved)return saved
    const response=await fetch(path)
    if(response.ok)await cache.put(path,response.clone()).catch(()=>{})
    return response
  })())
}
self.onmessage=e=>{
  if(e.data!=='check')return
  e.waitUntil((async()=>{
    const cache=await caches.open(version)
    for(const path of files){
      if(!await cache.match(path))await cache.add(path)
    }
    e.ports[0].postMessage(true)
  })().catch(()=>e.ports[0].postMessage(false)))
}
