// Rebuild only from a frozen, licensed popularity snapshot; no site visits.
import fs from "node:fs";
import {createHash} from "node:crypto";
import {positions} from "../src/popular-guard.js";
import {suffix} from "../src/core.js";
const raw=fs.readFileSync(process.argv[2],"utf8");
const roots=new Set(raw.split(/\r?\n/).filter(Boolean).map(h=>suffix(h)).filter(s=>s.isIcann&&!s.isPrivate&&s.domain).map(s=>s.domain));
if(roots.size<90000||roots.size>100000)throw Error("Unexpected guard input size");
const buf=Buffer.alloc(1048576/8);
for(const h of roots)for(const p of positions(h))buf[p>>3]|=1<<(p&7);
console.log(JSON.stringify({schema:1,source:"Majestic Million, 2026-12-30",count:roots.size,sha256:createHash("sha256").update(raw).digest("hex"),bits:buf.toString("base64")}));
