import assert from "node:assert/strict";
import test from "node:test";
import { generateKeyPairSync, sign } from "node:crypto";
import {newOfficialRoots} from "../src/offline-171.js";
import {defaultProtection} from "../src/default-protection.js";
import {protectedPopular} from "../src/popular-guard.js";
import {combine,expand,consensus} from "../maintenance/finance.js";
import {autoKey,day,withinScope} from "../src/auto-policy.js";
import {groupedRules,verifyList,reconcileList} from "../src/threat.js";
import data from "../src/data.json" with {type:"json"};
import pins from "../src/trust.json" with {type:"json"};
const now=Date.UTC(2026,11,31);
const empty={version:0,entries:[]};
test("narrow default rules match positive fixtures, not official roots or ordinary words",()=>{
 const rows=defaultProtection(data);
 assert.equal(rows.length,297);assert.equal(new Set(rows.map(x=>x.rule.id)).size,297);
 for(const {example,rule} of rows)assert.match(example,new RegExp(rule.condition.regexFilter,"i"));
 for(const h of ["scotiabank.ca","amazon.com","chatgpt.com","appleid-news.com","canadapost-tracking.com","irsusa-news.org",
   ...data.brands.flatMap(b=>b.hostRules.map(r=>r.host)),...data.sensitive.map(r=>r.host),...newOfficialRoots])
   assert(!rows.some(r=>new RegExp(r.rule.condition.regexFilter,"i").test("https://"+h+"/")));
 for(const {rule,example} of rows.filter(r=>r.rule.id>=92000)){
   const re=new RegExp(rule.condition.regexFilter,"i");
   assert(!re.test("https://safe.example.org/"+new URL(example).hostname+"/"));
   assert(!re.test("https://"+new URL(example).hostname+".example.org/"));
   assert(rule.condition.excludedRequestDomains.includes("google.com"));
   for(const h of newOfficialRoots)assert(rule.condition.excludedRequestDomains.includes(h));
 }
 for(const h of ["google.com","github.com","microsoft.com","amazon.com","apple.com"])assert(protectedPopular(h),h);
});
test("exact consensus requires both feeds and excludes popular and official roots, no subdomains",async()=>{
 const a="fixture-dual-only-98174.net",b="fixture-dual-only-98175.net",single="fixture-single-98176.net";
 const r=[{hosts:[],extra:[],exact:new Set([a,b,single,"google.com","www."+a,"td.com","example.github.io"])},
          {hosts:[],extra:[],exact:new Set([a,b,"google.com","www."+a,"td.com","example.github.io"])}];
 const plan=expand(combine(r,empty,empty,now),r,empty);
 const m=consensus(plan,r,empty);
 assert.deepEqual(m.consensus,[a,b]);assert(withinScope(m));
 assert.equal(consensus(plan,[r[0],{hosts:[],extra:[]}],empty).count,0);
 assert(!withinScope({...m,consensus:[a,b,single]}));
 assert(!withinScope({...m,consensus:[a,"google.com"]}));
 const {privateKey,publicKey}=generateKeyPairSync("ec",{namedCurve:"prime256v1"});
 const trust={...pins,keys:{[autoKey]:publicKey.export({type:"spki",format:"der"}).toString("base64")}};
 const raw=Buffer.from(JSON.stringify(m)),bundle={keyId:autoKey,bytes:raw.toString("base64"),signature:sign("sha256",raw,{key:privateKey,dsaEncoding:"ieee-p1363"}).toString("base64")};
 assert.equal((await verifyList(bundle,trust,data,now)).hosts.length,2);
 let rules=[];
 const state={},store={get:async()=>state,set:async p=>Object.assign(state,p),remove:async keys=>[keys].flat().forEach(k=>delete state[k])};
 const dnr={MAX_NUMBER_OF_DYNAMIC_RULES:5000,MAX_NUMBER_OF_REGEX_RULES:1000,getDynamicRules:async()=>rules,
   updateDynamicRules:async({removeRuleIds,addRules})=>{rules=rules.filter(r=>!removeRuleIds.includes(r.id)).concat(addRules)}};
 const apply=(t=now,paused=[],incoming=null)=>reconcileList(store,dnr,trust,data,true,t,["CA","US"],incoming,false,paused);
 const got=await apply(now,[],bundle);assert.equal(got.count,2);assert.equal(got.installed,1);
 const regex=new RegExp(rules[0].condition.regexFilter,"i");
 for(const h of [a,b])assert(regex.test("https://"+h+"/"));
 for(const h of ["www."+a,a+".example.org",single,"other.example.org",a.replace("net","org")]) assert(!regex.test("https://"+h+"/"));
 assert.equal((await apply(now,["account"])).count,0);
 assert.equal((await apply(now+3*day)).count,0);
 assert.equal(rules.length,0);
 assert.equal(groupedRules(Array.from({length:1500},(_,i)=>"qa-"+i+".example")).length,750);
 assert(groupedRules(Array.from({length:1500},(_,i)=>"a".repeat(60)+i+".example")).every(r=>r.condition.regexFilter.length<200));
});
