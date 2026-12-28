import './guide.mjs'
import {icon} from './icons.mjs'
import {harbor,container} from './harbor.mjs'
import {command,lot,sample,migrate,actors,editReading,refundFor,generate} from './model.mjs'
const $=s=>document.querySelector(s)
const app=$('#app'),modal=$('#modal'),topbar=$('#top')
const money=n=>{
  const x=BigInt(n)
  return '$'+(x/100n).toLocaleString('en-US')+'.'+String(x%100n).padStart(2,'0')
}
const temp=t=>(Number(t)/10).toFixed(1)+'°C'
const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const btn=(action,text,symbol='',cls='')=>`<button type="button" data-do="${action}" class="${cls}">${symbol?icon(symbol):''}${text}</button>`
const square=(action,symbol,label,cls='')=>`<button type="button" data-do="${action}" class="square ${cls}" title="${label}" aria-label="${label}">${icon(symbol)}</button>`
const line=(name,value)=>`<div class="spread money"><span>${name}</span><b class="wrap">${value}</b></div>`
const colors=['#3685c7','#ee7229','#289b97','#956cce','#be523c','#cb974c','#6379b2','#759353']
const key='last-mile:library',roleKey='last-mile:actor'
let library={version:2,active:0,orders:[]},role='Arbitrator',page='Overview',order,state,selected=1,frame=0,reading=0,zoom=1,busy=false,timer,notice,stored,failed,focusBlock
const cargo=()=>order.lots[selected-1],result=()=>state.lots[selected-1]
const inspected=id=>order.steps.findIndex(s=>s.method==='inspect'&&s.lot===id)
const closed=()=>Number(state.hour)>Number(state.deadline)&&state.stage==='Arrived'
const final=()=>state.escrow==='0'
const maxFrame=()=>state.events.length-1+(state.events.length>2?27:0)
const eventFrame=i=>i>1?i+27:i
const frameEvent=()=>frame<2?frame:frame<29?-1:frame-27
const duration=i=>Math.round((1+(order.arrival-1)*i/26)*60)
const hourText=i=>Math.floor(duration(i)/60)+'h '+String(duration(i)%60).padStart(2,'0')+'m'
const peak=id=>Math.max(...order.lots[id-1].readings)
const dateLabel=()=>order.arrival>36?`<span class="tag">${icon('clock')}Delayed ${order.arrival-36}h</span>`:'<span class="tag ok">On time</span>'
function toast(text,sticky=false){
  clearTimeout(notice)
  $('#toast').textContent=text
  if(!sticky)notice=setTimeout(()=>$('#toast').textContent='',3400)
}
function show(title,html,large=false){
  stop()
  modal.className=large?'large':''
  modal.innerHTML=`<div class="spread dialoghead"><h2 id="modalTitle">${title}</h2>${square('close','close','Close','bare')}</div><div class="dialogbody">${html}<div role="alert" class="error"></div></div>`
  if(!modal.open)modal.showModal()
  else modal.querySelector('button').focus()
  modal.scrollTop=0
}
function problem(err){
  if(modal.open)modal.querySelector('.error').textContent=err.message
  else show('Could not apply change',`<p>${escape(err.message)}</p>${btn('close','Return to workspace')}`)
}
function persist(next){
  if(localStorage.getItem(key)!==stored)throw Error('This library changed in another tab. Reload before continuing.')
  localStorage.setItem(key,JSON.stringify(next))
  stored=localStorage.getItem(key)
  library=next
}
async function run(input,mode='update',message=''){
  if(busy)return
  stop()
  busy=true
  const target=modal.open?modal:app
  target.setAttribute('aria-busy','true')
  if(modal.open)modal.querySelector('.error').textContent='Running local Tevm…'
  else toast('Running local Tevm…',true)
  try{
    const checked=migrate(input)
    const next=structuredClone(library)
    if(mode==='add'){
      if(next.orders.length>=12)throw Error('Library full. Export and remove an order before adding another.')
      next.active=next.orders.push(checked)-1
    }else if(typeof mode==='number')next.active=mode
    else next.orders[next.active]=checked
    const response=await fetch('/api/replay',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(checked),signal:AbortSignal.timeout(125000)})
    if(!(response.headers.get('Content-Type')||'').includes('application/json'))throw Error('Local engine unavailable. Start the server with npm start and retry.')
    const decoded=await response.json()
    if(!response.ok)throw Error(decoded.error||'No valid settlement receipt.')
    persist(next)
    order=checked
    state=decoded
    failed=null
    if(mode!=='update'){
      const disputed=state.lots.findIndex(l=>['Held','Disputed'].includes(l.status))
      selected=disputed>=0?disputed+1:1
    }
    modal.close()
    frame=maxFrame()
    reading=cargo().readings.indexOf(peak(selected))
    zoom=1
    page='Overview'
    draw()
    toast(message)
    if(mode!=='update')window.scrollTo(0,0)
  }catch(err){
    failed=err.message==='Failed to fetch'?'Could not reach the local engine. Start npm start and retry.':err.message
    toast('')
    if(!state&&!modal.open)recovery(failed)
    else problem(Error(failed+' Your previous order is unchanged.'))
  }finally{
    target.removeAttribute('aria-busy')
    busy=false
  }
}
function addStep(method,id=0,detail=''){
  const entry=command(role,method,id,detail)
  return run({...order,steps:[...order.steps,entry]},'update','Recorded on local Tevm')
}
function header(){
  topbar.innerHTML=`<div class="bar row"><div class="brand"><img alt="" src="/mark.svg">Last Mile</div><nav aria-label="Workspace">${[['Overview','overview'],['Orders','orders'],['Event log','log']].map(([n,i])=>`<button data-do="nav:${n}" ${page===n?'class="current" aria-current="page"':''}>${icon(i)}${n}</button>`).join('')}</nav><div class="row tools"><span class="tevm"><i class="dot"></i>Local Tevm</span>${square('help','help','How it works','bare')}${btn('roles',role+icon('down'),'person','role')}</div></div>`
}
function draw(){
  stop()
  header()
  if(page==='Orders'||!state)return orders()
  if(page==='Event log')return logView()
  app.innerHTML=`<div class="spread title"><div class="wrap"><div class="group"><h1>${order.ship}</h1>${final()?'<span class="tag ok">'+(state.stage==='Cancelled'?'Cancelled':'Settled')+'</span>':state.stage==='Arrived'?dateLabel():'<span class="tag">'+state.stage+'</span>'}</div>
    <div class="meta"><span class="mono">${order.order}</span><i></i><span class="row">${order.origin} ${icon('arrow')} ${order.destination}</span><i></i><span class="row units">${icon('orders')} ${order.lots.length} container${order.lots.length>1?'s':''}</span></div></div>
    <div class="group actions">${btn('replay','Replay','replay')}${btn('new','New order','plus','primary')}${square('manage','more','Order options')}</div></div>
    <div class="layout"><div class="column">
      <section class="card voyage" aria-label="Shipment replay"><div class="map" id="map"><canvas aria-label="Illustrated container vessel approaching the destination berth" role="img"></canvas>
      <div class="maplabel row">${icon('anchor')}${order.destination} Harbor</div><div class="maptools">${square('expand','expand','Toggle expanded map')}${square('zoomIn','plus','Zoom in')}${square('zoomOut','minus','Zoom out')}</div>
      <span class="coords">${order.destination==='Oakland'?'37°47′ N &nbsp; 122°17′ W':'SIMULATED HARBOR'}</span>
      <span class="location row" id="mapStatus"></span></div>
      <div class="timeline">${square('play','play','Play timeline','play')}<div class="track"><div class="rail"><div class="rule"></div><div id="ticks"></div><input type="range" id="time" aria-label="Voyage timeline" min="0" max="${maxFrame()}" value="${frame}"></div>
      <div class="spread under" id="moment"></div></div></div></section>
      <section class="card chart" aria-label="Temperature log"></section></div>
      <div class="column"><section class="card manifest"><div class="cardhead spread"><h2>${icon('orders')}Cargo manifest <span class="count">${order.lots.length}</span></h2>${btn('details','Details'+icon('up'),'','link')}</div><div class="list"></div></section><section class="card escrow"></section></div>
    </div>`
  manifest()
  timeline()
}
function manifest(){
  $('.list').innerHTML=order.lots.map((l,i)=>{
    const {status}=state.lots[i],alert=['Held','Disputed'].includes(status)
    return `<button class="lot ${i+1===selected?'active':''}" aria-pressed="${i+1===selected}" data-do="lot:${i+1}">
    ${container(colors[i])}<span>${l.name}<small>${l.code} · ${l.units} crates</small></span>
    <span class="right">${temp(peak(i+1))}<small class="${alert?'orange':status==='Sealed'?'':'mint'}">${status==='Accepted'?'Cleared':status}</small></span></button>`
  }).join('')
  escrow()
  chart()
}
function escrow(){
  const {deposits,carrier,buyer,escrow}=state
  const buckets=[['Released to carrier',carrier,'#55ccac'],['Held in escrow',escrow,'#ff8448'],['Returned to buyer',buyer,'#83aef4']]
  $('.escrow').innerHTML=`<div class="cardhead spread"><h2>${icon('lock')}Escrow</h2>${btn('statement','Statement'+icon('up'),'','link')}</div><div class="inset"><div class="value">${money(deposits)}</div>
    <div class="funds">${buckets.filter(b=>b[1]!=='0').map(([,amount,col])=>`<i style="--color:${col};flex:${amount}"></i>`).join('')}</div>
    ${buckets.map(([name,amount,col])=>line(`<i class="key" style="--color:${col}"></i>`+name,money(amount))).join('')}
    <div class="next"><hr>${actions()}</div></div>`
}
function actions(){
  const l=result(),status=l.status
  const go=(title,description,action,label,other='')=>`<h3>${title}</h3><p>${description}</p>${btn(action,label+icon('arrow'),'','wide primary')}${other}`
  const switchTo=actor=>go(actor+' sign-off required','You are acting as '+role+'. Switch to continue.','role:'+actor,'Switch to '+actor)
  if(final())return go(state.stage==='Cancelled'?'Order cancelled':'Settlement complete','Every deposited cent is accounted for.','statement','View statement')
  if(state.stage==='Funded'){
    if(role==='Carrier')return go('Ready to sail','Release a 20% advance on each lot.','depart','Confirm departure')
    if(role==='Buyer')return go('Order funded','Cancellation is available until departure.','role:Carrier','Switch to Carrier',btn('cancel','Cancel order','','wide link'))
    return switchTo('Carrier')
  }
  if(state.stage==='Sailing')return role==='Carrier'?go('In transit','Scheduled for hour 36. Record the actual arrival.','arrive','Log arrival'):switchTo('Carrier')
  if(status==='Sealed')return role==='Inspector'?go('Inspect '+cargo().code,'Peak '+temp(peak(selected))+' · Limit 4.0°C · '+cargo().exposed+' crates at risk.','inspect','Sign inspection'):switchTo('Inspector')
  if(['Held','Disputed'].includes(status)){
    const deadline=closed()?'Window closed':'Window ends at hour '+state.deadline
    let html=''
    if(status==='Disputed'&&role==='Arbitrator')html=go('Dispute open',`${cargo().code} · ${l.damaged} of ${l.units} crates affected`,'review','Review dispute')
    else if(status==='Held'&&role==='Buyer'&&!closed())html=go('Temperature exception',deadline+' · '+l.damaged+' crates affected.','dispute','Open dispute',btn('accept','Accept lot','','link wide'))
    else if(role==='Carrier'&&status==='Held'&&closed())html=go('No dispute filed',deadline+'. Release the remaining balance.','accept','Release lot')
    else html=switchTo(status==='Disputed'?'Arbitrator':closed()?'Carrier':'Buyer')
    if(role!=='Arbitrator')html+=`<hr><p>${deadline} · Now hour ${state.hour}</p>`+btn('evidence','Attach reference','file','wide')
    if(role==='Carrier'&&!closed()&&state.lots.every(l=>l.status!=='Sealed'))html+=btn('expire','Advance past deadline','','link wide')
    return html
  }
  const next=state.lots.findIndex(l=>['Sealed','Held','Disputed'].includes(l.status))
  return go(cargo().code+' · '+status,'This lot has been settled.','lot:'+(next+1),'Next open lot')
}
function map(){
  const el=$('#map canvas')
  if(!el)return
  harbor(el,{progress:frame>=29?1:frame/29,zoom})
  $('#mapStatus').innerHTML=icon('ship')+(frame>=29?'Berth 04':frame===0?'At origin':state.stage==='Cancelled'?'Cancelled':'In transit')
}
function timeline(){
  const event=frameEvent(),e=state.events[event],last=maxFrame()
  const range=$('#time')
  if(!range)return
  range.value=frame
  range.disabled=!last
  $('.play').disabled=!last
  if(event===-1)reading=frame-2
  const title=e?e.action+(Number(e.lot)?' · '+order.lots[e.lot-1].code:''):'At sea · '+temp(cargo().readings[reading])
  const when=e?'Hour '+e.atHour:hourText(reading)
  range.setAttribute('aria-valuetext',when+' · '+title)
  $('.rule').style.setProperty('--pos',100*frame/(last||1)+'%')
  $('#ticks').innerHTML=state.events.map((e,i)=>[eventFrame(i),i]).concat(event<0?[[frame,-1]]:[]).map(([x,i])=>`<i class="tick ${x<=frame?'past':''} ${x===frame?'here':''}" style="--x:${100*x/(last||1)}%"></i>`).join('')
  $('#moment').innerHTML=`<b class="wrap">${title}</b>${e?btn('entry:'+event,'#'+e.block,'','link'):''}<time>${when}</time>`
  map()
  graph()
}
function stop(){
  clearTimeout(timer)
  timer=null
  const el=$('.play')
  if(el){el.innerHTML=icon('play');el.setAttribute('aria-label','Play timeline')}
}
function play(restart){
  if(timer&&!restart){stop();return}
  if(!maxFrame()){toast('Only the funding receipt is available. Record departure to continue.');return}
  stop()
  if(restart||frame===maxFrame())frame=0
  $('.play').innerHTML=icon('pause')
  $('.play').setAttribute('aria-label','Pause timeline')
  function tick(){
    timeline()
    if(frame===maxFrame())return stop()
    timer=setTimeout(()=>{frame++;tick()},frameEvent()===-1?205:950)
  }
  tick()
}
function chart(){
  $('.chart').innerHTML=`<div class="spread cardhead charthead"><h2>${icon('temp')}Temperature log</h2><div class="row"><select id="sensor" aria-label="Sensor container">${order.lots.map((l,i)=>`<option value="${i+1}" ${i+1===selected?'selected':''}>${l.code}</option>`).join('')}</select>${square('edit','edit','Edit reading')}</div></div>
    <div class="group chartinfo"></div><div class="plot"><div class="graph"><div id="path"></div><input type="range" id="reading" min="0" max="26" aria-label="Sensor sample" value="${reading}"></div>
    <div class="spread labels">${[0,1,2,3,4].map(i=>`<span>${Math.round(1+(order.arrival-1)*i/4)}h</span>`).join('')}</div></div><div class="foot spread"></div>`
  graph()
}
function graph(){
  const data=cargo().readings,t=data[reading],high=peak(selected),min=Math.min(0,Math.floor(Math.min(...data)/20)*20),max=Math.max(60,Math.ceil((high+5)/20)*20)
  const x=i=>i/26*640,y=t=>128*(max-t)/(max-min)
  const path=data.map((t,i)=>x(i)+','+y(t)).join(' ')
  const cut=y(40)/128
  const step=(max-min)>150?50:20
  const lines=[]
  for(let t=min;t<=max;t+=step)lines.push(t)
  const width=$('.graph').clientWidth
  $('#path').innerHTML=`<svg viewBox="0 0 640 128" width="100%" height="132" preserveAspectRatio="none" aria-hidden="true">
  <defs><linearGradient id="stroke" gradientUnits="userSpaceOnUse" x2="0" y2="128"><stop offset="${cut}" stop-color="#ff8448"/><stop offset="${cut}" stop-color="#58d6c0"/></linearGradient>
  <linearGradient id="area" x2="0" y2="1"><stop stop-color="#ff8448" stop-opacity=".36"/><stop offset=".65" stop-color="#ff8448" stop-opacity=".07"/><stop offset="1" stop-color="#153637" stop-opacity=".04"/></linearGradient></defs>
  ${lines.map(t=>`<path d="M0 ${y(t)}h640" stroke="#303640" stroke-width="1"/>`).join('')}
  <path d="M0 ${y(40)}h640" stroke="#ff955c" stroke-dasharray="6 6" opacity=".85"/>
  <polygon points="0,128 ${path} 640,128" fill="url(#area)"/>
  <polyline points="${path}" fill="none" stroke="url(#stroke)" stroke-width="2.5" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>
  <path d="M${x(reading)} 0v128" stroke="#c5ccd6" stroke-dasharray="4 4"/>
  <ellipse cx="${x(reading)}" cy="${y(t)}" rx="${5*640/width}" ry="5" fill="${t>40?'#ff8448':'#58d6c0'}" stroke="white" stroke-width="2"/></svg>
  ${lines.map(t=>`<span class="axis" style="top:${100*y(t)/128}%">${t/10}°</span>`).join('')}`
  $('#reading').value=reading
  $('#reading').setAttribute('aria-valuetext',hourText(reading)+' · '+temp(t))
  $('.chartinfo').innerHTML=`<b class="${t>40?'orange':'mint'}">${temp(t)}</b><time>${hourText(reading)}</time><span class="muted"><i class="legend"></i>4°C limit</span>`
  const i=inspected(selected)
  const end=order.steps.findLastIndex(s=>s.lot===selected&&['resolve','inspect','accept'].includes(s.method))
  $('.foot').innerHTML=`<span>Modeled peak <b>${temp(high)}</b></span>${i<0?'Awaiting scan':btn('entry:'+i,'Inspection #'+state.events[i].block+icon('up'),'','link')}${end>i?btn('entry:'+end,'Settlement #'+state.events[end].block+icon('up'),'','link'):''}`
}
function selectLot(id){
  stop()
  selected=id
  reading=cargo().readings.indexOf(peak(id))
  frame=maxFrame()
  manifest()
  timeline()
}
function details(){
  show('Cargo manifest',`<p>${order.order} · ${order.ship} · ${order.origin} → ${order.destination}</p><div class="note">Due at hour 36. Modeled arrival at hour ${order.arrival}. Peaks above 4°C flag exposed crates.</div>`+
    order.lots.map((l,i)=>`<button data-do="lot:${i+1}" class="choice">${container(colors[i])}<span>${l.code} · ${l.name}<small>${l.units} crates × ${money(l.price)} = ${money(BigInt(l.price)*BigInt(l.units))}</small><small>${temp(peak(i+1))} peak · ${l.exposed} exposed · ${state.lots[i].status}</small></span></button>`).join('')+btn('edit','Edit selected sensor','edit'))
}
function logView(){
  app.innerHTML=`<div class="spread title"><div><h1>Event log</h1><p>${order.order} · ${order.ship} · ${state.events.length} local Tevm receipts</p></div>${btn('statement','Statement','file')}</div>
  <div class="card">${state.events.map((e,i)=>`<button class="record ${i===frameEvent()?'highlight':''}" data-do="entry:${i}">
    <span class="mono orange">#${e.block}<small>Hour ${e.atHour}</small></span><span>${e.action}<small>${order.lots[e.lot-1]?.code||'All lots'}</small></span>
    <span>${order.steps[i].actor}<small>${e.gas} gas</small></span><span>${money(BigInt(e.toCarrier)+BigInt(e.toBuyer))}<small>Paid out</small></span>
    <span>${money(e.remaining)}<small>In escrow</small></span>${icon('up')}</button>`).join('')}</div>`
}
function entry(i){
  const e=state.events[i],s=order.steps[i]
  show('Block #'+e.block+' · '+e.action,`<div><span class="tag ok">${icon('check')}${e.status}</span> &nbsp; ${s.actor} · Hour ${e.atHour} · ${order.lots[e.lot-1]?.code||order.order}</div>
    <div>${line('Carrier release',money(e.toCarrier))}${line('Buyer credit',money(e.toBuyer))}${line('Escrow after',money(e.remaining))}
    ${Number(e.lot)?line('Inspected peak',temp(e.peak))+line('Affected crates',e.affected):''}${line('Gas used',e.gas)}${s.detail?line('Input',s.detail):''}</div>
    ${e.action==='Late evidence'?'<p class="orange">After deadline. Excluded from decision digest.</p>':''}
    <div class="note wrap">Transaction<br><code>${e.hash}</code><br>Sender<br><code>${e.actor}</code><br>Record digest<br><code>${e.document}</code></div>
    ${btn('jump:'+i,'Show on timeline','clock','primary')}`)
}
function review(){
  const l=result(),refund=refundFor(l),held=BigInt(l.price)*BigInt(l.units)-BigInt(l.carrier)
  const refs=state.events.map((e,i)=>e.lot==selected&&order.steps[i].method==='evidence'?`<div class="spread"><span class="wrap">${order.steps[i].detail}</span>${btn('entry:'+i,(e.action==='Late evidence'?'Late · Excluded':'Included')+' #'+e.block,'','link')}</div>`:'').join('')
  show('Review dispute',`<div><h3>${cargo().name} · ${cargo().code}</h3>
    ${line('Inspected peak',temp(l.peak)+' / 4°C')+line('Affected',l.damaged+' of '+l.units+' crates')+line('Held balance',money(held))}</div>
    <div><h3>Evidence references</h3>${refs||'<p>No extra references.</p>'}</div><form id="ruling">
    <label class="choice"><input type="radio" name="remedy" value="refund" checked><span><b>Partial refund · ${money(refund)}</b><small>Return the affected share of held funds to the buyer, rounded down to cents. Release ${money(held-refund)} to the carrier.</small></span></label>
    <label class="choice"><input type="radio" name="remedy" value="replace"><span><b>Replacement · ${l.damaged} crates</b><small>Release ${money(held)} to the carrier and record the replacement obligation. Physical fulfillment is outside the simulation.</small></span></label>
    <button class="primary">Confirm ruling ${icon('check')}</button></form>`)
}
function statement(){
  const heading=state.stage==='Cancelled'?'Cancellation':final()?'Settlement':'Interim statement'
  const content=`<div><h2>${heading} · ${order.order}</h2><p>${order.ship} · ${order.origin} to ${order.destination} · Hour ${state.hour}</p><p>Synthetic USD · Local Tevm · No funds moved</p></div>
  <div>${line('Deposits',money(state.deposits))+line('Carrier',money(state.carrier))+line('Buyer',money(state.buyer))+line('Escrow',money(state.escrow))}</div>
  <div class="mint">${icon('check')} Payouts + escrow = deposits</div>
  ${state.lots.map((l,i)=>{
    const k=order.steps.findLastIndex(s=>s.lot===i+1||s.method==='cancel')
    return `<article class="note wrap"><b>${order.lots[i].code} · ${order.lots[i].name} · ${l.status}</b>
      <p>${l.units} crates · ${money(l.price)} each · ${l.damaged} affected</p>
      ${line('Carrier',money(l.carrier))+line('Buyer',money(l.buyer))}
      ${l.status==='Replacement'?'<b>Carrier owes '+l.damaged+' replacement crates.</b>':''}
      ${k>=0?'Block #'+state.events[k].block+'<br><code>'+state.events[k].hash+'</code>':''}</article>`
  }).join('')}
  <p>Contract ${state.address} · Last block #${state.events.at(-1).block}</p>`
  $('#paper').innerHTML=content
  show(heading,content+btn('print','Print statement','print','primary')+btn('export','Export replay JSON','save'))
}
function chooseRole(r){
  role=r
  sessionStorage.setItem(roleKey,role)
  modal.close()
  header()
  if($('.escrow'))escrow()
  toast('Acting as '+role)
}
function roles(){
  show('Switch workspace','<p>Actors use simulated addresses. Switching roles changes the available actions.</p>'+actors.map((r,i)=>`<button class="choice ${role===r?'active':''}" data-do="role:${r}">${icon(['orders','ship','temp','scale'][i])}<span>${r}<small>${['Fund orders, cancel before sailing or dispute a hold.','Sail, log arrival, advance time or claim an expired hold.','Sign temperature reports and attach evidence.','Review exceptions and issue a ruling.'][i]}</small></span></button>`).join('')+(order?`<p>Hour ${state.hour} · ${state.deadline==='0'?'12-hour window starts at arrival':'Dispute deadline at hour '+state.deadline}</p>`:''))
}
function help(){
  show('How it works',`<p>Last Mile is a local cold-chain simulation. Use invented cargo, names and reference IDs. No wallets or live funds.</p>
    <h3>1 · Replay the voyage</h3><p>Use Play or drag the timeline. Dots are Tevm receipts. The long leg has 27 modeled readings. The map is illustrative. Balances and manifest show the latest state.</p>
    <h3>2 · Inspect a lot</h3><p>Choose a container and scrub the chart. Use the pencil to branch its sensor record. A peak over 4°C holds the balance for a buyer dispute. Other lots clear on inspection.</p>
    <h3>3 · Settle the exception</h3><p>A departure pays 20% per lot. The buyer has 12 hours after arrival to dispute. A timely dispute survives expiry. An arbitrator can refund the affected share of held funds or order replacement.</p>
    <p>Switch actors at the top right. Orders stores up to 12 replays in this browser.</p>${btn('sample','Open fresh sample','replay','primary')}`)
}
const field=(label,name,value,limits='')=>`<label>${label}<input required name="${name}" value="${value}" ${limits||'maxlength="32"'}></label>`
const number=(label,name,value,min,max,step=1)=>field(label,name,value,`type="number" min="${min}" max="${max}" step="${step}"`)
const form=(id,body,label)=>`<form id="${id}">${body}<button class="primary">${label} ${icon('arrow')}</button></form>`
function lotFields(i){
  const l=lot(i)
  return `<fieldset><legend>Container ${i+1}</legend><div class="fields">
    ${field('Container ID','code'+i,l.code)}${field('Cargo','name'+i,l.name)}
    ${number('Crates','units'+i,100,1,10000)}${number('Cents per crate','price'+i,l.price,1,10000000)}
    ${number('Exposed crates','exposed'+i,40,1,10000)}
    <label>Sensor pattern<select name="pattern${i}"><option>Chilled</option><option ${i===1?'selected':''}>Excursion</option></select></label>
    </div></fieldset>`
}
function newOrder(){
  show('New purchase order',`<p>Fund as Buyer using invented details and simulated USD. Each lot gets 27 generated readings. Due at hour 36.</p>`+form('newOrder',`<div class="fields">
    ${field('Purchase order','order','PO-'+(4822+library.orders.length))}${field('Vessel','ship','Northern Star')}
    ${field('Origin','origin','Seattle')}${field('Destination','destination','Oakland')}
    ${number('Arrival hour','arrival',54,24,96)}</div>
    <div class="stack" id="lotFields">${lotFields(0)}</div>
    <div class="spread">${btn('addLot','Add container','plus')}${btn('removeLot','Remove last','minus','bare')}</div>`,'Fund as Buyer'),true)
  updateLotButtons()
}
function updateLotButtons(){
  const count=$('#lotFields').childElementCount
  $('[data-do=removeLot]').disabled=count===1
  $('[data-do=addLot]').disabled=count>=8
}
function sensorEdit(){
  show('Edit reading',`<p>${cargo().code} · Sample ${reading+1} of 27 · ${hourText(reading)}</p>`+form('sensorEdit',number('Reading (°C)','temp',cargo().readings[reading]/10,-30,50,.1)+number('Exposed crates','exposed',cargo().exposed,1,cargo().units)+`<p>Creates a separate replay. Recomputes the inspection and removes evidence and decisions for this lot only. Your original is saved in Orders.</p>`,'Create replay'))
}
function submit(id,f){
  if(id==='newOrder'){
    const lots=Array.from($('#lotFields').children,(_,i)=>({
      code:f['code'+i],name:f['name'+i],units:+f['units'+i],price:+f['price'+i],exposed:+f['exposed'+i],readings:generate(i,f['pattern'+i]==='Excursion')
    }))
    const o=migrate({version:2,ship:f.ship,order:f.order,origin:f.origin,destination:f.destination,arrival:+f.arrival,lots,steps:[command('Buyer','fund')]})
    role='Buyer';sessionStorage.setItem(roleKey,role)
    return run(o,'add','Purchase order funded')
  }
  if(id==='sensorEdit'){
    const tenths=Number(f.temp)*10
    const branch=editReading(order,selected,reading,tenths,+f.exposed)
    return run(branch,'add','New sensor replay saved')
  }
  if(id==='arrival')return run({...order,arrival:+f.arrival,steps:[...order.steps,command(role,'arrive')]},'update','Arrival recorded')
  if(id==='evidence')return addStep('evidence',selected,f.ref)
  if(id==='ruling')return addStep('resolve',selected,f.remedy)
}
function download(data,name){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([data],{type:'application/json'}))
  a.download=name+'.json'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
function orders(){
  app.innerHTML=`<div class="spread title"><div><h1>Orders</h1><p>${library.orders.length} of 12 saved in this browser</p></div>
    <div class="group">${btn('import','Import JSON','file')}${btn('sample','Load sample','replay')}${btn('new','New order','plus','primary')}</div></div>`+
    (library.orders.length?`<section class="orders card">${library.orders.map((o,i)=>`<button class="record" data-do="open:${i}"><span>${o.ship} ${i===library.active?'<span class="orange">· Active</span>':''}<small>${o.order} · Replay ${i+1}</small></span><span>${o.origin} → ${o.destination}</span><span>${o.lots.length} containers</span><span>${o.steps.length} actions<small>Last · ${o.steps.at(-1).method}</small></span>${icon('arrow')}</button>`).reverse().join('')}</section><br>${btn('reset','Reset library','','danger')}`:
    `<div class="card empty stack">${icon('orders')}<h2>No orders yet</h2><p>Open the delayed shipment to try the arbitrator workspace.</p>${btn('sample','Open Pacific Dawn','ship','primary')}</div>`)
}
function recovery(message){
  topbar.innerHTML=''
  app.innerHTML=`<div class="stack empty"><h1>Replay unavailable</h1><p class="wrap">${escape(message)}</p><p>Download the stored data before resetting. You can import a repaired order from Orders.</p><div class="group">${btn('retry','Retry','replay')}${stored?btn('backup','Save raw data','save'):''}${btn('reset','Reset library','','danger')}</div></div>`
}
function confirmChange(title,note,method){
  show(title,`<p>${note}</p>${btn('confirm:'+method,title,'check','primary')}${btn('close','Go back')}`)
}
function apply(method){
  if(['reset','remove'].includes(method)){
    const orders=method==='reset'?[]:library.orders.filter((_,i)=>i!==library.active)
    persist({version:2,orders,active:0})
    modal.close()
    state=order=null
    if(orders.length)return run(orders[0],0)
    page='Orders'
    return draw()
  }
  if(method==='restart')return run({...order,steps:order.steps.slice(0,1)},'update','Restored funding stage')
  return addStep(method,['accept','inspect','dispute'].includes(method)?selected:0)
}
function handle(action){
  const [a,v]=action.split(':'),i=Number(v)
  if(a==='close')return modal.close()
  if(a==='nav'){
    page=state?v:'Orders'
    draw()
    window.scrollTo(0,0)
    return
  }
  if(a==='entry')return entry(i)
  if(a==='role')return chooseRole(v)
  if(a==='lot'){
    modal.close()
    selectLot(i)
    $('.lot.active').focus({preventScroll:true})
    return
  }
  if(a==='jump'){
    modal.close()
    page='Overview'
    selected=Number(state.events[i].lot)||selected
    reading=cargo().readings.indexOf(peak(selected))
    frame=eventFrame(i)
    draw()
    $('#time').focus()
    return
  }
  if(a==='zoomIn'||a==='zoomOut'||a==='expand'){
    if(a==='expand')$('#map').classList.toggle('expanded')
    else zoom=Math.min(1.8,Math.max(.8,zoom+(a==='zoomIn'?.2:-.2)))
    return map()
  }
  if(a==='play'||a==='replay')return play(a==='replay')
  if(a==='statement')return statement()
  if(a==='print'){modal.close();return window.print()}
  if(a==='export')return download(JSON.stringify(order,null,2),order.order)
  if(a==='backup')return download(stored,'library-backup')
  if(a==='details')return details()
  if(a==='edit')return sensorEdit()
  if(a==='review')return review()
  if(a==='help')return help()
  if(a==='roles')return roles()
  if(a==='new')return newOrder()
  if(a==='open')return run(library.orders[i],i)
  if(a==='sample'){
    role='Arbitrator';sessionStorage.setItem(roleKey,role)
    return run(sample(),'add','Sample loaded')
  }
  if(a==='retry')return location.reload()
  if(a==='import')return $('#upload').click()
  if(a==='addLot'||a==='removeLot'){
    const el=$('#lotFields')
    if(a==='addLot')el.insertAdjacentHTML('beforeend',lotFields(el.childElementCount))
    else el.lastElementChild.remove()
    updateLotButtons()
    el.lastElementChild.scrollIntoView({block:'nearest'})
    return
  }
  if(a==='manage')return show('Order options',`<p>${order.order} · Replay ${library.active+1}</p>`+btn('export','Export replay JSON','save')+btn('statement','View statement','file')+btn('restart','Reset this replay','replay')+btn('remove','Remove from library','','danger'))
  if(a==='arrive')return show('Log arrival',form('arrival',number('Actual arrival hour','arrival',order.arrival,24,96)+'<p>Due at hour 36. The 12-hour dispute window starts on arrival.</p>','Confirm arrival'))
  if(a==='evidence')return show('Attach reference',form('evidence',field('Synthetic reference ID','ref','','maxlength="48" placeholder="REPORT-01"')+'<p>Reference only. No files or URLs. '+(closed()?'Late evidence is logged but excluded.':'The reference digest joins the decision record.')+'</p>','Record evidence'))
  if(a==='confirm')return apply(v)
  const prompts={
    restart:['Reset this replay','Remove every action after funding. Sensor inputs remain. Export a copy first to keep the current outcome.'],
    remove:['Remove order','Remove this replay and its decisions from this browser.'],
    reset:['Reset library','Delete all saved replays in this browser. This cannot be undone.'],
    cancel:['Cancel order','Return the full deposit to the buyer before sailing.'],
    expire:['Close dispute window','Advance the simulation to hour '+(Number(state?.deadline)+1)+'. New disputes will be blocked and new references excluded. Existing disputes remain.'],
    dispute:['Open dispute','Hold the balance on '+(order?cargo().code:'')+' until an arbitrator rules.'],
    inspect:['Sign inspection',order?'Submit the modeled peak of '+temp(peak(selected))+' for '+cargo().code+'. '+(peak(selected)>40?'Hold the balance for review.':'Release the lot balance.'):''],
    accept:['Release lot','Release the entire held balance of this lot to the carrier.'],
    depart:['Confirm departure','Release a 20% advance per lot, rounded down to cents. Cancellation ends here.']
  }
  if(prompts[a])return confirmChange(...prompts[a],a)
}
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-do]')
  if(!b||busy)return
  try{handle(b.dataset.do)}catch(err){problem(err)}
})
document.addEventListener('submit',e=>{
  e.preventDefault()
  if(!busy)try{submit(e.target.id,Object.fromEntries(new FormData(e.target)))}catch(err){problem(err)}
})
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!modal.open&&$('.expanded'))handle('expand')
})
modal.addEventListener('cancel',e=>{if(busy)e.preventDefault()})
document.addEventListener('input',e=>{
  const {id,value}=e.target
  if(id==='sensor')selectLot(+value)
  if(id==='reading'||id==='time'){
    stop()
    if(id==='time')frame=+value
    else {
      reading=+value
      if(state.events.length>2)frame=reading+2
    }
    timeline()
  }
})
$('#upload').onchange=async e=>{
  const file=e.target.files[0]
  e.target.value=''
  if(!file||busy)return
  try{
    if(file.size>32768)throw Error('Import limit is 32 KiB.')
    const o=migrate(JSON.parse(await file.text()))
    await run(o,'add','Verified and imported')
  }catch(err){problem(err)}
}
window.addEventListener('resize',()=>{if($('#map')){map();graph()}})
async function start(){
  try{
    stored=localStorage.getItem(key)
    const savedRole=sessionStorage.getItem(roleKey)
    if(actors.includes(savedRole))role=savedRole
    app.innerHTML='<div class="empty stack"><img width="52" src="/mark.svg" alt=""><h2>Loading local shipment</h2><div class="loading"></div><p>Replaying Tevm receipts…</p></div>'
    if(stored===null)return await run(sample(),'add')
    const saved=JSON.parse(stored)
    if(![1,2].includes(saved.version)||!Array.isArray(saved.orders)||saved.orders.length>12||!Number.isInteger(saved.active)||saved.active<0||saved.active>=Math.max(1,saved.orders.length))throw Error('Invalid library. Expected version 1 or 2.')
    library={version:2,orders:saved.orders.map(migrate),active:saved.active}
    if(library.orders.length)return await run(library.orders[library.active],library.active)
    page='Orders'
    draw()
  }catch(err){recovery(err.message)}
}
start()
