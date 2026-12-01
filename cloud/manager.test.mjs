import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import cloud,{projectLoan,makeDigest} from "./worker.mjs";
import {emailEvents} from "./email_reminder.mjs";
import {validDay,validateAction,cleanDraft,applyAction,interpret,manualRenewalDate,loanDates} from "./manager.mjs";
import {page,script} from "./manager_ui.mjs";
const token="T".repeat(64);
const sample={loan_key:"old",title:"模拟书",loan_date:"2026-11-24",due_date:"2027-01-23",status:"active",source:"mac_sync",confirmed_at:"2026-11-24T00:00:00.000Z",renewal_changed:0,renewal_notified:0,renew_remaining:1};
const row={...sample,key:"old"};
const now=new Date("2026-11-25T01:00:00.000Z");
const add={action:"add",request_id:"89c85b11-559c-4f4e-9f44-43c19b9e6371",title:"新书",loan_date:"2026-11-24",due_date:"2027-01-23",renewal_date:"2026-12-20"};
function fakeDB(rows=[sample],changes=1){
  const calls=[];
  return {calls,async batch(statements){return Promise.all(statements.map(s=>s.run()));},prepare(sql){const entry={sql,args:[]};calls.push(entry);const stmt={bind(...args){entry.args=args;return stmt;},all:async()=>({results:rows}),run:async()=>({meta:{changes}})};return stmt;}};
}
test("browser script parses without accessing DOM; shell contains no embedded token",async()=>{
  assert.doesNotThrow(()=>new vm.Script(script));
  assert.match(page,/ChatGPT Plus/);
  assert.match(page,/手动新增/);
  const r=await cloud.fetch(new Request("https://example.invalid/app"),{ADMIN_TOKEN:token});
  assert.equal(r.status,200);
  assert.match(r.headers.get("content-security-policy"),/script-src 'self'/);
  assert.doesNotMatch(await r.text(),new RegExp(token));
});
test("manager endpoints require bearer auth, preview cannot mutate and confirmation is separate",async()=>{
  const db=fakeDB();
  let r=await cloud.fetch(new Request("https://example.invalid/api/v2/loans"),{DB:db,ADMIN_TOKEN:token});
  assert.equal(r.status,401);assert.equal(db.calls.length,0);
  const headers={authorization:"Bearer "+token,"content-type":"application/json"};
  const send=(path,body)=>cloud.fetch(new Request("https://example.invalid/api/v2/"+path,{method:"POST",headers,body:JSON.stringify(body)}),{DB:db,ADMIN_TOKEN:token});
  r=await send("confirm",add);assert.equal(r.status,400);assert.equal(db.calls.length,0);
  r=await send("import-draft",{message:"建议",actions:[{action:"return",key:"old"},{action:"return",key:"unknown"}]});
  assert.equal(r.status,200);assert.equal((await r.json()).actions.length,1);
  assert.ok(db.calls.every(c=>c.sql.startsWith("SELECT")));
  r=await send("confirm",{...add,confirm:true});assert.equal(r.status,200);
  assert.ok(db.calls.some(c=>/INSERT OR IGNORE INTO loans/.test(c.sql)));assert.match(db.calls.at(-1).sql,/INSERT INTO manager_audit/);
});
test("invalid dates and stale mutations fail closed",async()=>{
  assert.equal(validDay("2026-02-30"),false);
  assert.throws(()=>validateAction({...add,due_date:"2026-11-01"}));
  assert.throws(()=>validateAction({...add,renewal_date:"2027-03-01"}));
  assert.throws(()=>validateAction({...add,request_id:"x"}));
  const db=fakeDB();
  await assert.rejects(()=>applyAction(db,{action:"return",key:"old",expected:"stale"},now),/record-changed/);
  assert.ok(db.calls.every(c=>c.sql.startsWith("SELECT")));
  await assert.rejects(()=>applyAction(db,{action:"renew",key:"old",expected:sample.confirmed_at,due_date:sample.due_date},now),/invalid-renewal/);
  await applyAction(db,{action:"renew",key:"old",expected:sample.confirmed_at,due_date:"2027-02-22"},now);
  assert.match(db.calls.at(-1).sql,/renewal_date=NULL/);
  await assert.rejects(()=>applyAction(fakeDB([],0),add,now),/duplicate-or-already-applied/);
});
test("AI response is a bounded draft, unknown keys and actions are rejected",()=>{
  const answer=cleanDraft({message:"test",actions:[{action:"return",key:"old"},{action:"delete",key:"old"},{action:"return",key:"missing"},{action:"add",title:"书",due_date:"2026-02-31"}]},[row]);
  assert.equal(answer.actions.length,2);
  assert.equal(answer.actions[1].due_date,"");
});
test("Gemini image/text request with mock only, no secrets or provider fetch to unknown host",async()=>{
  const config={GEMINI_API_KEY:"synthetic-secret",GEMINI_MODEL:"test-model"};
  let called=0;
  const result=await interpret({text:"测试",provider:"gemini",image:{mime:"image/png",data:"AAAA"}},[row],config,"2026-11-24",async(url,options)=>{
    called++;assert.match(url,/^https:\/\/generativelanguage\.googleapis\.com\//);
    assert.equal(options.headers["x-goog-api-key"],"synthetic-secret");
    assert.doesNotMatch(options.body,/synthetic-secret/);
    const payload=JSON.parse(options.body);assert.equal(payload.contents[0].parts[1].inlineData.mimeType,"image/png");
    const context=JSON.parse(payload.contents[0].parts[0].text).active_loans[0];
    assert.equal(context.key,"BOOK_1");assert.equal(context.renewal_source,"estimated");assert.equal(context.estimated_renewal,"2026-12-23");assert.equal(context.renewal_days_left,29);assert.equal(context.days_left,60);
    assert.equal(options.redirect,"manual");
    return {ok:true,json:async()=>({candidates:[{content:{parts:[{text:JSON.stringify({message:"建议",actions:[{action:"return",key:"BOOK_1"}]})}]}}]})};
  });
  assert.equal(called,1);assert.equal(result.actions[0].key,"old");
  await assert.rejects(()=>interpret({text:"test",provider:"gemini"},[row],{},"2026-11-24",()=>{throw Error("unexpected fetch")}),/ai-not-configured/);
});
test("manual renewal date takes precedence over 29 day estimate in both reminder channels",()=>{
  const loan={...sample,renewal_date:"2026-12-20"};
  assert.equal(manualRenewalDate(loan),"2026-12-20");
  assert.equal(projectLoan(loan,"2026-12-20").estimated_renewal,"2026-12-20");
  const digest=makeDigest([loan],"2026-12-20",{daily_enabled:true,milestones_enabled:true});
  assert.match(digest.title,/可续12\/20今天/);
  assert.match(digest.body,/用户登记/);
  assert.equal(emailEvents([loan],"2026-12-20").filter(e=>e.kind==="renewal").length,1);
  assert.equal(emailEvents([loan],"2026-12-23").filter(e=>e.kind==="renewal").length,0);
  assert.equal(manualRenewalDate({...loan,renew_remaining:0}),null);
});

test("real SQLite: additive migration preserves old records and confirmed mutations are consistent",async()=>{
  const db=new DatabaseSync(":memory:");
  try{
    db.exec(readFileSync(new URL("./schema.sql",import.meta.url),"utf8"));
    db.exec(readFileSync(new URL("./migrations/0003_official_renewal_counts.sql",import.meta.url),"utf8"));
    db.prepare("INSERT INTO loans (loan_key,title,loan_date,due_date,first_due_date,status,source,confirmed_at,updated_at,renew_times,renew_remaining) VALUES (?,?,?,?,?,?,?,?,?,?,?)")
      .run("old","模拟书","2026-11-24","2027-01-23","2027-01-23","active","mac_sync",sample.confirmed_at,sample.confirmed_at,0,1);
    db.exec(readFileSync(new URL("./migrations/0004_manual_renewal_date.sql",import.meta.url),"utf8"));
    const adapter={prepare(sql){const stmt=db.prepare(sql);let args=[];const p={bind(...v){args=v;return p;},async all(){return {results:stmt.all(...args)};},async run(){return {meta:{changes:Number(stmt.run(...args).changes)}};}};return p;}};
    const get=key=>db.prepare("SELECT * FROM loans WHERE loan_key=?").get(key);
    assert.equal(get("old").title,"模拟书");assert.equal(get("old").renewal_date,null);
    await applyAction(adapter,add,now);
    const addedKey="manual:"+add.request_id;assert.equal(get(addedKey).renewal_date,"2026-12-20");
    await assert.rejects(()=>applyAction(adapter,{...add,request_id:"ac711ec1-4020-433c-9635-028625fb964b"},now),/duplicate-or-already-applied/);
    await assert.rejects(()=>applyAction(adapter,{action:"edit",key:addedKey,expected:get(addedKey).confirmed_at,title:"模拟书",loan_date:"2026-11-24",due_date:"2027-01-23",renewal_date:"2026-12-20"},now),/record-changed/);
    await applyAction(adapter,{action:"edit",key:"old",expected:sample.confirmed_at,title:"模拟书",loan_date:"2026-11-24",due_date:"2027-01-23",renewal_date:"2026-12-20"},now);
    assert.equal(get("old").source,"manual");assert.equal(get("old").renewal_date,"2026-12-20");
    await assert.rejects(()=>applyAction(adapter,{action:"return",key:"old",expected:sample.confirmed_at},now),/record-changed/);
    await applyAction(adapter,{action:"renew",key:"old",expected:get("old").confirmed_at,due_date:"2027-02-22"},new Date("2026-12-20T02:00:00Z"));
    assert.equal(get("old").renew_remaining,0);assert.equal(get("old").renew_times,1);
    assert.equal(get("old").renewal_date,null);assert.equal(get("old").due_date,"2027-02-22");
    await applyAction(adapter,{action:"return",key:"old",expected:get("old").confirmed_at},new Date("2026-12-21T02:00:00Z"));
    assert.equal(get("old").status,"returned");assert.equal(get(addedKey).status,"active");
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM loans").get().n,2);
  }finally{db.close();}
});

test("calendar facts distinguish estimated, registered and unavailable dates",()=>{
  const book={...sample,loan_date:"2025-11-17",due_date:"2026-01-16"};
  assert.deepEqual(loanDates(book,"2025-11-24"),{days_left:53,estimated_renewal:"2025-12-16",renewal_source:"estimated",renewal_days_left:22});
  assert.equal(loanDates({...book,renewal_date:"2025-12-18"},"2025-11-24").renewal_source,"manual");
  assert.equal(loanDates({...book,renew_remaining:0},"2025-11-24").estimated_renewal,null);
  assert.equal(loanDates({...book,renewal_changed:1},"2025-11-24").renewal_days_left,null);
});
test("model never supplies a trusted write receipt and duplicate existing books are filtered",()=>{
  const r=cleanDraft({message:"已为您更新记录。",actions:[{action:"add",title:row.title},{action:"edit",key:"old",due_date:"2027-01-23"}]},[row]);
  assert.equal(r.status,"preview-only");assert.doesNotMatch(r.message,/已为您更新/);
  assert.match(r.message,/尚未保存/);assert.equal(r.actions.length,1);assert.equal(r.actions[0].expected,row.confirmed_at);
  const q=cleanDraft({message:"《模拟书》（key: 900001）还有22天。BOOK_1",actions:[]},[row]);
  assert.doesNotMatch(q.message,/900001|BOOK_1/);
  const stored=cleanDraft({message:"建议",actions:[{action:"edit",key:"old",due_date:row.due_date}]},[{...row,renewal_date:"2026-12-20"}]);
  assert.equal(stored.actions[0].renewal_date,"2026-12-20");
});
test("retired Mac sync cannot write or recreate records by default",async()=>{
  const db=fakeDB();
  const r=await cloud.fetch(new Request("https://example.invalid/api/loans",{method:"POST",headers:{authorization:"Bearer "+token,"content-type":"application/json"},body:JSON.stringify({source:"mac_sync",loans:[{key:"old",title:"模拟书",loan_date:"2026-11-24",due_date:"2027-01-23"}]})}),{DB:db,ADMIN_TOKEN:token});
  assert.equal(r.status,409);assert.equal((await r.json()).error,"legacy-sync-disabled");assert.equal(db.calls.length,0);
});
test("compact composer hides file field, supports paste/drop/preview and trusted confirmation feedback",()=>{
  assert.match(page,/V2\.7\.1/);
  assert.match(page,/id="image" type="file"[^>]* hidden/);
  assert.match(page,/id="imagePreview"/);
  assert.match(script,/addEventListener\("drop"/);
  assert.match(script,/URL\.revokeObjectURL/);
  assert.match(script,/仅为识别或查询结果，未修改借阅记录/);
  assert.doesNotThrow(()=>new vm.Script(script));
});
