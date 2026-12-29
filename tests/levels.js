import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {level, warnings, waitUntil} from "../src/levels.js";
import {score} from "../maintenance/score.js";
import model from "../maintenance/experimental.json" with { type:"json" };
test("permission loss downgrades immediately, even with extra rules",()=>{
  assert.equal(level(false,true),"levelBasic");
  assert.equal(level(true,false),"levelRecommended");
  assert.equal(level(true,true),"levelAdvanced");
  assert.equal(waitUntil("PAUSE",true,100),5100);
  assert.equal(waitUntil("PAUSE",false,100),0);
  assert.equal(waitUntil("WARN",true,100),0);
  for(const bad of [-1,1.2,Infinity,null,undefined,"9"]) assert.equal(warnings(bad),0);
  assert.equal(warnings(8),8);
});
test("offline ML stays out of production while the false alarm gate is closed",()=>{
  assert.equal(model.enabled,false);
  assert.equal(model.weights.length,8192);
  assert(model.weights.every(Number.isFinite));
  assert(fs.statSync("maintenance/experimental.json").size<1000000);
  const n=score("example");
  assert(n>=0 && n<=1 && n===score("example"));
  assert.throws(()=>score("example.org"));
  for(const name of fs.readdirSync("src").filter(n=>n.endsWith(".js")))
    assert.doesNotMatch(fs.readFileSync("src/"+name,"utf8"),/experimental\.json|maintenance\/score/);
});
