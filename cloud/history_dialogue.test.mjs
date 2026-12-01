import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import cloud,{makeDigest} from "./worker.mjs";
import {cleanDraft,applyAction,listLoans,interpret} from "./manager.mjs";
import {ensureManager,createChat,saveTurn,undoAudit} from "./manager_state.mjs";
import {ensureIdentity,missingIdentityReply,withDraftIds} from "./loan_identity.mjs";
import {emailEvents} from "./email_reminder.mjs";
import {page,script} from "./manager_ui.mjs";
import vm from "node:vm";
const token="T".repeat(64),now=new Date("2026-11-24T00:00:00Z");
const history={action:"history",title:"虚构图书星河编年",author:"作者甲",barcode:"001234",loan_date:"2026-09-01",due_date:"",returned_date:"2026-09-15",request_id:"550e8400-e29b-41d4-a716-446655440000"};
function setup(){
 const raw=new DatabaseSync(":memory:");
 raw.exec(readFileSync(new URL("./schema.sql",import.meta.url),"utf8"));
 for(const f of ["0003_official_renewal_counts.sql","0004_manual_renewal_date.sql"])raw.exec(readFileSync(new URL("./migrations/"+f,import.meta.url),"utf8"));
 const db={prepare(sql){let args=[];const p={bind(...v){args=v;return p;},async all(){return {results:raw.prepare(sql).all(...args)};},async run(){return {meta:{changes:Number(raw.prepare(sql).run(...args).changes)}};}};return p;},async batch(stmts){raw.exec("BEGIN");try{const out=[];for(const s of stmts)out.push(await s.run());raw.exec("COMMIT");return out;}catch(e){raw.exec("ROLLBACK");throw e;}}};
 const send=body=>cloud.fetch(new Request("https://example.invalid/api/v2/interpret",{method:"POST",headers:{authorization:"Bearer "+token,"content-type":"application/json"},body:JSON.stringify(body)}),{DB:db,ADMIN_TOKEN:token});
 return {raw,db,send};
}
test("history import preserves returned status, unknown due date and repeated loan episodes without notifications",async()=>{
 const {raw,db}=setup();try{
 await ensureManager(db);await ensureIdentity(db);
 const one=await applyAction(db,history,now,true);
 const two=await applyAction(db,{...history,loan_date:"2026-10-01",returned_date:"2026-10-20",request_id:crypto.randomUUID()},now,true);
 await assert.rejects(()=>applyAction(db,{...history,request_id:crypto.randomUUID()},now,true),/duplicate-or-already-applied/);
 await assert.rejects(()=>applyAction(db,{...history,loan_date:"",request_id:crypto.randomUUID()},now,true),/history-date-required/);
 const rows=await listLoans(db);assert.equal(rows.length,2);assert.ok(rows.every(l=>l.status==="returned"&&l.due_date===""));assert.equal(rows[0].barcode,"001234");
 assert.equal(makeDigest(raw.prepare("SELECT * FROM loans").all(),"2026-11-24",{daily_enabled:true,milestones_enabled:true}),null);
 assert.equal(emailEvents(raw.prepare("SELECT * FROM loans").all(),"2026-11-24").length,0);
 const old=rows.find(l=>l.loan_date==="2026-09-01");
 const edit=await applyAction(db,{...history,action:"history_edit",key:old.key,expected:old.confirmed_at,author:"修正作者"},now,true);
 assert.equal((await listLoans(db)).find(l=>l.key===old.key).author,"修正作者");
 await undoAudit(db,edit.audit_id,now);
 assert.equal((await listLoans(db)).find(l=>l.key===old.key).author,"作者甲");
 await undoAudit(db,two.audit_id,now);assert.equal((await listLoans(db)).length,1);
 }finally{raw.close();}
});
test("missing metadata question and acknowledgment use database and pending state, not AI",async()=>{
 const {raw,db,send}=setup();try{
 await ensureManager(db);
 await applyAction(db,{...history,author:"",barcode:""},now,true);
 const c=await createChat(db),saved=await saveTurn(db,c,0,"截图",true,"识别结果",withDraftIds([{...history,loan_date:"2026-10-01",returned_date:"2026-10-20"}]));
 let r=await send({chat_id:c.id,revision:saved.revision,text:"好的"});
 assert.equal(r.status,200,await r.clone().text());let result=await r.json();assert.match(result.message,/1 条待确认/);
 assert.equal(result.chat.messages.at(-1).drafts.length,1);
 r=await send({chat_id:c.id,revision:result.chat.revision,text:"借阅记录里面有几个的作者和条码没有登记"});
 assert.equal(r.status,200,await r.clone().text());result=await r.json();
 assert.match(result.message,/有 1 条信息不完整/);assert.match(result.message,/缺作者 1 条，缺条码 1 条/);assert.match(result.message,/虚构图书星河编年/);
 assert.equal(result.chat.messages.at(-1).drafts.length,1);
 assert.equal(raw.prepare("SELECT COUNT(*) n FROM loans").get().n,1);
 }finally{raw.close();}
});
test("factual history and missing field descriptions are not removed by write-claim protection",()=>{
 const factual="《虚构图书月海译注》已归还，作者未登记。另一本书尚未保存条码。";
 assert.equal(cleanDraft({message:factual,actions:[]},[]).message,factual);
 const misleading=cleanDraft({message:"我已保存记录。仍有两条缺作者。",actions:[]},[]);
 assert.match(misleading.message,/仍有两条缺作者/);assert.match(misleading.message,/尚未保存/);
 assert.doesNotMatch(misleading.message,/我已保存记录/);
 assert.match(missingIdentityReply([{title:"甲",status:"active",author:"",barcode:"1"},{title:"乙",status:"returned",author:"王",barcode:""}],"作者和条码缺失"),/有 2 条/);
});
test("history screenshot does not silently create active loans without explicit model status",async()=>{
 const response=await interpret({provider:"gemini",text:"根据截图更新借阅历史",image:{mime:"image/png",data:"AAAA"}},[],{GEMINI_API_KEY:"synthetic",GEMINI_MODEL:"test"},"2026-11-24",async()=>new Response(JSON.stringify({candidates:[{content:{parts:[{text:JSON.stringify({message:"有两条记录",actions:[{...history,action:"add"},history]})}]}}]})));
 assert.equal(response.actions.length,1);assert.equal(response.actions[0].action,"history");assert.match(response.message,/没有明确在借状态/);
});
test("V2.6.1 displays history status distinctly",()=>{
 assert.match(page,/V2\.7\.1/);assert.match(script,/补录已归还历史/);assert.match(script,/实际归还/);assert.doesNotThrow(()=>new vm.Script(script));
});
