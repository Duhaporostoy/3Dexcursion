const asset=name=>window.offlineTour?.files[name]??name
const $=q=>document.querySelector(q), by=id=>document.getElementById(id)
const icon=n=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">'+icons[n]+'</svg>'
document.querySelectorAll('[data-icon]').forEach(el=>{
 el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon))
 if(el.ariaLabel)el.title=el.ariaLabel
})
const canvas=$('canvas'),viewer=makeViewer(canvas),dialog=$('dialog')
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b)),wrap=x=>((x+180)%360+360)%360-180
const rad=Math.PI/180, imgs=[], pointers=new Map()
let sphere=false,preview=false,savedView=null,quiet=false,gesture=null
let scenes=[],index=0,yaw=0,zoom=1,tilt=0,auto=false,frame=0,last=0,request=0,active,markers=[],timer
const scene=()=>scenes[index], next=()=> (index+1)%scenes.length
function message(s,ms=2000){
 clearTimeout(timer);by('notice').hidden=!s;by('notice').textContent=s
 if(ms)timer=setTimeout(()=>by('notice').hidden=true,ms)
}
function resize(){
 const d=Math.min(devicePixelRatio,2,(viewer.software?1440:4096)/Math.max(innerWidth,innerHeight))
 canvas.width=Math.round(innerWidth*d);canvas.height=Math.round(innerHeight*d)
 schedule()
}
function focal(){
 if(sphere)return Math.max(innerHeight*.73,innerWidth*.49)*zoom
 const minF=innerHeight*active.width/(2*Math.PI*active.height)
 return Math.max(minF*1.001,Math.max(minF*1.038,innerWidth*.52)*zoom)
}
function minZoom(){return sphere ? .58 : .964}
function maxZoom(){return sphere?4:2.6}
function schedule(){if(!frame)frame=requestAnimationFrame(draw)}
// Project the cylindrical image and its markers through the same virtual lens.
function draw(t){
 frame=0
 if(!active)return
 if(auto){
  yaw=wrap(yaw+Math.min(50,t-last)*.008)
  schedule()
 }
 last=t
 const f=focal(),ratio=active.width/(2*Math.PI*active.height)
 const limit=sphere?Math.PI/2:Math.max(0,Math.atan(.5/ratio)-Math.atan(innerHeight/(2*f)))
 tilt=clamp(tilt,-limit,limit)
 viewer.draw(f*canvas.width/innerWidth,yaw*rad,tilt,sphere,ratio)
 const footer=$('footer').getBoundingClientRect()
 const c=Math.cos(tilt),s=Math.sin(tilt)
 for(const {el,a,b} of markers){
  const offset=wrap(a-yaw)*rad,h=Math.tan(b*rad),d=Math.cos(offset)
  const z=d*c+h*s
  const x=innerWidth/2+Math.sin(offset)*f/z,y=innerHeight/2+(h*c-d*s)*f/z
  el.hidden=preview||z<=0||x<22||x>innerWidth-22||y<78||y>footer.top-16
  if(!el.hidden){
   el.style.left=x+'px';el.style.top=y+'px'
   const cap=el.lastElementChild
   cap.style.transform='translateX('+clamp(0,cap.offsetWidth/2+6-x,innerWidth-x-cap.offsetWidth/2-6)+'px)'
  }
 }
 by('reset').textContent=Math.round(zoom*100)+'%'
 by('plus').disabled=zoom>=maxZoom()
 by('minus').disabled=zoom<=minZoom()
}
function spin(value){
 auto=value
 by('rotate').ariaPressed=String(auto)
 by('rotate').innerHTML=icon(auto?'Pause':'Rotate3d')+(auto?'Остановить поворот':'Автоповорот')
 by('rotate').title=by('rotate').ariaLabel=auto?'Остановить поворот':'Автоповорот'
 schedule()
}
function changeZoom(z){spin(false);zoom=clamp(z,minZoom(),maxZoom());schedule()}
function load(i){
 if(!imgs[i]){
  let img=new Image()
  img.src=asset(scenes[i].image||i+'.webp')
  imgs[i]=img.decode().then(()=>img).catch(e=>{imgs[i]=null;throw e})
 }
 return imgs[i]
}
function marker(a,b,title,action){
 const el=document.createElement('button')
 el.className='pin'
 el.ariaLabel=title;el.innerHTML='i'+'<span>'+title+'</span>'
 el.onclick=action;by('markers').append(el)
 markers.push({a,b,el})
}
async function visit(i,view){
 if(!scenes.length)return
 const token=++request
 dialog.close();setMenu(false);setQuiet(false);spin(false)
 message('Загружаем панораму…',0)
 try{
  const image=await load(i)
  if(token!==request)return
  viewer.set(image)
  active=image;index=i;preview=false;savedView=null
  sphere=image.width===2*image.height
  document.body.classList.remove('preview')
  by('share').hidden=false
  yaw=view?.yaw??scene().yaw;tilt=view?.tilt??0;zoom=clamp(view?.zoom??1,minZoom(),maxZoom())
  $('h1').textContent=scene().title
  by('num').textContent=address(scene());renderLinks()

  by('markers').replaceChildren();markers=[]
  for(const [a,b,title,body] of scene().points)marker(a,b,title,()=>show(scene().title,title,'<p>'+body+'</p>'))

  message('')
  schedule()
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches)canvas.animate([{opacity:.55},{opacity:1}],{duration:320})
  if(!sphere && !scenes[next()].image)load(next()).catch(()=>{})
 }catch(e){console.error(e);message('Ошибка загрузки. Выберите локацию ещё раз.',0)}
}
function show(label,title,body){
 spin(false)
 $('article').innerHTML='<small>'+label+'</small><h2>'+title+'</h2>'+body
 dialog.showModal();dialog.scrollTop=0
}
by('close').onclick=()=>dialog.close()

dialog.addEventListener('click',e=>{
 const r=dialog.getBoundingClientRect()
 if(e.target===dialog&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))dialog.close()
})
by('about').onclick=()=>{
 if(!active||preview)return
 show(by('num').textContent,scene().title,'<img alt="" src="'+asset(index+'-small.webp')+'"><p>'+scene().text+'</p><button class="primary">'+'Показать на карте'+icon('ArrowRight')+'</button>')
 $('.primary').onclick=()=>{dialog.close();openMap()}
}
by('help').onclick=()=>show('Панорама 360°','Как осмотреться','<p><b>Поворачивайте обзор</b> мышью, пальцем или стрелками на клавиатуре. Чтобы осмотреться без рук, включите автоповорот в меню «Ещё».</p><p><b>Меняйте масштаб</b> колёсиком, двумя пальцами или кнопками + и −.</p><p><b>Нажмите на значок i</b> рядом с объектом или названием локации, чтобы узнать подробности.</p><p><b>Выберите этаж</b> на карте и нажмите на синюю точку, чтобы открыть панораму. Клавиши 1, 2, 3 переключают локации. Одно нажатие по фотографии или пробел скрывает и возвращает интерфейс.</p><p><b>Фото 360°</b> можно открыть в меню «Ещё». Для полного обзора нужен сферический снимок 2:1, например 8192 × 4096. Файл остаётся на устройстве.</p><a href="'+asset('capture.html')+'" target="_blank" rel="noopener">Памятка для съёмки панорам ↗</a>')
by('share').onclick=()=>{
 if(!active)return
 const url=new URL(location.href)
 url.hash=''
 url.search=new URLSearchParams({place:scene().id,yaw:yaw.toFixed(2),zoom:zoom.toFixed(3),tilt:tilt.toFixed(4)})
 show('МИИГАиК','Поделиться ракурсом','<p>Ссылка откроет этот ракурс на том же компьютере.</p><input aria-label="Ссылка на панораму" readonly><button class="primary">'+icon('Copy')+'Скопировать ссылку</button>')
 const field=$('article input');field.value=url.href;field.onclick=()=>field.select()
 $('.primary').onclick=async e=>{
  const btn=e.currentTarget
  try{await navigator.clipboard.writeText(field.value);btn.innerHTML=icon('Check')+'Ссылка скопирована'}
  catch{field.select();btn.textContent='Нажмите Ctrl+C'}
 }
}


by('rotate').onclick=()=>spin(!auto)
by('plus').onclick=()=>changeZoom(zoom*1.115)
by('minus').onclick=()=>changeZoom(zoom/1.115)
if(!document.fullscreenEnabled)by('full').style.display='none'
by('full').onclick=async()=>{
 try{await(document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen())}catch{message('Полный экран недоступен')}
}
document.onfullscreenchange=()=>{
 by('full').innerHTML=icon(document.fullscreenElement?'Minimize':'Maximize')+(document.fullscreenElement?'Выйти из полного экрана':'На весь экран')
 by('full').title=by('full').ariaLabel=document.fullscreenElement?'Выйти из полноэкранного режима':'На весь экран'
}
canvas.onwheel=e=>{e.preventDefault();changeZoom(zoom*Math.exp(-e.deltaY*.0012))}
canvas.onpointerdown=e=>{
 gesture=pointers.size||!by('menu').hidden?null:[e.clientX,e.clientY]
 setMenu(false)
 spin(false);canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,e)
}
canvas.onlostpointercapture=canvas.onpointercancel=e=>pointers.delete(e.pointerId)
canvas.onpointerup=e=>{
 if(gesture&&Math.hypot(e.clientX-gesture[0],e.clientY-gesture[1])<5)setQuiet(!quiet)
 gesture=null;pointers.delete(e.pointerId)
}
const distance=([a,b])=>Math.max(1,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY))
canvas.onpointermove=e=>{
 const prev=pointers.get(e.pointerId)
 if(!prev)return
 if(gesture&&Math.hypot(e.clientX-gesture[0],e.clientY-gesture[1])>5)gesture=null
 if(pointers.size===2){
  const d=distance([...pointers.values()]);pointers.set(e.pointerId,e)
  changeZoom(zoom*distance([...pointers.values()])/d)
 }else{
  yaw=wrap(yaw-(e.clientX-prev.clientX)/focal()/rad)
  tilt-=(e.clientY-prev.clientY)/focal()
  pointers.set(e.pointerId,e);schedule()
 }
}
window.onkeydown=e=>{
 if(dialog.open||e.altKey||e.ctrlKey||e.metaKey||!active)return
 switch(e.code){
  case 'Escape':setMenu(false);setQuiet(false);return
  case 'Space':if(e.target.closest('button')&&!quiet)return;e.preventDefault();return setQuiet(!quiet)
  case 'ArrowLeft':yaw=wrap(yaw-4/zoom);break
  case 'ArrowRight':yaw=wrap(yaw+4/zoom);break
  case 'ArrowUp':tilt-=.04;break
  case 'ArrowDown':tilt+=.04;break
  case 'Digit1':case 'Digit2':case 'Digit3':return visit(Number(e.code.slice(-1))-1)
  case 'KeyM':if(!preview)openMap();return
  case 'Equal':case 'NumpadAdd':return by('plus').click()
  case 'Minus':case 'NumpadSubtract':return by('minus').click()
  default:return
 }
 e.preventDefault();spin(false);schedule()
}
window.onresize=resize;resize()
async function init(){
 scenes=window.offlineTour?.locations??await(await fetch('/api/locations')).json()
 const params=new URLSearchParams(location.search)
 const i=Math.max(0,scenes.findIndex(s=>s.id===params.get('place')))
 function val(key,defaultValue){const n=Number(params.get(key));return params.has(key)&&Number.isFinite(n)?n:defaultValue}
 await visit(i,{yaw:wrap(val('yaw',scenes[i].yaw)),zoom:val('zoom',1),tilt:val('tilt',0)})
}
window.addEventListener('DOMContentLoaded',()=>init().catch(e=>{console.error(e);message('Сервер недоступен. Обновите страницу.',0)}))
function setQuiet(value){
 quiet=value
 document.body.classList.toggle('quiet',value)
 if(value){
  document.activeElement?.blur()
  message('Нажмите на фото, чтобы вернуть меню',1500)
 }else message('')
}
function setMenu(open){
 by('menu').hidden=!open
 by('more').setAttribute('aria-expanded',String(open))
}
by('more').onclick=()=>setMenu(by('menu').hidden)
document.addEventListener('click',e=>{
 if(!e.target.closest('#more,.zoom'))setMenu(false)
})
document.addEventListener('focusin',e=>{
 if(!e.target.closest('header'))setMenu(false)
})
by('clean').onclick=()=>setQuiet(true)
by('reset').onclick=()=>{
 yaw=preview?0:scene().yaw;tilt=0;changeZoom(1)
}
function renderLinks(){
 const nav=$('nav')
 nav.replaceChildren()
 scenes.forEach((s,i)=>{
  if(i===index)return
  const b=document.createElement('button')
  b.className='glass'
  const same=s.corp===scene().corp
  const dir=same?(s.floor>scene().floor?'ArrowUp':'ArrowDown'):'ArrowUpRight'
  const text=same?s.floor+' этаж':s.corp?'2-й корпус':'Главный · '+s.floor+' этаж'
  b.title=b.ariaLabel=s.title+' · '+address(s)
  b.innerHTML=icon(dir)+text
  b.onclick=()=>visit(i)
  nav.append(b)
 })
}
by('import').onclick=()=>by('file').click()
by('file').onchange=async e=>{
 const file=e.target.files[0]
 if(!file)return
 e.target.value=''
 spin(false)
 const url=URL.createObjectURL(file),token=++request
 try{
  message('Открываем панораму…',0)
  const photo=new Image()
  photo.src=url;await photo.decode()
  if(token!==request)return
  if(photo.width!==2*photo.height){
   message('')
   show('Фото 360°','Нужен снимок 2:1','<p>Размер файла '+photo.width+' × '+photo.height+'. Выберите полную сферическую панораму, например 8192 × 4096. Растягивание обычного кадра исказит изображение.</p>')
   return
  }
  viewer.set(photo)
  if(!preview)savedView={yaw,zoom,tilt}
  preview=sphere=true;active=photo;yaw=tilt=0;zoom=1
  document.body.classList.add('preview')
  by('share').hidden=true
  $('h1').textContent=file.name
  by('num').textContent='Предпросмотр · 360° × 180°'
  $('nav').innerHTML='<button class="glass">'+icon('X')+'К экскурсии</button>'
  $('nav button').onclick=()=>visit(index,savedView)
  schedule();message('')
 }catch(error){
  if(token===request)message('Не удалось открыть фото. Попробуйте JPEG или WebP.',3800)
 }finally{URL.revokeObjectURL(url)}
}
