import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {rawScore} from "./model7.js";
const path=new URL("./ai-research/",import.meta.url);
const load=name=>JSON.parse(readFileSync(new URL(name,path),"utf8"));
const model=load("round7-disabled.json"),v=load("round7-vectors.json");
assert.equal(model.enabled,false);
const max=Math.max(...v.labels.map((x,i)=>Math.abs(rawScore(x,model)-v.scores[i])));
assert(max<1e-7,"Python/JS parity");
const times=[];
for(let i=0;i<10000;i++){
 const t=performance.now();
 rawScore("example"+i+"-fixture",model);
 times.push(performance.now()-t);
}
times.sort((a,b)=>a-b);
console.log(JSON.stringify({parityMaxError:max,bytes:readFileSync(new URL("round7-disabled.json",path)).length,
  samples:times.length,p50Ms:times[5000],p95Ms:times[9500],p99Ms:times[9900],enabled:false}));
