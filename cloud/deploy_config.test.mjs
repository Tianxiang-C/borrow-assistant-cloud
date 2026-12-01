import test from "node:test";
import assert from "node:assert/strict";
import {productionConfig} from "./deploy-config.mjs";
const fake={BORROW_WORKER_NAME:"example-worker",BORROW_D1_NAME:"example-db",BORROW_D1_ID:"11111111-2222-4333-8444-555555555555"};
test("production config preserves runtime bindings, schedule and variables without embedded credentials",()=>{
 const p=productionConfig({...fake,GEMINI_API_KEY:"fake-secret",ADMIN_TOKEN:"fake-secret"});
 assert.equal(p.name,fake.BORROW_WORKER_NAME);
 assert.equal(p.main,"worker.mjs");assert.equal(p.compatibility_date,"2026-11-22");
 assert.equal(p.workers_dev,true);assert.equal(p.keep_vars,true);
 assert.deepEqual(p.triggers,{crons:["0,30 0-13,23 * * *"]});
 assert.deepEqual(p.d1_databases,[{binding:"DB",database_name:fake.BORROW_D1_NAME,database_id:fake.BORROW_D1_ID}]);
 assert.equal(p.vars,undefined);assert.equal(p.secrets,undefined);assert.doesNotMatch(JSON.stringify(p),/fake-secret/);
});
test("production config cannot silently fall back to a database or worker",()=>{
 for(const k of Object.keys(fake))assert.throws(()=>productionConfig({...fake,[k]:""}),/invalid or missing/);
 assert.throws(()=>productionConfig({...fake,BORROW_D1_ID:"00000000-0000-0000-0000-000000000000"}));
});
