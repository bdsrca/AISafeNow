import data from "../src/data.json" with { type:"json" };
import {suffix} from "../src/core.js";
const hosts = [...data.brands.flatMap(b=>b.hostRules), ...data.sensitive];
console.log(JSON.stringify([...new Set(hosts.map(x=>suffix(x.host).domainWithoutSuffix).filter(Boolean))].sort()));
