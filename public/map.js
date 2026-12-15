const building=corp=>corp===0?'Главный корпус':'Второй корпус'
const address=s=>building(s.corp)+' · '+s.floor+' этаж'+(s.room?' · '+s.room:'')
const mapKey=s=>s.corp+'-'+s.floor
const planURL=s=>asset('plans/'+mapKey(s)+'.svg')
function positionOnPlan(s){
 const [x,y,w,h]=bounds[mapKey(s)]
 return [(s.xy[0]-x)/w,(s.xy[1]-y)/h]
}
let currentPlan,observer
function openMap(){
 if(!active||preview)return
 setQuiet(false);setMenu(false)
 dialog.classList.add('atlas')
 show('МИИГАиК','Карта университета',`
 <section class="atlasGrid">
 <div class="picker">
  <div id="buildings"></div>
  <div id="floors" aria-label="Этажи"></div>
  <div id="plan" tabindex="0" aria-label="План этажа. Используйте стрелки и клавиши плюс и минус.">
   <div id="sheet"><img draggable="false" alt=""></div>
   <div class="mapZoom">
    <button id="enlarge" aria-label="Увеличить план">${icon('Plus')}</button>
    <button id="reduce" aria-label="Уменьшить план">${icon('Minus')}</button>
    <button id="fit" aria-label="Показать весь этаж">${icon('Scan')}</button>
   </div>
   <a id="source" target="_blank" rel="noopener">© Картографический факультет МИИГАиК ↗</a>
  </div>
 </div>
 <div class="places"><strong>Панорамы</strong><div id="places"></div><div id="choice" aria-live="polite"></div></div>
 </section>`)
 by('places').innerHTML=scenes.map((s,i)=>`<button class="place" aria-current="${i===index}"><img src="${asset(i+'-small.webp')}" alt=""><span>${s.title}<small>${address(s)}</small></span></button>`).join('')
 document.querySelectorAll('.place').forEach((el,i)=>el.onclick=()=>selectPlan(scenes[i]))
 by('buildings').innerHTML=[0,2].map(c=>`<button>${building(c)}</button>`).join('')
 by('floors').innerHTML=Array.from({length:7},(_,i)=>`<button aria-label="${i+1} этаж">${i+1}</button>`).join('')
 Array.from(by('buildings').children).forEach((el,i)=>el.onclick=()=>selectPlan(scenes[i?2:0]))
 Array.from(by('floors').children).forEach((el,i)=>el.onclick=()=>selectPlan({corp:currentPlan.corp,floor:i+1}))
 setupPlan()
 selectPlan(scene())
}
by('num').onclick=by('route').onclick=openMap
dialog.addEventListener('close',()=>{
 if(!dialog.open){observer?.disconnect();dialog.classList.remove('atlas')}
})
let mag=1,dx=0,dy=0
function selectPlan(where){
 const {corp,floor}=where
 const spot=scenes.find(s=>s.corp===corp&&s.floor===floor)
 currentPlan=spot||where
 Array.from(by('buildings').children).forEach((el,i)=>el.ariaPressed=String(i*2===corp))
 Array.from(by('floors').children).forEach((el,i)=>{
  el.ariaPressed=String(i+1===floor)
  el.disabled=!bounds[corp+'-'+(i+1)]
  el.classList.toggle('hasPin',scenes.some(s=>s.corp===corp&&s.floor===i+1))
 })
 document.querySelectorAll('.place').forEach((el,i)=>el.ariaPressed=String(scenes[i]===spot))
 const pic=$('#sheet img')
 pic.src=planURL(where);pic.alt=address(where)
 by('source').href='https://map.miigaik.ru/#l='+floor+(spot?.room?'&room='+encodeURIComponent(spot.room):'')
 by('mapSpot')?.remove()
 by('path')?.remove()
 by('stairs')?.remove()
 if(spot?.stairs){
  const [x,y,w,h]=bounds[mapKey(spot)]
  const {path,to}=spot.stairs
  const destination=scenes.find(s=>s.id===to)
  const [u,v]=positionOnPlan({...spot,xy:path.at(-1)})
  const points=path.map(q=>q.join(',')).join(' ')
  by('sheet').insertAdjacentHTML('beforeend',`<svg id="path" viewBox="${x} ${y} ${w} ${h}"><polyline points="${points}" fill="none" stroke="#2466f5" stroke-width="3" vector-effect="non-scaling-stroke" stroke-linecap="round" stroke-dasharray="3 6"/></svg>`)
  const stair=document.createElement('button')
  stair.id='stairs'
  stair.title=stair.ariaLabel='Лестница · '+address(destination)
  stair.innerHTML=(destination.floor>floor?'↑ ':'↓ ')+destination.floor+' этаж'
  Object.assign(stair.style,{left:u*100+'%',top:v*100+'%'})
  stair.onclick=()=>selectPlan(destination)
  by('sheet').append(stair)
 }
 if(spot){
  const button=document.createElement('button')
  button.id='mapSpot';button.ariaLabel='Открыть панораму · '+spot.title
  button.innerHTML=icon('MapPin')+'<span>'+spot.short+'</span>'
  by('sheet').append(button)
  by('choice').innerHTML='<p>'+(spot===scene()?'Вы здесь':spot.corp!==scene().corp?'Переход в другой корпус':spot.floor>scene().floor?'Этажом выше':'Этажом ниже')+'</p><button class="primary">'+(spot===scene()?'Вернуться к панораме':'Открыть панораму')+icon('ArrowRight')+'</button>'
  button.onclick=$('#choice button').onclick=()=>spot===scene()?dialog.close():visit(scenes.indexOf(spot))
 }else{
  by('choice').innerHTML='<p>'+(corp===0&&floor===7?'На плане этого уровня показаны только контуры. ':'На этом этаже пока нет панорам. ')+'Этажи со съёмкой отмечены точкой.</p><button class="primary">К текущей локации</button>'
  $('#choice button').onclick=()=>selectPlan(scene())
 }
 resetPlan()
}
function resetPlan(){
 dx=dy=0;mag=1
 if(currentPlan.xy){
  const [u,v]=positionOnPlan(currentPlan),[w,h]=fitSize()
  mag=currentPlan.corp?1.12:2.2
  dx=(.5-u)*w*mag;dy=(.5-v)*h*mag
  if(currentPlan.stairs){
   const [a,b]=positionOnPlan({...currentPlan,xy:currentPlan.stairs.path.at(-1)})
   dx-=(a-u)*w*mag*.45;dy-=(b-v)*h*mag*.45
  }
 }
 paintPlan()
}
function fitSize(){
 const [, ,w,h]=bounds[mapKey(currentPlan)],view=by('plan')
 const scale=Math.min(view.clientWidth/w,view.clientHeight/h)
 return [w*scale,h*scale]
}
function paintPlan(){
 const el=by('sheet'),view=by('plan')
 const [w,h]=fitSize().map(x=>x*mag)
 const mx=Math.max(0,(w-view.clientWidth)/2),my=Math.max(0,(h-view.clientHeight)/2)
 dx=clamp(dx,-mx,mx);dy=clamp(dy,-my,my)
 Object.assign(el.style,{width:w+'px',height:h+'px',left:(view.clientWidth-w)/2+dx+'px',top:(view.clientHeight-h)/2+dy+'px'})
 if(currentPlan.xy){
  const [u,v]=positionOnPlan(currentPlan)
  Object.assign(by('mapSpot').style,{left:u*100+'%',top:v*100+'%'})
 }
 by('reduce').disabled=mag<=1;by('enlarge').disabled=mag>=7
}
function setupPlan(){
 const view=by('plan'),touches=new Map()
 function magnify(ratio,x=0,y=0){
  const old=mag;mag=clamp(mag*ratio,1,7)
  dx=(dx-x)*mag/old+x;dy=(dy-y)*mag/old+y;paintPlan()
 }
 by('enlarge').onclick=()=>magnify(1.4)
 by('reduce').onclick=()=>magnify(1/1.4)
 by('fit').onclick=()=>{mag=1;dx=dy=0;paintPlan()}
 view.onwheel=e=>{
  e.preventDefault()
  const b=view.getBoundingClientRect()
  magnify(Math.exp(-e.deltaY*.0018),e.clientX-b.left-b.width/2,e.clientY-b.top-b.height/2)
 }
 view.onpointerdown=e=>{
  if(e.target.closest('button,a'))return
  view.setPointerCapture(e.pointerId);touches.set(e.pointerId,e)
 }
 view.onpointermove=e=>{
  const last=touches.get(e.pointerId)
  if(!last)return
  if(touches.size===2){
   const prev=distance([...touches.values()])
   touches.set(e.pointerId,e);magnify(distance([...touches.values()])/prev)
  }else{
   dx+=e.clientX-last.clientX;dy+=e.clientY-last.clientY;touches.set(e.pointerId,e);paintPlan()
  }
 }
 view.onlostpointercapture=view.onpointercancel=view.onpointerup=e=>touches.delete(e.pointerId)
 view.onkeydown=e=>{
  if(e.key==='+')magnify(1.4)
  else if(e.key==='-')magnify(1/1.4)
  else if(e.key.startsWith('Arrow')){
   e.preventDefault();dx+=({ArrowRight:-40,ArrowLeft:40}[e.key]||0);dy+=({ArrowUp:40,ArrowDown:-40}[e.key]||0);paintPlan()
  }
 }
 observer?.disconnect()
 observer=new ResizeObserver(()=>{if(dialog.open&&by('plan'))resetPlan()})
 observer.observe(view)
}
