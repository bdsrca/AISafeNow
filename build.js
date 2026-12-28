import fs from "node:fs";
import { build } from "esbuild";
import { generate, hash, structural } from "./generator.js";
import assert from "node:assert/strict";
const read = (f) => fs.readFileSync(f, "utf8"),
  json = (f) => JSON.parse(read(f));
const data = json("src/data.json"),
  manifest = json("src/manifest.json"),
  day = data.release.packagedAt;
for (const file of ["package.json", "package-lock.json"])
  assert.equal(json(file).version, data.version);
assert.equal(json("package-lock.json").packages[""].version, data.version);
const rules = generate(data, day);
assert.equal(hash(read("src/data.json")), read("approved.sha256").trim());
assert.equal(data.version, manifest.version);
assert.deepEqual(
  Object.keys(json("src/en.json")),
  Object.keys(json("src/zh.json")),
);
const dir = "stage/";
fs.rmSync(dir, { recursive: true, force: true });
function put(path, value) {
  fs.mkdirSync(dir + path.slice(0, path.lastIndexOf("/") + 1), {
    recursive: true,
  });
  fs.writeFileSync(
    dir + path,
    typeof value === "string" ? value : JSON.stringify(value, null, 2),
  );
}
assert.equal(
  manifest.background.service_worker,
  "worker-" + data.version + ".js",
);
if (rules.length) {
  put("rules/curated.json", rules);
  manifest.declarative_net_request = {
    rule_resources: [
      { id: "curated", enabled: true, path: "rules/curated.json" },
    ],
  };
}
manifest.declarative_net_request ??= { rule_resources: [] };
for (const [id, items] of Object.entries(structural(data))) {
  const path = "rules/" + id + ".json";
  put(path, items);
  manifest.declarative_net_request.rule_resources.push({
    id,
    enabled: true,
    path,
  });
}
put("manifest.json", manifest);
for (const l of ["en", "zh_CN"])
  put("_locales/" + l + "/messages.json", {
    description: {
      message: json("src/" + l.slice(0, 2) + ".json").description,
    },
  });
for (const name of [
  "welcome",
  "popup",
  "settings",
  "warning",
  "help",
  "links",
  "exit",
])
  put(
    name + ".html",
    '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>SafeNOW</title><link rel="stylesheet" href="style.css"><main></main><script type="module" src="ui.js"></script></html>',
  );
for (const f of [...Object.values(manifest.icons), "style.css", "shield.svg","mark.svg","family.png"])
  fs.copyFileSync("src/" + f, dir + f);
await build({
  entryPoints: {
    [manifest.background.service_worker.slice(0, -3)]: "src/worker.js",
    ui: "src/ui.js",
  },
  outdir: dir,
  bundle: true,
  format: "esm",
  target: "chrome121",
  minify: true,
});
put(
  "NOTICE.txt",
  ["tldts", "tldts-core"]
    .map((n) => n + "\n" + read("node_modules/" + n + "/LICENSE"))
    .join("\n") +
    "\nPublic Suffix List · Mozilla Public License 2.0 · https://publicsuffix.org/list/\n" +
    data.sources.map((s) => s.attribution + " · " + s.referenceUrl).join("\n"),
);
put("release.json", {
  schemaVersion: 2,
  rulesPublishedAt: data.release.rulesPublishedAt,
  version: data.version,
  generatedAt: day,
  sourceVersions: {
    ...Object.fromEntries(data.sources.map((s) => [s.id, s.checkedAt])),
    tldts: json("node_modules/tldts/package.json").version,
  },
  counts: Object.fromEntries(
    ["brands", "sensitive", "threats", "structuralRules"].map((k) => [
      k,
      data[k].length,
    ]),
  ),
  hashes: {
    data: hash(read("src/data.json")),
    ...Object.fromEntries(
      fs
        .readdirSync(dir, { recursive: true })
        .filter((f) => fs.statSync(dir + f).isFile())
        .sort()
        .map((f) => [f, hash(fs.readFileSync(dir + f))]),
    ),
  },
});
fs.rmSync("dist", { recursive: true, force: true });
fs.renameSync("stage", "dist");
