// Research-only score. Never imported into the extension or used to add blocks.
import model from "./round3.json" with {type:"json"};
import {suffix} from "../src/core.js";
const dim=8192;
export function features(label){
 if(!/^[a-z0-9-]{3,63}$/.test(label)) throw Error("Label required");
 const word="^"+label+"$",buckets=new Set();
 for(const n of [2,3,4]) for(let i=0;i<=word.length-n;i++){
  let h=0;
  for(let j=i;j<i+n;j++) h=(h*131+word.charCodeAt(j))%dim;
  buckets.add(h);
 }
 const d=(label.match(/[0-9]/g)||[]).length,k=(label.match(/-/g)||[]).length,
  v=(label.match(/[aeiou]/g)||[]).length;
 const values=[...[8,12,16,20,24,32,40].map(n=>label.length>=n),
  ...[1,2,4,8].map(n=>d>=n),...[1,2,3,4].map(n=>k>=n),
  d*4>=label.length,v*5<=label.length,/[0-9]{4}/.test(label),label.startsWith("xn--")];
 return [...buckets].sort((a,b)=>a-b).concat(values.flatMap((x,i)=>x?[dim+i]:[]));
}
export function researchScore(label){
 if(model.enabled!==false || model.schema!==3 || model.weights.length!==dim+19) throw Error("Research model invalid");
 let z=model.intercept;
 for(const f of features(label)) z+=model.weights[f];
 return 1/(1+Math.exp(-z));
}
// Only aggregate already screened candidates. No raw domains, changes to the
// signed feed, prioritization of publication, or new external calls.
export function auditCandidates(results){
 const candidates=new Set(results.flatMap(r=>[...r.hosts,...r.extra]));
 let examined=0,high=0;
 for(const host of candidates){
  const label=suffix(host).domainWithoutSuffix;
  if(!label||!/^[a-z0-9-]{3,63}$/.test(label))continue;
  examined++;
  if(researchScore(label)>=.98)high++;
 }
 return {examined,high,publicationEffect:false};
}
