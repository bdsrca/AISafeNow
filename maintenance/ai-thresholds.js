// Offline stress test, not a field accuracy estimate. Run with Node 24.
// All labels intentionally satisfy both keyword gates. No DNS or web access.
import {score} from "../src/experiment.js";

const verbs = ["verify","login","unlock","signin","password"];
const topics = ["wallet","payment","billing","refund"];
const trials = [
  ["development: educational", "handbook reference manual training documentation wiki education academy"],
  ["development: numeric", "729143 820145 854231 492730 893497 290831 130984 231824"],
  ["holdout: educational", "lessons course workshop examples resources textbook research glossary"],
  ["holdout: numeric", "834051 514270 329482 756107 654322 937510 843298 392056"]
];
for (const [name, endings] of trials) {
  const scores = verbs.flatMap(v => topics.flatMap(t => endings.split(" ").map(end =>
    score((name.startsWith("holdout") ? [t,v,end] : [v,t,end]).join("-"))
  )));
  console.log(name, scores.length, ...[.98,.99].map(cut => scores.filter(x => x >= cut).length));
}
