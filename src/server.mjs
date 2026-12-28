import {createServer} from 'node:http'
import {Worker} from 'node:worker_threads'
import {readFile} from 'node:fs/promises'
import {existsSync} from 'node:fs'
import {migrate} from '../public/model.mjs'
const root=existsSync('dist/index.html')?'dist':'public'
const types={html:'text/html',mjs:'text/javascript',css:'text/css',svg:'image/svg+xml',woff2:'font/woff2'}
const pending=[]
let worker,active=false,runs=0
function next(){
  if(active||!pending.length)return
  const {order,res}=pending.shift()
  if(res.destroyed)return next()
  active=true
  worker??=new Worker(new URL('./worker.mjs',import.meta.url))
  function done(result,reset=false){
    clearTimeout(timer)
    worker.removeAllListeners('message')
    worker.removeAllListeners('error')
    if(reset||++runs>=40){worker.terminate();worker=null;runs=0}
    if(result.error)res.writeHead(422).end(JSON.stringify(result))
    else res.end(result)
    active=false
    next()
  }
  const timer=setTimeout(()=>done({error:'Replay exceeded 30 seconds. Try a shorter order.'},true),30000)
  worker.once('error',()=>done({error:'Simulation stopped. Retry from the saved order.'},true))
  worker.once('message',result=>done(result))
  worker.postMessage(order)
}
export function serve(port=4173){
  const server=createServer(async(req,res)=>{
    res.setHeader('Cache-Control','no-store')
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'none'")
    const path=req.url==='/'?'/index.html':req.url
    if(req.method==='POST'&&path==='/api/replay'){
      res.setHeader('Content-Type','application/json')
      try{
        if(req.headers['content-type']!=='application/json'||req.headers['sec-fetch-site']==='cross-site')throw Error('Use local JSON.')
        const parts=[]
        let size=0
        for await(const chunk of req){
          size+=chunk.length
          if(size>32768)throw Error('Order exceeds 32 KiB.')
          parts.push(chunk)
        }
        const order=migrate(JSON.parse(Buffer.concat(parts)))
        if(pending.length>=3)throw Error('Replay queue full. Please retry shortly.')
        pending.push({order,res})
        next()
      }catch(err){res.writeHead(400).end(JSON.stringify({error:err.message.slice(0,250)}))}
      return
    }
    const type=types[path.split('.').at(-1)]
    if(req.method==='GET' && /^\/[a-zA-Z0-9_-]+\.[a-z0-9]+$/.test(path)&&type){
      try{
        const bytes=await readFile(root+path)
        res.writeHead(200,{'Content-Type':type}).end(bytes)
        return
      }catch{}
    }
    res.writeHead(404).end()
  })
  server.on('close',()=>worker?.terminate())
  return server.listen(port,'127.0.0.1')
}
if(import.meta.main){
  const port=Number(process.env.PORT||4173)
  serve(port)
  console.log('Last Mile · http://127.0.0.1:'+port)
}
