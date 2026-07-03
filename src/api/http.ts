// src/api/http.ts
// Polite, serialized fetching — a direct port of the rate-limiter that both
// lib/mangadex.js and lib/dynasty.js used server-side. In the web app this
// lived on the Node server; in a native app there's no CORS wall, so the app
// talks to the source APIs itself and must be the well-behaved client instead:
// one request at a time, spaced out, with timeout, retries and 429 back-off.

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Each source gets its own Scheduler instance so their gaps are independent.
export class Scheduler {
  private chain: Promise<unknown> = Promise.resolve();
  private lastRequestAt = 0;

  constructor(private minGapMs: number) {}

  // Serialize + space out an async task.
  schedule<T>(task: () => Promise<T>): Promise<T> {
    const run = this.chain.then(async () => {
      const wait = this.minGapMs - (Date.now() - this.lastRequestAt);
      if (wait > 0) await sleep(wait);
      try {
        return await task();
      } finally {
        this.lastRequestAt = Date.now();
      }
    });
    // Keep the chain alive but don't let a rejection poison later tasks.
    this.chain = run.catch(() => undefined);
    return run as Promise<T>;
  }
}

interface FetchOptions {
  timeoutMs?: number;
  retries?: number;
  headers?: Record<string, string>;
}

// fetch with timeout, retries, and 429 back-off. Used for JSON, HTML and binary.
export async function politeFetch(
  url: string,
  { timeoutMs = 20000, retries = 3, headers = {} }: FetchOptions = {}
): Promise<Response> {
  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, { signal: controller.signal, headers });
      clearTimeout(timer);

      if (res.status === 429) {
        const retryAfter = Number(res.headers.get("retry-after")) || 2;
        await sleep(retryAfter * 1000);
        continue;
      }
      if (res.status >= 500 && attempt < retries) {
        await sleep(1000 * (attempt + 1)); // linear back-off on server errors
        continue;
      }
      return res;
    } catch (err) {
      clearTimeout(timer);
      if (attempt === retries) throw err; // network error / timeout exhausted
      await sleep(1000 * (attempt + 1));
    }
  }
  throw new Error(`Failed to fetch after ${retries} retries: ${url}`);
}
