// Physical-copy identity. Never infer barcode from an internal loan key or ISBN.
export const authorText=v=>typeof v==="string"?v.trim().slice(0,160):"";
export const barcodeText=v=>typeof v==="string"&&/^[A-Za-z0-9][A-Za-z0-9._/-]{0,79}$/.test(v.trim())?v.trim():"";
export function conflict(a,b){
 const ac=barcodeText(a.barcode),bc=barcodeText(b.barcode);
 if(ac&&bc)return ac===bc;
 if(a.title!==b.title)return false;
 const aa=authorText(a.author),ba=authorText(b.author);
 return !(aa&&ba&&aa!==ba);
}
// SQL equivalent of conflict; values are bound, never interpolated.
export const conflictSQL="((COALESCE(other.barcode,'')<>'' AND ?<>'' AND other.barcode=?) OR (other.title=? AND (COALESCE(other.barcode,'')='' OR ?='') AND (COALESCE(other.author,'')='' OR ?='' OR other.author=?)))";
export const conflictArgs=a=>[a.barcode||"",a.barcode||"",a.title,a.barcode||"",a.author||"",a.author||""];
export async function ensureIdentity(db){
 const columns=async()=>new Set(((await db.prepare("PRAGMA table_info(loans)").all()).results||[]).map(x=>x.name));
 let names=await columns();
 for(const field of ["author","barcode","returned_date"]){
  if(names.has(field))continue;
  try{await db.prepare("ALTER TABLE loans ADD COLUMN "+field+" TEXT NOT NULL DEFAULT ''").run();}
  catch(e){names=await columns();if(!names.has(field))throw e;}
 }
}
export function pendingDrafts(chat){
 const last=chat?.messages?.at(-1);
 return Array.isArray(last?.drafts)?last.drafts:[];
}
export function withDraftIds(actions){
 return actions.map(a=>({...a,request_id:crypto.randomUUID()}));
}
export function confirmationIndex(text,count){
 const t=typeof text==="string"?text.trim().replace(/[。！!]+$/,""):"";
 if(/^(确认|确认保存|确认新增|确认登记|确认借阅|确认修改|确认归还|确认续借|确认无误|确认以上信息|确认无误|可以保存|保存)$/.test(t))return count===1?0:-2;
 const m=t.match(/^确认第?\s*(\d{1,2})\s*(?:本|条|项)?$/);
 if(m)return Number(m[1])>=1&&Number(m[1])<=count?Number(m[1])-1:-2;
 return -1;
}
export function draftSummary(actions){
 return actions.map((a,i)=>{
  const head=(i+1)+". "+({add:"新增借阅",edit:"编辑借阅",renew:"登记续借",return:"登记归还"})[a.action]+"：《"+(a.title||"未识别书名")+"》";
  const identity="作者："+(a.author||"未识别")+"；图书条码："+(a.barcode||"未识别");
  const dates=a.action==="return"?"":a.action==="renew"?"新应还日期："+(a.due_date||"待补充"):"借阅日期："+(a.loan_date||"待补充")+"；应还日期："+(a.due_date||"待补充")+"；可续借日期："+(a.renewal_date||"未登记");
  return [head,identity,dates].filter(Boolean).join("\n");
 }).join("\n\n");
}

// A physical copy can be borrowed repeatedly. History identity also needs the loan episode.
export function sameEpisode(a,b){return Boolean(a.loan_date&&b.loan_date&&a.loan_date===b.loan_date&&conflict(a,b));}
export function missingIdentityReply(loans,text,total=loans.length){
 const t=typeof text==="string"?text.trim():"";
 if(!/(作者|责任者|条码|条形码)/.test(t)||!/(没(?:有)?登记|未登记|没(?:有)?录入|未录入|缺[失少]?|不完整|空白|漏[了掉]?|没(?:有)?填|未填)/.test(t)||/补上|补齐|补充|改成|修改|登记为|更新为|根据截图|从截图/.test(t))return null;
 const scope=/在借|目前借/.test(t)?"active":/已还|已归还|归还历史/.test(t)?"returned":null;
 const rows=loans.filter(l=>!scope||l.status===scope);
 const author=/(作者|责任者)/.test(t),barcode=/条码|条形码/.test(t);
 const incomplete=rows.filter(l=>author&&!l.author||barcode&&!l.barcode);
 const label=scope==="active"?"在借记录":scope==="returned"?"已归还记录":"借阅记录";
 const counts=(author?"缺作者 "+rows.filter(l=>!l.author).length+" 条":"")+(author&&barcode?"，":"")+(barcode?"缺条码 "+rows.filter(l=>!l.barcode).length+" 条":"");
 const list=incomplete.slice(0,20).map(l=>"· 《"+l.title+"》"+(l.loan_date?"（"+l.loan_date+" 借阅）":"")+"："+[author&&!l.author?"作者":null,barcode&&!l.barcode?"条码":null].filter(Boolean).join("、")+"未登记").join("\n");
 return label+"中"+(incomplete.length?"有 "+incomplete.length+" 条信息不完整（"+counts+"）。":"没有发现这类缺失。")+(list?"\n"+list:"")+(incomplete.length>20?"\n另有 "+(incomplete.length-20)+" 条。":"")+(total>loans.length?"\n当前仅检查已载入的 "+loans.length+" 条记录。":"")+(incomplete.length?"\n可以继续发借阅历史截图，我会优先匹配并补充已有记录，而不是重复新增。":"");
}
