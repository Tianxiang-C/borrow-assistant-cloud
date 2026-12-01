// Report only non-secret locations from scanner JSON. Never print match, secret, raw error, or source.
import {readFileSync} from "node:fs";
import {relative, isAbsolute} from "node:path";
const [report,root]=process.argv.slice(2);
try{
 const rows=JSON.parse(readFileSync(report,"utf8"));
 if(!Array.isArray(rows))throw Error("invalid-report");
 console.log("Detected entries:",rows.length);
 const seen=new Set();
 for(const r of rows){
  const rule=typeof r.RuleID==="string"&&/^[A-Za-z0-9_-]{1,80}$/.test(r.RuleID)?r.RuleID:"unknown";
  let file=typeof r.File==="string"?r.File:"";
  if(root&&isAbsolute(file))file=relative(root,file);
  if(!/^(?:cloud\/[A-Za-z0-9_.\/-]+|\.github\/workflows\/[A-Za-z0-9_.-]+|docs\/[A-Za-z0-9_.-]+|README\.md|\.gitignore)$/.test(file)||file.includes(".."))file="[other path]";
  const line=Number.isSafeInteger(r.StartLine)&&r.StartLine>0?r.StartLine:0;
  const commit=typeof r.Commit==="string"&&/^[a-f0-9]{40}$/.test(r.Commit)?r.Commit.slice(0,12):"";
  const key=[rule,file,line,commit].join(" ");
  if(!seen.has(key)&&seen.size<40){seen.add(key);console.log(key);}
 }
}catch{console.log("Scanner report unavailable or malformed; inspection required.");}
