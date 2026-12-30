const scene = document.querySelector('slingshot-scene')
const motion = matchMedia('(prefers-reduced-motion: reduce)')
const stars = document.querySelector('#stars')
function paintSky(){
  const ctx = stars.getContext('2d')
  stars.width = stars.clientWidth
  stars.height = stars.clientHeight
  let seed = 17
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647
  ctx.fillStyle = '#fff3df'
  for(let i=0;i<stars.width*stars.height/1350;i++){
    const x=random()*stars.width, y=random()*stars.height, size=random()**5
    ctx.globalAlpha=.16+size*.65
    ctx.fillRect(x,y,1+size,1+size)
    if(size>.92){
      ctx.fillRect(x-2,y+.5,6,1)
      ctx.fillRect(x+.5,y-2,1,6)
    }
  }
}
new ResizeObserver(paintSky).observe(stars)
const projects = document.querySelector('#projects')
const bottom = document.querySelector('.bottom')
const clamp = n => Math.min(1,Math.max(0,n))
const smooth = t => t*t*(3-2*t)
let pending = false
let position = scrollY
let lastTime = 0

function updateSky(time){
  pending = false
  const height = innerHeight
  const mobile = innerWidth<=800
  const start = projects.offsetTop
  const end = Math.max(1,projects.offsetHeight-height)
  // Ease only the camera. Native scrolling keeps anchors and text in sync.
  const delta = scrollY-position
  const elapsed = Math.min(50,time-lastTime || 16)
  lastTime = time
  if(motion.matches || Math.abs(delta)<.5 || Math.abs(delta)>height){
    position = scrollY
  }else{
    position += delta*(1-Math.exp(-elapsed/85))
    scheduleSky()
  }
  const enter = clamp(position/start)
  const through = clamp((position-start)/end)
  const exit = clamp((position-start-end)/height)
  const sceneWidth = scene.offsetWidth
  const frame = motion.matches ? 0 : Math.round(300*enter+300*through+299*exit)
  if(scene.frame !== frame) scene.draw(frame)
  bottom.style.opacity=1-clamp(enter*4)
  bottom.inert=scrollY>=start*.25

  const intro = motion.matches ? 1 : 1-smooth(clamp(enter*1.45))
  const initialWidth = mobile ? Math.min(innerWidth*1.52,height*1.04) : innerWidth*1.12
  const scale = 1+intro*(initialWidth/sceneWidth-1)
  const x = mobile ? 0 : innerWidth*.23*intro
  const y = mobile ? (Math.max(height,660)*.73-height*.5)*intro : 0
  scene.style.transform='translate(-50%,-50%) translate('+x+'px,'+y+'px) scale('+scale+')'
  scene.style.opacity=1-.84*smooth(clamp(exit*1.7))
  scene.style.maskImage = intro ? 'radial-gradient(ellipse '+(150-104*intro)+'% '+(150-100*intro)+'%,black 40%,transparent 98%)' : 'none'
}
function scheduleSky(){
  if(!pending) requestAnimationFrame(updateSky)
  pending=true
}
addEventListener('scroll',scheduleSky,{passive:true})
addEventListener('resize',scheduleSky)
motion.addEventListener('change',scheduleSky)
new ResizeObserver(scheduleSky).observe(document.body)
updateSky(performance.now())

const menu = document.querySelector('.menu')
const nav = document.querySelector('nav')
function toggleMenu(open){
  menu.setAttribute('aria-expanded',open)
  nav.classList.toggle('open',open)
  if(open && !motion.matches) [...nav.children].forEach((a,i)=>a.animate(
    [{opacity:0,transform:'translateY(24px)'},{opacity:1,transform:'none'}],
    {duration:500,delay:60*i,fill:'backwards',easing:'cubic-bezier(.22,1,.36,1)'}))
}
menu.onclick = ()=>toggleMenu(!nav.classList.contains('open'))
document.querySelector('header').addEventListener('click',e=>{
  if(e.target.closest('a')) toggleMenu(false)
})
document.addEventListener('keydown',e=>{
  if(e.key==='Escape' && nav.classList.contains('open')){toggleMenu(false);menu.focus()}
})

if(!motion.matches){
  const reveal=new IntersectionObserver(entries=>{
    for(const {target,isIntersecting} of entries){
      if(!isIntersecting) continue
      reveal.unobserve(target)
      target.animate([{opacity:0,transform:'translateY(32px)'},{opacity:1,transform:'none'}],
        {duration:700,easing:'cubic-bezier(.22,1,.36,1)'})
    }
  })
  document.querySelectorAll('.row,footer').forEach(node=>reveal.observe(node))
  const statement=document.querySelector('.statement')
  const words=statement.textContent.split(' ')
  statement.replaceChildren()
  words.forEach(word=>{
    const span=document.createElement('span')
    span.textContent=word
    statement.append(span,' ')
  })
  let queued=false
  function highlight(){
    queued=false
    const progress=(innerHeight*.94-statement.getBoundingClientRect().top)/(innerHeight*.34)
    Array.from(statement.children).forEach((word,i)=>{
      word.style.opacity=motion.matches || progress>i/words.length ? 1 : .3
    })
  }
  function schedule(){
    if(!queued) requestAnimationFrame(highlight)
    queued=true
  }
  addEventListener('scroll',schedule,{passive:true})
  addEventListener('resize',schedule)
  motion.addEventListener('change',schedule)
  highlight()
}

// Local file previews can open the PDF even when Chrome blocks file downloads.
if (location.protocol === 'file:') {
  document.querySelectorAll('a[download]').forEach(link => {
    link.removeAttribute('download')
    link.target = '_blank'
    link.rel = 'noopener'
    link.querySelector('use').setAttribute('href', '#arrow')
  })
}
