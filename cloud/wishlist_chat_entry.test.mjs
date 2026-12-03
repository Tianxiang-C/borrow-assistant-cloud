import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import {page,script} from "./manager_ui.mjs";
test("wishlist entry is prominent and chat routes only explicit affirmative collection commands",()=>{
 assert.match(page,/id="wishlistAI" class="primary">AI 识别收藏/);
 assert.match(page,/id="chatWishlist"/);
 const start=script.indexOf("function wishlistChatIntent("),end=script.indexOf("async function startWishlistFromChat(",start);
 assert.ok(start>=0&&end>start);
 const ctx=vm.createContext({});vm.runInContext(script.slice(start,end),ctx);
 for(const t of ["收藏《测试书》","帮我收藏《测试书》、《另一本》"])assert.equal(ctx.wishlistChatIntent(t,false),true,t);
 for(const t of ["把这些书收藏起来","收藏这些书","帮我收藏截图中的书"])assert.equal(ctx.wishlistChatIntent(t,true),true,t);
 for(const t of ["不要收藏《测试书》","收藏《测试书》了吗","查询收藏","把这些书借阅","收藏这些书并登记借阅","收藏《测试书》还是借阅"])assert.equal(ctx.wishlistChatIntent(t,true),false,t);
 assert.equal(ctx.wishlistChatIntent("收藏这些书",false),false);
 assert.doesNotThrow(()=>new vm.Script(script));
 assert.match(script,/if\(wishlistChatIntent\(/);
 assert.match(script,/if\(await recognizeWishlist\(true\)\)resetComposer\(\)/);
});
