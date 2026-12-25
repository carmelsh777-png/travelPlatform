'use strict';

tripStore.ready.then(()=>{
 const {currencies,people,splits,parseMoney,ofirShare,totals}=expenseModel;
 const $=id=>document.getElementById(id);
 const form=$('expenseForm'), fields=form.elements, filter=$('expenseFilter');
 const expenses=tripStore.read('expenses')||{};
 const views=tripStore.read('view');
 const currencyNames={ILS:'שקל',CNY:'יואן',VND:'דונג',USD:'דולר',EUR:'אירו'};
 const formatters=Object.fromEntries(Object.entries(currencies).map(([code,digits])=>[code,new Intl.NumberFormat('he-IL',{
  style:'currency',currency:code,currencyDisplay:'code',minimumFractionDigits:digits,maximumFractionDigits:digits
 })]));
 const money=(amount,code)=>formatters[code].format(amount/10**currencies[code]);
 const price=(amount,code)=>'<bdi>'+money(amount,code)+'</bdi>';
 const escape=text=>text.replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[ch]);
 const labels=['הוצאות כלליות',...days.map(({date,title})=>date.getUTCDate()+'/'+(date.getUTCMonth()+1)+' · '+title)];
 let editingId=null, draftId=null, busy=false, toastTimer;

 labels.forEach((label,day)=>{
  filter.add(new Option(label,String(day)));
  fields.day.add(new Option(label,String(day)));
 });
 Object.entries(splits).forEach(([value,label])=>fields.split.add(new Option(label,value)));
 const initialFilter=String(views.expenseDay??'all');
 if([...filter.options].some(option=>option.value===initialFilter))filter.value=initialFilter;

 function message(text){
  clearTimeout(toastTimer);
  $('expenseToast').textContent=text;
  $('expenseToast').hidden=false;
  toastTimer=setTimeout(()=>{$('expenseToast').hidden=true;},3800);
 }

 function renderTotals(items){
  $('expenseTotals').innerHTML=[...totals(items)].sort(([a],[b])=>a.localeCompare(b)).map(([code,total])=>{
   const delta=total.paid.ofir-total.share.ofir;
   const balance=delta===0?'אין יתרה להעברה':(delta>0?'כרמל לאופיר':'אופיר לכרמל')+' · '+price(Math.abs(delta),code);
   return '<article class="expense-total"><h2>סה״כ ב'+currencyNames[code]+'</h2><bdi class="total-amount">'+money(total.amount,code)+'</bdi><dl>'+
    Object.entries(people).map(([id,name])=>'<div><dt>'+name+'</dt><dd>שולם בפועל '+price(total.paid[id],code)+'</dd><dd>חלק בהוצאות '+price(total.share[id],code)+'</dd></div>').join('')+
    '</dl><p class="expense-balance">'+balance+'</p></article>';
  }).join('');
 }

 function render(){
  const grouped=new Map();
  const visible=Object.entries(expenses).filter(([,item])=>filter.value==='all'||String(item.day)===filter.value);
  for(const entry of visible){
   const day=entry[1].day;
   if(!grouped.has(day))grouped.set(day,[]);
   grouped.get(day).push(entry);
  }
  renderTotals(visible.map(([,item])=>item));
  $('expenseGroups').innerHTML=visible.length?[...grouped].sort(([a],[b])=>a-b).map(([day,entries])=>{
   const subtotals=[...totals(entries.map(([,item])=>item))].map(([code,total])=>price(total.amount,code)).join(' · ');
   return '<section class="expense-group"><h3><span>'+escape(labels[day])+'</span><small>'+subtotals+'</small></h3>'+
    entries.map(([id,{title,amount,currency,payer,ofir,split}])=>'<article class="expense-row"><div><strong dir="auto">'+escape(title)+'</strong><p>שולם על ידי '+people[payer]+' · '+splits[split]+'</p><p>אופיר '+price(ofir,currency)+' · כרמל '+price(amount-ofir,currency)+'</p></div>'+price(amount,currency)+
     '<div class="expense-row-actions"><button type="button" data-edit="'+id+'">עריכה</button><button class="danger" type="button" data-remove="'+id+'">מחיקה</button></div></article>').join('')+'</section>';
  }).join(''):'<p class="expense-empty">'+(filter.value==='all'?'עדיין אין הוצאות.':'אין הוצאות בסינון שנבחר.')+'</p>';
 }

 function updateSplit(){
  const custom=fields.split.value==='custom', currency=fields.currency.value;
  $('customExpenseShare').hidden=!custom;
  fields.ofir.disabled=!custom;
  fields.ofir.required=custom;
  fields.amount.inputMode=fields.ofir.inputMode=currencies[currency]?'decimal':'numeric';
  const amount=parseMoney(fields.amount.value,currency);
  const share=ofirShare(amount,fields.split.value,parseMoney(fields.ofir.value,currency));
  $('expensePreview').textContent=amount>0&&Number.isFinite(share)?'אופיר '+money(share,currency)+' · כרמל '+money(amount-share,currency):'';
 }

 function resetEditor(){
  editingId=draftId=null;
  form.reset();
  fields.day.value=filter.value==='all'?'0':filter.value;
  $('expenseFormTitle').textContent=$('saveExpense').textContent='הוספת הוצאה';
  $('cancelExpense').hidden=true;
  updateSplit();
 }

 function edit(id){
  const {title,day,amount,currency,payer,split,ofir}=expenses[id];
  editingId=id;
  draftId=null;
  const decimals=10**currencies[currency];
  for(const [key,value] of Object.entries({title,day,amount:amount/decimals,currency,payer,split,ofir:split==='custom'?ofir/decimals:''}))fields[key].value=String(value);
  $('expenseFormTitle').textContent='עריכת הוצאה';
  $('saveExpense').textContent='שמירת שינויים';
  $('cancelExpense').hidden=false;
  updateSplit();
  fields.title.focus();
 }

 function setFilter(value){
  filter.value=value;
  tripStore.write('view','expenseDay',value==='all'?value:Number(value));
  render();
 }

 form.addEventListener('input',updateSplit);
 form.addEventListener('change',updateSplit);
 form.addEventListener('submit',async event=>{
  event.preventDefault();
  if(busy)return;
  const {title,day,currency,payer,split}=Object.fromEntries(new FormData(form));
  const amount=parseMoney(fields.amount.value,currency);
  const ofir=ofirShare(amount,split,parseMoney(fields.ofir.value,currency));
  if(!title.trim()){message('יש להזין תיאור להוצאה.');fields.title.focus();return;}
  if(!(amount>0)){message(currencies[currency]?'יש להזין סכום חיובי עם עד שתי ספרות אחרי הנקודה.':'יש להזין סכום שלם וחיובי.');fields.amount.focus();return;}
  if(!Number.isFinite(ofir)){message('החלק של אופיר צריך להיות בין אפס לסכום ההוצאה.');fields.ofir.focus();return;}
  const id=editingId||(draftId||=('e'+crypto.randomUUID().replaceAll('-','')));
  const item={title:title.trim(),day:Number(day),amount,currency,payer,split,ofir};
  busy=$('expenseFields').disabled=true;
  const saved=await tripStore.write('expenses',id,item);
  busy=$('expenseFields').disabled=false;
  if(!saved){message('ההוצאה לא נשמרה. אפשר לנסות שוב.');return;}
  expenses[id]=item;
  if(filter.value!=='all'&&filter.value!==day)setFilter(day);
  else render();
  resetEditor();
  message('ההוצאה נשמרה.');
  fields.title.focus();
 });

 $('cancelExpense').onclick=resetEditor;
 filter.onchange=()=>{
  setFilter(filter.value);
  if(!editingId&&!fields.title.value&&!fields.amount.value)fields.day.value=filter.value==='all'?'0':filter.value;
 };
 $('expenseGroups').onclick=async event=>{
  const button=event.target.closest('button');
  if(!button||busy)return;
  if(button.dataset.edit){edit(button.dataset.edit);return;}
  const id=button.dataset.remove;
  if(!id||!window.confirm('למחוק את ההוצאה ״'+expenses[id].title+'״?'))return;
  busy=button.disabled=true;
  const saved=await tripStore.write('expenses',id,null);
  busy=button.disabled=false;
  if(!saved){message('ההוצאה לא נמחקה. אפשר לנסות שוב.');return;}
  delete expenses[id];
  if(editingId===id)resetEditor();
  render();
  message('ההוצאה נמחקה.');
 };

 const previous=views.current||{country:'all',day:0,stay:0,pin:null,tab:'map'};
 if(previous.page!=='expenses')tripStore.write('view','current',{...previous,page:'expenses'});
 resetEditor();
 render();
 filter.disabled=$('expenseFields').disabled=false;
});
