'use strict';
const $ = (id) => document.getElementById(id);
const glyphs = {
 compass:'<circle cx="12" cy="12" r="9"/><path d="m15.7 8.3-2 5.4-5.4 2 2-5.4z"/>',
 map:'<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15"/>',
 list:'<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
 comment:'<path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H5l1.7-3A7.5 7.5 0 1 1 20 11.5Z"/><path d="M9 11.5h7"/>',
 plane:'<path d="m17 21-5-6-4 4 1 2-2 1-4-4 1-2 2 1 4-4-6-5 2-2 8 3 4-4c2-2 4 0 2 2l-4 4 3 8z"/>',
 flight:'<path d="m17 21-5-6-4 4 1 2-2 1-4-4 1-2 2 1 4-4-6-5 2-2 8 3 4-4c2-2 4 0 2 2l-4 4 3 8z"/>',
 train:'<rect x="5" y="3" width="14" height="14" rx="3"/><path d="M5 10h14M12 3v7M8 17l-2 4m10-4 2 4M8 14h.01m8 0h.01"/>',
 ground:'<rect x="4" y="4" width="16" height="14" rx="3"/><path d="M4 11h16M7 18v2m10-2v2M8 15h.01m8 0h.01"/>',
 ferry:'<path d="M5 13V7h14v6M10 7V4h4v3M3 15l9-3 9 3-3 4H6zM3 21c2 0 2-1 4-1s2 1 5 1 3-1 5-1 2 1 4 1"/>',
 plus:'<path d="M12 5v14M5 12h14"/>',minus:'<path d="M5 12h14"/>',
 calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4m8-4v4M3 10h18m-13 5h.01m4 0h.01m4 0h.01"/>',
 wallet:'<path d="M19 8V6H5a2 2 0 0 0 0 4h15v9H5a2 2 0 0 1-2-2V8m17 5h-5v3h5"/>',
 right:'<path d="m9 18 6-6-6-6"/>',left:'<path d="m15 18-6-6 6-6"/>',down:'<path d="m6 9 6 6 6-6"/>',
 focus:'<path d="M3 8V4h5m8 0h5v4m0 8v4h-5m-8 0H3v-4"/><circle cx="12" cy="12" r="3"/>',
 info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/>',
 close:'<path d="m6 6 12 12M18 6 6 18"/>',
 expand:'<path d="M8 4H4v4m12-4h4v4m0 8v4h-4m-8 0H4v-4"/>',
 pin:'<path d="M19 10c0 5-7 10-7 10s-7-5-7-10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2"/>',
 edit:'<path d="m15 5 4 4M4 20l4-1 12-12c2-2-1-5-3-3L5 16z"/>',
 globe:'<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>'
};
const icon = (name) => '<svg class="icon" aria-hidden="true" viewBox="0 0 24 24">'+glyphs[name]+'</svg>';
document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon));
const esc = (value='') => String(value).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const colors = {cn:'#b85b42',vn:'#247160'};
const countryNames = {all:'כל המסלול', cn:'סין',vn:'וייטנאם',il:'ישראל'};
const transferNames = {flight:'טיסה',train:'רכבת',ground:'נסיעה בכביש',ferry:'שיט'};
const routeModes = {
 ground:{name:'אוטובוס / כביש',color:'#096aa3',dash:[]},
 train:{name:'רכבת',color:'#8239a3',dash:[9,3]},
 flight:{name:'טיסה',color:'#a64a13',dash:[5,6]},
 ferry:{name:'שיט / מעבורת',color:'#157a68',dash:[2,4]}
};
const dateLabel = day => day.date.getUTCDate()+'/'+(day.date.getUTCMonth()+1);
const dateLong = day => new Intl.DateTimeFormat('he-IL',{weekday:'long',day:'numeric',month:'long',timeZone:'UTC'}).format(day.date);
const dateKey = day => day.date.toISOString().slice(0,10);
const holidaysFor = day => tripHolidays[dateKey(day)]||[];
const holidayBadge = code => '<bdi class="holiday-badge holiday-'+code+'" aria-hidden="true">'+code.toUpperCase()+'</bdi>';
function holidayDetails(day,compact=false){
 const entries=holidaysFor(day);
 if(!entries.length)return '';
 return '<ul class="day-holidays'+(compact?' compact-holidays':'')+'" aria-label="חגים ומועדים">'+entries.map(([code,name,source,note])=>
  '<li>'+holidayBadge(code)+'<div><strong>'+esc(name)+'</strong>'+
  (compact?'':'<small>'+esc(countryNames[code]+(note?' · '+note:''))+' · <a href="'+esc(holidaySources[source])+'" target="_blank" rel="noopener">מקור</a></small>')+
  '</div></li>').join('')+'</ul>';
}
const extra = tripStore.read('pins');
const transferKey=(day,leg)=>[dateKey(day),leg[0],leg[3]||'il',leg[4]||'il'].join(':');
const details=tripStore.read('transfers');
const savedView=tripStore.read('view').current||{};
const state = {country:'all',day:0,stay:null,pin:null,tab:'map',placement:false};
const fixed = new Set(Object.keys(places));
const baseStops = [...fixed].filter(id=>!places[id][6]);
Object.entries(extra).forEach(([id,v])=>places[id]=v.place);
const destinationOf = id => places[id]?.[6]||days[(extra[id]?.day||0)-1]?.place||id;
function buildDestinationIndexes(){
 const additions=new Map();
 for(const [id,pin] of Object.entries(extra)){
  const assigned=additions.get(pin.day)||[];
  assigned.push(id);
  additions.set(pin.day,assigned);
 }
 const indexes=new Map();
 const childCounts=new Map();
 let destinationCount=0;
 function indexPin(id){
  if(!id||indexes.has(id))return;
  const destination=destinationOf(id);
  if(!indexes.has(destination))indexes.set(destination,String(++destinationCount));
  if(id===destination)return;
  const next=(childCounts.get(destination)||0)+1;
  childCounts.set(destination,next);
  indexes.set(id,indexes.get(destination)+'.'+next);
 }
 for(const day of days){
  for(const leg of transfers[day.n]||[]){
   indexPin(leg[3]);
   indexPin(leg[4]);
  }
  indexPin(day.place);
  day.pins.forEach(indexPin);
  additions.get(day.n)?.forEach(indexPin);
 }
 Object.keys(extra).forEach(indexPin);
 return indexes;
}
let destinationIndexes=buildDestinationIndexes();
const dayPlans=tripStore.read('days');
const dayPlan=day=>dayPlans[dateKey(day)]||{};
const dayDescription=day=>dayPlan(day).description??day.description;
const openDayLabel='לא סגור';
function dayPlanControls(day){
 const {open,comments=[]}=dayPlan(day);
 const count=comments.length?' · '+comments.length:'', commentLabel=comments.length?' · '+comments.length+' תגובות':'';
 return '<div class="day-plan-controls"><button type="button" class="day-plan-button" data-editday="'+day.n+'" aria-label="'+esc('תיאור ותגובות · '+dateLabel(day)+commentLabel)+'">'+icon('comment')+' תיאור ותגובות'+count+'</button>'+
  (open?'<span class="day-open-label">'+openDayLabel+'</span>':'')+'</div>';
}
const photoData = typeof photos === 'object' ? photos : {};
const getPhoto = id => extra[id]?.image ? [extra[id].image,null] : photoData[id]||photoData[places[id]?.[6]];
const photoIds = () => [...new Set([...baseStops,...Object.keys(extra),...shownPins()])].filter(id=>getPhoto(id));
const district = id => places[id]?.[4];
const dayInCountry = d => state.country==='all'||(d.n===23&&state.country==='cn')||district(d.place)===state.country;
const dayInStay = n => !state.stay||state.stay.days.some(d=>d.n===n);
const matchDay = d => dayInCountry(d)&&dayInStay(d.n)&&(!state.day||state.day===d.n);
const filteredDays = () => days.filter(matchDay);
const transferList = () => filteredDays().flatMap(d=>(transfers[d.n]||[]).map((t,i)=>({t,d,i})));
function destinationPinsForDay(day){
 const added=Object.keys(extra).filter(id=>extra[id].day===day.n);
 return [...new Set([...day.pins,...added])].filter(id=>destinationOf(id)===day.place);
}
function shownPins(){
 const extraIds=Object.keys(extra).filter(id=>(state.country==='all'||district(id)===state.country)&&dayInStay(extra[id].day)&&(!state.day||extra[id].day===state.day));
 if(state.day){
  const d=days[state.day-1];
  const edges=(transfers[state.day]||[]).flatMap(t=>t.slice(3,5)).filter(Boolean);
  return [...new Set([...d.pins,...edges,...extraIds])];
 }
 if(state.stay){
  const {place,days:stayDays}=state.stay;
  return [...new Set([place,...stayDays.flatMap(destinationPinsForDay)])];
 }
 const included=baseStops.filter(id=>state.country==='all'||district(id)===state.country);
 if(state.pin && !included.includes(state.pin) && fixed.has(state.pin) && (state.country==='all'||district(state.pin)===state.country)) included.push(state.pin);
 return [...included,...extraIds];
}
function snippet(id,cls=''){
 const photo=getPhoto(id);
 return photo?'<img class="'+cls+'" src="'+esc(photo[0])+'" alt="" decoding="async">':'<span class="photo-placeholder">'+icon('pin')+'</span>';
}
document.addEventListener('error',event=>{
 const el=event.target;
 if(!(el instanceof HTMLImageElement)||el.id==='largePhoto')return;
 const p=document.createElement('span');
 p.className='photo-placeholder';
 p.innerHTML=icon('pin');
 el.replaceWith(p);
},true);
const chipScroll = $('chips');
$('earlier').onclick=()=>chipScroll.scrollBy({left:250,behavior:'smooth'});
$('later').onclick=()=>chipScroll.scrollBy({left:-250,behavior:'smooth'});
$('allDays').onclick=()=>setDay(0);
function groupStays(list){
 const stays=[];
 for(const day of list){
  const stay=stays.at(-1);
  if(stay?.place===day.place&&stay.days.at(-1).n===day.n-1)stay.days.push(day);
  else stays.push({place:day.place,days:[day]});
 }
 return stays;
}
const staysByStart=new Map(groupStays(days).map(stay=>[stay.days[0].n,stay]));
const stayRange=stay=>dateLabel(stay.days[0])+'–'+dateLabel(stay.days.at(-1));
function saveView(){
 const {country,day,stay,pin,tab}=state;
 tripStore.write('view','current',{country,day,stay:stay?.days[0].n||0,pin,tab,page:'trip'});
}
function renderControls(){
 const options=[['all',''],['cn','🇨🇳'],['vn','🇻🇳']];
 $('countries').innerHTML=options.map(([key,flag])=>'<button class="country-btn '+(state.country===key?'active':'')+'" data-country="'+key+'" aria-pressed="'+(state.country===key)+'">'+(flag?'<span>'+flag+'</span>':'')+countryNames[key]+'</button>').join('');
 const oldScroll=chipScroll.scrollLeft;
 const stays=[...staysByStart.values()].filter(stay=>stay.days.some(dayInCountry));
 chipScroll.innerHTML=stays.map(stay=>{
  const name=places[stay.place][0];
  const focused=state.stay===stay;
  const active=focused||stay.days.some(d=>d.n===state.day);
  const chips=stay.days.filter(dayInCountry).map(d=>{
   const entries=holidaysFor(d);
   const occasions=entries.map(([code,label])=>countryNames[code]+' – '+label);
   const marks=[...new Set(entries.map(([code])=>code))].map(holidayBadge).join('');
   const open=dayPlan(d).open;
   const labels=[d.title,...(open?[openDayLabel]:[]),...occasions];
   return '<button class="chip'+(d.n===state.day?' active':'')+(open?' day-open':'')+'" aria-pressed="'+(d.n===state.day)+'" data-day="'+d.n+'" aria-label="'+esc([dateLong(d),name,...labels].join(' · '))+'" title="'+esc(labels.join(' · '))+'"><bdi>'+dateLabel(d)+'</bdi>'+(open?'<span class="day-open-dot" aria-hidden="true"></span>':'')+marks+'</button>';
  }).join('');
  const label=name+' · '+stayRange(stay);
  return '<div class="stay-group '+district(stay.place)+(active?' selected':'')+'" role="group" aria-label="'+esc(label)+'"><button type="button" class="stay-name" data-stay="'+stay.days[0].n+'" aria-label="'+esc('מיקוד בשהות '+label)+'" aria-pressed="'+focused+'" title="מיקוד במקבץ">'+esc(name)+icon('focus')+'</button><div class="stay-days">'+chips+'</div></div>';
 }).join('');
 chipScroll.scrollLeft=oldScroll;
 const showAll=!state.day&&!state.stay;
 $('allDays').classList.toggle('active',showAll);
 $('allDays').setAttribute('aria-pressed',showAll);
}
function setDay(n, gotoMap=false){
 state.day=n;
 state.stay=null;
 if(n&&!matchDay(days[n-1]))state.country='all';
 state.pin=null;
 if(gotoMap)setTab('map',false);
 render();
 chipScroll.querySelector('.active')?.scrollIntoView({block:'nearest',inline:'nearest'});
 fitMap();
 saveView();
}
function setStay(start){
 const stay=staysByStart.get(start);
 if(!stay)return;
 if(!stay.days.every(dayInCountry))state.country='all';
 state.day=0;
 state.stay=stay;
 state.pin=null;
 setTab('map',false);
 render();
 const control=chipScroll.querySelector('[data-stay="'+start+'"]');
 control?.focus({preventScroll:true});
 control?.scrollIntoView({block:'nearest',inline:'nearest'});
 fitMap();
 saveView();
}
function setTab(tab,refresh=true){
 state.tab=tab;
 document.body.dataset.view=tab;
 ['map','route','travel'].forEach(name=>$(name+'Panel').hidden=(name!==tab));
 document.querySelectorAll('[data-tab]').forEach(el=>{
  el.classList.toggle('active',el.dataset.tab===tab);
  el.setAttribute('aria-pressed',el.dataset.tab===tab);
 });
 if(refresh){render();if(tab==='map')fitMap();saveView();}
}
function selectPin(id,center=false){
 if(!places[id])return;
 state.pin=id;
 renderSide();
 if(center) {const pos=places[id]; view.z=Math.max(view.z,6); centerMap(...project(pos[3],pos[2])); }
 schedule();
 saveView();
}
function stopDates(id){
 const visit=days.filter(d=>d.place===id||d.pins.includes(id)||extra[id]?.day===d.n);
 const groups=[];
 visit.forEach(d=>{
  const last=groups.at(-1);
  if(last&&last[1].n+1===d.n)last[1]=d;
  else groups.push([d,d]);
 });
 return groups.map(([a,b])=>a===b?dateLabel(a):dateLabel(a)+'–'+dateLabel(b)).join(' · ');
}
function transferCard(t,d,i,showDate){
 const [type,from,to,,,note]=t;
 const item=details[transferKey(d,t)]||{};
 const status=item.status || initialTransferStatus(d.n,type);
 const times=[item.departure?'יציאה '+item.departure:'',item.arrival?'הגעה '+item.arrival:''].filter(Boolean).join(' · ');
 const path=routeGeometry[d.n+'-'+i];
 const modeName=type==='ground'&&path?.some(([mode])=>mode==='ferry')?'נסיעה בכביש ומעבורת':type==='train'&&d.n!==9?'רכבת מהירה':transferNames[type];
 const lines=[showDate?dateLabel(d)+' · '+modeName:modeName,item.operator,item.number,times,item.departurePoint,item.arrivalPoint,item.reference?'הזמנה '+item.reference:'',item.note||note].filter(Boolean);
 return '<article class="transfer"><span class="transfer-icon" style="--transfer-color:'+routeModes[type].color+'">'+icon(type)+'</span><div class="transfer-text"><strong>'+esc(from)+'<span class="route-arrow" aria-label=" אל ">←</span>'+esc(to)+'</strong><p>'+lines.map(v=>'<bdi>'+esc(v)+'</bdi>').join(' · ')+'</p><p><span class="status-tag">'+esc(status)+'</span></p></div><button class="iconbtn" data-transfer="'+d.n+'-'+i+'" aria-label="עריכת פרטי מעבר">'+icon('edit')+'</button></article>';
}
const initialTransferStatus=(n,type)=>n===23&&type==='flight'?'טרם הוזמנה':'טרם אומת';
function placeSource(id){
 const link=placeLinks[id];
 return link?'<p class="place-source">'+esc(link[2])+' <a href="'+esc(link[1])+'" target="_blank" rel="noopener">'+esc(link[0])+'</a></p>':'';
}
function renderSide(){
 const day=state.day?days[state.day-1]:null;
 const stay=state.stay;
 const pin=state.pin&&places[state.pin];
 const title=day?dateLong(day):pin?pin[0]:stay?places[stay.place][0]:'תחנות במסלול';
 let content,sub;
 const destination=stay?.place||(!day&&baseStops.includes(state.pin)?state.pin:null);
 if(destination&&(!pin||state.pin===destination)){
  const visitDays=filteredDays().filter(d=>d.place===destination);
  const ranges=groupStays(visitDays).map(stayRange);
  sub=ranges.join(' · ')+' · '+visitDays.length+' ימים';
  content='<div class="destination-days">'+visitDays.map(d=>
   '<section class="destination-day" data-visit-day="'+d.n+'"><button class="destination-day-title" data-day="'+d.n+'">'+
   '<bdi>'+dateLabel(d)+'</bdi> <span>'+esc(d.title)+'</span></button>'+holidayDetails(d,true)+
   destinationPinsForDay(d).map(id=>stopRow(id,false)).join('')+
   (dayPlan(d).description?'<p class="day-description" dir="auto">'+esc(dayPlan(d).description)+'</p>':'')+dayPlanControls(d)+'</section>').join('')+'</div>';
 }else if(pin){
  const id=state.pin;
  const entries=filteredDays().filter(d=>d.place===id||d.pins.includes(id)||extra[id]?.day===d.n);
  const img=getPhoto(id)?'<button class="selected-thumb" data-photo="'+id+'" aria-label="הגדלת תמונה">'+snippet(id)+'<span class="expand">'+icon('expand')+'</span></button>':'';
  sub=pin[1]||countryNames[pin[4]];
  content='<div class="selection">'+img+'<h3>'+esc(pin[0])+'</h3>'+placeSource(id)+(extra[id]?.note?'<p>'+esc(extra[id].note)+'</p>':'')+'<div class="detail-days">'+entries.map(d=>'<button class="detail-day" data-day="'+d.n+'"><bdi>'+dateLabel(d)+'</bdi> · '+esc(d.title)+'</button>').join('')+'</div>'+(extra[id]?'<button class="btn outline" data-editpin="'+id+'">'+icon('edit')+' עריכת מקום</button>':'')+'<button class="btn outline" data-clear>חזרה לתחנות</button></div>';
 }else if(day){
  sub='יום '+day.n+' מתוך 45 · '+places[day.place][0];
  const list=shownPins();
  content='<div class="selection"><h3>'+esc(day.title)+'</h3><p class="day-description" dir="auto">'+esc(dayDescription(day))+'</p>'+day.pins.map(placeSource).join('')+(transfers[day.n]||[]).map((t,i)=>transferCard(t,day,i,false)).join('')+'</div><div class="summary-group">'+list.map(id=>stopRow(id,false)).join('')+'</div>';
 }else{
  const all=shownPins();
  sub=all.length+' מקומות · '+(state.country==='all'?'סין ווייטנאם':countryNames[state.country]);
  content=['cn','vn'].filter(code=>state.country==='all'||state.country===code).map(code=>'<section class="summary-group"><p class="group-label"><i style="--pin:'+colors[code]+'"></i>'+countryNames[code]+'</p>'+all.filter(id=>district(id)===code).map(id=>stopRow(id)).join('')+'</section>').join('');
 }
 $('side').innerHTML='<div class="side-head"><h2>'+esc(title)+'</h2><p>'+esc(sub)+'</p></div><div class="side-body">'+(day?holidayDetails(day)+dayPlanControls(day):'')+content+'</div>';
}
function stopRow(id,showDates=true){
 const place=places[id], photo=getPhoto(id);
 const meta=showDates?stopDates(id)||place[1]||'מקום שהוספתם':'';
 return '<div class="stop-row"><button class="stop-thumb" '+(photo?'data-photo':'data-stop')+'="'+id+'" aria-label="'+esc((photo?'הגדלת תמונה של ':'הצגת ')+place[0])+'">'+snippet(id)+'</button><button class="stop-body" data-stop="'+id+'"><strong><bdi class="pin-index" style="--pin:'+colors[place[4]]+'">'+destinationIndexes.get(id)+'</bdi><span>'+esc(place[0])+'</span></strong>'+(meta?'<small><bdi>'+esc(meta)+'</bdi></small>':'')+'</button><button class="iconbtn" data-stop="'+id+'" aria-label="'+esc('הצגת '+place[0]+' במפה')+'">'+icon('pin')+'</button></div>';
}
function renderRoute(){
 const filtered=filteredDays();
 $('routePanel').innerHTML='<h2>לוח המסלול</h2><p>'+filtered.length+' ימי טיול בתצוגה</p><div class="timeline">'+filtered.map(d=>'<article class="day-card"><div class="meta"><bdi>'+dateLabel(d)+'</bdi> · יום '+d.n+' · '+esc(places[d.place][0])+'</div><h3>'+esc(d.title)+'</h3>'+holidayDetails(d,true)+'<p class="day-description" dir="auto">'+esc(dayDescription(d))+'</p>'+dayPlanControls(d)+'<button class="btn outline" data-mapday="'+d.n+'">'+icon('map')+' הצגה במפה</button></article>').join('')+'</div>';
}
function renderSections(){
 renderRoute();
 const rows=transferList();
 $('travelPanel').innerHTML='<h2>טיסות ומעברים</h2><p>בחרו בעיפרון כדי להזין שעות מקומיות, פרטי נסיעה וסטטוס הזמנה.</p>'+(rows.length?'<div class="travel-list">'+rows.map(({t,d,i})=>transferCard(t,d,i,true)).join('')+'</div>':'<p class="empty">אין טיסות או מעברים מתוכננים ביום הזה.</p>');
}
function render(){
 renderControls();
 renderSide();
 renderSections();
 $('mapTitle').textContent=state.day?('יום '+state.day+' · '+dateLabel(days[state.day-1])):state.stay?places[state.stay.place][0]:(state.country==='all'?'מפת המסלול':'מפת המסלול · '+countryNames[state.country]);
 renderPins();
 schedule();
}
$('notes').querySelector('ul').innerHTML=notes.map(note=>'<li>'+esc(note)+'</li>').join('');

let activePhoto;
function openPhoto(id){
 const item=getPhoto(id);
 if(!item)return;
 activePhoto=id;
 const dlg=$('photoDialog'), image=$('largePhoto');
 dlg.querySelector('h2').textContent=places[id][0];
 const parent=places[id][6];
 $('photoSubtitle').textContent=parent&&!photoData[id]&&!extra[id]?.image?
  'תמונה מהאזור · '+places[parent][0]:places[id][1]||countryNames[district(id)];
 image.alt=places[id][0];
 image.onerror=()=>{if(item[2]&&image.getAttribute('src')!==item[2])image.src=item[2];};
 image.src=item[0];
 $('photoSource').hidden=!item[1];
 if(item[1])$('photoSource').href=item[1];
 $('photoPrevious').disabled=$('photoNext').disabled=photoIds().length<2;
 if(!dlg.open)dlg.showModal();
}
function cyclePhoto(step){
 const ids=photoIds();
 if(ids.length)openPhoto(ids[(ids.indexOf(activePhoto)+step+ids.length)%ids.length]);
}
$('photoPrevious').onclick=()=>cyclePhoto(-1);
$('photoNext').onclick=()=>cyclePhoto(1);
$('photoDialog').addEventListener('keydown',e=>{
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();cyclePhoto(e.key==='ArrowLeft'?1:-1);}
});
document.querySelectorAll('dialog').forEach(dlg=>dlg.addEventListener('click',e=>{if(e.target===dlg)dlg.close();}));
const dayDialog=$('dayDialog');
let editedDay, dayEditorPanel;
function renderDayComments(){
 const {comments=[]}=dayPlan(editedDay);
 $('dayComments').innerHTML=comments.length?'<ul class="day-comment-list">'+comments.map(comment=>'<li dir="auto">'+esc(comment)+'</li>').join('')+'</ul>':'<p class="day-no-comments">אין תגובות עדיין.</p>';
}
function editDay(day,trigger){
 editedDay=day;
 dayEditorPanel=trigger.closest('#side, #routePanel');
 $('dayEditorTitle').textContent=dateLabel(day)+' · '+day.title;
 $('dayOpen').checked=Boolean(dayPlan(day).open);
 $('dayDescription').value=dayDescription(day);
 $('dayCommentForm').reset();
 renderDayComments();
 dayDialog.showModal();
}
async function updateDayPlan(day,mode,value){
 const key=dateKey(day);
 if(!await tripStore.write('days',key,value,mode))return false;
 const current=dayPlan(day);
 const change=mode==='comment'?{comments:[...(current.comments||[]),value]}:value;
 dayPlans[key]={...current,...change};
 const scrollTop=$('side').querySelector('.side-body')?.scrollTop||0;
 renderControls();
 renderSide();
 $('side').querySelector('.side-body').scrollTop=scrollTop;
 renderRoute();
 return true;
}
$('dayPlanForm').onsubmit=async e=>{
 e.preventDefault();
 const day=editedDay;
 const submit=e.currentTarget.querySelector('button[type="submit"]');
 if(submit.disabled)return;
 const description=$('dayDescription').value.trim();
 submit.disabled=true;
 const saved=await updateDayPlan(day,'details',{open:$('dayOpen').checked,description:description===day.description?null:description});
 submit.disabled=false;
 if(saved&&editedDay===day&&dayDialog.open)dayDialog.close();
 notify(saved?'פרטי היום נשמרו':'פרטי היום לא נשמרו. אפשר לנסות שוב.');
};
$('dayCommentForm').onsubmit=async e=>{
 e.preventDefault();
 const day=editedDay;
 const submit=e.currentTarget.querySelector('button[type="submit"]');
 if(submit.disabled)return;
 const input=$('dayComment');
 const comment=input.value.trim();
 if(!comment){input.value='';input.reportValidity();return;}
 submit.disabled=true;
 const saved=await updateDayPlan(day,'comment',comment);
 submit.disabled=false;
 if(editedDay!==day||!dayDialog.open)return;
 if(saved&&input.value.trim()===comment)input.value='';
 renderDayComments();
 if(!saved)$('dayComments').insertAdjacentHTML('beforeend','<p class="day-no-comments">התגובה לא נשמרה. אפשר לנסות שוב.</p>');
 input.focus();
};
dayDialog.addEventListener('close',()=>{
 dayEditorPanel?.querySelector('[data-editday="'+editedDay.n+'"]')?.focus({preventScroll:true});
});
let toastTick;
function notify(message, cancel=false){
 clearTimeout(toastTick);
 const el=$('toast');
 el.hidden=false;
 el.textContent=message;
 if(cancel){
  const btn=document.createElement('button');
  btn.textContent='ביטול';
  btn.onclick=()=>setPlacement(false);
  el.append(btn);
 }else toastTick=setTimeout(()=>el.hidden=true,3900);
}
const field=(label,name,value='',type='text',attrs='')=>'<label class="field">'+label+'<input name="'+name+'" type="'+type+'" value="'+esc(value)+'" '+attrs+'></label>';
const textArea=(label,name,value='')=>'<label class="field">'+label+'<textarea name="'+name+'" maxlength="450">'+esc(value)+'</textarea></label>';
const selectField=(label,name,options,value)=>'<label class="field">'+label+'<select name="'+name+'">'+options.map(([key,title])=>'<option value="'+esc(key)+'" '+(String(key)===String(value)?'selected':'')+'>'+esc(title)+'</option>').join('')+'</select></label>';
let editing;
function editTransfer(key){
 const [n,i]=key.split('-').map(Number);
 const leg=transfers[n][i];
 const [type,from,to,,,note]=leg;
 const storageKey=transferKey(days[n-1],leg);
 const v=details[storageKey]||{};
 editing={type:'transfer',key:storageKey};
 $('editTitle').textContent='עריכת פרטי מעבר';
 $('deletePin').hidden=true;
 $('editFields').innerHTML='<p class="modal-desc">'+esc(from)+' ← '+esc(to)+' · '+dateLabel(days[n-1])+'</p>'+
 '<div class="field-line">'+field('חברה / מפעיל','operator',v.operator,'text','maxlength="90"')+field('מספר טיסה / רכבת','number',v.number,'text','maxlength="65"')+'</div>'+
 '<div class="field-line">'+field('יציאה · זמן מקומי','departure',v.departure,'datetime-local')+field('הגעה · זמן מקומי','arrival',v.arrival,'datetime-local')+'</div>'+
 '<div class="field-line">'+field('נמל תעופה / תחנת מוצא','departurePoint',v.departurePoint,'text','maxlength="120"')+field('נמל תעופה / תחנת יעד','arrivalPoint',v.arrivalPoint,'text','maxlength="120"')+'</div>'+
 '<div class="field-line">'+selectField('סטטוס','status',[['טרם אומת','טרם אומת'],['טרם הוזמנה','טרם הוזמנה'],['הוזמן','הוזמן'],['ממתין לאישור','ממתין לאישור']],v.status||initialTransferStatus(n,type))+field('מספר הזמנה','reference',v.reference,'text','maxlength="80"')+'</div>'+
 textArea('הערות','note',v.note||note);
 $('editDialog').showModal();
}
function editPin(id=null,coords=null){
 const v=extra[id], p=v?.place;
 const [lat,lon]=coords||[p?.[2]??'',p?.[3]??''];
 editing={type:'pin',id};
 $('editTitle').textContent=id?'עריכת מקום':'הוספת מקום למפה';
 $('deletePin').hidden=!id;
 const list=[[0,'ללא יום מסוים'],...days.map(d=>[d.n,dateLabel(d)+' · '+places[d.place][0]])];
 const defaultDay=state.day||state.stay?.days[0].n||0;
 $('editFields').innerHTML=field('שם המקום','name',p?.[0],'text','required maxlength="70"')+
 '<div class="field-line">'+selectField('מדינה','country',[['cn','סין'],['vn','וייטנאם']],p?.[4]||(defaultDay?district(days[defaultDay-1].place):state.country==='vn'?'vn':'cn'))+selectField('יום בטיול','day',list,v?.day??defaultDay)+'</div>'+
 '<div class="field-line">'+field('קו רוחב','lat',lat,'number','required step="any" min="-85" max="85"')+field('קו אורך','lon',lon,'number','required step="any" min="-180" max="180"')+'</div>'+
 field('קישור לתמונה (אופציונלי)','image',v?.image,'url','placeholder="https://…" maxlength="4096"')+textArea('הערות או פעילות','note',v?.note);
 $('editDialog').showModal();
}
let savingEdit=false;
$('editor').onsubmit=async e=>{
 e.preventDefault();
 if(savingEdit)return;
 const v=Object.fromEntries([...new FormData(e.currentTarget)].map(([k,value])=>[k,value.trim()]));
 const edit=editing;
 const isPin=edit.type==='pin';
 if(isPin){
  if(!v.name){e.currentTarget.elements.name.focus();return}
  if(v.image&&!/^https?:\/\//i.test(v.image)){e.currentTarget.elements.image.setCustomValidity('הקישור צריך להתחיל ב־https:// או http://');e.currentTarget.elements.image.reportValidity();e.currentTarget.elements.image.oninput=event=>event.target.setCustomValidity('');return}
 }
 const key=isPin?(edit.id||'p'+crypto.randomUUID().replaceAll('-','')):edit.key;
 const item=isPin?{place:[v.name,'',Number(v.lat),Number(v.lon),v.country],day:Number(v.day),image:v.image,note:v.note}:v;
 savingEdit=true;
 const saved=await tripStore.write(isPin?'pins':'transfers',key,item);
 savingEdit=false;
 if(!saved){notify('השינויים לא נשמרו. אפשר לנסות שוב.');return;}
 if(isPin){
  extra[key]=item;
  places[key]=item.place;
  destinationIndexes=buildDestinationIndexes();
  state.country='all';
  if(!state.stay||!dayInStay(item.day)){
   state.stay=null;
   state.day=item.day;
  }
  state.pin=key;
  setTab('map',false);
  saveView();
 }else details[key]=item;
 if(editing===edit)$('editDialog').close();
 render();
 if(isPin)fitMap();
 notify('השינויים נשמרו');
};
$('deletePin').onclick=async()=>{
 if(savingEdit)return;
 const edit=editing, id=edit.id;
 savingEdit=true;
 const saved=await tripStore.write('pins',id,null);
 savingEdit=false;
 if(!saved){notify('המקום לא הוסר. אפשר לנסות שוב.');return;}
 delete extra[id];
 delete places[id];
 destinationIndexes=buildDestinationIndexes();
 if(state.pin===id)state.pin=null;
 if(editing===edit)$('editDialog').close();
 render();
 fitMap();
 saveView();
 notify('המקום הוסר');
};
function setPlacement(value){
 state.placement=value;
 $('map').classList.toggle('placing',value);
 if(value)notify('לחצו על המיקום הרצוי במפה כדי להוסיף סיכה.',true);
 else $('toast').hidden=true;
}
$('addPin').onclick=()=>{
 if(state.tab!=='map')setTab('map');
 setPlacement(!state.placement);
};
document.addEventListener('click', e=>{
 const b=e.target.closest('button');
 if(!b)return;
 const {tab,country,stay,day,mapday,stop,photo,transfer,editpin,editday}=b.dataset;
 if(tab)setTab(tab);
 if(country){state.country=country;state.day=0;state.stay=null;state.pin=null;render();chipScroll.scrollLeft=0;fitMap();saveView();}
 if(stay)setStay(Number(stay));
 if(day)setDay(Number(day));
 if(mapday)setDay(Number(mapday),true);
 if(stop)selectPin(stop,!b.closest('#pins'));
 if(photo)openPhoto(photo);
 if(transfer)editTransfer(transfer);
 if(editpin)editPin(editpin);
 if(editday)editDay(days[Number(editday)-1],b);
 if(b.hasAttribute('data-clear')){state.pin=null;renderSide();schedule();saveView();}
 if(b.hasAttribute('data-close'))b.closest('dialog').close();
});

const initialTab=window.location.hash.slice(1);
if(['all','cn','vn'].includes(savedView.country))state.country=savedView.country;
if(days[savedView.day-1])state.day=savedView.day;
state.stay=state.day?null:staysByStart.get(savedView.stay)||null;
if(savedView.pin&&Object.hasOwn(places,savedView.pin))state.pin=savedView.pin;
if(['map','route','travel'].includes(initialTab)){
 setTab(initialTab,false);
 saveView();
}else{
 if(['route','travel'].includes(savedView.tab))setTab(savedView.tab,false);
 if(savedView.page&&savedView.page!=='trip')saveView();
}
