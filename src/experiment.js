import model from "./round2.json" with {type:"json"};
import {protectedPopular} from "./popular-guard.js";
import {suffix} from "./core.js";
export function score(label) {
  if (!/^[a-z0-9-]{1,63}$/.test(label)) throw Error("Expected one ASCII label");
  const word = "^"+label+"$", buckets = new Set();
  for (let n=2;n<=4;n++) for (let i=0;i<=word.length-n;i++) {
    let h=0;
    for(let j=i;j<i+n;j++) h=(h*131+word.charCodeAt(j))%8192;
    buckets.add(h);
  }
  let sum = model.intercept;
  for(const i of buckets) sum+=model.weights[i];
  return 1/(1+Math.exp(-sum));
}

export function possibleRisk(url, prefs, data, paused, consent) {
  if (consent !== true || !prefs.advanced || paused.includes("account")) return false;
  const h = new URL(url).hostname.replace(/\.$/,"");
  const s = suffix(h);
  if (s.isPrivate || !s.isIcann || !s.domain || prefs.personalLists.trust.includes(h) || protectedPopular(s.domain)) return false;
  const label = s.domainWithoutSuffix;
  if (!label || !/^[a-z0-9-]{8,63}$/.test(label)) return false;
  const words = label.split("-");
  if (!words.some(x=>["login","password","unlock","verify","signin"].includes(x)) ||
      !words.some(x=>["billing","refund","payment","wallet","fraud","suspended"].includes(x))) return false;
  if (data.brands.some(b=>b.hostRules.some(r=>suffix(r.host).domain===s.domain)) ||
      data.sensitive.some(r=>suffix(r.host).domain===s.domain)) return false;
  return score(label)>=0.98;
}
