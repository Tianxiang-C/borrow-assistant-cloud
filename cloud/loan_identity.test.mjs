import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import cloud from "./worker.mjs";
import {applyAction,cleanDraft,interpret,listLoans} from "./manager.mjs";
import {ensureManager,createChat,saveTurn,getChat,undoAudit} from "./manager_state.mjs";
import {ensureIdentity,conflict,pendingDrafts,withDraftIds,confirmationIndex} from "./loan_identity.mjs";
import {page,script} from "./manager_ui.mjs";
import vm from "node:vm";
const token="T".repeat(64),now=new Date("2026-11-24T00:00:00Z");
const first={action:"add",title:"同名书",author:"作者甲",barcode:"0000123",loan_date:"2026-11-24",due_date:"2027-01-23",renewal_date:"2026-12-23",request_id:"550e8400-e29b-41d4-a716-446655440000"};
const second={...first,author:"作者乙",barcode:"0000124",request_id:"550e8400-e29b-41d4-a716-446655440001"};
function setup(old=false){
 const raw=new DatabaseSync(":memory:");
 let schema=readFileSync(new URL("./schema.sql",import.meta.url),"utf8");
 if(old)schema=schema.replace(/^  (author|barcode) TEXT NOT NULL DEFAULT '',\n/gm,"");
 raw.exec(schema);
 for(const file of ["0003_official_renewal_counts.sql","0004_manual_renewal_date.sql"])raw.exec(readFileSync(new URL("./migrations/"+file,import.meta.url),"utf8"));
 const db={prepare(sql){let args=[];const p={bind(...v){args=v;return p;},async all(){return {results:raw.prepare(sql).all(...args)};},async run(){return {meta:{changes:Number(raw.prepare(sql).run(...args).changes)}};}};return p;},async batch(stmts){raw.exec("BEGIN");try{const out=[];for(const s of stmts)out.push(await s.run());raw.exec("COMMIT");return out;}catch(e){raw.exec("ROLLBACK");throw e;}}};
 const env={DB:db,ADMIN_TOKEN:token};
 const send=(path,body)=>cloud.fetch(new Request("https://example.invalid/api/v2/"+path,{method:"POST",headers:{authorization:"Bearer "+token,"content-type":"application/json"},body:JSON.stringify(body)}),env);
 return {raw,db,send};
}
test("existing records survive additive author and barcode migration with no inference from legacy key",async()=>{
 const {raw,db}=setup(true);try{
  raw.prepare("INSERT INTO loans(loan_key,title,due_date,first_due_date,source,confirmed_at,updated_at) VALUES (?,?,?,?,?,?,?)").run("12345","旧书","2027-01-23","2027-01-23","mac_sync",now.toISOString(),now.toISOString());
  await ensureIdentity(db);await ensureIdentity(db);
  const l=(await listLoans(db))[0];assert.equal(l.key,"12345");assert.equal(l.author,"");assert.equal(l.barcode,"");
  assert.equal(l.due_date,"2027-01-23");
 }finally{raw.close();}
});
test("same titles with distinct barcode/author are permitted; identical barcode and ambiguous identity are blocked",async()=>{
 const {raw,db}=setup();try{
  await ensureManager(db);
  assert.equal(conflict(first,second),false);
  assert.equal(conflict(first,{...second,barcode:first.barcode,title:"另一本"}),true);
  assert.equal(conflict(first,{...second,author:"",barcode:""}),true);
  assert.equal(conflict({...first,barcode:""},{...second,barcode:""}),false);
  await applyAction(db,first,now,true);await applyAction(db,second,now,true);
  await assert.rejects(()=>applyAction(db,{...second,title:"另一题名",barcode:first.barcode,request_id:crypto.randomUUID()},now,true),/duplicate-or-already-applied/);
  await assert.rejects(()=>applyAction(db,{...second,barcode:"",author:"",request_id:crypto.randomUUID()},now,true),/duplicate-or-already-applied/);
  const l=await listLoans(db);assert.deepEqual(l.map(x=>x.barcode).sort(),["0000123","0000124"]);
  const a=l.find(x=>x.barcode==="0000123");
  const e=await applyAction(db,{...first,action:"edit",key:a.key,expected:a.confirmed_at,author:"修正作者"},now,true);
  await undoAudit(db,e.audit_id,now);assert.equal((await listLoans(db)).find(x=>x.key===a.key).author,"作者甲");
 }finally{raw.close();}
});
test("confirm text is precise and numbered when multiple pending; corrections never count as confirmation",()=>{
 assert.equal(confirmationIndex("确认。",1),0);assert.equal(confirmationIndex("确认第2本",2),1);
 assert.equal(confirmationIndex("确认",2),-2);assert.equal(confirmationIndex("确认",0),-2);
 assert.equal(confirmationIndex("作者改为张三，确认",1),-1);
 assert.equal(confirmationIndex("不是这个条码",1),-1);
});
test("chat confirmation writes only the persisted displayed draft, no model key required and no replay",async()=>{
 const {raw,db,send}=setup();try{
  await ensureManager(db);const chat=await createChat(db);
  const drafts=withDraftIds([first,second]);let saved=await saveTurn(db,chat,0,"截图",true,"请核对",drafts);
  assert.equal(pendingDrafts(await getChat(db,chat.id)).length,2);
  const input={chat_id:chat.id,revision:saved.revision,text:"确认",provider:"gemini"};
  assert.equal((await send("interpret",input)).status,409);assert.equal(raw.prepare("SELECT COUNT(*) n FROM loans").get().n,0);
  let response=await send("interpret",{...input,text:"确认第2本",pending:[{...first,barcode:"999999"}]});
  assert.equal(response.status,200);const result=await response.json();assert.equal(result.confirmed,true);
  assert.equal(raw.prepare("SELECT barcode FROM loans").get().barcode,second.barcode);
  assert.equal(pendingDrafts(result.chat).length,1);
  assert.equal((await send("interpret",{...input,text:"确认第2本"})).status,409);
  response=await send("interpret",{...input,revision:result.chat.revision});
  assert.equal(response.status,200);assert.equal(raw.prepare("SELECT COUNT(*) n FROM loans").get().n,2);
  const done=await response.json();assert.equal(pendingDrafts(done.chat).length,0);
  assert.equal((await send("interpret",{...input,revision:done.chat.revision})).status,409);
  assert.equal(raw.prepare("SELECT COUNT(*) n FROM manager_audit").get().n,2);
 }finally{raw.close();}
});
test("correction context contains structured previous draft without internal keys; duplicate suggestions are not stored",async()=>{
 const prior={...first,key:"private-key",expected:"private-version"};
 const r=await interpret({provider:"gemini",text:"作者改为张三",pending:[prior]},[],{GEMINI_MODEL:"test",GEMINI_API_KEY:"test"},"2026-11-24",async(url,opt)=>{
  const body=JSON.parse(JSON.parse(opt.body).contents[0].parts[0].text);
  assert.equal(body.pending_drafts[0].barcode,"0000123");assert.equal(body.pending_drafts[0].expected,undefined);
  assert.equal(body.pending_drafts[0].request_id,undefined);assert.equal(body.pending_drafts[0].key,"");
  return new Response(JSON.stringify({candidates:[{content:{parts:[{text:JSON.stringify({message:"请核对",actions:[{...first,author:"张三"}]})}]}}]}));
 });
 assert.equal(r.actions[0].author,"张三");assert.equal(r.actions[0].barcode,"0000123");
 const d=cleanDraft({message:"建议",actions:[first,second]},[{...first,key:"old",status:"active"}]);
 assert.equal(d.actions.length,1);assert.equal(d.actions[0].barcode,second.barcode);
 assert.match(d.message,/重复或无法区分/);
});
test("correction replaces prior draft; stale confirmation cannot mutate",async()=>{
 const {raw,db,send}=setup();try{
  await ensureManager(db);const c=await createChat(db);
  const old=await saveTurn(db,c,0,"截图",true,"预览",withDraftIds([first]));
  const newer=await saveTurn(db,old,old.revision,"作者改为张三",false,"修正",withDraftIds([{...first,author:"张三"}]));
  assert.equal((await send("interpret",{chat_id:c.id,revision:old.revision,text:"确认"})).status,409);
  const res=await send("interpret",{chat_id:c.id,revision:newer.revision,text:"确认"});
  assert.equal(res.status,200);assert.equal(raw.prepare("SELECT author FROM loans").get().author,"张三");
 }finally{raw.close();}
});
test("inline chat review and identity fields are present in browser script",()=>{
 assert.match(page,/V2\.7\.1/);assert.match(page,/id="pendingChat"/);assert.match(script,/都登记吧/);assert.match(script,/图书条码/);assert.doesNotThrow(()=>new vm.Script(script));
});
