// Conservative safety veto for signed feeds. A false match means we skip a
// block, never that we block a domain. This is NOT a "site is safe" verdict.
// Derived from Majestic Million CSV (CC BY 3.0), see NOTICE and docs/1.7.md.
import guard from "./popular-guard.json" with {type:"json"};
const bits = 1048576;
const bytes=Uint8Array.from(atob(guard.bits),c=>c.charCodeAt(0));
export function positions(domain) {
 let a=2166136261,b=5381;
 for(const c of domain){a=Math.imul(a^c.charCodeAt(0),16777619)>>>0;b=(Math.imul(b,33)^c.charCodeAt(0))>>>0;}
 b|=1;
 return Array.from({length:7},(_,i)=>(a+Math.imul(i,b))&(bits-1));
}
export function protectedPopular(domain) {
 // Invalid guard fails safe (reject new consensus hosts).
 return bytes.length!==bits/8||positions(domain).every(p=>(bytes[p>>3]&(1<<(p&7)))!==0);
}
