'use strict';

(() => {
 const appPage=document.currentScript.hasAttribute('data-start-app');
 const fileMode=location.protocol==='file:';
 const keys={
  pins:'eastbound-pins-v1', transfers:'eastbound-logistics-v2', days:'eastbound-day-plans-v1',
  tasks:'eastbound-trip-task-calendar-2027', view:'eastbound-view-v1', expenses:'eastbound-expenses-v1'
 };
 function read(key,fallback={}){
  try{return JSON.parse(localStorage.getItem(key))??fallback;}catch{return fallback;}
 }
 const legacy=Object.fromEntries(Object.entries(keys).map(([group,key])=>[group,read(key)]));
 if(appPage&&!read(keys.transfers,null)){
  const previous=read('eastbound-logistics-v1');
  for(const n of [1,4,45]){
   if(!previous[n+'-0'])continue;
   const [mode,,,from,to]=transfers[n][0];
   const date=days[n-1].date.toISOString().slice(0,10);
   legacy.transfers[[date,mode,from||'il',to||'il'].join(':')]=previous[n+'-0'];
  }
 }

 function reportUnavailable(){
  const status=document.getElementById('databaseStatus');
  status.hidden=false;
  status.textContent='החיבור למסד הנתונים נכשל. רעננו את הדף לאחר שהשרת המקומי זמין.';
 }
 async function request(method,payload){
  const body=payload===undefined?undefined:JSON.stringify(payload);
  const response=await fetch('/api/state',{
   method, body, headers:body?{'Content-Type':'application/json'}:undefined,
   signal:AbortSignal.timeout(6000), keepalive:Boolean(body&&body.length<14000)
  });
  if(!response.ok)throw new Error('Trip database returned '+response.status);
  return response.json();
 }
 const {view,...browserEdits}=legacy;
 const hasBrowserEdits=Object.values(browserEdits).some(entries=>Object.keys(entries).length);
 let data=structuredClone(legacy), available=fileMode, pending=Promise.resolve(true);
 const ready=fileMode?Promise.resolve():request(hasBrowserEdits?'POST':'GET',hasBrowserEdits?browserEdits:undefined)
  .then(snapshot=>{data=snapshot;available=true;}).catch(reportUnavailable);

 function write(group,key,value,mode='set'){
  if(fileMode){
   const entries=read(keys[group],legacy[group]);
   if(mode==='details')entries[key]={...entries[key],...value};
   else if(mode==='comment')entries[key]={...entries[key],comments:[...(entries[key]?.comments||[]),value]};
   else if(value===null)delete entries[key];
   else entries[key]=value;
   try{localStorage.setItem(keys[group],JSON.stringify(entries));return Promise.resolve(true);}catch{return Promise.resolve(false);}
  }
  if(!available)return Promise.resolve(false);
  pending=pending.then(()=>request('PATCH',{group,key,value,mode})).then(()=>{
   document.getElementById('databaseStatus').hidden=true;
   return true;
  }).catch(()=>{
   reportUnavailable();
   return false;
  });
  return pending;
 }

 window.tripStore={ready, read:group=>data[group], write};
 document.addEventListener('click',event=>{
  const link=event.target.closest('a');
  if(fileMode||!link||event.defaultPrevented||event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||link.target||link.hasAttribute('download'))return;
  const target=new URL(link.href,location.href);
  if(target.origin!==location.origin||target.pathname===location.pathname||!['/index.html','/china-vietnam-task-calendar.html','/expenses.html'].includes(target.pathname))return;
  event.preventDefault();
  pending.then(()=>location.assign(target.href));
 });

 if(appPage)ready.then(async()=>{
  for(const src of ['app.js?v=13','map.js?v=10']){
   await new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.src=src;
    script.onload=resolve;
    script.onerror=reject;
    document.head.append(script);
   });
  }
 }).catch(reportUnavailable);
})();
