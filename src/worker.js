import data from "./data.json" with { type: "json" };
import {
  compile,
  entry,
  loadPreferences,
  migrate,
  rules,
  validate,
} from "./core.js";
const {
  storage: { local, session },
  runtime,
  permissions,
  tabs,
  declarativeNetRequest: dnr,
} = chrome;
const enabled = () => permissions.contains({ permissions: ["webNavigation"] });
const page = (name) => runtime.getURL(name + ".html");
const warning = (ref) => page("warning") + "#" + ref;
const read = async () =>
  migrate((await local.get("prefs")).prefs, data, chrome.i18n.getUILanguage());
let decide,
  broken = false;
const personal = async () =>
  (await dnr.getDynamicRules()).filter(
    (r) => r.id >= 100000 && r.id < 1000200000,
  );
const groups = [...new Set(data.structuralRules.map((r) => r.group))];
async function pausedIds() {
  const { paused = [] } = await local.get("paused");
  if (!Array.isArray(paused)) throw Error();
  return paused;
}
async function reconcileGroups(paused) {
  if (!Array.isArray(paused) || !paused.every((x) => groups.includes(x)))
    throw Error();
  const current = await dnr.getEnabledRulesets();
  const enableRulesetIds = groups.filter(
    (x) => !paused.includes(x) && !current.includes(x),
  );
  const disableRulesetIds = paused.filter((x) => current.includes(x));
  if (enableRulesetIds.length || disableRulesetIds.length)
    await dnr.updateEnabledRulesets({ enableRulesetIds, disableRulesetIds });
  const live = await dnr.getEnabledRulesets();
  if (groups.some((x) => live.includes(x) === paused.includes(x)))
    throw Error();
}
async function syncRules(p) {
  const before = await personal(),
    after = rules(p.personalLists.block);
  if (
    before.length === after.length &&
    after.every((a) =>
      before.some(
        (b) =>
          a.id === b.id &&
          b.action.type === "block" &&
          b.condition.regexFilter === a.condition.regexFilter &&
          String(b.condition.resourceTypes) === "main_frame",
      ),
    )
  )
    return;
  if (
    after.length > dnr.MAX_NUMBER_OF_DYNAMIC_RULES ||
    after.length > dnr.MAX_NUMBER_OF_REGEX_RULES
  )
    throw Error();
  await dnr.updateDynamicRules({
    removeRuleIds: before.map((r) => r.id),
    addRules: /** @type {chrome.declarativeNetRequest.Rule[]} */ (after),
  });
}
async function save(p) {
  validate(p, data);
  const old = await read();
  await local.set({ prefs: p });
  try {
    await syncRules(p);
  } catch {
    broken = true;
    await local.set({ prefs: old });
    await syncRules(old);
    broken = false;
    throw Error();
  }
  broken = false;
  decide = compile(data, p);
}
let queue = Promise.resolve();
function serial(job) {
  const task = queue.then(job);
  queue = task.catch(() => {});
  return task;
}
const jobs = new Map();
function inTab(tab, fn) {
  const previous = jobs.get(tab) || Promise.resolve();
  const task = Promise.all([previous, ready])
    .then(fn)
    .catch(() => {})
    .finally(() => {
      if (jobs.get(tab) === task) jobs.delete(tab);
    });
  jobs.set(tab, task);
}

const drop = (tab) => session.remove(String(tab));
async function context(tab) {
  /** @type {{ref?:string,shown?:boolean,seen?:string,pass?:string,doc?:string,until:number,r?:any}} */
  const c = /** @type {any} */ ((await session.get(String(tab)))[tab]);
  if (c && Date.now() < c.until) return c;
  if (c) await drop(tab);
}
async function revoke() {
  generations.clear();
  await session.clear();
  await chrome.action.setBadgeText({ text: "" });
}
// Invalidate pending work synchronously, before the replacement page commits.
const generations = new Map();
function begin(d) {
  if (d.frameId === 0 && d.tabId >= 0) generations.set(d.tabId, Symbol());
}
function listen() {
  const nav = chrome.webNavigation;
  if (!nav) return;
  if (!nav.onBeforeNavigate.hasListener(begin))
    nav.onBeforeNavigate.addListener(begin);
  for (const event of [nav.onCommitted, nav.onHistoryStateUpdated]) {
    if (!event.hasListener(navigate)) event.addListener(navigate);
  }
}
function navigate(d) {
  if (
    d.tabId < 0 ||
    d.frameId !== 0 ||
    d.documentLifecycle !== "active" ||
    !d.documentId
  )
    return;
  const tab = d.tabId,
    generation = generations.get(tab);
  inTab(tab, async () => {
    if (!(await enabled())) return;
    const c = await context(tab);
    if (c?.ref && d.url === warning(c.ref)) return;
    if (!decide) return;
    const r = decide(d.url),
      key = r.reason + ":" + r.id;
    if (
      c?.seen &&
      c.doc === d.documentId &&
      c.seen === key &&
      !d.transitionQualifiers?.includes("forward_back")
    )
      return;
    if (c && !(c.seen && c.doc === d.documentId)) await drop(tab);
    if (!["WARN", "PAUSE"].includes(r.action)) return;
    if (
      c?.pass === r.id &&
      r.action === "PAUSE" &&
      d.url === entry(data.sensitive.find((e) => e.id === r.id))
    ) {
      await session.set({
        [tab]: { doc: d.documentId, seen: key, until: Date.now() + 30000 },
      });
      return;
    }
    // Allow immediate redirects and quick exits to win.
    await new Promise((resolve) => setTimeout(resolve, 65));
    if (generations.get(tab) !== generation || !(await enabled())) return;
    const ref = crypto.randomUUID();
    await session.set({
      [tab]: { ref, doc: d.documentId, until: Date.now() + 600000, r },
    });
    try {
      const [f, allowed] = await Promise.all([
        chrome.webNavigation.getFrame({ tabId: tab, frameId: 0 }),
        enabled(),
      ]);
      if (
        generations.get(tab) !== generation ||
        !allowed ||
        !f ||
        f.documentId !== d.documentId ||
        f.documentLifecycle !== "active" ||
        f.url !== d.url ||
        JSON.stringify(decide(f.url)) !== JSON.stringify(r)
      ) {
        await drop(tab);
        return;
      }
      await tabs.update(tab, { url: warning(ref) });
    } catch {
      await drop(tab);
    }
  });
}
listen();
permissions.onAdded.addListener(() => {
  listen();
});
permissions.onRemoved.addListener(() => {
  generations.clear();
  serial(async () => {
    await Promise.all([...jobs.values()]);
    await revoke();
  });
});
tabs.onRemoved.addListener((tab) => {
  generations.set(tab, Symbol());
  inTab(tab, () => {
    generations.delete(tab);
    return drop(tab);
  });
});
tabs.onUpdated.addListener((tab, change) => {
  if (change.status === "complete")
    inTab(tab, async () => {
      const c = await context(tab);
      if (
        c?.shown &&
        !(
          await runtime.getContexts({
            tabIds: [tab],
            documentUrls: [warning(c.ref)],
          })
        ).length
      )
        await drop(tab);
    });
});
runtime.onInstalled.addListener((info) => {
  if (info.reason === "install")
    serial(async () => {
      if (!(await local.get("installed")).installed) {
        await local.set({ installed: true });
        await tabs.create({ url: page("welcome") });
      }
    });
});
const ready = serial(async () => {
  // Older Chrome only exposes this method on session. We ship no content scripts.
  await local.setAccessLevel?.({ accessLevel: "TRUSTED_CONTEXTS" });
  await reconcileGroups(await pausedIds());
  const p = await loadPreferences(local, data, chrome.i18n.getUILanguage());
  decide = compile(data, p);
  await syncRules(p);
  if (await enabled()) {
    listen();
    for (const k of Object.keys(await session.get(null))) await context(k);
  } else await revoke();
}).catch(() => {
  broken = true;
});
async function handle(m, s) {
  if (s.id !== runtime.id || s.frameId > 0 || !s.url) throw Error();
  const url = s.url.split("#")[0],
    settings = url === page("settings");
  if (
    m.type === "state" &&
    ["settings", "popup", "welcome"].some((n) => url === page(n))
  ) {
    const live = await dnr.getEnabledRulesets(),
      paused = await pausedIds();
    const declared=runtime.getManifest().declarative_net_request?.rule_resources||[];
    return {
      on: await enabled(),
      count: (await personal()).length,
      live,
      broken:
        broken ||
        !decide || groups.some(id=>!declared.some(item=>item.id===id)) ||
        groups.some((x) => live.includes(x) === paused.includes(x)),
    };
  }
  if (
    m.type === "group" &&
    settings &&
    groups.includes(m.id) &&
    typeof m.pause === "boolean"
  ) {
    const old = await pausedIds();
    const paused = groups.filter((x) =>
      x === m.id ? m.pause : old.includes(x),
    );
    await local.set({ paused });
    try {
      await reconcileGroups(paused);
    } catch {
      await local.set({ paused: old });
      await reconcileGroups(old);
      throw Error();
    }
    return true;
  }
  if (m.type === "save" && (settings || url === page("welcome") || url===page("warning"))) {
    if(url===page("warning")){
      const tab=s.tab?.id,c=await context(tab)
      if(!c?.ref||s.url!==warning(c.ref))throw Error()
    }
    const old = await read();
    if (JSON.stringify(old) !== JSON.stringify(m.previous)) throw Error();
    if (
      !settings &&
      JSON.stringify({
        ...m.p,
        locale: old.locale,
        largeText: old.largeText,
      }) !== JSON.stringify(old)
    )
      throw Error();
    await save(m.p);
    return true;
  }
  if (m.type === "clear" && settings) {
    await permissions.remove({ permissions: ["webNavigation"] });
    await revoke();
    await syncRules({ personalLists: { block: [] } });
    await reconcileGroups([]);
    await local.clear();
    await local.set({ installed: true });
    decide = compile(data, await read());
    broken = false;
    return true;
  }
  const tab = s.tab?.id;
  if (url !== page("warning") || !Number.isInteger(tab) || !(await enabled()))
    throw Error();
  const c = await context(tab);
  if (
    !c?.ref ||
    s.url !== warning(c.ref) ||
    !(await runtime.getContexts({ tabIds: [tab], documentIds: [s.documentId] }))
      .length
  )
    throw Error();
  if (m.type === "show") {
    await session.set({ [tab]: { ...c, shown: true } });
    return { ...c.r, until: c.until };
  }
  const e = data.sensitive.find((e) => e.id === c.r.id);
  if (m.type !== "continue" || !e || c.r.action !== "PAUSE") throw Error();
  await session.set({ [tab]: { pass: e.id, until: Date.now() + 30000 } });
  try {
    await tabs.update(tab, { url: entry(e) });
  } catch {
    await drop(tab);
    throw Error();
  }
  return true;
}
runtime.onMessage.addListener((m, s, reply) => {
  serial(() => handle(m, s)).then(reply, () => reply(null));
  return true;
});
