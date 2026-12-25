const map = $('map');
const pinLayer = $('pins');
const canvas = $('mapCanvas');
const ctx = canvas.getContext('2d');
const project = (lon,lat) => {
 const rad=Math.max(-85,Math.min(85,lat))*Math.PI/180;
 return [(lon+180)/360,(1-Math.asinh(Math.tan(rad))/Math.PI)/2];
};
const unproject = (x,y) => [x*360-180,Math.atan(Math.sinh(Math.PI*(1-2*y)))*180/Math.PI];
const start=project(110,28.5);
const view={x:start[0],y:start[1],z:4.6,w:1,h:1};
let frame=0;
const scale = () => 256*2**view.z;
function screen(x,y){
 const s=scale();
 return [(x-view.x)*s+view.w/2,(y-view.y)*s+view.h/2];
}
function point(id){
 const p=places[id];
 return screen(...project(p[3],p[2]));
}
const routeCredit='<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a> · <a href="https://routing.openstreetmap.de/about.html" target="_blank" rel="noopener">OSRM</a> · <a href="https://www.atlasofchina.com/geo/rail-lines.json" target="_blank" rel="noopener">Atlas of China</a> · <a href="https://www.openstreetmap.org/fixthemap" target="_blank" rel="noopener">תיקון מפה</a>';
const fallbackCredit=$('mapAttribution').innerHTML+' · '+routeCredit;
const vectorCredit='<a href="https://openfreemap.org/" target="_blank" rel="noopener">OpenFreeMap</a> · <a href="https://openmaptiles.org/" target="_blank" rel="noopener">© OpenMapTiles</a> · '+routeCredit;
$('mapAttribution').innerHTML=fallbackCredit;
let baseMap=null, vectorReady=false, camera=null;
function useVectorMap(ready){
 vectorReady=ready;
 $('mapAttribution').innerHTML=ready?vectorCredit:fallbackCredit;
 schedule();
}
function setupVectorMap(){
 if(location.protocol==='file:'||!window.maplibregl)return;
 try {
  baseMap=new maplibregl.Map({
   container:'mapBase',style:'map-style.json',interactive:false,attributionControl:false,
   trackResize:false,center:unproject(view.x,view.y),zoom:view.z-1,fadeDuration:0
  });
  let sourceFailed=false;
  baseMap.on('error', event=>{
   if(!vectorReady&&!event.tile)sourceFailed=true;
  });
  baseMap.on('load',()=>{if(!sourceFailed)useVectorMap(true);});
  baseMap.on('webglcontextlost',()=>useVectorMap(false));
  baseMap.on('webglcontextrestored',()=>useVectorMap(true));
 }catch {
  $('mapBase').replaceChildren();
 }
}
function syncVectorMap(){
 if(!baseMap)return;
 if(!camera||camera.w!==view.w||camera.h!==view.h)baseMap.resize();
 if(!camera||camera.x!==view.x||camera.y!==view.y||camera.z!==view.z){
  baseMap.jumpTo({center:unproject(view.x,view.y),zoom:view.z-1});
 }
 camera={...view};
}
function mapBounds(w=view.w,h=view.h){
 const narrow=w<=900;
 const sidebar=$('routeSheet').getBoundingClientRect();
 const strip=$('allDays').closest('.daybar').getBoundingClientRect();
 return {left:narrow?42:52, right:narrow?w-6:w-sidebar.width-24,
   top:Math.min(h*.58,strip.bottom+7), bottom:narrow?sidebar.top-6:h-29};
}
function centerMap(x,y){
 const {left,right,top,bottom}=mapBounds();
 view.x=x+(view.w/2-(left+right)/2)/scale();
 view.y=y+(view.h/2-(top+bottom)/2)/scale();
}
const landData = typeof land === 'object' ? land.map(([name,polys])=>[name,polys.map(poly=>poly.map(ring=>ring.map(([x,y])=>project(x,y))))]) : [];
function drawBase(){
 ctx.clearRect(0,0,view.w,view.h);
 if(vectorReady)return;
 ctx.fillStyle='#bcdce7';
 ctx.fillRect(0,0,view.w,view.h);
 ctx.lineWidth=1;
 for(const [name,polys] of landData){
  ctx.beginPath();
  for(const poly of polys)for(const ring of poly){
   ring.forEach(([x,y],i)=>{const xy=screen(x,y);if(i===0)ctx.moveTo(...xy);else ctx.lineTo(...xy);});
   ctx.closePath();
  }
  ctx.fillStyle=name==='China'?'#f2efdd':name==='Vietnam'?'#e1ead3':'#f2f1e6';
  ctx.fill('evenodd');
  ctx.strokeStyle='#aabdaf';
  ctx.stroke();
 }
}
const referenceLabels=[
 ['סין',111.5,32.9,'country'],['וייטנאם',106.7,19.4,'country'],['לאוס',102.9,18.3,'country'],['ישראל',34.8867,31.1,'country'],
 ['תאילנד',100.9,16.1,'country'],['קמבודיה',104.8,12.5,'country'],['מיאנמר',96.9,20.8,'country'],
 ['טאיוואן',121.0,23.6,'country'],['קוריאה הדרומית',127.8,36.4,'country'],['מונגוליה',106.3,42.9,'country'],
 ['ים סין הדרומי',114.0,16.6,'water'],['ים סין המזרחי',124.4,27.5,'water'],
 ['מפרץ טונקין',108.7,19.0,'water'],['הים הצהוב',123.4,34.6,'water'],
 ['בייג׳ינג',116.407,39.904,'city'],['טיינג׳ין',117.201,39.084,'city'],
 ['שאנגחאי',121.474,31.231,'city'],['נאנג׳ינג',118.797,32.061,'city'],['וּהאן',114.305,30.593,'city'],
 ['צ׳נגדו',104.067,30.573,'city'],['צ׳ונגצ׳ינג',106.551,29.563,'city'],
 ['קונמינג',102.833,24.881,'city'],['גווייאנג',106.630,26.647,'city'],
 ['נאנינג',108.366,22.816,'city'],['צ׳אנגשה',112.939,28.228,'city'],
 ['שנזן',114.058,22.543,'city'],['הונג קונג',114.17,22.32,'city'],['מקאו',113.55,22.20,'city'],
 ['הייפונג',106.684,20.845,'city'],['הא לונג',107.044,20.951,'city'],['סאפה',103.844,22.336,'city'],
 ['דה נאנג',108.202,16.054,'city'],['הואה',107.590,16.464,'city'],['דונג הוי',106.622,17.468,'city'],
 ['ויינטיאן',102.634,17.975,'city'],['טאיפיי',121.565,25.033,'city']
].map(([name,lon,lat,type])=>({name,position:project(lon,lat),type}));
function drawLabels(pinBoxes){
 const bounds=mapBounds();
 const visiblePins=new Set([...pinLayer.querySelectorAll('[data-marker]:not([hidden])')].map(el=>places[el.dataset.marker][0]));
 const occupied=[...pinBoxes];
 ctx.save();
 ctx.direction='rtl';
 ctx.textAlign='center';
 ctx.textBaseline='middle';
 ctx.lineJoin='round';
 for(const {name,position,type} of referenceLabels){
  if(visiblePins.has(name)||(type==='city'&&view.z<3.8)||(type!=='city'&&view.z>8))continue;
  const [cx,cy]=screen(...position);
  const size=type==='country'?18:type==='water'?14:13;
  ctx.font=(type==='country'?'800 ':type==='water'?'600 ':'650 ')+size+'px Heebo, Arial';
  const box={cx,cy,w:ctx.measureText(name).width+8,h:size+5};
  if(cx-box.w/2<bounds.left||cx+box.w/2>bounds.right||cy-box.h/2<bounds.top||cy+box.h/2>bounds.bottom||occupied.some(p=>overlaps(p,box)))continue;
  occupied.push(box);
  ctx.lineWidth=type==='country'?4:3;
  ctx.strokeStyle=type==='water'?'#dceff4':'#fffdf4';
  ctx.fillStyle=type==='water'?'#366978':type==='country'?'#304b3e':'#425a50';
  ctx.strokeText(name,cx,cy);
  ctx.fillText(name,cx,cy);
 }
 ctx.restore();
}
const projectedRoutes=new Map(Object.entries(routeGeometry).map(([key,segments])=>[key,segments.map(([mode,coords])=>[mode,coords.map(p=>project(...p))])]));
const israelFlightPoint=project(34.8867,32.0005);
function flightEndpoints(transfer){
 return transfer.slice(3,5).map(id=>id?project(places[id][3],places[id][2]):israelFlightPoint);
}
function strokeRoute(mode){
 const strong=state.day||state.stay;
 ctx.setLineDash([]);
 ctx.strokeStyle='#ffffffe8';
 ctx.lineWidth=strong?6:4.8;
 ctx.stroke();
 ctx.setLineDash(routeModes[mode].dash);
 ctx.strokeStyle=routeModes[mode].color;
 ctx.lineWidth=strong?3.4:2.8;
 ctx.stroke();
}
function drawRoutes(){
 const rows=transferList();
 ctx.save();
 ctx.lineCap='round';
 ctx.lineJoin='round';
 for(const {t} of rows){
  if(t[0]!=='flight')continue;
  const [[x1,y1],[x2,y2]]=flightEndpoints(t).map(p=>screen(...p));
  const rise=Math.min(100,Math.hypot(x1-x2,y1-y2)*.16);
  ctx.beginPath();
  ctx.moveTo(x1,y1);
  ctx.quadraticCurveTo((x1+x2)/2+rise,(y1+y2)/2-rise,x2,y2);
  strokeRoute('flight');
 }
 for(const {d,i} of rows){
  const segments=projectedRoutes.get(d.n+'-'+i)||[];
  for(const [mode,points] of segments){
   ctx.beginPath();
   ctx.moveTo(...screen(...points[0]));
   for(let p=1;p<points.length;p++)ctx.lineTo(...screen(...points[p]));
   strokeRoute(mode);
  }
 }
 ctx.restore();
}
let lastPins='';
function renderPins(){
 const ids=shownPins();
 const mapIds=state.day||state.stay?ids:[...ids,...[...fixed].filter(id=>places[id][6]&&!ids.includes(id)&&(state.country==='all'||district(id)===state.country))];
 const key=JSON.stringify(mapIds.map(id=>[id,places[id][0],extra[id]?.image,destinationIndexes.get(id)]));
 if(lastPins===key)return;
 lastPins=key;
 pinLayer.innerHTML=mapIds.map(id=>{
  const p=places[id],pic=getPhoto(id);
  const number=destinationIndexes.get(id);
  const label=esc('סיכה '+number+' · '+p[0]);
  const color=colors[p[4]];
  return '<button class="secondary-pin" data-dot="'+id+'" data-stop="'+id+'" aria-label="'+label+'" style="--pin:'+color+'" hidden>'+number+'</button>'+
   '<span class="pin-anchor" data-anchor="'+id+'" style="--pin:'+color+'"></span>'+
   '<div class="map-pin" data-marker="'+id+'" style="--pin:'+color+'"><button class="select-pin" data-stop="'+id+'" aria-label="'+label+'">'+
   '<span class="pin-index" aria-hidden="true">'+number+'</span>'+
   (pic?snippet(id):'<span class="pin-placeholder">'+icon('pin')+'</span>')+'<span class="pin-name" dir="rtl">'+esc(p[0])+'</span></button>'+
   (pic?'<button class="pin-enlarge" data-photo="'+id+'" aria-label="'+esc('הגדלת תמונה של '+p[0])+'">'+icon('expand')+'</button>':'')+'</div>';
 }).join('');
}
function overlaps(a,b){
 return Math.abs(a.cx-b.cx)<(a.w+b.w)/2+5&&Math.abs(a.cy-b.cy)<(a.h+b.h)/2+5;
}
const dotOffsets=[[0,0],[0,-23],[23,0],[-23,0],[0,23],[23,-23],[-23,-23],[23,23],[-23,23],
 [0,-46],[46,0],[-46,0],[0,46],[46,-23],[-46,-23],[46,23],[-46,23],[23,-46],[-23,-46],[23,46],[-23,46]];
function movePins(){
 const taken=[];
 const visible=mapBounds();
 const inBounds=({cx,cy,w,h})=>cx-w/2>visible.left&&cx+w/2<visible.right&&cy-h/2>visible.top&&cy+h/2<visible.bottom;
 const hasRoom=box=>!taken.some(occupied=>overlaps(box,occupied));
 const compactDots=new Map([...pinLayer.querySelectorAll('[data-dot]')].map(el=>[el.dataset.dot,el]));
 const nodes=[...pinLayer.querySelectorAll('[data-marker]')];
 nodes.sort((a,b)=>(a.dataset.marker===state.pin?-10:places[a.dataset.marker][6]?1:0)-(b.dataset.marker===state.pin?-10:places[b.dataset.marker][6]?1:0));
 const anchors=new Map([...pinLayer.querySelectorAll('[data-anchor]')].map(el=>[el.dataset.anchor,el]));
 for(const el of nodes){
  const id=el.dataset.marker;
  const [x,y]=point(id);
  const anchor=anchors.get(id);
  const dot=compactDots.get(id);
  if(dot)dot.hidden=true;
  const inside=x>visible.left-30&&y>visible.top-30&&x<visible.right+30&&y<visible.bottom+30;
  anchor.hidden=el.hidden=!inside;
  if(!inside)continue;
  anchor.style.left=x+'px';anchor.style.top=y+'px';
  el.classList.toggle('selected',id===state.pin);
  const compact=!state.day&&!state.stay&&places[id][6]&&view.z<7&&id!==state.pin;
  el.classList.toggle('compact',Boolean(compact));
  if(compact){
   el.hidden=true;
   anchor.hidden=true;
   dot.hidden=false;
   const w=dot.offsetWidth,h=dot.offsetHeight;
   const position=dotOffsets.map(([dx,dy])=>({cx:x+dx,cy:y+dy,w,h})).find(box=>inBounds(box)&&hasRoom(box));
   dot.hidden=!position;
   if(position){
    taken.push(position);
    dot.style.left=position.cx+'px';dot.style.top=position.cy+'px';
    if(position.cx!==x||position.cy!==y)drawPinLeader(x,y,position,colors[district(id)]);
   }
   continue;
  }
  const w=el.offsetWidth,h=el.offsetHeight;
  const side=w/2+11,up=h/2+11;
  const variants=[[0,-up],[side,-3],[-side,-3],[0,up],[side,-up],[-side,-up],[side,up],[-side,up],[side+19,-up-17],[-side-19,-up-17],[side+19,up+17],[-side-19,up+17],[0,-up-30],[0,up+30]];
  const matches=variants.map(([dx,dy])=>({cx:x+dx,cy:y+dy,w,h})).filter(inBounds);
  const p=matches.find(hasRoom)||matches[0];
  if(!p){el.hidden=true;continue;}
  taken.push(p);
  el.style.left=p.cx+'px';el.style.top=p.cy+'px';
  drawPinLeader(x,y,p,colors[district(id)]);
 }
 return taken;
}
function drawPinLeader(x,y,position,color){
 ctx.beginPath();
 ctx.moveTo(x,y);ctx.lineTo(position.cx,position.cy);
 ctx.lineWidth=1.3;ctx.strokeStyle=color;ctx.stroke();
}
function draw(){
 frame=0;
 if(state.tab!=='map')return;
 const rect=map.getBoundingClientRect();
 const dpr=Math.min(devicePixelRatio||1,2);
 const w=Math.round(rect.width*dpr),h=Math.round(rect.height*dpr);
 if(w===0||h===0)return;
 if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
 view.w=rect.width;view.h=rect.height;
 ctx.setTransform(dpr,0,0,dpr,0,0);
 syncVectorMap();
 drawBase();
 drawRoutes();
 renderPins();
 drawLabels(movePins());
 $('zoomIn').disabled=view.z>=16;
 $('zoomOut').disabled=view.z<=1.5;
}
function schedule(){if(!frame)frame=requestAnimationFrame(draw);}
function fitMap(){
 if(state.tab!=='map')return;
 const {width:w,height:h}=map.getBoundingClientRect();
 if(!w||!h)return;
 const ids=shownPins();
 if(!ids.length)return;
 const points=ids.map(id=>project(places[id][3],places[id][2]));
 if(state.day){
  for(const {t,d,i} of transferList()){
   if(t[0]==='flight')points.push(...flightEndpoints(t));
   else for(const [,segment] of projectedRoutes.get(d.n+'-'+i)||[])points.push(...segment);
  }
 }
 const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
 const a=Math.min(...xs),b=Math.max(...xs),c=Math.min(...ys),d=Math.max(...ys);
 view.w=w;view.h=h;
 const bounds=mapBounds(w,h);
 const width=Math.max(120,bounds.right-bounds.left);
 const height=Math.max(70,bounds.bottom-bounds.top);
 const single=ids.length===1, padx=Math.min(150,width*.37),pady=Math.min(110,height*.32);

 view.z=single?9:Math.min(state.day||state.stay?12:8,Math.max(1.5,Math.log2(Math.min((width-padx)/Math.max(b-a,.0001),(height-pady)/Math.max(d-c,.0001))/256)));
 centerMap((a+b)/2,(c+d)/2);
 schedule();
}
function zoom(delta,px=view.w/2,py=view.h/2){
 const prev=scale();
 view.z=Math.max(1.5,Math.min(16,view.z+delta));
 const diff=1/prev-1/scale();
 view.x+=(px-view.w/2)*diff;view.y+=(py-view.h/2)*diff;
 schedule();
}
$('zoomIn').onclick=()=>zoom(1);
$('zoomOut').onclick=()=>zoom(-1);
$('fit').onclick=fitMap;
map.addEventListener('wheel',e=>{
 e.preventDefault();
 const rect=map.getBoundingClientRect();
 zoom(e.deltaY<0?.5:-.5,e.clientX-rect.left,e.clientY-rect.top);
},{passive:false});
let drag=null;
const touches=new Map();
let pinch=null;
map.addEventListener('pointerdown',e=>{
 if(e.target.closest('button')||e.button>0)return;
 touches.set(e.pointerId,[e.clientX,e.clientY]);
 map.setPointerCapture(e.pointerId);
 if(touches.size===2){
  const [a,b]=[...touches.values()];
  pinch=Math.hypot(a[0]-b[0],a[1]-b[1]);drag=null;return;
 }
 drag={id:e.pointerId,x:e.clientX,y:e.clientY,vx:view.x,vy:view.y,moved:false};
});
map.addEventListener('pointermove',e=>{
 if(touches.has(e.pointerId))touches.set(e.pointerId,[e.clientX,e.clientY]);
 if(touches.size===2&&pinch){
  const [a,b]=[...touches.values()],distance=Math.hypot(a[0]-b[0],a[1]-b[1]),rect=map.getBoundingClientRect();
  if(distance>4)zoom(Math.log2(distance/pinch),(a[0]+b[0])/2-rect.left,(a[1]+b[1])/2-rect.top);
  pinch=distance;return;
 }
 if(!drag||drag.id!==e.pointerId)return;
 const dx=e.clientX-drag.x, dy=e.clientY-drag.y;
 if(!drag.moved&&Math.hypot(dx,dy)<4)return;
 drag.moved=true;map.classList.add('dragging');
 view.x=drag.vx-dx/scale();view.y=Math.max(.02,Math.min(.98,drag.vy-dy/scale()));
 schedule();
});
function endPointer(e){
 touches.delete(e.pointerId);
 pinch=null;
 if(!drag||drag.id!==e.pointerId)return;
 if(state.placement&&!drag.moved&&e.type==='pointerup'){
  const rect=map.getBoundingClientRect();
  const [lon,lat]=unproject(view.x+(e.clientX-rect.left-view.w/2)/scale(),view.y+(e.clientY-rect.top-view.h/2)/scale());
  setPlacement(false);
  const normalized=((lon+180)%360+360)%360-180;
  editPin(null,[Number(lat.toFixed(6)),Number(normalized.toFixed(6))]);
 }
 drag=null;map.classList.remove('dragging');
}
map.addEventListener('pointerup',endPointer);
map.addEventListener('pointercancel',endPointer);
map.addEventListener('keydown',e=>{
 if(e.target!==map)return;
 const keys={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
 if(e.key==='Escape')setPlacement(false);
 if(e.key==='Enter'&&state.placement){const [lon,lat]=unproject(view.x,view.y);setPlacement(false);editPin(null,[Number(lat.toFixed(6)),Number((((lon+180)%360+360)%360-180).toFixed(6))]);}
 if(e.key==='+'||e.key==='=')zoom(1);
 if(e.key==='-')zoom(-1);
 if(keys[e.key]){e.preventDefault();const [x,y]=keys[e.key];view.x+=x*50/scale();view.y+=y*50/scale();schedule();}
});
let firstWidth=0;
new ResizeObserver(()=>{
 if(!map.clientWidth)return;
 if(!firstWidth||Math.abs(map.clientWidth-firstWidth)>75)fitMap();
 firstWidth=map.clientWidth;schedule();
}).observe(map);
render();
$('mapLegend').innerHTML=Object.entries(routeModes).map(([mode,{name,color}])=>'<span><i class="legend-line legend-'+mode+'" style="--line-color:'+color+'"></i>'+esc(name)+'</span>').join('');
fitMap();
setupVectorMap();
document.fonts?.ready.then(schedule);
window.addEventListener('trip:sheetchange', schedule);
window.addEventListener('trip:sheetresize', fitMap);
