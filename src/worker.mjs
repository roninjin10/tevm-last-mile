import {parentPort} from 'node:worker_threads'
import {execute} from './engine.mjs'
parentPort.on('message',async order=>{
  try{
    const result=await execute(order)
    parentPort.postMessage(JSON.stringify(result,(_,x)=>typeof x==='bigint'?String(x):x))
  }catch(err){
    parentPort.postMessage({error:err.message.slice(0,300)})
  }
})
