import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import vm from "node:vm";
import {agentTurn,cleanObservations,cleanToolCalls,readTools,presentTools} from "./agent_tools.mjs";
import {ensureManager,createChat,saveTurn,getChat,deleteChat} from "./manager_state.mjs";
import {interpret} from "./manager.mjs";
import {page,script} from "./manager_ui.mjs";
const today="2026-11-24";
const observed={title:"虚构图书星河编年",author:"作者甲",barcode:"001234",loan_date:"2026-09-01",returned_date:"2026-09-15",status:"returned"};
function setup(){
 const raw=new DatabaseSync(":memory:");
 raw.exec(readFileSync(new URL("./schema.sql",import.meta.url),"utf8"));
 for(const file of ["0003_official_renewal_counts.sql","0004_manual_renewal_date.sql"])raw.exec(readFileSync(new URL("./migrations/"+file,import.meta.url),"utf8"));
 const db={prepare(sql){let args=[];const p={bind(...v){args=v;return p;},async all(){return {results:raw.prepare(sql).all(...args)};},async run(){return {meta:{changes:Number(raw.prepare(sql).run(...args).changes)}};}};return p;},async batch(stmts){raw.exec("BEGIN");try{const out=[];for(const s of stmts)out.push(await s.run());raw.exec("COMMIT");return out;}catch(e){raw.exec("ROLLBACK");throw e;}}};
 return {raw,db};
}
test("validate bounded read tools and retain only structured visible fields",()=>{
 assert.deepEqual(cleanToolCalls([{name:"DELETE",args:{}},{name:"search_loans",args:{query:"星河",status:"returned",sql:"DELETE"}},{name:"loan_statistics",args:{month:"2026-13"}}]).map(x=>x.name),["search_loans","loan_statistics"]);
 const o=cleanObservations([{...observed,secret:"discard",returned_date:"2026-02-30",barcode:"001234"},{title:"",barcode:"foo"}]);
 assert.equal(o.length,1);assert.equal(o[0].barcode,"001234");assert.equal(o[0].returned_date,"");assert.equal(o[0].secret,undefined);
 assert.equal(cleanObservations(Array(100).fill(observed)).length,40);
});
test("real DB search reaches beyond 200 rows; statistics are complete; queries remain read-only",async()=>{
 const {raw,db}=setup();try{
 await ensureManager(db);const chat=await createChat(db);
 const insert=raw.prepare("INSERT INTO loans(loan_key,title,author,barcode,loan_date,due_date,first_due_date,status,source,confirmed_at,updated_at) VALUES(?,?,?,?,?,?,?,'returned','manual','x','x')");
 for(let i=0;i<205;i++)insert.run("internal"+i,i===204?"虚构图书星河编年":"其他图书"+i,"","","2026-09-01","","");
 const r=await readTools(db,[{name:"search_loans",args:{query:"星河",status:"returned"}},{name:"loan_statistics",args:{month:"2026-09"}},{name:"missing_metadata",args:{field:"barcode"}}],chat,today);
 assert.equal(r.results[0].count,1);assert.equal(r.results[1].data.borrowed_month,205);assert.equal(r.results[2].count,205);assert.equal(r.results[2].truncated,true);
 const safe=presentTools(r.results,new Map([["BOOK_1","internal204"]]));
 assert.equal(safe[0].matches[0],"BOOK_1");assert.doesNotMatch(JSON.stringify(safe),/internal204/);
 assert.equal(raw.prepare("SELECT COUNT(*) n FROM loans").get().n,205);
 const injected=await readTools(db,[{name:"search_loans",args:{query:"' OR 1=1 --"}}],chat,today);
 assert.equal(injected.results[0].count,0);
 }finally{raw.close();}
});
test("structured screenshot memory survives later turns, crosses recent chats and follows deletion",async()=>{
 const {raw,db}=setup();try{
 await ensureManager(db);const a=await createChat(db);
 const saved=await saveTurn(db,a,0,"截图",true,"识别",[],false,cleanObservations([observed]));
 await saveTurn(db,saved,saved.revision,"你好",false,"你好",[],false);
 const b=await createChat(db);
 const call=[{name:"recall_screenshots",args:{query:"星河"}}];
 let r=await readTools(db,call,b,today);
 assert.equal(r.results[0].data[0].barcode,"001234");assert.match(r.results[0].scope,/未经独立核验/);
 assert.doesNotMatch(JSON.stringify(r),/internal|base64/);
 await deleteChat(db,a.id);r=await readTools(db,call,b,today);assert.equal(r.results[0].data.length,0);
 }finally{raw.close();}
});
test("agent uses at most one follow-up; pinned provider; observation reuse avoids reupload",async()=>{
 const image={mime:"image/png",data:"AAAA"};let n=0,reads=0;
 const result=await agentTurn(async(input,loans,retry,firstAI)=>{
 n++;if(n===1){assert.equal(input.image,image);assert.equal(retry,true);return {message:"",actions:[],tool_calls:[{name:"search_loans",args:{query:"星河"}}],observations:[observed],ai:{provider:"deepseek",model:"deepseek-flash",fallback:true}};}
 assert.equal(input.image,null);assert.equal(input.toolsFinished,true);assert.equal(retry,false);assert.equal(firstAI.provider,"deepseek");assert.equal(loans[0].key,"private-id");assert.equal(input.priorObservations[0].barcode,"001234");
 return {message:"找到记录",actions:[],tool_calls:[{name:"search_loans"}],ai:{provider:"deepseek",model:"deepseek-flash"}};
 },async()=>{reads++;return {results:[],loans:[{key:"private-id",title:"星河"}]};},{image,text:"补充信息"},[]);
 assert.equal(n,2);assert.equal(reads,1);assert.equal(result.observations[0].barcode,"001234");assert.equal(result.ai.fallback,true);
});
test("model-facing protocol strips real keys and prevents tool-stage proposals from being executable",async()=>{
 const loans=[{key:"private-id",title:"星河",status:"returned",loan_date:"2026-09-01"}];
 const env={GEMINI_MODEL:"test",GEMINI_API_KEY:"test"};
 const input={provider:"gemini",text:"看看旧截图",agent:true,image:{mime:"image/png",data:"AAAA"},toolResults:[{name:"search_loans",keys:["private-id"],count:1}]};
 const answer=await interpret(input,loans,env,today,async(url,opt)=>{
 const body=JSON.parse(opt.body),ctx=JSON.parse(body.contents[0].parts[0].text);
 assert.equal(ctx.tool_results[0].matches[0],"BOOK_1");assert.doesNotMatch(JSON.stringify(ctx),/private-id/);
 return new Response(JSON.stringify({candidates:[{content:{parts:[{text:JSON.stringify({message:"检索",actions:[{action:"history_edit",key:"BOOK_1",author:"甲"}],tool_calls:[{name:"recall_screenshots",args:{query:"星河"}}],observations:[observed]})}]}}]}));
 });
 assert.equal(answer.actions.length,0);assert.equal(answer.tool_calls.length,1);assert.equal(answer.observations.length,1);
});
test("V2.7 UI discloses structured memory and cross-chat reuse",()=>{
 assert.match(page,/V2\.7\.1/);assert.match(page,/原始截图不保存/);assert.match(page,/其他近期对话/);assert.doesNotThrow(()=>new vm.Script(script));
});
