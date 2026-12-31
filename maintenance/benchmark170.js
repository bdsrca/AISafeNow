// Offline, aggregate-only evaluation of default static rule coverage.
// Run: node maintenance/benchmark170.js positive-hosts.txt normal-hosts.txt
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import data from "../src/data.json" with {type:"json"};
import {suffix} from "../src/core.js";
import {structural,packagedSets} from "../generator.js";
const inputs=process.argv.slice(2);
if(inputs.length!==2) throw Error("Supply frozen offline host data");
const read=p=>[...new Set(readFileSync(p,"utf8").split(/\r?\n/).filter(h=>/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(h)&&h.length<=253))].sort();
const old=Object.values(structural(data)).flat();
const next=Object.entries(packagedSets(data)).filter(([key])=>!key.startsWith("adv_")).flatMap(([,r])=>r);
function compile(rows){
 return rows.map(r=>({re:new RegExp(r.condition.regexFilter,"i"),ex:r.condition.excludedRequestDomains}));
}
function matched(rules,h){
 const url="https://"+h+"/";
 return rules.some(({re,ex})=>re.test(url)&&!ex?.some(d=>h===d||h.endsWith("."+d)));
}
const a=compile(old),b=compile(next);
const pos=read(inputs[0]),neg=read(inputs[1]),conflict=new Set(pos);
function evaluate(hosts){
 let before=0,after=0,added=0;
 const groups=new Map();
 for(const h of hosts){
  const p=matched(a,h),q=matched(b,h); before+=+p;after+=+q;added+=+(!p&&q);
  const label=suffix(h).domainWithoutSuffix||h;
  const group=label.replace(/\d+/g,"#").replaceAll("-","");
  const v=groups.get(group)||[false,false];groups.set(group,[v[0]||p,v[1]||q]);
 }
 let groupBefore=0,groupAfter=0;for(const [p,q] of groups.values()){groupBefore+=+p;groupAfter+=+q;}
 return {total:hosts.length,before,after,added,normalizedGroups:groups.size,groupBefore,groupAfter};
}
const official=[...new Set([...data.brands.flatMap(b=>b.hostRules.map(r=>r.host)),...data.sensitive.map(r=>r.host)])];
const report={oldRules:old.length,newRules:next.length,positiveFeed:evaluate(pos),
  popularProxy:evaluate(neg.filter(x=>!conflict.has(x))),official:evaluate(official),
  inputSHA256:inputs.map(p=>createHash("sha256").update(readFileSync(p)).digest("hex")),
  note:"Offline weak labels; not population false-positive rate. Domain overlap removed from negative test, normalized groups not verified campaigns."};
console.log(JSON.stringify(report,null,2));
