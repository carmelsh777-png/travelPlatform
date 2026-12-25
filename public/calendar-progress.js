'use strict';

tripStore.ready.then(()=>{
 const checks=Array.from(document.querySelectorAll('input[data-id]'));
 const states=tripStore.read('tasks');
 const links=new Map(Array.from(document.querySelectorAll('[data-link]'),link=>[link.dataset.link,link]));
 const progress=document.getElementById('progress');
 function paint(box){
  box.closest('.task').classList.toggle('done',box.checked);
  links.get(box.dataset.id).classList.toggle('done',box.checked);
 }
 function updateProgress(){
  progress.textContent=checks.filter(box=>box.checked).length+' מתוך '+checks.length+' משימות הושלמו';
 }
 for(const box of checks){
  const date=box.dataset.id;
  box.checked=Boolean(states[date]);
  box.disabled=false;
  paint(box);
  box.addEventListener('change',async()=>{
   const checked=box.checked;
   box.disabled=true;
   if(await tripStore.write('tasks',date,checked))states[date]=checked;
   else box.checked=Boolean(states[date]);
   box.disabled=false;
   paint(box);
   updateProgress();
  });
 }
 updateProgress();
 const previous=tripStore.read('view').current||{country:'all',day:0,stay:0,pin:null,tab:'map'};
 if(previous.page!=='calendar')tripStore.write('view','current',{...previous,page:'calendar'});
});
