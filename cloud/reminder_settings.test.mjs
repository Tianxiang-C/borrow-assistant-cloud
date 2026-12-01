import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import vm from "node:vm";
import cloud,{runDaily,makeDigest,wechatTest} from "./worker.mjs";
import {runCloudMail} from "./email_reminder.mjs";
import {parseSettings,validUpdates,withinWindow,reminderIntent,describeSettings} from "./reminder_settings.mjs";
import {ensureManager,createChat,saveTurn} from "./manager_state.mjs";
import {page,script} from "./manager_ui.mjs";
const token="T".repeat(64);
const book={loan_key:"demo",title:"测试图书",loan_date:"2026-10-01",due_date:"2026-12-20",status:"active",renewal_changed:1,renewal_notified:0};
function setup(){
 const raw=new DatabaseSync(":memory:");
 raw.exec(readFileSync(new URL("./schema.sql",import.meta.url),"utf8"));
 for(const f of ["0003_official_renewal_counts.sql","0004_manual_renewal_date.sql"])raw.exec(readFileSync(new URL("./migrations/"+f,import.meta.url),"utf8"));
 const db={prepare(sql){let args=[];const p={bind(...v){args=v;return p;},async all(){return {results:raw.prepare(sql).all(...args)};},async run(){return {meta:{changes:Number(raw.prepare(sql).run(...args).changes)}};}};return p;},async batch(stmts){raw.exec("BEGIN");try{const out=[];for(const s of stmts)out.push(await s.run());raw.exec("COMMIT");return out;}catch(e){raw.exec("ROLLBACK");throw e;}}};
 const env={DB:db,ADMIN_TOKEN:token,SERVERCHAN_SENDKEY:"SCT"+"x".repeat(16)};
 const send=(path,method="GET",body)=>cloud.fetch(new Request("https://example.invalid/api/"+path,{method,headers:{authorization:"Bearer "+token,"content-type":"application/json"},body:body===undefined?undefined:JSON.stringify(body)}),env);
 const set=(k,v)=>raw.prepare("INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").run(k,v);
 return {raw,db,env,send,set};
}
test("schedule defaults, validated half-hour time and Beijing date window",()=>{
 const s=parseSettings([]);assert.equal(s.reminder_time,"09:00");assert.equal(s.digest_frequency,"daily");
 assert.equal(withinWindow(new Date("2026-11-24T00:30Z"),s),false);
 assert.equal(withinWindow(new Date("2026-11-23T23:00Z"),{reminder_time:"07:00"}),true);
 assert.equal(withinWindow(new Date("2026-11-24T14:00Z"),s),false);
 for(const time of ["06:30","08:15","22:00","25:00","8:00"])assert.equal(validUpdates({reminder_time:time}),false);
 assert.equal(validUpdates({reminder_time:"21:30",digest_weekday:7,digest_frequency:"weekly"}),true);
 assert.equal(validUpdates({email_enabled:"true"}),false);
});
test("weekly and urgent summary do not suppress independent milestones",()=>{
 const weekly={daily_enabled:true,milestones_enabled:true,digest_frequency:"weekly",digest_weekday:1};
 assert.equal(makeDigest([book],"2026-11-24",weekly),null);
 assert.ok(makeDigest([book],"2026-11-23",weekly));
 assert.ok(makeDigest([book],"2026-12-13",weekly));
 const urgent={daily_enabled:true,milestones_enabled:false,digest_frequency:"urgent"};
 assert.equal(makeDigest([book],"2026-11-24",urgent),null);
 assert.ok(makeDigest([book],"2026-12-14",urgent));
 assert.ok(makeDigest([book],"2026-12-21",urgent));
});
test("WeChat respects selected time, no repeated daily sends; manual test isolated",async()=>{
 const {raw,env,set,send}=setup();try{
 set("enabled","1");set("reminder_time","08:30");
 raw.prepare("INSERT INTO loans(loan_key,title,loan_date,due_date,first_due_date,status,source,confirmed_at,updated_at,renewal_changed) VALUES(?,?,?,?,?,'active','manual','x','x',1)").run(book.loan_key,book.title,book.loan_date,book.due_date,book.due_date);
 let count=0;const push=async()=>{count++;};
 assert.equal((await runDaily(env,new Date("2026-11-24T00:00Z"),push)).reason,"outside-window");
 assert.equal((await runDaily(env,new Date("2026-11-24T00:30Z"),push)).sent,true);
 assert.equal((await runDaily(env,new Date("2026-11-24T01:00Z"),push)).sent,false);
 assert.equal((await wechatTest(env,new Date("2026-11-24T01:00Z"),push)).status,200);
 assert.equal((await wechatTest(env,new Date("2026-11-24T01:30Z"),push)).status,409);
 assert.equal(count,2);
 const history=await (await send("notification-history")).json();
 assert.equal(history.items.length,2);assert.equal(history.items.filter(x=>x.kind==="test").length,1);
 assert.doesNotMatch(JSON.stringify(history),/SCTsynthetic|测试图书|demo/);
 }finally{raw.close();}
});
test("email respects the same time and not the weekly digest frequency",async()=>{
 const {raw,env,set}=setup();try{
 set("enabled","1");set("email_enabled","1");set("reminder_time","08:30");set("digest_frequency","weekly");
 const secrets={MAILJET_API_KEY:"public-test-key",MAILJET_SECRET_KEY:"private-test-key",MAILJET_FROM:"test@example.org",MAILJET_TO:"to@example.org"};
 assert.equal((await runCloudMail({...env,...secrets},"2026-11-24",new Date("2026-11-24T00:00Z"),()=>{throw Error("unexpected");})).reason,"outside-window");
 assert.equal((await runCloudMail(env,"2026-11-24",new Date("2026-11-24T00:30Z"))).reason,"mail-not-configured");
 }finally{raw.close();}
});
test("explicit chat settings use no model; preserve pending drafts and reject stale revisions",async()=>{
 const {raw,db,send}=setup();try{
 assert.deepEqual(reminderIntent("提醒时间改成早上8点半"),{updates:{reminder_time:"08:30"}});
 assert.deepEqual(reminderIntent("微信汇总改为每周一"),{updates:{daily_enabled:true,digest_frequency:"weekly",digest_weekday:1}});
 assert.equal(reminderIntent("要不要关闭云端提醒"),null);
 assert.equal(reminderIntent("提醒时间改成晚上11点").invalid,true);
 await ensureManager(db);
 const c=await createChat(db);
 const drafts=[{action:"add",title:"未确认的书"}];
 const saved=await saveTurn(db,c,0,"截图",true,"待确认",drafts);
 const body={chat_id:c.id,revision:saved.revision,text:"提醒时间改成早上8点半"};
 const response=await send("v2/interpret","POST",body);assert.equal(response.status,200,await response.clone().text());
 const result=await response.json();assert.equal(result.confirmed,true);assert.equal(result.chat.messages.at(-1).drafts[0].title,"未确认的书");assert.equal(result.chat.messages.at(-1).review,false);
 assert.equal((await send("v2/interpret","POST",body)).status,409);
 const settings=await (await send("settings")).json();assert.equal(settings.reminder_time,"08:30");assert.equal(settings.enabled,false);
 assert.equal((await send("settings","PUT",{reminder_time:"08:15"})).status,400);
 assert.equal((await send("settings","PUT",{digest_frequency:"weekly",digest_weekday:3})).status,200);
 const reply=await send("v2/interpret","POST",{chat_id:c.id,revision:result.chat.revision,text:"查看提醒设置"});assert.equal(reply.status,200);
 assert.match((await reply.json()).message,/08:30/);
 assert.equal(raw.prepare("SELECT COUNT(*) n FROM loans").get().n,0);
 }finally{raw.close();}
});
test("UI has scheduling, manual tests, history and collapsible AI panel",()=>{
 assert.match(page,/V2\.7\.1/);assert.match(page,/id="reminder_time"/);assert.match(page,/通知记录/);assert.match(page,/测试微信/);assert.doesNotThrow(()=>new vm.Script(script));
});
