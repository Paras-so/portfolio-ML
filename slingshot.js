(function slingshot(){
'use strict'
const inWorker=typeof document==='undefined'
if (!inWorker && customElements.get('slingshot-scene')) return
const FPS=60, BPM=120, beat=n=>60*n/BPM
const SECTIONS=[0,5,10,20,25,30].map(beat)
const SHOTS=['Orbit','Dive','Track asteroid','Pull back','Orbit'].map((name,i)=>({
 name, from:SECTIONS[i], to:SECTIONS[i+1]
}))
const EVENTS={pass:7.18, midpoint:beat(15), end:SHOTS.at(-1).to}
const FRAMES=FPS*EVENTS.end
function makeCanvas(){
 return inWorker ? new OffscreenCanvas(1,1) : document.createElement('canvas')
}
function createRenderer(canvas){
const ctx=canvas.getContext('2d',{alpha:false})
let LAYOUT = [];
function claim(id, kind, x, y, w, h) {           // kind: 'text' | 'keep'; box in the current transform
  const m = ctx.getTransform(), P = [[x, y], [x + w, y], [x, y + h], [x + w, y + h]].map(([a, c]) => [m.a * a + m.c * c + m.e, m.b * a + m.d * c + m.f]);
  const xs = P.map(p => p[0]), ys = P.map(p => p[1]); LAYOUT.push({ id, kind, x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) });
}
const {sin,cos,exp,abs,sqrt,atan2,min,max,PI}=Math,TAU=2*PI
let seed=134
function rand(){return (seed=seed*16807%2147483647)/2147483647}
const stars=Array.from({length:1450},()=>[rand()*2100-1050,rand()*1200-600,rand()**4,rand()*TAU])
// Crossfade neighboring characters in linear light on an atlas.
const atlas=makeCanvas();atlas.width=256*16;atlas.height=16
const a=atlas.getContext('2d'),chars=' .:-=+*x%#@'
a.font='bold 15px Consolas,monospace';a.textAlign='center';a.textBaseline='middle';a.globalCompositeOperation='lighter'
for(let i=1;i<256;i++){
 let v=i/255,k=10*sqrt(v),n=Math.floor(k)
 a.fillStyle='rgb('+[min(255,100+v*460),min(250,41+v*290),min(233,18+v*213)].join(',')+')'
 for(let j=n;j<=min(10,n+1);j++){a.globalAlpha=1-abs(j-k);a.fillText(chars[j],i*16+8,8)}
}
const glow=makeCanvas();glow.width=480;glow.height=270
const g=glow.getContext('2d')
const bloom=makeCanvas()
bloom.width=480;bloom.height=270
const blur=bloom.getContext('2d')
function gauss(d){return exp(-d*d)}
function smooth(q){q=min(1,max(0,q));return q*q*q*(10+q*(-15+6*q))}
// Rounded shards rotating in the light from the inner rim.
const rocks=[[0,0,.112,1],[-.32,.097,.043,2],[.302,-.091,.088,3],[.423,-.023,.018,4],[-.211,-.115,.021,5],[.16,.083,.013,6],[-.52,-.035,.066,7]]
for(let n=8;n<62;n++){
 let x=rand()*1.9-.95
 if(abs(x)>.18)rocks.push([x,rand()*.39-.195,.004+rand()**3*.013,n])
}
function stone(X,Y,n,t,px){
 let u=X+.24*Y,v=Y*1.19-.12*X
 let angle=atan2(v,u),l=sqrt(u*u+v*v)
 let R=.94+.066*cos(3*angle+n+t)+.052*sin(5*angle+n-t)+.026*sin(9*angle+3*n+t)
 let edge=(R-l)/px
 if(edge<-.6)return null
 let z=sqrt(max(0,1-(l/R)**2)),lon=atan2(u,z)+t+n,lat=Math.asin(min(1,max(-1,v/R)))
 let h=sin(lon*6+2*cos(4*lat))*cos(lat*7+sin(lon*5))+.45*sin(lon*15+lat*13)+.21*cos(lon*31-21*lat)
 let light=max(0,.86*u-.52*v+.09*z+.24*h)
 let rim=exp(-max(0,R-l)*19)
 return [smooth(edge+.55),.006+.025*(1+h*.5)+light**1.5*(.65+.21*h)+rim*(.14+.66*light)]
}


function camera(f,mode){
 const b=TAU*f/FRAMES,p=(1-cos(b))/2,t=f/FPS,dt=t-EVENTS.midpoint,u=min(t,EVENTS.end-t)
 if(mode==='0'){
  return {b,p,t,dt,travel:0,zoom:216+22*p,tilt:.34-.31*p,roll:-.21+.21*p,tx:0,ty:0,ox:0,oy:0,u}
 }
 const travel=.18*smooth((u-.65)/5.6)+.82*smooth((u-2.72)/1.96)
 const bank=gauss((u-3.78)/.78)
 const zoom=(209+22*p)*Math.exp(2.16*travel-.055*gauss((u-2.54)/.39)),tilt=.34-.19*p,roll=-.19-.054*p+.048*sin(b)-.115*bank
 const tx=-2.38+.087*dt,ty=tilt*(2.05+.065*dt)
 const aim=1-(1-travel)**3,ox=aim*(tx-.019*dt),oy=aim*(ty-.012)
 if(mode==='1'){
  // Roll into the disk, then pan from the first body to the next.
  const pan=smooth((t-6.3)/2.4)
  const bankAngle=1.15*sin(PI*travel)+.42*sin(b)*travel
  return {b,p,t,dt,travel,zoom:zoom*(1-.32*travel),tilt,roll:roll+bankAngle,
    tx,ty,ox:ox+travel*(.019*dt+pan*(.302+.035*dt*sin(24))),
    oy:oy+travel*(.012+pan*(-.091+.007*dt*cos(3))),u}
 }
 return {b,p,t,dt,travel,zoom,tilt,roll,tx,ty,ox,oy,u}
}
function draw(frame,mode){
 const f=((frame%FRAMES)+FRAMES)%FRAMES
 const scale=canvas.width/1920
 // Keep the glyphs legible when the scene is displayed in a narrow column.
 const spacing=scale<=.75?1.5:1
 const half=8*spacing
 ctx.setTransform(scale,0,0,scale,0,0)
 LAYOUT=[]
 const cam=camera(f,mode),{b,p,t,dt,travel,zoom,tilt,roll,tx,ty,ox,oy}=cam
 const bodies=rocks.map(([dx,dy,r,n])=>{
 let speed=n===1?0:.035*sin(n*8)
 let x=tx+dx+dt*speed-ox,y=ty+dy+.007*dt*cos(n)*Math.sign(n-1)-oy
 return [(x*cos(roll)-y*sin(roll))*zoom,(x*sin(roll)+y*cos(roll))*zoom,r*zoom,n]
 })
 // Foreground fragment passes below the tracked asteroid.
 if(t>5.25&&t<9.75)bodies.push([(t-EVENTS.pass)*1390,464-(t-EVENTS.pass)*315,179+17*(t-EVENTS.pass),93])
 if(travel<.5)claim('ring','keep',960-zoom,540-zoom,2*zoom,2*zoom)
 else for(const [x,y,r,n] of bodies)claim('rock'+n,'keep',960+x-r,540+y-r,2*r,2*r)
 const C=cos(roll)/zoom,S=sin(roll)/zoom
 ctx.fillStyle='#000000';ctx.fillRect(0,0,1920,1080)
 ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#ffe9cf'
 ctx.font='16px monospace'
 for(let [x,y,z,phase] of stars){
  let r=sqrt(x*x+y*y)/209
  if(r<1)continue
  ctx.globalAlpha=(.23+.7*z)*(.81+.18*sin(b*2+phase))*min(1,(r-1)*3)
  let l=1+.045*p*z+.045/(r*r)
  x=960+travel*135*z+x*l+sin(b)*z*8;y=540-travel*62*z+y*l
  if(z>.86){ctx.save();ctx.translate(x,y);ctx.fillText(z>.97?'+':'*',0,0);ctx.restore()}
  else ctx.fillRect(x,y,1+z*2,1+z*2)
 }
 ctx.globalAlpha=1
 for(let j=-540;j<=540;j+=12*spacing){
  // Only test rocks intersecting this row of glyphs.
  const row=bodies.filter(([x,y,r])=>abs(j-y)<=r*1.2+7)
  for(let i=-960;i<=960;i+=10*spacing){
  let x=ox+i*C+j*S,y=oy+j*C-i*S,r=sqrt(x*x+y*y),theta=atan2(y,x)
  // Apparent disk radius on the near side and two lensed images.
  let d=sqrt(x*x+(y/tilt)**2),v=0
  if(y>-.09&&d>1.15){
   let phi=atan2(abs(y)/tilt,x),q=d-1.15
   let w=phi+2.6*Math.log(d)
   let flow=.72+.19*cos(4*w+3*b)+.11*sin(9*w+5*b)+.09*sin(22*d+3*phi+2*b)
   v=min(1,max(0,.5+y/.18))*flow*min(1,q*6)*exp(-.56*q)*(1-.41*x/d)*(1+(.06+tilt)*cos(18*q)+tilt*.3*sin(32*q))
  }
  let m=.77-.23*Math.tanh(y*7),arc=r-1-.095*m-.22*(1-abs(y)/max(.01,r))**3
  if(arc>0){
   let h=arc/m
   let flow=.69+.21*cos(theta*4-6*h-2*b)+.13*sin(theta*9-17*h-3*b)
   v+=flow*m*min(1,h*13)*exp(-h*2.65)*(1-.46*cos(theta))*(1+.36*sin(37*h)+.23*sin(65*h+theta*2-b))
  }
  v+=gauss((r-1)/.033)*(.7-.22*cos(theta)+.11*sin(3*theta-b))
  v+=.12*gauss((r-1.025)/.105)

  if(travel>0){
   let wave=smooth((zoom-720)/1250)*(sin(35*d+5*theta+6*b)+.56*sin(54*d+5*b+13*theta)+.32*cos(71*d+7*b))
   v*=1-travel+travel*(.16+.65*gauss((d-3.22)/.47))*(1+.44*wave)
   for(let q=0;q<row.length;q++){
    let body=row[q],radius=body[2],dx=i-body[0],dy=j-body[1]
    if(abs(dx)>radius*1.4+7||abs(dy)>radius*1.2+7)continue
    let hit=stone(dx/radius,dy/radius,body[3],dt*.21,11/radius)
    if(body[3]===93){let sum=0,weight=0;for(let a=-3;a<=3;a++){let sample=stone((dx+a*3.4)/radius,(dy-a*.77)/radius,93,dt*.94,11/radius);if(sample){sum+=sample[0]*sample[1];weight+=sample[0]}}v+=(sum-weight*v)/7;continue}
    if(hit)v+=smooth(travel*3)*hit[0]*(hit[1]-v)
   }
  }
  let k=min(255,Math.round(255*v))
  if(k>1)ctx.drawImage(atlas,k*16,0,16,16,960+i-half,540+j-half,2*half,2*half)
  }
 }
 g.drawImage(canvas,0,0,480,270)
 {
  // Blur at quarter resolution, then composite once on the display canvas.
  blur.clearRect(0,0,480,270)
  blur.globalCompositeOperation='lighter'
  blur.filter='blur(3px)';blur.globalAlpha=.56;blur.drawImage(glow,0,0)
  blur.filter='blur(13.75px)';blur.globalAlpha=.45;blur.drawImage(glow,0,0)
  ctx.save();ctx.globalCompositeOperation='lighter'
  ctx.drawImage(bloom,0,0,1920,1080);ctx.restore()
 }
}

return (frame,mode)=>{draw(frame,mode);return LAYOUT}
}

if(inWorker){
 const canvas=makeCanvas()
 const render=createRenderer(canvas)
 self.onmessage=({data:{width,frame,mode}})=>{
  if(canvas.width!==width){
   canvas.width=width
   canvas.height=width*9/16
  }
  render(frame,mode)
  const image=canvas.transferToImageBitmap()
  self.postMessage(image,[image])
 }
 return
}
const scriptURL=document.currentScript.src
class SlingshotScene extends HTMLElement {
 static observedAttributes=['paused']
 constructor(){
  super()
  this.surface=document.createElement('canvas')
  this.surface.style.cssText='display:block;width:100%;height:100%;object-fit:contain'
  this.surface.setAttribute('aria-hidden','true')

  this.motion=matchMedia('(prefers-reduced-motion: reduce)')
  this.frame=0
  this.visible=false
  this.tick=time=>{
   if(this.last!=null)this.frame=(this.frame+(time-this.last)*FPS/1000)%FRAMES
   this.last=time
   if(!this.painted || time-this.painted>=32){this.draw(this.frame);this.painted=time}
   this.id=requestAnimationFrame(this.tick)
  }
  this.sync=()=>{
   cancelAnimationFrame(this.id)
   this.last=null
   if(this.isConnected && this.visible && !document.hidden && (!this.motion.matches || this.manualPlay) && !this.hasAttribute('paused'))
    this.id=requestAnimationFrame(this.tick)
  }
  this.resize=new ResizeObserver(()=>this.fit())
  this.visibility=new IntersectionObserver(([entry])=>{
   this.visible=entry.isIntersecting
   this.sync()
  })
 }
 connectedCallback(){
  if(getComputedStyle(this).display==='inline')this.style.display='block'
  if(!this.style.aspectRatio)this.style.aspectRatio='16 / 9'
  if(!this.hasAttribute('role'))this.setAttribute('role','img')
  if(!this.hasAttribute('aria-label'))this.setAttribute('aria-label','Amber ASCII black hole and a close flyby of orbiting asteroids')
  this.append(this.surface)
  this.startRenderer()
  this.fit()
  this.resize.observe(this)
  this.visibility.observe(this)
  this.motion.addEventListener('change',this.sync)
  document.addEventListener('visibilitychange',this.sync)
 }
 disconnectedCallback(){
  this.worker?.terminate()
  this.worker=null
  this.busy=false
  this.resize.disconnect()
  this.visibility.disconnect()
  this.visible=false
  this.sync()
  this.motion.removeEventListener('change',this.sync)
  document.removeEventListener('visibilitychange',this.sync)
 }
 attributeChangedCallback(){this.sync()}
 startRenderer(){
  if(this.renderFrame || !window.Worker || !window.OffscreenCanvas)return
  try{
   // Local previews cannot start a worker from a file URL.
   if(location.protocol==='file:'){
    const source=new Blob(['(',slingshot.toString(),')()'],{type:'text/javascript'})
    const url=URL.createObjectURL(source)
    try{this.worker=new Worker(url)}finally{URL.revokeObjectURL(url)}
   }else{
    this.worker=new Worker(scriptURL)
   }
  }catch{return}
  this.worker.onerror=()=>{
   this.worker.terminate()
   this.worker=null
   this.busy=false
   this.draw(this.frame)
  }
  this.worker.onmessage=({data:image})=>{
   this.busy=false
   if(image.width===this.surface.width){
    this.surface.getContext('2d',{alpha:false}).drawImage(image,0,0)
   }
   image.close()
   if(this.queued)this.draw(this.frame)
  }
 }
 fit(){
  const width=this.hasAttribute('full-resolution')?1920:
    Math.min(1440,Math.max(640,32*Math.ceil(this.clientWidth*Math.min(2,devicePixelRatio)/32)))
  if(this.surface.width===width)return
  this.surface.width=width
  this.surface.height=width*9/16
  this.draw(this.frame)
 }
 draw(frame){
  this.frame=frame
  const mode=this.getAttribute('mode')
  if(!this.worker){
   this.renderFrame ??= createRenderer(this.surface)
   return this.renderFrame(frame,mode)
  }
  // Keep just the latest scroll position while a frame is rendering.
  this.queued=this.busy
  if(this.busy)return
  this.busy=true
  this.worker.postMessage({width:this.surface.width,frame,mode})
 }
}
customElements.define('slingshot-scene',SlingshotScene)
})()
