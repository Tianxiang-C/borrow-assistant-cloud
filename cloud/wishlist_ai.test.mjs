import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {interpretWishlist} from "./manager.mjs";
import {cleanWishlistPreview,wishlistDuplicate,saveWishlistBatch,listWishlist} from "./wishlist.mjs";
import {rateScope} from "./security_store.mjs";
import {page,script} from "./manager_ui.mjs";
import vm from "node:vm";
function setup(){const raw=new DatabaseSync(":memory:");const db={prepare(sql){const stmt=raw.prepare(sql);let args=[];const p={bind(...v){args=v;return p;},async all(){return {results:stmt.all(...args)};},async run(){return {meta:{changes:Number(stmt.run(...args).changes)}};}};return p;},async batch(stmts){raw.exec("BEGIN");try{const result=[];for(const s of stmts)result.push(await s.run());raw.exec("COMMIT");return result;}catch(e){raw.exec("ROLLBACK");throw e;}}};return {raw,db};}
test("wishlist AI only receives provided text and image, sanitizes drafts and never proposes loan actions",async()=>{
 const env={GEMINI_API_KEY:"test",GEMINI_MODEL:"test-model"};let sent;
 const req=async(url,opt)=>{sent=JSON.parse(opt.body);return Response.json({candidates:[{content:{parts:[{text:JSON.stringify({items:[{title:"图书",barcode:"000123",location:"五楼东",isbn:"bad"},{title:"",barcode:"001"}],actions:[{action:"return"}]})}]}}]});};
 const out=await interpretWishlist({provider:"gemini",text:"收藏",image:{mime:"image/png",data:"AAAA"}},[{title:"PRIVATE LOAN"}],env,"2026-12-03",req);
 assert.equal(out.items[0].barcode,"000123");assert.equal(out.items[0].floor,"5楼");assert.deepEqual(out.items[0].warnings,["isbn"]);assert.equal(out.omitted,1);assert.equal(out.actions,undefined);assert.equal(JSON.stringify(sent).includes("PRIVATE LOAN"),false);assert.equal(sent.contents[0].parts[1].inlineData.data,"AAAA");assert.match(sent.systemInstruction.parts[0].text,/不猜测/);
});
test("wishlist preview rejects excessive or malformed model output and flags uncertain duplicates",()=>{assert.throws(()=>cleanWishlistPreview({items:Array(21).fill({title:"书"})}),/invalid-ai-response/);assert.throws(()=>cleanWishlistPreview({actions:[]}),/invalid-ai-response/);assert.equal(wishlistDuplicate({title:"书",barcode:"1"},{title:"书",barcode:"2"}),false);assert.equal(wishlistDuplicate({title:"书",barcode:"1"},{title:"书"}),true);});
test("confirmed batch validates all before writing, skips exact duplicates and is retry safe",async()=>{const {db,raw}=setup();try{const a={id:"550e8400-e29b-41d4-a716-446655440000",title:"甲",barcode:"0001"},b={id:"550e8400-e29b-41d4-a716-446655440001",title:"乙",barcode:"0002"},c={id:"550e8400-e29b-41d4-a716-446655440002",title:"甲",barcode:"0001"};await assert.rejects(()=>saveWishlistBatch(db,{items:[a]}),/confirmation-required/);await assert.rejects(()=>saveWishlistBatch(db,{confirm:true,items:[a,{...b,title:""}]}),/wishlist-title-required/);assert.equal((await listWishlist(db)).length,0);const input={confirm:true,items:[a,b,c]};assert.deepEqual((await saveWishlistBatch(db,input)).items.map(x=>x.status),["saved","saved","duplicate"]);assert.deepEqual((await saveWishlistBatch(db,input)).items.map(x=>x.status),["saved","saved","duplicate"]);assert.equal((await listWishlist(db)).length,2);}finally{raw.close();}});
test("wishlist AI preview shares rate limit, UI parses and uses separate explicit batch confirmation",()=>{assert.equal(rateScope("/api/v2/wishlist/preview","POST"),"ai");assert.match(page,/id="wishlistImport"/);assert.match(script,/\/api\/v2\/wishlist\/batch/);assert.match(script,/confirm:true,items/);assert.doesNotThrow(()=>new vm.Script(script));});
