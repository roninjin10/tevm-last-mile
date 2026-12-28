import {createMemoryClient} from '@tevm/memory-client'
import {decodeErrorResult,encodeFunctionData,decodeFunctionResult,decodeEventLog,keccak256,stringToHex} from 'viem'
import runtime from '../contract/runtime.json' with {type:'json'}
import {actors,migrate,states,stages} from '../public/model.mjs'
const {abi,code}=runtime
const addr=n=>'0x'+n.toString(16).padStart(40,'0')
const to=addr(0x2000)
const hash=value=>keccak256(stringToHex(JSON.stringify(value)))
export const addressOf=role=>addr(0x1001+actors.indexOf(role))
function args(o,s){
  const l=o.lots[s.lot-1]
  switch(s.method){
    case 'fund': return [o.lots.map(l=>l.units),o.lots.map(l=>l.price),
      hash([o.order,o.ship,o.origin,o.destination,o.lots.map(l=>[l.code,l.name,l.units,l.price])])]
    case 'arrive':return [o.arrival]
    case 'inspect':return [s.lot,Math.max(...l.readings),l.exposed,hash([l.code,l.readings,l.exposed])]
    case 'evidence':return [s.lot,hash([l.code,s.detail])]
    case 'resolve':return [s.lot,s.detail==='replace']
    case 'accept':case 'dispute':return [s.lot]
    default:return []
  }
}
export async function execute(input){
  const o=migrate(input)
  const vm=createMemoryClient({loggingLevel:'error'})
  await vm.tevmSetAccount({address:to,deployedBytecode:code})
  for(const actor of actors) await vm.tevmSetAccount({address:addressOf(actor),balance:10n**20n})
  const read=async(functionName,args=[])=>{
    const data=encodeFunctionData({abi,functionName,args})
    const result=await vm.request({method:'eth_call',params:[{to,data},'latest']})
    return decodeFunctionResult({abi,functionName,data:result})
  }
  const events=[]
  for(const [i,s] of o.steps.entries()){
    const from=addressOf(s.actor)
    const data=encodeFunctionData({abi,functionName:s.method,args:args(o,s)})
    try {
      const tx=await vm.tevmCall({from,to,data,gasLimit:3000000n,addToBlockchain:true,throwOnFail:false})
      if(tx.errors?.length) {
        if(tx.rawData?.startsWith('0x08c379a0'))throw Error(decodeErrorResult({abi,data:tx.rawData}).args[0])
        throw tx.errors[0]
      }
      const receipt=await vm.getTransactionReceipt({hash:tx.txHash})
      if(receipt.status!=='success'||receipt.logs.length!==1)throw Error('Missing successful Entry receipt')
      const log=receipt.logs[0]
      const {args:entry}=decodeEventLog({abi,...log})
      if(entry.actor.toLowerCase()!==from||log.address.toLowerCase()!==to)throw Error('Unexpected receipt source')
      events.push({...entry,hash:receipt.transactionHash,block:receipt.blockNumber,gas:receipt.gasUsed,status:receipt.status})
    }catch(error){
      const reason=error.message.match(/Wrong role|Duplicate scan|Duplicate reference|Window closed|Already departed or unpaid|No open exception|Dispute required|Already funded|Cancel before departure|Invalid arrival|Check arrival and lot|Window not open|Lot is not on hold|Finish inspections first|Buyer or expired window required/i)
      throw Error('Step '+(i+1)+' ('+s.actor+' · '+s.method+') failed: '+(reason?.[0]||error.message.slice(0,180)))
    }
  }
  const [stage,deposits,carrier,buyer,escrow,hour,deadline,count]=await read('totals')
  const lots=[]
  for(let i=0;i<Number(count);i++){
    const [units,price,damaged,peak,carrier,buyer,status,report]=await read('lots',[i])
    lots.push({units,price,damaged,peak,carrier,buyer,status:states[status],report})
  }
  if(deposits!==carrier+buyer+escrow||escrow!==events.at(-1).remaining)throw Error('Escrow conservation failed')
  return {stage:stages[stage],deposits,carrier,buyer,escrow,hour,deadline,lots,events,address:to}
}
