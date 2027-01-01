import { autoKey } from "./auto-policy.js";
import { verifyBriefing } from "./briefing-format.js";
import trust from "./trust.json" with { type: "json" };
import { downloadBriefing, due } from "./updates.js";

export const createBriefingUpdates = (store, key = trust.keys[autoKey], clock = Date.now, download = downloadBriefing) => {
  let pending;
  const keys = ["briefingEnabled", "briefingAttempt", "briefingCache", "briefingError"];
  async function cached(bundle) {
    try { return await verifyBriefing(bundle, key, clock()); }
    catch { return null; }
  }
  async function state() {
    const values = await store.get(keys);
    return {
      enabled: values.briefingEnabled === true,
      edition: await cached(values.briefingCache),
      error: values.briefingError === true,
    };
  }
  async function toggle(on) {
    if (!on) pending?.controller.abort();
    await store.set({ briefingEnabled: on });
    return state();
  }
  async function refresh() {
    if (pending) return pending.task;
    const controller = new AbortController();
    const task = (async () => {
      const values = await store.get(keys);
      if (values.briefingEnabled !== true || !due(values.briefingAttempt, clock()) || controller.signal.aborted)
        return state();
      await store.set({ briefingAttempt: clock() });
      const timeout = setTimeout(() => controller.abort("timeout"), 10_000);
      try {
        const current = await cached(values.briefingCache);
        const bundle = await download(controller.signal);
        const next = await verifyBriefing(bundle, key, clock());
        if (current && next.issued === current.issued && JSON.stringify(current) !== JSON.stringify(next))
          throw Error("Briefing version conflict");
        if (current && next.issued < current.issued)
          throw Error("Briefing rollback");
        if (!controller.signal.aborted && (await store.get("briefingEnabled")).briefingEnabled === true &&
            !controller.signal.aborted)
          await store.set({ briefingCache: bundle, briefingError: false });
      } catch {
        if ((!controller.signal.aborted || controller.signal.reason === "timeout") &&
            (await store.get("briefingEnabled")).briefingEnabled === true)
          await store.set({ briefingError: true });
      } finally {
        clearTimeout(timeout);
      }
      return state();
    })().finally(() => { pending = undefined; });
    pending = { controller, task };
    return task;
  }
  async function clear() {
    pending?.controller.abort();
    await store.remove(keys);
  }
  return { state, toggle, refresh, clear };
};
