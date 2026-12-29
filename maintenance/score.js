// No extension imports this module. The score is not a calibrated probability.
import model from "./experimental.json" with {type:"json"};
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
