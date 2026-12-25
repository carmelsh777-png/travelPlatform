'use strict';

const expenseModel=(()=>{
 const currencies={ILS:2,CNY:2,VND:0,USD:2,EUR:2};
 const people={ofir:'אופיר',carmel:'כרמל'};
 const splits={equal:'חצי־חצי',ofir:'אופיר בלבד',carmel:'כרמל בלבד',custom:'חלוקה לפי סכום'};
 const maxAmount=9999999999;

 function parseMoney(input,currency){
  if(!Object.hasOwn(currencies,currency))return NaN;
  const digits=currencies[currency];
  const text=input.trim();
  if(!(digits?/^\d+(?:\.\d{1,2})?$/:/^\d+$/).test(text))return NaN;
  const [whole,fraction='']=text.split('.');
  const amount=Number(whole)*10**digits+Number(fraction.padEnd(digits,'0'));
  return Number.isSafeInteger(amount)&&amount>=0&&amount<=maxAmount?amount:NaN;
 }

 function ofirShare(amount,split,custom){
  if(split==='equal')return Math.ceil(amount/2);
  if(split==='ofir')return amount;
  if(split==='carmel')return 0;
  if(split==='custom'&&Number.isSafeInteger(custom)&&custom>=0&&custom<=amount)return custom;
  return NaN;
 }

 function totals(expenses){
  const result=new Map();
  for(const {currency,amount,payer,ofir} of expenses){
   const total=result.get(currency)||{amount:0,paid:{ofir:0,carmel:0},share:{ofir:0,carmel:0}};
   total.amount+=amount;
   total.paid[payer]+=amount;
   total.share.ofir+=ofir;
   total.share.carmel+=amount-ofir;
   result.set(currency,total);
  }
  return result;
 }

 return {currencies,people,splits,maxAmount,parseMoney,ofirShare,totals};
})();

if(typeof module==='object')module.exports=expenseModel;
