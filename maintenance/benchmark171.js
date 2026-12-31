// Frozen offline benchmark. No listed URL is fetched, resolved or logged.
// Usage: node maintenance/benchmark171.js MAJESTIC_CSV PHISHDESTROY PDB_LABELS UCI_TSV
import fs from "node:fs";
import {createHash} from "node:crypto";
import data from "../src/data.json" with {type:"json"};
import {packagedSets} from "../generator.js";
import {newOfficialRoots} from "../src/offline-171.js";
const [majestic,pd,pdb,uci]=process.argv.slice(2);
if(!uci)throw Error("Four frozen inputs required");
const rows=Object.entries(packagedSets(data)).filter(([k])=>!k.startsWith("adv_")).flatMap(([,r])=>r);
const old=rows.filter(r=>r.id<92000),next=rows.filter(r=>r.id>=92000);
function compile(rows){
 const any=new RegExp(rows.map(r=>"(?:"+r.condition.regexFilter+")").join("|"),"i");
 const regex=rows.map(({condition})=>({
  pattern:new RegExp(condition.regexFilter,"i"),
  include:condition.requestDomains,
  exclude:condition.excludedRequestDomains,
 }));
 return (url,host)=>{
  if(!any.test(url))return false;
  const matchesDomain=d=>host===d||host.endsWith("."+d);
  return regex.some(({pattern,include,exclude})=>pattern.test(url)&&
   (!include||include.some(matchesDomain))&&!exclude.some(matchesDomain));
 };
}
const a=compile(old),b=compile(next);
function check(list){
 let n=0,previous=0,additional=0,combined=0;
 for(const item of list){
  let u;try{u=new URL(item.includes("://")?item:"https://"+item+"/");}catch{continue}
  if(!["https:","http:"].includes(u.protocol))continue;
  const p=a(u.href,u.hostname),q=b(u.href,u.hostname);
  n++;previous+=+p;additional+=+(!p&&q);combined+=+(p||q);
 }
 return {total:n,previous,additional,combined};
}
const domains=p=>[...new Set(fs.readFileSync(p,"utf8").trim().split(/\r?\n/).filter(s=>/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(s)))];
const pos=domains(pd),positiveSet=new Set(pos);
const popular=[...new Set(fs.readFileSync(majestic,"utf8").trim().split(/\r?\n/).slice(1).map(s=>s.split(",")[2]?.toLowerCase()).filter(s=>s&&/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(s)&&!positiveSet.has(s)))];
const uciRows=fs.readFileSync(uci,"utf8").trim().split("\n").map(s=>[s[0],s.slice(2)]);
const official=[...new Set([...data.brands.flatMap(b=>b.hostRules.map(r=>r.host)),...data.sensitive.map(r=>r.host),...newOfficialRoots])];
const pdbLabels=fs.readFileSync(pdb,"utf8").trim().split("\n").filter(s=>/^[a-z0-9-]+$/.test(s)).map(s=>s+".com");
const report={schema:1,previousRules:old.length,newRules:next.length,normalProxy:check(popular),official:check(official),
 recentReported:check(pos),pdbLabelShapeOnly:check(pdbLabels),uciNormal:check(uciRows.filter(x=>x[0]==="0").map(x=>x[1])),
 uciPhishing:check(uciRows.filter(x=>x[0]==="1").map(x=>x[1])),
 inputs:Object.fromEntries([majestic,pd,pdb,uci].map(p=>[p.split("/").pop(),createHash("sha256").update(fs.readFileSync(p)).digest("hex")])),
 note:"Weak labels, historical samples, and synthetic .com reconstruction for PDB label shapes; not field FPR or proof of novel attacks. No addresses are written in this report."};
console.log(JSON.stringify(report,null,2));
