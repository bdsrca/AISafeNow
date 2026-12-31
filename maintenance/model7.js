// Offline research only. Never import this file into the production extension.
// Portable ASCII character hashing + numeric tree evaluator.
// No networking, personal data or live URLs.
export function murmur3(s) {
  let h=0, i=0;
  for(;i+4<=s.length;i+=4){
    let k=s.charCodeAt(i)|(s.charCodeAt(i+1)<<8)|(s.charCodeAt(i+2)<<16)|(s.charCodeAt(i+3)<<24);
    k=Math.imul(k,0xcc9e2d51);k=(k<<15)|(k>>>17);k=Math.imul(k,0x1b873593);
    h^=k;h=(h<<13)|(h>>>19);h=(Math.imul(h,5)+0xe6546b64)|0;
  }
  let k=0;
  for(let j=s.length-1;j>=i;j--) k=(k<<8)|s.charCodeAt(j);
  if(i<s.length){k=Math.imul(k,0xcc9e2d51);k=(k<<15)|(k>>>17);k=Math.imul(k,0x1b873593);h^=k;}
  h^=s.length;h^=h>>>16;h=Math.imul(h,0x85ebca6b);h^=h>>>13;h=Math.imul(h,0xc2b2ae35);h^=h>>>16;
  return h|0;
}
export function lexical(label,model) {
  if(!/^[a-z0-9-]{3,63}$/.test(label))throw Error("Invalid research label");
  const word="^"+label+"$",idx=new Set();
  for(let n=3;n<=5;n++)for(let i=0;i+n<=word.length;i++)idx.add(Math.abs(murmur3(word.slice(i,i+n)))%model.dimensions);
  let score=model.lexical.intercept;
  for(let i of idx)score+=model.lexical.weights[i];
  return score;
}
export function features(label,m) {
  const n=label.length,cnt=new Map();
  for(const c of label)cnt.set(c,(cnt.get(c)||0)+1);
  const compact=label.replaceAll("-",""),digits=(label.match(/[0-9]/g)||[]).length,vowels=(label.match(/[aeiou]/g)||[]).length;
  const words=label.split("-"),alpha=(label.match(/[a-z]/g)||[]).length;
  const entropy=-[...cnt.values()].reduce((s,v)=>s+v/n*Math.log2(v/n),0);
  const ac=m.actions.filter(a=>compact.includes(a)).length,lu=m.lures.filter(a=>compact.includes(a)).length,br=m.brands.filter(a=>compact.includes(a)).length;
  const numbers=[n,digits,n-compact.length,digits/n,vowels/n,alpha/n,cnt.size/n,entropy,
    Math.max(...cnt.values())/n,words.length,Math.max(...words.map(w=>w.length)),
    +/\d{3,}/.test(label),+/[0-9][a-z][0-9]|[a-z][0-9][a-z]/.test(label),
    +/[^aeiou0-9-]{5,}/.test(label),+label.startsWith("xn--"),
    +/\d$/.test(label),+/^\d/.test(label),ac,lu,br,
    +(ac>0&&lu>0),+(br>0&&ac+lu>0),m.actions.filter(a=>words.includes(a)).length,
    m.lures.filter(a=>words.includes(a)).length,m.brands.filter(a=>words.includes(a)).length,
    +["com","net","org"].some(x=>words.includes(x)),+/([a-z])\1{2,}/.test(label)];
  return [lexical(label,m),...numbers.map(Math.fround)];
}
export function rawScore(label,m) {
  if(m.schema!==7||m.enabled!==false||m.dimensions!==16384)throw Error("Research artifact required");
  const x=features(label,m);let total=m.baseline;
  for (const tree of m.trees) {
    let i=0,n=tree[i];
    while(!n[5]) { i=x[n[1]]<=n[2]?n[3]:n[4];n=tree[i]; }
    total+=n[0];
  }
  return total;
}
