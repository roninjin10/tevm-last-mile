// Orthographic harbor illustration. Coordinates are imaginary dock units.
const palette=['#ef7532','#357caf','#27a2aa','#db4b30','#98abb8','#2a5974','#eb9e48']
function shade(hex,v){
  const n=parseInt(hex.slice(1),16)
  return 'rgb('+[n>>16,(n>>8)&255,n&255].map(c=>Math.min(255,Math.max(0,Math.round(c*v)))).join(',')+')'
}
export function harbor(canvas,{progress=1,zoom=1,route=true}={}){
  const c=canvas.getContext('2d'),w=canvas.clientWidth,h=canvas.clientHeight
  if(!w||!h)return
  const dpr=Math.min(devicePixelRatio||1,2)
  canvas.width=w*dpr;canvas.height=h*dpr
  const s=Math.max(w/900,h/475)*zoom
  c.setTransform(s*dpr,0,0,s*dpr,(w/2-450*s)*dpr,(h/2-194*s)*dpr)
  let seed=531
  function random(){seed=seed*16807%2147483647;return seed/2147483647}
  let direction=1
  const point=(x,y,z=0)=>[direction*(x+y),direction*(y-x)*.48-z]
  const path=(pts,fill,stroke,width=1)=>{
    c.beginPath()
    pts.forEach(([a,b],i)=>i?c.lineTo(a,b):c.moveTo(a,b))
    if(fill){c.closePath();c.fillStyle=fill;c.fill()}
    if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke()}
  }
  const line=(a,b,color,width=1)=>path([a,b],null,color,width)
  const beam=(a,b,color,width=1)=>line(point(...a),point(...b),color,width)
  const face=(pts,...params)=>path(pts.map(p=>point(...p)),...params)
  const flat=(x,y,a,b,z,col)=>face([[x,y,z],[x+a,y,z],[x+a,y+b,z],[x,y+b,z]],col)
  const dot=(x,y,r,color)=>{c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()}
  function box(x,y,z,a,b,h,col,ribs=0){
    const edge='#07182938'
    face([[x,y,z],[x,y+b,z],[x,y+b,z+h],[x,y,z+h]],shade(col,.57),edge,.45)
    face([[x,y+b,z],[x+a,y+b,z],[x+a,y+b,z+h],[x,y+b,z+h]],shade(col,.81),edge,.45)
    flat(x,y,a,b,z+h,shade(col,1.2))
    if(ribs){
      for(let i=x+2;i<x+a-.5;i+=ribs){
        beam([i,y+b,z+1],[i,y+b,z+h-1],'#0d1a2e60',.8)
        beam([i,y+1,z+h],[i,y+b-1,z+h],'#1f33432b',.72)
      }
      beam([x,y+b,z+h],[x+a,y+b,z+h],'#ffffff55',.64)
      for(let k=1;k<=3;k++)beam([x,y+k*b/4,z+1],[x,y+k*b/4,z+h-1],'#f1f8ff63',.68)
    }
  }
  const water=c.createLinearGradient(0,0,100,400)
  water.addColorStop(0,'#0a3143');water.addColorStop(.55,'#10475b');water.addColorStop(1,'#092c42')
  c.fillStyle=water;c.fillRect(-300,-300,1500,1000)
  for(let i=0;i<11500;i++){
    const x=random()*1160-130,y=random()*580-90,r=random()
    line([x,y],[x+2+r**5*19,y-1.8*r],random()>.52?'#82d6dc14':'#031a2b23',.45+random()*1.1)
  }
  for(let i=-900;i<950;i+=60){
    beam([i,-800],[i,900],'#7fc4d51a',.7)
    beam([-800,i],[900,i],'#7fc4d51a',.7)
  }
  for(let i=0;i<100;i++){
    const x=random()*940,y=random()*440
    line([x,y],[x+4,y-1],'#8acbcd55',1.3)
  }
  function crane(x,y,scale,flip=1){
    c.save();c.translate(...point(x,y));c.scale(scale*flip,scale)
    const dark='#8e4528',light='#ffb75c',main='#ed772d'
    const truss=(a,b,size=4)=>{
      beam(a,b,dark,size+1.5);beam(a,b,main,size)
      beam([a[0],a[1],a[2]+size*.4],[b[0],b[1],b[2]+size*.4],light,1)
    }
    for(const x of [23,-23]){
      for(const y of [-29,12]){
        box(x-6,y-2,0,12,5,5,'#243547')
        truss([x,y,4],[x*.63,y>0?4:-19,53],5)
      }
      truss([x,-26,23],[x,11,23])
      truss([x*.63,-19,54],[x*.63,-13,89])
      truss([x*.63,4,54],[x*.63,-13,89])
      for(const j of [-62,49,92])beam([x*.63,-13,88],[x*.63,j,56],'#172634',1.15)
    }
    truss([-15,-13,87],[15,-13,87])
    for(const y of [-29,12])truss([-19,y,21],[19,y,21],4)
    box(-17,-65,49,34,158,5,'#ed742c')
    for(let y=-65;y<92;y+=9){
      beam([-17,y,55],[-17,y+4,60],main,1.3)
      beam([-17,y+4,60],[-17,y+9,55],main,1.3)
    }
    beam([-17,-65,60],[-17,93,60],light,1.6)
    box(-14,-56,55,26,26,11,'#98afbd')
    box(-18,53,42,9,12,8,'#d6d9d0')
    for(let x of [-12,9])beam([x,72,50],[x,72,24],'#122131',1)
    box(-15,69,21,30,7,4,'#ffb54b')
    dot(...point(-14,-13,91),1.7,'#ff7841')
    c.restore()
  }
  function pier(ox,oy,length,depth,rot,cranes){
    c.save();c.translate(ox,oy);c.scale(rot,1)
    flat(-20,-depth,length+40,depth+25,-16,'#041e30aa')
    for(let i=0;i<15;i++)beam([-5,i,-16],[length,i,-16],'#5ed4d227',1+random())
    box(0,-depth,-15,length,depth,15,'#384f5d')
    flat(2,-depth+2,length-4,depth-4,0,'#344a5a')
    for(let j=0;j<length;j+=16){
      box(j,0,-14,5,2,15,'#152737')
      if(j%48===0)box(j+2,-2,0,5,3,2,'#faae40')
    }
    for(let j=0;j<depth;j+=21)box(-2,-j,-14,2,5,14,'#182b37')
    for(const k of [-5,-9,-39,-43,-68])beam([0,k],[length,k],k===-5?'#b29760':'#819298',1.2)
    for(let j=0;j<length;j+=20)beam([j,-55],[j+10,-55],'#c8c8ad',1)
    for(let j=4;j<length;j+=35){
      for(let k=-depth+10;k<-70;k+=13){
        if(random()<.14||j+30>length)continue
        const height=1+Math.floor(random()*3)
        for(let a=0;a<height;a++)box(j,k,a*10,31,11,10,palette[Math.floor(random()*6)],3)
      }
    }
    for(let j=24;j<length;j+=93){
      box(j,-59,0,16,6,5,'#b5c1be')
      box(j+16,-59,0,5,6,5,'#bd4c32')
    }
    for(const x of cranes)crane(x,-20,.91)
    c.restore()
  }
  pier(-159,254,556,246,1,[66,212,352])
  pier(841,97,405,218,-1,[64,202])

  // Right quay runs inland toward the viewer.
  c.save();c.translate(610,332)
  flat(-9,-8,520,239,-15,'#00192988')
  box(0,0,-13,530,233,13,'#425969')
  flat(1,1,528,230,0,'#304958')
  for(let x=0;x<500;x+=17){
    box(x,-2,-13,5,2,13,'#102637')
    if(x%3===0)box(x,2,0,6,3,3,'#ffaf53')
  }
  for(let k of [4,17,24,42,55,78])beam([0,k],[530,k],k===4?'#eca546':'#73828b',1.2)
  for(let j=0;j<530;j+=18)beam([j,65],[j+10,65],'#e0dcc2',1)
  for(let x=5;x<460;x+=36)for(let y=88;y<200;y+=14){
    if(random()<.12)continue
    for(let i=0;i<2;i++)box(x,y,i*11,33,12,11,palette[Math.floor(random()*6)],3)
  }
  for(let x of [57,201,354]){
    box(x,53,0,26,7,6,'#9db2b7',3);box(x+26,53,0,6,7,6,'#e57838')
  }
  // Gantry on the near terminal
  c.save();c.translate(...point(160,30));direction=-1;crane(0,0,1.15);direction=1;c.restore()
  c.restore()
  const endX=531,endY=195
  const x=endX-214*(1-progress),y=endY+103*(1-progress)
  if(route){
    c.setLineDash([9,7]);line([-110,503],[721,104],'#ff9950',2.35);c.setLineDash([])
    for(const [a,b] of [[171,368],[285,313],[720,104]]){
      dot(a,b,13,'#ff883138');dot(a,b,6,'#fff4d9');dot(a,b,4,'#ff7625')
    }
    dot(720,104,21,'#ff883124')
  }
  function buoy(x,y){
    dot(x,y,6,'#0a263c');dot(x,y-1,4,'#ffc074')
    line([x,y],[x,y-10],'#e66028',2.2);dot(x,y-10,2,'#ffdf99')
    line([x-8,y+3],[x+4,y+4],'#78bbc2',1)
  }
  buoy(305,145);buoy(535,309);buoy(824,174);buoy(143,277)
  c.save();c.translate(x-66,y+32)
  c.scale(1.06,1.06)
  // Bow wave, prop wash and shadow
  for(let i=0;i<2300;i++){
    const side=random()>.5?1:-1
    const a=random()*480-314,k=Math.max(0,Math.min(1,(169-a)/46))
    const b=side*((31+(170-a)*.034+random()**3*18)*k+(a< -135?random()*39:0))
    const opacity=a<-160?.18:.52
    beam([a,b,-12],[a-2-random()*14,b+random()*2,-12],'rgba(166,239,236,'+opacity*random()+')',random()*2+.3)
  }
  for(let i=0;i<450;i++){
    const a=-148-random()*163,b=(random()-.5)*48
    beam([a,b,-13],[a-random()*24,b,-13],'#a8edea31',1.5)
  }
  const outline=[[-156,-20],[-147,-32],[101,-32],[137,-23],[169,-5],[174,0],[169,5],[137,23],[101,32],[-147,32],[-156,20]]
  face(outline.map(([a,b])=>[a,b+5,-15]),'#001726c4')
  function hull(z,top,color){
    for(let i=0;i<outline.length;i++){
      const a=outline[i],b=outline[(i+1)%outline.length]
      if(i>=5)face([[...a,z],[...b,z],[...b,top],[...a,top]],shade(color,i===10?.62:1))
    }
  }
  hull(-12,-6,'#d74c26');hull(-6,14,'#162637');hull(13,15,'#94aab2')
  face(outline.map(a=>[...a,15]),'#526574','#c8d0ca',1)
  for(let i=-142;i<130;i+=13)dot(...point(i,32,8),1.05,'#93afae')
  for(let i=0;i<outline.length;i++)beam([...outline[i],18],[...outline[(i+1)%outline.length],18],'#dde4d5',.85)
  for(let i=-149;i<111;i+=10)beam([i,32,14],[i,32,18],'#ccd9d5',.9)
  for(let i of [137,148])box(i,-5,15,7,10,5,'#cededc')
  beam([157,0,15],[157,0,37],'#d6ded5',1.7)
  beam([157,-5,33],[157,5,33],'#c4cecc',1)
  for(let i of [115,126])dot(...point(i,32-(i-105)*.24,6),2.8,'#060e19')
  for(let i=5;i>=0;i--){
    for(let j=0;j<5;j++){
      const height=i===5?1:2+(i%3===0&&j<4?1:0)
      for(let k=0;k<height;k++){
        const col=palette[[0,1,0,3,2,4,0,1,5,3,0,6,1,2,3,5,6][(i*7+j*2+k*3)%17]]
        box(-87+34*i,-29+12*j,15+k*11,32,11,11,col,2.35)
      }
    }
  }
  // Superstructure, dark glazing, mast and exhaust
  box(-137,-22,15,43,43,12,'#b0c8d2')
  box(-128,-18,27,30,36,29,'#e2ebe9')
  for(let k=0;k<3;k++){
    for(let j=0;j<5;j++)box(-125+5*j,18,32+k*8,2.5,.5,3,'#183349')
    box(-129,-18,30+k*8,32,37,1,'#9babb0')
  }
  box(-128,-27,55,31,54,4,'#ddebe8')
  box(-125,-21,59,25,42,6,'#203d52',5)
  box(-127,-23,65,29,46,3,'#edf2e7')
  box(-150,-11,16,15,23,26,'#ed6627')
  box(-150,-11,42,15,23,7,'#1a3448')
  box(-125,-4,68,11,8,5,'#c9d3cb')
  beam([-117,0,68],[-117,0,94],'#f4f2e1',2)
  for(const k of [78,85])beam([-117,-9,k],[-117,9,k],'#f4f2e1',1.6)
  dot(...point(-117,0,94),1.8,'#ff7646')
  box(-121,23,23,17,6,6,'#ff6924')
  c.restore()
  const fade=c.createRadialGradient(450,200,190,450,200,545)
  fade.addColorStop(0,'#00101a00');fade.addColorStop(1,'#040e1e85')
  c.fillStyle=fade;c.fillRect(-300,-300,1600,1000)
}
export function container(color){
  const lines=Array.from({length:13},(_,i)=>'<path d="M'+(27+i*3.6)+' '+(26-i*.84)+'v24" stroke="#07192c" opacity=".45" stroke-width="1.6"/>').join('')
  return '<svg aria-hidden="true" viewBox="0 0 80 62" width="72" height="55"><path fill="#0004" d="M0 44l28 13 52-11-27-12z"/><path fill="'+shade(color,.66)+'" d="M4 14l20 10v30L4 43z"/><path fill="'+color+'" d="M24 24l52-12v29L24 54z"/><path fill="'+shade(color,1.34)+'" d="M4 14L55 3l21 9-52 12z"/>'+lines+'<path fill="none" d="M6 18l16 8v24l-16-8zM14 22v24M9 20v24M19 25v23M4 14l20 10 52-12M24 24v30" stroke="white" opacity=".55"/><path fill="white" opacity=".8" d="M62 18l11-2v5l-11 2z"/></svg>'
}
