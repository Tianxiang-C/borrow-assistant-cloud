// Shared settings for both channels. Existing booleans and default 09:00 remain compatible.
export const DEFAULTS=Object.freeze({enabled:false,daily_enabled:true,milestones_enabled:true,email_enabled:false,reminder_time:"09:00",digest_frequency:"daily",digest_weekday:1});
const flags=["enabled","daily_enabled","milestones_enabled","email_enabled"];
export const validTime=v=>typeof v==="string"&&/^(?:0[7-9]|1\d|2[01]):(?:00|30)$/.test(v);
export function parseSettings(rows){
 const result={...DEFAULTS};
 for(const {key,value} of rows){
  if(flags.includes(key))result[key]=value==="1";
  else if(key==="reminder_time"&&validTime(value))result[key]=value;
  else if(key==="digest_frequency"&&["daily","weekly","urgent"].includes(value))result[key]=value;
  else if(key==="digest_weekday"&&/^[1-7]$/.test(value))result[key]=Number(value);
 }
 return result;
}
export function validUpdates(input){
 return input&&typeof input==="object"&&!Array.isArray(input)&&Object.keys(input).length>0&&Object.entries(input).every(([k,v])=>
 flags.includes(k)?typeof v==="boolean":k==="reminder_time"?validTime(v):k==="digest_frequency"?["daily","weekly","urgent"].includes(v):k==="digest_weekday"?Number.isInteger(v)&&v>=1&&v<=7:false);
}
export const encodeSetting=v=>typeof v==="boolean"?(v?"1":"0"):String(v);
export async function loadSettings(db){
 return parseSettings((await db.prepare("SELECT key, value FROM settings").all()).results||[]);
}
export function withinWindow(now,settings){
 const parts=new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Shanghai",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(now);
 const map=Object.fromEntries(parts.map(p=>[p.type,p.value]));
 const local=map.hour+":"+map.minute;
 return local>=(settings.reminder_time||"09:00")&&local<"22:00";
}
export function digestAllowed(active,today,settings){
 if(!settings.daily_enabled)return false;
 switch(settings.digest_frequency){
 case "weekly":return (new Date(today+"T00:00:00Z").getUTCDay()||7)===(settings.digest_weekday||1);
 case "urgent":return active.some(l=>l.days_left!==null&&l.days_left<=7||l.renewal_days_left!==null&&l.renewal_days_left>=0&&l.renewal_days_left<=3);
 default:return true;
 }
}
export function describeSettings(s){
 const freq={daily:"每天",weekly:"每周"+["","一","二","三","四","五","六","日"][s.digest_weekday],urgent:"临近应还或可续借时"}[s.digest_frequency];
 return "云端提醒"+(s.enabled?"已开启":"已关闭")+"。北京时间 "+s.reminder_time+" 起发送；微信汇总"+(s.daily_enabled?freq:"已关闭")+"，微信关键日期提醒"+(s.milestones_enabled?"开启":"关闭")+"，邮件关键日期提醒"+(s.email_enabled?"开启":"关闭")+"。";
}
export function reminderIntent(text){
 const t=typeof text==="string"?text.trim().replace(/[。！!]+$/,""):"";
 if(/^(?:查看|查询|看看|告诉我)?(?:当前|现在的)?(?:提醒设置|提醒时间|提醒频率|通知设置)(?:是什么|是几点|是怎样的|吗)?$/.test(t))return {query:true};
 const time=t.match(/^(?:请)?(?:帮我)?(?:把)?(?:每天的)?(?:提醒|推送|通知)(?:时间)?(?:改成|改到|设为|设置为|调整为|设置在|设在|改为|在)\s*(上午|早上|晚上|下午)?\s*(\d{1,2})(?:(?:[:：](00|30))|(?:点(?:(半)|整)?))(?:发送|提醒|推送)?(?:吧)?$/);
 if(time){
  let h=Number(time[2]);if(["下午","晚上"].includes(time[1])&&h<12)h+=12;
  if(["上午","早上"].includes(time[1])&&h>=12)return {invalid:true};
  const v=String(h).padStart(2,"0")+":"+(time[3]||(time[4]?"30":"00"));
  return validTime(v)?{updates:{reminder_time:v}}:{invalid:true};
 }
 if(/^(?:请|帮我)?(?:把)?(?:微信)?(?:汇总|借阅汇总|每日汇总)(?:改成|改为|设为|设置为)?(?:每天|每日)(?:提醒|推送|发送)?(?:吧)?$/.test(t))return {updates:{daily_enabled:true,digest_frequency:"daily"}};
 const week=t.match(/^(?:请|帮我)?(?:把)?(?:微信)?(?:汇总|借阅汇总|每日汇总)(?:改成|改为|设为|设置为)?每周([一二三四五六日天])(?:提醒|推送|发送)?(?:吧)?$/);
 if(week)return {updates:{daily_enabled:true,digest_frequency:"weekly",digest_weekday:({"一":1,"二":2,"三":3,"四":4,"五":5,"六":6,"日":7,"天":7})[week[1]]}};
 if(/^(?:请|帮我)?(?:(?:把)?(?:微信)?(?:汇总|借阅汇总)(?:改成|改为|设为|设置为)?)?(?:仅|只)(?:在)?临近(?:到期|应还|还书|续借)(?:时)?(?:提醒|推送|发送)(?:吧)?$/.test(t))return {updates:{daily_enabled:true,digest_frequency:"urgent"}};
 // Only exact affirmative commands; never interpret questions or historical model text as authorization.
 const toggle=t.match(/^(?:请|帮我)?(开启|打开|关闭|停止)(云端提醒|微信汇总|微信节点提醒|邮件提醒)(?:吧)?$/);
 if(toggle)return {updates:{[{"云端提醒":"enabled","微信汇总":"daily_enabled","微信节点提醒":"milestones_enabled","邮件提醒":"email_enabled"}[toggle[2]]]:["开启","打开"].includes(toggle[1])}};
 return null;
}
