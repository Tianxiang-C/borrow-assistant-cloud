import test from "node:test";
import assert from "node:assert/strict";
import worker from "./worker.mjs";
test("public Android manifest and PNG icons have correct MIME, dimensions and valid PNG chunks",async()=>{
 const get=path=>worker.fetch(new Request("https://example.invalid"+path),{});
 const res=await get("/manifest.webmanifest");
 assert.equal(res.status,200);assert.match(res.headers.get("content-type"),/application\/manifest\+json/);
 const manifest=await res.json();assert.equal(manifest.start_url,"/app");assert.equal(manifest.display,"standalone");assert.equal(manifest.prefer_related_applications,false);
 for(const size of [192,512]){
  const icon=manifest.icons.find(i=>i.sizes===size+"x"+size&&i.type==="image/png");assert.ok(icon);
  const r=await get(icon.src);assert.equal(r.status,200);assert.equal(r.headers.get("content-type"),"image/png");
  const b=Buffer.from(await r.arrayBuffer());assert.equal(b.subarray(0,8).toString("hex"),"89504e470d0a1a0a");
  assert.equal(b.readUInt32BE(16),size);assert.equal(b.readUInt32BE(20),size);
  assert.equal(b.subarray(-8,-4).toString(),"IEND");
 }
 assert.match(await (await get("/app")).text(),/rel="apple-touch-icon"/);
 assert.equal((await get("/icon.svg")).status,200);
});
