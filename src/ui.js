import en from "./en.json" with { type: "json" };
import zh from "./zh.json" with { type: "json" };
import data from "./data.json" with { type: "json" };
import { defaults, migrate, host, suffix, rules, validate } from "./core.js";
const main = document.querySelector("main"),
  page = location.pathname.slice(1, -5);
const lang = chrome.i18n.getUILanguage(),
  access = /** @type {chrome.permissions.Permissions} */ ({
    permissions: ["webNavigation"],
  });
let p,
  t,
  undo,
  notice = "",
  invalid = false;
async function send(type, fields = {}) {
  const result = await chrome.runtime.sendMessage({ type, ...fields });
  if (!result) throw Error();
  return result;
}
function el(tag, text = "", parent = main, cls = "") {
  const node = document.createElement(tag);
  node.textContent = text;
  node.className = cls;
  parent.append(node);
  return node;
}
const para = (s, parent = main) => el("p", s, parent);
function fail() {
  const alert = el("p", t?.error || en.error, main, "error");
  alert.setAttribute("role", "alert");
  alert.tabIndex = -1;
  alert.focus();
}
function button(label, fn, parent = main, cls = "") {
  const b = el("button", label, parent, cls);
  b.onclick = async () => {
    try {
      await fn();
    } catch {
      fail();
    }
  };
  return b;
}
function link(label, url, parent = main) {
  const a = el("a", label, parent);
  a.href = url;
  a.target = "_blank";
  a.rel = "noopener noreferrer";
}
function nav(...names) {
  const n = el("nav");
  for (const name of names) link(t[name], name + ".html", n);
}
function section(key, open = false) {
  const d = el("details");
  d.open = open;
  el("summary", t[key], d);
  return d;
}
function title(s) {
  document.title = s + " · SafeNOW";
  const h = el("h1", s);
  h.tabIndex = -1;
  h.focus({ preventScroll: true });
}
async function change(fn, remember = false) {
  const next = structuredClone(p);
  fn(next);
  validate(next, data);
  await send("save", { previous: p, p: next });
  undo = remember ? p : null;
  notice = page === "settings" ? "saved" : "";
  await render();
}
function controls(header) {
  button(
    p.largeText ? t.small : t.large,
    () => change((n) => (n.largeText = !p.largeText)),
    header,
  );
  const b = button(
    p.locale === "en" ? "简体中文" : "English",
    () => change((n) => (n.locale = p.locale === "en" ? "zh" : "en")),
    header,
  );
  b.lang = p.locale === "en" ? "zh-CN" : "en";
}
function state(s, parent) {
  para(s.on ? t.on : t.off, parent);
  para(
    (data.threats.length
      ? data.sources[0].checkedAt + " · " + data.threats.length
      : t.none) +
      " · " +
      t.count +
      " " +
      s.count,
    parent,
  );
  if (!s.on && !s.count && !data.threats.length) el("strong", t.empty, parent);
  if (s.broken || invalid) para(t.error, parent);
}
function permission(parent, on) {
  para(t.privacy, parent);
  button(
    on ? t.disable : t.enable,
    async () => {
      if (on) await chrome.permissions.remove(access);
      else await chrome.permissions.request(access);
      if (page === "welcome") location.replace("popup.html");
      else await render();
    },
    parent,
    "primary",
  );
}
function family(parent = main, edit = false) {
  if (!p.contacts.length && !edit) {
    para(t.calm, parent);
    return;
  }
  para(t.shared, parent);
  p.contacts.forEach((c, i) => {
    const row = el("div", "", parent);
    const b = button(
      c.name + " · " + t.reveal,
      () => {
        b.textContent = c.name + " · " + c.phone;
        b.className = "number";
      },
      row,
    );
    if (edit) remove(row, (n) => n.contacts.splice(i, 1));
  });
  if (edit) add("family", parent);
}
function remove(row, fn) {
  button(t.remove, () => change(fn, true), row);
}
function add(key, parent) {
  const family = key === "family";
  const items = family ? p.contacts : p.personalLists[key];
  const box = el(
    "div",
    items.length + " / " + (family ? 2 : 100),
    parent,
    "box",
  );
  if (items.length >= (family ? 2 : 100)) return;
  function field(label) {
    const l = el("label", t[label], box),
      input = el("input", "", l);
    input.autocomplete = "off";
    input.maxLength = label === "host" ? 2048 : 40;
    return input;
  }
  const name = family || key === "watch" ? field("name") : null;
  const input = field(family ? "phone" : "host");
  button(
    t.add,
    () => {
      const h = family ? input.value.trim() : host(input.value.trim());
      const item = name
        ? { name: name.value.trim(), [family ? "phone" : "host"]: h }
        : h;
      const merge =
        key === "watch" &&
        items.some(
          (x) => x.name.toLowerCase() === name.value.trim().toLowerCase(),
        );
      const conflict =
        !family &&
        (key === "block"
          ? p.personalLists.trust.includes(h)
          : p.personalLists.block.includes(h));
      const fn = (n) => (family ? n.contacts : n.personalLists[key]).push(item);
      const next = structuredClone(p);
      fn(next);
      validate(next, data);
      if (
        confirm(
          [
            merge ? t.merge : t.confirm,
            t[key],
            name?.value.trim() || "",
            h,
            family ? t.shared : t.exact,
            conflict ? t.conflict : "",
          ].join("\n"),
        )
      )
        return change(fn, true);
    },
    box,
  );
}
function settings(s) {
  const general = section("general", true);
  state(s, general);
  permission(general, s.on);
  const brands = section("brands");
  para(t.scope, brands);
  for (const b of data.brands) {
    const row = el("label", "", brands),
      check = el("input", "", row);
    check.type = "checkbox";
    check.checked = p.enabledBrands.includes(b.id);
    el("span", b.names[0], row);
    check.onchange = () =>
      change(
        (n) =>
          (n.enabledBrands = check.checked
            ? [...n.enabledBrands, b.id]
            : n.enabledBrands.filter((id) => id !== b.id)),
        true,
      ).catch(() => {
        check.checked = !check.checked;
        fail();
      });
  }
  for (const k of ["watch", "block", "trust"]) {
    const d = section(k);
    para(t.exact, d);
    const items = p.personalLists[k];
    items.forEach((v, i) => {
      const h = v.host || v,
        row = el("div", (v.name ? v.name + " · " : "") + h, d, "row");
      if (k === "block")
        para("P–" + rules(items)[[...items].sort().indexOf(h)].id, row);
      remove(row, (n) => n.personalLists[k].splice(i, 1));
    });
    add(k, d);
  }
  family(section("family"), true);
  const privacy = section("data");
  para(t.local, privacy);
  button(
    t.reset,
    () => {
      if (confirm(t.resetInfo))
        return change((n) => Object.assign(n, defaults(data, lang)));
    },
    privacy,
  );
  button(
    t.clear,
    async () => {
      if (confirm(t.clearInfo) && confirm(t.clear + "?")) {
        await send("clear");
        location.reload();
      }
    },
    privacy,
  );
  const about = section("about");
  para("SafeNOW " + data.version + " · " + t.free, about);
  para(t.trouble, about);
  nav("help", "links");
}
async function warning() {
  let r;
  try {
    r = await send("show");
  } catch {}
  const pause = r?.action === "PAUSE";
  el("strong", "⚠ " + t.warning, main, "risk");
  title(!r ? t.expired : pause ? t[r.reason] : t.warn);
  if (r)
    para(
      pause
        ? r.reason === "DEVICE_CODE"
          ? t.device
          : t.remote
        : r.reason === "DECEPTIVE_HOST"
          ? t.bait
          : t.lure,
    );
  const leave = button(
    t.leave,
    () => location.replace("exit.html"),
    main,
    "primary",
  );
  leave.focus({ preventScroll: true });
  if (!r) {
    nav("help");
    return;
  }
  setTimeout(() => location.reload(), Math.max(1, r.until - Date.now() + 50));
  const domain = suffix(r.host).domain;
  const box = el("div", t.actual, main, "box");
  const address = el("bdi", r.host.slice(0, -domain.length), box);
  address.dir = "ltr";
  el("strong", domain, address);
  const brand = data.brands.find((b) => b.id === r.id);
  if (brand) {
    const start = brand.officialStarts[0].url;
    link(
      t.links + " · " + brand.names[0] + " · " + new URL(start).hostname,
      start,
    );
  } else if (!pause) {
    const b = p.personalLists.watch.find((x) => "user:" + x.host === r.id);
    if (b) para(t.watch + " · " + b.name + " · " + b.host);
    para(t.app);
  }
  family();
  nav("help");
  if (pause) {
    para(t.restart);
    const proceed = () => send("continue");
    button(t.continue, () => {
      if (!p.largeText) return proceed();
      const dialog = el("dialog");
      el("h2", t.sure, dialog);
      button(t.cancel, () => dialog.remove(), dialog, "primary");
      button(
        t.yes,
        () => {
          dialog.remove();
          return proceed();
        },
        dialog,
      );
      dialog.showModal();
    });
  }
  const d = section("diagnostic");
  para(t.copy, d);
  el(
    "code",
    "SN " +
      data.version +
      " · " +
      {
        REMOTE_SUPPORT: "R01",
        DEVICE_CODE: "D01",
        DECEPTIVE_HOST: "H01",
        LOOKALIKE_WITH_LURE: "H02",
      }[r.reason],
    d,
  );
}
async function render() {
  const previous = document.activeElement;
  const index = [...main.querySelectorAll("button,input,summary")].findIndex(
    (x) => x === previous,
  );
  const open = [...document.querySelectorAll("details")].map((d) => d.open);
  const scroll = scrollY;
  try {
    p = migrate((await chrome.storage.local.get("prefs")).prefs, data, lang);
  } catch {
    invalid = true;
    p = defaults(data, lang);
  }
  t = p.locale === "zh" ? zh : en;
  document.documentElement.lang = p.locale === "zh" ? "zh-CN" : "en";
  document.body.className =
    (p.largeText ? "large " : "") + (page === "popup" ? "popup" : "");
  main.replaceChildren();
  const header = el("header");
  const logo = el("img", "", header);
  logo.src = "48.png";
  logo.alt = "";
  el("strong", "SafeNOW", header);
  if (["welcome", "settings"].includes(page)) controls(header);
  if (page === "warning") return warning();
  title(t[page]);
  if (notice) {
    el("p", t[notice]).setAttribute("role", "status");
    notice = "";
  }
  if (undo)
    button(t.undo, () => change((n) => Object.assign(n, undo)), main, "undo");
  if (["welcome", "popup", "settings"].includes(page)) {
    const s = await send("state");
    if (page === "settings") settings(s);
    if (page === "welcome") {
      para(t.intro);
      permission(main, s.on);
      if (!s.on) button(t.basic, () => location.replace("popup.html"));
      if (!s.on && !s.count && !data.threats.length) para(t.empty);
      nav("help", "links");
    }
    if (page === "popup") {
      state(s, main);
      nav("help", "links", "settings");
      const d = section("problem");
      para(t.trouble, d);
      link(t.settings, "settings.html", d);
    }
  }
  if (page === "exit") {
    para(t.calm);
    nav("help", "links");
  }
  if (page === "links") {
    for (const b of data.brands)
      link(b.names[0] + " · " + b.hostRules[0].host, b.officialStarts[0].url);
    if (p.personalLists.watch.length) el("h2", t.watch);
    for (const b of p.personalLists.watch)
      link(b.name + " · " + b.host, "https://" + b.host + "/");
  }
  if (page === "help") {
    para(t.notice);
    for (const i of [3, 4, 1, 2, 0, 5]) {
      const list = el("ol", "", section("h" + i));
      for (const step of t["a" + i].split(" / ")) el("li", step, list);
    }
    family();
    link(t.report, data.report);
    nav("links");
  }
  if (open.length) {
    document.querySelectorAll("details").forEach((d, i) => (d.open = open[i]));
    scrollTo(0, scroll);
    if (previous?.matches("input[type=checkbox]")) {
      const matching = [...main.querySelectorAll("input[type=checkbox]")].find(
        (c) =>
          c.parentElement.textContent === previous.parentElement.textContent,
      );
      if (matching instanceof HTMLElement)
        matching.focus({ preventScroll: true });
    } else if (index >= 0 && previous?.closest("details")) {
      const section = previous
        .closest("details")
        .querySelector("summary").textContent;
      [...main.querySelectorAll("summary")]
        .find((x) => x.textContent === section)
        ?.focus({ preventScroll: true });
    }
  }
}
render().catch(fail);

chrome.permissions.onRemoved.addListener(() => {
  if (page === "warning" || page === "popup") location.reload();
});
