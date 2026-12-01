// Read-only tools. Model selects an enumerated operation; never receives SQL, DB keys or write access.
import {authorText,barcodeText} from "./loan_identity.mjs";
import {loadSettings} from "./reminder_settings.mjs";
const str=(v,n)=>typeof v==="string"?v.trim().slice(0,n):"";
const day=v=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+"T00:00:00Z"))&&new Date(v+"T00:00:00Z").toISOString().slice(0,10)===v?v:"";
const rows=async s=>(await s.all()).results||[];
export const TOOL_NAMES=["search_loans","missing_metadata","loan_statistics","recall_screenshots","reminder_settings"];
export function cleanObservations(value){
 if(!Array.isArray(value))return [];
 return value.slice(0,40).filter(x=>x&&typeof x==="object"&&!Array.isArray(x)).map(x=>({
 title:str(x.title,160),author:authorText(x.author),barcode:barcodeText(x.barcode),
 loan_date:day(x.loan_date),due_date:day(x.due_date),returned_date:day(x.returned_date),
 renewal_date:day(x.renewal_date),status:["active","returned"].includes(x.status)?x.status:"unknown"
 })).filter(x=>x.title);
}
export function cleanToolCalls(value){
 if(!Array.isArray(value))return [];
 const out=[];
 for(const x of value.slice(0,3)){
  if(!x||!TOOL_NAMES.includes(x.name))continue;
  const a=x.args&&typeof x.args==="object"&&!Array.isArray(x.args)?x.args:{};
  const scope=["active","returned"].includes(a.status)?a.status:"all";
  const query=str(a.query,100),month=/^\d{4}-(0[1-9]|1[0-2])$/.test(a.month||"")?a.month:"";
  if(x.name==="search_loans"&&!query&&!month&&scope==="all")continue;
  out.push({name:x.name,args:{query,status:scope,month,field:["author","barcode"].includes(a.field)?a.field:"either"}});
 }
 return out;
}
export function publicLoan(r){
 return {key:r.loan_key,title:r.title,author:r.author||"",barcode:r.barcode||"",loan_date:r.loan_date||null,due_date:r.due_date,
 returned_date:r.returned_date||null,renewal_date:r.renewal_date||null,status:r.status,source:r.source,confirmed_at:r.confirmed_at,
 renew_times:r.renew_times??null,renew_remaining:r.renew_remaining??null,renewal_changed:Boolean(r.renewal_changed)};
}
export function observationsIn(chat){
 return (chat?.messages||[]).flatMap(m=>m.role==="assistant"&&Array.isArray(m.observations)?cleanObservations(m.observations):[]);
}
export async function readTools(db,calls,chat,today){
 const results=[],found=new Map();
 for(const {name,args} of cleanToolCalls(calls)){
  if(name==="reminder_settings"){results.push({name,data:await loadSettings(db)});continue;}
  if(name==="loan_statistics"){
   const month=args.month||today.slice(0,7),year=month.slice(0,4);
   const data=(await rows(db.prepare("SELECT COUNT(*) AS total, COALESCE(SUM(CASE WHEN status='active' THEN 1 ELSE 0 END),0) AS active, COALESCE(SUM(CASE WHEN status='returned' THEN 1 ELSE 0 END),0) AS returned, COALESCE(SUM(CASE WHEN substr(loan_date,1,7)=? THEN 1 ELSE 0 END),0) AS borrowed_month, COALESCE(SUM(CASE WHEN substr(loan_date,1,4)=? THEN 1 ELSE 0 END),0) AS borrowed_year FROM loans").bind(month,year)))[0];
   results.push({name,month,year,data});continue;
  }
  if(name==="recall_screenshots"){
   // Current chat first; then up to 19 other recent chats. Deleted chats are not searched.
   const others=await rows(db.prepare("SELECT messages,updated_at FROM manager_chats WHERE id<>? ORDER BY updated_at DESC LIMIT 19").bind(chat.id));
   const sources=[chat,...others.flatMap(x=>{try{return [{messages:JSON.parse(x.messages),updated_at:x.updated_at}];}catch{return [];}})];
   const seen=new Set(),observations=[];
   for(const source of sources)for(const o of observationsIn(source).reverse()){
    if(args.query&&![o.title,o.author,o.barcode].some(v=>v.toLowerCase().includes(args.query.toLowerCase())))continue;
    if(args.status!=="all"&&o.status!==args.status)continue;
    if(args.month&&!o.loan_date.startsWith(args.month))continue;
    const key=JSON.stringify(o);if(seen.has(key))continue;seen.add(key);
    if(observations.length<60)observations.push(o);
   }
   results.push({name,data:observations,scope:"最近最多20个对话中保留的模型截图识别结果，未经独立核验，不是原图或已登记记录",truncated:seen.size>60});continue;
  }
  const where=[],params=[];
  if(args.status!=="all"){where.push("status=?");params.push(args.status);}
  if(args.month){where.push("substr(loan_date,1,7)=?");params.push(args.month);}
  if(args.query){where.push("(instr(lower(title),lower(?))>0 OR instr(lower(author),lower(?))>0 OR instr(lower(barcode),lower(?))>0)");params.push(args.query,args.query,args.query);}
  if(name==="missing_metadata")where.push(args.field==="author"?"COALESCE(author,'')=''":args.field==="barcode"?"COALESCE(barcode,'')=''":"(COALESCE(author,'')='' OR COALESCE(barcode,'')='')");
  const clause=where.length?" WHERE "+where.join(" AND "):"";
  const count=(await rows(db.prepare("SELECT COUNT(*) AS n FROM loans"+clause).bind(...params)))[0]?.n||0;
  const matches=await rows(db.prepare("SELECT * FROM loans"+clause+" ORDER BY loan_date DESC,loan_key LIMIT 40").bind(...params));
  for(const r of matches)found.set(r.loan_key,publicLoan(r));
  results.push({name,count,truncated:count>matches.length,keys:matches.map(r=>r.loan_key)});
 }
 return {results,loans:[...found.values()]};
}
export function presentTools(results,aliases){
 const reverse=new Map([...aliases].map(([alias,key])=>[key,alias]));
 return results.map(r=>{const {keys,...rest}=r;if(!keys)return rest;const matches=keys.map(k=>reverse.get(k)).filter(Boolean);return {...rest,matches,truncated:rest.truncated||matches.length<keys.length};});
}
// No provider calls or writes in the tool layer. One optional follow-up model call per turn.
export async function agentTurn(run,read,input,loans){
 const first=await run({...input,agent:true,toolResults:[],priorityKeys:[]},loans,true);
 if(!first.tool_calls?.length)return first;
 const extra=await read(first.tool_calls);
 const merged=new Map(loans.map(x=>[x.key,x]));
 for(const loan of extra.loans)merged.set(loan.key,loan);
 const second=await run({...input,image:first.observations?.length?null:input.image,agent:true,toolsFinished:true,toolResults:extra.results,priorityKeys:extra.loans.map(l=>l.key),priorObservations:first.observations||[]},[...merged.values()],false,first.ai);
 return {...second,observations:first.observations?.length?first.observations:second.observations||[],agent_tools:first.tool_calls.map(t=>t.name),ai:first.ai?.fallback&&!second.ai?.fallback?{...second.ai,fallback:true}:second.ai};
}
