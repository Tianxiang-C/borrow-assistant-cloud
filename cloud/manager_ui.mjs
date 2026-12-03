// Static UI contains no personal data or keys. The admin token stays in memory.
export const page = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>湖工借阅 · 智能管家</title><link rel="manifest" href="/manifest.webmanifest"><link rel="icon" href="/icon-192.png" sizes="192x192" type="image/png"><link rel="apple-touch-icon" href="/icon-192.png"><meta name="theme-color" content="#176b62"><meta name="apple-mobile-web-app-capable" content="yes"><style>
:root{color-scheme:light dark;font:16px/1.55 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;--bg:#f5f7fa;--card:#fff;--ink:#18252b;--muted:#65757b;--line:#dce4e7;--accent:#176b62}
@media(max-width:520px){nav.tabs button{padding:9px 3px;font-size:13px;white-space:nowrap}#wishlistItems .book{overflow-wrap:anywhere}#wishlistEditor input,#wishlistEditor textarea{width:100%}}
@media(prefers-color-scheme:dark){:root{--bg:#17201f;--card:#202d2c;--ink:#eff7f4;--muted:#a6bbb5;--line:#3b4b47;--accent:#22877b}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink)}main{max-width:960px;margin:auto;padding:24px 16px 60px}header{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:20px}h1{font-size:24px;margin:0}h2{font-size:17px;margin:0 0 12px}small,.muted{color:var(--muted)}.card{background:var(--card);border:1px solid var(--line);padding:18px;border-radius:15px;margin-bottom:14px}.row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.row>*{min-width:0}.grow{flex:1}input,textarea,select,button{font:inherit;color:inherit}input,textarea,select{padding:10px;border:1px solid var(--line);border-radius:8px;background:var(--card);min-width:0}textarea{width:100%;resize:vertical}button{cursor:pointer;border:1px solid var(--line);background:var(--card);padding:9px 13px;border-radius:9px}button.primary{background:var(--accent);color:#fff;border-color:var(--accent)}button:disabled{opacity:.5;cursor:default}button:focus-visible,input:focus-visible,textarea:focus-visible{outline:2px solid var(--accent)}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px}.field{display:flex;flex-direction:column;gap:4px;margin:8px 0}.book,.draft{border:1px solid var(--line);padding:12px;border-radius:10px;margin:8px 0}.message{padding:12px;border-radius:10px;margin:8px 0;background:var(--bg);white-space:pre-wrap;overflow-wrap:anywhere}.user{border-left:3px solid var(--accent)}.assistant{border-left:3px solid var(--muted)}#notice{white-space:pre-wrap;color:var(--muted);min-height:24px}#notice.error{color:#ba5545}details{margin-top:12px}a{color:var(--accent)}[hidden]{display:none!important}@media(max-width:520px){main{padding:16px 12px}h1{font-size:21px}.card{padding:14px}input,textarea,select{font-size:16px}.row .grow{min-width:100px}}
nav.tabs{display:flex;gap:6px;margin:0 0 14px;border-bottom:1px solid var(--line);padding-bottom:8px}nav.tabs button{flex:1;border:0;background:transparent;color:var(--muted)}nav.tabs button[aria-selected="true"]{background:var(--card);color:var(--accent);font-weight:600;border:1px solid var(--line)}.github-login{display:inline-block;background:#24292f;color:#fff;text-decoration:none;padding:12px 18px;border-radius:9px;font-weight:600}.github-login:hover{background:#3a424b}#pasteHint{margin-top:4px}#drafts:empty{display:none}#drafts:not(:empty){margin-top:14px}
.chat-panel{padding:18px;min-height:330px;display:flex;flex-direction:column}.chat-head{display:flex;align-items:center;justify-content:space-between;gap:12px}.chat-head h2{margin:0}.chat-empty{text-align:center;padding:45px 10px 30px;color:var(--muted)}.chat-empty h2{font-size:22px;color:var(--ink);margin:0 0 8px}.chat-stream{display:flex;flex-direction:column;gap:12px;min-height:80px;padding:10px 0 18px}.chat-stream .message{margin:0;max-width:90%;padding:12px 15px;border:0;border-radius:16px}.chat-stream .user{align-self:flex-end;background:var(--bg);border-bottom-right-radius:4px}.chat-stream .assistant{align-self:flex-start;background:transparent;max-width:100%;padding-left:0;border-bottom-left-radius:4px}.message .role{display:block;font-size:12px;color:var(--muted);margin-bottom:4px;font-weight:600}.preview-status{display:block;color:var(--muted);font-size:12px;margin-top:6px}.composer{margin-top:auto;border:1px solid var(--line);border-radius:20px;padding:11px;background:var(--card);box-shadow:0 2px 8px #00000005}.composer.dragover{outline:2px solid var(--accent)}.composer textarea{border:0;resize:vertical;outline:none;padding:9px 5px;min-height:84px;max-height:240px;display:block}.composer textarea:focus-visible{outline:none}.composer:focus-within{border-color:var(--accent)}.composer-tools{display:flex;align-items:center;gap:8px}.composer-tools select{max-width:62%;font-size:13px;border:0;padding:6px}.round{display:inline-flex;align-items:center;justify-content:center;width:38px;height:38px;padding:0;border-radius:50%;font-size:22px}.attachment{display:flex;align-items:center;gap:8px;padding:8px;border:1px solid var(--line);border-radius:10px;margin:3px 0 8px;max-width:100%}.attachment img{height:68px;width:68px;object-fit:cover;border-radius:6px}.attachment small{overflow-wrap:anywhere;flex:1}.chat-foot{font-size:12px;color:var(--muted);text-align:center;margin-top:10px}.quiet{font-size:13px;color:var(--muted);padding:6px 9px;background:none;border:0}#modelStatus{font-size:12px;margin:8px 0 0}.chat-panel #drafts{margin:0}@media(max-width:520px){.chat-panel{padding:12px;min-height:330px}.chat-empty{padding:35px 8px 20px}.chat-stream .message{max-width:100%}}
.chat-list{display:flex;gap:8px;align-items:center;margin:8px 0 12px}.chat-list select{flex:1;min-width:0;max-width:100%;font-size:14px}.audit-item{border-top:1px solid var(--line);padding:12px 0}.audit-item:first-child{border-top:0}.audit-item small{display:block}.provider-config{border-top:1px solid var(--line);padding:14px 0}.provider-config:first-child{border-top:0}.provider-config .field input{width:100%}.provider-config h3{margin:0;font-size:16px}.subsection{margin-top:24px;padding-top:18px;border-top:1px solid var(--line)}.message.system{align-self:flex-start;background:var(--bg);font-size:14px;max-width:100%}.danger{color:#ba5545}
/* The chat tab owns a viewport-sized flex layout. Only the message region scrolls. */
body.chat-layout main{height:100vh;height:var(--chat-height,100dvh);min-height:440px;display:flex;flex-direction:column;padding-bottom:12px}
body.chat-layout header{flex:none;margin-bottom:8px}
body.chat-layout #notice{flex:none;min-height:0;max-height:64px;overflow:auto;font-size:13px}
body.chat-layout #notice:empty{display:none}
body.chat-layout #workspace{display:flex;flex:1;min-height:0;flex-direction:column}
body.chat-layout nav.tabs{flex:none;margin-bottom:8px}
body.chat-layout .chat-panel{flex:1;min-height:340px;margin-bottom:0;gap:0}
.chat-head,.chat-list,#modelStatus,.composer,.chat-foot{flex:none}
.chat-list{margin:6px 0}
.chat-viewport{position:relative;flex:1;min-height:72px;display:flex;flex-direction:column}
.chat-scroll{flex:1;min-height:0;overflow-y:auto;overscroll-behavior-y:contain;scrollbar-gutter:stable;padding-right:6px}
.chat-scroll:focus-visible{outline:2px solid var(--accent);outline-offset:-2px}
.chat-scroll .chat-stream{min-height:0}
.chat-scroll #pendingChat{padding-bottom:12px}
.chat-scroll #pendingChat .draft{margin:0}
.chat-scroll .manual-import{font-size:13px;margin:6px 0 12px}
.chat-scroll .manual-import textarea{max-height:100px}
.chat-jump{position:absolute;right:16px;bottom:10px;z-index:2;box-shadow:0 2px 10px #0002;background:var(--card);font-size:13px;border-radius:24px}
body.chat-layout .composer{margin-top:8px}
body.chat-layout .composer textarea{min-height:48px;max-height:min(132px,18vh);resize:vertical}
body.chat-layout #drafts:not(:empty){flex:none;max-height:25vh;overflow:auto}
body.chat-layout .chat-foot{font-size:11px;margin-top:5px}
@media(max-width:520px){
 body.chat-layout main{padding:8px 8px max(8px,env(safe-area-inset-bottom))}
 body.chat-layout header{margin-bottom:5px}
 body.chat-layout header h1{font-size:19px}
 body.chat-layout .chat-panel{padding:9px}
 body.chat-layout nav.tabs{margin-bottom:5px;padding-bottom:4px}
 .chat-list button{font-size:12px;padding:7px}
 .chat-list select{font-size:16px;padding:6px}
 .chat-scroll{padding-right:3px;scrollbar-gutter:auto}
 body.chat-layout .composer{padding:7px;margin-top:5px}
 body.chat-layout .composer textarea{min-height:44px;max-height:90px}
 body.chat-layout .attachment img{height:42px;width:42px}
}
</style><script src="/app.js" defer></script></head><body><main><header><div><h1>湖工借阅 · 智能管家</h1><small>V2.8.2 · 云端智能借阅</small></div><button id="logout" hidden>锁定</button></header>
<section class="card" id="login"><h2>登录个人借阅管家</h2><p id="loginStatus" class="muted">正在检查登录状态…</p><a id="githubLogin" class="github-login" href="/auth/github/start" hidden>使用 GitHub 登录</a><details id="backupLogin"><summary>备用管理密钥登录</summary><p class="muted">使用原 ADMIN_TOKEN。密钥仅留在当前页面内存。</p><form id="unlock" class="row"><input class="grow" id="token" type="password" autocomplete="off" required placeholder="管理密钥"><button class="primary">解锁</button></form></details></section>
<div id="notice" role="status"></div>
<div id="workspace" hidden>
<nav class="tabs" aria-label="主要功能"><button type="button" data-tab="chat" aria-selected="true">智能对话</button><button type="button" data-tab="loans" aria-selected="false">我的借阅</button><button type="button" data-tab="wishlist" aria-selected="false">收藏书单</button><button type="button" data-tab="prefs" aria-selected="false">设置</button></nav>
<section class="card chat-panel" id="tab-chat"><div class="chat-head"><h2>智能借阅管家</h2><div class="row"><button id="chatWishlist" type="button" class="quiet">收藏识别</button><button id="clear" type="button" class="quiet">新对话</button></div></div><div class="chat-list"><select id="chatSelect" aria-label="历史对话"><option value="">新对话</option></select><button type="button" id="chatRefresh" title="刷新云端历史">刷新</button><button type="button" id="chatDelete" class="danger" disabled>删除</button></div><p id="modelStatus" class="muted"></p><div class="chat-viewport"><div id="chatScroll" class="chat-scroll" role="region" aria-label="对话消息，可滚动查看历史" tabindex="0"><details class="manual-import"><summary>用 ChatGPT Plus 手动导入</summary><p class="muted">复制提示词到 ChatGPT，必要时上传脱敏截图，再将返回 JSON 粘贴到下方。提示词包含在借书名和日期；不是直接调用订阅 API。</p><button type="button" id="copyPrompt">复制借阅识别提示词</button><label class="field">提示词<textarea id="prompt" readonly rows="3"></textarea></label><label class="field">粘贴 JSON<textarea id="importText" rows="4" placeholder=\'{"message":"识别结果","actions":[]}\'></textarea></label><button id="importBtn" type="button">预览识别结果</button></details><div id="emptyChat" class="chat-empty"><h2>今天有什么借阅动态？</h2><div>告诉我借书、还书、续借或收藏情况，也可以粘贴截图。</div></div><div id="conversation" class="chat-stream" aria-live="polite"></div><div id="pendingChat" hidden aria-live="polite"></div></div><button id="chatJump" class="chat-jump" type="button" hidden>↓ 回到最新消息</button></div><form id="ask" class="composer"><div id="attachment" class="attachment" hidden><img id="imagePreview" alt="待发送图片"><small id="pasteHint"></small><button type="button" id="clearImage" class="round" aria-label="移除图片" title="移除图片">×</button></div><textarea id="message" rows="2" aria-label="对话输入" placeholder="输入消息，或粘贴截图后说「收藏这些书」……"></textarea><div class="composer-tools"><input id="image" type="file" accept="image/png,image/jpeg,image/webp" hidden><button id="addImage" type="button" class="round" title="添加图片" aria-label="添加图片">+</button><select id="provider" aria-label="AI 服务"></select><span class="grow"></span><button id="askBtn" class="round primary" type="submit" aria-label="发送" title="发送">↑</button></div></form><div class="chat-foot">支持粘贴、拖拽和附件上传。文字对话与截图中的结构化图书识别结果保存到云端，原始截图不保存；可在其他近期对话中检索。删除对话同时移除该对话的识别记忆；借阅变更需确认。</div></section>
<section class="card" id="tab-loans" hidden><div class="row"><h2 class="grow">我的借阅</h2><button id="reload">刷新</button><button id="manual" class="primary">手动新增</button></div><div id="summary" class="muted"></div><div id="books"></div><details><summary>已归还记录</summary><div id="history"></div></details><details class="subsection"><summary>借阅操作记录与撤销</summary><p class="muted">仅记录 V2.3 起的网页确认操作。撤销不会撤回已发送的提醒，也不会在图书馆办理实际归还或续借。</p><button type="button" id="auditReload">刷新操作记录</button><div id="auditList"></div></details></section>
<section class="card" id="tab-wishlist" hidden><div class="row"><h2 class="grow">我的收藏</h2><button type="button" id="wishlistReload">刷新</button><button type="button" id="wishlistAdd">手动新增</button><button type="button" id="wishlistAI" class="primary">AI 识别收藏</button></div><p class="muted">记录想借的书及馆藏位置。收藏不会自动借书，也不会触发提醒。</p><div class="row"><input class="grow" type="search" id="wishlistSearch" aria-label="搜索收藏" placeholder="搜索书名、作者、索书号…"><select id="wishlistFloor" aria-label="筛选楼层"><option value="">全部楼层</option></select></div><p class="muted" id="wishlistSummary" aria-live="polite"></p><details id="wishlistImport"><summary>AI 识别收藏（截图或文字）</summary><p class="muted">支持粘贴截图、上传图片或直接输入书目信息。原始图片不保存到本应用，识别时会发送给选定的 AI 服务。请先遮挡无关个人信息。</p><textarea id="wishlistText" rows="2" placeholder="例如：收藏《心理学导论》，五楼东" aria-label="收藏识别文字"></textarea><div class="row"><input type="file" id="wishlistImage" accept="image/png,image/jpeg,image/webp" hidden><button type="button" id="wishlistImagePick">添加截图</button><button type="button" id="wishlistImageClear" hidden>移除截图</button><select id="wishlistProvider" aria-label="收藏识别模型"></select><button type="button" class="primary" id="wishlistRecognize">识别预览</button></div><p class="muted" id="wishlistImageInfo"></p><div id="wishlistReview"></div></details><div id="wishlistEditor"></div><div id="wishlistItems"></div></section>
<section class="card" id="tab-prefs" hidden><h2>提醒设置</h2><button type="button" id="logoutAll" hidden>退出所有设备</button><form id="settings"><label class="field"><span><input id="enabled" type="checkbox"> 云端提醒总开关</span></label><label class="field"><span><input id="daily_enabled" type="checkbox"> 微信借阅汇总</span></label><label class="field"><span>提醒时间（北京时间）</span><select id="reminder_time"></select></label><label class="field"><span>微信汇总频率</span><select id="digest_frequency"><option value="daily">每天（有在借图书时）</option><option value="weekly">每周</option><option value="urgent">临近应还或续借时</option></select></label><label class="field" id="weekdayField"><span>每周哪天</span><select id="digest_weekday"><option value="1">星期一</option><option value="2">星期二</option><option value="3">星期三</option><option value="4">星期四</option><option value="5">星期五</option><option value="6">星期六</option><option value="7">星期日</option></select></label><label class="field"><span><input id="milestones_enabled" type="checkbox"> 微信还书与续借节点</span></label><label class="field"><span><input id="email_enabled" type="checkbox"> 云端邮件节点提醒</span></label><button type="submit">保存提醒设置</button></form><p class="muted">微信汇总频率不影响独立的关键日期提醒。两个渠道从设定时间起尝试发送，失败时可在22:00前重试；调度不是秒级准时。定时提醒不调用 AI。</p><p id="channelStatus" class="muted"></p><div class="row"><button type="button" id="testWechat">测试微信</button><button type="button" id="testEmail">测试邮件</button></div><details class="subsection"><summary>通知记录</summary><p class="muted">服务商接收不等于已收到；仅显示最近100条已有队列记录。</p><button type="button" id="notificationReload">刷新通知记录</button><div id="notificationList"></div></details><p class="muted">也可以在对话中说“提醒时间改成早上8点半”或“微信汇总改为每周一”。</p><a href="https://findhbeu.libsp.com/#/personalCenter" target="_blank" rel="noopener noreferrer">打开图书馆办理实际归还或续借</a><details class="subsection"><summary>AI 模型设置</summary><p class="muted">留空 API Key 保留当前密钥。新增密钥在云端加密保存，不会回显。恢复原配置将删除网页覆盖值，使用 Cloudflare 原有配置。连接测试可能产生少量 API 用量，不发送借阅数据。</p><div id="aiSettings"></div></details></section>
<section id="drafts" aria-label="待确认借阅操作"></section></div></main></body></html>`;
export const script = String.raw`
"use strict";
const $=id=>document.getElementById(id);
let token="", loans=[], today="", providers={}, history=[], busy=false, pastedImage=null, previewUrl="", sessionMode=false, thread=null, chatLoading=false;
const labels={add:"新增在借",edit:"编辑借阅",renew:"登记续借",return:"登记归还",history:"补录已归还历史",history_edit:"补充历史信息"};
function errorText(e){return e.message||"操作失败";}
function resetComposer(){ $("message").value="";setPicture(); }
function canSwitch(){if(busy||chatLoading)return false;return !$("drafts").children.length||confirm("当前有未确认的借阅建议。切换对话后需重新识别，继续吗？");}
function renderPending(){
 const root=$("pendingChat"),drafts=thread?.messages?.at(-1)?.drafts||[];
 root.replaceChildren();root.hidden=!drafts.length;
 $("askBtn").disabled=busy||(!$("provider").value&&!drafts.length);
 if(!drafts.length)return;
 const box=node("details",undefined,"draft");box.open=true;box.append(node("summary",drafts.length+" 项待登记 · 查看识别细节"));
 for(const [i,a] of drafts.entries()){
  const item=node("div",undefined,"audit-item");
  item.append(node("strong",(i+1)+". "+labels[a.action]+"：《"+(a.title||"待补充书名")+"》"),node("small",[a.author?"作者："+a.author:"作者未登记",a.barcode?"条码："+a.barcode:"条码未登记"].join(" · "),"muted"));
  if(a.action==="add"||a.action==="edit")item.append(node("div","借阅 "+(a.loan_date||"待补充")+" → 应还 "+(a.due_date||"待补充")),node("small","可续借："+(a.renewal_date||"未登记"),"muted"));
  if(["history","history_edit"].includes(a.action))item.append(node("div","已归还 · 借阅 "+(a.loan_date||"未知")+" · 实际归还 "+(a.returned_date||"未知")),node("small","原应还："+(a.due_date||"未登记"),"muted"));
  if(a.action==="renew")item.append(node("div","新应还日期："+(a.due_date||"待补充")));
  box.append(item);
 }
 box.append(node("p",drafts.length===1?"直接回复「确认」、说出更正内容，或取消。":"可以回复「都登记吧」，也可以只登记指定图书或纠正信息。","muted"));
 root.append(box);
 $("askBtn").disabled=busy?true:false;
}
function showThread(value){
 thread=value;history=[];$("conversation").replaceChildren();$("drafts").replaceChildren();
 $("emptyChat").hidden=Boolean(value?.messages?.length);
 for(const m of value?.messages||[])message(m.role,m.text,m.role==="assistant");
 $("chatDelete").disabled=!value;$("chatSelect").value=value?.id||"";renderPending();scrollLatest();
}
async function loadChatList(auto=false){
 const result=await api("/api/v2/chats");$("chatSelect").replaceChildren();
 const empty=node("option","新对话");empty.value="";$("chatSelect").append(empty);
 for(const c of result.chats){const o=node("option",c.title);o.value=c.id;$("chatSelect").append(o);}
 if(thread&&result.chats.some(c=>c.id===thread.id)){$("chatSelect").value=thread.id;$("chatDelete").disabled=false;}
 else if(auto&&result.chats.length)showThread(await api("/api/v2/chat?id="+encodeURIComponent(result.chats[0].id)));
 else if(thread)showThread(null);
}
async function ensureThread(){if(!thread){thread=await api("/api/v2/chats","POST",{});await loadChatList();}return thread;}
async function loadAudit(){
 const {events}=await api("/api/v2/audit");const list=$("auditList");list.replaceChildren();
 if(!events.length)list.append(node("p","暂无操作记录。","muted"));
 for(const e of events){const item=node("div",undefined,"audit-item"),row=node("div",undefined,"row"),title=node("div",labels[e.action]+" · "+e.title,"grow");row.append(title);
 if(e.can_undo)row.append(btn("撤销",async()=>{if(!confirm("撤销这条借阅操作？仅恢复本软件记录，不会撤回已发送提醒。"))return;try{await api("/api/v2/undo","POST",{id:e.id,confirm:true});notice("已撤销："+e.title);await refresh();await loadAudit();}catch(ex){notice(errorText(ex),true);}}));
 item.append(row,node("small",new Date(e.created_at).toLocaleString("zh-CN",{timeZone:"Asia/Shanghai"})+(e.undone_at?" · 已撤销":e.can_undo?"":" · 已有后续变更，不可撤销"),"muted"));list.append(item);}
}
async function loadAI(){
 const data=await api("/api/v2/ai-settings"),root=$("aiSettings");root.replaceChildren();
 if(data.legacy_encrypted_keys>0){const migration=node("div",undefined,"provider-config");migration.append(node("p","有 "+data.legacy_encrypted_keys+" 个旧加密密钥待迁移。先配置独立 AI 加密密钥；迁移完成前不要轮换原会话密钥。","muted"));const migrate=btn("迁移旧 AI 密钥",async()=>{if(!confirm("在云端重新加密现有 AI 密钥？不会显示明文。"))return;try{const r=await api("/api/v2/ai-rekey","POST",{confirm:true});notice("已迁移 "+r.migrated+" 项；剩余 "+r.remaining+" 项。");await loadAI();}catch(e){notice(errorText(e),true);}});migrate.disabled=!data.encryption_available;migration.append(migrate);root.append(migration);}
 const crossBox=node("div",undefined,"provider-config"),cross=node("input");cross.type="checkbox";cross.checked=data.cross_deepseek;
 const crossLabel=node("label");crossLabel.append(cross,document.createTextNode(" Gemini 临时故障时自动切换至 DeepSeek（按量计费）"));
 crossBox.append(node("h3","跨服务备用"),crossLabel,node("p","需先配置并测试 DeepSeek。开启后，Gemini 快速临时失败且重试仍失败时，最多调用一次已配置的 DeepSeek，优先于 Gemini 内部备用模型。截图仅在 DeepSeek Flash 支持时切换；文字、截图及必要借阅上下文将发送给 DeepSeek。不会因额度、认证错误自动切换。","muted"),btn("保存跨服务设置",async()=>{try{await api("/api/v2/ai-cross","PUT",{enabled:cross.checked});notice("跨服务备用设置已保存。");}catch(e){notice(errorText(e),true);}}));root.append(crossBox);
 for(const [provider,name] of [["gemini","Gemini"],["deepseek","DeepSeek"],["openai","OpenAI API"]]){
  const info=data.providers[provider],form=node("form",undefined,"provider-config");form.append(node("h3",name),node("small",(info.configured?"已配置":"未配置")+" · "+({encrypted:"网页加密密钥",worker:"Cloudflare 密钥",none:"无密钥",unreadable:"密钥无法解密，请重新填写或恢复原配置"})[info.key_source],"muted"));
  const model=node("input");model.type="text";model.value=info.model;model.required=true;model.maxLength=100;
  const key=node("input");key.type="password";key.autocomplete="new-password";key.placeholder="留空保留当前密钥";key.maxLength=1000;key.disabled=!data.encryption_available;
  for(const [label,el] of [["模型名称",model],["API Key",key]]){const lab=node("label",label,"field");lab.append(el);form.append(lab);}
  const policy=data.policy[provider],backup=node("input");backup.type="text";backup.value=policy.backup;backup.maxLength=100;backup.placeholder="留空不自动切换模型";
  const backupLabel=node("label","备用模型（同一服务、同一密钥）","field");backupLabel.append(backup);form.append(backupLabel);
  const retry=node("input");retry.type="checkbox";retry.checked=policy.retry;const retryLabel=node("label",undefined,"field");const retryLine=node("span");retryLine.append(retry,document.createTextNode(" 临时故障自动重试（最多一次重试及一次备用模型调用）"));retryLabel.append(retryLine);form.append(retryLabel);
  const policyRow=node("div",undefined,"row"),catalog=node("div",undefined,"muted");
  policyRow.append(btn("保存容错设置",async()=>{try{await api("/api/v2/ai-policy","PUT",{provider,backup:backup.value.trim(),retry:retry.checked});notice(name+" 容错设置已保存。");}catch(ex){notice(errorText(ex),true);}}),btn("测试备用模型",async()=>{try{notice("正在测试已保存备用模型…");const r=await api("/api/v2/ai-test","POST",{provider,source:"backup"});notice(name+" 备用模型连接正常："+r.ai.model);}catch(ex){notice(name+" 备用模型："+errorText(ex),true);}}),btn("查询模型目录",async()=>{try{notice("正在查询 "+name+" 模型目录…");const result=await api("/api/v2/ai-models","POST",{provider});catalog.replaceChildren();catalog.append(node("p","目录不代表实际可调用、免费或支持截图；选择后请核对费用和能力，再保存并测试。"+(result.truncated?"（列表已截断）":"")));const choices=node("select");const blank=node("option","选择模型名称");blank.value="";choices.append(blank);for(const m of result.models){const o=node("option",m);o.value=m;choices.append(o);}catalog.append(choices,btn("填入首选",()=>{if(choices.value)model.value=choices.value;}),btn("填入备用",()=>{if(choices.value)backup.value=choices.value;}));notice("已读取模型目录。");}catch(ex){notice(errorText(ex),true);}}));form.append(policyRow,catalog);
  const row=node("div",undefined,"row"),save=node("button","保存","primary");save.type="submit";row.append(save,btn("测试连接",async()=>{try{notice("正在测试 "+name+"…");await api("/api/v2/ai-test","POST",{provider});notice(name+" 已连接（测试使用已保存配置）。");}catch(ex){notice(name+" 当前配置："+errorText(ex),true);}}),btn("测试原配置",async()=>{try{notice("正在测试 "+name+" 的 Cloudflare 原配置…");await api("/api/v2/ai-test","POST",{provider,source:"worker"});notice(name+" 原配置连接正常；当前设置未修改。");}catch(ex){notice(name+" 原配置："+errorText(ex),true);}}),btn("恢复原配置",async()=>{if(!confirm("删除该服务的网页覆盖配置，恢复 Cloudflare 原有设置？"))return;try{await api("/api/v2/ai-settings","PUT",{provider,reset:true});await refresh();await loadAI();notice("已恢复原配置。");}catch(ex){notice(errorText(ex),true);}}));form.append(row);
  form.addEventListener("submit",async ev=>{ev.preventDefault();save.disabled=true;try{await api("/api/v2/ai-settings","PUT",{provider,model:model.value,api_key:key.value});key.value="";await refresh();await loadAI();notice("AI 配置已保存。");}catch(ex){notice(errorText(ex),true);save.disabled=false;}});root.append(form);
 }
 if(!data.encryption_available)root.append(node("p","当前没有可用的密钥加密配置；可修改模型或恢复原 Worker 配置。","muted"));
 const detail=node("details",undefined,"subsection"),summary=node("summary","AI 调用记录（最近100次）"),list=node("div");detail.append(summary,btn("刷新调用记录",async()=>{try{const {events}=await api("/api/v2/ai-events");list.replaceChildren();if(!events.length)list.append(node("p","暂无记录。","muted"));for(const e of events){const item=node("div",undefined,"audit-item");item.append(node("div",e.provider+" · "+e.model),node("small",new Date(e.created_at).toLocaleString("zh-CN",{timeZone:"Asia/Shanghai"})+" · "+(e.kind==="test"?"连接测试":"对话")+" · "+(e.result==="ok"?"成功":e.result)+(e.http_status?" · HTTP "+e.http_status:"")+" · "+(e.elapsed_ms/1000).toFixed(1)+" 秒"));list.append(item);}}catch(ex){notice(errorText(ex),true);}}),list);root.append(detail);
}
let chatPinned=true;
function updateChatJump(){
 const el=$("chatScroll");chatPinned=el.scrollHeight-el.clientHeight-el.scrollTop<=48;$("chatJump").hidden=chatPinned;
}
function scrollLatest(){
 chatPinned=true;
 requestAnimationFrame(()=>{const el=$("chatScroll");el.scrollTop=el.scrollHeight;updateChatJump();});
}
$("chatScroll").addEventListener("scroll",updateChatJump,{passive:true});
$("chatJump").addEventListener("click",scrollLatest);
function fitChatViewport(){
 const viewport=window.visualViewport;
 if(viewport&&viewport.scale===1)document.documentElement.style.setProperty("--chat-height",Math.round(viewport.height)+"px");
 else document.documentElement.style.removeProperty("--chat-height");
}
window.addEventListener("resize",fitChatViewport,{passive:true});
window.visualViewport?.addEventListener("resize",fitChatViewport,{passive:true});
fitChatViewport();
if(typeof ResizeObserver==="function")new ResizeObserver(()=>{if(chatPinned)scrollLatest();else updateChatJump();}).observe($("chatScroll"));
function showTab(tab){
  if(!["chat","loans","wishlist","prefs"].includes(tab))return;
  document.body.classList.toggle("chat-layout",tab==="chat");
  for(const name of ["chat","loans","wishlist","prefs"])$("tab-"+name).hidden=name!==tab;
  if(tab==="chat")scrollLatest();
  document.querySelectorAll("[data-tab]").forEach(el=>el.setAttribute("aria-selected",String(el.dataset.tab===tab)));
  if(tab==="loans")loadAudit().catch(e=>notice(errorText(e),true));
  if(tab==="wishlist"){syncWishlistProviders();loadWishlist().catch(e=>notice(errorText(e),true));}
  if(tab==="prefs")loadAI().catch(e=>notice(errorText(e),true));
}
document.querySelectorAll("[data-tab]").forEach(el=>el.addEventListener("click",()=>showTab(el.dataset.tab)));
function setPicture(file=null){
  if(file&&(!["image/png","image/jpeg","image/webp"].includes(file.type)||file.size>12000000)){notice("请选择不超过12 MB的 PNG、JPEG 或 WebP 图片。",true);return;}
  if(previewUrl){URL.revokeObjectURL(previewUrl);previewUrl="";}
  pastedImage=file;$("image").value="";$("attachment").hidden=!file;
  if(file){previewUrl=URL.createObjectURL(file);$("imagePreview").src=previewUrl;$("pasteHint").textContent="待发送图片 · "+Math.round(file.size/1024)+" KB";}
  else{$("imagePreview").removeAttribute("src");$("pasteHint").textContent="";}
}
const notice=(text,bad=false)=>{$("notice").textContent=text;$("notice").className=bad?"error":"";};
function node(tag,text,cls){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;}
function btn(text,fn,cls){const b=node("button",text,cls);b.type="button";b.addEventListener("click",fn);return b;}
function dayDiff(d){return Math.round((Date.parse(d+"T00:00:00Z")-Date.parse(today+"T00:00:00Z"))/86400000);}
function describe(d){if(!d)return "未知";const n=dayDiff(d);return d+(n>0?"（剩 "+n+" 天）":n===0?"（今天）":"（已过 "+(-n)+" 天）");}
function estimatedRenewal(loan){return loan.renewal_source==="estimated"?loan.estimated_renewal:null;}
async function api(path,method="GET",data){
  const headers={"X-Borrow-Client":"web"};
  if(token)headers.Authorization="Bearer "+token;
  if(data!==undefined)headers["Content-Type"]="application/json";
  const r=await fetch(path,{method,headers,body:data===undefined?undefined:JSON.stringify(data),cache:"no-store",redirect:"error",credentials:"same-origin"});
  let result;try{result=await r.json();}catch{throw Error("服务器响应异常");}
  if(r.status===401&&sessionMode){location.replace("/app?login=expired");throw Error("登录已过期，请重新登录");}
  if(!r.ok)throw Error((({unauthorized:"密钥错误或会话已锁定","security-rate-limit":"本系统请求频率已达到上限，请稍后再试。","security-rate-unavailable":"安全限流暂不可用，请稍后再试。","session-store-unavailable":"会话撤销暂不可用，请重试。","ai-rekey-unreadable":"旧密钥无法解密，未完成迁移，请核对原签名密钥。","ai-not-configured":"尚未配置该 AI 服务","ai-provider-failed":"AI 服务暂不可用，请检查模型配置","ai-key-invalid":"AI 服务拒绝了 API Key，请核对密钥是否有效。","ai-region-unavailable":"AI 服务不支持当前服务器请求所在地区或项目区域。","ai-quota":"AI 服务额度不足或达到频率限制（429），请检查用量及额度。","ai-billing":"AI 服务计费或余额异常（402）。","ai-permission":"AI 服务拒绝访问（403），请检查项目、密钥权限及模型可用性。","ai-model-unavailable":"AI 服务找不到模型或模型不可用（404），请核对模型名称。","ai-request-invalid":"AI 服务拒绝请求格式或配置（400/422）。","ai-timeout":"AI 请求超时，请稍后重试。","ai-network":"云端无法连接 AI 服务，请稍后重试。","ai-service-unavailable":"AI 服务端暂时异常（5xx），请稍后重试。","ai-redirect":"AI 服务返回异常重定向，已安全阻止。","ai-blocked":"AI 服务拦截了本次内容，请检查输入。","ai-output-limit":"AI 输出达到长度限制，请缩短输入重试。","invalid-ai-response":"AI 返回了无法解析的结果，请重试。","image-provider-required":"请选择支持图片的模型","duplicate-or-already-applied":"图书身份重复、无法区分，或该操作已执行","record-changed":"记录已变化，请刷新后重新确认","invalid-date-order":"日期顺序不正确","invalid-date":"请填写有效日期","invalid-renewal":"新应还日必须晚于旧日期且仍可续借","mail-not-ready":"云端邮件通道尚未配置","invalid-settings":"提醒设置不正确","push-not-configured":"微信通道尚未配置","test-already-sent-or-cooling-down":"今天已完成测试，或正在等待重试冷却","push-provider-not-confirmed":"微信服务商未确认接收","mail-provider-not-confirmed":"邮件服务商未确认接收","manager-failed":"管理接口异常，请稍后刷新重试","chat-changed":"对话已在其他设备更新，请刷新历史后重试","chat-not-found":"该对话已删除，请新建对话","chat-limit":"最多保留100个对话，请删除不需要的历史","undo-unavailable":"记录已发生后续变更或已撤销，无法安全撤销","ai-encryption-unavailable":"密钥加密暂不可用","invalid-model":"请输入有效模型名称","invalid-api-key":"API Key 格式不正确","backup-not-configured":"请先填写并保存备用模型","invalid-ai-policy":"备用模型名称或容错配置不正确","choose-draft":"想登记哪几本？可以说「都登记吧」或指定其中一本。","batch-conflict":"记录可能已变化或存在重复，本次操作未能确认成功。请刷新后核对。","no-pending-draft":"没有待确认的借阅建议，请先提供借阅信息。","invalid-barcode":"图书条码格式不正确，请核对并更正。","history-date-required":"历史借阅需要明确借阅日期，以区分同一本书的多次借阅。"})[result.error]||result.error||"操作失败")+(Number.isInteger(result.upstream_status)?"（HTTP "+result.upstream_status+"）":""));
  return result;
}
let wishlist=[],wishlistSeq=0;
const wishlistFields=[["title","书名",200],["author","作者",160],["isbn","ISBN",32],["call_number","索书号",100],["barcode","图书条码号",80],["location","馆藏位置",160],["floor","楼层（留空时尝试从馆藏位置识别）",16],["note","备注",1000]];
const wishlistError=e=>({"wishlist-title-required":"请填写书名","wishlist-invalid-isbn":"请填写10位或13位ISBN，或留空","wishlist-invalid":"收藏信息格式不正确","wishlist-duplicate":"这本书已收藏，请检查条码或现有记录"})[e.message]||errorText(e);
async function loadWishlist(){
 const seq=++wishlistSeq;const data=await api("/api/v2/wishlist");
 if(seq!==wishlistSeq)return;wishlist=data.items;
 const sel=$("wishlistFloor"),value=sel.value;
 sel.replaceChildren(new Option("全部楼层",""));
 for(const floor of [...new Set(wishlist.map(x=>x.floor).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"zh-CN",{numeric:true})))sel.append(new Option(floor,floor));
 if(wishlist.some(x=>!x.floor))sel.append(new Option("未登记楼层","__unknown__"));
 if([...sel.options].some(o=>o.value===value))sel.value=value;
 renderWishlist();
}
function renderWishlist(){
 const q=$("wishlistSearch").value.trim().toLowerCase(),floor=$("wishlistFloor").value;
 const rows=wishlist.filter(x=>(!floor||(floor==="__unknown__"?!x.floor:x.floor===floor))&&(!q||wishlistFields.some(([k])=>String(x[k]||"").toLowerCase().includes(q))));
 $("wishlistSummary").textContent="共 "+wishlist.length+" 本 · 显示 "+rows.length+" 本";
 const root=$("wishlistItems");root.replaceChildren();
 if(!rows.length)root.append(node("p",wishlist.length?"没有符合条件的收藏":"暂无收藏，可先手动新增。","muted"));
 for(const book of rows){
  const card=node("article",undefined,"book");card.append(node("strong",book.title));
  for(const [k,label] of [["author","作者"],["location","馆藏位置"],["floor","楼层"],["call_number","索书号"],["isbn","ISBN"],["barcode","条码"],["note","备注"]])if(book[k])card.append(node("div",label+"："+book[k],"muted"));
  const matched=book.barcode&&active().some(x=>x.barcode===book.barcode);
  if(matched)card.append(node("div","同条码图书已在借","muted"));
  const row=node("div",undefined,"row");
  const borrow=btn("登记借阅",()=>{showTab("loans");makeDraft({action:"add",title:book.title,author:book.author,barcode:book.barcode,loan_date:today});$("drafts").scrollIntoView({behavior:"smooth"});});
  borrow.disabled=Boolean(matched);row.append(borrow,btn("编辑",()=>editWishlist(book)),btn("删除",async()=>{if(!confirm("删除这条收藏？不会删除任何借阅记录。"))return;try{await api("/api/v2/wishlist","DELETE",{id:book.id,revision:book.revision,confirm:true});await loadWishlist();notice("已删除收藏。");}catch(e){notice(wishlistError(e),true);}},"danger"));card.append(row);root.append(card);
 }
}
function editWishlist(book={}){
 const root=$("wishlistEditor");
 if(root.children.length&&!confirm("放弃尚未保存的收藏编辑？"))return;
 const form=node("form",undefined,"draft"),values={};form.append(node("strong",book.id?"编辑收藏":"新增收藏"));
 for(const [k,label,max] of wishlistFields){
  const lab=node("label",undefined,"field"),input=node(k==="note"?"textarea":"input");lab.append(node("span",label));input.maxLength=max;input.required=k==="title";input.value=book[k]||"";lab.append(input);form.append(lab);values[k]=input;
 }
 const id=book.id||crypto.randomUUID(),row=node("div",undefined,"row"),save=node("button","确认保存","primary");save.type="submit";row.append(save,btn("取消",()=>root.replaceChildren()));form.append(row);
 form.addEventListener("submit",async ev=>{ev.preventDefault();if(save.disabled)return;save.disabled=true;const input={id,revision:book.revision,confirm:true};for(const [k,el] of Object.entries(values))input[k]=el.value;try{await api("/api/v2/wishlist","POST",input);root.replaceChildren();notice("收藏已保存。");try{await loadWishlist();}catch(e){notice("收藏已保存，但刷新失败："+wishlistError(e),true);}}catch(e){notice(wishlistError(e),true);save.disabled=false;}});
 root.replaceChildren(form);form.scrollIntoView({behavior:"smooth"});
}
let wishlistFile=null,wishlistImportBusy=false;
function syncWishlistProviders(){
 const sel=$("wishlistProvider"),old=sel.value;sel.replaceChildren();
 for(const opt of $("provider").options)sel.append(opt.cloneNode(true));
 if([...sel.options].some(x=>x.value===old&&!x.disabled))sel.value=old;else sel.value=$("provider").value;
}
function setWishlistFile(file=null){
 if(wishlistImportBusy)return;
 if(file&&(!["image/png","image/jpeg","image/webp"].includes(file.type)||file.size>12000000)){notice("请选择不超过12 MB的 PNG、JPEG 或 WebP 图片。",true);return;}
 wishlistFile=file;$("wishlistImage").value="";$("wishlistImageClear").hidden=!file;$("wishlistImageInfo").textContent=file?"待识别截图 · "+Math.round(file.size/1024)+" KB":"";
}
$("wishlistImagePick").addEventListener("click",()=>{if(!wishlistImportBusy)$("wishlistImage").click();});
$("wishlistImage").addEventListener("change",()=>{if($("wishlistImage").files[0])setWishlistFile($("wishlistImage").files[0]);});
$("wishlistImageClear").addEventListener("click",()=>setWishlistFile());
document.addEventListener("paste",ev=>{
 if($("workspace").hidden||$("tab-wishlist").hidden||wishlistImportBusy)return;
 const file=Array.from(ev.clipboardData?.items||[]).find(x=>x.kind==="file"&&["image/png","image/jpeg","image/webp"].includes(x.type))?.getAsFile();
 if(file){ev.preventDefault();$("wishlistImport").open=true;setWishlistFile(file);}
});
function wishlistReview(result){
 const root=$("wishlistReview");root.replaceChildren();
 const rows=[];
 root.append(node("p","识别到 "+result.items.length+" 条候选"+(result.omitted?"，另有 "+result.omitted+" 条缺少有效书名或无法解析":"")+"。请核对后勾选保存；疑似重复默认不勾选。","muted"));
 if(!result.items.length)return;
 const form=node("form");
 for(const book of result.items){
  const card=node("div",undefined,"draft"),lab=node("label",undefined,"row"),check=node("input");check.type="checkbox";check.checked=!book.possible_duplicate;lab.append(check,node("strong",book.title));card.append(lab);
  const status=node("p",book.possible_duplicate?"疑似重复收藏，请核对后决定是否勾选。":"","muted");card.append(status);
  if(book.warnings?.length)card.append(node("p","有字段格式不明确，已留空，请核对。","muted"));
  const meta=node("div",undefined,"muted");card.append(meta);const details=node("details"),summary=node("summary","核对 / 编辑书目信息");details.append(summary);const values={};
  const updateMeta=()=>{meta.textContent=wishlistFields.filter(([k])=>k!=="title"&&values[k]?.value).map(([k,label])=>label.split("（")[0]+"："+values[k].value).join(" · ")||"其余书目信息未识别。";};
  for(const [k,label,max] of wishlistFields){const field=node("label",undefined,"field"),el=node(k==="note"?"textarea":"input");el.maxLength=max;el.value=book[k]||"";field.append(node("span",label),el);details.append(field);values[k]=el;el.addEventListener("input",()=>{if(k==="title")lab.lastChild.textContent=el.value||"未填写书名";updateMeta();});}
  updateMeta();card.append(details);form.append(card);rows.push({id:crypto.randomUUID(),check,values,status,card});
 }
 const save=node("button","确认收藏所选图书","primary");save.type="submit";form.append(save,btn("放弃预览",()=>{if(!wishlistImportBusy)root.replaceChildren();}));
 form.addEventListener("submit",async ev=>{
  ev.preventDefault();if(wishlistImportBusy)return;
  const selected=rows.filter(x=>x.check.checked&&!x.card.hidden);if(!selected.length){notice("请勾选要收藏的图书。",true);return;}
  const items=selected.map(x=>({id:x.id,...Object.fromEntries(Object.entries(x.values).map(([k,v])=>[k,v.value]))}));
  if(items.some(x=>!x.title.trim())){notice("所选图书必须填写书名。",true);return;}
  wishlistImportBusy=true;save.disabled=true;$("wishlistRecognize").disabled=true;
  try{
   const res=await api("/api/v2/wishlist/batch","POST",{confirm:true,items});let saved=0,duplicates=0;
   for(const item of res.items){const row=rows.find(x=>x.id===item.id);if(!row)continue;if(item.status==="saved"){saved++;row.card.hidden=true;row.check.checked=false;}else{duplicates++;row.check.checked=false;row.status.textContent="与已有收藏重复，未保存；可核对后编辑。";}}
   notice("已收藏 "+saved+" 本"+(duplicates?"，跳过重复 "+duplicates+" 本":"")+"。");
   if(rows.every(x=>x.card.hidden))root.replaceChildren();
   try{await loadWishlist();}catch(e){notice("保存已完成，但刷新失败："+wishlistError(e),true);}
  }catch(e){notice(wishlistError(e),true);}finally{wishlistImportBusy=false;save.disabled=false;$("wishlistRecognize").disabled=false;}
 });
 root.append(form);
}
async function recognizeWishlist(replaceApproved=false){
 if(wishlistImportBusy)return;
 const text=$("wishlistText").value.trim(),provider=$("wishlistProvider").value;
 if(!text&&!wishlistFile){notice("请先输入书目信息或添加截图。",true);return;}
 if(!provider){notice("请先配置 AI 服务。",true);return;}
 if(!replaceApproved&&$("wishlistReview").children.length&&!confirm("替换尚未保存的识别预览？"))return false;
 wishlistImportBusy=true;$("wishlistRecognize").disabled=true;
 try{const image=await picture(wishlistFile);const result=await api("/api/v2/wishlist/preview","POST",{text,provider,image});wishlistReview(result);notice("识别完成，请核对并确认收藏。");return true;}
 catch(e){notice(wishlistError(e),true);return false;}finally{wishlistImportBusy=false;$("wishlistRecognize").disabled=false;}
}
$("wishlistRecognize").addEventListener("click",()=>recognizeWishlist());
$("wishlistAI").addEventListener("click",()=>{$("wishlistImport").open=true;$("wishlistImport").scrollIntoView({block:"nearest",behavior:"smooth"});});
function wishlistChatIntent(text,hasImage){
 const t=String(text||"").trim().replace(/[。！!]+$/,"").trim();
 // Only unambiguous, affirmative commands are routed. Queries, negation and mixed actions stay in chat.
 if(/^(?:请|麻烦)?(?:帮我)?(?:收藏|加入收藏(?:书单)?|添加到收藏(?:书单)?)\s*《[^《》\n]+》(?:\s*[、，,]\s*《[^《》\n]+》)*$/.test(t))return true;
 return Boolean(hasImage&&/^(?:请|麻烦)?(?:帮我)?(?:收藏(?:这[些几本]+书?|图中(?:的)?书|截图中(?:的)?书)?|把(?:这[些几本]+书?|图中(?:的)?书|截图中(?:的)?书)(?:收藏起来|加入收藏(?:书单)?|添加到收藏(?:书单)?))$/.test(t));
}
async function startWishlistFromChat(){
 if(busy||chatLoading||wishlistImportBusy)return;
 const text=$("message").value.trim(),file=pastedImage||$("image").files[0]||null,provider=$("provider").value;
 if(!text&&!file){showTab("wishlist");$("wishlistImport").open=true;return;}
 if(($("wishlistReview").children.length||$("wishlistText").value.trim()||wishlistFile)&&!confirm("用当前对话输入替换收藏识别区的未完成内容？"))return;
 busy=true;$("askBtn").disabled=true;$("message").disabled=true;$("addImage").disabled=true;$("clearImage").disabled=true;$("chatWishlist").disabled=true;
 try{
  showTab("wishlist");$("wishlistImport").open=true;$("wishlistText").value=text;setWishlistFile(file);
  if(provider&&[...$("wishlistProvider").options].some(x=>x.value===provider&&!x.disabled))$("wishlistProvider").value=provider;
  if(await recognizeWishlist(true))resetComposer();
 }finally{busy=false;$("askBtn").disabled=!$("provider").value&&!thread?.messages?.at(-1)?.drafts?.length;$("message").disabled=false;$("addImage").disabled=false;$("clearImage").disabled=false;$("chatWishlist").disabled=false;}
}
$("chatWishlist").addEventListener("click",()=>startWishlistFromChat());
$("wishlistAdd").addEventListener("click",()=>editWishlist());
$("wishlistReload").addEventListener("click",()=>loadWishlist().catch(e=>notice(wishlistError(e),true)));
$("wishlistSearch").addEventListener("input",renderWishlist);
$("wishlistFloor").addEventListener("change",renderWishlist);
function active(){return loans.filter(x=>x.status==="active");}
function render(){
  const a=active();$("summary").textContent="在借 "+a.length+" 本 · 北京时间 "+today;
  $("books").replaceChildren();$("history").replaceChildren();
  if(!a.length)$("books").append(node("p","暂无在借记录","muted"));
  for(const loan of loans){
    const card=node("div",undefined,"book");card.append(node("strong",loan.title),node("div","作者："+(loan.author||"未登记")+" · 图书条码："+(loan.barcode||"未登记"),"muted"),node("div","借阅："+(loan.loan_date||"未知")+"　应还："+describe(loan.due_date)));
    if(loan.status==="active"&&loan.renewal_date&&!loan.renewal_changed&&loan.renew_remaining!==0)card.append(node("div","可续借："+describe(loan.renewal_date)+"（已登记）"));
    else if(loan.status==="active"&&estimatedRenewal(loan))card.append(node("div","预计可续借："+describe(estimatedRenewal(loan))));
    if(loan.status==="active"){
      const row=node("div",undefined,"row");
      for(const [type,label] of [["edit","编辑"],["renew","已续借"],["return","已归还"]])row.append(btn(label,()=>{makeDraft({action:type,key:loan.key,title:loan.title,loan_date:loan.loan_date,due_date:loan.due_date,renewal_date:loan.renewal_date});$("drafts").scrollIntoView({behavior:"smooth"});}));
      card.append(row);$("books").append(card);
    }else {card.append(node("div","实际归还："+(loan.returned_date||"未登记"),"muted"));$("history").append(card);}
  }
}
async function refresh(){
  const data=await api("/api/v2/loans");loans=data.loans;today=data.today;providers=data.providers;
  const current=$("provider").value;$("provider").replaceChildren();
  for(const [value,label] of [["gemini","Gemini（文字与截图）"],["deepseek","DeepSeek（Flash 支持截图）"],["openai","OpenAI API（兼容模型）"]]){
    const opt=node("option",label+(providers[value]?"":" · 未配置"));opt.value=value;opt.disabled=!providers[value];$("provider").append(opt);
  }
  const chosen=providers[current]?current:["gemini","deepseek","openai"].find(x=>providers[x]);
  if(!chosen){const opt=node("option","尚未配置 AI 模型");opt.value="";$("provider").prepend(opt);}
  $("provider").value=chosen||"";$("askBtn").disabled=busy||(!chosen&&!thread?.messages?.at(-1)?.drafts?.length);
  $("modelStatus").textContent=chosen?"AI 服务已配置；识别结果需确认。":"尚未配置 AI 服务；可使用 ChatGPT Plus 手动导入或手动新增。";
  render();const s=await api("/api/settings");for(const k of ["enabled","daily_enabled","milestones_enabled","email_enabled"])$(k).checked=s[k]===true;
  for(const k of ["reminder_time","digest_frequency","digest_weekday"])$(k).value=String(s[k]);
  $("weekdayField").hidden=s.digest_frequency!=="weekly";
  $("channelStatus").textContent="微信："+(s.wechat_configured?"已配置":"未配置")+" · 邮件："+(s.email_configured?"已配置":"未配置");
  $("testWechat").disabled=!s.wechat_configured;$("testEmail").disabled=!s.email_configured;
}
function message(who,text,preview=false){
  $("emptyChat").hidden=true;const e=node("div",undefined,"message "+who);
  e.append(node("span",who==="user"?"你":who==="system"?"系统":"借阅管家","role"),node("div",text));
  if(preview)e.append(node("small","仅为识别或查询结果，未修改借阅记录。","preview-status"));
  $("conversation").append(e);
}
function makeDraft(a,draftChat=null){
  const box=node("form",undefined,"draft"), action=a.action;
  const old=active().find(l=>l.key===a.key);
  const labels={add:"新增借阅",edit:"编辑借阅",renew:"登记已续借",return:"登记已归还"};
  box.append(node("strong",labels[action]||action));
  const values={};
  const field=(key,label,type,value,required=true)=>{
    const lab=node("label",undefined,"field");lab.append(node("span",label));const e=node("input");e.type=type;e.value=value||"";e.required=required;
    if(type==="text")e.maxLength=160;lab.append(e);box.append(lab);values[key]=e;return e;
  };
  if(action!=="add"){
    if(!old||(a.expected&&old.confirmed_at!==a.expected)){box.append(node("p","目标记录已变化，请刷新后重新识别。"),btn("取消",()=>box.remove()));$("drafts").append(box);return;}
    box.append(node("p",old.title+" · "+(old.author||"作者未登记")+" · "+(old.barcode||"条码未登记")+" · 原应还 "+old.due_date));
  }
  if(action==="add"||action==="edit"){
    field("title","书名","text",a.title||old?.title);
    field("author","作者（可留空）","text",a.author??old?.author,false);
    field("barcode","图书条码号（可留空）","text",a.barcode??old?.barcode,false).maxLength=80;
    field("loan_date","借阅日期","date",a.loan_date||old?.loan_date);
    field("due_date","应还日期","date",a.due_date||old?.due_date);
    field("renewal_date","可续借日期（可留空）","date",a.renewal_date??old?.renewal_date,false);
  }else if(action==="renew")field("due_date","续借后的新应还日期","date",a.due_date===old?.due_date?"":a.due_date);
  else box.append(node("p","只更新本软件的归还状态，不办理图书馆实际还书。","muted"));
  const request_id=crypto.randomUUID();const row=node("div",undefined,"row");const save=node("button","确认"+labels[action],"primary");save.type="submit";row.append(save,btn("取消",()=>box.remove()));box.append(row);
  box.addEventListener("submit",async ev=>{
    ev.preventDefault();if(save.disabled)return;if(busy||chatLoading){notice("请等当前对话请求结束后再确认。",true);return;}save.disabled=true;
    const input={action,confirm:true,request_id,key:old?.key,expected:old?.confirmed_at,chat_id:draftChat};
    for(const [k,v] of Object.entries(values))input[k]=v.value;
    let result;try{result=await api("/api/v2/confirm","POST",input);}
    catch(e){notice(e.message,true);save.disabled=false;return;}
    box.remove();const receipt=result.receipt;
    if(result.chat&&thread?.id===result.chat.id){thread=result.chat;message("system",receipt);}
    else if(draftChat===thread?.id)message("system",receipt);
    notice(receipt);
    try{await refresh();await loadAudit();}catch(e){notice("记录已保存，但刷新失败："+e.message,true);}
  });$("drafts").append(box);
}
async function picture(file){
  if(!file)return null;if(!["image/png","image/jpeg","image/webp"].includes(file.type)||file.size>12000000)throw Error("请选择不超过 12 MB 的 PNG、JPEG 或 WebP 图片");
  const image=await createImageBitmap(file);
  try{
    const scale=Math.min(1,1800/Math.max(image.width,image.height));const canvas=document.createElement("canvas");
    canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));
    const ctx=canvas.getContext("2d");ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);
    const data=canvas.toDataURL("image/jpeg",.86).split(",")[1];if(!data||data.length>2800000)throw Error("图片太大，请裁剪后重试");return {mime:"image/jpeg",data};
  }finally{image.close();}
}
function openWorkspace(){ document.body.classList.add("chat-layout");$("token").value="";$("login").hidden=true;$("workspace").hidden=false;$("logout").hidden=false;$("logout").textContent=sessionMode?"退出登录":"锁定";$("logoutAll").hidden=!sessionMode;notice("");chatLoading=true;loadChatList(true).catch(e=>notice(errorText(e),true)).finally(()=>{chatLoading=false;}); }
async function initLogin(){
  const reason=new URLSearchParams(location.search).get("login");
  if(reason){historyReplace();notice(({expired:"登录已过期，请重新登录。","not-configured":"GitHub 登录尚未配置。","invalid-state":"登录已超时或验证失败，请重试。","not-allowed":"此 GitHub 账号未获授权。","scope-rejected":"OAuth 权限超出要求，请使用专用 OAuth App。","github-error":"GitHub 登录未完成，请重试。","client-credentials":"GitHub Client ID 或 Client Secret 不匹配，请核对同一个 OAuth App。","callback-mismatch":"GitHub 回调地址不匹配，请检查 OAuth App 的 Authorization callback URL。","verification-code":"授权码或 PKCE 校验失败，请重新点击 GitHub 登录。","email-unverified":"GitHub 主邮箱尚未验证。","access-denied":"GitHub 授权被拒绝。","exchange-network":"无法连接 GitHub 授权服务。","exchange-http":"GitHub 授权交换返回 HTTP 错误。","exchange-redirect":"GitHub 授权交换返回了异常重定向，已安全拦截。","user-redirect":"GitHub 用户查询返回了异常重定向，已安全拦截。","exchange-response":"GitHub 授权服务未返回有效访问令牌。","user-network":"无法连接 GitHub 用户身份接口。","user-http":"GitHub 用户身份查询被拒绝。","user-response":"GitHub 用户身份响应无法验证。","session-sign":"已验证 GitHub 身份，但建立安全会话失败。"})[reason]||"登录未完成。",true);}
  try{
    const r=await api("/auth/session");
    $("githubLogin").hidden=!r.github_configured;
    $("loginStatus").textContent=r.github_configured?"使用已授权的 GitHub 账号，登录状态可保留30天。":"GitHub 登录尚未配置，可先使用备用管理密钥。";
    $("backupLogin").open=!r.github_configured;
    if(r.authenticated){sessionMode=true;await refresh();openWorkspace();}
  }catch(e){$("loginStatus").textContent="登录状态检查失败，可使用备用密钥。";$("backupLogin").open=true;notice(e.message,true);}
}
function historyReplace(){window.history.replaceState(null,"","/app");}
$("unlock").addEventListener("submit",async ev=>{ev.preventDefault();token=$("token").value.trim();try{await refresh();sessionMode=false;openWorkspace();}catch(e){token="";notice(e.message,true);}});
$("logoutAll").addEventListener("click",async()=>{if(!confirm("退出所有设备？所有现有 GitHub 登录会话将失效。"))return;try{await api("/auth/logout-all","POST",{});token="";location.replace("/app");}catch(e){notice("退出失败："+e.message,true);}});
$("logout").addEventListener("click",async()=>{try{await api("/auth/logout","POST",{});token="";location.replace("/app");}catch(e){notice("退出失败："+e.message,true);}});
$("message").addEventListener("paste",ev=>{
  const file=Array.from(ev.clipboardData?.items||[]).find(x=>x.kind==="file"&&["image/png","image/jpeg","image/webp"].includes(x.type))?.getAsFile();
  if(file){ev.preventDefault();if(!busy)setPicture(file);}
});
$("addImage").addEventListener("click",()=>{if(!busy)$("image").click();});
$("image").addEventListener("change",()=>{const file=$("image").files[0];if(file&&!busy)setPicture(file);});
$("ask").addEventListener("dragover",ev=>{ev.preventDefault();if(!busy)$("ask").classList.add("dragover");});
$("ask").addEventListener("dragleave",ev=>{if(!$("ask").contains(ev.relatedTarget))$("ask").classList.remove("dragover");});
$("ask").addEventListener("drop",ev=>{ev.preventDefault();$("ask").classList.remove("dragover");if(!busy&&ev.dataTransfer?.files[0])setPicture(ev.dataTransfer.files[0]);});
$("message").addEventListener("keydown",ev=>{if(ev.key==="Enter"&&!ev.shiftKey&&!ev.isComposing&&!busy&&($("provider").value||thread?.messages?.at(-1)?.drafts?.length)){ev.preventDefault();$("ask").requestSubmit();}});
$("clearImage").addEventListener("click",()=>setPicture());
initLogin();
$("reload").addEventListener("click",()=>refresh().then(()=>notice("记录已刷新。")).catch(e=>notice(e.message,true)));
$("manual").addEventListener("click",()=>{makeDraft({action:"add",loan_date:today});$("drafts").scrollIntoView({behavior:"smooth"});});
$("clear").addEventListener("click",()=>{if(!canSwitch())return;showThread(null);resetComposer();notice("");});
$("chatSelect").addEventListener("change",async()=>{const id=$("chatSelect").value;if(!canSwitch()){$("chatSelect").value=thread?.id||"";return;}chatLoading=true;try{showThread(id?await api("/api/v2/chat?id="+encodeURIComponent(id)):null);resetComposer();notice("");}catch(e){$("chatSelect").value=thread?.id||"";notice(errorText(e),true);}finally{chatLoading=false;}});
$("chatRefresh").addEventListener("click",async()=>{if(!canSwitch())return;chatLoading=true;try{await loadChatList(!thread);if(thread)showThread(await api("/api/v2/chat?id="+encodeURIComponent(thread.id)));notice("历史对话已刷新。");}catch(e){notice(errorText(e),true);}finally{chatLoading=false;}});
$("chatDelete").addEventListener("click",async()=>{if(busy||chatLoading||!thread||!confirm("删除此对话的云端历史？不会删除借阅记录。"))return;chatLoading=true;try{await api("/api/v2/chat?id="+encodeURIComponent(thread.id),"DELETE");showThread(null);resetComposer();await loadChatList();notice("对话已删除。");}catch(e){notice(errorText(e),true);}finally{chatLoading=false;}});
$("auditReload").addEventListener("click",()=>loadAudit().catch(e=>notice(errorText(e),true)));
$("ask").addEventListener("submit",async ev=>{
  ev.preventDefault();if(busy||chatLoading)return;
  if(wishlistChatIntent($("message").value,Boolean(pastedImage||$("image").files[0]))){await startWishlistFromChat();return;}
  busy=true;$("askBtn").disabled=true;$("message").disabled=true;$("addImage").disabled=true;$("clearImage").disabled=true;
  try{
    const text=$("message").value.trim();const image=await picture(pastedImage||$("image").files[0]);if(!text&&!image)throw Error("请输入借阅信息或选择截图");
    const chat=await ensureThread();notice("正在理解请求，必要时查询借阅记录或此前截图识别结果…");
    const result=await api("/api/v2/interpret","POST",{provider:$("provider").value,text,image,chat_id:chat.id,revision:chat.revision});
    thread=result.chat;message("user",text+(image?" [截图]":""));message(result.confirmed?"system":"assistant",result.message,!result.confirmed);renderPending();
    if(result.confirmed){try{await refresh();await loadAudit();}catch(e){notice("已保存；刷新失败："+e.message,true);}}
    try{await loadChatList();}catch{}
    $("message").value="";setPicture();const ai=result.ai;const recovered=ai?.fallback?"已使用备用服务或模型 "+ai.provider+" / "+ai.model+" 完成识别。":ai?.attempts>1?"自动重试后识别成功。":"";notice([recovered,result.observations?.length?"已保留 "+result.observations.length+" 条截图识别信息（未核实）。":"",result.agent_tools?.length?"已查询相关数据。":""].filter(Boolean).join(" "));scrollLatest();
  }catch(e){notice(e.message,true);}finally{busy=false;$("askBtn").disabled=!$("provider").value&&!thread?.messages?.at(-1)?.drafts?.length;$("message").disabled=false;$("addImage").disabled=false;$("clearImage").disabled=false;}
});
$("copyPrompt").addEventListener("click",async()=>{
  const context=active().map(l=>({key:l.key,title:l.title,author:l.author,barcode:l.barcode,loan_date:l.loan_date,due_date:l.due_date,renewal_date:l.renewal_date,estimated_renewal:l.estimated_renewal,renewal_source:l.renewal_source,days_left:l.days_left,renewal_days_left:l.renewal_days_left}));
  const prompt="你是我的借阅管家。北京时间今天是 "+today+"。请依据我提供的文字或截图提取借书、编辑、续借、归还操作。没有明确证据不猜日期；新增借阅时区分借阅日、可续借日和应还日；优先匹配图书实体条码（字符串，保留前导零，不是ISBN或读者证号），同名不同条码或不同作者可以区分；身份不清先问；截图未出现的图书不能推断归还；编辑、归还、续借必须明确匹配已有 key；如果不确定先提问。续借 action=renew 只提供新的应还日期。查询时 actions 为空。不得声称记录已保存或更新，不在回复中显示内部编号；estimated_renewal 仅为计算日期，renewal_source=estimated 时不写入登记日期。只输出 JSON，不要使用 Markdown。格式：{\"message\":\"中文说明\",\"actions\":[{\"action\":\"add|edit|renew|return\",\"key\":\"已有key或空\",\"title\":\"书名\",\"author\":\"作者或空\",\"barcode\":\"图书条码或空\",\"loan_date\":\"YYYY-MM-DD或空\",\"due_date\":\"YYYY-MM-DD或空\",\"renewal_date\":\"YYYY-MM-DD或空\"}]}。当前在借记录："+JSON.stringify(context)+"。本次输入："+$("message").value.trim()+"。";
  $("prompt").value=prompt;try{await navigator.clipboard.writeText(prompt);notice("提示词已复制；可在 ChatGPT 对话使用。");}catch{$("prompt").focus();$("prompt").select();notice("请手动复制提示词。");}
});
$("importBtn").addEventListener("click",async()=>{
  if(busy||chatLoading)return;busy=true;
  try{const raw=$("importText").value.trim().replace(/^\x60{3}(?:json)?\s*/i,"").replace(/\s*\x60{3}$/,"");const parsed=JSON.parse(raw),chat=await ensureThread();const result=await api("/api/v2/import-draft","POST",{...parsed,chat_id:chat.id,revision:chat.revision});thread=result.chat;message("user","导入 ChatGPT 识别结果");message("assistant",result.message,true);renderPending();scrollLatest();$("importText").value="";notice("已生成待确认建议。");await loadChatList();}catch(e){notice("导入失败："+e.message,true);}finally{busy=false;}
});
for(let h=7;h<=21;h++)for(const m of ["00","30"]){const value=String(h).padStart(2,"0")+":"+m,o=node("option",value);o.value=value;$("reminder_time").append(o);}
$("digest_frequency").addEventListener("change",()=>{$("weekdayField").hidden=$("digest_frequency").value!=="weekly";});
$("settings").addEventListener("submit",async ev=>{ev.preventDefault();const values={};for(const k of ["enabled","daily_enabled","milestones_enabled","email_enabled"])values[k]=$(k).checked;
values.reminder_time=$("reminder_time").value;values.digest_frequency=$("digest_frequency").value;values.digest_weekday=Number($("digest_weekday").value);
try{await api("/api/settings","PUT",values);notice("提醒设置已保存。");}catch(e){notice(e.message,true);}});
async function loadNotifications(){const r=await api("/api/notification-history"),root=$("notificationList");root.replaceChildren();if(!r.items.length)root.append(node("p","暂无通知记录","muted"));
for(const item of r.items){const row=node("div",undefined,"audit-item"),kind=({test:"测试",digest:"汇总/节点",due:"还书节点",renewal:"续借节点"})[item.kind]||item.kind;
row.append(node("strong",(item.channel==="wechat"?"微信":"邮件")+" · "+kind),node("div",item.day+" · "+(item.state==="sent"?"服务商已接收":item.state==="sending"?"发送中":item.attempts>=(item.kind==="test"?3:8)?"达到尝试上限":"待发送/曾失败")+" · 尝试 "+item.attempts+" 次"),node("small",item.sent_at?new Date(item.sent_at).toLocaleString("zh-CN",{timeZone:"Asia/Shanghai"}):"尚无接收记录","muted"));root.append(row);}}
$("notificationReload").addEventListener("click",()=>loadNotifications().catch(e=>notice(errorText(e),true)));
for(const [id,path,name] of [["testWechat","/api/wechat-test","微信"],["testEmail","/api/mail-test","邮件"]])$(id).addEventListener("click",async()=>{if(!confirm("向已配置的"+name+"渠道发送一条测试消息？"))return;$(id).disabled=true;try{await api(path,"POST",{});notice(name+"服务商已接收测试请求，请检查实际消息。");await loadNotifications();}catch(e){notice(errorText(e),true);}finally{$(id).disabled=false;}});
`;
const appPngs={"192":"iVBORw0KGgoAAAANSUhEUgAAAMAAAADAAQMAAABoEv5EAAAABlBMVEUXa2L////Ex9QqAAAA2UlEQVR42u2WSxKCMBBEO4Qq3ckNwk3Ek+HROIJHyBFYUla0XfCLgbEqbpneTOCF+bDpAVQqleqgupLkHQBJMgUBcJxvoFip9dYDAJr1FUmSw2WMPvkCZRU9FFI/MShqAZhmA17GGFOvcekqAACmCZxPQTvO7DbtdhSK+3fuHH0QwDDkplKgQIECBYcANnZnj8Rrw6l3u167uPPvGmV0rjZgsrnzbHtLKn5n6QDAItkGANySco4Mu30Yssv7V5zKbtVSWnSybVs0etHPxVSi0T8fuoKqVKr/9AHcdmVjwxU+bQAAAABJRU5ErkJggg==","512":"iVBORw0KGgoAAAANSUhEUgAAAgAAAAIAAQMAAADOtka5AAAABlBMVEUXa2L////Ex9QqAAACOUlEQVR42u2bQW6jQBBFv42l8WIW3MDcJJ57jRSOkqNwlM4uy8zOIxF6Fg4YYtzVdJtYGr23SFAbXqqaKnAWJQEAAAAAAAAAAAAAAAAAAADAf4cf0V6Wn8brLlZwObOYLJ+iBb5fffY3IrMEn6cepqtdvOCcRPFl0S8Q+Lk1X4+v2IbvSiMV4TMMQSXtrhaPCwSltM+K4KdULhAUfubjai6v6AhsDMHmy5YZXJWM9/V1GUy7yUrhuMlLIXsPVG0zBeXu0Sns95mCXblQ8LoZ2FmrVgQflaRt1R8lpPBaS5uj5h4Jt0vZzZS2C50T3MSP868XpUbw+UJQcgT5hdRIks8QOEnqHtkL75LUZghOw49HpdAOeSQKuuFWJAr8UAzr7UG4F/R89YVkYS80ViWv/lR2VitYgnerkldP4WS1giVorUq2BJ1Vyeu/XBEgQIAAAQIECBAgQIAAAQIECBAgQIAAAQIECBAgQIAAAQIECBAgQIAAAQIECBCMZ5fmR7La+AgKNxw1aSkc+oPfqXvQj2TVqYJzEpdUlt+FwyiOtNvYrDKStURQfvNI1uzH1f17wa3XTF3cNc1dI5iObPnl10wjqGOu94G70MQIuoDAxQjagOAtRvAWEPyNEbzE3qAicrQ18DiJGUwNPS7+9JOFRWqVFREJZI9kGdEdJenXA1+ujd1hjGQxknWXPbA69Wi0AiNZYiTrO/bAyzd5f+CpzfyXx7WZKf5wAgAAAAAAAAAAAAAAAACAG/wDLayE1Ht1JTYAAAAASUVORK5CYII="};
export function managerPage(path) {
  const staticHeaders={"cache-control":"no-store","x-content-type-options":"nosniff","referrer-policy":"no-referrer"};
  if(path==="/manifest.webmanifest")return new Response(JSON.stringify({
    id:"/app",name:"湖工借阅 · 智能管家",short_name:"湖工借阅",lang:"zh-CN",start_url:"/app",scope:"/",display:"standalone",background_color:"#f5f7fa",theme_color:"#176b62",prefer_related_applications:false,icons:[{src:"/icon-192.png",sizes:"192x192",type:"image/png",purpose:"any"},{src:"/icon-512.png",sizes:"512x512",type:"image/png",purpose:"any"},{src:"/icon.svg",sizes:"any",type:"image/svg+xml",purpose:"any"}]
  }),{headers:{...staticHeaders,"content-type":"application/manifest+json; charset=utf-8"}});
  if(path==="/icon-192.png"||path==="/icon-512.png"){
    const bytes=Uint8Array.from(atob(appPngs[path==="/icon-192.png"?192:512]),c=>c.charCodeAt(0));
    return new Response(bytes,{headers:{...staticHeaders,"content-type":"image/png"}});
  }
  if(path==="/icon.svg")return new Response('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 192 192"><rect width="192" height="192" rx="40" fill="#176b62"/><path d="M42 54h37c9 0 17 4 17 12 0-8 8-12 17-12h37v79h-37c-9 0-17 4-17 12-1-8-8-12-17-12H42z" fill="none" stroke="#fff" stroke-width="9" stroke-linejoin="round"/><path d="M96 66v79" stroke="#fff" stroke-width="7" stroke-linecap="round"/></svg>',{headers:{...staticHeaders,"content-type":"image/svg+xml","content-security-policy":"default-src 'none'"}});
  const js=path==="/app.js";
  return new Response(js?script:page,{headers:{"content-type":js?"text/javascript; charset=utf-8":"text/html; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff","referrer-policy":"no-referrer","content-security-policy":"default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; connect-src 'self'; manifest-src 'self'; img-src 'self' data: blob:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'","x-frame-options":"DENY"}});
}
