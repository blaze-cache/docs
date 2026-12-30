import { Fragment, useEffect, useRef, useState, type ReactNode } from "react"
import { Link } from "react-router-dom"
import Logo from "../assets/blaze-cache-logo.png"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "./ui/card"
import { Badge } from "./ui/badge"
import { Separator } from "./ui/separator"
import { Button } from "./ui/button"
import { Flame, Zap, ShieldCheck, Database, BookOpen, Terminal, Component, Menu, X, Globe, Sparkles, Radio, Wind, PlayCircle, ExternalLink, Search, Bug, Atom, Boxes, Server, Leaf, TreePine, Layers, Route } from "lucide-react"
import ArchitectureDiagram from "./ArchitectureDiagram"
import { CodeBlock } from "./CodeBlock"
import CopyButton from "./CopyButton"
import ThemeToggle from "./ThemeToggle"
import {
  RELEASES,
  type ReleaseId,
} from "../lib/releases"

/** Renders `backticked` spans in release copy as inline code. */
function RichText({ text }: { text: string }) {
  return (
    <>
      {text.split(/(`[^`]+`)/g).map((part, i) =>
        part.startsWith("`") && part.endsWith("`") ? (
          <code key={i} className="font-mono text-[0.9em] text-foreground">{part.slice(1, -1)}</code>
        ) : (
          <span key={i}>{part}</span>
        )
      )}
    </>
  )
}

/** Chip colours for the "What's New" kinds declared in lib/releases.ts. */
const KIND_CLS: Record<string, string> = {
  new: "border-primary text-flame",
  fixed: "border-emerald-600/60 text-emerald-700 dark:text-emerald-300",
  testing: "border-amber-600/60 text-amber-700 dark:text-amber-300",
  perf: "border-violet-600/60 text-violet-700 dark:text-violet-300",
}

/** Commit URLs on the "What's New" cards — every claim links back to the diff that made it. */
const COMMIT_BASE = "https://github.com/blaze-cache/blaze-cache/commit/"

/**
 * Advanced techniques: complete approaches rather than one API call, using the core alone
 * or with its adapters. `min` gates each entry to the release line that ships it: "040"
 * for the 0.4 line (stable and the 0.4.0 archive), "050" for 0.5.0 additions, "060" for
 * the 0.6 prerelease line only.
 */
type Technique = { title: string; when: string; code: string; min: "040" | "050" | "060" }
type TechniqueGroup = { title: string; blurb: string; items: Technique[] }

const ADVANCED_TECHNIQUES: TechniqueGroup[] = [
  {
    title: "HTTP caching strategies",
    blurb: "The fetch wrapper's per-request controls: cache the read, purge after the write, paint stale and refresh behind it.",
    items: [
      {
        title: "Cache the read, purge after the write",
        when: "A mutation invalidates a known family of GETs.",
        min: "040",
        code: `const fetch = createBlazeFetch(cache, { ttlMs: 30_000, varyHeaders: ['Authorization'] });

await fetch('/api/todos'); // HIT or MISS, stored for 30 s

// The mutation's response is never cached, but its tags are purged after it lands.
await fetch('/api/todos', {
  method: 'POST',
  body: JSON.stringify(todo),
  blazeCache: { invalidateTags: ['todos'] },
});

// Per call: bypass the read and the write, or refresh and rewrite the entry.
await fetch('/api/me', { blazeCache: false });
await fetch('/api/feed', { blazeCache: { forceRefresh: true } });`,
      },
      {
        title: "Paint stale, refresh behind it",
        when: "Latency matters more than freshness, and a refetch is cheap.",
        min: "040",
        code: `const fetch = createBlazeFetch(cache, { ttlMs: 10_000, staleWhileRevalidate: 30_000 });

const response = await fetch('/api/feed');
response.headers.get('x-blaze-cache'); // 'HIT' | 'STALE' | 'MISS'

// STALE is served immediately while the background refresh rewrites the entry.
// A caller that merely noticed the staleness and aborted cannot kill that refresh.`,
      },
      {
        title: "One tag, every integration",
        when: "A domain purge should span axios, fetch, SWR and React Query at once.",
        min: "040",
        code: `// Integration tags keep a purge scoped; a domain tag spans every store.
cache.invalidateTags('axios'); // only axios's records
cache.invalidateTags('todos'); // every integration that wrote the tag

// From outside a request, the fetch adapter exposes the same drop:
import { invalidateCacheTags } from '@blaze-cache/fetch';
invalidateCacheTags(cache, 'todos');`,
      },
    ],
  },
  {
    title: "Composition",
    blurb: "One instance for the app, with each integration staying in its own lane.",
    items: [
      {
        title: "One cache, every adapter",
        when: "You want one capacity, one tag namespace and one persistence flush.",
        min: "040",
        code: `import { createCache } from '@blaze-cache/core';
import { installBlazeCache } from '@blaze-cache/axios';
import { createBlazeFetch } from '@blaze-cache/fetch';
import { createBlazeKy } from '@blaze-cache/ky';
import { createBlazeQueryClient } from '@blaze-cache/react-query';

// Key formats stay disjoint; tags are one namespace at the core.
const cache = await createCache({ capacity: 2000, persistence: { namespace: 'app' } });

installBlazeCache(axios.create(), { cache });          // axios adapter
const fetch = createBlazeFetch(cache);                 // drop-in fetch()
const api = createBlazeKy(cache, { ttlMs: 30_000 });   // ky helper
const queryClient = createBlazeQueryClient({ cache }); // TanStack Query mirror`,
      },
      {
        title: "Mirror a framework, purge only its records",
        when: "React Query or SWR owns the data, but you want cross-frame persistence and purging.",
        min: "040",
        code: `import { createBlazeQueryClient, invalidateBlazeQueries } from '@blaze-cache/react-query';
import { blazeSWRMiddleware } from '@blaze-cache/swr';

const cache = await createCache({ capacity: 2000 });
const queryClient = createBlazeQueryClient({ cache });
const swrOptions = { provider: () => new Map(), use: [blazeSWRMiddleware({ cache })] };

// Shape-aware: purges only the mirror records carrying the tag…
invalidateBlazeQueries(cache, queryClient, { tags: ['todos'] });
// …while a direct core purge spans every integration wearing it.
cache.invalidateTags('todos');`,
      },
    ],
  },
  {
    title: "Reactivity",
    blurb: "Push updates to the UI instead of polling the cache.",
    items: [
      {
        title: "Subscribe to what the UI renders",
        when: "A component should re-render on a key, a list of keys, or a tag.",
        min: "040",
        code: `const cache = await createCache({ capacity: 500 });

// One key: the current value on every change; undefined after a removal.
const stopKey = cache.subscribe('user:42', (value, change) => render(change.type, value));

// Many keys: one listener, told which key changed.
const stopMany = cache.subscribeMany(['user:42', 'user:43'], (key, value) => patch(key, value));

// A tag: delete, evict, expire, invalidate, prune and clear are attributed to it.
const stopTag = cache.subscribeTag('user', ({ tag, keys, change }) => rerenderList(tag, keys));

stopKey(); stopMany(); stopTag(); // idempotent, even from inside a listener`,
      },
      {
        title: "React to evictions and expiries",
        when: "Work follows entries leaving the cache, not entering it.",
        min: "040",
        code: `// The Rust core records drops only while somebody listens: free when unused.
cache.on('evict', ({ key, value }) => persistLater(key, value));
cache.on('expire', (event) => removeFromUi(event.key));

cache.once('clear', () => resetUi()); // fires once, then unsubscribes
cache.off('evict');                  // bulk removal`,
      },
    ],
  },
  {
    title: "Server rendering",
    blurb: "Ship HTML from the server, hydrate without a mismatch.",
    items: [
      {
        title: "Server-render, hydrate without a flicker",
        when: "SSR ships HTML from the server; the client's first render must agree with it.",
        min: "060",
        code: `// server — no wasm, no cache, no IndexedDB: plain records in, a snapshot out.
import { makeSnapshotFromRecords, stringifySnapshot } from '@blaze-cache/integration-core/snapshot';

const snapshot = makeSnapshotFromRecords(
  rows.map((row) => ({ key: resolveKey(['route', row.slug]), value: row, tags: ['route'] })),
  { limit: 500 },
);
// embed as JSON — </, <!-- and U+2028/9 are escaped, never inline JS:
// <script type="application/json" id="blaze-cache">\${stringifySnapshot(snapshot)}</script>

// client — staged before first paint; insert-if-absent, so newer IndexedDB wins.
import { restoreSnapshot, readThrough } from '@blaze-cache/integration-core/snapshot';
restoreSnapshot(cache, JSON.parse(payload)); // an overlay beside the cache, not a write
readThrough(cache, key);                     // cache first, restored snapshot second

// React — getServerSnapshot reads the restored overlay, never the live cache,
// so the server's render and the client's hydration return the same value.
const todo = useBlazeValue('todo:42');`,
      },
    ],
  },
  {
    title: "Persistence and offline",
    blurb: "From write-through storage to a disk-first working set.",
    items: [
      {
        title: "Persistence as a session boundary",
        when: "Login or logout must never replay the previous account's rows.",
        min: "040",
        code: `// login
await cache.persistence.rotate(\`user:\${userId}\`);
await cache.persistence.hydrate(); // pull the new account's rows in

// logout
await cache.persistence.rotate(''); // back to the anonymous bucket
cache.clear();                     // memory is the caller's to drop`,
      },
      {
        title: "A custom adapter that never lies",
        when: "Your storage is not IndexedDB, but you still want reconciliation and batching.",
        min: "040",
        code: `const adapter: CachePersistence = {
  load: () => idb.all(),
  save: (records) => idb.put(records),
  remove: (keys) => idb.delete(keys),
  clear: () => idb.clear(),
  keys: () => idb.keys(),                // reconciliation: rows the core dropped on its own
  write: (ops) => idb.transaction(ops),  // one batch, one transaction
  rotate: (generation) => idb.useBucket(generation),
  close: () => idb.close(),
};
const cache = await createCache({ persistence: { adapter } });`,
      },
      {
        title: "Tiered storage: disk as the source of truth",
        when: "The dataset is larger than memory, and a cold start must stay cheap.",
        min: "050",
        code: `const cache = await createCache({
  capacity: 1000,
  persistence: {
    namespace: 'app',
    tiered: true,                  // storage is authoritative
    maxBytes: 32 * 1024 * 1024,     // in-memory working set
    maxDiskBytes: 256 * 1024 * 1024,
  },
});

const profile = await cache.getAsync(\`user:\${id}\`); // wasm miss → disk → admit
const page = await cache.queryAsync({ prefix: 'user:', limit: 50 });`,
      },
      {
        title: "Survive quota pressure",
        when: "The origin is full, and a full quota should not silently disable storage.",
        min: "050",
        code: `const cache = await createCache({
  persistence: { tiered: true, maxDiskBytes: 256 * 1024 * 1024 },
});

// Ask the browser to protect this origin; it may refuse, so ask from a user gesture.
if ((await cache.persistence.persist()) !== true) showStorageBanner();
const { usage, quota } = (await cache.persistence.estimate()) ?? {};

// A QuotaExceededError reclaims expired rows first, then the oldest, and retries;
// only an unrecoverable quota degrades to memory-only (keeping every value in memory).`,
      },
    ],
  },
  {
    title: "Memory and payloads",
    blurb: "Match how values are stored to what they are.",
    items: [
      {
        title: "Zero-copy bytes for binary payloads",
        when: "Images, fonts, WASM modules, decrypted blobs.",
        min: "040",
        code: `const cache = await createCache({ capacity: 100 });

cache.setBytes('avatar:42', new Uint8Array(await blob.arrayBuffer()), { ttlMs: 60_000 });

const view = cache.getBytes('avatar:42');     // zero-copy view into Wasm memory
const copy = cache.getBytesCopy('avatar:42'); // owned snapshot — safe to keep
// The view stays valid only until the next allocation or a memory.grow detaches it.`,
      },
      {
        title: "JS-authoritative storage for hot values",
        when: "Values are JS objects you also need by reference elsewhere.",
        min: "040",
        code: `const cache = await createCache({ capacity: 1000, storage: 'js' });

// Wasm keeps keys, TTL, tags and stable ids; the value stays a JS reference.
cache.set('user:42', user);
cache.get('user:42'); // Wasm hit by id, then Map.get`,
      },
      {
        title: "Budget memory with maxBytes and sizeHint",
        when: "Tiered mode must stay inside a byte budget, not just an entry count.",
        min: "050",
        code: `const cache = await createCache({
  persistence: { tiered: true, maxBytes: 32 * 1024 * 1024 },
});

// JS object sizes are not observable — opaque values need an explicit hint.
cache.set('doc:1', bigObject, { sizeHint: 1_500_000 });
// A dirty value is flushed before eviction can drop it: the budget never loses data.`,
      },
    ],
  },
  {
    title: "Querying",
    blurb: "The typed query API, against memory or against disk.",
    items: [
      {
        title: "Cursor paging that survives mutation",
        when: "Rendering a large filtered set a page at a time.",
        min: "050",
        code: `let cursor: string | undefined;
for (;;) {
  const page = cache.query({ tags: { any: ['user'] }, limit: 25, cursor });
  for (const row of page.items) render(row.key);
  if (page.nextCursor === null) break;
  cursor = page.nextCursor; // survives deletion of the anchor key
}`,
      },
      {
        title: "Read disk metadata with queryAsync",
        when: "Tiered mode, and the page is not resident in memory.",
        min: "050",
        code: `const page = await cache.queryAsync({ prefix: 'user:', limit: 50, withTotal: true });
for (const row of page.items) render(row.key); // metadata only

// Values, one page at a time, inside the working set:
const withValues = await cache.queryAsync({
  prefix: 'user:', limit: 50, includeValues: true,
  maxEntries: 50, maxValueBytes: 64 * 1024,
});`,
      },
    ],
  },
  {
    title: "Operations",
    blurb: "Automating what the panel does by hand.",
    items: [
      {
        title: "Devtools as an automation surface",
        when: "Scripts, e2e tests or a custom admin UI need cache mutations without a panel.",
        min: "050",
        code: `import { attach, createActions } from '@blaze-cache/devtools';

const handle = attach(cache, { label: 'app' });
const actions = createActions(cache);

actions.set('feature:beta', JSON.stringify({ on: true }), { ttlMs: 60_000, tags: ['flags'] });
actions.invalidateTags('flags');
await actions.flush();

handle.dispose();`,
      },
    ],
  },
]

/** Version chip used in the header and the mobile drawer; the current route renders active. */
function VersionLink({ to, active, children, isNew }: { to: string; active: boolean; children: ReactNode; isNew?: boolean }) {
  return (
    <Link
      to={to}
      className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
        active ? "bg-primary text-white" : "text-muted-foreground hover:text-foreground"
      }`}
    >
      {children}
      {isNew && <span className="ml-1 rounded bg-flame/15 px-1 py-0.5 text-[9px] font-bold uppercase tracking-wide text-flame">new</span>}
    </Link>
  )
}

/** Sidebar group heading for a nav id — '' when the item belongs to no group.
 *  Groups must form contiguous runs of the release's nav order, otherwise a heading
 *  repeats: Core covers everything core through multi-tab, then the 0.5 devtools
 *  chapter, then the 0.6 binding runtime and React binding, then the adapters
 *  material, with benchmarks/adapters closing the run. */
function navGroup(id: string): string {
  if (["core", "query", "shared", "persistence", "wasm", "storage", "multitab"].includes(id)) return "Core"
  if (["devtools", "panel", "crosstab"].includes(id)) return "Devtools"
  if (["integration", "react"].includes(id)) return "Bindings"
  if (["rq", "swr", "axios", "fetch", "ky", "ofetch"].includes(id)) return "Adapters"
  if (id === "usage" || id === "advanced") return "Usage"
  if (["benchmarks", "examples", "repo"].includes(id)) return "Repo"
  return ""
}

export default function DocsPage({ release: releaseId }: { release: ReleaseId }) {
  const release = RELEASES[releaseId]
  // Every non-legacy line — stable, the 0.6 prerelease and the archived 0.4.0 and 0.3.0 —
  // renders the modern adapter/API content.
  const isCurrent = !release.legacy
  // 0.5.0 is 0.4.0 plus the devtools/query/tiered work, so every line from the 0.5 stable
  // up carries everything the 0.4 line carries: persistence, wasm loading, storage modes,
  // multi-tab sync, benchmarks and the ofetch adapter — and so does the archived 0.4.0 line.
  const has060 = release.id === "beta"
  const has050 = has060 || release.id === "stable"
  const has040 = has050 || release.id === "previous"
  // The 0.6 prerelease gets its own banner; only the archived lines render an archive one.
  const isBeta = release.prerelease
  const isArchived = releaseId !== "stable" && releaseId !== "beta"
  // The sections rendered here (persistence, wasm, storage, multi-tab, benchmarks,
  // ofetch, subscriptions) were introduced by the 0.4 line — name the line that
  // actually added them, even when the page documents a later one.
  const newIn = has040 ? "0.4.0" : release.version
  const navItems = release.nav
  const quickStart = release.quickStart.join("\n")
  // The core example doubles as the wasm-loading story: 0.4 points at one explicit
  // source (or none — the shipped binary is the default), 0.3 at the low-level `wasm`.
  const coreExample = has040
    ? `import { createCache } from '@blaze-cache/core';

const cache = await createCache({
  capacity: 1000,
  persistence: { namespace: 'my-app' },
  // wasmUrl: '/assets/blaze_cache_wasm_bg.wasm', // optional — the default resolves the shipped binary
});`
    : `import { createCache } from '@blaze-cache/core';
import wasmUrl from '@blaze-cache/core/pkg/blaze_cache_wasm_bg.wasm?url';

const cache = await createCache({
  capacity: 1000,
  persistence: { namespace: 'my-app' },
  wasm: wasmUrl,
});`
  // 0.4-only example blocks — each string lives once and feeds both the <pre> and its
  // copy button.
  const persistenceExample = `const cache = await createCache({
  persistence: {
    namespace: 'app',        // isolates this cache from others in the database
    debounceMs: 250,         // coalesce writes for 250 ms before hitting storage
    maxEntries: 2000,        // cap on records written by a single flush
    restoreExpired: false,   // never resurrect records that expired while away
    writeMode: 'debounce',   // or 'immediate' — flush on the next task
    onError: (err) => report(err),   // failures nobody awaited
    onActivity: (a) => debug(a),     // hydrate/flush/rotate lifecycle
  },
});`
  const controlExample = `await cache.persistence.flush();    // write pending changes now (same as cache.flush())
await cache.persistence.clear();    // empty this namespace in storage + drop queued writes — memory untouched
await cache.persistence.hydrate();  // reload storage into memory (merge, not replace)
cache.persistence.stats();          // { enabled, namespace, generation, pending, hydrates,
                                    //   restored, skipped, flushes, recordsWritten, aborted,
                                    //   rotations, errors, lastError, lastFlushAt, lastHydrateAt }
await cache.persistence.rotate('user:42'); // switch the session bucket — see below
cache.persistence.enabled;          // false when persistence was never attached
cache.persistence.generation;       // the current session token ('' when unused)`
  const tieredExample = `const cache = await createCache({
  capacity: 1000,
  persistence: {
    namespace: 'app',
    tiered: true,                   // disk is the source of truth
    maxBytes: 32 * 1024 * 1024,      // in-memory working-set budget
    maxDiskBytes: 256 * 1024 * 1024, // stored-rows budget (reclaimed after flushes)
  },
});

cache.get('user:42');            // sync, memory-only — a cold miss is normal
await cache.getAsync('user:42'); // wasm miss → load from storage → admit → return
await cache.queryAsync({ prefix: 'user:', limit: 50 }); // paged metadata from disk
cache.query({ prefix: 'user:', limit: 50 }); // still sync; warns it may be partial

await cache.persistence.estimate(); // { usage, quota } | null
await cache.persistence.persist();  // true | false | null`
  const accountsExample = `// login — the previous session's queued + in-flight writes are dropped
await cache.persistence.rotate(\`user:\${userId}\`);
await cache.persistence.hydrate();   // pull the new account's rows in (optional)

// logout — back to the anonymous bucket
await cache.persistence.rotate('');
cache.clear();                       // memory is the caller's to drop`
  const adapterExample = `interface CachePersistence {
  load(): Promise<PersistedRecord[]>;
  save(records: PersistedRecord[]): Promise<void>;
  remove(keys: string[]): Promise<void>;
  clear(): Promise<void>;
  keys?(): Promise<string[]>;                             // reconciliation
  write?(ops: { clear, save, remove }): Promise<void>;    // one batch, one transaction
  rotate?(generation: string): void | Promise<void>;      // adopt a session bucket
  close?(): Promise<void>;
}`
  const wasmExample = `// default — the shipped binary, resolved relative to the package (Vite needs no config)
await createCache({ capacity: 1000 });

// explicit URL — a public/ asset, a CDN, another origin
await createCache({ wasmUrl: '/assets/blaze_cache_wasm_bg.wasm' });

// precompiled — you already hold a WebAssembly.Module
await createCache({ module });

// custom loader — the fetch needs auth headers, retries, or bytes already in memory
await createCache({
  instantiate: async () => (await fetch(url, { headers: { authorization } })).arrayBuffer(),
});`
  const ofetchWrapExample = `import { ofetch } from 'ofetch';
import { blazeOfetch } from '@blaze-cache/ofetch';

// wrap an existing instance (including ofetch.create() ones)
const api = blazeOfetch(ofetch.create({ baseURL: 'https://api.example.com/v1' }), cache, {
  ttlMs: 30_000,
  tags: () => ['v1'],
});

await api('/users/42');      // MISS — network, parsed JSON stored in the background
await api('/users/42');      // HIT  — replayed from cache
await api.raw('/users/42');  // HIT  — FetchResponse with x-blaze-cache: HIT`
  const ofetchCreateExample = `import { createBlazeOfetch } from '@blaze-cache/ofetch';

// ofetch defaults and cache options in one bag
const api = createBlazeOfetch(cache, {
  baseURL: 'https://api.example.com/v1',
  ttlMs: 30_000,
  tags: () => ['v1'],
});

const users = await api('/users');`
  const bytesExample = `import { createCache } from '@blaze-cache/core';

const cache = await createCache({ capacity: 1000 });

// raw bytes: one copy into Wasm linear memory, zero-copy reads
cache.setBytes('image', new Uint8Array(buffer), { ttlMs: 30_000 });
const view = cache.getBytes('image');        // Uint8Array view onto Wasm memory
const snapshot = cache.getBytesCopy('image'); // owned — keep this one
// set()/get() still work on the same cache, unchanged.

// advanced: a decoder already wrote the region — adopt it without another copy
// const ptr = wasmCache.bytesReserve(len); /* …write through wasmLinearMemory()… */
// cache.setBytesReserved('frame', ptr, len);`
  const hybridExample = `// values live in a JS Map; Wasm keeps keys, TTL, tags and stable ids
const cache = await createCache({ capacity: 1000, storage: 'js' });

cache.set('user:42', user, { tags: ['user'] }); // the same reference stays in JS
cache.get('user:42');                          // Wasm hit by id, then Map.get
// events, tag invalidation, entries(), stats and persistence behave identically`
  const multiTabExample = `// opt in — without it no channel is opened and nothing changes
const cache = await createCache({
  capacity: 1000,
  persistence: { namespace: 'app' },
  multiTab: { enabled: true, strategy: 'value' },
});

cache.on('remote-set', ({ key }) => console.log('another tab wrote', key));
// strategy: 'value'    structured-clone payloads (fallback: invalidate tombstone)
// strategy: 'invalidate'  send tombstones only — the app refetches on focus`
  const queryExample = `import { createCache } from '@blaze-cache/core';

// Opt in once — with indexes off the hot path pays nothing.
const cache = await createCache({ capacity: 1000, indexes: true });

cache.set('user:1', { name: 'Ada' }, { ttlMs: 60_000, tags: ['user', 'api'] });
cache.set('user:2', { name: 'Lin' }, { ttlMs: 120_000, tags: ['user'] });

// Metadata-only by default — items are { key, ttlMs, tags }.
const page = cache.query({
  prefix: 'user:',
  tags: { all: ['user'] },     // any / all / none
  ttlRange: { min: 30_000 },   // remaining TTL, in ms
  limit: 20,                   // required page size
});
// page.nextCursor → 'user:1' | null  (opaque last-key anchor)

const more = cache.query({ prefix: 'user:', limit: 20, cursor: page.nextCursor! });
cache.queryKeys({ prefix: 'user:', limit: 20 }); // keys only
cache.count({ prefix: 'user:' });                // matches, no paging

// Live by-reference values need BOTH caps; truncated says a page was cut short.
const rows = cache.query({
  prefix: 'user:', limit: 50, includeValues: true,
  maxEntries: 10, maxValueBytes: 64 * 1024, withTotal: true,
});

// Without indexes, an explicit full scan is the only O(n) path:
// cache.query({ fullScan: true, limit: 20, where: (s) => s.tags.includes('user') });`
  const devtoolsExample = `import { createCache } from '@blaze-cache/core';
import { attach, detach, onEvent, summarize } from '@blaze-cache/devtools';

const cache = await createCache({ indexes: true });

// Nothing is registered until attach() — no listeners, timers or snapshots.
const handle = attach(cache, { label: 'HTTP responses' });

// Snapshots are built on demand, never on the hot path, and always bounded.
const snap = handle.snapshot({ maxEntries: 20, maxValueBytes: 32 * 1024 });
console.log(snap.protocol);          // 1 — the versioned protocol
console.log(snap.payload.entries);   // { key, ttlMs, tags, value: <summary> }[]
console.log(snap.payload.truncated); // { entries, bytes }

// One wildcard listener feeds a ring buffer (500 by default).
const off = onEvent((e) => console.log(e.type, e.key, e.ts));
cache.set('user:1', { token: 'abc123' }, { tags: ['user'] });
console.log(handle.events());        // recent events, oldest first

// Values never leak: summarize() is cycle-safe and redacts shared patterns.
console.log(summarize({ authorization: 'Bearer abc' })); // → [redacted]

// …later — hands the core's drop-log state back exactly
off();
handle.detach(); // or detach(cache) / dispose() for every handle`
  const panelExample = `import { DevtoolsPanel, useDevtools } from '@blaze-cache/devtools-react';

// The built-in panel — dev-only by default: a production build renders nothing
// unless you pass enabled={true} explicitly. Toggles with mod+shift+k.
<DevtoolsPanel cache={cache} label="playground" />;

// The headless hook — the same store the panel uses, for an app's own UI.
const { caches, selected, snapshot, events, actions, commit, loadMore } =
  useDevtools({ caches: [cache], enabled: import.meta.env.DEV });

// commit() applies the mutation, flushes pending writes, then refreshes —
// so the page you read next already sees your edit.
commit(() => actions.set('user:1', '{"role":"admin"}', { parse: 'json', ttlMs: 60_000 }));
commit(() => actions.invalidateTags('user'));
commit(() => actions.touch('user:1'));          // → false when the key is gone

// Reads never move the counters; persistence actions reject with one clear error
// when the cache was created without persistence.
console.log(actions.summary('user:1', { valueMode: 'summary' }));
await actions.flush();                          // or hydrate() / rotate('gen-2')`;

  const sharedExample = `// No wasm, no IndexedDB, no DOM — safe in Node, SSR and serializers.
import {
  REDACT_KEY_PATTERNS, isRedactedKey, redactKey,
  isBlazeRecord, makeBlazeKind, bindingFromKind, featureFromKind,
} from '@blaze-cache/core/shared';

// Deny-by-default redaction, shared by every transport and the event feed.
isRedactedKey('Authorization');   // true
redactKey('session:abc');         // '[redacted]'
redactKey('user:42');             // 'user:42'
REDACT_KEY_PATTERNS.length;       // 9 frozen patterns

// Frozen, version-tolerant guard — future envelope versions still pass.
const record = { kind: 'next:route', v: 2, data: { id: 1 }, storedAt: Date.now() };
isBlazeRecord(record);            // true — data is never inspected
isBlazeRecord({ kind: 'x', v: 1 }); // false

// One naming convention for every binding's records.
const kind = makeBlazeKind('next', 'route'); // 'next:route'
bindingFromKind(kind);  // 'next'
featureFromKind(kind);  // 'route'`
  const integrationExample = `import { resolveKey, makeTag, purgeKind, subscribeValue, subscribeAsyncValue } from '@blaze-cache/integration-core';

// 1. Keys that cannot collide: parts are escaped, so ['a:b', 'c'] ≠ ['a', 'b', 'c'].
const key = resolveKey(['react', 'user', 42]); // 'react:user:42'

// 2. Tags form a path, so a purge can never escape its own branch.
const routeTag = makeTag('react', 'next', 'route'); // 'react:next:route'
purgeKind(cache, 'react:next');        // removes react:next and react:next:route
purgeKind(cache, 'react:next:route');  // removes react:next:route — never its parent

// 3. One subscription per key, delivered through a single shared listener per cache:
//    throttled into one microtask, called only when something observable changed.
const stop = subscribeValue(cache, key, (value) => render(value));
stop(); // the last unsubscribe removes the cache's wildcard listener entirely

// 4. Async state — one shape every binding maps onto its own primitive.
const stopAsync = subscribeAsyncValue(cache, key, setState, {
  load: (k) => cache.getAsync(k), // tiered mode: disk is the source of truth
});`
  const reactExample = `import { BlazeProvider, useBlazeValue, useBlazeQueryState, useBlazeSet } from '@blaze-cache/react';

// One provider per app — a ready cache, or a createCache factory with a fallback.
// onError is the single sink for every failure beneath it; wasm is never touched at import.
<BlazeProvider cache={cache} onError={(error, source) => report(error, source)}>
  <App />
</BlazeProvider>;

// A live value: the cache's own reference, so Object.is bails out of re-renders, and
// the subscription reads with peek — StrictMode's double render cannot move the hit rate.
const user = useBlazeValue('user:' + id);

// A page that stays live: re-runs through the shared multiplexer on every mutation.
// Requires createCache({ indexes: true }) — with indexes off it throws, naming the option.
const todos = useBlazeQueryState({ prefix: 'todos:', limit: 20, includeValues: true });
todos.items;      // rows for the current page
todos.loadMore(); // the next page — it shows it, it does not accumulate
todos.refresh();  // restart from page one

// Imperative verbs — stable callbacks, failures reported to onError, never thrown
// inside a handler. useBlazeSet takes its ttlMs/tags options once, at the hook.
const toggle = useBlazeSet('todo:' + id, { ttlMs: 60_000, tags: ['todo'] });
toggle(next);`
  const nextExample = `// app/todos/page.tsx — a server component: no cache here, only plain records.
import { makeSnapshotFromRecords } from '@blaze-cache/integration-core/snapshot';
import { BlazeCacheProvider } from '@blaze-cache/next';

const snapshot = makeSnapshotFromRecords(await loadTodos());

export default function Page() {
  return (
    <BlazeCacheProvider initialSnapshot={snapshot} createCache={{ capacity: 64 }}>
      <Todos />
    </BlazeCacheProvider>
  );
}

// app/todos/todos.tsx — 'use client': the wasm-backed cache is created here, in an effect.
import { useBlazeCache, useBlazeHydrated, useBlazeValue } from '@blaze-cache/next';
import { withBlazeFetch } from '@blaze-cache/next/fetch';

function Todos() {
  // false on the server AND on the first client pass; true once the snapshot restore
  // and the IndexedDB hydrate have been applied and reconciled.
  const hydrated = useBlazeHydrated();
  const todos = useBlazeValue('next:todos'); // reads the server's records before the swap

  const { cache } = useBlazeCache();
  const fetch = withBlazeFetch(cache, { route: 'todos' });
  // every stored response: framework → next → next:route → next:route:todos → …
  // cache.invalidateTags('next:route') is revalidateTag('todos'), client-side.
  fetch('/api/todos');
  return <List hydrated={hydrated} todos={todos} />;
}`
  const vueExample = `import { createBlazePlugin, useBlaze, useBlazeValue, useBlazeQuery, useBlazeTag, trigger } from '@blaze-cache/vue';

// One plugin per app — it injects the cache, or creates one from options, and hands
// back 'ready' to await before mount(). No wasm, no IndexedDB, no DOM at import time.
createApp(App).use(createBlazePlugin(cache));

// The cache itself — generically typed, never nullable: a component that renders
// before an options/factory source has produced it throws a named error instead of
// quietly receiving null.
const cache = useBlaze();

// A live value as a shallowRef over the cache's own reference: cached objects are
// never deep-proxied, so identity is preserved and an unrelated write to another
// key leaves the reference stable.
const user = useBlazeValue<User>('user:' + id);

// A page that stays live: cursor-paged rows plus loadMore()/refresh(). Reactive
// queries require createCache({ indexes: true }) — with indexes off they throw,
// naming the option. Pass a getter when the filter depends on reactive state.
const todos = useBlazeQuery<Todo>(() => ({ prefix: 'todos:', limit: 20, includeValues: true }));
todos.value.items;      // rows for the current page
todos.value.loadMore(); // the next page — it shows it, it does not accumulate
todos.value.refresh();  // restart from page one

// Recomputes exactly when the tag's membership changes — a membership-stable
// array, so writes to an unchanged key set never fire the watcher.
const drafts = useBlazeTag('draft');

// trigger() wraps triggerRef: in-place mutation of a cached object does not
// notify (a deep proxy on the read path is exactly what this binding avoids) —
// this is the explicit escape hatch, one notification, same reference.
trigger(user);`
  const piniaExample = `import { blazePiniaPlugin, purgeBlazePinia } from '@blaze-cache/pinia';

// The binding installs on the pinia the app was created with — the cache reaches
// it through the injection graph, and the binding never creates one itself.
const pinia = createPinia().use(blazePiniaPlugin);
createApp(App).use(createBlazePlugin(cache)).use(pinia);

// Per store: 'blaze' is the whole opt-in, and 'blaze: {}' is a complete
// configuration. A store without it is untouched — no listener, no key, no write.
export const useCartStore = defineStore('cart', {
  state: () => ({ items: [], coupon: null }),
  blaze: { ttlMs: 60_000, tags: ['session'], pick: ['items'] },
});

// Store → cache: every change to the picked state writes through (detached
// $subscribe, sync flush). Cache → store: a restore, an invalidation or another
// tab patches the store back — but never over an edit in progress.
// Hydration runs before either direction is wired up, so the first client pass
// neither re-writes storage nor broadcasts; afterwards insert-if-absent, a local
// edit wins and absence always clears.

// Purge one store or every record this plugin wrote — segment by segment, so
// purging 'cart' never reaches 'cart2'.
purgeBlazePinia(cache, 'cart');`
  const svelteExample = `import { setBlazeContext, blazeStore, blazeQueryStore } from '@blaze-cache/svelte';
import { blazeValue } from '@blaze-cache/svelte/runes';

// Root component: one hand-off, everything beneath reads through it.
setBlazeContext(cache);

// Store path (Svelte 4 + 5) — a readable over subscribeValue: the cache's
// live reference by identity, never cloned, never deep-proxied. Unmounting
// the component is the unsubscription.
const me = blazeStore<User>('user:me');

// A page that stays live: cursor-paged rows plus loadMore()/refresh(),
// re-run on every mutation through the shared multiplexer. Reactive
// queries require createCache({ indexes: true }) and throw core's
// setup error naming it otherwise; tiered mode goes through queryAsync().
const todos = blazeQueryStore<Todo>({ prefix: 'todos:', limit: 20, includeValues: true });
$todos.items;       // rows for the current page
$todos.loadMore();  // the next page — it shows it, it does not accumulate
$todos.refresh();   // restart from page one

// Runes path (Svelte >= 5.7), behind /runes: the same subscription bridged
// through createSubscriber and held in $state.raw — never plain $state,
// whose deep proxy would hand every template a copy.
const user = blazeValue<User>(\`user:\${id}\`);
user.current;       // reading registers the reader; identity is preserved`
  const sveltekitExample = `// src/lib/blaze.ts (or #lib/blaze) — the app's one cache, browser only
import { browser } from '$app/env';
import { createBlazeKitCache } from '@blaze-cache/sveltekit';

// Top-level await: every importer waits for it, so the cache exists before
// the first component initialises. On the server the ternary never calls the
// package, so the dynamic import('@blaze-cache/core') stays unexecuted.
export const cache = browser
  ? await createBlazeKitCache({ browser, persistence: { namespace: 'my-app' } })
  : undefined;

// src/hooks.client.ts
import '#lib/blaze';

// src/routes/+layout.server.ts — this request's records, built per request
import { makeSnapshotFromRecords } from '@blaze-cache/integration-core/snapshot';
export const load = async () => ({
  blaze: makeSnapshotFromRecords([{ key: 'user:me', value: await getUser(), tags: ['user'] }]),
});

// src/routes/+layout.svelte
import { setBlazeKitContext } from '@blaze-cache/sveltekit';
const blaze = setBlazeKitContext({ browser, cache, snapshot: data.blaze });

// The layout outlives client-side navigations: re-stage on every flush.
// restore() is insert-if-absent and idempotent, so firing it is free.
$effect.pre(() => blaze.restore(data.blaze));`
  const solidExample = `// main.tsx — one provider over the ready-made cache. Client-only by contract:
// every entry point checks isServer from solid-js/web first, so a server
// render throws an explained error instead of half-working.
import { render } from 'solid-js/web';
import { BlazeProvider } from '@blaze-cache/solid';

render(() => (
  <BlazeProvider cache={cache} onError={(error, source) => report(error, source)}>
    <App />
  </BlazeProvider>
), rootEl);

// App.tsx
import { useBlaze, createBlazeValue, createBlazeQuery, createBlazeAsyncValue } from '@blaze-cache/solid';

const { cache } = useBlaze<Todo>();   // throws with an actionable error when missing

// The cache's live reference — Solid signals compare by identity, so there is
// nothing to clone or proxy. The seed reads the snapshot overlay; later reads peek.
const me = createBlazeValue<User>('user:me');

// A page that stays live: cursor-paged rows plus loadMore()/refresh(). The filter
// may be a getter — () => ({ prefix, limit: pageSize() }) — and its content is the
// subscription identity. Reactive queries need createCache({ indexes: true }).
const todos = createBlazeQuery<Todo>({ prefix: 'todos:', limit: 20, includeValues: true });

// Tiered mode: pending/ready/error with stale built in — branch on status (there
// is no <Suspense>: Solid's pairs with createResource). One holder per (cache, key).
const profile = createBlazeAsyncValue<Profile>('profile', { load: loadProfile });
profile().status;   // 'pending' | 'ready' | 'error'
profile().stale;    // evicted to stay in capacity — render it, refresh in the background

// Cleanup belongs to the owner: every accessor registers onCleanup, so unmounting
// removes its view and the last one detaches the shared multiplexer listener.`
  const benchmarkExample = `pnpm bench            # Node: 10 scenarios × 5 payload sizes × 2 kinds
pnpm bench:browser    # the identical suite in headless Chrome
pnpm bench:ci         # --quick run + 20% regression gate
# version A/B methodology + raw JSON: docs/benchmarks/RESULTS.md`

  const [mobileOpen, setMobileOpen] = useState(false)
  const [activeId, setActiveId] = useState("overview")
  const sidebarRef = useRef<HTMLElement>(null)

  useEffect(() => {
    // The SPA ships one index.html for every route, so title, description, canonical and
    // the social tags are rewritten here for whichever release the URL selected — the
    // crawlers that render JS see per-page metadata, the rest fall back to index.html.
    const r = RELEASES[releaseId]
    const title = r.prerelease
      ? `Blaze Cache ${r.version} (prerelease) — Docs`
      : isArchived
        ? `Blaze Cache ${r.version} (archive) — Docs`
        : "Blaze Cache 0.5.0 — Full-Featured Client-Side Cache"
    const routePath =
      releaseId === "beta"
        ? "/beta"
        : releaseId === "stable"
          ? "/"
          : releaseId === "previous"
            ? "/0.4.0"
            : releaseId === "older"
              ? "/0.3.0"
              : "/0.2.5"
    const canonical = `https://blaze-cache.github.io${import.meta.env.BASE_URL.replace(/\/+$/, "")}${routePath}`
    const setMeta = (selector: string, attr: "content" | "href", value: string) => {
      document.querySelector(selector)?.setAttribute(attr, value)
    }

    document.title = title
    setMeta('meta[name="title"]', "content", title)
    setMeta('meta[name="description"]', "content", r.metaDescription)
    setMeta('meta[property="og:title"]', "content", title)
    setMeta('meta[property="og:description"]', "content", r.metaDescription)
    setMeta('meta[property="og:url"]', "content", canonical)
    setMeta('meta[name="twitter:title"]', "content", title)
    setMeta('meta[name="twitter:description"]', "content", r.metaDescription)
    setMeta('meta[name="twitter:url"]', "content", canonical)
    setMeta('link[rel="canonical"]', "href", canonical)

    // Switching versions rewrites the URL without a reload — keep deep links where they are.
    if (!window.location.hash) window.scrollTo({ top: 0 })
  }, [releaseId, isArchived])

  // Sidebar highlight — the section whose heading has passed the sticky header wins.
  // A narrow IntersectionObserver band can report several sections in one batch in an
  // arbitrary order, so a jump (or two long sections overlapping the band) used to leave
  // the highlight on the previous item. Reading the nav order on each frame is deterministic.
  //
  // A clicked item is held as `pending` until the smooth scroll lands: otherwise the
  // tracker would walk the highlight through every section passed on the way (a jump to a
  // far section takes seconds), and the click would look like it did nothing.
  const pending = useRef<{ id: string; until: number } | null>(null)
  const jumpTo = (id: string) => {
    pending.current = { id, until: Date.now() + 3000 }
    setActiveId(id)
  }
  useEffect(() => {
    let frame = 0
    let lastHighlighted = ""
    const update = () => {
      frame = 0
      const nav = RELEASES[releaseId].nav
      // Sticky header (64px) plus the sections' scroll-mt-28 (112px).
      const anchorLine = 140
      let current = nav[0]?.id ?? "overview"
      for (const item of nav) {
        const el = document.getElementById(item.id)
        if (el && el.getBoundingClientRect().top <= anchorLine) current = item.id
      }
      // The last section's heading may never reach the anchor line on a short page.
      if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2) {
        current = nav[nav.length - 1]?.id ?? current
      }
      // A click holds the highlight on its target until the target arrives (or the
      // fallback deadline passes, so an interrupted scroll cannot pin it forever).
      const target = pending.current
      if (target) {
        const el = document.getElementById(target.id)
        const arrived = !el || el.getBoundingClientRect().top <= anchorLine
        if (arrived || Date.now() > target.until) pending.current = null
        else current = target.id
      }
      if (current === lastHighlighted) return
      lastHighlighted = current
      setActiveId(current)
      // The nav list is taller than a viewport: keep the highlighted item visible inside
      // the sidebar's own scroll area so a jump never highlights an off-screen row.
      const navEl = sidebarRef.current
      const link = navEl?.querySelector<HTMLElement>(`[data-nav-id="${current}"]`)
      if (navEl && link) {
        const navRect = navEl.getBoundingClientRect()
        const linkRect = link.getBoundingClientRect()
        if (linkRect.top < navRect.top + 8) navEl.scrollTop -= navRect.top + 8 - linkRect.top
        else if (linkRect.bottom > navRect.bottom - 8) navEl.scrollTop += linkRect.bottom - navRect.bottom + 8
      }
    }
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(update)
    }
    // A user scroll interrupts a smooth jump: let the tracker follow them again at once.
    const cancelPending = () => {
      pending.current = null
    }
    update()
    window.addEventListener("scroll", schedule, { passive: true })
    window.addEventListener("resize", schedule)
    window.addEventListener("hashchange", schedule)
    window.addEventListener("wheel", cancelPending, { passive: true })
    window.addEventListener("touchstart", cancelPending, { passive: true })
    return () => {
      if (frame) window.cancelAnimationFrame(frame)
      window.removeEventListener("scroll", schedule)
      window.removeEventListener("resize", schedule)
      window.removeEventListener("hashchange", schedule)
      window.removeEventListener("wheel", cancelPending)
      window.removeEventListener("touchstart", cancelPending)
    }
  }, [releaseId])

  return (
    <div className="min-h-screen bg-background text-foreground selection:bg-primary/30">
      {/* Top header */}
      <header className="sticky top-0 z-50 border-b border-border bg-background/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-6">
          <img src={Logo} alt="Blaze Cache" className="h-9 w-auto" />
          <div className="flex items-center gap-2">
            <h1 className="text-base font-bold tracking-tight leading-none">Blaze Cache</h1>
            <Badge>{release.badge}</Badge>
            {release.isNew && <Badge variant="outline" className="border-primary text-flame">new</Badge>}
          </div>
          {/* Version switcher — the prerelease route tracks npm's `beta` tag, the stable
              route `latest`, and the three older lines are archives. Labels come from
              the release record, so a version bump happens in exactly one place. */}
          <nav aria-label="Documentation version" className="hidden items-center gap-1 rounded-lg border border-border bg-card p-0.5 px-3 lg:flex">
            <VersionLink to="/beta" active={releaseId === "beta"}>{RELEASES.beta.badge}</VersionLink>
            <VersionLink to="/" active={releaseId === "stable"} isNew>{RELEASES.stable.badge}</VersionLink>
            <VersionLink to="/0.4.0" active={releaseId === "previous"}>{RELEASES.previous.badge}</VersionLink>
            <VersionLink to="/0.3.0" active={releaseId === "older"}>{RELEASES.older.badge}</VersionLink>
            <VersionLink to="/0.2.5" active={releaseId === "legacy"}>{RELEASES.legacy.badge}</VersionLink>
          </nav>
          <div className="ml-auto flex items-center gap-3">
            <button onClick={() => setMobileOpen(true)} className="lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-md border border-border bg-card text-foreground hover:bg-primary hover:text-white" aria-label="Open menu"><Menu size={18} /></button>
            {/* max-md:hidden, not hidden md:inline-flex: the shadcn base class sets
                inline-flex, which Tailwind emits after .hidden — so `hidden` never wins. */}
            <Button size="sm" variant="outline" className="max-md:hidden border-border bg-card text-foreground hover:bg-primary hover:text-white hover:border-primary"><a href="https://github.com/blaze-cache/blaze-cache" target="_blank" rel="noreferrer">GitHub <span className="ml-1 rounded-full bg-primary px-1.5 text-[10px] font-bold">3</span></a></Button>
            <Button size="sm" className="max-md:hidden bg-primary text-white hover:bg-[#a0283a] shadow-[0_0_20px_rgba(138,30,46,0.35)]" onClick={() => document.getElementById("install")?.scrollIntoView({ behavior: "smooth" })}>Get Started</Button>
            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-60 lg:hidden" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <aside className="absolute left-0 top-0 h-full w-72 bg-card border-r border-border shadow-2xl shadow-black/40 p-6 overflow-y-auto">
            <div className="flex items-center justify-between mb-8">
              <img src={Logo} alt="Blaze Cache" className="h-8 w-auto" />
              <button onClick={() => setMobileOpen(false)} className="rounded-md p-2 text-muted-foreground hover:text-white hover:bg-primary" aria-label="Close menu"><X size={20} /></button>
            </div>
            <nav className="space-y-2">
              {navItems.map((n) => (
                <a key={n.id} href={`#${n.id}`} onClick={() => { jumpTo(n.id); setMobileOpen(false) }} className={`block rounded-lg px-3 py-3 text-sm font-medium transition-colors ${activeId === n.id ? "text-primary-foreground bg-primary" : "text-muted-foreground hover:bg-primary hover:text-white"}`}>
                  {n.label}
                </a>
              ))}
            </nav>
            <div className="mt-6 border-t border-border pt-5">
              <p className="mb-3 px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Docs version</p>
              <div className="flex flex-wrap gap-2 px-1">
                <VersionLink to="/beta" active={releaseId === "beta"}>{RELEASES.beta.badge}</VersionLink>
                <VersionLink to="/" active={releaseId === "stable"} isNew>{RELEASES.stable.badge}</VersionLink>
                <VersionLink to="/0.4.0" active={releaseId === "previous"}>{RELEASES.previous.badge}</VersionLink>
                <VersionLink to="/0.3.0" active={releaseId === "older"}>{RELEASES.older.badge}</VersionLink>
                <VersionLink to="/0.2.5" active={releaseId === "legacy"}>{RELEASES.legacy.badge}</VersionLink>
              </div>
            </div>
            <div className="mt-8 flex flex-col gap-3">
              <a href="https://github.com/blaze-cache/blaze-cache" target="_blank" rel="noreferrer" className="inline-flex items-center justify-center rounded-lg border border-border bg-card px-4 py-2.5 text-sm font-medium text-foreground hover:bg-primary hover:text-white">GitHub</a>
            </div>
          </aside>
        </div>
      )}

      <div className="mx-auto max-w-7xl px-6 py-12 lg:py-16">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-[260px_1fr]">
          {/* Sidebar — sticky and vertically scrollable: the current route lists 27
              sections, which can exceed a short viewport. The scrollbar itself is
              hidden (still wheel/trackpad/keyboard scrollable). */}
          <aside className="hidden lg:block">
            <nav ref={sidebarRef} className="sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto overscroll-contain pr-1 scrollbar-none [&::-webkit-scrollbar]:hidden">
              <div className="relative pl-4">
                {/* Vertical line */}
                <div className="absolute left-2.75 top-2 bottom-2 w-0.5 bg-secondary rounded-full" />
                {navItems.map((n, idx) => {
                  const active = activeId === n.id;
                  const group = navGroup(n.id);
                  const prev = navItems[idx - 1];
                  const prevGroup = prev ? navGroup(prev.id) : "";
                  return (
                    <Fragment key={n.id}>
                      {group && group !== prevGroup && (
                        <div className="mt-3 mb-1 px-3 text-[10px] font-bold uppercase tracking-widest text-flame">{group}</div>
                      )}
                    <a data-nav-id={n.id} href={`#${n.id}`} onClick={() => jumpTo(n.id)} className="relative flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors mb-1 group">
                      {/* Dot */}
                      <span className={`absolute -left-2.75 top-1/2 -translate-y-1/2 h-3 w-3 rounded-full border-2 shadow-md transition-all duration-300 z-10 ${active ? "bg-primary border-primary shadow-[#8a1e2e]/40 scale-125" : "bg-card border-stroke group-hover:border-primary"}`} />
                      {/* Label */}
                      <span className={`truncate transition-colors ${active ? "text-foreground font-semibold" : "text-muted-foreground group-hover:text-primary-foreground"}`}>
                        {n.label}
                      </span>
                    </a>
                    </Fragment>
                  )
                })}
              </div>
            </nav>
          </aside>

          <main className="min-w-0">
            {/* Which release these docs describe */}
            {isBeta ? (
              <div className="mb-10 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-amber-600/50 bg-card px-5 py-4 text-sm text-muted-foreground">
                <Badge variant="outline" className="border-amber-600/60 text-amber-700 dark:text-amber-300">{release.installTag.replace(/^@/, "") || "prerelease"}</Badge>
                <span>These docs describe <strong>{release.badge}</strong>, a prerelease — the new packages install with <code className="font-mono text-foreground">{release.installTag}</code>; everything else is unchanged at <strong>{RELEASES.stable.badge}</strong>.</span>
                <Link to="/" className="font-medium text-flame underline underline-offset-4 hover:text-foreground">Stable docs are {RELEASES.stable.badge} →</Link>
              </div>
            ) : isArchived ? (
              <div className="mb-10 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-border bg-card px-5 py-4 text-sm text-muted-foreground">
                <Badge variant="outline">archive</Badge>
                <span>These docs describe <strong>{release.badge}</strong>, an earlier release.</span>
                <Link to="/" className="font-medium text-flame underline underline-offset-4 hover:text-foreground">Current docs are {RELEASES.stable.badge} →</Link>
              </div>
            ) : (
              <div className="mb-10 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-primary/40 bg-card px-5 py-4 text-sm text-muted-foreground">
                <Badge variant="outline">stable</Badge>
                <Badge variant="outline" className="border-primary text-flame">new</Badge>
                <span>Documenting the latest release, <strong className="text-foreground">{release.badge}</strong> — devtools, the cursor query API, tiered offline storage and published benchmarks.</span>
                <a href="#whatsnew" className="font-medium text-flame underline underline-offset-4 hover:text-foreground">See what's new →</a>
              </div>
            )}

            {/* Hero */}
            <section id="overview" className="mb-20">
              <div className="relative overflow-hidden rounded-3xl border border-border bg-linear-to-br from-card via-background to-card shadow-2xl shadow-[#8a1e2e]/10 px-8 py-14 md:px-14 md:py-16">
                <div className="absolute -top-20 -right-20 h-64 w-64 rounded-full bg-primary/20 blur-3xl" />
                <div className="absolute -bottom-20 -left-20 h-64 w-64 rounded-full bg-[#6b1020]/20 blur-3xl" />
                <div className="relative">
                  <p className="text-sm font-semibold uppercase tracking-[0.18em] text-flame mb-4">Blaze Cache</p>
                  <h2 className="text-3xl md:text-5xl font-bold tracking-tight leading-[1.15] bg-linear-to-br from-foreground via-foreground to-primary bg-clip-text text-transparent mb-6 max-w-4xl">A full-featured client-side cache for the browser: TTL, tags, SIEVE eviction, and IndexedDB persistence, powered by Rust and WebAssembly.</h2>
                  <div className="mt-8 flex flex-wrap gap-3">
                    <Badge className="text-sm px-3 py-1">Wasm hot path</Badge>
                    <Badge className="text-sm px-3 py-1">O(1) eviction</Badge>
                    <Badge className="text-sm px-3 py-1">ESM only</Badge>
                    <Badge variant="outline" className="text-sm px-3 py-1">{release.tests.total} tests</Badge>
                  </div>
                  <p className="mt-4 text-sm text-muted-foreground">
                    Verified by <strong className="text-foreground">{release.tests.total} automated tests</strong> — {release.tests.detail}. The offline suites need no network.
                  </p>
                </div>
              </div>

              <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6">
                <Card className="border-border bg-card/60 backdrop-blur">
                  <CardHeader>
                    <Zap className="h-6 w-6 text-flame mb-2" />
                    <CardTitle>Synchronous</CardTitle>
                    <CardDescription>After initialization, every get/set is fully synchronous—no Promises on the hot path.</CardDescription>
                  </CardHeader>
                </Card>
                <Card className="border-border bg-card/60 backdrop-blur">
                  <CardHeader>
                    <Flame className="h-6 w-6 text-flame mb-2" />
                    <CardTitle>SIEVE Eviction</CardTitle>
                    <CardDescription>Scan-resistant, O(1)-amortised eviction with a tiny footprint and no JS object churn.</CardDescription>
                  </CardHeader>
                </Card>
                <Card className="border-border bg-card/60 backdrop-blur">
                  <CardHeader>
                    <Database className="h-6 w-6 text-flame mb-2" />
                    <CardTitle>IndexedDB</CardTitle>
                    <CardDescription>Optional write-through persistence that hydrates before createCache() resolves.</CardDescription>
                  </CardHeader>
                </Card>
              </div>
            </section>

            <Separator className="my-16 bg-border" />

            {/* What's new in this release */}
            {release.whatsNew.length > 0 && (
              <>
                <section id="whatsnew" className="mb-20 scroll-mt-28">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/20 text-flame shadow-lg shadow-[#8a1e2e]/10"><Sparkles size={20} /></div>
                    <h3 className="text-3xl font-bold font-mono tracking-tight">What's New</h3>
                    <Badge variant="outline" className="text-[11px]">{release.badge}</Badge>
                  </div>
                  <p className="text-muted-foreground mb-6 max-w-3xl">
                    What shipped in <strong className="text-foreground">{release.badge}</strong> —
                    newest first, each card linking to the section that documents it.
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {release.whatsNew.map((item) => (
                      <Card key={item.title} className="border-border bg-card hover:border-primary transition-colors">
                        <CardHeader>
                          <Badge variant="outline" className={`w-fit ${KIND_CLS[item.kind] ?? KIND_CLS.new}`}>{item.kind}</Badge>
                          <CardTitle><RichText text={item.title} /></CardTitle>
                          <CardDescription className="leading-relaxed"><RichText text={item.desc} /></CardDescription>
                        </CardHeader>
                        <CardContent className="flex flex-wrap items-center justify-between gap-3">
                          <a href={item.href} className="inline-flex items-center gap-1 text-sm font-medium text-flame hover:text-foreground transition-colors">
                            {item.more} <span aria-hidden="true">→</span>
                          </a>
                          {item.commits.length > 0 && (
                            <span className="flex flex-wrap items-center gap-1.5" aria-label="Commits behind this change">
                              {item.commits.map((sha) => (
                                <a
                                  key={sha}
                                  href={`${COMMIT_BASE}${sha}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  title={`commit ${sha}`}
                                  className="rounded bg-code px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground transition-colors hover:bg-primary/20 hover:text-flame"
                                >
                                  {sha.slice(0, 7)}
                                </a>
                              ))}
                            </span>
                          )}
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </section>

                <Separator className="my-16 bg-border" />
              </>
            )}

            {/* Installation */}
            <section id="install" className="mb-20 scroll-mt-28">
              <div className="flex items-center gap-3 mb-6">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/20 text-flame shadow-lg shadow-[#8a1e2e]/10"><Terminal size={20} /></div>
                <h3 className="text-3xl font-bold font-mono tracking-tight">Installation</h3>
              </div>
              <div className={`grid grid-cols-1 gap-6 ${isCurrent ? "md:grid-cols-2" : "md:grid-cols-3"}`}>
                {release.packages.map((i) => (
                  <Card key={i.pkg} className="border-border bg-card">
                    <CardHeader>
                      <CardTitle className="font-mono text-base wrap-break-word">{i.pkg}</CardTitle>
                      <CardDescription className="text-xs">{i.note}</CardDescription>
                      <div className="mt-2 break-all rounded-md bg-code p-3 font-mono text-xs text-foreground border border-border">npm install {i.pkg}{i.tag ?? release.installTag}</div>
                    </CardHeader>
                    <CardContent>
                      <p className="text-xs text-muted-foreground">Peer dependencies: <span className="font-medium text-foreground">{i.peers}</span></p>
                    </CardContent>
                  </Card>
                ))}
              </div>

              <div className="mt-6 rounded-xl border border-border bg-card p-6 shadow-xl shadow-black/20 relative">
                <h4 className="font-semibold text-lg mb-1">Quick Start</h4>
                <p className="mb-3 text-sm text-muted-foreground">Core is the only requirement — copy the lines for the integrations you actually use.</p>
                <CodeBlock code={quickStart} lang="bash" /><CopyButton text={quickStart} />
              </div>
            </section>

            <Separator className="my-16 bg-border" />

            {/* Core API */}
            <section id="core" className="mb-20 scroll-mt-28">
              <div className="flex items-center gap-3 mb-6">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/20 text-flame shadow-lg shadow-[#8a1e2e]/10"><Component size={20} /></div>
                <h3 className="text-3xl font-bold font-mono tracking-tight">Core API</h3>
              </div>
              <p className="text-muted-foreground mb-6">Create a cache instance. All reads/writes are synchronous after initialization.</p>
              <Card className="border-border bg-card overflow-hidden">
                <CardHeader className="border-b border-border">
                  <code className="font-mono text-sm text-flame">createCache(options?) → Promise&lt;BlazeCache&gt;</code>
                </CardHeader>
                <CardContent className="pt-6 relative">
                  <CodeBlock code={coreExample} lang="ts" /><CopyButton text={coreExample} />
                </CardContent>
              </Card>

              <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-3">
                {release.coreMethods.map(({ name, sig, desc, isNew }) => (
                  <div key={name} className="text-left rounded-xl border border-border bg-card px-4 py-3 shadow-sm hover:border-primary transition-colors group">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-sm font-semibold text-foreground group-hover:text-foreground">.{name}()</span>
                      <span className="flex items-center gap-2">
                        {isNew && <Badge variant="outline" className="border-primary px-1.5 py-0 text-[10px] text-flame">new</Badge>}
                        <span className="text-xs text-muted-foreground font-mono">{sig}</span>
                      </span>
                    </div>
                    <div className="mt-2 text-xs text-muted-foreground leading-relaxed">{desc}</div>
                  </div>
                ))}
              </div>
            </section>

            <Separator className="my-16 bg-border" />

            {/* Events */}
            <>
                <section id="events" className="mb-20 scroll-mt-28">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/20 text-flame shadow-lg shadow-[#8a1e2e]/10"><Radio size={20} /></div>
                    <h3 className="text-3xl font-bold font-mono tracking-tight">Events</h3>
                  </div>
                  <p className="mb-6 max-w-3xl text-muted-foreground">
                    Everything the cache does is observable through a typed event system.
                    <code className="text-flame"> on(type, listener)</code> subscribes to one
                    event type — the payload typed to exactly that event —{" "}
                    <code className="text-flame">on(listener)</code> subscribes to{" "}
                    <strong className="text-foreground">all</strong> of them (wildcard), both
                    return their own unsubscribe function, and <code>once</code> /{" "}
                    <code>off</code> complete the API.
                  </p>
                  <Card className="border-border bg-card overflow-hidden">
                    <CardHeader className="border-b border-border">
                      <code className="font-mono text-sm text-flame">typed per event — or one listener for every event</code>
                    </CardHeader>
                    <CardContent className="pt-6 relative">
                      <CodeBlock code={`// One event type — the payload is typed to exactly that event.
const offEvict = cache.on('evict', ({ key, value }) => {
  console.log('the cache dropped', key, value);
});

// Wildcard: every event, payload the full union (narrow on event.type).
cache.on((event) => {
  if (event.type === 'hit') console.log('hit', event.key, event.value);
});

cache.once('clear', () => console.log('first clear, only once'));

cache.off('evict');   // every evict listener
cache.off();          // every listener, period
offEvict();           // …or just this one handle (idempotent)`} lang="ts" /><CopyButton text={`// One event type — the payload is typed to exactly that event.
const offEvict = cache.on('evict', ({ key, value }) => {
  console.log('the cache dropped', key, value);
});

// Wildcard: every event, payload the full union (narrow on event.type).
cache.on((event) => {
  if (event.type === 'hit') console.log('hit', event.key, event.value);
});

cache.once('clear', () => console.log('first clear, only once'));

cache.off('evict');   // every evict listener
cache.off();          // every listener, period
offEvict();           // …or just this one handle (idempotent)`} />
                    </CardContent>
                  </Card>

                  <div className="mt-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {[
                      { name: "hit", when: "`get()` / `getMany()` found a live entry", payload: "key, value", core: false },
                      { name: "miss", when: "a lookup found nothing — absent or expired", payload: "key", core: false },
                      { name: "set", when: "a key was stored (insert or replace)", payload: "key", core: false },
                      { name: "delete", when: "a key was removed and was present", payload: "key", core: false },
                      { name: "clear", when: "the cache was emptied", payload: "—", core: false },
                      { name: "invalidate", when: "`invalidateTags()` removed entries", payload: "keys", core: false },
                      { name: "prune", when: "`prune()` removed expired entries", payload: "keys", core: false },
                      { name: "touch", when: "`touch()` renewed a live entry's deadline", payload: "key", core: false },
                      { name: "evict", when: "the core dropped an entry to stay within capacity", payload: "key, value", core: true },
                      { name: "expire", when: "the core reclaimed an entry whose TTL elapsed", payload: "key, value", core: true },
                    ].map((e) => (
                      <div key={e.name} className="text-left rounded-xl border border-border bg-card px-4 py-3 shadow-sm hover:border-primary transition-colors group">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-sm font-semibold text-foreground group-hover:text-foreground">'{e.name}'</span>
                          {e.core && <Badge variant="outline" className="border-amber-600/60 px-1.5 py-0 text-[10px] text-amber-700 dark:text-amber-300">rust core</Badge>}
                        </div>
                        <div className="mt-2 text-xs text-muted-foreground leading-relaxed"><RichText text={e.when} /></div>
                        <div className="mt-2 font-mono text-[11px] text-muted-foreground">payload: {e.payload}</div>
                      </div>
                    ))}
                  </div>

                  <p className="mt-6 max-w-3xl text-muted-foreground">
                    Eight of those are raised in TypeScript around the call you made.{" "}
                    <code>evict</code> and <code>expire</code> happen{" "}
                    <em className="text-foreground not-italic font-medium">inside the Rust core</em>{" "}
                    and are delivered from an opt-in drop log: the first listener interested in
                    them switches it on through the wasm binding, and with no such listener the hot
                    path pays a single predictable branch — never a boundary crossing. Drains run
                    after <code>get</code>, <code>getMany</code>, <code>set</code> and{" "}
                    <code>setMany</code>, so an <code>evict</code> or <code>expire</code> lands right
                    after the operation that caused it. Listeners run
                    synchronously in registration order, a throwing listener is logged and skipped —
                    never able to undo a mutation — and reads that record nothing (<code>peek</code>,{" "}
                    <code>has</code>, <code>ttl</code>, <code>size</code>) emit nothing.{" "}
                    <code>dispose()</code> clears every listener along with the wasm memory.
                  </p>

                  {has040 && (
                    <div className="mt-8 space-y-6">
                      <Card className="border-border bg-card overflow-hidden">
                        <CardHeader className="border-b border-border">
                          <code className="font-mono text-sm text-flame">subscribe / subscribeMany / subscribeTag — new in {newIn}</code>
                        </CardHeader>
                        <CardContent className="pt-6 relative">
                          <CodeBlock code={`// The value-oriented front end of events: hand over a key, get the current value back.
const stop = cache.subscribe('user:42', (user, change) => {
  console.log(change.type, user);      // 'set' → the new value, 'delete' → undefined
});

const stopMany = cache.subscribeMany(['a', 'b'], (key, value, change) => {
  console.log(key, value, change.type);
});

const stopTag = cache.subscribeTag('user', ({ tag, keys, change }) => {
  console.log(tag, keys, change.type); // 'user', ['user:42'], 'invalidate'
});

stop(); stopMany(); stopTag();         // idempotent — also safe from inside a listener`} lang="ts" /><CopyButton text={`// The value-oriented front end of events: hand over a key, get the current value back.
const stop = cache.subscribe('user:42', (user, change) => {
  console.log(change.type, user);      // 'set' → the new value, 'delete' → undefined
});

const stopMany = cache.subscribeMany(['a', 'b'], (key, value, change) => {
  console.log(key, value, change.type);
});

const stopTag = cache.subscribeTag('user', ({ tag, keys, change }) => {
  console.log(tag, keys, change.type); // 'user', ['user:42'], 'invalidate'
});

stop(); stopMany(); stopTag();         // idempotent — also safe from inside a listener`} />
                        </CardContent>
                      </Card>
                      <p className="text-muted-foreground max-w-3xl">
                        The value is what the cache holds <em className="text-foreground not-italic font-medium">now</em>: the new
                        value after <code>set</code>, the unchanged one after <code>touch</code>, and{" "}
                        <code>undefined</code> after a removal — for <code>evict</code> /{" "}
                        <code>expire</code> the dropped reference is still on{" "}
                        <code>change.value</code>. <code>hit</code> and <code>miss</code> are not part
                        of a subscription at all: a lookup never wakes one. Tag subscriptions are the
                        part raw events cannot express — a removal carries no tags, so the layer keeps
                        a per-tag mirror of the live keys and attributes every removal to the tags it
                        actually hit, including entries dropped by a capacity sweep or a lapsed TTL.
                        Delivery matches the event system: synchronous, a throwing subscriber logged
                        and skipped, <code>{'{ once: true }'}</code> fires once then unsubscribes
                        itself. Everything is opt-in — with no subscription alive the layer does not
                        exist, and <code>get</code>/<code>set</code> are exactly what they were.
                      </p>
                    </div>
                  )}
                </section>

                <Separator className="my-16 bg-border" />
              </>

            {/* Typed Query API — the 0.5 line's own section, with its runnable example */}
            {has050 && (
              <>
                <section id="query" className="mb-20 scroll-mt-28">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/20 text-flame shadow-lg shadow-[#8a1e2e]/10"><Search size={20} /></div>
                    <h3 className="text-3xl font-bold font-mono tracking-tight">Typed Query API</h3>
                    <Badge className="text-xs px-2 py-0.5">New in {release.badge}</Badge>
                  </div>
                  <p className="text-muted-foreground mb-6 max-w-3xl">
                    Paged, typed lookups over the live cache. Opt in once with <code>indexes: true</code> —
                    with indexes off the hot path pays nothing and <code>query()</code> throws instead of
                    silently walking every entry. An explicit <code>fullScan: true</code> is the only O(n)
                    path, and rejects every constraint it would have to ignore.
                  </p>
                  <Card className="border-border bg-card overflow-hidden">
                    <CardHeader className="border-b border-border">
                      <code className="font-mono text-sm text-flame">createCache(&#123; indexes: true &#125;) → query / queryKeys / count</code>
                    </CardHeader>
                    <CardContent className="pt-6 relative">
                      <CodeBlock code={queryExample} lang="ts" /><CopyButton text={queryExample} />
                    </CardContent>
                  </Card>

                  <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-3">
                    {[
                      { name: "prefix", sig: "string", desc: "Only keys starting with this string." },
                      { name: "tags", sig: "{ any?, all?, none? }", desc: "Tag set logic: at least one, every one, or none of the listed tags." },
                      { name: "ttlRange", sig: "{ min?, max? }", desc: "Remaining TTL in milliseconds, not the original write window." },
                      { name: "keys", sig: "readonly string[]", desc: "Allow-list — only these keys are considered." },
                      { name: "limit", sig: "number (required)", desc: "Positive integer page size; query() throws without it." },
                      { name: "cursor", sig: "string", desc: "Opaque last-key anchor from a previous page, surviving deletion of that key." },
                      { name: "includeValues", sig: "boolean = false", desc: "Return live by-reference values — legal only with both maxEntries and maxValueBytes." },
                      { name: "maxEntries / maxValueBytes", sig: "number", desc: "Hard caps on rows and estimated value bytes; truncated reports a cut-short page." },
                      { name: "withTotal", sig: "boolean = false", desc: "Adds a separate full count pass as total." },
                      { name: "fullScan / where", sig: "boolean / (summary) => boolean", desc: "Explicit O(n) path with an optional post-filter; rejects prefix, tags, ttlRange and keys." },
                    ].map((o) => (
                      <div key={o.name} className="text-left rounded-xl border border-border bg-card px-4 py-3 shadow-sm hover:border-primary transition-colors group">
                        <div className="font-mono text-sm font-semibold text-foreground group-hover:text-foreground">{o.name}</div>
                        <div className="mt-0.5 font-mono text-xs text-muted-foreground wrap-break-word">{o.sig}</div>
                        <div className="mt-2 text-xs text-muted-foreground leading-relaxed">{o.desc}</div>
                      </div>
                    ))}
                  </div>

                  <p className="mt-6 max-w-3xl text-muted-foreground">
                    The same filters work on <code>queryKeys()</code> (keys only) and{" "}
                    <code>count()</code> (which takes every filter except <code>limit</code> and{" "}
                    <code>cursor</code>). Cursors are last-key anchors in ascending key order — they
                    survive deletion of the anchor key, and dropping the cursor restarts at page one.
                    The wasm bindings expose the same query across the boundary.
                  </p>
                </section>

                <Separator className="my-16 bg-border" />
              </>
            )}

            {/* The frozen shared contract — the 0.5 line's server-safe subpath */}
            {has050 && (
              <>
                <section id="shared" className="mb-20 scroll-mt-28">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/20 text-flame shadow-lg shadow-[#8a1e2e]/10"><ShieldCheck size={20} /></div>
                    <h3 className="text-3xl font-bold font-mono tracking-tight">Shared Contract</h3>
                    <code className="font-mono text-sm text-muted-foreground">@blaze-cache/core/shared</code>
                    <Badge className="text-xs px-2 py-0.5">New in {release.badge}</Badge>
                  </div>
                  <p className="text-muted-foreground mb-6 max-w-3xl">
                    A wasm-free, server-safe subpath that imports nothing from the cache runtime, IndexedDB
                    or the DOM. Bindings, snapshot bridges and devtools all import the same frozen shapes —
                    so what counts as a secret, and how a binding record is named, can never drift apart.
                  </p>
                  <Card className="border-border bg-card overflow-hidden">
                    <CardHeader className="border-b border-border">
                      <code className="font-mono text-sm text-flame">REDACT_KEY_PATTERNS · isBlazeRecord · &lt;binding&gt;:&lt;feature&gt;</code>
                    </CardHeader>
                    <CardContent className="pt-6 relative">
                      <CodeBlock code={sharedExample} lang="ts" /><CopyButton text={sharedExample} />
                    </CardContent>
                  </Card>

                  <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-3">
                    {[
                      { name: "REDACT_KEY_PATTERNS", sig: "readonly RegExp[] (frozen)", desc: "Nine deny-by-default patterns: authorization, token, cookie, credential, password, passwd, secret, api[-_]?key and session — matched case-insensitively against the whole key." },
                      { name: "isRedactedKey(key, patterns?)", sig: "boolean", desc: "True when the key matches any pattern. A pattern that throws, or is a stateful frozen global, fails closed — redaction never silently switches off." },
                      { name: "redactKey(key, patterns?, replacement?)", sig: "string", desc: "Returns the opaque [redacted] marker for sensitive keys, the key itself otherwise." },
                      { name: "BlazeRecord<V>", sig: "{ kind, v, data, storedAt }", desc: "The envelope written by framework bindings; storedAt breaks restore ties, v is guard-tested as any finite number." },
                      { name: "isBlazeRecord(value)", sig: "value is BlazeRecord", desc: "Frozen duck-typed guard, tolerant of older and newer envelope versions. Never inspects data, so a future record is still shown as a record — never expanded in the UI." },
                      { name: "makeBlazeKind(binding, feature)", sig: "string", desc: "Builds a namespaced kind such as next:route from the one shared separator." },
                      { name: "bindingFromKind / featureFromKind", sig: "string | undefined", desc: "Parse either half of a kind; undefined when it does not follow the convention (empty side or no separator)." },
                      { name: "KIND_SEPARATOR", sig: "':'", desc: "The single separator the convention is built on, exported so every binding agrees on it." },
                    ].map((o) => (
                      <div key={o.name} className="text-left rounded-xl border border-border bg-card px-4 py-3 shadow-sm hover:border-primary transition-colors group">
                        <div className="font-mono text-sm font-semibold text-foreground group-hover:text-foreground">{o.name}</div>
                        <div className="mt-0.5 font-mono text-xs text-muted-foreground wrap-break-word">{o.sig}</div>
                        <div className="mt-2 text-xs text-muted-foreground leading-relaxed">{o.desc}</div>
                      </div>
                    ))}
                  </div>

                  <p className="mt-6 max-w-3xl text-muted-foreground">
                    Nothing here loads wasm or touches a browser API, so a Node server, an SSR bundle or a
                    snapshot serialiser can import it safely. Devtools re-exports the same helpers — a summary
                    and a binding write therefore agree on what is secret and how records are named.
                  </p>
                </section>

                <Separator className="my-16 bg-border" />
              </>
            )}

            {/* Persistence, wasm loading, storage and multi-tab — the 0.4 line's own sections.
                Benchmarks renders with the repo material below, so the sidebar's Core run
                stays contiguous before the devtools chapter. */}
            {has040 && (
              <>
                <section id="persistence" className="mb-20 scroll-mt-28">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/20 text-flame shadow-lg shadow-[#8a1e2e]/10"><Database size={20} /></div>
                    <h3 className="text-3xl font-bold font-mono tracking-tight">Persistence</h3>
                    <Badge className="text-xs px-2 py-0.5">New in {newIn}</Badge>
                  </div>
                  <p className="text-muted-foreground mb-6 max-w-3xl">
                    Optional write-through storage, off by default: pass{" "}
                    <code className="text-flame">persistence</code> to{" "}
                    <code className="text-flame">createCache()</code> and it hydrates before the
                    promise resolves, then keeps writing in the background — debounced, coalesced
                    per key, flushed on <code>pagehide</code> and <code>visibilitychange</code>.
                    This release adds a control surface, session isolation and a schema stamp on
                    top of that.
                  </p>

                  <Card className="border-border bg-card overflow-hidden">
                    <CardHeader className="border-b border-border">
                      <code className="font-mono text-sm text-flame">createCache(&#123; persistence: … &#125;)</code>
                    </CardHeader>
                    <CardContent className="pt-6 relative">
                      <CodeBlock code={persistenceExample} lang="ts" /><CopyButton text={persistenceExample} />
                    </CardContent>
                  </Card>

                  <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-3">
                    {[
                      { name: "namespace", sig: "string = 'default'", desc: "Key prefix isolating this cache in the store — two caches in one database never collide. Never contains \\0; the key is built as namespace\\0generation\\0key." },
                      { name: "generation", sig: "string = ''", desc: "Session bucket folded into the key space: rows written under one generation are invisible to every other. Change it through persistence.rotate(), never by hand." },
                      { name: "debounceMs", sig: "number = 400", desc: "How long a write waits for more writes before reaching storage — the window where coalescing happens (three writes to one key produce one row). Finite, >= 0. Legacy alias: flushDelayMs." },
                      { name: "maxEntries", sig: "number = 2000", desc: "Records one flush writes at most, newest dirty keys win. Integer >= 1 — validated, because 0 would persist everything. Legacy alias: maxRecords." },
                      { name: "restoreExpired", sig: "boolean = false", desc: "Restore records whose TTL elapsed while the tab was away — with their original window restarted from now, never the dead remainder." },
                      { name: "writeMode", sig: "'debounce' | 'immediate'", desc: "'debounce' (default) waits debounceMs; 'immediate' flushes on the next task after a mutation, still coalescing everything written within it into one pass." },
                      { name: "onError", sig: "(error) => void", desc: "Receives failures nobody awaited — the timer's flush, the pagehide flush, a startup that fell back to memory-only. Awaited calls still reject. Default: console.error." },
                      { name: "onActivity", sig: "(activity) => void", desc: "Hydrate and flush start/finish, passes aborted by a rotation, rotations and errors — a channel deliberately separate from the cache's event bus." },
                      ...(has050
                        ? [
                            { name: "tiered", sig: "boolean = false", desc: "Opt in to tiered offline storage: storage is the source of truth and memory is a bounded working set. Hydration loads metadata only; getAsync()/queryAsync() load values on demand, while get()/query() stay synchronous and memory-only." },
                            { name: "maxBytes", sig: "number", desc: "Tiered only: approximate byte budget for values resident in memory. Dirty values are flushed before eviction, so the budget never loses data; SetOptions.sizeHint supplies the size of opaque values (JS cannot measure them)." },
                            { name: "maxDiskBytes", sig: "number", desc: "Tiered only: budget for stored rows. After each flush, expired rows go first and then the oldest until the estimate fits. Needs an adapter with scan() (the built-in IndexedDB one has it)." },
                          ]
                        : []),
                    ].map((o) => (
                      <div key={o.name} className="text-left rounded-xl border border-border bg-card px-4 py-3 shadow-sm hover:border-primary transition-colors group">
                        <div className="font-mono text-sm font-semibold text-foreground group-hover:text-foreground">{o.name}</div>
                        <div className="mt-0.5 font-mono text-xs text-muted-foreground wrap-break-word">{o.sig}</div>
                        <div className="mt-2 text-xs text-muted-foreground leading-relaxed">{o.desc}</div>
                      </div>
                    ))}
                  </div>

                  <p className="mt-6 max-w-3xl text-muted-foreground">
                    The legacy spellings <code>flushDelayMs</code> and <code>maxRecords</code>{" "}
                    still work as aliases; passing both spellings with different values throws. Every
                    option is validated when persistence is attached — a negative{" "}
                    <code>debounceMs</code>, a <code>maxEntries</code> below <code>1</code>, an
                    unknown <code>writeMode</code> or a NUL in the namespace throws from{" "}
                    <code>create</code> rather than misbehaving later.
                  </p>

                  {has050 && (
                    <>
                    <h4 className="mt-10 mb-4 text-xl font-bold font-mono tracking-tight">Tiered offline storage</h4>
                    <p className="max-w-3xl text-muted-foreground">
                      The default hydrates <strong className="text-foreground">every</strong> stored value into
                      memory at startup: fine for a cache of thousands, wrong for a dataset of millions. With{" "}
                      <code>tiered: true</code> IndexedDB becomes the source of truth and the in-memory cache
                      a bounded working set. Read paths stay explicit: <code>get()</code> and{" "}
                      <code>query()</code> remain synchronous and memory-only, while{" "}
                      <code>getAsync()</code> and <code>queryAsync()</code> load from storage on demand.
                    </p>
                    <Card className="mt-6 border-border bg-card overflow-hidden">
                      <CardHeader className="border-b border-border">
                        <code className="font-mono text-sm text-flame">createCache(&#123; persistence: &#123; tiered: true &#125; &#125;)</code>
                      </CardHeader>
                      <CardContent className="pt-6 relative">
                        <CodeBlock code={tieredExample} lang="ts" /><CopyButton text={tieredExample} />
                      </CardContent>
                    </Card>
                    <ul className="mt-6 max-w-3xl list-disc space-y-2 pl-5 text-muted-foreground">
                      <li>
                        <strong className="text-foreground">Metadata-only hydrate</strong> — startup walks
                        stored rows without cloning a value; <code>stats().metadata</code> counts them and{" "}
                        <code>restored</code> stays <code>0</code>. Costs follow the walk, not the dataset.
                      </li>
                      <li>
                        <strong className="text-foreground">No data loss under eviction</strong> — SIEVE
                        still governs memory, and a dirty value is buffered for the flush before it can be
                        evicted, so a dataset far larger than <code>capacity</code> survives. Opaque values
                        need an explicit <code>sizeHint</code>: JS object sizes are not observable, and the
                        limitation is documented rather than guessed at.
                      </li>
                      <li>
                        <strong className="text-foreground">Invalidation reaches storage</strong> —{" "}
                        <code>invalidateTags()</code> and <code>prune()</code> sweep stored rows too, and async
                        reads refuse a tag until its sweep lands. Deletes of non-resident keys remove their
                        rows and tombstone them to peer tabs.
                      </li>
                      <li>
                        <strong className="text-foreground">Quota and reclamation</strong> — a{" "}
                        <code>QuotaExceededError</code> first reclaims expired rows, then the oldest, and
                        retries; only a genuinely unrecoverable quota degrades to memory-only, keeping every
                        value in memory. <code>maxDiskBytes</code> enforces the same policy after flushes.
                      </li>
                      <li>
                        <strong className="text-foreground">Cross-tab</strong> — tiered mode defaults the sync
                        strategy to <code>'invalidate'</code>: tabs exchange tombstones and versions, never a
                        payload, so a shared namespace stays the single source of truth. See{" "}
                        <a href="#multitab" className="text-flame underline underline-offset-4">multi-tab sync</a>.
                      </li>
                      <li>
                        <strong className="text-foreground">Scale target</strong> — designed for ~1 million
                        rows / hundreds of megabytes; multi-gigabyte datasets are out of scope for 0.5.0 and
                        tracked for 0.7.0.
                      </li>
                    </ul>
                    </>
                  )}

                  <h4 className="mt-10 mb-4 text-xl font-bold font-mono tracking-tight">The control API: cache.persistence</h4>
                  <Card className="border-border bg-card overflow-hidden">
                    <CardHeader className="border-b border-border">
                      <code className="font-mono text-sm text-flame">flush · clear · hydrate · stats · rotate{has050 ? " · estimate · persist" : ""}</code>
                    </CardHeader>
                    <CardContent className="pt-6 relative">
                      <CodeBlock code={controlExample} lang="ts" /><CopyButton text={controlExample} />
                    </CardContent>
                  </Card>
                  <p className="mt-6 max-w-3xl text-muted-foreground">
                    Every method is safe to call on a cache created{" "}
                    <strong className="text-foreground">without</strong> persistence: they resolve as
                    no-ops and <code>stats()</code> reports <code>enabled: false</code>, so
                    application code never has to branch. <code>hydrate()</code> merges — memory-only
                    entries survive — which makes it usable as a "storage caught up, pull it in"
                    call. A failure rejects <em className="text-foreground not-italic font-medium">that</em>{" "}
                    promise while leaving persistence attached and healthy; core reads and writes are
                    never affected.
                  </p>

                  <h4 className="mt-10 mb-4 text-xl font-bold font-mono tracking-tight">Accounts and logout/login</h4>
                  <Card className="border-border bg-card overflow-hidden">
                    <CardHeader className="border-b border-border">
                      <code className="font-mono text-sm text-flame">rotate() switches the session bucket</code>
                    </CardHeader>
                    <CardContent className="pt-6 relative">
                      <CodeBlock code={accountsExample} lang="ts" /><CopyButton text={accountsExample} />
                    </CardContent>
                  </Card>
                  <p className="mt-6 max-w-3xl text-muted-foreground">
                    Rotation is stronger than clearing memory. Every write{" "}
                    <strong className="text-foreground">queued</strong> by the previous session is
                    discarded before it reaches storage, and every flush or hydrate still{" "}
                    <strong className="text-foreground">in flight</strong> fails its next epoch check
                    and drops the work it claimed — counted in <code>stats().aborted</code>, never
                    as an error — so a slow write cannot repopulate the next session's rows. The
                    adapter snapshots its bucket per operation, so a write that started before{" "}
                    <code>rotate()</code> lands in the <em className="text-foreground not-italic font-medium">previous</em>{" "}
                    generation's rows, invisible to the new one. Rows already stored are preserved —
                    log back in as that account and they are there; call <code>clear()</code> first
                    if you want them wiped instead.
                  </p>

                  <h4 className="mt-10 mb-4 text-xl font-bold font-mono tracking-tight">Schema versioning and failure containment</h4>
                  <p className="max-w-3xl text-muted-foreground">
                    Rows carry a schema stamp (<code>v</code>). Unversioned rows written by older
                    releases are adopted in place on first load; rows from a{" "}
                    <strong className="text-foreground">newer</strong> schema — a downgrade — reset
                    the namespace with a console warning rather than being misread. Individual
                    corrupt rows (missing key, bad tags, bad TTL) cost exactly themselves: the rest
                    of the hydrate proceeds, with a single warning for the run. Failures are
                    contained at both ends — an adapter that cannot open at all (private mode,
                    enterprise policy) degrades to memory-only with a warning instead of breaking
                    the app, and a flush that fails later puts every record it claimed straight back
                    on the queue so the next flush retries them. A record that fails on its own earns
                    one strike per pass and is dropped after three (the entry stays in memory), so
                    one poison record cannot block every later flush; any successful pass clears the
                    strikes.
                  </p>

                  <h4 className="mt-10 mb-4 text-xl font-bold font-mono tracking-tight">Custom adapters</h4>
                  <Card className="border-border bg-card overflow-hidden">
                    <CardHeader className="border-b border-border">
                      <code className="font-mono text-sm text-flame">interface CachePersistence</code>
                    </CardHeader>
                    <CardContent className="pt-6 relative">
                      <CodeBlock code={adapterExample} lang="ts" /><CopyButton text={adapterExample} />
                    </CardContent>
                  </Card>
                  <p className="mt-6 max-w-3xl text-muted-foreground">
                    Any storage plugs in through the <code>adapter</code> option.{" "}
                    <code>keys()</code> keeps it honest — the core drops entries on its own (a
                    capacity eviction or a lapsed TTL never queues a delete), so without a listing
                    those rows would outlive every flush and re-hydrate at the next startup.{" "}
                    <code>write()</code> hands the whole flush over as one unit of work so an
                    adapter can commit it in a single transaction — the built-in adapter does
                    exactly that. <code>rotate()</code> tells the adapter to switch buckets, with
                    the same in-flight guarantee as above; adapters without these hooks keep working
                    exactly as before.
                  </p>

                  <p className="mt-6 max-w-3xl text-muted-foreground">
                    <strong className="text-foreground">Multiple tabs</strong> share one IndexedDB
                    namespace, and each still holds its own wasm instance — but they no longer have
                    to disagree. Opt in to <a href="#multitab" className="text-flame underline underline-offset-4">multi-tab sync</a>{" "}
                    to order writes across tabs and keep a hidden tab from flushing a stale value
                    over the focused tab's newer one. Without the option the old last-writer-wins
                    behavior is unchanged.
                  </p>
                </section>

                <Separator className="my-16 bg-border" />

                <section id="wasm" className="mb-20 scroll-mt-28">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/20 text-flame shadow-lg shadow-[#8a1e2e]/10"><Zap size={20} /></div>
                    <h3 className="text-3xl font-bold font-mono tracking-tight">Wasm Loading</h3>
                    <Badge className="text-xs px-2 py-0.5">New in {newIn}</Badge>
                  </div>
                  <p className="text-muted-foreground mb-6 max-w-3xl">
                    <code className="text-flame">createCache()</code> loads the{" "}
                    <code>.wasm</code> binary exactly once per page, no matter how many caches you
                    create. The load is explicit and async — nothing is inlined as base64 — and
                    this release standardises where the bytes come from: one source option, or the
                    shipped default.
                  </p>

                  <Card className="border-border bg-card overflow-hidden">
                    <CardHeader className="border-b border-border">
                      <code className="font-mono text-sm text-flame">four ways to name the binary — or none</code>
                    </CardHeader>
                    <CardContent className="pt-6 relative">
                      <CodeBlock code={wasmExample} lang="ts" /><CopyButton text={wasmExample} />
                    </CardContent>
                  </Card>

                  <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-3">
                    {[
                      { name: "(none)", sig: "the shipped default", desc: "The package fetches the binary shipped inside @blaze-cache/core, resolved relative to its own module URL — bundlers rewrite that into an emitted asset, so Vite needs no configuration at all. Concurrent createCache() calls share one download and one compile." },
                      { name: "wasmUrl", sig: "string | URL", desc: "Where the binary actually lives: a public/ asset path, a CDN, another origin, a signed path. The right call when a bundler pre-bundles dependencies and rewrites import.meta.url." },
                      { name: "module", sig: "WebAssembly.Module", desc: "A precompiled module — no fetch and no compile at all. For a service worker, a warm WebAssembly.compileStream, a test fixture." },
                      { name: "instantiate", sig: "() => source | Promise<source>", desc: "A full custom loader for auth headers, retries, or bytes already in memory. It must resolve to a source — URL, Request, bytes, module — never an Instance: the generated glue owns linking." },
                      { name: "wasm", sig: "WasmInitInput", desc: "Low-level passthrough straight to wasm-bindgen's init() — equivalent to wasmUrl for a URL, and the way to hand over pre-read bytes (what the Node test suites do)." },
                    ].map((o) => (
                      <div key={o.name} className="text-left rounded-xl border border-border bg-card px-4 py-3 shadow-sm hover:border-primary transition-colors group">
                        <div className="font-mono text-sm font-semibold text-foreground group-hover:text-foreground">{o.name}</div>
                        <div className="mt-0.5 font-mono text-xs text-muted-foreground wrap-break-word">{o.sig}</div>
                        <div className="mt-2 text-xs text-muted-foreground leading-relaxed">{o.desc}</div>
                      </div>
                    ))}
                  </div>

                  <p className="mt-6 max-w-3xl text-muted-foreground">
                    Pass at most one of <code>wasmUrl</code>, <code>module</code> and{" "}
                    <code>instantiate</code> — two at once throws a <code>TypeError</code> rather
                    than silently picking one. Failures are explicit: a wrong path reports the HTTP
                    status and the URL, an unreachable server reports the fetch error (kept on{" "}
                    <code>error.cause</code>), and corrupt bytes report the compile failure — each
                    with what to try instead. The pre-bundling caveat still applies: exclude{" "}
                    <code>@blaze-cache/core</code> from pre-bundling (as every example here does) or
                    point at the binary with <code>wasmUrl</code>.
                  </p>
                </section>

                <Separator className="my-16 bg-border" />

                <section id="storage" className="mb-20 scroll-mt-28">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/20 text-flame shadow-lg shadow-[#8a1e2e]/10"><Database size={20} /></div>
                    <h3 className="text-3xl font-bold font-mono tracking-tight">Storage &amp; Memory</h3>
                    <Badge className="text-xs px-2 py-0.5">New in {newIn}</Badge>
                  </div>
                  <p className="text-muted-foreground mb-6 max-w-3xl">
                    By default values stay <strong className="text-foreground">by reference</strong> in
                    the Rust slab — <code>get</code>/<code>set</code> never clone or serialise them.
                    Two opt-in modes change ownership for workloads that need it; neither is the
                    default, and both were measured before shipping.
                  </p>
                  <div className="grid grid-cols-1 gap-6">
                    <Card className="border-border bg-card overflow-hidden">
                      <CardHeader className="border-b border-border">
                        <CardTitle className="font-mono text-sm text-flame">Binary values — zero-copy reads</CardTitle>
                      </CardHeader>
                      <CardContent className="pt-6 relative">
                        <CodeBlock code={bytesExample} lang="ts" /><CopyButton text={bytesExample} />
                      </CardContent>
                    </Card>
                    <Card className="border-border bg-card overflow-hidden">
                      <CardHeader className="border-b border-border">
                        <CardTitle className="font-mono text-sm text-flame">JS-authoritative hybrid mode</CardTitle>
                      </CardHeader>
                      <CardContent className="pt-6 relative">
                        <CodeBlock code={hybridExample} lang="ts" /><CopyButton text={hybridExample} />
                      </CardContent>
                    </Card>
                  </div>
                  <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-3">
                    {[
                      { name: "storage", sig: "'wasm' | 'js'", desc: "Defaults to 'wasm' — values are externrefs in the slab. 'js' moves values into a JS Map<id, V> while Wasm keeps keys, TTL, tags, SIEVE bookkeeping and stable ids." },
                      { name: "setBytes", sig: "(key, view, options?) => void", desc: "Copies raw bytes once into a chunked linear-memory arena. Views detach on memory.grow or region reuse — use getBytesCopy for anything long-lived." },
                      { name: "getBytes", sig: "(key) => Uint8Array | undefined", desc: "A zero-copy view onto the region. entries()/entry() and persistence see a copied Uint8Array so those paths stay structured-cloneable." },
                      { name: "setBytesReserved", sig: "(key, ptr, len, options?) => void", desc: "Advanced: a decoder that already wrote into the arena adopts the region with no JS→Wasm copy. The public setBytes contract is unchanged." },
                    ].map((o) => (
                      <div key={o.name} className="text-left rounded-xl border border-border bg-card px-4 py-3 shadow-sm hover:border-primary transition-colors group">
                        <div className="font-mono text-sm font-semibold text-foreground group-hover:text-foreground">{o.name}</div>
                        <div className="mt-0.5 font-mono text-xs text-muted-foreground wrap-break-word">{o.sig}</div>
                        <div className="mt-2 text-xs text-muted-foreground leading-relaxed">{o.desc}</div>
                      </div>
                    ))}
                  </div>
                  <p className="mt-6 max-w-3xl text-muted-foreground">
                    Both modes are capabilities, not speed stories: the published deltas show{" "}
                    <code>storage: 'js'</code> slower than the default on every measured workload
                    (the key scratch buffer already removed the cost it targeted), and bytes mode
                    trades a copy on write for a view on read. <code>setBytes</code> is unavailable
                    with <code>storage: 'js'</code> and throws a clear error. See{" "}
                    <a href="#benchmarks" className="text-flame underline underline-offset-4">Benchmarks</a>.
                  </p>
                </section>

                <Separator className="my-16 bg-border" />

                <section id="multitab" className="mb-20 scroll-mt-28">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/20 text-flame shadow-lg shadow-[#8a1e2e]/10"><Radio size={20} /></div>
                    <h3 className="text-3xl font-bold font-mono tracking-tight">Multi-Tab Sync</h3>
                    <Badge className="text-xs px-2 py-0.5">New in {newIn}</Badge>
                  </div>
                  <p className="text-muted-foreground mb-6 max-w-3xl">
                    The old "no coordination between tabs" limitation is gone. Opt in and each
                    namespace opens one <code>BroadcastChannel</code> keyed by namespace and session
                    generation; <code>set</code>, <code>delete</code>, <code>clear</code>, tag
                    invalidation and rotation propagate between instances, with a{" "}
                    <code>hello</code>/<code>state</code> handshake on focus so a tab that was asleep
                    can catch up.
                  </p>
                  <Card className="border-border bg-card overflow-hidden">
                    <CardHeader className="border-b border-border">
                      <code className="font-mono text-sm text-flame">multiTab: &#123; enabled: true, strategy: 'value' &#125;</code>
                    </CardHeader>
                    <CardContent className="pt-6 relative">
                      <CodeBlock code={multiTabExample} lang="ts" /><CopyButton text={multiTabExample} />
                    </CardContent>
                  </Card>
                  <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-3">
                    {[
                      { name: "strategy", sig: "'value' | 'invalidate'", desc: "'value' (default) structured-clones payloads over the channel, falling back to an invalidate tombstone for non-cloneable values. 'invalidate' only sends tombstones for apps that refetch on focus." },
                      { name: "ordering", sig: "HLC + seq + clientId", desc: "A hybrid logical clock, a per-client sequence and a deterministic client-id tiebreaker order writes. Each key remembers the last version it saw, so a late stale message never wins — the hidden-tab flush bug is fixed." },
                      { name: "remote events", sig: "remote-*", desc: "Remote changes fire remote-set / remote-delete / remote-clear / remote-invalidate / remote-rotate. They are applied through an internal path that bypasses publishing, so there are no echo storms and no duplicate flush." },
                      { name: "lifecycle", sig: "Web Lock · dispose", desc: "A Web Lock serialises IndexedDB flushes across tabs where available. The channel closes on dispose; where BroadcastChannel is missing (workers, older browsers) the layer degrades silently with no channel opened." },
                    ].map((o) => (
                      <div key={o.name} className="text-left rounded-xl border border-border bg-card px-4 py-3 shadow-sm hover:border-primary transition-colors group">
                        <div className="font-mono text-sm font-semibold text-foreground group-hover:text-foreground">{o.name}</div>
                        <div className="mt-0.5 font-mono text-xs text-muted-foreground wrap-break-word">{o.sig}</div>
                        <div className="mt-2 text-xs text-muted-foreground leading-relaxed">{o.desc}</div>
                      </div>
                    ))}
                  </div>
                  <p className="mt-6 max-w-3xl text-muted-foreground">
                    The option is off by default: without <code>multiTab.enabled</code> no channel is
                    created, no version state is kept and the hot path is byte-for-byte what it was.
                  </p>
                </section>

                <Separator className="my-16 bg-border" />
              </>
            )}

            {/* Devtools — the 0.5 line's zero-cost observability section */}
            {has050 && (
              <>
                <section id="devtools" className="mb-20 scroll-mt-28">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/20 text-flame shadow-lg shadow-[#8a1e2e]/10"><Bug size={20} /></div>
                    <h3 className="text-3xl font-bold font-mono tracking-tight">Devtools</h3>
                    <Badge className="text-xs px-2 py-0.5">New in {release.badge}</Badge>
                  </div>
                  <p className="text-muted-foreground mb-6 max-w-3xl">
                    <code>@blaze-cache/devtools</code> observes a cache without instrumenting application
                    code. Importing it costs nothing: only <code>attach()</code> subscribes, and{" "}
                    <code>detach()</code> hands back the exact unsubscribe function so the core's opt-in
                    drop log switches off again. Snapshots are versioned (<code>protocol: 1</code>), bounded,
                    and built on demand — never on the hot path.
                  </p>
                  <Card className="border-border bg-card overflow-hidden">
                    <CardHeader className="border-b border-border">
                      <code className="font-mono text-sm text-flame">attach → snapshot / events / onEvent → detach</code>
                    </CardHeader>
                    <CardContent className="pt-6 relative">
                      <CodeBlock code={devtoolsExample} lang="ts" /><CopyButton text={devtoolsExample} />
                    </CardContent>
                  </Card>

                  <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-3">
                    {[
                      { name: "attach(cache, options?)", sig: "→ DevtoolsHandle", desc: "Registers one weak-reference handle with a wildcard listener. Idempotent only while options agree; re-attaching with different options throws." },
                      { name: "handle.snapshot(options?)", sig: "→ versioned envelope", desc: "On-demand stats, size, capacity, keys, summarized entries, TTL/tags and persistence stats. maxEntries / maxValueBytes cap rows and bytes with explicit truncation markers." },
                      { name: "handle.events() / onEvent(fn)", sig: "→ events / unsubscribe", desc: "A ring buffer (default 500) of the live feed plus subscriptions — no timers or polling; events arrive from the cache's own listener." },
                      { name: "detach(handle | cache) / dispose()", sig: "→ number / void", desc: "Removes one handle or every attachment and restores the cache's prior drop-log state exactly." },
                      { name: "list()", sig: "→ attachment[]", desc: "The live cacheId, clientId and label of every attached handle." },
                      { name: "summarize(value, options?)", sig: "→ ValueSummary", desc: "Bounded, cycle-safe clone-or-describe walk. BigInt, Maps, hostile getters and deep nesting degrade to markers, never throw." },
                      { name: "createEnvelope / isDevtoolsEnvelope", sig: "protocol: 1", desc: "The versioned { protocol, tabId, clientId, cacheId, ts, kind, payload } envelope shared by every transport." },
                      { name: "label", sig: "string", desc: "A human label for the handle, carried through list() and snapshots." },
                      { name: "redactKeys", sig: "readonly RegExp[]", desc: "Overrides the frozen @blaze-cache/core/shared patterns. Matching keys render as [redacted] at every level; a broken pattern fails closed." },
                      { name: "valueMode", sig: "'summary' | 'full'", desc: "'summary' (default) summarizes values; 'full' is an explicit opt-in that still returns clones, never live references." },
                      { name: "maxEvents", sig: "number = 500", desc: "Ring-buffer size for this handle's event feed." },
                    ].map((o) => (
                      <div key={o.name} className="text-left rounded-xl border border-border bg-card px-4 py-3 shadow-sm hover:border-primary transition-colors group">
                        <div className="font-mono text-sm font-semibold text-foreground group-hover:text-foreground">{o.name}</div>
                        <div className="mt-0.5 font-mono text-xs text-muted-foreground wrap-break-word">{o.sig}</div>
                        <div className="mt-2 text-xs text-muted-foreground leading-relaxed">{o.desc}</div>
                      </div>
                    ))}
                  </div>

                  <p className="mt-6 max-w-3xl text-muted-foreground">
                    Snapshots use the indexed <code>query()</code> API with caps when indexes are enabled,
                    and fall back to a bounded full scan otherwise — so a cache created without indexes is
                    still inspectable. The versioned envelope and the frozen redaction contract come from{" "}
                    <code>@blaze-cache/core/shared</code>, which is wasm-free and safe to import on a server.
                  </p>
                </section>

                <Separator className="my-16 bg-border" />
              </>
            )}

            {/* React Panel — the in-app UI, tab-attributed actions and paged disk reads */}
            {has050 && (
              <>
                <section id="panel" className="mb-20 scroll-mt-28">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/20 text-flame shadow-lg shadow-[#8a1e2e]/10"><Component size={20} /></div>
                    <h3 className="text-3xl font-bold font-mono tracking-tight">React Panel</h3>
                    <code className="font-mono text-sm text-muted-foreground">@blaze-cache/devtools-react</code>
                    <Badge className="text-xs px-2 py-0.5">New in {release.badge}</Badge>
                  </div>
                  <p className="text-muted-foreground mb-6 max-w-3xl">
                    The in-app panel over <code>@blaze-cache/devtools</code> — plus the headless{" "}
                    <code>useDevtools()</code> hook for an app that wants its own UI. Neither registers a
                    listener until a cache is attached, neither renders in a production build unless{" "}
                    <code>enabled: true</code> says otherwise, and every mutation runs through the same
                    internal path as an application write — so 0.4.0's multi-tab sync broadcasts a panel
                    edit exactly like a local one, attributed to the tab that made it.
                  </p>
                  <Card className="border-border bg-card overflow-hidden">
                    <CardHeader className="border-b border-border">
                      <code className="font-mono text-sm text-flame">&lt;DevtoolsPanel /&gt; · useDevtools() · commit()</code>
                    </CardHeader>
                    <CardContent className="pt-6 relative">
                      <CodeBlock code={panelExample} lang="tsx" /><CopyButton text={panelExample} />
                    </CardContent>
                  </Card>

                  <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-3">
                    {[
                      { name: "<DevtoolsPanel>", sig: "cache? · caches? · enabled? · position? · shortcut?", desc: "The built-in panel: cache selector, overview cards, filtered event feed, entry table with value inspector, and a persistence tab with flush, hydrate and rotate — plus the cross-tab tab list. Renders a toggle button; defaultOpen starts expanded, maxEntries / maxEvents bound what it reads, refreshMs sets the cadence (default 250 ms), and position picks the corner." },
                      { name: "useDevtools(options?)", sig: "→ { caches, selected, snapshot, events, actions, … }", desc: "The headless store the panel itself uses. Returns the state plus attach, detach, select, refresh, commit and loadMore — the same primitives, for an app's own UI. Diffed by object identity, released cleanly on unmount so StrictMode remounts keep working." },
                      { name: "commit(action)", sig: "apply → flush → refresh", desc: "The one seam every panel mutation goes through: apply the action, flush pending persistence writes, then re-read the page — so an edit you just made is never rendered from a stale disk page." },
                      { name: "loadMore()", sig: "→ next page", desc: "Reads the next scan() page into the entry table, or re-reads the bounded entries() snapshot for adapters that implement no scan — a 100k-entry cache never becomes a 100k-row array in the UI." },
                      { name: "actions", sig: "DevtoolsActions", desc: "The twelve headless actions below, as a plain object with no UI attached. Reads never move the counters; every mutation returns what the cache method returned, so a UI can report 'removed 12 entries' without re-reading." },
                      { name: "isDevtoolsEnabled() / matchesShortcut()", sig: "production gate · shortcut", desc: "The gate a PROD build enforces unless enabled: true opts in — outside a bundler the panel treats the app as production rather than guessing. The declarative shortcut (default mod+shift+k: Meta on macOS, Control elsewhere) toggles the panel in development." },
                      { name: "withConfirmation(fn, confirm?)", sig: "destructive → confirm", desc: "prune, clear and rotate confirm before they run; the confirm policy is a parameter, so a host app — or a test — can supply its own dialog instead of window.confirm. A server render never confirms and never runs the action." },
                      { name: "Overview · Entries · Feed · PersistencePanel · SetForm", sig: "presentational exports + DEVTOOLS_CSS", desc: "The pieces the built-in panel is made of, exported so an app can restyle or rebuild the UI while keeping the same store, actions and safety boundaries." },
                    ].map((o) => (
                      <div key={o.name} className="text-left rounded-xl border border-border bg-card px-4 py-3 shadow-sm hover:border-primary transition-colors group">
                        <div className="font-mono text-sm font-semibold text-foreground group-hover:text-foreground">{o.name}</div>
                        <div className="mt-0.5 font-mono text-xs text-muted-foreground wrap-break-word">{o.sig}</div>
                        <div className="mt-2 text-xs text-muted-foreground leading-relaxed">{o.desc}</div>
                      </div>
                    ))}
                  </div>

                  <p className="mt-8 mb-3 text-foreground font-semibold">
                    The twelve actions{" "}
                    <span className="text-muted-foreground font-normal">
                      — headless, tab-attributed, and each exercised in an example and covered by an
                      integration test.
                    </span>
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {[
                      { name: "get / peek(key)", sig: "(key) => unknown", desc: "The live value under key — peek semantics, so reading from the panel never records a hit." },
                      { name: "summary(key, options?)", sig: "(key, options?) => ValueSummary", desc: "The UI's read: bounded clone-or-describe with the shared redaction patterns; 'full' is the value editor's explicit opt-in." },
                      { name: "set(key, value, options?)", sig: "(key, text, { parse, ttlMs, tags })", desc: "'auto' parses a complete JSON document and falls back to raw text; 'json' throws on invalid JSON with a message that says what to fix; 'text' never parses." },
                      { name: "delete(key)", sig: "=> boolean", desc: "Removes one key — false when it was absent or already expired." },
                      { name: "clear()", sig: "=> void", desc: "Empties the cache, confirming first. Memory only — pair with persistence.clear() for storage." },
                      { name: "invalidateTags(...tags)", sig: "=> string[]", desc: "Removes every entry carrying any of the tags and returns the removed keys." },
                      { name: "prune()", sig: "=> string[]", desc: "Drops every expired entry — confirming first — and returns what went." },
                      { name: "touch(key, options?)", sig: "=> boolean", desc: "Renews recency and optionally the TTL of one key; false when it is gone." },
                      { name: "resetStats()", sig: "=> void", desc: "Zeroes the cumulative counters without touching a single entry." },
                      { name: "flush()", sig: "=> Promise<void>", desc: "Writes queued changes to storage now; rejects with one clear error when the cache has no persistence." },
                      { name: "hydrate()", sig: "=> Promise<void>", desc: "Re-reads stored records into memory — a merge, not a replace." },
                      { name: "rotate(generation)", sig: "=> Promise<void>", desc: "Rotates the persistence generation on logout/login — confirming first; queued writes from the old session are dropped." },
                    ].map((o) => (
                      <div key={o.name} className="text-left rounded-xl border border-border bg-card px-4 py-3 shadow-sm hover:border-primary transition-colors group">
                        <div className="font-mono text-sm font-semibold text-foreground group-hover:text-foreground">{o.name}</div>
                        <div className="mt-0.5 font-mono text-xs text-muted-foreground wrap-break-word">{o.sig}</div>
                        <div className="mt-2 text-xs text-muted-foreground leading-relaxed">{o.desc}</div>
                      </div>
                    ))}
                  </div>

                  <p className="mt-6 max-w-3xl text-muted-foreground">
                    The entry table reads <code>scan()</code> pages through the store — metadata rows only,
                    never a structured-cloned value — so opening a 100k-entry cache costs one bounded page
                    instead of an array of every entry; adapters without <code>scan()</code> fall back to a
                    bounded <code>entries()</code> snapshot under the same caps. On disk, the schema v2{" "}
                    <code>tags</code> and <code>expiresAt</code> indexes answer prefix, tag and expiry
                    filters with cursors — no <code>getAll()</code> anywhere on the read path, and v1 rows
                    migrate in place when the database opens. Refreshes coalesce into one rebuild per
                    250 ms window, the table renders only the visible rows of the current page, and
                    value summaries build in idle slices — so a large cache stays interactive while the
                    panel is open.
                  </p>
                </section>

                <Separator className="my-16 bg-border" />
              </>
            )}

            {/* Cross-tab aggregation — multi-tab observability and transport seam */}
            {has050 && (
              <>
                <section id="crosstab" className="mb-20 scroll-mt-28">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/20 text-flame shadow-lg shadow-[#8a1e2e]/10"><Radio size={20} /></div>
                    <h3 className="text-3xl font-bold font-mono tracking-tight">Cross-Tab</h3>
                    <code className="font-mono text-sm text-muted-foreground">{"blaze-cache:devtools:{namespace}"}</code>
                    <Badge className="text-xs px-2 py-0.5">New in {release.badge}</Badge>
                  </div>
                  <p className="text-muted-foreground mb-6 max-w-3xl">
                    One panel across every open tab. A dedicated BroadcastChannel per namespace —
                    deliberately separate from 0.4.0's sync channel, so devtools traffic can never be
                    mistaken for a mutation and disposing devtools never touches sync — carries three
                    lifecycle messages: <code>hello</code>, <code>bye</code>, and a bounded{" "}
                    <code>tab-state</code> summary republished on the refresh cadence. The panel
                    renders a tab list with each open tab's cache snapshot, and every mutation stays
                    attributed to the tab that made it.
                  </p>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {[
                      { name: "hello · bye · tab-state", sig: "lifecycle + bounded summaries", desc: "hello announces a tab's attached caches when the panel opens, bye removes it, and tab-state republishes a snapshot-shaped summary — metadata and value summaries only, never a raw value, so every message is interpretable without one." },
                      { name: "maxTabs = 8", sig: "cap remote tabs", desc: "A hello beyond the cap is ignored with a visible 'N more tabs' note on the tab list, never queued — one noisy window cannot flood the panel." },
                      { name: "targetTab?", sig: "addressed · broadcast (default)", desc: "The action envelope's additive optional field: an addressed action runs in the one tab that owns that cache; without it, every panel that owns the cache applies the broadcast locally." },
                      { name: "stamp · HLC stale-drop", sig: "observe() / stale() · HlcOrder", desc: "An addressed action carries the sender's hybrid-logical-clock stamp. A receiver whose clock has advanced past it drops the action as stale — devtools can never create a stale write over 0.4.0's ordered sync." },
                      { name: "DevtoolsTransport", sig: "post(env) · on(handler) → unsub · close()", desc: "The seam every message moves through: the in-page wiring is the default implementation and a typed postMessage stub sits beside it, so a future browser extension swaps transports without touching the store or the panel." },
                      { name: "isSupportedEnvelope", sig: "protocol: 1", desc: "Unknown protocol versions and unknown kinds degrade to 'ignored', never throw — a mismatched peer cannot crash the channel, and no version bump was needed for targetTab." },
                    ].map((o) => (
                      <div key={o.name} className="text-left rounded-xl border border-border bg-card px-4 py-3 shadow-sm hover:border-primary transition-colors group">
                        <div className="font-mono text-sm font-semibold text-foreground group-hover:text-foreground">{o.name}</div>
                        <div className="mt-0.5 font-mono text-xs text-muted-foreground wrap-break-word">{o.sig}</div>
                        <div className="mt-2 text-xs text-muted-foreground leading-relaxed">{o.desc}</div>
                      </div>
                    ))}
                  </div>

                  <p className="mt-6 max-w-3xl text-muted-foreground">
                    Every message on the channel is interpretable without a value —{" "}
                    <code>tab-state</code> carries metadata and summaries only, event relays stay
                    key-level — so Stage 4's tiered mode can broadcast invalidations instead of
                    payloads without changing this protocol. Incoming payloads are validated at the
                    boundary (hostile shapes are dropped, never thrown), action stamps are
                    sanity-checked before the logical clock observes them, and redaction is
                    extend-only: your <code>redactKeys</code> patterns add to the frozen defaults
                    rather than replacing them. A CI grep gate fails the build on any raw value
                    logged, network call or eval sink in these packages — see{" "}
                    <code>docs/security/devtools-threat-model.md</code> in the repo for the full
                    threat model.
                  </p>
                </section>

                <Separator className="my-16 bg-border" />
              </>
            )}

            {/* The binding runtime and the first binding — the 0.6 line's own sections.
                They run between the devtools chapter and the adapters, so the sidebar's
                Bindings group stays contiguous. */}
            {has060 && (
              <>
                <section id="integration" className="mb-20 scroll-mt-28">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/20 text-flame shadow-lg shadow-[#8a1e2e]/10"><Boxes size={20} /></div>
                    <h3 className="text-3xl font-bold font-mono tracking-tight">Integration Core</h3>
                    <code className="font-mono text-sm text-muted-foreground">@blaze-cache/integration-core</code>
                    <Badge className="text-xs px-2 py-0.5">New in {release.badge}</Badge>
                  </div>
                  <p className="text-muted-foreground mb-6 max-w-3xl">
                    The framework-free runtime every binding is built on. You do not install it to add
                    caching to an app — a binding lists it as a peer, or you want the snapshot bridge
                    and the conformance suite yourself. Collision-free keys, a tag hierarchy, one
                    shared subscription per cache, and nothing at module scope that needs wasm,
                    IndexedDB or the DOM, so importing any entry point is safe during SSR.
                  </p>
                  <Card className="border-border bg-card overflow-hidden">
                    <CardHeader className="border-b border-border">
                      <code className="font-mono text-sm text-flame">resolveKey · makeTag / purgeKind · subscribeValue · restoreSnapshot</code>
                    </CardHeader>
                    <CardContent className="pt-6 relative">
                      <CodeBlock code={integrationExample} lang="ts" /><CopyButton text={integrationExample} />
                    </CardContent>
                  </Card>

                  <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-3">
                    {[
                      { name: "resolveKey(parts)", sig: "(KeyPart[]) => string", desc: "Escaped key parts, so ['a:b', 'c'] can never collide with ['a', 'b', 'c'] — the key a binding writes is the key the cache stores." },
                      { name: "makeTag · childTag · purgeKind", sig: "(...parts) => string", desc: "Tags form a path (react:next:route): purgeKind sweeps a branch and its children, isUnderTag / tagsUnder answer containment, and a purge of a child never touches its parent." },
                      { name: "subscribeValue · subscribeTag · subscribeQuery", sig: "(cache, …, listener) => stop", desc: "Views over one refcounted wildcard listener held in a WeakMap keyed by the cache: three providers, five hooks and a devtools panel pay for one listener, the last stop() removes it, a synchronous burst throttles into a single microtask, and a listener that observed no change receives the previous object — which is what lets useSyncExternalStore bail out." },
                      { name: "subscribeAsyncValue · BlazeAsyncState", sig: "(cache, key, setState, { load })", desc: "The shared pending / ready / error shape every binding maps onto its own primitive, with one eviction rule: an evict keeps the value and marks it stale, invalidate / delete / expire drop to pending, and a remote change keeps the value, stale." },
                      { name: "restoreSnapshot · readRestored · readThrough", sig: "@blaze-cache/integration-core/snapshot", desc: "The server's records staged in an overlay held beside the cache: insert-if-absent, never a persistence write and never a multi-tab publish, so newer IndexedDB data wins with no clock comparison. readThrough answers cache-first, restored second." },
                      { name: "stringifySnapshot · parseSnapshot", sig: "safe JSON", desc: "Escapes </, <!--, U+2028 and U+2029 after JSON.stringify so the payload embeds as application/json — never inline JS. An unknown schema version degrades to 'no snapshot' on both sides instead of throwing." },
                      { name: "assertSingleInstance", sig: "Symbol.for registration", desc: "The package registers Symbol.for('blaze-cache.integration-core') with its version at module init; a second, differing copy throws immediately instead of silently diverging listener registries." },
                      { name: "runConformanceSuite · formatConformanceReport", sig: "@blaze-cache/integration-core/testing", desc: "Ten named cases over a ~50-line adapter — identity, zero-listeners, throttling, purge-scope, error-isolation, snapshot-skew, async-state, evict-vs-invalidate, devtools-coexistence and multiplexer-refcount — each cleaning up after itself." },
                    ].map((o) => (
                      <div key={o.name} className="text-left rounded-xl border border-border bg-card px-4 py-3 shadow-sm hover:border-primary transition-colors group">
                        <div className="font-mono text-sm font-semibold text-foreground group-hover:text-foreground">{o.name}</div>
                        <div className="mt-0.5 font-mono text-xs text-muted-foreground wrap-break-word">{o.sig}</div>
                        <div className="mt-2 text-xs text-muted-foreground leading-relaxed">{o.desc}</div>
                      </div>
                    ))}
                  </div>

                  <p className="mt-6 max-w-3xl text-muted-foreground">
                    Three entry points, and the split is deliberate: the root barrel imports nothing at
                    runtime, <code>/snapshot</code> reaches only <code>@blaze-cache/core/shared</code>{" "}
                    so a server bundle stays wasm-free, and <code>/testing</code> holds the conformance
                    suite — the root re-exports neither, because a server render must never be one
                    import away from core's wasm-backed root. The dual-instance throw above
                    ships now, and both release gates run on every PR: bundle-size budgets per
                    package, and the duplicate-instance check that fails if a binding graph
                    resolves more than one copy.
                  </p>
                </section>

                <Separator className="my-16 bg-border" />

                <section id="react" className="mb-20 scroll-mt-28">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/20 text-flame shadow-lg shadow-[#8a1e2e]/10"><Atom size={20} /></div>
                    <h3 className="text-3xl font-bold font-mono tracking-tight">React Binding</h3>
                    <code className="font-mono text-sm text-muted-foreground">@blaze-cache/react</code>
                    <Badge className="text-xs px-2 py-0.5">New in {release.badge}</Badge>
                  </div>
                  <p className="text-muted-foreground mb-6 max-w-3xl">
                    The cache as your data layer — not a wrapper around TanStack Query or SWR, which
                    keep their own bindings (<code>react-query</code> and <code>swr</code> mirror{" "}
                    <em>those libraries'</em> caches through Blaze). Here <code>cache.set</code> is the
                    write, <code>useBlazeValue</code> is the read, and a mutation is what you make of
                    it. React 18 and 19 are both supported, and importing the package touches no wasm,
                    IndexedDB or DOM.
                  </p>
                  <Card className="border-border bg-card overflow-hidden">
                    <CardHeader className="border-b border-border">
                      <code className="font-mono text-sm text-flame">BlazeProvider → useBlazeValue · useBlazeQueryState · useBlazeSet</code>
                    </CardHeader>
                    <CardContent className="pt-6 relative">
                      <CodeBlock code={reactExample} lang="tsx" /><CopyButton text={reactExample} />
                    </CardContent>
                  </Card>

                  <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-3">
                    {[
                      { name: "BlazeProvider", sig: "cache | { createCache, fallback } · onError?", desc: "Supplies the cache through context — a ready-made one, or a factory with a fallback rendered while it resolves. onError is the single sink for a throwing listener, a failed createCache or a rejected imperative verb; without one, failures go to console.error and never through React's render path." },
                      { name: "useBlazeCache()", sig: "() => { cache, onError }", desc: "The provider's cache and error dispatcher from context, for code that needs the cache itself rather than a hook over it." },
                      { name: "useBlazeValue<V>(key, options?)", sig: "V | undefined", desc: "The live value at key — the cache's own reference, so Object.is bails out of re-renders and a memoized child sees a stable prop. It subscribes with peek, so StrictMode's double render cannot move the hit rate or influence eviction, and passes an explicit getServerSnapshot that reads the restored overlay — never the live cache. On a tiered cache it reads memory only." },
                      { name: "useBlazePeek<V>(key)", sig: "V | undefined", desc: "The same read without subscribing — for a first render, a branch or an event handler. Reads through the restored snapshot overlay too." },
                      { name: "useBlazeQueryState<V>(filter, options?)", sig: "{ items, nextCursor, loadMore, refresh }", desc: "A query page that re-runs whenever a mutation could change it — through the shared multiplexer, not a provider-local listener. It requires createCache({ indexes: true }): with indexes off it throws the setup error naming the option instead of silently full-scanning, and in tiered mode it calls queryAsync() instead, with the first page arriving as pending." },
                      { name: "useBlazeAsyncValue<V>(key, options?)", sig: "BlazeAsyncState<V>", desc: "The tiered value as { status: 'pending' | 'ready' | 'error', value?, error?, stale? } — the type is re-exported from this package, so a consumer never imports the peer just to name it. Suspense is opt-in and uses no use(), so React 18 and 19 behave identically; one invalidation is one load, even across a re-suspend." },
                      { name: "useBlazeSet<V>(key, options?)", sig: "(value: V) => void", desc: "A stable setter for one key — ttlMs, tags and sizeHint are taken once, at the hook, so the callback identity never changes between renders." },
                      { name: "useBlazeInvalidate()", sig: "{ key, tags, kind, all }", desc: "The cache's invalidation surface as stable callbacks: by key, by tags, by a binding:feature kind, or everything. A failure is reported to onError and resolves to an empty result rather than throwing inside a handler." },
                      { name: "useBlazeFlush()", sig: "() => Promise<void>", desc: "cache.flush() returned as-is, so a storage failure rejects to you and a plain try/catch works." },
                    ].map((o) => (
                      <div key={o.name} className="text-left rounded-xl border border-border bg-card px-4 py-3 shadow-sm hover:border-primary transition-colors group">
                        <div className="font-mono text-sm font-semibold text-foreground group-hover:text-foreground">{o.name}</div>
                        <div className="mt-0.5 font-mono text-xs text-muted-foreground wrap-break-word">{o.sig}</div>
                        <div className="mt-2 text-xs text-muted-foreground leading-relaxed">{o.desc}</div>
                      </div>
                    ))}
                  </div>

                  <p className="mt-6 max-w-3xl text-muted-foreground">
                    Subscriptions are torn down in effect cleanup — including StrictMode's double
                    mount and concurrent-transition/Suspense retries, which must not leave the
                    previous attempt's listener behind — and every case in the shared conformance
                    suite passes 10/10 with zero listeners after unmount. The hook generics are
                    pinned by type tests under <code>moduleResolution: bundler</code> and{" "}
                    <code>node16</code>, and both tarballs were smoke-tested against the registry's{" "}
                    <code>@blaze-cache/core@0.5.0</code>.
                  </p>
                </section>

                <Separator className="my-16 bg-border" />

                <section id="next" className="mb-20 scroll-mt-28">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/20 text-flame shadow-lg shadow-[#8a1e2e]/10"><Server size={20} /></div>
                    <h3 className="text-3xl font-bold font-mono tracking-tight">Next.js Binding</h3>
                    <code className="font-mono text-sm text-muted-foreground">@blaze-cache/next</code>
                    <Badge className="text-xs px-2 py-0.5">New in {release.badge}</Badge>
                  </div>
                  <p className="text-muted-foreground mb-6 max-w-3xl">
                    The App Router binding: a provider that takes the server&apos;s records and
                    renders the first pass over them, a hook that says when hydration is really
                    done, and a fetch that stamps Next&apos;s tag hierarchy. There is no cache on
                    the server — a server component or route handler passes plain records through
                    <code>makeSnapshotFromRecords()</code>, and the client provider restores them
                    before first paint.
                  </p>
                  <Card className="border-border bg-card overflow-hidden">
                    <CardHeader className="border-b border-border">
                      <code className="font-mono text-sm text-flame">BlazeCacheProvider initialSnapshot → useBlazeHydrated · withBlazeFetch</code>
                    </CardHeader>
                    <CardContent className="pt-6 relative">
                      <CodeBlock code={nextExample} lang="tsx" /><CopyButton text={nextExample} />
                    </CardContent>
                  </Card>

                  <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-3">
                    {[
                      { name: "<BlazeCacheProvider initialSnapshot>", sig: "initialSnapshot? · createCache? · cache? · onError?", desc: "Supplies one cache to the subtree. During SSR and the first client pass the subtree reads a snapshot window: the server's records answer reads, writes are queued, and no wasm is touched. From the first effect on, a real cache is created (client only, through a dynamic import) or the one you passed is used, the snapshot is restored into its overlay and the queued writes are replayed in order." },
                      { name: "useBlazeHydrated()", sig: "() => boolean", desc: "False on the server and on the first client pass, true only after both the snapshot restore and the IndexedDB hydrate have been applied and reconciled (newer disk data wins, and the queued pre-swap writes are replayed). Render the same markup either way and flip content on it — that is what keeps hydration warning-free. Throws outside a provider." },
                      { name: "withBlazeFetch(cache, { route })", sig: "@blaze-cache/next/fetch", desc: "The fetch wrapper with the hierarchy stamped on every stored response: framework → next → next:route → next:route:<route>. A caller's own tags are appended to it, never substituted for it, so a per-request tag list cannot un-stamp next:route. invalidateTags('next:route') is then a client-side revalidateTag; the route may not contain ':', which would make the hierarchy ambiguous." },
                      { name: "makeSnapshotFromRecords(records)", sig: "@blaze-cache/integration-core/snapshot", desc: "The server half: plain rows in, a versioned snapshot out. No wasm, no IndexedDB, no DOM — this subpath's only runtime core import is @blaze-cache/core/shared, which is what lets a server bundle stay wasm-free." },
                      { name: "The React hooks, re-exported", sig: "useBlazeValue · useBlazeQueryState · useBlazeAsyncValue · useBlazeSet …", desc: "The root barrel re-exports the whole @blaze-cache/react surface — the same functions and context, not a second copy of them: useBlazeValue reads through the snapshot overlay during hydration, so the server's render and the client's first pass agree." },
                      { name: "Snapshot window semantics", sig: "reads merged · writes queued · replay once", desc: "While the window is active, reads answer live-first, restored second; sets, deletes, invalidations and clears are queued and replayed onto the real cache after the restore. The window's flush() settles once the replay is done, and a replay is exactly-once even under StrictMode's double mount." },
                      { name: "Server safety by construction", sig: "root: no core import · ./fetch: the wasm subpath", desc: "The root entry never reaches @blaze-cache/core at module scope (the only core import is effect-scoped and dynamic), so a server render cannot load wasm. The ./fetch subpath is the one wasm-reaching entry, which is why it is separate: import it from client code only." },
                      { name: "One hierarchy for every write", sig: "framework → next → next:route", desc: "A tag path, so purgeKind sweeps downward and never sideways: invalidating next:route drops route data but leaves framework-level seeds alone, and next:route:todos is one route's slice of it." },
                    ].map((o) => (
                      <div key={o.name} className="text-left rounded-xl border border-border bg-card px-4 py-3 shadow-sm hover:border-primary transition-colors group">
                        <div className="font-mono text-sm font-semibold text-foreground group-hover:text-foreground">{o.name}</div>
                        <div className="mt-0.5 font-mono text-xs text-muted-foreground wrap-break-word">{o.sig}</div>
                        <div className="mt-2 text-xs text-muted-foreground leading-relaxed">{o.desc}</div>
                      </div>
                    ))}
                  </div>

                  <p className="mt-6 max-w-3xl text-muted-foreground">
                    Verified end to end, not just in unit tests: the Next example builds for
                    production and the build fails if any eager server module reaches{" "}
                    <code>@blaze-cache/core</code>&apos;s wasm-backed root or carries the wasm
                    binary&apos;s marker; a Playwright suite then compares the raw server HTML
                    with the first client pass (the gate starts closed and flips exactly once, the
                    seeded list is identical, and React logs no hydration mismatch); and the
                    binding passes the shared ten-case conformance suite 10/10, leaving zero
                    listeners behind.
                  </p>
                </section>

                <Separator className="my-16 bg-border" />

                <section id="vue" className="mb-20 scroll-mt-28">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/20 text-flame shadow-lg shadow-[#8a1e2e]/10"><Leaf size={20} /></div>
                    <h3 className="text-3xl font-bold font-mono tracking-tight">Vue Binding</h3>
                    <code className="font-mono text-sm text-muted-foreground">@blaze-cache/vue</code>
                    <Badge className="text-xs px-2 py-0.5">New in {release.badge}</Badge>
                  </div>
                  <p className="text-muted-foreground mb-6 max-w-3xl">
                    The Vue binding: a plugin that injects the cache, and composables that read
                    it as <code>shallowRef</code>s over the shared subscription multiplexer — so
                    any number of components, plugins and other frameworks on the same page still
                    hold exactly one wildcard listener per cache, and the last scope to dispose
                    removes it. Every read hands back the cache&apos;s own reference, never a deep
                    copy of it.
                  </p>
                  <Card className="border-border bg-card overflow-hidden">
                    <CardHeader className="border-b border-border">
                      <code className="font-mono text-sm text-flame">createBlazePlugin → useBlaze · useBlazeValue · useBlazeQuery · useBlazeTag</code>
                    </CardHeader>
                    <CardContent className="pt-6 relative">
                      <CodeBlock code={vueExample} lang="ts" /><CopyButton text={vueExample} />
                    </CardContent>
                  </Card>

                  <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-3">
                    {[
                      { name: "createBlazePlugin(source, options?)", sig: "app.use(...) · ready", desc: "The plugin: a ready-made cache, createCache options, or a factory of one. install() provides the cache under BLAZE_INJECTION_KEY — a Symbol.for, so two installed copies still find each other's provide — and 'ready' resolves with the cache: await it before mount() when the source was options or a factory, this binding's equivalent of React's provider fallback. options.onError is the single sink for every failure beneath the plugin." },
                      { name: "useBlaze()", sig: "() => BlazeCache", desc: "The injected cache, generically typed and never nullable. A component that renders before an options/factory source has produced it throws the named error — 'no plugin above', 'creation failed', 'still creating' — instead of receiving null, and a failed creation rethrows the original error rather than a stand-in." },
                      { name: "useBlazeValue(key, options?)", sig: "shallowRef<V | undefined>", desc: "The live value at key as a shallowRef over the cache's own reference: no deep clone, no deep proxy on the read path, so a cached object keeps its identity and an unrelated write to another key leaves the reference stable. Subscribes through the shared multiplexer; throttleMs batches a synchronous burst into one update, and a delivery failure goes to onError without taking its peers down." },
                      { name: "useBlazeQuery(filter, options?)", sig: "shallowRef<items · nextCursor · loadMore · refresh>", desc: "A live page — the current items, nextCursor, loadMore() showing the next page and refresh() restarting at page one, under the 0.5 cursor rule where cursors survive anchor deletion. The filter may be an object or a getter, so a filter that depends on reactive state re-runs the query. Reactive queries require createCache({ indexes: true }); with indexes off they throw core's setup error naming the option, and tiered mode goes through queryAsync()." },
                      { name: "useBlazeTag(tag, options?)", sig: "shallowRef<readonly string[]>", desc: "The keys currently carrying tag, as a membership-stable shallowRef: watch(keys, ...) re-runs exactly when membership changes, so writes to an unchanged key set never fire it — revalidateTag-shaped invalidation, with the multiplexer handing out the same array while nothing changed." },
                      { name: "trigger(ref)", sig: "wraps triggerRef", desc: "The escape hatch: in-place mutation of a cached object deliberately does not notify — a deep proxy on the read path is what this binding avoids — so replace the value, or call trigger(user) for exactly one notification on the same reference." },
                      { name: "Scope-bound cleanup", sig: "getCurrentScope() · onScopeDispose", desc: "Unmounting the component is the unsubscription: every composable stops through the component's own effect scope, and the cache's shared wildcard listener is removed when the last scope disposes. Three providers, five hooks and a devtools panel still pay for exactly one listener per cache." },
                      { name: "One copy, always", sig: "peers: vue >= 3.5 · integration-core", desc: "ESM, sideEffects: false, and neither wasm nor IndexedDB is reached statically or dynamically. The package-shape tests pin the single entry point, the peers that keep one copy of every shared module and the never-static-core rule, and the duplicate-instance CI gate walks this graph too." },
                    ].map((o) => (
                      <div key={o.name} className="text-left rounded-xl border border-border bg-card px-4 py-3 shadow-sm hover:border-primary transition-colors group">
                        <div className="font-mono text-sm font-semibold text-foreground group-hover:text-foreground">{o.name}</div>
                        <div className="mt-0.5 font-mono text-xs text-muted-foreground wrap-break-word">{o.sig}</div>
                        <div className="mt-2 text-xs text-muted-foreground leading-relaxed">{o.desc}</div>
                      </div>
                    ))}
                  </div>

                  <p className="mt-6 max-w-3xl text-muted-foreground">
                    Verified like the other bindings, not just typed: the package-shape tests pin
                    the entry point, the peers and the never-static-core rule; the binding passes
                    the shared ten-case conformance suite 10/10 with zero skips — scope disposal
                    leaves zero listeners behind — and the size gate budgets the whole package at
                    1.7 kB gzip, externalizing its peers so the number measures only this code.
                  </p>
                </section>

                <Separator className="my-16 bg-border" />

                <section id="pinia" className="mb-20 scroll-mt-28">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/20 text-flame shadow-lg shadow-[#8a1e2e]/10"><TreePine size={20} /></div>
                    <h3 className="text-3xl font-bold font-mono tracking-tight">Pinia Binding</h3>
                    <code className="font-mono text-sm text-muted-foreground">@blaze-cache/pinia</code>
                    <Badge className="text-xs px-2 py-0.5">New in {release.badge}</Badge>
                  </div>
                  <p className="text-muted-foreground mb-6 max-w-3xl">
                    Pinia persistence: a store plugin that writes declared stores through that
                    same multiplexer, in both directions — the store persists itself on every
                    change to its picked state, and the cache (a restore, an explicit write, an
                    invalidation, another tab) patches the store back. A store that never
                    declares <code>blaze</code> is untouched: no listener, no key, no write.
                  </p>
                  <Card className="border-border bg-card overflow-hidden">
                    <CardHeader className="border-b border-border">
                      <code className="font-mono text-sm text-flame">blazePiniaPlugin · blaze · purgeBlazePinia</code>
                    </CardHeader>
                    <CardContent className="pt-6 relative">
                      <CodeBlock code={piniaExample} lang="ts" /><CopyButton text={piniaExample} />
                    </CardContent>
                  </Card>

                  <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-3">
                    {[
                      { name: "blazePiniaPlugin", sig: "pinia.use(...)", desc: "The store plugin: installed once, it wires every store that declares blaze and leaves the rest alone. It resolves the cache the Vue plugin provided through the injection graph, so a pinia used with no app at all fails with the missing-plugin error instead of something confusing — and it never creates a cache itself." },
                      { name: "blaze: { key, ttlMs, tags, pick }", sig: "per store · 'blaze: {}' is complete", desc: "The whole opt-in. key names the record inside the store (default 'state'; the cache key is pinia:<store>$<id>), ttlMs sets expiry — omitted means never expires, core's rule — tags ride beneath framework → pinia → pinia:<store>, and pick narrows the persisted fields. pick defaults to every own field $state has at store creation, which is why a field added later is not tracked." },
                      { name: "Store → cache", sig: "$subscribe detached · sync flush", desc: "Every change to the picked state writes through on a detached $subscribe with a sync flush: the subscription is the store's own, so the binding never keeps the store alive, and the write lands before the frame that made it." },
                      { name: "Cache → store", sig: "patched back, never over an edit", desc: "A restore, an explicit cache.set, an invalidation or another tab patches the store back — but never over an edit in progress: a baseline captured after the restore may only fill fields the store still agrees on, so a stale record cannot clobber what the user just typed." },
                      { name: "The restore contract", sig: "hydration runs first · $patch", desc: "Hydration runs before either direction is wired up, so the first client pass neither re-writes what it just read nor broadcasts it — no re-persisting the restore, no broadcast loop, no flash between 'restored' and 'live'. Afterwards three rules keep the directions from fighting: insert-if-absent, a local edit wins, absence always clears." },
                      { name: "purgeBlazePinia(cache, storeId?)", sig: "purge one store or every pinia record", desc: "purgeKind, segment by segment: purgeBlazePinia(cache, 'cart') drops pinia:cart and its records and never reaches cart2; called without a storeId it purges every record this plugin wrote, leaving other frameworks' records alone." },
                      { name: "Store-scoped cleanup", sig: "$dispose is the unsubscription", desc: "Cleanup is tied to the store's own effect scope, not component unmounts: stores outlive components, so $dispose unsubscribes and a component unmounting deliberately leaves the binding running. The last store to dispose removes the cache's shared wildcard listener." },
                      { name: "Binds, never creates", sig: "peers: vue >= 3.5 · pinia >= 2 || ^3", desc: "The package does not even name @blaze-cache/core: it binds the cache createBlazePlugin installed. ESM, sideEffects: false, no wasm or IndexedDB statically or dynamically — and the pinia 2 matrix CI job re-runs the whole suite against pinia@^2, so the peer range is exercised on every PR rather than merely declared." },
                    ].map((o) => (
                      <div key={o.name} className="text-left rounded-xl border border-border bg-card px-4 py-3 shadow-sm hover:border-primary transition-colors group">
                        <div className="font-mono text-sm font-semibold text-foreground group-hover:text-foreground">{o.name}</div>
                        <div className="mt-0.5 font-mono text-xs text-muted-foreground wrap-break-word">{o.sig}</div>
                        <div className="mt-2 text-xs text-muted-foreground leading-relaxed">{o.desc}</div>
                      </div>
                    ))}
                  </div>

                  <p className="mt-6 max-w-3xl text-muted-foreground">
                    Both directions are pinned by tests, not prose: 28 offline tests cover the
                    restore contract&apos;s three rules — a restore never re-writes storage, a
                    local edit always wins, absence always clears — plus the shared ten-case
                    conformance suite 10/10 with a runs-twice-clean pass on one cache, all
                    inside a 1.1 kB gzip budget that externalizes its peers.
                  </p>
                </section>

                <Separator className="my-16 bg-border" />

                <section id="svelte" className="mb-20 scroll-mt-28">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/20 text-flame shadow-lg shadow-[#8a1e2e]/10"><Layers size={20} /></div>
                    <h3 className="text-3xl font-bold font-mono tracking-tight">Svelte Binding</h3>
                    <code className="font-mono text-sm text-muted-foreground">@blaze-cache/svelte</code>
                    <Badge className="text-xs px-2 py-0.5">New in {release.badge}</Badge>
                  </div>
                  <p className="text-muted-foreground mb-6 max-w-3xl">
                    The Svelte binding, two ways to read the cache: <code>readable</code> stores for
                    Svelte 4 and 5, and a runes path behind <code>/runes</code> for Svelte ≥ 5.7. Both
                    are the same subscription machinery over the shared multiplexer, so any number
                    of components still pay for exactly one wildcard listener per cache, and every
                    read hands back the cache&apos;s own reference — never a clone, never a deep proxy.
                  </p>
                  <Card className="border-border bg-card overflow-hidden">
                    <CardHeader className="border-b border-border">
                      <code className="font-mono text-sm text-flame">setBlazeContext → blazeStore · blazeQueryStore · blazeValue (/runes)</code>
                    </CardHeader>
                    <CardContent className="pt-6 relative">
                      <CodeBlock code={svelteExample} lang="ts" /><CopyButton text={svelteExample} />
                    </CardContent>
                  </Card>

                  <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-3">
                    {[
                      { name: "setBlazeContext(cache, options?)", sig: "root hand-off → { cache, onError }", desc: "Installs the cache once at the root of the component tree, with one onError sink for every failure beneath it. getBlazeContext() reads it back under a Symbol.for key, so two installed copies still meet in the same context; with no ancestor set it throws an actionable error at initialisation instead of failing at first read." },
                      { name: "blazeStore<V>(key, options?)", sig: "readable<V | undefined>", desc: "The live value at key over subscribeValue: the cache's reference by identity, so an unrelated write to another key leaves it alone. It reads through the restored snapshot overlay, so a server-staged record is visible on the very first client pass — no mismatch, no post-hydration flicker. On a tiered cache it reads memory only. Svelte's auto-subscription makes unmount the unsubscription; in-place mutation deliberately does not notify." },
                      { name: "blazeQueryStore<V>(filter, options?)", sig: "items · nextCursor · loadMore · refresh", desc: "A page that stays live: it re-runs the query on every mutation through the shared multiplexer (not a component-local listener). Reactive queries require createCache({ indexes: true }) and throw core's setup error naming the option otherwise; loadMore() shows the next page without accumulating, refresh() restarts even past a cursor the filter carried, and tiered mode opens on 'pending' through queryAsync()." },
                      { name: "blazeValue<V>(key, options?)", sig: "/runes · $state.raw cell · .current", desc: "The runes path (Svelte ≥ 5.7): a createSubscriber bridge holding the value in $state.raw. Reading handle.current from a template, $derived or $effect registers the reader (refcounted, torn down with the last one) and returns the value; reading outside an effect returns the last delivered value without subscribing." },
                      { name: "Why $state.raw, never $state", sig: "identity is a state kind", desc: "Rune state is deep-reactive by default — plain $state(cachedObject) stores a deep proxy, and every template reading it gets a copy, so x === cache.peek(key) goes false. $state.raw stores the value as-is; the compiled difference is exact ($.state(x) vs $.state($.proxy(x))). The conformance suite runs in runes mode with an Object.is assertion, so a future refactor to plain $state fails CI." },
                      { name: "Which path? Store or runes", sig: "Svelte 4 and 5 · runes ≥ 5.7", desc: "Pick by your Svelte version and style, not by features: both preserve identity and both remove their listeners on teardown. The store path is a readable plus $store auto-subscription; the runes path is a $state.raw cell read as handle.current, with createSubscriber's refcount removing the last reader's subscription." },
                      { name: "SSR boundaries", sig: "import-safe on the server", desc: "No wasm, no IndexedDB, no DOM at module scope: importing the package is SSR-safe and nothing here ever creates a cache — it arrives ready-made through the context. Create it in hooks.client.ts when browser is true, have load return the snapshot, and the stores read it on the first pass." },
                      { name: "One copy, always", sig: "peers: svelte ^4.2 || ^5 · integration-core", desc: "ESM, sideEffects: false. The duplicate-instance CI gate walks this graph too: the context key is Symbol.for-guarded, so two copies would still meet in one context — which is exactly why one resolved copy per graph matters, since a second copy is normally a second version cooperating silently through the same key." },
                    ].map((o) => (
                      <div key={o.name} className="text-left rounded-xl border border-border bg-card px-4 py-3 shadow-sm hover:border-primary transition-colors group">
                        <div className="font-mono text-sm font-semibold text-foreground group-hover:text-foreground">{o.name}</div>
                        <div className="mt-0.5 font-mono text-xs text-muted-foreground wrap-break-word">{o.sig}</div>
                        <div className="mt-2 text-xs text-muted-foreground leading-relaxed">{o.desc}</div>
                      </div>
                    ))}
                  </div>

                  <p className="mt-6 max-w-3xl text-muted-foreground">
                    28 offline tests mount real Svelte components in <code>happy-dom</code>: the
                    shared ten-case conformance suite <em>twice</em> — store path and runes mode,
                    each 10/10 with zero skips and zero listener residue — exact teardown on
                    unmount, the <code>$state.raw</code> identity contract with a plain-
                    <code>$state</code> hazard control beside it, cursor paging, the tiered
                    <code>queryAsync()</code> path, and <code>expect-type</code> cases under both{" "}
                    <code>bundler</code> and <code>node16</code>. The <code>svelte 4 matrix</code>{" "}
                    job re-pins Svelte 4.2 and re-runs the suite with the runes cases skipped.
                  </p>
                </section>

                <Separator className="my-16 bg-border" />

                <section id="sveltekit" className="mb-20 scroll-mt-28">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/20 text-flame shadow-lg shadow-[#8a1e2e]/10"><Route size={20} /></div>
                    <h3 className="text-3xl font-bold font-mono tracking-tight">SvelteKit Binding</h3>
                    <code className="font-mono text-sm text-muted-foreground">@blaze-cache/sveltekit</code>
                    <Badge className="text-xs px-2 py-0.5">New in {release.badge}</Badge>
                  </div>
                  <p className="text-muted-foreground mb-6 max-w-3xl">
                    SvelteKit SSR wiring: the cache is created only in the browser from{" "}
                    <code>hooks.client.ts</code>, the server renders from a per-request facade over
                    the <code>load</code> snapshot, and the root layout hands the whole thing to
                    every component in one call. The snapshot travels through SvelteKit&apos;s own{" "}
                    <code>data</code> mechanism, so nothing is serialised, transported or redacted
                    twice.
                  </p>
                  <Card className="border-border bg-card overflow-hidden">
                    <CardHeader className="border-b border-border">
                      <code className="font-mono text-sm text-flame">createBlazeKitCache · setBlazeKitContext · BlazeKitServerCache</code>
                    </CardHeader>
                    <CardContent className="pt-6 relative">
                      <CodeBlock code={sveltekitExample} lang="ts" /><CopyButton text={sveltekitExample} />
                    </CardContent>
                  </Card>

                  <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-3">
                    {[
                      { name: "createBlazeKitCache({ browser, ...options })", sig: "Promise<BlazeCache<V> | undefined>", desc: "Takes core's BlazeCacheOptions plus browser from $app/env. When browser is false it resolves undefined before the single dynamic import('@blaze-cache/core'), so the wasm-backed root is never reached on the server. Call it once at module scope with top-level await: every importer waits, so the cache exists before the first component initialises and hydration cannot race it." },
                      { name: "setBlazeKitContext({ browser, cache, snapshot })", sig: "→ { cache, restore }", desc: "One call, both environments. Browser: stages the snapshot beside the real cache (insert-if-absent — a hydration-time IndexedDB value or an app write is never clobbered) and installs the cache into Svelte's context. Server: builds a fresh BlazeKitServerCache over the same records and installs that. Throws at initialisation, naming createBlazeKitCache, when browser: true arrives without a cache." },
                      { name: "blaze.restore(snapshot)", sig: "idempotent re-stage", desc: "The layout outlives client-side navigations, so data changes without re-running initialisation: wire restore(data.blaze) to a reactive statement and the next reader gets the fresh records. Insert-if-absent and idempotent, so firing on every flush costs nothing." },
                      { name: "BlazeKitServerCache", sig: "per-request BlazeCache facade", desc: "The SSR half: a synchronous, in-memory view of one request's records with has/peek/keys/keysWithTag/tagsOf, query/queryAsync and local-only writes. Its query contract mirrors core exactly (ascending keys, last-key cursors, tags, ttlRange, where under fullScan, includeValues caps) and rejects what core rejects with the same errors, so a misconfigured filter fails identically on both sides. No module singleton: concurrent renders share nothing." },
                      { name: "The snapshot bridge", sig: "makeSnapshotFromRecords → data", desc: "The server's load builds the snapshot with the shared bridge from @blaze-cache/integration-core/snapshot (server-safe: its only core import is core/shared) and returns it as plain data; the client's layout receives it. A malformed or version-unsupported snapshot degrades to an empty cache on both sides instead of throwing during render." },
                      { name: "The server-bundle gate", sig: "examples/sveltekit · check-server-bundle", desc: "The build fails if the built server graph carries blaze_cache_wasm, any indexedDB, or a static import outside integration-core/snapshot + core/shared. It follows relative and @blaze-cache/* edges into packages, strips comments first (doc examples are not edges), and is non-vacuous: the walk must visit files and the [blaze-cache] markers must be present." },
                      { name: "SSR parity, proven", sig: "Playwright · adapter-node build", desc: "Against the production node build: the hydration gate flips ['false','true'] exactly once, the seeded list never changes between the server paint and the first client pass, no hydration warnings or page errors are logged, and the snapshot's records are staged (readRestored) while cache.has stays false — reading never writes. The example ships on SvelteKit 3: the kit 2 line's five npm advisories have no 2.x fix, so the audit is clean only after the jump." },
                      { name: "No kit dependency", sig: "peers: svelte >= 5 · svelte · integration-core", desc: "The package never imports $app/* for the app — you pass browser in, which is why it works across SvelteKit versions. ESM, sideEffects: false, no wasm or IndexedDB at module scope; the dynamic core import is browser-gated and stays an unexecuted line during SSR." },
                    ].map((o) => (
                      <div key={o.name} className="text-left rounded-xl border border-border bg-card px-4 py-3 shadow-sm hover:border-primary transition-colors group">
                        <div className="font-mono text-sm font-semibold text-foreground group-hover:text-foreground">{o.name}</div>
                        <div className="mt-0.5 font-mono text-xs text-muted-foreground wrap-break-word">{o.sig}</div>
                        <div className="mt-2 text-xs text-muted-foreground leading-relaxed">{o.desc}</div>
                      </div>
                    ))}
                  </div>

                  <p className="mt-6 max-w-3xl text-muted-foreground">
                    27 offline tests: 2 SSR render tests plus 25 browser tests covering the browser
                    gate, the context contract (install, named throw, restore for navigations), the
                    facade&apos;s reads, query and local writes against core&apos;s semantics,
                    package shape and import-time safety of the shipped modules, with type
                    contracts under both <code>bundler</code> and <code>node16</code> resolution.
                    The example&apos;s Playwright suite then proves the same contract end-to-end
                    through a real SvelteKit server render.
                  </p>
                </section>

                <section id="solid" className="mb-20 scroll-mt-28">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/20 text-flame shadow-lg shadow-[#8a1e2e]/10"><Zap size={20} /></div>
                    <h3 className="text-3xl font-bold font-mono tracking-tight">Solid Binding</h3>
                    <code className="font-mono text-sm text-muted-foreground">@blaze-cache/solid</code>
                    <Badge className="text-xs px-2 py-0.5">New in {release.badge}</Badge>
                  </div>
                  <p className="text-muted-foreground mb-6 max-w-3xl">
                    The one binding with <strong>no server half</strong>: every entry point checks{" "}
                    <code>isServer</code> from <code>solid-js/web</code> first and throws an
                    explained error during a server render — <code>renderToString()</code> is not
                    supported by contract, it fails immediately rather than shipping a hollow page.
                    One provider over a ready-made cache, and three signal accessors that hold the
                    cache&apos;s own reference: Solid signals compare by identity, so a write of the
                    same object notifies nobody and there is nothing to clone or proxy.
                  </p>
                  <Card className="border-border bg-card overflow-hidden">
                    <CardHeader className="border-b border-border">
                      <code className="font-mono text-sm text-flame">BlazeProvider · useBlaze · createBlazeValue · createBlazeQuery · createBlazeAsyncValue</code>
                    </CardHeader>
                    <CardContent className="pt-6 relative">
                      <CodeBlock code={solidExample} lang="tsx" /><CopyButton text={solidExample} />
                    </CardContent>
                  </Card>

                  <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-3">
                    {[
                      { name: "BlazeProvider · useBlaze()", sig: "context over a ready-made cache", desc: "No async factory form — a cache that resolves later has no Suspense to wait in, so the provider takes the instance directly. useBlaze() reads it back and throws an error naming the provider (and the reactive-owner requirement) when missing. The provider's onError is the single sink for failures beneath it — a throwing listener, a rejected delivery, an imperative verb — each routed with a source; without one they go to console.error." },
                      { name: "createBlazeValue<V>(key)", sig: "Accessor<V | undefined>", desc: "The cache's live reference by identity: a write of a new object updates the signal, an unrelated key changes nothing, and identity does the work a comparison would — Solid signals bail out when the reference is unchanged. The seed reads through the restored-snapshot overlay (a restored record counts as ready before any client write) and every later read is a peek, so none of it moves the hit rate or influences eviction. On a tiered cache it reads memory only — a disk-only value reads as undefined, which is exactly what createBlazeAsyncValue is for." },
                      { name: "createBlazeQuery<V>(filter)", sig: "Accessor of a live page", desc: "Runs a core query filter and re-runs it whenever a mutation could change the result, through the shared multiplexer. Cursors page — loadMore() shows the next page, it does not accumulate — and refresh() restarts at page one. The filter may be a plain object or an accessor, and its content is the subscription identity: a fresh but equivalent object never resubscribes, a content change does. Reactive queries require createCache({ indexes: true }) and throw core's setup error at creation naming the option otherwise — never a silent fullScan; tiered mode calls queryAsync() and the first page arrives as pending." },
                      { name: "createBlazeAsyncValue<V>(key, { load })", sig: "Accessor<BlazeAsyncState<V>>", desc: "pending / ready / error with the eviction rule built in: a value the cache dropped to stay in capacity keeps its value and sets stale: true (renderable — refresh in the background), while an invalidation drops to pending. State is shared per (cache, key): one holder, one loader and one in-flight request, a late subscriber converges immediately, and the last disposal releases all of it. load defaults to cache.getAsync. There is no suspense option — Solid's <Suspense> pairs with createResource, so branch on status instead." },
                      { name: "Client-only by contract", sig: "isServer guard, first thing", desc: "Every public entry point checks solid-js/web's isServer before a subscription, a signal or a cache read, so renderToString() with this binding is an immediate, explained failure rather than a half-rendered page — and the guard is tested by spawning a child process without --conditions=browser, the one condition the browser-mode suite cannot create from inside itself. SolidStart is a 0.7.0 target; Solid 2.x is out of scope because 2.0 dropped solid-js/web, where the guard reads isServer." },
                      { name: "Cleanup and failures", sig: "onCleanup per accessor", desc: "Every accessor registers onCleanup with the owner that created it: a component unmount or a disposed createRoot removes its view, and the multiplexer detaches at the last one — the conformance suite asserts the listener state after teardown equals the state before. A failing delivery is contained per subscription: it goes to the accessor's onError, then the provider's, with source 'listener' or 'view', so peers keep running." },
                      { name: "Imperative verbs on the context", sig: "cache.set · invalidateTags · purgeKind", desc: "Solid has no imperative hooks — the context hands you the instance and the verbs live on it: cache.set, cache.delete, cache.invalidateTags, cache.clear, cache.flush, plus purgeKind(cache, '<binding>:<feature>') from integration-core. Wrap a call in your own try/catch and report through onError(error, 'imperative') from an event handler, as the examples/solid app does." },
                      { name: "One package, no surprises", sig: "peers: solid-js ^1.9 · integration-core", desc: "ESM only, sideEffects: false, no wasm, no IndexedDB and no DOM at module scope — importing is inert, only calling in is guarded, and the root entry never reaches @blaze-cache/core. The duplicate-instance gate now walks examples/ as well as packages/, so exactly one copy resolves in every binding graph, the example app's included." },
                    ].map((o) => (
                      <div key={o.name} className="text-left rounded-xl border border-border bg-card px-4 py-3 shadow-sm hover:border-primary transition-colors group">
                        <div className="font-mono text-sm font-semibold text-foreground group-hover:text-foreground">{o.name}</div>
                        <div className="mt-0.5 font-mono text-xs text-muted-foreground wrap-break-word">{o.sig}</div>
                        <div className="mt-2 text-xs text-muted-foreground leading-relaxed">{o.desc}</div>
                      </div>
                    ))}
                  </div>

                  <p className="mt-6 max-w-3xl text-muted-foreground">
                    18 offline tests: the shared ten-case conformance suite run twice with zero
                    residue, value/query/async behaviour (converge-on-subscribe, cursor discipline,
                    tiered stale-vs-pending), package shape and import-time safety — no wasm,
                    IndexedDB or DOM in any shipped module, <code>@blaze-cache/core</code> never
                    reached — the server guard&apos;s child-process spawn without{" "}
                    <code>--conditions=browser</code>, and <code>expect-type</code> contracts under
                    both <code>bundler</code> and <code>node16</code> resolution.
                  </p>
                </section>

                <Separator className="my-16 bg-border" />
              </>
            )}

            {/* Axios */}
            <section id="axios" className="mb-20 scroll-mt-28">
              <div className="flex items-center gap-3 mb-6">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/20 text-flame shadow-lg shadow-[#8a1e2e]/10"><ShieldCheck size={20} /></div>
                <h3 className="text-3xl font-bold font-mono tracking-tight">Axios Adapter</h3>
              </div>
              <p className="mb-6 max-w-3xl text-muted-foreground">
                The adapter sits between axios and the network: a <code>MISS</code> goes out and
                comes back cached, a <code>HIT</code> replays the stored status, headers and data
                without touching the network. Both entry points are exported from{" "}
                <code className="text-flame">@blaze-cache/axios</code> — pick the one that
                matches how you create your instance.
              </p>
              {isCurrent && (
                <>
                  <p className="mb-6 max-w-3xl text-muted-foreground">
                    The adapter stores headers that describe the stored bytes:{" "}
                    <code>content-encoding</code> is dropped and <code>content-length</code> rewritten
                    to the decoded payload, so a cache hit can never contradict its own{" "}
                    <code>data.byteLength</code>.
                  </p>
                  <p className="mb-6 max-w-3xl text-muted-foreground">
                    It also keys on the URL axios will actually request — an absolute{" "}
                    <code>url</code> ignores <code>baseURL</code> and slashes collapse exactly as{" "}
                    <code>buildFullPath</code> does, so one endpoint occupies one entry. A response
                    carrying <code>Vary: *</code>, or varying on a header outside{" "}
                    <code>varyHeaders</code>, is never stored rather than risk replaying the wrong
                    variant to the wrong caller, and the response's <code>Age</code> shortens the
                    freshness window the adapter enforces on every read.
                  </p>
                  <p className="mb-6 max-w-3xl text-muted-foreground">
                    This cycle hardened the adapter further: a{" "}
                    <strong className="text-foreground">stream response body</strong> is never
                    stored (it would be consumed before it could be replayed),{" "}
                    <code>URLSearchParams</code>, <code>FormData</code> and <code>Map</code> params
                    key correctly, the <code>x-blaze-cache</code> marker is stripped from stored
                    headers so a replayed response never carries two, a replayed 4xx error surfaces
                    as axios's <code>ERR_BAD_REQUEST</code> instead of a generic one, and
                    malformed <code>Cache-Control</code> directives are ignored rather than read
                    as zero.
                  </p>
                </>
              )}
              {has040 && (
                <p className="mb-6 max-w-3xl text-muted-foreground">
                  This cycle added <strong className="text-foreground">per-request control</strong>:
                  pass <code>blazeCache</code> on any request config to override{" "}
                  <code>enabled</code>, <code>ttlMs</code>, <code>tags</code>, <code>key</code>,{" "}
                  <code>varyHeaders</code> and <code>forceRefresh</code> for that one call —{" "}
                  <code>blazeCache: false</code> bypasses the cache entirely, an{" "}
                  <code>invalidateTags</code> list purges after a mutation, and{" "}
                  <code>invalidateCacheTags(cache, ...tags)</code> is the standalone helper.
                  Request bodies join the default key as well: an opted-in <code>POST</code> with
                  two payloads occupies two entries, and a body no encoder can read leaves that
                  request uncached rather than replaying one response for the other.
                </p>
              )}
              <div className="grid grid-cols-1 gap-6">
                <Card className="border-border bg-card">
                  <CardHeader>
                    <CardTitle>installBlazeCache(api, options)</CardTitle>
                    <CardDescription>
                      Retrofit an instance you already have. It captures the adapter the instance is
                      currently using before replacing it, so the wrapper can never call itself.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="relative">
                    <CodeBlock code={`import { createCache } from '@blaze-cache/core';
import axios from 'axios';
import { installBlazeCache } from '@blaze-cache/axios';
import type { CachedAxiosResponse } from '@blaze-cache/axios';

const cache = await createCache({ persistence: { namespace: 'api' } });
const api = axios.create({ baseURL: 'https://api.example.com' });
installBlazeCache(api, { cache, ttlMs: 30_000 });

const res = await api.get('/users/42');
res.headers['x-blaze-cache'];   // 'MISS' — went to the network

const again = (await api.get('/users/42')) as CachedAxiosResponse;
again.fromBlazeCache;           // true — replayed from the cache
again.headers['x-blaze-cache']; // 'HIT'`} lang="ts" /><CopyButton text={`import { createCache } from '@blaze-cache/core';
import axios from 'axios';
import { installBlazeCache } from '@blaze-cache/axios';
import type { CachedAxiosResponse } from '@blaze-cache/axios';

const cache = await createCache({ persistence: { namespace: 'api' } });
const api = axios.create({ baseURL: 'https://api.example.com' });
installBlazeCache(api, { cache, ttlMs: 30_000 });

const res = await api.get('/users/42');
res.headers['x-blaze-cache'];   // 'MISS' — went to the network

const again = (await api.get('/users/42')) as CachedAxiosResponse;
again.fromBlazeCache;           // true — replayed from the cache
again.headers['x-blaze-cache']; // 'HIT'`} />
                  </CardContent>
                </Card>
                <Card className="border-border bg-card">
                  <CardHeader>
                    <CardTitle>blazeAdapter(options)</CardTitle>
                    <CardDescription>
                      Attach it to a new instance: the returned adapter is handed straight to{" "}
                      <code>axios.create()</code> and wraps the default network adapter (xhr, http
                      or fetch).
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="relative">
                    <CodeBlock code={`import { createCache } from '@blaze-cache/core';
import axios from 'axios';
import { blazeAdapter } from '@blaze-cache/axios';

const cache = await createCache({ persistence: { namespace: 'api' } });

const api = axios.create({
  adapter: blazeAdapter({ cache, ttlMs: 30_000 }),
});`} lang="ts" /><CopyButton text={`import { createCache } from '@blaze-cache/core';
import axios from 'axios';
import { blazeAdapter } from '@blaze-cache/axios';

const cache = await createCache({ persistence: { namespace: 'api' } });

const api = axios.create({
  adapter: blazeAdapter({ cache, ttlMs: 30_000 }),
});`} />
                  </CardContent>
                </Card>
              </div>
              <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-3">
                {[
                  { name: "cache", sig: "BlazeAxiosCacheLike", desc: isCurrent
                    ? "The cache backing the adapter — required. Anything with get/set fits; each record carries its own freshUntil deadline, and an optional delete() drops one the adapter finds expired."
                    : "The cache backing the adapter — required. Anything with get/set fits, so a real Blaze Cache in production or a stub in tests." },
                  { name: "ttlMs", sig: "number | (response, config) => number", desc: isCurrent
                    ? "Freshness window in ms. Default 60_000; a response Cache-Control: max-age overrides it, minus the response's Age. A value <= 0 means don't store."
                    : "Freshness window in ms. Default 60_000; a response Cache-Control: max-age overrides it. A value <= 0 means don't store." },
                  { name: "key", sig: "(config) => string", desc: isCurrent
                    ? "Builds the cache key from the final (post-interceptor) config — the URL axios will actually request, joined like buildFullPath and canonicalised. Default hashes method, URL, params and varyHeaders, keeping bearer tokens out of stored keys."
                    : "Builds the cache key from the final (post-interceptor) config. Default hashes method, URL, params and varyHeaders, keeping bearer tokens out of stored keys." },
                  { name: "shouldCache", sig: "(response, config) => boolean", desc: "Decides what gets stored. Default: GET answering 2xx without no-store / no-cache. Rejected responses still return — just marked MISS." },
                  { name: "tags", sig: "(response, config) => string[]", desc: "Tags attached to stored responses. Default ['axios', '<METHOD> <url>'] — drop them together with cache.invalidateTags()." },
                  { name: "varyHeaders", sig: "string[]", desc: isCurrent
                    ? "Request headers hashed into the key — and the whitelist the response's Vary is checked against: Vary: * is never stored, and one varying on a header outside this list is left uncached. Default ['Authorization'] so a personalised response never crosses users. Values are hashed, never stored."
                    : "Request headers hashed into the key. Default ['Authorization'] so a personalised response never crosses users. Values are hashed, never stored." },
                  { name: "markerHeader", sig: "string | false", desc: "Response header written as HIT / MISS. Default 'x-blaze-cache'; pass false to turn the marker off." },
                  { name: "adapter", sig: "AxiosAdapter | AxiosAdapter[] | string[]", desc: "Adapter performing the real network call. installBlazeCache fills it in from the instance's defaults, so you rarely set it by hand." },
                ].map((o) => (
                  <div key={o.name} className="text-left rounded-xl border border-border bg-card px-4 py-3 shadow-sm hover:border-primary transition-colors group">
                    <div className="font-mono text-sm font-semibold text-foreground group-hover:text-foreground">{o.name}</div>
                    <div className="mt-0.5 font-mono text-xs text-muted-foreground wrap-break-word">{o.sig}</div>
                    <div className="mt-2 text-xs text-muted-foreground leading-relaxed">{o.desc}</div>
                  </div>
                ))}
              </div>
            </section>

            <Separator className="my-16 bg-border" />

            <>
                <section id="fetch" className="mb-20 scroll-mt-28">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/20 text-flame shadow-lg shadow-[#8a1e2e]/10"><Globe size={20} /></div>
                    <h3 className="text-3xl font-bold font-mono tracking-tight">Fetch Adapter</h3>
                  </div>
                  <p className="text-muted-foreground mb-6 max-w-3xl">
                    <code className="text-flame">createBlazeFetch(cache, options?) → typeof fetch</code>{" "}
                    is a drop-in replacement for the global <code>fetch</code>, backed by the same
                    cache: TTLs, <code>Cache-Control</code>, stale-while-revalidate, and an{" "}
                    <code>x-blaze-cache: HIT | MISS | STALE</code> marker on every response it returns.
                  </p>
                  <p className="text-muted-foreground mb-6 max-w-3xl">
                    Identical concurrent requests <strong className="text-foreground">coalesce</strong>:
                    one caller leads and the rest replay the record it stored, so a burst of the same{" "}
                    <code>GET</code> opens a single connection instead of N. A cache that throws costs
                    one console warning — never a failed response.
                  </p>
                  {isCurrent && (
                    <p className="text-muted-foreground mb-6 max-w-3xl">
                      This cycle closed four edge cases: status <code>101</code> never lands in
                      the null-body set, an in-flight joiner honours its own{" "}
                      <code>AbortSignal</code> instead of waiting for the leader, a caller's abort
                      stays out of the background revalidate (a stale refresh keeps running for
                      everyone else), and malformed <code>Cache-Control</code> directives are
                      ignored rather than read as zero.
                    </p>
                  )}
                  {has040 && (
                    <p className="text-muted-foreground mb-6 max-w-3xl">
                      Per-request overrides land here too: <code>forceRefresh</code> (or the
                      standard <code>cache: 'reload'</code>) skips the read and rewrites the entry,
                      so the next request is a HIT again, and <code>blazeCache</code> on the init —{" "}
                      <code>false</code> to bypass, or{" "}
                      <code>&#123; enabled, ttlMs, tags, key, varyHeaders, forceRefresh, invalidateTags &#125;</code>{" "}
                      — tunes a single call. A mutation can purge its tags straight from the
                      request, and <code>invalidateCacheTags()</code> exports the same helper the
                      axios adapter has.
                    </p>
                  )}

                  <div className="grid grid-cols-1 gap-6">
                    <Card className="border-border bg-card overflow-hidden">
                      <CardHeader className="border-b border-border">
                        <code className="font-mono text-sm text-flame">first call → MISS, second → HIT</code>
                      </CardHeader>
                      <CardContent className="pt-6 relative">
                        <CodeBlock code={`import { createBlazeFetch } from '@blaze-cache/fetch';

const cachedFetch = createBlazeFetch(cache, { ttlMs: 30_000 });

const res = await cachedFetch('/api/users');
res.headers.get('x-blaze-cache');   // 'MISS'

const again = await cachedFetch('/api/users');
again.headers.get('x-blaze-cache'); // 'HIT'
await again.json();                 // replayed from the cache`} lang="ts" /><CopyButton text={`import { createBlazeFetch } from '@blaze-cache/fetch';

const cachedFetch = createBlazeFetch(cache, { ttlMs: 30_000 });

const res = await cachedFetch('/api/users');
res.headers.get('x-blaze-cache');   // 'MISS'

const again = await cachedFetch('/api/users');
again.headers.get('x-blaze-cache'); // 'HIT'
await again.json();                 // replayed from the cache`} />
                      </CardContent>
                    </Card>
                    <Card className="border-border bg-card overflow-hidden">
                      <CardHeader className="border-b border-border">
                        <code className="font-mono text-sm text-flame">assignable to typeof fetch</code>
                      </CardHeader>
                      <CardContent className="pt-6 relative">
                        <CodeBlock code={`const asFetch: typeof fetch = cachedFetch;
window.fetch = cachedFetch;  // caches every request in the app

// skip the read and refresh the stored entry
await cachedFetch('/api/users', { forceRefresh: true });

// drop everything this wrapper has stored
cache.invalidateTags('fetch');`} lang="ts" /><CopyButton text={`const asFetch: typeof fetch = cachedFetch;
window.fetch = cachedFetch;  // caches every request in the app

// skip the read and refresh the stored entry
await cachedFetch('/api/users', { forceRefresh: true });

// drop everything this wrapper has stored
cache.invalidateTags('fetch');`} />
                      </CardContent>
                    </Card>
                  </div>

                  <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-3">
                    {[
                      { name: "ttlMs", sig: "number | (response, url, init) => number", desc: "Freshness window in ms. Default 60_000; a response Cache-Control: max-age overrides it, minus its Age." },
                      { name: "methods", sig: "string[]", desc: "Methods eligible for caching. Default ['GET'] — pass ['GET', 'HEAD'] to include HEAD. Anything else always hits the network." },
                      { name: "cacheControl", sig: "boolean", desc: "Honour Cache-Control on both sides. On the request, no-store / no-cache and max-age=0 skip the read; on the response, max-age sets the TTL (minus Age), no-store and no-cache — the per-field no-cache=\"field\" form included — stop it being stored, and must-revalidate / proxy-revalidate closes the stale window entirely. Default true. If a server responds with no-cache (e.g. catfact.ninja/breeds), the entry is never written — set false and rely on ttlMs if you need to cache it anyway." },
                      { name: "staleWhileRevalidate", sig: "boolean | number", desc: "Serve responses past freshness while a background refresh runs — those are marked STALE. A response carrying must-revalidate is never served stale. Default false." },
                      { name: "key", sig: "(url, init) => string", desc: "Builds the cache key. Default is '<method> <url>' plus a hash of varyHeaders; replace it wholesale if you override it." },
                      { name: "shouldCache", sig: "(response, url, init) => boolean", desc: "Decides what gets stored. Default: 2xx only. Rejected responses still return — just marked MISS." },
                      { name: "tags", sig: "(response, url, init) => string[]", desc: "Tags on stored responses. Default ['fetch', '<method> <url>'] — invalidateTags('fetch') drops them all at once." },
                      { name: "varyHeaders", sig: "string[]", desc: "Request headers hashed into the key — and the whitelist the response's Vary is checked against: Vary: * is never stored, and one varying on a header outside this list is left uncached rather than replay a variant to the wrong caller. Checked on every store, cacheControl or not. Default ['authorization'], so a personalised response never crosses users. Values are never stored." },
                      { name: "markerHeader", sig: "string | false", desc: "Header written as HIT / MISS / STALE. Default 'x-blaze-cache'; pass false to disable the marker." },
                      { name: "fetch", sig: "typeof fetch", desc: "The function performing the real network call. Defaults to the global fetch — inject a stub to test without a server." },
                    ].map((o) => (
                      <div key={o.name} className="text-left rounded-xl border border-border bg-card px-4 py-3 shadow-sm hover:border-primary transition-colors group">
                        <div className="font-mono text-sm font-semibold text-foreground group-hover:text-foreground">{o.name}</div>
                        <div className="mt-0.5 font-mono text-xs text-muted-foreground wrap-break-word">{o.sig}</div>
                        <div className="mt-2 text-xs text-muted-foreground leading-relaxed">{o.desc}</div>
                      </div>
                    ))}
                  </div>

                  <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-3">
                    {[
                      { marker: "MISS", cls: "border-border text-muted-foreground", desc: "Came from the network." },
                      { marker: "HIT", cls: "border-emerald-600/60 text-emerald-700 dark:text-emerald-300", desc: "Served from the cache while still fresh." },
                      { marker: "STALE", cls: "border-amber-600/60 text-amber-700 dark:text-amber-300", desc: "Served past freshness with stale-while-revalidate on — a refresh is already running, so the next request is a HIT." },
                    ].map((m) => (
                      <div key={m.marker} className={`rounded-xl border bg-card px-4 py-3 ${m.cls}`}>
                        <div className="font-mono text-sm font-bold tracking-wide">x-blaze-cache: {m.marker}</div>
                        <div className="mt-1.5 text-xs text-muted-foreground leading-relaxed">{m.desc}</div>
                      </div>
                    ))}
                  </div>
                </section>

                {isCurrent && (
                  <>
                <section id="ky" className="mb-20 scroll-mt-28">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/20 text-flame shadow-lg shadow-[#8a1e2e]/10"><Wind size={20} /></div>
                    <h3 className="text-3xl font-bold font-mono tracking-tight">Ky Adapter</h3>
                    {!has040 && <Badge className="text-xs px-2 py-0.5">New in {newIn}</Badge>}
                  </div>
                  <p className="text-muted-foreground mb-6 max-w-3xl">
                    The <code className="text-flame">@blaze-cache/ky</code> package caches ky
                    requests through two hooks: one answers from the cache by returning a real{" "}
                    <code>Response</code> — ky skips the network entirely — and one stores the
                    response worth keeping. Works on <strong className="text-foreground">ky v1
                    and v2</strong>, whose hook signatures differ: the hooks recognise whichever
                    shape they are called with, from one implementation.
                  </p>

                  <div className="grid grid-cols-1 gap-6">
                    <Card className="border-border bg-card overflow-hidden">
                      <CardHeader className="border-b border-border">
                        <code className="font-mono text-sm text-flame">blazeKyHook(cache, options) → hooks</code>
                      </CardHeader>
                      <CardContent className="pt-6 relative">
                        <CodeBlock code={`import ky from 'ky';
import { blazeKyHook } from '@blaze-cache/ky';
import { createCache } from '@blaze-cache/core';

const cache = await createCache({ capacity: 1000 });

const api = ky.extend({
  hooks: {
    ...blazeKyHook(cache, { ttlMs: 30_000, tags: (res, req) => ['api'] }),
  },
});

const res = await api.get('https://api.example.com/users');
res.headers.get('x-blaze-cache'); // 'MISS'

const again = await api.get('https://api.example.com/users');
again.headers.get('x-blaze-cache'); // 'HIT'`} lang="ts" /><CopyButton text={`import ky from 'ky';
import { blazeKyHook } from '@blaze-cache/ky';
import { createCache } from '@blaze-cache/core';

const cache = await createCache({ capacity: 1000 });

const api = ky.extend({
  hooks: {
    ...blazeKyHook(cache, { ttlMs: 30_000, tags: (res, req) => ['api'] }),
  },
});

const res = await api.get('https://api.example.com/users');
res.headers.get('x-blaze-cache'); // 'MISS'

const again = await api.get('https://api.example.com/users');
again.headers.get('x-blaze-cache'); // 'HIT'`} />
                      </CardContent>
                    </Card>
                    <Card className="border-border bg-card overflow-hidden">
                      <CardHeader className="border-b border-border">
                        <code className="font-mono text-sm text-flame">createBlazeKy(cache, options) → ky instance</code>
                      </CardHeader>
                      <CardContent className="pt-6 relative">
                        <CodeBlock code={`import { createBlazeKy } from '@blaze-cache/ky';

const api = createBlazeKy(cache, {
  prefixUrl: 'https://api.example.com', // ky v1; ky v2 spells this baseUrl
  ttlMs: 30_000,
});

const users = await api.get('users').json();`} lang="ts" /><CopyButton text={`import { createBlazeKy } from '@blaze-cache/ky';

const api = createBlazeKy(cache, {
  prefixUrl: 'https://api.example.com', // ky v1; ky v2 spells this baseUrl
  ttlMs: 30_000,
});

const users = await api.get('users').json();`} />
                      </CardContent>
                    </Card>
                  </div>

                  <p className="mt-6 text-muted-foreground max-w-3xl">
                    Your own hooks keep working — <code>ky.extend</code> appends, so your{" "}
                    <code>beforeRequest</code> hooks run before the cache (any header they set
                    is folded into the key) and your <code>afterResponse</code> hooks run before
                    the response is stored. A hit is a real <code>Response</code> — status,
                    headers, body and redirect state replayed exactly — and never re-stores
                    itself, so reads leave the entry's TTL where it was.
                  </p>

                  <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-3">
                    {[
                      { name: "ttlMs", sig: "number | (response, request) => number", desc: "Freshness window in ms. Default 60_000; a response Cache-Control: max-age overrides it, minus its Age." },
                      { name: "methods", sig: "string[]", desc: "Methods eligible for caching. Default ['GET'] — pass ['GET', 'HEAD'] to include HEAD. Anything else always hits the network." },
                      { name: "cacheControl", sig: "boolean", desc: "Honour Cache-Control on both sides: request no-store / no-cache / max-age=0 skip the read, response max-age sets the TTL and no-store / no-cache stop it being stored. Malformed directives are ignored rather than read as zero. Default true." },
                      { name: "key", sig: "(request) => string", desc: "Builds the cache key. Default is method + URL + a hash of varyHeaders; defaultCacheKey is exported if you want to build on it." },
                      { name: "shouldCache", sig: "(response, request) => boolean", desc: "Decides what gets stored. Default: 2xx only. A cached non-2xx still throws ky's HTTPError on replay exactly like the network one." },
                      { name: "tags", sig: "(response, request) => string[]", desc: "Tags on stored responses. Default ['ky', '<method> <url>'] — the same per-resource spelling fetch and axios use, so shared caches invalidate together." },
                      { name: "varyHeaders", sig: "string[]", desc: "Request headers folded into the default key — and the whitelist the response's Vary is checked against: Vary: * is never stored, and one varying outside the list is left uncached. Default ['authorization']." },
                      { name: "markerHeader", sig: "string | false", desc: "Header written as HIT / MISS. Default 'x-blaze-cache'; pass false to disable the marker." },
                    ].map((o) => (
                      <div key={o.name} className="text-left rounded-xl border border-border bg-card px-4 py-3 shadow-sm hover:border-primary transition-colors group">
                        <div className="font-mono text-sm font-semibold text-foreground group-hover:text-foreground">{o.name}</div>
                        <div className="mt-0.5 font-mono text-xs text-muted-foreground wrap-break-word">{o.sig}</div>
                        <div className="mt-2 text-xs text-muted-foreground leading-relaxed">{o.desc}</div>
                      </div>
                    ))}
                  </div>

                  {isCurrent && (
                    <p className="mt-6 text-muted-foreground max-w-3xl">
                      New in this cycle alongside the package itself: status <code>101</code>{" "}
                      never lands in the null-body set, and malformed{" "}
                      <code>Cache-Control</code> directives are ignored rather than read as zero
                      — the same parser <code>@blaze-cache/fetch</code> uses.
                    </p>
                  )}
                </section>

                  </>
                )}

                {has040 && (
                  <section id="ofetch" className="mb-20 scroll-mt-28">
                    <div className="flex items-center gap-3 mb-6">
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/20 text-flame shadow-lg shadow-[#8a1e2e]/10"><Wind size={20} /></div>
                      <h3 className="text-3xl font-bold font-mono tracking-tight">Ofetch Adapter</h3>
                      <Badge className="text-xs px-2 py-0.5">New in {newIn}</Badge>
                    </div>
                    <p className="text-muted-foreground mb-6 max-w-3xl">
                      The <code className="text-flame">@blaze-cache/ofetch</code> package brings the
                      same cache to ofetch / <code>$fetch</code> — the HTTP client behind Nuxt and
                      Nitro. Wrap an instance you already have, or create one from scratch with
                      ofetch defaults and cache options in a single bag; every eligible response is
                      stored in the same cache and replayed from it.
                    </p>

                    <div className="grid grid-cols-1 gap-6">
                      <Card className="border-border bg-card overflow-hidden">
                        <CardHeader className="border-b border-border">
                          <code className="font-mono text-sm text-flame">blazeOfetch(instance, cache, options) → cached $fetch</code>
                        </CardHeader>
                        <CardContent className="pt-6 relative">
                          <CodeBlock code={ofetchWrapExample} lang="ts" /><CopyButton text={ofetchWrapExample} />
                        </CardContent>
                      </Card>
                      <Card className="border-border bg-card overflow-hidden">
                        <CardHeader className="border-b border-border">
                          <code className="font-mono text-sm text-flame">createBlazeOfetch(cache, options) → one bag, split apart</code>
                        </CardHeader>
                        <CardContent className="pt-6 relative">
                          <CodeBlock code={ofetchCreateExample} lang="ts" /><CopyButton text={ofetchCreateExample} />
                        </CardContent>
                      </Card>
                    </div>

                    <p className="mt-6 text-muted-foreground max-w-3xl">
                      The wrapped instance keeps ofetch's full API — call it directly for parsed
                      data, <code>.raw()</code> for the <code>FetchResponse</code> carrying the{" "}
                      <code>x-blaze-cache</code> marker, <code>.native</code> for the underlying
                      fetch, and <code>.create()</code> for derived instances, whose defaults apply
                      to both the request and the cache key. <code>Cache-Control</code> is honoured
                      on both sides when <code>cacheControl</code> is on, and <code>Vary</code> is
                      always honoured. There is no stale-while-revalidate here — for SWR with an{" "}
                      <code>STALE</code> marker, use <code className="text-flame">@blaze-cache/fetch</code>.
                    </p>

                    <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-3">
                      {[
                        { name: "ttlMs", sig: "number | (response, ctx) => number", desc: "Freshness window in ms. Default 60_000; a response Cache-Control: max-age overrides it, minus its Age. <= 0 means don't store." },
                        { name: "methods", sig: "string[]", desc: "Methods eligible for caching. Default ['GET'] — pass ['GET', 'HEAD'] to include HEAD. Anything else always hits the network." },
                        { name: "cacheControl", sig: "boolean", desc: "Honour Cache-Control on both sides: request no-store skips read and write, no-cache / max-age=0 skip the read, response max-age sets the TTL and no-store / no-cache stop it being stored. Vary is always honoured. Default true." },
                        { name: "key", sig: "(ctx) => string", desc: "Builds the cache key from the resolved request identity. Default is '<method> <url>' plus a hash of varyHeaders and the request body — defaultCacheKey, exported for building on." },
                        { name: "shouldCache", sig: "(response, ctx) => boolean", desc: "Decides what gets stored. Default: 2xx only. A callback that throws is treated as a rejection after one console warning — a cache failure never fails a response." },
                        { name: "tags", sig: "(response, ctx) => string[]", desc: "Tags on stored responses. Default ['ofetch', '<method> <url>'] — invalidateTags('ofetch') drops them all at once, the second drops one resource." },
                        { name: "varyHeaders", sig: "string[]", desc: "Request headers folded into the key — and the whitelist the response's Vary is checked against: Vary: * is never stored, and one varying outside the list is left uncached. Default ['authorization']." },
                        { name: "markerHeader", sig: "string | false", desc: "Header written as HIT / MISS on replayed responses. Default 'x-blaze-cache'; pass false to disable the marker." },
                      ].map((o) => (
                        <div key={o.name} className="text-left rounded-xl border border-border bg-card px-4 py-3 shadow-sm hover:border-primary transition-colors group">
                          <div className="font-mono text-sm font-semibold text-foreground group-hover:text-foreground">{o.name}</div>
                          <div className="mt-0.5 font-mono text-xs text-muted-foreground wrap-break-word">{o.sig}</div>
                          <div className="mt-2 text-xs text-muted-foreground leading-relaxed">{o.desc}</div>
                        </div>
                      ))}
                    </div>

                    <p className="mt-6 text-muted-foreground max-w-3xl">
                      Two fixes landed alongside the package: defaults passed to{" "}
                      <code>ofetch.create()</code> now apply to both the request and the cache key
                      — an instance's own <code>baseURL</code>, hidden in a closure, is learned
                      from the first response instead of being invisible to the key — and two
                      different origins can no longer share one cache entry.
                    </p>
                  </section>
                )}

                <Separator className="my-16 bg-border" />
              </>

            {/* React Query */}
            <section id="rq" className="mb-20 scroll-mt-28">
              <div className="flex items-center gap-3 mb-6">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/20 text-flame shadow-lg shadow-[#8a1e2e]/10"><BookOpen size={20} /></div>
                <h3 className="text-3xl font-bold font-mono tracking-tight">React Query</h3>
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <Card className="border-border bg-card">
                  <CardHeader><CardTitle>createBlazeQueryClient</CardTitle><CardDescription>Create a QueryClient that mirrors every query.</CardDescription></CardHeader>
                  <CardContent className="relative"><CodeBlock code={"const client = createBlazeQueryClient({ cache })"} lang="ts" variant="compact" /><CopyButton text="const client = createBlazeQueryClient({ cache })" /></CardContent>
                </Card>
                <Card className="border-border bg-card">
                  <CardHeader><CardTitle>useBlazeQuery</CardTitle><CardDescription>Starts from Blaze Cache with original dataUpdatedAt.</CardDescription></CardHeader>
                  <CardContent className="relative"><CodeBlock code={"const data = useBlazeQuery(cache, { ...options })"} lang="ts" variant="compact" /><CopyButton text="const data = useBlazeQuery(cache, { ...options })" /></CardContent>
                </Card>
                <Card className="border-border bg-card">
                  <CardHeader><CardTitle>syncBlazeQueryCache</CardTitle><CardDescription>Manual event subscription.</CardDescription></CardHeader>
                  <CardContent className="relative"><CodeBlock code={"const unsub = syncBlazeQueryCache(client, { cache })"} lang="ts" variant="compact" /><CopyButton text="const unsub = syncBlazeQueryCache(client, { cache })" /></CardContent>
                </Card>
                <Card className="border-border bg-card">
                  <CardHeader><CardTitle>useBlazeInfiniteQuery</CardTitle><CardDescription>Infinite scroll that seeds from the mirror.</CardDescription></CardHeader>
                  <CardContent className="relative"><CodeBlock code={`const { data } = useBlazeInfiniteQuery(cache, { queryKey: ['posts'], queryFn })`} lang="ts" variant="compact" /><CopyButton text={`const { data } = useBlazeInfiniteQuery(cache, { queryKey: ['posts'], queryFn })`} /></CardContent>
                </Card>
                <Card className="border-border bg-card">
                  <CardHeader><CardTitle>useBlazeMutation</CardTitle><CardDescription>Invalidates both caches after a successful mutation.</CardDescription></CardHeader>
                  <CardContent className="relative"><CodeBlock code={`const mutation = useBlazeMutation(cache, { mutationFn })`} lang="ts" variant="compact" /><CopyButton text={`const mutation = useBlazeMutation(cache, { mutationFn })`} /></CardContent>
                </Card>
                <Card className="border-border bg-card">
                  <CardHeader><CardTitle>useBlazeQueries</CardTitle><CardDescription>Batch of queries, all painting from the mirror.</CardDescription></CardHeader>
                  <CardContent className="relative"><CodeBlock code={`const results = useBlazeQueries(cache, [{ queryKey, queryFn }])`} lang="ts" variant="compact" /><CopyButton text={`const results = useBlazeQueries(cache, [{ queryKey, queryFn }])`} /></CardContent>
                </Card>
                <Card className="border-border bg-card">
                  <CardHeader><CardTitle>prefetchBlazeQuery</CardTitle><CardDescription>Imperative prefetch that writes to the mirror.</CardDescription></CardHeader>
                  <CardContent className="relative"><CodeBlock code={`await prefetchBlazeQuery(queryClient, { queryKey, queryFn })`} lang="ts" variant="compact" /><CopyButton text={`await prefetchBlazeQuery(queryClient, { queryKey, queryFn })`} /></CardContent>
                </Card>
                <Card className="border-border bg-card">
                  <CardHeader><CardTitle>dehydrate / hydrate</CardTitle><CardDescription>Persistence round trip for SSR / reload.</CardDescription></CardHeader>
                  <CardContent className="relative"><CodeBlock code={"const state = dehydrateBlazeQueryClient(queryClient); hydrateBlazeQueryClient(queryClient, state);"} lang="ts" variant="compact" /><CopyButton text="const state = dehydrateBlazeQueryClient(queryClient); hydrateBlazeQueryClient(queryClient, state);" /></CardContent>
                </Card>
              </div>
              <p className="mt-6 max-w-3xl text-muted-foreground">
                    The mirror only loses a query to an explicit{" "}
                    <code>removeQueries</code> or <code>clear</code>: a query left unobserved past{" "}
                    <code>gcTime</code> keeps its copy, so the next session still paints instantly.
                    Lookups honour a custom <code>queryKeyHashFn</code>, a caller-supplied{" "}
                    <code>initialData</code> is never overwritten, and the render-time read goes
                    through <code>peek()</code> so a StrictMode double render cannot move the hit rate.
                  </p>
                  {isCurrent && (
                    <p className="mt-6 max-w-3xl text-muted-foreground">
                      This cycle tightened the mirror's isolation: <code>removeQueries</code>{" "}
                      and <code>clear</code> delete only mirror records — never a shared
                      neighbour's entry — a refetch keeps the helper's tags and{" "}
                      <code>ttl</code> instead of overwriting them, and non-infinite data is
                      never seeded into the infinite mirror.
                    </p>
                  )}
                  <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-3">
                    {[
                      { name: "Mirror persistence", desc: "Only explicit removeQueries / clear deletes the persisted copy — unobserved past gcTime still paints instantly." },
                      { name: "Custom queryKeyHashFn", desc: "Resolved on both sides so your custom key matches the stored record exactly." },
                      { name: "initialData preserved", desc: "Caller-supplied initialData is never overwritten by the mirror." },
                      { name: "peek() reads", desc: "Render-time lookups go through peek() so StrictMode cannot shift hit/miss counts." },
                    ].map((f) => (
                      <div key={f.name} className="rounded-xl border border-border bg-card px-4 py-3 shadow-sm hover:border-primary transition-colors">
                        <div className="font-mono text-sm font-semibold text-foreground">{f.name}</div>
                        <div className="mt-2 text-xs text-muted-foreground leading-relaxed">{f.desc}</div>
                      </div>
                    ))}
                  </div>
            </section>

            {/* SWR */}
            <section id="swr" className="mb-20 scroll-mt-28">
              <div className="flex items-center gap-3 mb-6">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/20 text-flame shadow-lg shadow-[#8a1e2e]/10"><Component size={20} /></div>
                <h3 className="text-3xl font-bold font-mono tracking-tight">SWR</h3>
              </div>
              <p className="text-muted-foreground mb-6 max-w-3xl">
                The <code className="text-flame">@blaze-cache/swr</code> package gives SWR the same persistent backing that the other adapters get — a first render from the Blaze Cache, followed by a background revalidate that writes back with TTL and tags.
              </p>
              {isCurrent && (
                <p className="text-muted-foreground mb-6 max-w-3xl">
                  Per-call stamps win: a <code>ttlMs</code> or <code>tags</code> passed at the
                  call site now beats the provider config instead of losing to it — the options
                  you pass are the ones that stick.
                </p>
              )}
              {has040 && (
                <p className="text-muted-foreground mb-6 max-w-3xl">
                  New in {newIn}: a call-site <code>forceRefresh</code> skips the persisted
                  seed but keeps the write, so the next mount starts from it — pull-to-refresh
                  without going stale; <code>tags</code> accepts a resolver run at write time from
                  the key and data; a cache that throws costs a console warning instead of a
                  broken hook; and <code>invalidateBlazeSWR(cache, ...tags)</code> purges only this
                  package's envelopes — a neighbour integration's entry wearing the same tag
                  survives.
                </p>
              )}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <Card className="border-border bg-card">
                  <CardHeader><CardTitle>useBlazeSWR</CardTitle><CardDescription>Hook that paints instantly from Blaze Cache.</CardDescription></CardHeader>
                  <CardContent className="relative"><CodeBlock code={`const { data } = useBlazeSWR(cache, '/api/users', fetcher, { ttlMs: 60_000, tags: ['users'] })`} lang="ts" variant="compact" /><CopyButton text={`const { data } = useBlazeSWR(cache, '/api/users', fetcher, { ttlMs: 60_000, tags: ['users'] })`} /></CardContent>
                </Card>
                <Card className="border-border bg-card">
                  <CardHeader><CardTitle>blazeSWRMiddleware</CardTitle><CardDescription>Wires the same behaviour into SWRConfig.</CardDescription></CardHeader>
                  <CardContent className="relative"><CodeBlock code={`SWRConfig value={{ provider: () => new Map(), use: [blazeSWRMiddleware({ cache })] }}`} lang="ts" variant="compact" /><CopyButton text={`SWRConfig value={{ provider: () => new Map(), use: [blazeSWRMiddleware({ cache })] }}`} /></CardContent>
                </Card>
                <Card className="border-border bg-card">
                  <CardHeader><CardTitle>resolveBlazeKey</CardTitle><CardDescription>Imperative key for direct cache reads.</CardDescription></CardHeader>
                  <CardContent className="relative"><CodeBlock code={`cache.get(resolveBlazeKey('/api/users'))`} lang="ts" variant="compact" /><CopyButton text={`cache.get(resolveBlazeKey('/api/users'))`} /></CardContent>
                </Card>
              </div>
              <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-3">
                {[
                  { name: "ttlMs", sig: "number", desc: "Freshness in ms. Default 60_000; a revalidated response writes back with its own TTL." },
                  { name: "tags", sig: "string[]", desc: "Tags on stored responses. Default ['swr', '<key>'] — drop with cache.invalidateTags()." },
                  { name: "staleWhileRevalidate", sig: "boolean | number", desc: "Serve past freshness while a background refresh runs, just like the fetch adapter." },
                  { name: "seed", sig: "(key, data) => void", desc: "Optional seed that writes a persistent record without fetching — useful for SSR or hydrated data." },
                ].map((o) => (
                  <div key={o.name} className="text-left rounded-xl border border-border bg-card px-4 py-3 shadow-sm hover:border-primary transition-colors group">
                    <div className="font-mono text-sm font-semibold text-foreground group-hover:text-foreground">{o.name}</div>
                    <div className="mt-0.5 font-mono text-xs text-muted-foreground wrap-break-word">{o.sig}</div>
                    <div className="mt-2 text-xs text-muted-foreground leading-relaxed">{o.desc}</div>
                  </div>
                ))}
              </div>
            </section>

            <Separator className="my-16 bg-border" />

            {/* Usage */}
            <section id="usage" className="mb-20 scroll-mt-28">
              <div className="flex items-center gap-3 mb-6">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/20 text-flame shadow-lg shadow-[#8a1e2e]/10"><Terminal size={20} /></div>
                <h3 className="text-3xl font-bold font-mono tracking-tight">Usage Examples</h3>
              </div>
              <div className="space-y-4">
                <Card className="border-border bg-card">
                  <CardHeader><CardTitle>Basic Cache Usage</CardTitle></CardHeader>
                  <CardContent className="relative">
                    <CodeBlock code={`cache.set('user:42', { name: 'Ada' }, { ttlMs: 30_000, tags: ['user:42'] });
const user = cache.get('user:42');
cache.invalidateTags('user:42');`} lang="ts" /><CopyButton text="cache.set('user:42', { name: 'Ada' }, { ttlMs: 30_000, tags: ['user:42'] });
const user = cache.get('user:42');
cache.invalidateTags('user:42');" />
                  </CardContent>
                </Card>
                <Card className="border-border bg-card">
                  <CardHeader>
                    <CardTitle>Event Listeners</CardTitle>
                    {isCurrent && <CardDescription>Typed per event — or one wildcard listener for all ten.</CardDescription>}
                  </CardHeader>
                  <CardContent className="relative">
                    <CodeBlock code={isCurrent ? `cache.on('evict', ({ key, value }) => console.log('dropped', key, value));
cache.on((event) => console.log(event.type));   // wildcard — every event` : `const unsubscribe = cache.on((change) => {
  if (change.type === 'set') console.log('set:', change.key);
});`} lang="ts" /><CopyButton text={isCurrent ? `cache.on('evict', ({ key, value }) => console.log('dropped', key, value));
cache.on((event) => console.log(event.type));   // wildcard — every event` : `const unsubscribe = cache.on((change) => {
  if (change.type === 'set') console.log('set:', change.key);
});`} />
                  </CardContent>
                </Card>
                {has040 && (
                  <Card className="border-border bg-card">
                    <CardHeader>
                      <CardTitle>Value subscriptions</CardTitle>
                      <CardDescription>New in {newIn} — the value-oriented front end of events.</CardDescription>
                    </CardHeader>
                    <CardContent className="relative">
                      <CodeBlock code={`const stop = cache.subscribe('user:42', (user, change) => {
  console.log(change.type, user);   // 'set' → new value, 'delete' → undefined
});

cache.set('user:42', { name: 'Ada' });
stop();                             // idempotent — safe from inside a listener`} lang="ts" /><CopyButton text={`const stop = cache.subscribe('user:42', (user, change) => {
  console.log(change.type, user);   // 'set' → new value, 'delete' → undefined
});

cache.set('user:42', { name: 'Ada' });
stop();                             // idempotent — safe from inside a listener`} />
                    </CardContent>
                  </Card>
                )}
                {isCurrent && (
                  <Card className="border-border bg-card">
                    <CardHeader><CardTitle>Introspection without side effects</CardTitle><CardDescription>New in the 0.3 line — none of these records a hit or a miss.</CardDescription></CardHeader>
                    <CardContent className="relative">
                      <CodeBlock code={`cache.size();                                // entries present and unexpired
cache.capacity();                           // the maximum you configured
cache.peek('user:42');                      // read without a hit/miss
cache.ttl('user:42');                       // ms left, or undefined
cache.touch('user:42', { ttlMs: 60_000 });  // renew the deadline, keep the value`} lang="ts" /><CopyButton text={`cache.size();                                // entries present and unexpired
cache.capacity();                           // the maximum you configured
cache.peek('user:42');                      // read without a hit/miss
cache.ttl('user:42');                       // ms left, or undefined
cache.touch('user:42', { ttlMs: 60_000 });  // renew the deadline, keep the value`} />
                    </CardContent>
                  </Card>
                )}
              </div>
            </section>

            <Separator className="my-16 bg-border" />

            {/* Advanced techniques — complete approaches, grouped, gated per release */}
            {has040 && (
              <section id="advanced" className="mb-20 scroll-mt-28">
                <div className="flex items-center gap-3 mb-6">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/20 text-flame shadow-lg shadow-[#8a1e2e]/10"><Sparkles size={20} /></div>
                  <h3 className="text-3xl font-bold font-mono tracking-tight">Advanced</h3>
                  <Badge className="text-xs px-2 py-0.5">Techniques</Badge>
                </div>
                <p className="mb-8 max-w-3xl text-muted-foreground">
                  Complete approaches rather than single calls: the core on its own, or the core
                  with its adapters. Each technique says when it pays, and is gated to the release
                  that ships the APIs it uses.
                </p>
                <div className="space-y-12">
                  {ADVANCED_TECHNIQUES.map((group) => {
                    const items = group.items.filter((item) => (item.min === "060" ? has060 : item.min === "050" ? has050 : has040))
                    if (items.length === 0) return null
                    return (
                      <div key={group.title}>
                        <h4 className="mb-1 text-xl font-bold font-mono tracking-tight">{group.title}</h4>
                        <p className="mb-4 max-w-3xl text-sm text-muted-foreground">{group.blurb}</p>
                        <div className="grid grid-cols-1 gap-4">
                          {items.map((item) => (
                            <Card key={item.title} className="border-border bg-card overflow-hidden">
                              <CardHeader className="border-b border-border">
                                <CardTitle className="font-mono text-base">{item.title}</CardTitle>
                                <CardDescription>{item.when}</CardDescription>
                              </CardHeader>
                              <CardContent className="pt-6 relative">
                                <CodeBlock code={item.code} lang="ts" />
                                <CopyButton text={item.code} />
                              </CardContent>
                            </Card>
                          ))}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </section>
            )}

            <Separator className="my-16 bg-border" />

            {/* Architecture */}
            <section id="architecture" className="mb-20 scroll-mt-28">
              <div className="flex items-center gap-3 mb-6">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/20 text-flame shadow-lg shadow-[#8a1e2e]/10"><Flame size={20} /></div>
                <h3 className="text-3xl font-bold font-mono tracking-tight">Architecture</h3>
              </div>
              <p className="mb-6 max-w-3xl text-muted-foreground">
                One Rust engine behind every adapter — and everything around it is TypeScript.
                Adapters feed a single <code>createCache()</code> API whose reads and writes
                cross the wasm boundary once and stay synchronous; persistence is a debounced
                TypeScript layer <em className="text-foreground not-italic font-medium">over</em>{" "}
                IndexedDB, never inside the engine, which keeps no threads, no async and no
                I/O.
              </p>
              <ArchitectureDiagram has040={has040} />
            </section>

            <Separator className="my-16 bg-border" />

            {/* Problems Solved */}
            <section id="problems" className="mb-20 scroll-mt-28">
              <div className="flex items-center gap-3 mb-6">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/20 text-flame shadow-lg shadow-[#8a1e2e]/10"><ShieldCheck size={20} /></div>
                <h3 className="text-3xl font-bold font-mono tracking-tight">Problems Solved</h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {[
                  { title: "Unpredictable JS eviction", desc: "LRU and WeakRef heuristics create object churn and non-deterministic cache hits. SIEVE offers a scan-resistant, O(1)-amortised algorithm with a tiny footprint." },
                  { title: "Async overhead on hot path", desc: "Standard caches return Promises for reads after initialization. Blaze Cache instantiates Wasm once during createCache(), so every get/set is fully synchronous." },
                  { title: "No durable persistence", desc: has040
                    ? "Most browser caches are memory-only. The optional IndexedDB adapter hydrates before resolve, writes are debounced, and cache.persistence puts flush/clear/hydrate/stats/rotate at your fingertips — with session generations isolating one login from the next and a schema stamp keeping reads safe across versions."
                    : isCurrent
                    ? "Most browser caches are memory-only. The optional IndexedDB adapter hydrates before resolve, writes are debounced, flushes trigger on pagehide / visibilitychange, and a flush that fails re-queues its records instead of dropping them."
                    : "Most browser caches are memory-only. The optional IndexedDB adapter hydrates before resolve, writes are debounced, and flushes trigger on pagehide / visibilitychange." },
                  { title: "Missing tag invalidation", desc: "Bulk removal by tag is rare in JS caches. Blaze Cache assigns monotonic tag IDs and performs invalidation via set difference — no full scan required." },
                  ...(has040 ? [
                    { title: "Cross-session data bleed", desc: "After a logout/login, records restored from IndexedDB can belong to the previous account. Session generations keep each login in its own bucket — rotate() drops the old session's queued and in-flight writes instead of replaying them." },
                    { title: "Multi-tab write races", desc: "Two tabs can disagree about a key. Opt-in BroadcastChannel sync orders writes with a hybrid logical clock and a per-key version guard, so a hidden tab's stale flush can never overwrite a newer value; flushes are serialised with a Web Lock where available." },
                  ] : []),
                  { title: "Fragmented integrations", desc: has040
                    ? "Axios, fetch(), ky, ofetch, TanStack Query and SWR each need their own caching solution. Blaze provides a single core with first-class adapters for all of them, sharing the same persistence, subscriptions and stats model."
                    : isCurrent
                    ? "Axios, fetch(), ky, TanStack Query and SWR each need their own caching solution. Blaze provides a single core with first-class adapters for all of them, sharing the same persistence and stats model."
                    : "Axios, fetch(), TanStack Query and SWR each need their own caching solution. Blaze provides a single core with first-class adapters for all of them, sharing the same persistence and stats model." },
                  { title: "Bundler / asset complexity", desc: has040
                    ? "Many Wasm libraries require separate binary downloads or CDN configuration. The .wasm binary ships inside @blaze-cache/core and resolves relative to its own URL — or you can point at an explicit wasmUrl, a precompiled module, or your own instantiate() loader."
                    : "Many Wasm libraries require separate binary downloads or CDN configuration. The .wasm binary ships inside @blaze-cache/core; the package resolves it relative to its own URL." },
                ].map((p) => (
                  <Card key={p.title} className="border-border bg-card/60">
                    <CardHeader>
                      <CardTitle className="text-base">{p.title}</CardTitle>
                    </CardHeader>
                    <CardContent><p className="text-sm text-muted-foreground">{p.desc}</p></CardContent>
                  </Card>
                ))}
              </div>
            </section>

            {/* Philosophy */}
            <section id="philosophy" className="mb-20 scroll-mt-28">
              <div className="flex items-center gap-3 mb-6">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/20 text-flame shadow-lg shadow-[#8a1e2e]/10"><Flame size={20} /></div>
                <h3 className="text-3xl font-bold font-mono tracking-tight">Philosophy</h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Card className="border-border bg-card">
                  <CardHeader><CardTitle>One core, many adapters</CardTitle></CardHeader>
                  <CardContent><p className="text-sm text-muted-foreground">{has040
                    ? "A single Rust / Wasm engine powers all integrations. Whether using axios, fetch, ky, ofetch, TanStack Query or SWR, the same persistence, subscriptions, stats and eviction model applies."
                    : isCurrent
                    ? "A single Rust / Wasm engine powers all integrations. Whether using axios, fetch, ky, TanStack Query or SWR, the same persistence, stats and eviction model applies."
                    : "A single Rust / Wasm engine powers all integrations. Whether using axios, fetch, TanStack Query or SWR, the same persistence, stats and eviction model applies."}</p></CardContent>
                </Card>
                <Card className="border-border bg-card">
                  <CardHeader><CardTitle>Synchronous hot path</CardTitle></CardHeader>
                  <CardContent><p className="text-sm text-muted-foreground">{has040
                    ? "After initialization, every read and write is fully synchronous — no Promises on the hot path. The Wasm module loads once (from the shipped binary, or a source you name); the rest is pure TypeScript."
                    : "After initialization, every read and write is fully synchronous — no Promises on the hot path. The Wasm module loads once; the rest is pure JS."}</p></CardContent>
                </Card>
                <Card className="border-border bg-card">
                  <CardHeader><CardTitle>Durable by default</CardTitle></CardHeader>
                  <CardContent><p className="text-sm text-muted-foreground">{has040
                    ? "Optional IndexedDB persistence hydrates before the first get, writes are debounced, and a failed flush re-queues instead of losing data. cache.persistence puts flush/clear/hydrate/stats/rotate in reach, and session generations keep one login apart from the next."
                    : isCurrent
                    ? "Optional IndexedDB persistence hydrates before the first get, writes are debounced, and flush recoveries mean a failed flush never loses data."
                    : "Optional IndexedDB persistence hydrates before the first get, writes are debounced, and flushes trigger on pagehide / visibilitychange."}</p></CardContent>
                </Card>
                <Card className="border-border bg-card">
                  <CardHeader><CardTitle>Observable and typed</CardTitle></CardHeader>
                  <CardContent><p className="text-sm text-muted-foreground">{has040
                    ? "Every mutation emits a typed event. Listeners can subscribe to one event with a precise payload or to all events at once — and subscribe()/subscribeMany()/subscribeTag() hand you the value itself, not just the change. Nothing blocks mutations."
                    : "Every mutation emits a typed event. Listeners can subscribe to one event with a precise payload, or to all events at once — and they never block mutations."}</p></CardContent>
                </Card>
              </div>
            </section>

            <Separator className="my-16 bg-border" />

            {/* Examples */}
            <section id="examples" className="mb-20 scroll-mt-28">
              <div className="flex items-center gap-3 mb-6">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/20 text-flame shadow-lg shadow-[#8a1e2e]/10"><PlayCircle size={20} /></div>
                <h3 className="text-3xl font-bold font-mono tracking-tight">Examples</h3>
              </div>
              <p className="mb-6 max-w-3xl text-muted-foreground">
                {isCurrent
                  ? "Every adapter has a runnable playground in the repo — a Vite + React app wired to the real cache, not a snippet. Each dev script builds the workspace first, then serves the example."
                  : "The archived 0.2 line shipped a single browser example. Build the workspace, then serve it."}
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {release.examples.map(({ dir, cmd, note }) => (
                  <Card key={dir} className="border-border bg-card/60 flex flex-col">
                    <CardHeader>
                      <CardTitle className="font-mono text-base">{dir.replace("examples/", "")}</CardTitle>
                      <CardDescription>{note}</CardDescription>
                    </CardHeader>
                    <CardContent className="relative mt-auto">
                      <CodeBlock code={cmd} lang="bash" />
                      <CopyButton text={cmd} />
                      <a
                        href={`https://github.com/blaze-cache/blaze-cache/tree/main/${dir}`}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-flame hover:underline"
                      >
                        View source <ExternalLink size={12} />
                      </a>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </section>

            <Separator className="my-16 bg-border" />

            {/* Benchmarks — the 0.4 line’s published numbers next to the repo material
                they link into; the headline is the version A/B (0.5.0 vs 0.4.0,
                same machine) and the real-IDB card. */}
            {has040 && (
              <>
                <section id="benchmarks" className="mb-20 scroll-mt-28">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/20 text-flame shadow-lg shadow-[#8a1e2e]/10"><Zap size={20} /></div>
                    <h3 className="text-3xl font-bold font-mono tracking-tight">Benchmarks</h3>
                    <Badge className="text-xs px-2 py-0.5">New in {newIn}</Badge>
                  </div>
                  <p className="text-muted-foreground mb-6 max-w-3xl">
                    Ten scenarios — fill, hit, miss, mixed, the <code>full-featured</code> headline,
                    TTL churn, eviction pressure, tag invalidation, persistence flush and hydration —
                    across five payload sizes (≤64 B → 1 MB) and both structured-cloneable objects
                    and <code>Uint8Array</code>, in Node <em className="text-foreground not-italic font-medium">and</em>{" "}
                    headless Chrome. Every variant must produce deeply equal probe observations
                    before timing starts; the reported number is a calibrated median with its spread.
                    Published numbers are always a <strong className="text-foreground">version A/B</strong> —
                    a release measured against the previous one on the same machine — never a
                    comparison against another library.
                  </p>
                  <Card className="border-border bg-card overflow-hidden">
                    <CardHeader className="border-b border-border">
                      <CardTitle className="font-mono text-sm text-flame">0.5.0 vs 0.4.0 — same-machine A/B, ns/op</CardTitle>
                      <CardDescription className="text-xs">v0.4.0 in a temporary worktree measured alternately with the 0.5.0 release candidate (rc.1 — 0.5.0 promotes it unchanged) on the same machine — two interleaved --quick runs per side, pooled (10 samples/row), Node v24.5.0 + headless Chrome 159. The bench adapters are byte-identical between the tags.</CardDescription>
                    </CardHeader>
                    <CardContent className="pt-4">
                      <table className="w-full text-sm text-muted-foreground">
                        <thead><tr className="border-b border-border text-left"><th className="py-2">Scenario</th><th className="py-2 text-right">Node (0.4.0 → 0.5.0)</th><th className="py-2 text-right">Browser (0.4.0 → 0.5.0)</th></tr></thead>
                        <tbody className="divide-y divide-border">
                          <tr><td className="py-2 font-mono text-xs">fill</td><td className="py-2 text-right font-mono">125.1 → 134.0 (+7.1%)</td><td className="py-2 text-right font-mono">107.9 → 108.6 (+0.6%)</td></tr>
                          <tr><td className="py-2 font-mono text-xs">get-hit</td><td className="py-2 text-right font-mono">97.0 → 97.4 (+0.4%)</td><td className="py-2 text-right font-mono">84.3 → 83.9 (−0.5%)</td></tr>
                          <tr><td className="py-2 font-mono text-xs">get-miss</td><td className="py-2 text-right font-mono">79.4 → 78.8 (−0.7%)</td><td className="py-2 text-right font-mono">63.7 → 65.9 (+3.3%)</td></tr>
                          <tr><td className="py-2 font-mono text-xs">mixed-90-10</td><td className="py-2 text-right font-mono">111.0 → 109.9 (−0.9%)</td><td className="py-2 text-right font-mono">107.0 → 109.7 (+2.6%)</td></tr>
                          <tr><td className="py-2 font-mono text-xs">full-featured</td><td className="py-2 text-right font-mono font-semibold text-foreground">169.5 → 175.3 (+3.4%)</td><td className="py-2 text-right font-mono font-semibold text-foreground">191.5 → 190.4 (−0.5%)</td></tr>
                          <tr><td className="py-2 font-mono text-xs">ttl-churn</td><td className="py-2 text-right font-mono">105.9 → 105.9 (+0.1%)</td><td className="py-2 text-right font-mono">84.8 → 87.7 (+3.4%)</td></tr>
                          <tr><td className="py-2 font-mono text-xs">eviction-pressure</td><td className="py-2 text-right font-mono">228.0 → 233.9 (+2.6%)</td><td className="py-2 text-right font-mono">206.6 → 211.0 (+2.2%)</td></tr>
                          <tr><td className="py-2 font-mono text-xs">tag-invalidation-scale</td><td className="py-2 text-right font-mono">62.4 → 61.9 (−0.7%)</td><td className="py-2 text-right font-mono">52.7 → 52.6 (−0.3%)</td></tr>
                          <tr><td className="py-2 font-mono text-xs">persistence-flush</td><td className="py-2 text-right font-mono">1.59µs → 1.62µs (+1.8%)</td><td className="py-2 text-right font-mono">1.32µs → 1.37µs (+3.8%)</td></tr>
                          <tr><td className="py-2 font-mono text-xs">hydration</td><td className="py-2 text-right font-mono">137.5 → 139.8 (+1.6%)</td><td className="py-2 text-right font-mono">122.3 → 124.1 (+1.5%)</td></tr>
                        </tbody>
                      </table>
                      <p className="mt-4 text-xs text-muted-foreground">
                        <strong className="text-foreground">Flat — no measurable hot-path cost from 0.5.0's features.</strong>{" "}
                        Every blaze row sits between −0.9% and +7.1% (Node) and −0.5% and +3.8%
                        (browser), while the runs' untouched control rows — carried by the 0.4.0
                        harness — drifted median +0.2% and −1.0% on the same machine, so the
                        single-digit deltas are machine noise, not signal. The raw{' '}
                        <code className="font-mono text-foreground">bench:ci</code> gate passes
                        both pairs (worst +8.5% Node / +5.9% browser, inside +20%).
                        The two new <code className="font-mono text-foreground">blaze-cache + tiered</code>{' '}
                        rows have no 0.4.0 counterpart (tiered mode is new in 0.5.0) and are
                        reported rather than gated. persistence-flush is per record.
                      </p>
                    </CardContent>
                  </Card>
                  <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-6">
                    <Card className="border-border bg-card">
                      <CardHeader><CardTitle className="text-base">No payload-size cliff</CardTitle></CardHeader>
                      <CardContent className="space-y-2 text-sm text-muted-foreground">
                        <p>A 16 000× increase from tiny to 1 MB moves a hot read by roughly 10–20 ns and a full-featured operation by 10–25 ns — inside the suite's spread. Values are held by reference, never serialised on the hot path.</p>
                        <p className="font-mono text-xs">get-hit: 93 → 108 ns (Node), 86 → 90 ns (browser)<br />full-featured: 169 → 191 ns (Node), 184 → 193 ns (browser)</p>
                      </CardContent>
                    </Card>
                    <Card className="border-border bg-card">
                      <CardHeader><CardTitle className="text-base">Stage 4: write-path tuning</CardTitle></CardHeader>
                      <CardContent className="space-y-2 text-sm text-muted-foreground">
                        <p className="font-mono text-xs">full-featured: 175.3 → 171.4 ns Node (−2%)<br />full-featured: 190.1 → 182.8 ns browser (−4%)<br />fill: flat/slightly slower · get-hit: unchanged</p>
                        <p>Tagged raw-key writes removed per-set key and tag allocations — a same-tree before/after A/B, the same methodology every published number follows.</p>
                      </CardContent>
                    </Card>
                  </div>

                  {has050 && (
                    <Card className="mt-6 border-border bg-card overflow-hidden">
                      <CardHeader className="border-b border-border">
                        <CardTitle className="font-mono text-sm text-flame">Real IndexedDB — ms, median of 7 passes (5 at 100k)</CardTitle>
                        <CardDescription className="text-xs">pnpm bench:browser -- --idb --idb-records=N --samples=S · Apple M2, Chrome 158, object payloads. Not comparable with the in-memory rows above.</CardDescription>
                      </CardHeader>
                      <CardContent className="pt-4">
                        <table className="w-full text-sm text-muted-foreground">
                          <thead><tr className="border-b border-border text-left"><th className="py-2">Records</th><th className="py-2 text-right">Flush</th><th className="py-2 text-right">Hydrate</th><th className="py-2 text-right">Scan (100)</th></tr></thead>
                          <tbody className="divide-y divide-border">
                            <tr><td className="py-2 font-mono text-xs">1 000</td><td className="py-2 text-right font-mono">87.2 ±6%</td><td className="py-2 text-right font-mono">38.9 ±7%</td><td className="py-2 text-right font-mono">3.8 ±71%</td></tr>
                            <tr><td className="py-2 font-mono text-xs">10 000</td><td className="py-2 text-right font-mono">969.3 ±6%</td><td className="py-2 text-right font-mono">381.7 ±12%</td><td className="py-2 text-right font-mono">5.4 ±33%</td></tr>
                            <tr><td className="py-2 font-mono text-xs">100 000</td><td className="py-2 text-right font-mono font-semibold text-foreground">15 105.6 ±6%</td><td className="py-2 text-right font-mono font-semibold text-foreground">3 974.9 ±4%</td><td className="py-2 text-right font-mono">978.7 ±15%</td></tr>
                          </tbody>
                        </table>
                        <p className="mt-4 text-xs text-muted-foreground">
                          Real disk, not an in-memory stand-in: flush is the honest cost of durability
                          (~97 µs/row at 100k) and hydrate is what tiered mode replaces at startup with a
                          metadata-only walk. Each pass runs on a fresh database and asserts that no scan
                          row carries a value.
                        </p>
                      </CardContent>
                    </Card>
                  )}

                  <p className="mt-6 max-w-3xl text-muted-foreground">
                    <strong className="text-foreground">The honest caveat:</strong> the cost under
                    test is the boundary crossing and bookkeeping, not object copying — that premise
                    was disproven. Every published comparison is blaze against a previous version of
                    blaze, never against another library: a version A/B runs this same suite on two
                    trees back to back on one machine. Full methodology, hardware, raw JSON and
                    stage-by-stage deltas live in the repo's{" "}
                    <a href="https://github.com/blaze-cache/blaze-cache/blob/main/docs/benchmarks/RESULTS.md" target="_blank" rel="noreferrer" className="text-flame underline underline-offset-4">published results</a>.
                  </p>
                  <div className="mt-6 rounded-xl border border-border bg-card p-6 relative">
                    <CodeBlock code={benchmarkExample} lang="bash" /><CopyButton text={benchmarkExample} />
                  </div>
                </section>

                <Separator className="my-16 bg-border" />
              </>
            )}


            {/* Repo & Development */}
            <section id="repo" className="mb-20 scroll-mt-28">
              <div className="flex items-center gap-3 mb-6">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/20 text-flame shadow-lg shadow-[#8a1e2e]/10"><BookOpen size={20} /></div>
                <h3 className="text-3xl font-bold font-mono tracking-tight">Repo & Development</h3>
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card className="border-border bg-card">
                  <CardHeader>
                    <CardTitle>Repository</CardTitle>
                    <CardDescription>Public MIT-licensed monorepo at github.com/blaze-cache/blaze-cache</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3 text-sm text-muted-foreground">
                    <p><strong className="text-foreground">Description:</strong> A full-featured client-side cache for the browser: TTL, tags, SIEVE eviction, and IndexedDB persistence, powered by Rust and WebAssembly.</p>
                    <div className="flex flex-wrap gap-2">
                      <Badge>{release.badge}</Badge>
                      <Badge variant="outline">MIT</Badge>
                      <Badge variant="outline">ESM</Badge>
                      <Badge variant="outline">Browser</Badge>
                    </div>
                    <p><strong className="text-foreground">Stars / Watch / Forks:</strong> 3 stars, 1 watching, 1 fork, 0 open issues.</p>
                    <p><strong className="text-foreground">Docs:</strong> this site, at blaze-cache.github.io/docs — three routes, one per release line.</p>
                    <a href="https://github.com/blaze-cache/blaze-cache" target="_blank" rel="noreferrer" className="inline-block rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-[#a0283a]">View on GitHub</a>
                  </CardContent>
                </Card>
                <Card className="border-border bg-card">
                  <CardHeader>
                    <CardTitle>Development Commands</CardTitle>
                    <CardDescription>Workspace commands using pnpm</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <table className="w-full text-sm text-muted-foreground">
                      <tbody className="divide-y divide-border">
                        {release.commands.map(({ cmd, note }) => (
                          <tr key={cmd}>
                            <td className="py-1.5 pr-4 font-mono text-xs text-foreground whitespace-nowrap">{cmd}</td>
                            <td className="py-1.5 text-right text-xs">{note}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </CardContent>
                </Card>
              </div>

              <Card className="mt-6 border-border bg-card/60">
                <CardHeader>
                  <CardTitle>Continuous integration</CardTitle>
                  <CardDescription>Three workflows gate every push — offline first, live on a schedule.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3 text-sm text-muted-foreground">
                  {[
                    { wf: "rust.yml", desc: "cargo fmt, clippy -D warnings and the full test workspace on every push and PR." },
                    { wf: "js.yml", desc: "The offline suites gate every push and PR; the live suites against real public APIs run nightly and on demand, so a third-party outage can't fail an unrelated PR." },
                    { wf: "security.yml", desc: "gitleaks over the full history, pnpm audit and cargo audit — binaries pinned by sha256, third-party actions by commit SHA, Dependabot re-pinning weekly." },
                  ].map((w) => (
                    <p key={w.wf}><code className="font-mono text-xs text-flame">{w.wf}</code> — {w.desc}</p>
                  ))}
                </CardContent>
              </Card>

              <Card className="mt-6 border-border bg-card/60">
                <CardHeader><CardTitle>Repository Layout</CardTitle></CardHeader>
                <CardContent>
                  <CodeBlock code={release.layout} lang="text" variant="compact" />
                </CardContent>
              </Card>

              <Card className="mt-6 border-border bg-card/60">
                <CardHeader><CardTitle>Why Wasm</CardTitle></CardHeader>
                <CardContent className="space-y-3 text-sm text-muted-foreground leading-7">
                  <p><strong className="text-foreground">Predictable eviction.</strong> SIEVE is scan-resistant, O(1)-amortised with a tiny footprint — no JS object churn, no WeakRef heuristics.</p>
                  <p><strong className="text-foreground">Real data structures.</strong> Slab allocator plus hash index means lookups are a single map hit; entries are nodes in a queue rather than scattered objects.</p>
                  <p><strong className="text-foreground">Tested core.</strong> Eviction, TTL and tag logic is unit-tested in Rust (<code>cargo test --workspace</code>), independent of any browser or bundler.</p>
                </CardContent>
              </Card>
            </section>

            {/* Footer */}
            <footer className="mt-20 border-t border-border pt-10 text-sm text-muted-foreground">
              <div className="flex flex-col md:flex-row items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <img src={Logo} alt="Blaze Cache" className="h-8 w-auto" />
                  <span>Blaze Cache — Rust / Wasm client-side caching.</span>
                </div>
                <div className="flex gap-6">
              <a href="https://github.com/blaze-cache/blaze-cache" target="_blank" rel="noreferrer" className="hover:text-foreground">GitHub</a>
                  <a href="#overview" className="hover:text-foreground">Overview</a>
                  <a href="#install" className="hover:text-foreground">Install</a>
                  <a href="#core" className="hover:text-foreground">API</a>
                </div>
              </div>
            </footer>
          </main>
        </div>
      </div>
    </div>
  )
}
