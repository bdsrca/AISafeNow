import test from "node:test";
import assert from "node:assert/strict";
import {eligible, pulseFrames, pulseStepMs, iconPaths, canPulse} from "../src/indicator.js";
import {defaults} from "../src/core.js";
import data from "../src/data.json" with {type:"json"};
test("indicator only on exact HTTPS hosts with active protection",()=>{
 const prefs=defaults(data);
 const ok=(url,action="SILENT",p=prefs,paused=[])=>eligible(url,{action},data,p,paused);
 const td="https://www.td.com/";
 assert(ok(td));
 for(const url of ["http://www.td.com/","https://www.td.com:8443/","https://www.td.com.example.org/",
 "https://example.org/?www.td.com","https://not.td.com/","https://example.org@www.td.com/"])
   assert(!ok(url));
 for(const a of ["BLOCK","WARN","PAUSE"]) assert(!ok(td,a));
 assert(!ok(td,"SILENT",{...prefs,regions:["US"]}));
 assert(!ok(td,"SILENT",{...prefs,disabledBrandIds:["td"]}));
 assert(!ok(td,"SILENT",prefs,["bank"]));
});

test("finite pulse uses static packaged frame paths and cooldown",()=>{
 assert.equal(pulseFrames.length,6);
 assert.equal(pulseFrames.at(-1),"normal");
 assert.equal(pulseStepMs*5,1100);
 for(const frame of [...pulseFrames,"risk","warning"]){
  const paths=iconPaths(frame);
  assert.deepEqual(Object.keys(paths),["16","32"]);
  assert(Object.values(paths).every(x=>x.endsWith(".png")&&!x.includes("://")));
 }
 assert(canPulse(0,undefined));
 assert(!canPulse(7999,0));
 assert(canPulse(8000,0));
});
