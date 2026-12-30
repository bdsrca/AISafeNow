import test from "node:test";
import assert from "node:assert/strict";
import {checkedSources,checkDrop} from "../maintenance/finance.js";
import {compile,defaults} from "../src/core.js";
import data from "../src/data.json" with {type:"json"};
test("isolate source failures and reject dangerous shrinkage",()=>{
  const failed={status:"rejected"},good={status:"fulfilled",value:{hosts:["fixture"]}};
  assert.throws(()=>checkedSources([failed,failed]));
  const [a,b]=checkedSources([failed,good]);
  assert.deepEqual(a.hosts,[]);
  assert.deepEqual(b,good.value);
  const batch=n=>({entries:Array(n)});
  assert.throws(()=>checkDrop(batch(100),batch(64)));
  checkDrop(batch(100),batch(65));
});
test("typos need a second action, and never create a blocking rule",()=>{
  const p=defaults(data), f=compile(data,p);
  for(const h of ["microsfot-login.net","microsft-verify.com","canadapost-paymentfailed.org","scotibank-refundclaim.net"])
    assert.equal(f("https://"+h).action,"WARN",h);
  for(const h of ["microsfot.net","microsft-news.com","openai-login-help.com","microsfot-login.github.io","www.td.com"])
    assert.equal(f("https://"+h).action,"SILENT",h);
  assert.equal(compile(data,{...p,regions:["US"]})("https://scotibank-refundclaim.net").action,"SILENT");
});

import {possibleRisk} from "../src/experiment.js";
test("second model requires explicit consent, Advanced and independent signals",()=>{
 const prefs={...defaults(data),advanced:true};
 const url="https://verify-wallet-729143.net/";
 assert(possibleRisk(url,prefs,data,[],true));
 assert(!possibleRisk(url,prefs,data,[],false));
 assert(!possibleRisk(url,{...prefs,advanced:false},data,[],true));
 assert(!possibleRisk(url,prefs,data,["account"],true));
 assert(!possibleRisk("https://example.org/?verify-wallet-729143",prefs,data,[],true));
 assert(!possibleRisk(url,{...prefs,personalLists:{...prefs.personalLists,trust:["verify-wallet-729143.net"]}},data,[],true));
 for(const b of data.brands) for(const r of b.hostRules)
   assert(!possibleRisk("https://"+r.host,prefs,data,[],true));
});
