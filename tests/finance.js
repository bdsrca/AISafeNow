import assert from "node:assert/strict";
import test from "node:test";
import { generateKeyPairSync, sign } from "node:crypto";
import { combine, screen } from "../maintenance/finance.js";
import { autoKey, day, withinScope } from "../src/auto-policy.js";
import { bankRegion } from "../src/bank-policy.js";
import { verifyList, reconcileList } from "../src/threat.js";
import data from "../src/data.json" with { type: "json" };
import pins from "../src/trust.json" with { type: "json" };

const now = Date.UTC(2026,11,29);
const empty = {version:0, entries:[]};
const ca = "interac-refund123.com", us = "wellsfargo-login123.net";
const sources = (a,b=[]) => [{hosts:a},{hosts:b}];
const delivery = {schema:1,channel:"safenow-na-v2",version:now-1,issued:now-1,
  expires:now+day,source:"dragline",sourceVersion:"d-"+"1".repeat(40),keyId:autoKey,
  entries:[{host:"usps-redelivery.com",region:"US",expires:now+day}]};
test("only exact targets with brand and lure, no official or shared hosts",()=>{
  assert.equal(bankRegion(ca),"CA");
  assert.equal(bankRegion(us),"US");
  for (const h of ["chase.com","chase-alert.com","bmo-login.com","interac-news.ca",
    "login."+ca,ca+".github.io",ca+"/", "rbc.com","td.com","bankofamerica.com",
    "verify-wellsfargo.other.net","well-sfargo-news.org",null]) assert.equal(bankRegion(h),null);
  for (const b of data.brands) for (const r of b.hostRules) assert.equal(bankRegion(r.host),null);
  assert.deepEqual(screen([ca,ca,us,"example.org"].join("\n"),4,4),[ca,us]);
  assert.throws(()=>screen("bad input",1,1));
  assert.throws(()=>screen(ca,2,4));
});
test("merge, withdraw, cap growth and never extend delivery lifetime",()=>{
  const m=combine(sources([ca],[ca,us]),delivery,empty,now);
  assert.equal(m.count,3);
  assert(m.entries.every(e=>e.expires===delivery.expires));
  assert(combine(sources([]),delivery,m,now+day).revoke);
  assert.throws(()=>combine(sources(Array.from({length:11},(_,i)=>"interac-refund"+i+".com")),empty,m,now+1));
  assert.throws(()=>combine(sources(["example.org"]),empty,empty,now));
  assert(!withinScope({...m,notices:{}}));
});
test("signed combined list respects pause, region, tamper checks and expiry",async()=>{
  const {privateKey,publicKey}=generateKeyPairSync("ec",{namedCurve:"prime256v1"});
  const trust={...pins,keys:{[autoKey]:publicKey.export({type:"spki",format:"der"}).toString("base64")}};
  function signed(m) {
    const bytes=Buffer.from(JSON.stringify(m));
    return {keyId:autoKey,bytes:bytes.toString("base64"),
      signature:sign("sha256",bytes,{key:privateKey,dsaEncoding:"ieee-p1363"}).toString("base64")};
  }
  const m=combine(sources([ca],[us]),delivery,empty,now);
  const bundle=signed(m);
  assert.equal((await verifyList(bundle,trust,data,now)).rules.length,3);
  for(const patch of [{notices:{}},{schema:1},{channel:"safenow-na-v2"},
    {entries:m.entries.map(e=>e.host===ca?{...e,region:"US"}:e)}])
    await assert.rejects(verifyList(signed({...m,...patch}),trust,data,now));
  await assert.rejects(verifyList({...bundle,signature:"A".repeat(88)},trust,data,now));
  const state={},store={get:async()=>state,set:async p=>Object.assign(state,p),
    remove:async keys=>[keys].flat().forEach(k=>delete state[k])};
  let rules=[];
  const dnr={MAX_NUMBER_OF_DYNAMIC_RULES:5000,MAX_NUMBER_OF_REGEX_RULES:1000,
    getDynamicRules:async()=>rules,updateDynamicRules:async({removeRuleIds,addRules})=>{
      rules=rules.filter(r=>!removeRuleIds.includes(r.id)).concat(addRules);
    }};
  const apply=(regions,paused,incoming,t=now)=>reconcileList(store,dnr,trust,data,true,t,regions,incoming,paused);
  assert.equal((await apply(["CA"],false,bundle)).count,1);
  assert.equal((await apply(["US"],false,{...bundle,signature:""})).count,2);
  assert.equal((await apply(["CA","US"],true)).count,1);
  assert.match(rules[0].condition.regexFilter,/usps/);
  assert.equal((await apply(["CA","US"],false)).count,3);
  assert.equal((await apply(["CA","US"],false,null,m.expires)).count,0);
  assert.equal(rules.length,0);
});


test("research audit is aggregate only, does not mutate candidates or grant publication",async()=>{
 const {auditCandidates,researchScore,features}=await import("../maintenance/ai-review.js");
 const model=(await import("../maintenance/round3.json",{with:{type:"json"}})).default;
 const report=(await import("../maintenance/round3-report.json",{with:{type:"json"}})).default;
 assert.equal(model.enabled,false);
 assert.equal(report.eligibleForClient,false);
 const inputs=[{hosts:["example.org"],extra:["example.net","example.org"]},{hosts:[],extra:[]}];
 const before=JSON.stringify(inputs);
 const result=auditCandidates(inputs);
 assert.equal(result.examined,2);
 assert.equal(result.publicationEffect,false);
 assert.equal(JSON.stringify(inputs),before);
 assert.deepEqual(Object.keys(result),["examined","high","publicationEffect"]);
 assert(researchScore("example")>=0&&researchScore("example")<=1);
 assert.equal(new Set(features("example")).size,features("example").length);
});
