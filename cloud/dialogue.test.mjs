import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import cloud from "./worker.mjs";
import {directIntent,historicalContext,readSnapshot} from "./dialogue.mjs";
import {ensureManager,createChat,saveTurn,getChat} from "./manager_state.mjs";
import {pendingDrafts,withDraftIds} from "./loan_identity.mjs";
import {applyAction,commitDialogue,interpret} from "./manager.mjs";
import {page,script} from "./manager_ui.mjs";
import vm from "node:vm";
const token="T".repeat(64),now=new Date("2026-11-24T00:00:00Z");
const books=withDraftIds([{action:"add",title:"认知心理学",author:"张三",barcode:"000123",loan_date:"2026-11-24",due_date:"2027-01-23",renewal_date:""},{action:"add",title:"社会心理学",author:"李四",barcode:"000124",loan_date:"2026-11-24",due_date:"2027-01-23",renewal_date:""}]);
function setup(){
 const raw=new DatabaseSync(":memory:");
 raw.exec(readFileSync(new URL("./schema.sql",import.meta.url),"utf8"));
 for(const file of ["0003_official_renewal_counts.sql","0004_manual_renewal_date.sql"])raw.exec(readFileSync(new URL("./migrations/"+file,import.meta.url),"utf8"));
 const db={prepare(sql){let args=[];const p={bind(...v){args=v;return p;},async all(){return {results:raw.prepare(sql).all(...args)};},async run(){return {meta:{changes:Number(raw.prepare(sql).run(...args).changes)}};}};return p;},async batch(stmts){raw.exec("BEGIN");try{const out=[];for(const s of stmts)out.push(await s.run());raw.exec("COMMIT");return out;}catch(e){raw.exec("ROLLBACK");throw e;}}};
 const send=body=>cloud.fetch(new Request("https://example.invalid/api/v2/interpret",{method:"POST",headers:{authorization:"Bearer "+token,"content-type":"application/json"},body:JSON.stringify(body)}),{DB:db,ADMIN_TOKEN:token});
 return {raw,db,send};
}
test("natural confirmation, exact corrections, omission and number scope",()=>{
 for(const text of ["都对","都没问题","全部登记吧","都登记吧","两本都登记吧","确认全部","其他都对，全部登记吧"]){
  const result=directIntent(text,books);
  assert.equal(result?.mode,"commit",text);assert.deepEqual(result.indices,[0,1],text);
 }
 const fixed=directIntent("第一本作者是王五，其他都没问题，两本都登记吧。",books);
 assert.equal(fixed.mode,"commit");assert.equal(fixed.drafts[0].author,"王五");assert.equal(fixed.drafts[1].author,"李四");assert.deepEqual(fixed.indices,[0,1]);
 const correction=directIntent("作者改成王五",[books[0]]);assert.equal(correction.mode,"update");assert.equal(correction.drafts[0].author,"王五");
 assert.equal(directIntent("第二本不要加",books).drafts.length,1);
 const rest=directIntent("第二本不要加，剩下的都登记吧",books);assert.equal(rest.mode,"commit");assert.equal(rest.drafts[0].title,books[0].title);
 assert.deepEqual(directIntent("第一本不要加，确认第2本",books).indices,[0]);
 assert.equal(directIntent("两本都登记吧",[books[0]]).mode,"clarify");
 assert.equal(directIntent("确认",books).mode,"clarify");
 assert.equal(directIntent("是的",[books[0]],{allowAssent:false}),null);
 assert.equal(directIntent("都登记吧",books,{allowAssent:false}).mode,"commit");
 assert.equal(directIntent("先别登记",books),null);
 assert.equal(directIntent("作者可能是王五，不要登记",[books[0]]),null);
 assert.equal(directIntent("第一本作者是王五，第二本作者不确定，两本都登记吧",books),null);
 assert.equal(directIntent("可续借日期改为2026年12月16日，确认",[books[0]]).drafts[0].renewal_date,"2026-12-16");
});
test("natural correction and bulk confirmation use single transaction with no model call",async()=>{
 const {raw,db,send}=setup();try{
  await ensureManager(db);const c=await createChat(db);
  const saved=await saveTurn(db,c,0,"截图",true,"请核对",books);
  const body={chat_id:c.id,revision:saved.revision,text:"第一本作者是王五，其他都没问题，两本都登记吧",provider:"gemini"};
  const response=await send(body);assert.equal(response.status,200,await response.clone().text());
  const result=await response.json();assert.equal(result.confirmed,true);assert.match(result.message,/2 项/);
  assert.equal(pendingDrafts(result.chat).length,0);
  assert.deepEqual(raw.prepare("SELECT author,barcode FROM loans ORDER BY barcode").all().map(x=>({...x})),[{author:"王五",barcode:"000123"},{author:"李四",barcode:"000124"}]);
  assert.equal(raw.prepare("SELECT COUNT(*) n FROM manager_audit").get().n,2);
  assert.equal((await send(body)).status,409);
  assert.equal(raw.prepare("SELECT COUNT(*) n FROM loans").get().n,2);
 }finally{raw.close();}
});
test("duplicate physical copy or stale chat rolls back every book and audit",async()=>{
 const {raw,db,send}=setup();try{
  await ensureManager(db);const c=await createChat(db);
  await applyAction(db,{...books[1],request_id:crypto.randomUUID()},now,true);
  const saved=await saveTurn(db,c,0,"截图",true,"预览",books);
  const res=await send({chat_id:c.id,revision:saved.revision,text:"都登记吧"});
  assert.equal(res.status,409);assert.equal((await res.json()).error,"batch-conflict");
  assert.equal(raw.prepare("SELECT COUNT(*) n FROM loans").get().n,1);
  assert.equal(raw.prepare("SELECT COUNT(*) n FROM manager_audit").get().n,1);
  assert.equal(pendingDrafts(await getChat(db,c.id)).length,2);
  const changed=await saveTurn(db,saved,saved.revision,"修改",false,"保留",books);
  await assert.rejects(()=>commitDialogue(db,saved,directIntent("都登记吧",books),"都登记吧",now),/batch-conflict/);
  assert.equal((await getChat(db,c.id)).revision,changed.revision);
  assert.equal(raw.prepare("SELECT COUNT(*) n FROM loans").get().n,1);
 }finally{raw.close();}
});
test("history and stats are explicit read-only facts, not a source of authorization",async()=>{
 const loans=[{title:"在借",status:"active",key:"old",loan_date:"2026-11-01",due_date:"2026-12-30"},{title:"已还",status:"returned",key:"private-id",loan_date:"2026-10-01",due_date:"2026-11-01"}];
 assert.equal(readSnapshot(loans,"2026-11-24").active,1);
 assert.equal(readSnapshot(loans,"2026-11-24").borrowed_this_year,2);
 const history=historicalContext({messages:Array.from({length:30},(_,i)=>({role:"user",text:"历史"+i+"x".repeat(1000),drafts:books}))});
 assert.ok(JSON.stringify(history).length<=7500);assert.ok(history.length<=18);assert.match(history.at(-1).text,/历史29/);
 assert.ok(history.every(x=>!x.drafts));
 await interpret({provider:"gemini",text:"之前借过什么书",history},loans,{GEMINI_MODEL:"test",GEMINI_API_KEY:"test"},"2026-11-24",async(url,opt)=>{
  const ctx=JSON.parse(JSON.parse(opt.body).contents[0].parts[0].text);
  assert.equal(ctx.recent_returned_loans[0].title,"已还");assert.equal(ctx.statistics.returned,1);
  assert.doesNotMatch(JSON.stringify(ctx),/private-id/);
  return new Response(JSON.stringify({candidates:[{content:{parts:[{text:'{"message":"曾借过已还","actions":[]}'}]}}]}));
 });
});
test("V2.5 UI has compact review and natural confirmation guidance",()=>{
 assert.match(page,/V2\.7\.1/);assert.match(script,/都登记吧/);assert.match(script,/查看识别细节/);assert.doesNotThrow(()=>new vm.Script(script));
});
