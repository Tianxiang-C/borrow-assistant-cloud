// Explicit authorization is recognized from the current typed message only.
// Model output, history and screenshots can suggest changes but cannot authorize writes.
const normalize=s=>typeof s==="string"?s.trim().replace(/[，、；。！？!,;]+$/g,"").trim():"";
const ordinal=s=>({一:1,二:2,两:2,三:3,四:4,五:5,六:6,七:7,八:8,九:9,十:10})[s]||Number(s);
const allConfirm=/^(?:好[的吧]?[，, ]*)?(?:(?:都|全部|全都|两本|这[几两三四五六七八九十]本|以上|这些)(?:信息)?(?:都)?(?:对|正确|没问题|没有问题|确认无误|确认|可以(?:了)?|登记(?:吧|了)?|保存(?:吧)?|添加(?:吧)?|录入(?:吧)?|新增(?:吧)?)|(?:确认|登记|保存|添加|录入|新增)(?:全部|所有|以上|这些|两本)(?:信息|图书)?(?:吧)?|(?:都对|都没问题|其他都对|其他都没问题)[，, ]*(?:都|全部|两本)?(?:登记|保存|添加|录入)(?:吧)?)$/;
const singleConfirm=/^(?:好[的吧]?[，, ]*)?(?:确认(?:保存|新增|登记|借阅|修改|归还|续借|无误|以上信息)?|没问题(?:[，, ]*(?:登记|保存|添加|录入)(?:吧)?)?|正确|是的|对(?:的)?|可以(?:了)?|就这样(?:登记|保存|添加|录入)?(?:吧)?|(?:帮我)?(?:登记|保存|添加|录入|新增)(?:吧|一下|就好|即可)?|可以(?:保存|登记|添加|录入))$/;
const selected=/^(?:请|帮我)?(?:确认|登记|保存|添加|录入)第?\s*([一二两三四五六七八九十]|\d{1,2})\s*(?:本|条|项)?(?:吧)?$/;
const cancelAll=/^(?:先)?(?:取消(?:本次操作|确认|全部|所有|以上)?|都不要(?:了|登记|添加|保存)?|全部取消|算了|不用登记了)(?:吧)?$/;
const skipOne=/^(?:第?\s*([一二两三四五六七八九十]|\d{1,2})\s*(?:本|条|项))(?:先)?(?:不(?:要|用)(?:添加|加|登记|保存|录入)?|取消|去掉)(?:了|吧)?$/;
// Limit direct corrections to exact user-provided fields, not model-guessed values.
const patchField=/^(?:(?:第\s*([一二两三四五六七八九十]|\d{1,2})\s*(?:本|条|项)(?:的)?)[ ]*)?(作者|书名|题名|条码号|图书条码号|图书条码|条码|借阅日期|借书日期|应还日期|实际归还日期|归还日期|还书日期|可续借日期|续借日期|新应还日期)\s*(?:改成|改为|更正为|修改为|应该是|其实是|是|为|[:：])\s*(.+)$/;
const fields={"作者":"author","书名":"title","题名":"title","条码号":"barcode","图书条码号":"barcode","图书条码":"barcode","条码":"barcode","借阅日期":"loan_date","借书日期":"loan_date","应还日期":"due_date","还书日期":"due_date","归还日期":"returned_date","实际归还日期":"returned_date","新应还日期":"due_date","可续借日期":"renewal_date","续借日期":"renewal_date"};
function dateValue(s){
 const m=s.match(/^(\d{4})[-年/](\d{1,2})[-月/](\d{1,2})日?$/);
 if(!m)return null;
 const v=m[1]+"-"+m[2].padStart(2,"0")+"-"+m[3].padStart(2,"0");
 const d=new Date(v+"T00:00:00Z");
 return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===v?v:null;
}
function patchValue(field,value){
 let v=value.trim();
 if(!v||v.length>160||/[？?]/.test(v))return null;
 if(field.endsWith("_date"))return dateValue(v);
 if(field==="barcode")return /^[A-Za-z0-9][A-Za-z0-9._/-]{0,79}$/.test(v)?v:null;
 if(field==="title")v=v.replace(/^《(.+)》$/,"$1");
 // An exact correction cannot silently absorb a second instruction or a negation.
 if(/不要|不确定|可能|似乎|大概|或是|还是|应该吧|不对|确认|登记|保存|添加|录入/.test(v))return null;
 return v;
}
function scope(t,count){
 if(allConfirm.test(t)){const q=t.match(/(?:这)?([两二三四五六七八九十])本/);if(q&&ordinal(q[1])!==count)return null;return Array.from({length:count},(_,i)=>i);}
 const m=t.match(selected);if(m){const i=ordinal(m[1])-1;return i>=0&&i<count?[i]:null;}
 if(singleConfirm.test(t))return count===1?[0]:null;
 return undefined;
}
export function directIntent(text,pending,{allowAssent=true}={}){
 const t=normalize(text),n=pending.length;
 if(!n)return null;
 if(cancelAll.test(t))return {mode:"cancel",drafts:[],indices:[]};
 const skip=t.match(skipOne);
 if(skip){const i=ordinal(skip[1])-1;return i>=0&&i<n?{mode:"update",drafts:pending.filter((_,j)=>i!==j),indices:[]}:null;}
 const choice=scope(t,n);
 if(choice!==undefined){if(!allowAssent&&!/确认|登记|保存|添加|录入|新增|归还|续借|修改/.test(t))return null;return choice===null?{mode:"clarify",drafts:pending,indices:[]}:{mode:"commit",drafts:pending,indices:choice};}
 const pieces=t.split(/[，,；;。]/).map(normalize).filter(Boolean);
 const drafts=pending.map(a=>({...a}));const skipped=new Set();let changed=false,indices=null;
 for(let i=0;i<pieces.length;i++){
  const p=pieces[i],m=p.match(patchField),skipPart=p.match(skipOne);
  if(skipPart){const idx=ordinal(skipPart[1])-1;if(idx<0||idx>=n||indices!==null)return null;skipped.add(idx);changed=true;continue;}
  if(m){
   if(indices!==null)return null;
   const idx=m[1]?ordinal(m[1])-1:n===1?0:-1,field=fields[m[2]],v=patchValue(field,m[3]);
   if(idx<0||idx>=n||skipped.has(idx)||v===null||!["add","edit","renew","history","history_edit"].includes(drafts[idx].action)||drafts[idx].action==="renew"&&field!=="due_date")return null;
   drafts[idx][field]=v;changed=true;continue;
  }
  if(i===pieces.length-1&&changed){
   const remain=Array.from({length:n},(_,j)=>j).filter(j=>!skipped.has(j));
   const explicit=p.match(selected);
   const c=explicit?(()=>{const idx=remain.indexOf(ordinal(explicit[1])-1);return idx<0?null:[idx];})():/^(?:剩下|剩余|其他|其余)(?:的)?(?:都|全部)?(?:登记|保存|添加|录入)(?:吧)?$/.test(p)?remain.map((_,j)=>j):scope(p,remain.length);
   if(c!==undefined&&c!==null&&c.length){indices=c;continue;}
   if(/^(?:其他|其余)(?:都)?(?:对|没问题|正确)$/.test(p))continue;
  }
  if(changed&&/^(?:其他|其余)(?:都)?(?:对|没问题|正确)$/.test(p))continue;
  return null;
 }
 if(changed)return {mode:indices?"commit":"update",drafts:drafts.filter((_,i)=>!skipped.has(i)),indices:indices||[]};
 return null;
}
export function historicalContext(chat){
 return (chat?.messages||[]).slice(-18).map(m=>({role:m.role,text:typeof m.text==="string"?m.text.slice(0,1000):""})).reverse().reduce((a,m)=>{if(JSON.stringify([m,...a]).length<=7500)a.unshift(m);return a;},[]);
}
export function readSnapshot(loans,today){
 const active=loans.filter(x=>x.status==="active"),returned=loans.filter(x=>x.status==="returned");
 const month=today.slice(0,7),year=today.slice(0,4);
 return {active:active.length,returned:returned.length,borrowed_this_month:loans.filter(x=>x.loan_date?.startsWith(month)).length,borrowed_this_year:loans.filter(x=>x.loan_date?.startsWith(year)).length,records_considered:loans.length,possibly_truncated:loans.length>=200};
}
