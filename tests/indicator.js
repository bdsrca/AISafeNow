import test from "node:test";
import assert from "node:assert/strict";
import {eligible} from "../src/indicator.js";
import {defaults} from "../src/core.js";
import data from "../src/data.json" with {type:"json"};
test("indicator only on exact HTTPS hosts with active protection",()=>{
 const prefs=defaults(data);
 const ok=(url,action="SILENT",p=prefs,paused=[])=>eligible(url,{action},data,p,paused);
 const td="https://www.td.com/";
 assert(ok(td));
 for(const url of ["http://www.td.com/","https://www.td.com:8443/","https://www.td.com.example.org/",
 "https://example.org/?www.td.com","https://not.td.com/","https://example.org@www.td.com/"])
   assert(!ok(url));
 for(const a of ["BLOCK","WARN","PAUSE"]) assert(!ok(td,a));
 assert(!ok(td,"SILENT",{...prefs,regions:["US"]}));
 assert(!ok(td,"SILENT",{...prefs,disabledBrandIds:["td"]}));
 assert(!ok(td,"SILENT",prefs,["bank"]));
});
