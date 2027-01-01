import { briefingLimit } from "./briefing-format.js";

// Static public data only. Never accept a destination from messages or storage.
const endpoint = "https://raw.githubusercontent.com/bdsrca/AISafeNow/main/feeds/v4.json";
const day = 86400000;
const briefingEndpoint = "https://raw.githubusercontent.com/bdsrca/AISafeNow/main/feeds/briefing.json";

export const download = (signal) => downloadPublic(endpoint, 351000, signal);
export const downloadBriefing = (signal) => downloadPublic(briefingEndpoint, briefingLimit, signal);

export function due(last, now) {
  return !Number.isSafeInteger(last) || last > now || now - last >= day;
}

async function downloadPublic(endpoint, limit, signal) {
  const response = await fetch(endpoint, {
    method: "GET",
    mode: "cors",
    credentials: "omit",
    referrerPolicy: "no-referrer",
    redirect: "error",
    cache: "no-store",
    signal,
  });
  if (response.status !== 200 || !response.body ||
      Number(response.headers.get("content-length")) > limit) {
    await response.body?.cancel();
    throw Error("response");
  }
  // Cap decoded bytes even when Content-Length is absent or compressed.
  const reader = response.body.getReader();
  const output = new Uint8Array(limit);
  let length = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (length + value.length > limit) {
      await reader.cancel();
      throw Error("size");
    }
    output.set(value, length);
    length += value.length;
  }
  return JSON.parse(new TextDecoder("utf-8", { fatal: true })
    .decode(output.subarray(0, length)));
}
