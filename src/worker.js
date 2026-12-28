import data from "./data.json" with { type: "json" };
import { compile, entry, migrate, rules, validate } from "./core.js";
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
async function syncRules(p) {
  const before = await dnr.getDynamicRules(),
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
const active = new Map();
const drop = (tab) => session.remove(String(tab));
async function context(tab) {
  /** @type {{ref?:string,shown?:boolean,pass?:string,doc?:string,until:number,r?:any}} */
  const c = /** @type {any} */ ((await session.get(String(tab)))[tab]);
  if (c && Date.now() < c.until) return c;
  if (c) await drop(tab);
}
async function revoke() {
  active.clear();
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
  serial(async () => {
    if (!(await enabled())) return;
    const c = await context(tab);
    if (c?.ref && d.url === warning(c.ref)) return;
    await drop(tab);
    const last = active.get(tab);
    if (last?.doc !== d.documentId) active.delete(tab);
    if (!decide) return;
    const r = decide(d.url);
    if (!["WARN", "PAUSE"].includes(r.action)) return;
    const key = r.reason + ":" + r.id;
    if (last?.doc === d.documentId && last.keys.has(key)) return;
    const keys = active.get(tab)?.keys || new Set();
    if (
      c?.pass === r.id &&
      d.url === entry(data.sensitive.find((e) => e.id === r.id))
    ) {
      keys.add(key);
      active.set(tab, { doc: d.documentId, keys });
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
      const f = await chrome.webNavigation.getFrame({ tabId: tab, frameId: 0 });
      if (
        generations.get(tab) !== generation ||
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
      keys.add(key);
      active.set(tab, { doc: d.documentId, keys });
    } catch {
      await drop(tab);
    }
  });
}
listen();
permissions.onAdded.addListener(() => {
  listen();
});
permissions.onRemoved.addListener(() => serial(revoke));
tabs.onRemoved.addListener((tab) =>
  serial(() => {
    generations.delete(tab);
    active.delete(tab);
    return drop(tab);
  }),
);
tabs.onUpdated.addListener((tab, change) => {
  if (change.status === "complete")
    serial(async () => {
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
serial(async () => {
  await local.setAccessLevel({ accessLevel: "TRUSTED_CONTEXTS" });
  const p = await read();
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
    return {
      on: await enabled(),
      count: (await dnr.getDynamicRules()).length,
      broken,
    };
  }
  if (m.type === "save" && (settings || url === page("welcome"))) {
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
    await local.clear();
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
