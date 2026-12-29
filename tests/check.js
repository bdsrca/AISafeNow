import test from "node:test";
import assert from "node:assert/strict";
import {reminders,checkBlocking} from "../src/check.js";
import {compile,defaults} from "../src/core.js";
import data from "../src/data.json" with {type:"json"};
import {setId} from "../src/region.js";
test("live classifier and navigation state, including Zelle without DNS",()=>{
 const p=defaults(data),decide=compile(data,p);
 assert(reminders(decide,true,true).every(x=>x.status==="demoPass"));
 assert(reminders(decide,false,false).every(x=>x.status==="demoOff"));
 assert(reminders(decide,true,false).every(x=>x.status==="demoFail"));
 const ca=reminders(compile(data,{...p,regions:["CA"]}),true,true);
 assert.equal(ca.find(x=>x.name==="demoMoney").status,"demoSkipped");
 assert.equal(ca.find(x=>x.name==="demoTax").status,"demoPass");
});
test("never claim an unavailable rule simulation passed",async()=>{
 const dnr={getEnabledRulesets:async()=>data.structuralRules.map(r=>setId(data,r))};
 assert.equal(await checkBlocking(data,dnr),"demoEnabled");
 assert.equal(await checkBlocking(data,{...dnr,testMatchOutcome:async()=>({matchedRules:[]})}),"demoFail");
 assert.equal(await checkBlocking(data,{getEnabledRulesets:async()=>[]}),"demoOff");
});
