export const actors=['Buyer','Carrier','Inspector','Arbitrator']
export const methods=['fund','depart','arrive','inspect','dispute','accept','expire','evidence','resolve','cancel']
export const stages=['Empty','Funded','Sailing','Arrived','Cancelled']
export const states=['Sealed','Held','Disputed','Accepted','Refunded','Replacement','Voided']
export const command=(actor,method,lot=0,detail='')=>({actor,method,lot,detail})
export function generate(index,excursion=false){
  const base=[21,20,22,19,23,22,24,20,18,19,22,25,24,27,26,25,21,22,20,22,21,24,22,23,20,21,24]
  return base.map((t,i)=>excursion && i>=11 && i<=20 ? [29,33,50,59,56,71,86,72,65,43][i-11] : t+(i*7+index*5)%9-4)
}
export function lot(i){
  return {name:['Atlantic salmon','Yellowfin tuna','Pacific cod'][i]||'Sea bass',code:'LM-'+(48210+i+1),
    units:100,price:[18000,20000,10000][i]||15000,exposed:40,readings:generate(i,i===1)}
}
export function sample(size=3){
  const lots=Array.from({length:size},(_,i)=>lot(i))
  const steps=[command('Buyer','fund'),command('Carrier','depart'),command('Carrier','arrive'),
    ...lots.map((_,i)=>command('Inspector','inspect',i+1))]
  if(size>1) steps.push(command('Buyer','dispute',2),command('Inspector','evidence',2,'TEMP-48212-A'))
  return {version:2,order:'PO-4821',ship:'Pacific Dawn',origin:'Seattle',destination:'Oakland',arrival:54,lots,steps}
}
function check(condition,message){if(!condition)throw Error(message)}
function shape(obj,keys){
  check(obj && typeof obj==='object' && !Array.isArray(obj) && Object.keys(obj).sort().join(' ')===keys.split(' ').sort().join(' '),'Missing or unexpected fields in order')
}
const valid=(value,min,max)=>Number.isSafeInteger(value)&&value>=min&&value<=max
export function migrate(input){
  if(input?.version===1 && Array.isArray(input.lots)) {
    const {transitHours,...old}=input
    input={...old,version:2,arrival:transitHours,lots:old.lots.map(({sensor,...lot})=>({...lot,readings:sensor}))}
  }
  check(input?.version===2,'Unsupported order version. Use a v1 or v2 order export.')
  shape(input,'version order ship origin destination arrival lots steps')
  const name=x=>typeof x==='string' && /^[A-Za-z0-9][A-Za-z0-9 ._-]{0,31}$/.test(x)
  check([input.order,input.ship,input.origin,input.destination].every(name),'Use 1–32 letters, numbers, spaces, periods, underscores or hyphens. Start with a letter or number.')
  check(input.origin!==input.destination,'Choose different ports.')
  check(valid(input.arrival,24,96),'Arrival must be 24–96 whole hours.')
  check(Array.isArray(input.lots)&&valid(input.lots.length,1,8),'Choose 1–8 containers.')
  for(const l of input.lots){
    shape(l,'name code price units exposed readings')
    check(name(l.name)&&name(l.code),'Check cargo names and container IDs.')
    check(valid(l.price,1,10000000)&&valid(l.units,1,10000)&&valid(l.exposed,1,l.units),'Check crate counts (1–10,000), exposed crates and unit price (1–10,000,000 cents).')
    check(Array.isArray(l.readings)&&l.readings.length===27&&l.readings.every(t=>valid(t,-300,500)),'Expected 27 readings in tenths of °C, from −30 to 50 °C.')
  }
  check(new Set(input.lots.map(l=>l.code)).size===input.lots.length,'Container IDs must be unique.')
  check(Array.isArray(input.steps)&&valid(input.steps.length,1,48),'Expected 1–48 actions.')
  for(const [i,s] of input.steps.entries()){
    shape(s,'actor method lot detail')
    check(actors.includes(s.actor)&&methods.includes(s.method),'Unknown actor or action.')
    check(i!==0||s.method==='fund','Fund the order first.')
    const perLot=['inspect','dispute','accept','evidence','resolve'].includes(s.method)
    check(perLot?valid(s.lot,1,input.lots.length):s.lot===0,'Invalid action target.')
    check(s.method==='resolve'?['refund','replace'].includes(s.detail):
      s.method==='evidence'?typeof s.detail==='string' && /^[A-Za-z0-9_.-]{1,48}$/.test(s.detail):s.detail==='',
      'Use a reference ID up to 48 characters with letters, numbers, periods, underscores or hyphens.')
  }
  return input
}
export function editReading(order,id,index,tenths,exposed){
  const o=structuredClone(order), l=o.lots[id-1]
  l.readings[index]=tenths
  l.exposed=exposed
  o.steps=o.steps.filter(s=>s.lot!==id||s.method==='inspect')
  return migrate(o)
}
export function refundFor(lot){
  return (BigInt(lot.units)*BigInt(lot.price)-BigInt(lot.carrier))*BigInt(lot.damaged)/BigInt(lot.units)
}
