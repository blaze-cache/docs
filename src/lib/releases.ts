/**
 * One entry per published release of the library.
 */
export type ReleaseId = "stable" | "previous" | "older" | "legacy" | "beta";
export interface NavItem { id: string; label: string; }
export interface MethodInfo { name: string; sig: string; desc: string; isNew?: boolean; }
export interface CommandInfo { cmd: string; note: string; }
export interface ExampleInfo { dir: string; cmd: string; note: string; }
export interface PackageCard {
  pkg: string; note: string; peers: string;
  /** Dist-tag appended to this card's install command; defaults to the release's
   *  installTag. Set to "" for packages a prerelease does not republish. */
  tag?: string;
}
export interface WhatsNewItem { kind: string; title: string; desc: string; href: string; more: string; commits: string[]; }
export interface Release {
  id: ReleaseId; version: string; badge: string; legacy: boolean; prerelease: boolean; installTag: string;
  /** Marks the newest stable line in the header and version switcher. */
  isNew: boolean;
  metaDescription: string;
  /** Automated test totals for this release, shown in the Overview hero. */
  tests: { total: number; detail: string };
  packages: PackageCard[]; quickStart: string[]; whatsNew: WhatsNewItem[]; nav: NavItem[];
  coreMethods: MethodInfo[]; commands: CommandInfo[]; examples: ExampleInfo[]; layout: string;
}

/** Sidebar nav for the current release — every section the page renders is reachable. */
const NAV_CURRENT: NavItem[] = [
  { id: "overview", label: "Overview" },
  { id: "whatsnew", label: "What's New" },
  { id: "install", label: "Installation" },
  { id: "core", label: "Core & Events" },
  { id: "axios", label: "Axios" },
  { id: "fetch", label: "Fetch" },
  { id: "ky", label: "Ky" },
  { id: "rq", label: "React Query" },
  { id: "swr", label: "SWR" },
  { id: "usage", label: "Usage" },
  { id: "architecture", label: "Architecture" },
  { id: "problems", label: "Problems Solved" },
  { id: "philosophy", label: "Philosophy" },
  { id: "examples", label: "Examples" },
  { id: "repo", label: "Repo" },
];

/** The archived 0.2.5 nav excludes sections that release never shipped (the Ky adapter). */
const NAV_LEGACY: NavItem[] = NAV_CURRENT.filter((n) => n.id !== "ky");

/**
 * The 0.4.0 stable nav inserts everything the 0.4 line added — persistence, wasm loading,
 * storage/memory modes and multi-tab sync after the core material, plus the ofetch adapter
 * with the other adapters — and keeps every section the previous line had. Benchmarks sits
 * with Examples and Repo so every sidebar group forms one contiguous run.
 */
const NAV_040: NavItem[] = [
  ...NAV_CURRENT.slice(0, 4), // overview … core (events render beneath it)
  { id: "persistence", label: "Persistence" },
  { id: "wasm", label: "Wasm Loading" },
  { id: "storage", label: "Storage & Memory" },
  { id: "multitab", label: "Multi-Tab" },
  ...NAV_CURRENT.slice(4, 7), // axios, fetch, ky
  { id: "ofetch", label: "Ofetch" },
  ...NAV_CURRENT.slice(7, 10), // react-query … usage
  { id: "advanced", label: "Advanced" },
  ...NAV_CURRENT.slice(10, 14), // architecture … philosophy
  ...NAV_CURRENT.slice(14, 15), // examples
  { id: "benchmarks", label: "Benchmarks" },
  ...NAV_CURRENT.slice(15), // repo
];

/** The 0.5.0 nav inserts its typed query and shared-contract sections right after the
 *  core material so the Core group stays contiguous, then the devtools sections
 *  beta.1–beta.3 added (headless observability, the panel, cross-tab) run together as
 *  their own sidebar group between multi-tab and the adapters.
 */
const NAV_050: NavItem[] = [
  ...NAV_040.slice(0, 4), // overview … core (events render beneath it)
  { id: "query", label: "Typed Query API" },
  { id: "shared", label: "Shared Contract" },
  ...NAV_040.slice(4, 8), // persistence … multitab
  { id: "devtools", label: "Devtools" },
  { id: "panel", label: "React Panel" },
  { id: "crosstab", label: "Cross-Tab" },
  ...NAV_040.slice(8), // benchmarks … repo
];

/** The 0.6.0 prerelease nav: the whole 0.5.0 line plus the eight binding sections 0.6
 *  ships — the framework-free binding runtime and the React, Next.js, Vue, Pinia, Svelte,
 *  SvelteKit and Solid bindings — inserted between the devtools chapter and the adapters so
 *  the Bindings group stays contiguous.
 */
const NAV_BETA: NavItem[] = [
  ...NAV_050.slice(0, 13), // overview … cross-tab
  { id: "integration", label: "Integration Core" },
  { id: "react", label: "React Binding" },
  { id: "next", label: "Next.js Binding" },
  { id: "vue", label: "Vue Binding" },
  { id: "pinia", label: "Pinia Binding" },
  { id: "svelte", label: "Svelte Binding" },
  { id: "sveltekit", label: "SvelteKit Binding" },
  { id: "solid", label: "Solid Binding" },
  ...NAV_050.slice(13), // axios … repo
];

const CORE_METHODS: MethodInfo[] = [
  { name: "get", sig: "(key: string) => V | undefined", desc: "Value stored under key, or undefined when missing/expired. Counts as hit/miss." },
  { name: "set", sig: "(key: string, value: V, options?: SetOptions) => void", desc: "Stores or replaces key. Replacing refreshes TTL and replaces tags." },
  { name: "delete", sig: "(key: string) => boolean", desc: "Removes key, returning whether it was there." },
  { name: "has", sig: "(key: string) => boolean", desc: "True when key is present and not expired." },
  { name: "entry", sig: "(key: string) => CacheEntry<V> | undefined", desc: "Live entry without touching statistics." },
  { name: "entries", sig: "() => CacheEntry<V>[]", desc: "Snapshot of every live entry." },
  { name: "keys", sig: "() => string[]", desc: "Live keys, oldest first." },
  { name: "keysWithTag", sig: "(tag: string) => string[]", desc: "Live keys carrying tag." },
  { name: "tagsOf", sig: "(key: string) => string[]", desc: "Tags attached to key." },
  { name: "hasTag", sig: "(key: string, tag: string) => boolean", desc: "True when key carries tag." },
  { name: "stats", sig: "() => CacheStats", desc: "Cumulative counters plus hitRate." },
  { name: "resetStats", sig: "() => void", desc: "Zeroes counters without touching entries." },
  { name: "clear", sig: "() => void", desc: "Empties the cache." },
  { name: "prune", sig: "() => string[]", desc: "Removes expired entries." },
  { name: "invalidateTags", sig: "(...tags: string[]) => string[]", desc: "Removes entries carrying any tag." },
  { name: "flush", sig: "() => Promise<void>", desc: "Writes pending changes." },
  { name: "dispose", sig: "() => Promise<void>", desc: "Flushes and frees wasm memory." },
  { name: "on", sig: "(listener: CacheListener) => () => void", desc: "Subscribes; returns unsubscribe." },
];

/** Reads and batch ops added in the 0.2 line — present in every current release. */
const INTROSPECTION: MethodInfo[] = [
  { name: "size", sig: "() => number", desc: "Stored entries that are present and unexpired.", isNew: true },
  { name: "capacity", sig: "() => number", desc: "The maximum number of entries.", isNew: true },
  { name: "peek", sig: "(key: string) => V | undefined", desc: "Same lookup as get() minus every side effect.", isNew: true },
  { name: "touch", sig: "(key: string, options?: TouchOptions) => boolean", desc: "Marks the entry used and renews TTL.", isNew: true },
  { name: "ttl", sig: "(key: string) => number | undefined", desc: "Milliseconds until it expires.", isNew: true },
  { name: "getMany", sig: "(keys: string[]) => (V | undefined)[]", desc: "Batch lookup in one crossing.", isNew: true },
  { name: "setMany", sig: "(entries: SetManyEntry<V>[]) => void", desc: "Batch store in one crossing.", isNew: true },
  { name: "hasMany", sig: "(keys: string[]) => boolean[]", desc: "One presence flag per key.", isNew: true },
  { name: "deleteMany", sig: "(keys: string[]) => boolean[]", desc: "Removes every listed key.", isNew: true },
  { name: "once", sig: "(type, listener) | (listener) => () => void", desc: "Exactly like on() but removes itself when fired.", isNew: true },
  { name: "off", sig: "(type?) | (listener?) => void", desc: "Removes listeners in bulk.", isNew: true },
];

/** Value-oriented subscriptions added in the 0.4 line. */
const SUBSCRIPTIONS: MethodInfo[] = [
  { name: "subscribe", sig: "(key, listener, options?) => () => void", desc: "Calls back with the current value whenever key changes — set/touch give the value, removals give undefined. Returns an idempotent stop.", isNew: true },
  { name: "subscribeMany", sig: "(keys, listener, options?) => () => void", desc: "One listener for several keys, told which one changed: (key, value, change). Duplicates collapse; an empty list attaches nothing.", isNew: true },
  { name: "subscribeTag", sig: "(tag, listener, options?) => () => void", desc: "Fires when any entry carrying the tag changes — delete, evict, expire, invalidate, prune and clear are attributed through a per-tag mirror.", isNew: true },
];

/** Opt-in memory modes added in 0.4 — by-reference values remain the default. */
const STORAGE_METHODS: MethodInfo[] = [
  { name: "setBytes", sig: "(key, view, options?) => void", desc: "Copies raw bytes once into a Wasm arena region, stored as (offset, length). Not available with storage: 'js'.", isNew: true },
  { name: "getBytes", sig: "(key) => Uint8Array | undefined", desc: "Zero-copy view onto the arena region — valid only until the next allocation or a memory.grow detaches it.", isNew: true },
  { name: "getBytesCopy", sig: "(key) => Uint8Array | undefined", desc: "Owned snapshot of the bytes — safe to retain beyond the next allocation.", isNew: true },
  { name: "setBytesReserved", sig: "(key, ptr, len, options?) => void", desc: "Advanced producer path: adopt a region you already wrote through wasmLinearMemory(), with no JS→Wasm copy.", isNew: true },
];

/** Tiered offline storage added in beta.4: explicit async reads beside the sync API. */
const TIERED_METHODS: MethodInfo[] = [
  { name: "getAsync", sig: "(key: string) => Promise<V | undefined>", desc: "Tiered mode's on-demand read: wasm miss → stored value → admit into the working set → return. It never resurrects a queued delete or clear, prefers a queued newer write over the stale disk row, and drops a load that crossed a generation rotate.", isNew: true },
  { name: "queryAsync", sig: "(filter: QueryOptions) => Promise<QueryResult<V>>", desc: "The disk-aware twin of query(): flushes queued writes, then pages metadata through persistence.scan() (or the adapter's load()), applying tags/TTL/expiry/allow-list filters. includeValues loads values one page at a time and still requires maxEntries and maxValueBytes.", isNew: true },
];

/** The typed query API added in the 0.5 line — opt-in indexes, cursor paging. */
const QUERY_METHODS: MethodInfo[] = [
  { name: "query", sig: "(filter: QueryOptions) => QueryResult<V>", desc: "Paged lookup by prefix, tags, TTL range or a key allow-list. `limit` is required; the `cursor` resumes after the last key and survives that key's deletion. Needs `indexes: true`, or an explicit `fullScan: true` opt-in — it never guesses an O(n) walk.", isNew: true },
  { name: "queryKeys", sig: "(filter: QueryOptions) => QueryKeysResult", desc: "The same filters as query(), returning only keys with a `nextCursor` — no values cross the boundary.", isNew: true },
  { name: "count", sig: "(filter?) => number", desc: "How many entries match, without paging: accepts every query filter except `limit` and `cursor`.", isNew: true },
];

/** The archived 0.2.5 line — the layout it actually shipped with (no ky yet). */
const LAYOUT_LEGACY = `crates/
  blaze-cache-core/
  blaze-cache-wasm/
packages/
  core/
  axios/
  fetch/
  react-query/
  swr/
  integration-tests/
examples/
  browser/`;

/** Annotated layout of the current monorepo. */
const LAYOUT = `crates/
  blaze-cache-core/    Rust engine: slab store, SIEVE queue, tags, TTL, stats
  blaze-cache-wasm/    wasm-bindgen bindings
packages/
  core/                @blaze-cache/core  (wasm loader, persistence, createCache)
  axios/               @blaze-cache/axios (HTTP adapter)
  fetch/               @blaze-cache/fetch (drop-in fetch() replacement)
  ky/                  @blaze-cache/ky (ky.extend hook, ky v1 + v2)
  react-query/         @blaze-cache/react-query (v5 mirror + hook)
  swr/                 @blaze-cache/swr (SWR persist + hook)
  integration-tests/   several packages sharing one cache
examples/              one Vite playground per package
benchmarks/cache/      pnpm bench — adapters vs React Query and SWR
.github/               rust.yml · js.yml (offline + nightly live) · security.yml`;

/** The 0.4.0 layout adds ofetch and the published benchmark workspaces. */
const LAYOUT_040 = `crates/
  blaze-cache-core/    Rust engine: slab, SIEVE queue, tags, TTL, stats, bytes arena
  blaze-cache-wasm/    wasm-bindgen bindings (raw keys, tagged writes)
packages/
  core/                @blaze-cache/core  (loader, persistence, storage modes, multi-tab)
  axios/               @blaze-cache/axios (HTTP adapter)
  fetch/               @blaze-cache/fetch (drop-in fetch() replacement)
  ky/                  @blaze-cache/ky (ky.extend hook, ky v1 + v2)
  ofetch/              @blaze-cache/ofetch (ofetch / $fetch adapter)
  react-query/         @blaze-cache/react-query (v5 mirror + hook)
  swr/                 @blaze-cache/swr (SWR persist + hook)
  integration-tests/   several packages sharing one cache
examples/              one Vite playground per package
benchmarks/
  cache/               pnpm bench — Node matrix, 10 scenarios × 5 payload sizes
  browser/             pnpm bench:browser — the same suite in headless Chrome
  results/             published JSON + checked-in CI baseline
docs/                  benchmarks/RESULTS.md · plan/0.4.0-roadmap.md · security/
.github/               rust.yml · js.yml (offline + live + bench:ci) · security.yml`;

/** The 0.5.0 layout adds the devtools packages, the query engine and the
 *  schema-v2 IndexedDB scan path to the 0.4 tree. */
const LAYOUT_050 = `crates/
  blaze-cache-core/    Rust engine: slab, SIEVE queue, tags, TTL, stats, bytes arena, opt-in indexes
  blaze-cache-wasm/    wasm-bindgen bindings (raw keys, tagged writes, query bindings)
packages/
  core/                @blaze-cache/core  (loader, persistence, schema v2 scan, query, shared subpath)
  axios/               @blaze-cache/axios (HTTP adapter)
  fetch/               @blaze-cache/fetch (drop-in fetch() replacement)
  ky/                  @blaze-cache/ky (ky.extend hook, ky v1 + v2)
  ofetch/              @blaze-cache/ofetch (ofetch / $fetch adapter)
  react-query/         @blaze-cache/react-query (v5 mirror + hook)
  swr/                 @blaze-cache/swr (SWR persist + hook)
  devtools/            @blaze-cache/devtools (registry, snapshots, actions, event feed)
  devtools-react/      @blaze-cache/devtools-react (React panel + headless useDevtools hook)
  integration-tests/   several packages sharing one cache
examples/              one Vite playground per package, each with an opt-in devtools panel
benchmarks/
  cache/               pnpm bench — Node matrix, 10 scenarios × 5 payload sizes
  browser/             pnpm bench:browser — headless Chrome, plus --idb real-IndexedDB runs
  results/             published JSON + checked-in CI baseline
docs/                  benchmarks/RESULTS.md · plan/0.5.0-roadmap.md · plan/0.6.0-roadmap.md · security/
.github/               rust.yml · js.yml (offline + live + bench:ci) · security.yml`;

/** The 0.6.0 layout adds the binding runtime and the six bindings (React, Next.js, Vue,
 *  Pinia, Svelte, SvelteKit) to the 0.5 tree — Stages 1–4 of the 0.6 roadmap; every other
 *  package is unchanged from 0.5.0.
 */
const LAYOUT_060 = `crates/
  blaze-cache-core/    Rust engine: slab, SIEVE queue, tags, TTL, stats, bytes arena, opt-in indexes
  blaze-cache-wasm/    wasm-bindgen bindings (raw keys, tagged writes, query bindings)
packages/
  core/                @blaze-cache/core  (loader, persistence, schema v2 scan, query, shared subpath)
  axios/               @blaze-cache/axios (HTTP adapter)
  fetch/               @blaze-cache/fetch (drop-in fetch() replacement)
  ky/                  @blaze-cache/ky (ky.extend hook, ky v1 + v2)
  ofetch/              @blaze-cache/ofetch (ofetch / $fetch adapter)
  react-query/         @blaze-cache/react-query (v5 mirror + hook)
  swr/                 @blaze-cache/swr (SWR persist + hook)
  devtools/            @blaze-cache/devtools (registry, snapshots, actions, event feed)
  devtools-react/      @blaze-cache/devtools-react (React panel + headless useDevtools hook)
  integration-core/    @blaze-cache/integration-core (keys, tags, multiplexer, snapshot bridge, conformance)
  react/               @blaze-cache/react (BlazeProvider, value/query/async hooks, imperative verbs)
  next/                @blaze-cache/next (App Router provider, hydration gate, tagged withBlazeFetch)
  vue/                 @blaze-cache/vue (app plugin, shallowRef value/query/tag composables, trigger)
  pinia/               @blaze-cache/pinia (per-store blaze config, restore contract, purgeBlazePinia)
  svelte/              @blaze-cache/svelte (context, readable stores, $state.raw runes path)
  sveltekit/           @blaze-cache/sveltekit (browser-only init, per-request SSR facade, layout hand-off)
  integration-tests/   several packages sharing one cache
examples/              one Vite playground per package (core, adapters, React) plus the Next App Router and SvelteKit examples, each with an opt-in devtools panel
benchmarks/
  cache/               pnpm bench — Node matrix, 10 scenarios × 5 payload sizes
  browser/             pnpm bench:browser — headless Chrome, plus --idb real-IndexedDB runs
  results/             published JSON + checked-in CI baseline
docs/                  benchmarks/RESULTS.md · plan/0.5.0-roadmap.md · plan/0.6.0-roadmap.md · security/
.github/               rust.yml · js.yml (offline + live + bench:ci) · security.yml`;

/** Repo commands, with what each one runs — the current workspace's scripts. */
const COMMANDS_CURRENT: CommandInfo[] = [
  { cmd: "pnpm install", note: "workspace dependencies" },
  { cmd: "pnpm build", note: "wasm + every package, topological" },
  { cmd: "pnpm build:wasm", note: "wasm-pack only" },
  { cmd: "pnpm typecheck", note: "every package, against workspace sources" },
  { cmd: "pnpm test", note: "cargo test --workspace" },
  { cmd: "pnpm test:js", note: "every package suite, against the built dist/" },
  { cmd: "pnpm test:live", note: "opt-in live suites against real public APIs" },
  { cmd: "pnpm bench", note: "Node matrix: 10 scenarios × 5 payload sizes" },
  { cmd: "pnpm lint", note: "clippy -D warnings + rustfmt + tsc --noEmit" },
  { cmd: "pnpm clean", note: "remove build outputs" },
];

/** 0.4 adds the browser bench and the same-runner A/B regression gate. */
const COMMANDS_040: CommandInfo[] = [
  ...COMMANDS_CURRENT,
  { cmd: "pnpm bench:browser", note: "the same matrix in headless Chrome" },
  { cmd: "pnpm bench:ci", note: "quick run + 20% regression gate" },
];

/** The 0.2 line's command set, as that release shipped it. */
const COMMANDS_LEGACY: CommandInfo[] = [
  { cmd: "pnpm install", note: "workspace dependencies" },
  { cmd: "pnpm build", note: "wasm + every package, topological" },
  { cmd: "pnpm build:wasm", note: "wasm-pack only" },
  { cmd: "pnpm test", note: "cargo test --workspace" },
  { cmd: "pnpm lint", note: "clippy + rustfmt + tsc" },
  { cmd: "pnpm dev", note: "build, then serve the example" },
  { cmd: "pnpm clean", note: "remove build outputs" },
];

/** One runnable Vite playground per adapter package — build once, then serve it. */
const EXAMPLES_CURRENT: ExampleInfo[] = [
  { dir: "examples/core", cmd: "pnpm dev:core", note: "Playground for @blaze-cache/core — set, get, tags, TTLs, events and IndexedDB persistence" },
  { dir: "examples/axios", cmd: "pnpm dev:axios", note: "axios responses cached by a WebAssembly cache" },
  { dir: "examples/fetch", cmd: "pnpm dev:fetch", note: "A drop-in fetch() backed by the cache" },
  { dir: "examples/ky", cmd: "pnpm dev:ky", note: "ky hooks backed by the cache" },
  { dir: "examples/react-query", cmd: "pnpm dev:react-query", note: "TanStack Query v5 mirrored into the cache" },
  { dir: "examples/swr", cmd: "pnpm dev:swr", note: "SWR seeded from and persisted into the cache" },
];

/** The 0.2 line shipped a single example app. */
const EXAMPLES_LEGACY: ExampleInfo[] = [
  { dir: "examples/browser", cmd: "pnpm dev", note: "The one browser example the 0.2 line shipped with" },
];

/** 0.6 adds the React, Next.js and SvelteKit playgrounds — the first bindings' own apps. */
const EXAMPLES_060: ExampleInfo[] = [
  ...EXAMPLES_CURRENT,
  { dir: "examples/react", cmd: "pnpm dev:react", note: "React playground for @blaze-cache/react — BlazeProvider, the value/query/async hooks, Suspense and the imperative verbs" },
  { dir: "examples/next", cmd: "pnpm dev:next", note: "Next.js App Router example for @blaze-cache/next — server snapshot bridge, the hydration gate and withBlazeFetch, with a Playwright SSR-parity suite" },
  { dir: "examples/sveltekit", cmd: "pnpm dev:sveltekit", note: "SvelteKit example for @blaze-cache/sveltekit — browser-gated init in hooks.client.ts, the load snapshot bridge and the layout hand-off, with a server-bundle gate and a Playwright SSR-parity suite" },
];

// The previous stable line, archived at /0.4.0 after 0.5.0 became current. Kept as it
// shipped: untagged installs, the 0.4 What's New set and every section the 0.4 line
// rendered — published benchmarks, opt-in memory modes, multi-tab sync and a final
// write-path tuning pass, on top of the persistence/adapters work first staged in beta.
const PREVIOUS_RELEASE: Release = {
  id: "previous", version: "0.4.0", badge: "v0.4.0", legacy: false, prerelease: false, isNew: false, installTag: "",
  metaDescription: "Blaze Cache 0.4.0: published Node and browser benchmarks, zero-copy bytes mode, opt-in JS-authoritative storage, multi-tab synchronization, hardened IndexedDB persistence, value subscriptions, and adapters for axios, fetch, ky, ofetch, React Query and SWR — powered by Rust and WebAssembly.",
  tests: { total: 600, detail: "479 package/integration · 27 benchmark-suite checks · 57 Rust engine · 5 allocation · 4 doctests · 28 wasm" },
  packages: [
    { pkg: "@blaze-cache/core", note: "Cache engine (Wasm + TS bindings)", peers: "None" },
    { pkg: "@blaze-cache/axios", note: "Axios HTTP adapter", peers: "axios >= 1.7.0" },
    { pkg: "@blaze-cache/fetch", note: "Drop-in fetch() with HTTP caching", peers: "None" },
    { pkg: "@blaze-cache/ky", note: "ky HTTP adapter (ky v1 & v2)", peers: "ky >= 1.14 || 2" },
    { pkg: "@blaze-cache/ofetch", note: "ofetch / $fetch HTTP adapter (Nuxt & Nitro)", peers: "ofetch >= 1.0" },
    { pkg: "@blaze-cache/react-query", note: "TanStack Query v5 integration", peers: "@tanstack/react-query >= 5.0.0" },
    { pkg: "@blaze-cache/swr", note: "SWR persist + hook", peers: "swr >= 2" },
  ],
  quickStart: [
    "# core is the only package you must install", "npm install @blaze-cache/core", "",
    "# then only the integrations you use",
    "npm install @blaze-cache/axios",
    "npm install @blaze-cache/fetch",
    "npm install @blaze-cache/ky",
    "npm install @blaze-cache/ofetch",
    "npm install @blaze-cache/react-query",
    "npm install @blaze-cache/swr", "",
    "# peers — only for the adapters above", "npm install axios", "npm install ky", "npm install ofetch", "npm install @tanstack/react-query", "",
    "# optional: SWR config", "npm install swr",
  ],
  whatsNew: [
    { kind: "new", title: "Multi-tab synchronization", desc: "Opt in with `multiTab: { enabled: true }`: one `BroadcastChannel` per namespace and generation carries set, delete, clear, tag-invalidation and rotation, plus a `hello`/`state` handshake on focus. A hybrid logical clock, a per-client sequence and a deterministic `clientId` order writes, and a per-key version guard means a hidden tab can no longer overwrite a newer value with a stale flush. Remote changes fire `remote-*` events without re-broadcasting, and flushes are serialised with a Web Lock where available.", href: "#multitab", more: "Multi-Tab", commits: ["aa19bb5", "6500f8d", "85ec3e0", "f8b9557"] },
    { kind: "new", title: "Zero-copy bytes and JS-authoritative storage", desc: "Two opt-in memory modes join the by-reference default. `setBytes` stores a `Uint8Array` once in a safe Wasm arena and `getBytes` returns a view with no second copy (`getBytesCopy` for a retained snapshot); advanced callers can adopt a pre-written region with `setBytesReserved`. `storage: 'js'` keeps keys, TTL, tags and stable ids in Wasm while values live in a JS `Map`, with by-id hot reads. Both are off by default and measured, not assumed, in the published deltas.", href: "#storage", more: "Storage & Memory", commits: ["22d1568", "4efbec0", "4f703c2", "29396ef"] },
    { kind: "testing", title: "Published benchmarks: Node and a real browser", desc: "Ten scenarios across five payload sizes and two value representations, run in Node and in headless Chrome, with raw JSON, hardware and methodology published. The matrix shows no payload-size cliff — values are held by reference and never serialised on the hot path. The honest caveat stays: the boundary crossing costs real time on writes, so no unqualified 'faster than JS' claim is made.", href: "#benchmarks", more: "Benchmarks", commits: ["b0ac7ac", "f7fdf27", "d1fea0b", "fc4cb54", "a82710a"] },
    { kind: "perf", title: "Tagged raw writes and a bulk producer path", desc: "The final tuning pass removes per-write key and tag allocations from the headline workload: tagged writes take the key from `KeyScratch` and tags from a shared flat buffer, `setManyRaw` extends that to batches, and all offsets are validated in safe Rust. Same-run A/B put `full-featured` 2% faster in Node and 4% in Chrome; the other scenarios stayed inside their spread. Tag-name interning was measured, judged unjustified and left out.", href: "#core", more: "Core API", commits: ["6b0c3c2", "cbeed29", "ce00c07", "3f6808c"] },
    { kind: "new", title: "Persistence, hardened: sessions, schema and a control API", desc: "`cache.persistence` is a full control surface now — `flush()`, `clear()`, `hydrate()`, `stats()` and `rotate()` — over an adapter that folds a rotatable session generation into the key space: rotation drops every queued write and every flush still in flight, so a late save can no longer repopulate the next login's rows. Rows carry a schema stamp — storage written by a newer schema resets the namespace loudly instead of being misread, a corrupt row costs exactly itself — the options gain `namespace`, `debounceMs`, `maxEntries`, `restoreExpired`, `writeMode`, `onError` and `onActivity` (the old spellings remain as aliases), and each flush reaches storage as one batched transaction on a single reused connection.", href: "#persistence", more: "Persistence", commits: ["994c4ae", "a77cb59", "c14740e"] },
    { kind: "new", title: "Value subscriptions: `subscribe`, `subscribeMany`, `subscribeTag`", desc: "Hand a key, a list of keys or a tag to `subscribe` and get the current value back on every change — `hit` and `miss` never wake one. A tag subscription attributes `delete`, `evict`, `expire`, `invalidate`, `prune` and `clear` to the tags they actually hit through a per-tag mirror, `{ once: true }` fires once, a throwing subscriber is logged and skipped, and with no subscription alive the layer does not exist: the hot path is untouched.", href: "#events", more: "Events", commits: ["de3bfa6", "1f90404", "e6e2941"] },
    { kind: "new", title: "New package: `@blaze-cache/ofetch`", desc: "The same cache for ofetch / `$fetch` — the HTTP client behind Nuxt and Nitro. `blazeOfetch(instance, cache, options)` wraps an instance you already have, `createBlazeOfetch(cache, options)` builds one with ofetch defaults and cache options in a single bag, and the wrapped instance keeps the full ofetch API: parsed data, `.raw()` with the `x-blaze-cache` marker, `.native`, and `.create()`.", href: "#ofetch", more: "Ofetch Adapter", commits: ["134fb68", "431fa62"] },
    { kind: "new", title: "Wasm loading, standardized", desc: "`createCache` now takes one explicit source — `wasmUrl`, a precompiled `module`, or an `instantiate` loader (plus the low-level `wasm` passthrough) — instead of a single overloaded option. The default still resolves the shipped binary relative to the package, concurrent creates share one download and compile, two sources at once throw a `TypeError`, and every failure says what to try next: the HTTP status and URL, the fetch error kept on `cause`, or the compile failure.", href: "#wasm", more: "Wasm Loading", commits: ["faab6af", "2be828c", "41e6292"] },
    { kind: "new", title: "Per-request controls on axios and fetch", desc: "Pass `blazeCache` on any axios request config or fetch init to override `enabled`, `ttlMs`, `tags`, `key`, `varyHeaders` and `forceRefresh` for that one call — `blazeCache: false` bypasses the cache entirely, `invalidateTags` purges after a mutation, and `invalidateCacheTags(cache, ...tags)` is the standalone helper. On fetch, `forceRefresh` (or `cache: 'reload'`) skips the read and rewrites the entry, so the next request is a HIT again.", href: "#axios", more: "Axios Adapter", commits: ["414af74", "462e5f7", "e9361ad"] },
    { kind: "new", title: "SWR: `forceRefresh`, tag resolvers, scoped invalidation", desc: "A call-site `forceRefresh` skips the persisted seed but keeps the write — the next mount starts from it — `tags` accepts a resolver run at write time from the key and data, a cache that throws costs a console warning instead of a broken hook, and `invalidateBlazeSWR(cache, ...tags)` purges only this package's envelopes: a neighbour integration's entry wearing the same tag survives.", href: "#swr", more: "SWR", commits: ["ccd41c6", "9f72607", "7f30570", "67480c4"] },
    { kind: "fixed", title: "Raw wasm key methods no longer trust host pointers", desc: "`getRaw` / `setRaw` / `deleteRaw` used to build a `&str` from an arbitrary JS-supplied pointer and length with `from_utf8_unchecked`. They now validate the pointer against the current buffer, bound the length and check UTF-8, degrading to a miss, a no-op or `false` instead of undefined behaviour. Both crates are free of `unsafe` code and release panics abort.", href: "#wasm", more: "Wasm Loading", commits: ["e6ea3f8", "1c74258"] },
    { kind: "perf", title: "Common writes stop allocating; huge capacities stay cheap", desc: "Tag ids live inline for the usual zero-to-two tags, and the wasm `set` / `setMany` paths look keys up by slice instead of cloning them on overwrite. `Cache::new` reserves at most 1024 index buckets rather than the whole declared capacity — a million-slot declaration used to cost ~69 MB before the first insert, and now stays under 1 MB — while still growing on demand up to the logical ceiling.", href: "#core", more: "Core API", commits: ["0a2b98f", "fa61bf9", "f2a293e"] },
    { kind: "fixed", title: "Supply-chain gates", desc: "CI pins every third-party action to a commit SHA, verifies the wasm-pack tarball against a pinned sha256 before extracting it, and runs gitleaks, `pnpm audit` and `cargo audit` on push, PR and nightly — with Dependabot re-pinning the SHAs. `follow-redirects` is overridden to a patched range for CVE-2026-116689.", href: "#repo", more: "Repo & Development", commits: ["2518b33", "34c00c8"] },
    { kind: "testing", title: "600 automated checks, all green", desc: "Every claim above is backed by the suite: 479 offline package and integration tests, 27 benchmark-suite checks, 57 Rust engine tests, 5 allocation tests, 4 doctests and 28 wasm-binding tests. The allocation tests assert that overwrites, byte-region reuse and by-id lookups stay allocation-free; the live network suites remain opt-in.", href: "#repo", more: "Repo & Development", commits: ["7cf1079", "4f703c2", "85ec3e0", "ce00c07"] },
  ],
  nav: NAV_040,
  coreMethods: [...CORE_METHODS, ...INTROSPECTION.map((m) => ({ ...m, isNew: false })), ...SUBSCRIPTIONS, ...STORAGE_METHODS],
  commands: COMMANDS_040, examples: EXAMPLES_CURRENT, layout: LAYOUT_040,
};

// The current stable release: 0.4.0 plus the devtools registry, the typed query API with
// opt-in indexes and the wasm-free shared contract subpath (beta.1), the React panel, the
// tab-attributed action layer and IndexedDB schema v2 disk queries (beta.2), cross-tab
// aggregation, boundary hardening and the real-browser Playwright suite (beta.3), tiered
// offline storage (beta.4): metadata-only hydrate, getAsync()/queryAsync(), a bounded
// working set, quota reclamation and invalidate-only cross-tab propagation — and finally
// 0.5.0-rc.1, the test-only release candidate, promoted unchanged: the full final-test
// matrix green (offline, browser 69/69 across Chromium/Firefox/WebKit, bench:ci, audits,
// and the opt-in live network suite).
// Published on npm as 0.5.0 under the `latest` dist-tag, so every install command below is
// untagged (`installTag` stays empty). It renders the whole 0.4 page — nothing the
// archived route documents was removed.
const CURRENT_RELEASE: Release = {
  id: "stable", version: "0.5.0", badge: "v0.5.0", legacy: false, prerelease: false, isNew: true, installTag: "",
  metaDescription: "Blaze Cache 0.5.0: a devtools panel with cross-tab monitoring, the typed query API with opt-in indexes and cursor paging, tiered offline storage (metadata-only hydrate, getAsync/queryAsync, a bounded working set and quota reclamation), IndexedDB schema v2 with paged scan() queries, the wasm-free @blaze-cache/core/shared subpath, published Node and browser benchmarks, and adapters for axios, fetch, ky, ofetch, React Query and SWR — powered by Rust and WebAssembly.",
  tests: { total: 884, detail: "621 package/integration · 41 live network (opt-in) · 34 benchmark-suite checks · 67 Rust engine · 7 allocation · 4 doctests · 29 wasm · 69 browser · 12 privacy gate" },
  packages: [
    { pkg: "@blaze-cache/core", note: "Cache engine (Wasm + TS bindings)", peers: "None" },
    { pkg: "@blaze-cache/devtools", note: "Read-only observability: registry, snapshots, actions, event feed", peers: "None" },
    { pkg: "@blaze-cache/devtools-react", note: "React panel + headless useDevtools() hook", peers: "react >= 18, react-dom >= 18" },
    { pkg: "@blaze-cache/axios", note: "Axios HTTP adapter", peers: "axios >= 1.7.0" },
    { pkg: "@blaze-cache/fetch", note: "Drop-in fetch() with HTTP caching", peers: "None" },
    { pkg: "@blaze-cache/ky", note: "ky HTTP adapter (ky v1 & v2)", peers: "ky >= 1.14 || 2" },
    { pkg: "@blaze-cache/ofetch", note: "ofetch / $fetch HTTP adapter (Nuxt & Nitro)", peers: "ofetch >= 1.0" },
    { pkg: "@blaze-cache/react-query", note: "TanStack Query v5 integration", peers: "@tanstack/react-query >= 5.0.0" },
    { pkg: "@blaze-cache/swr", note: "SWR persist + hook", peers: "swr >= 2" },
  ],
  quickStart: [
    "# core is the only package you must install", "npm install @blaze-cache/core", "",
    "# optional: read-only observability for the cache",
    "npm install @blaze-cache/devtools",
    "# optional: the in-app React panel + headless hook (needs react, react-dom)",
    "npm install @blaze-cache/devtools-react", "",
    "# then only the integrations you use",
    "npm install @blaze-cache/axios",
    "npm install @blaze-cache/fetch",
    "npm install @blaze-cache/ky",
    "npm install @blaze-cache/ofetch",
    "npm install @blaze-cache/react-query",
    "npm install @blaze-cache/swr", "",
    "# peers — only for the adapters above", "npm install axios", "npm install ky", "npm install ofetch", "npm install @tanstack/react-query", "",
    "# optional: SWR config", "npm install swr",
  ],
  whatsNew: [
    { kind: "testing", title: "0.5.0 vs 0.4.0: same-machine A/B — flat", desc: "The committed v0.4.0 tree was built in a temporary worktree and measured alternately with the 0.5.0 release candidate (rc.1 — 0.5.0 promotes it unchanged) on the same machine — two interleaved --quick runs per side (pooled to 10 samples per row), in Node and headless Chrome, with bench adapters byte-identical between the tags. Every blaze row moved between −0.9% and +7.1% (Node) and −0.5% and +3.8% (browser) while the runs' untouched control rows drifted median +0.2% / −1.0% on the same machine, so the honest verdict is no measurable hot-path cost from 0.5.0's features. The raw bench:ci gate passes both pairs (worst +8.5% Node / +5.9% browser, inside +20%); the two new tiered rows are reported, not gated. Raw JSON checked in; full methodology in RESULTS.md.", href: "#benchmarks", more: "Benchmarks", commits: ["f2e1e59"] },
    { kind: "testing", title: "0.5.0: rc.1 promoted unchanged", desc: "0.5.0 is the release candidate with nothing changed but the version number — the full final-test matrix ran green before the tag: offline suites, browser 69/69 across Chromium/Firefox/WebKit, the same-runner `bench:ci` gate (worst gated row +16.3%, inside +20%), cargo and pnpm audits, wasm tests, and the opt-in live network suite at 5/5 after the shared-cache purge test was fixed to purge before its MISS re-read. Everything new is additive and backward-compatible with 0.4.0: no breaking API changes, no migration required.", href: "#repo", more: "Repo & Development", commits: ["41fdb67", "81bc71b"] },
    { kind: "new", title: "Tiered offline storage: disk is the source of truth", desc: "Opt in with `persistence: { tiered: true }` and IndexedDB stops being a mirror of memory: startup hydrates metadata only — never a value blob — and the in-memory cache becomes a bounded working set governed by SIEVE and an optional `maxBytes`. `get()` and `query()` stay synchronous and memory-only (a cold miss is normal); the new `getAsync()` and `queryAsync()` load from storage on demand. A dirty value is buffered for the flush before eviction can drop it, so a dataset far larger than `capacity` survives without loss, and `sizeHint` supplies the byte size JS cannot observe for opaque values. `stats().metadata` counts indexed rows while `restored` stays 0.", href: "#persistence", more: "Persistence", commits: ["3354e5e", "2ca29bc", "58ef9e2"] },
    { kind: "new", title: "Quota reclamation instead of a silent downgrade", desc: "`persistence.estimate()` and `persist()` wrap `navigator.storage.estimate()`/`persist()` — resolving `null` where the API does not exist and never rejecting. A flush that hits `QuotaExceededError` now reclaims expired rows first, then the oldest by write time, and retries; only a genuinely unrecoverable quota degrades to memory-only (keeping every value in memory). An optional `maxDiskBytes` budget runs the same TTL-first, age-ordered walk after flushes, paging metadata in 500-row chunks so reclaiming a huge namespace costs constant memory.", href: "#persistence", more: "Persistence", commits: ["3354e5e"] },
    { kind: "new", title: "Cross-tab in tiered mode: invalidations, never payloads", desc: "Tiered mode defaults the sync strategy to `invalidate`: tabs exchange tombstones and HLC versions, never a value, so a hidden tab cannot resurrect an older value or flood the channel. A delete of a key this tab never held in memory (normal when disk is authoritative) removes the stored row and still tombstones it to peers, while tag invalidation sweeps stored rows too and async reads refuse a tag until its sweep lands. The new Playwright tiered suite proves all three across two real tabs.", href: "#multitab", more: "Multi-Tab", commits: ["04ea456", "a2e0837"] },
    { kind: "testing", title: "Real-IndexedDB numbers published; the tiered hot path is gated", desc: "The browser harness's real-IDB runs now take N timed passes (each on a fresh database) and report the median with its spread: at 1 000 / 10 000 / 100 000 records, flush 87 / 969 / 15 106 ms, hydrate 39 / 382 / 3 975 ms, metadata scan 3.8 / 5.4 / 978.7 ms on an Apple M2 with Chrome 158. Every pass asserts the metadata-only scan contract. `bench:ci` also grew a `blaze-cache + tiered` row in the hot-path scenarios, so the tiered bookkeeping is regression-gated beside plain blaze.", href: "#benchmarks", more: "Benchmarks", commits: ["dce0a27", "cde59a5", "636afad"] },
    { kind: "new", title: "Cross-tab monitoring: one panel across every open tab", desc: "The panel now sees the whole app, not just its own tab. A dedicated `blaze-cache:devtools:${namespace}` BroadcastChannel — separate from 0.4.0's sync channel, so devtools traffic can never be mistaken for a mutation and disposing devtools never touches sync — carries three lifecycle messages: `hello` (a tab announcing its attached caches), `bye`, and a bounded `tab-state` summary on the refresh cadence. The panel renders a tab list with per-tab cache snapshots and keeps every mutation attributed to the tab that made it; `maxTabs` (default 8) caps remote tabs with a visible 'N more tabs' note instead of queueing them, an optional `targetTab` addresses one tab (a broadcast applies in every panel that owns the cache), and an addressed action whose HLC stamp the receiving clock has already passed is dropped as stale — the panel can never create a stale write. Every message is interpretable without a value, so Stage 4's tiered mode can broadcast invalidations instead of payloads.", href: "#crosstab", more: "Cross-Tab", commits: ["c2182b4", "ee5d111", "ab4d111", "a88c7cd"] },
    { kind: "fixed", title: "Hostile inputs rejected at the devtools boundary", desc: "`tab-state` payloads are validated where they enter the page: a non-object body, a non-array `entries`, non-string keys, malformed tag arrays or a broken TTL drop the message instead of throwing. Action stamps must look sane — finite, and not beyond now + 5 minutes — before the hybrid logical clock observes them, so a poisoned stamp can no longer stall ordering; malformed or far-future stamps are discarded unseen. Event-feed keys redact at delivery through the effective deny-list: caller `redactKeys` extras extend the frozen defaults and can never replace them, and a departing tab's view is cleared rather than replayed from a stale page. The threat model documents what these checks guarantee — and what the privacy grep gate cannot catch.", href: "#crosstab", more: "Cross-Tab", commits: ["3cd7136", "85ed4c7", "348af38", "a1c80bf"] },
    { kind: "perf", title: "Panel hardening: 4 Hz refresh, windowed rows, idle summaries", desc: "The refresh cadence settles at 250 ms (4 Hz) with one rebuild per window — the feed itself still updates immediately — and `maxEvents` now bounds both the ring buffer and what the feed renders. The entry table renders only the visible window of `scan()` rows (fixed row height, ~10 rows overscan), so paging past a thousand pages never builds a thousand-row DOM, and value summaries build in `requestIdleCallback` slices under a hard cap, so inspecting a large cache never blocks input. The attached-vs-detached benchmark is published honestly: about 1.9 µs of main thread per cache event (~2 µs per mutation, roughly 0.2% of one core at 1 000 events/s), event-free paths within +1%, and the detached run matching baseline inside its own spread.", href: "#panel", more: "React Panel", commits: ["dfc3b9f", "83c07c3", "b7a33ae", "a8a2ab8", "71e3d45"] },
    { kind: "testing", title: "Real-browser suite, CI-enforced privacy", desc: "A new `tests/browser` workspace drives the real panel in real browsers: render, every one of the twelve actions, production auto-disable in a genuine PROD build, and a two-tab suite that proves `hello`/`bye`/`tab-state`, the `maxTabs` cap, targeted actions and HLC stale-drop — 66 tests green in Chromium, Firefox and WebKit, the SSR subset in all three. Privacy moved from review to enforcement: a grep gate fails the build on any `console.*` raw value, any network call and any eval sink in the devtools packages, backed by 12 gate tests and a threat model cross-linked from the security assessment.", href: "#repo", more: "Repo & Development", commits: ["d49f7a4", "22eb096", "5f2d5a8", "9c16e87"] },
    { kind: "new", title: "New package: `@blaze-cache/devtools-react`", desc: "The in-app panel plus the headless `useDevtools()` hook that feeds it — both inert until a cache is attached. The hook returns `{ caches, selected, snapshot, events, actions, attach, detach, commit, loadMore }` so an app can build its own UI; `<DevtoolsPanel cache={cache} />` gives you the built one: a cache selector, overview cards, a filtered live event feed, an entry table with TTL countdown, tags and a value inspector, and a persistence tab with flush, hydrate and rotate. Destructive actions confirm first, a production build renders nothing unless `enabled: true` says otherwise, and a declarative shortcut (`'mod+shift+k'`) toggles it in development. All seven Vite examples wire it behind a dev-only flag, and `pnpm dev:devtools` runs a dedicated playground.", href: "#panel", more: "React Panel", commits: ["687ba93", "e650770", "1a495b9"] },
    { kind: "new", title: "Mutation actions, attributed to the tab", desc: "`@blaze-cache/devtools` gains a headless action layer with no UI attached: `get`/`peek`/`summary` plus `set` (JSON or text, with TTL and tags), `delete`, `clear`, `invalidateTags`, `prune`, `touch`, `resetStats`, `flush`, `hydrate` and `rotate`. Every action runs through the same internal path as a local mutation and carries this tab's `clientId`, so 0.4.0's multi-tab sync broadcasts a panel edit exactly like an application write. Reads never move the counters, persistence actions reject with one clear error when the cache has no persistence, and the store's `commit()` applies the mutation, flushes pending writes, then refreshes — a fresh edit is never rendered from a stale page.", href: "#panel", more: "React Panel", commits: ["e76bd55", "d2eda7e"] },
    { kind: "new", title: "IndexedDB schema v2: paged on-disk queries", desc: "`scan(filter, { cursor, limit })` joins `CachePersistence` as an optional method, so custom adapters keep working unchanged. It walks cursors over the new `tags` (multiEntry) and `expiresAt` indexes and returns metadata rows only — no `getAll()`, no structured-cloned value, because payloads moved out-of-line into a companion `values` store. v1 rows migrate eagerly inside `onupgradeneeded` (cursor-based and abortable), a namespace written by a newer schema resets loudly instead of being misread, and a database written at a newer version opens without a VersionError. The panel's entry table reads `scan()` pages — a 100k-entry cache never becomes a 100k-row array in the UI — with a bounded `entries()` snapshot as the fallback for adapters that lack it.", href: "#panel", more: "React Panel", commits: ["b151991"] },
    { kind: "testing", title: "Real-IDB benchmark harness", desc: "`benchmarks/browser` gained real-IndexedDB flush and hydration scenarios measured through the actual browser storage, labelled beside the in-memory rows so the two are never conflated, plus a `--idb` CLI mode (`pnpm bench:browser -- --idb`) to run them alone. 0.5.0-beta.4 published the numbers with hardware, adapter and spread.", href: "#benchmarks", more: "Benchmarks", commits: ["b669103"] },
    { kind: "new", title: "New package: `@blaze-cache/devtools`", desc: "Zero-cost-by-default observability. `attach(cache, { label? })` returns a handle with `detach`, `list` and `dispose`; the registry listens on wildcard events through a weak reference and `dispose()` removes every listener, so the drop log switches back off. Snapshots are built on demand — never on the hot path — with `maxEntries` / `maxValueBytes` caps and explicit truncation markers, values are cloned-or-described through a safe summarizer (`BigInt`, cycles, nested secrets redacted), and a versioned `{ protocol: 1, tabId, cacheId, kind }` envelope carries snapshots, events and actions to any transport.", href: "#devtools", more: "Devtools", commits: ["06023b0", "869f81a", "bf61eda", "7819be6", "985cff8"] },
    { kind: "new", title: "Typed query API: `query()`, `queryKeys()`, `count()`", desc: "Paged lookups over prefix, tags, a TTL range or a key allow-list. `limit` is required, the opaque `cursor` resumes after the last key and survives that key's deletion, `includeValues` returns rows only alongside both `maxEntries` and `maxValueBytes` caps, `withTotal` adds a count pass, and `truncated` says when the caps cut a page short — so a consumer can never mistake a capped page for the end of the results. The wasm bindings expose the same query across the boundary.", href: "#query", more: "Typed Query API", commits: ["967419c", "b96387d", "a5dac81"] },
    { kind: "new", title: "Opt-in indexes, zero cost when off", desc: "`indexes: true` builds prefix, tag and TTL indexes and backfills them once. With indexes off the hot path pays nothing, and `query()` refuses to guess: without an indexed constraint it throws unless the filter explicitly opts into `fullScan: true`. Indexed pages seek to the first match and stop at the first extra one, and allocation tests pin both the off path (zero) and the on path (backfill + one page).", href: "#query", more: "Typed Query API", commits: ["36bb58b", "dcb54bb"] },
    { kind: "new", title: "`@blaze-cache/core/shared` — the wasm-free contract subpath", desc: "A server-safe subpath with no wasm import: the redaction patterns, the frozen duck-typed `BlazeRecord` guard and the `<binding>:<feature>` kind convention. Every transport and the devtools summarizer import the contract from one place, so the shape can never drift between them.", href: "#shared", more: "Shared Contract", commits: ["5f3e1dd", "157c225"] },
    { kind: "new", title: "`invalidate` events now carry `tags`", desc: "The `invalidate` event and `CacheChange` gained a `tags` array alongside `keys`: listeners run after the entries are gone, so `tagsOf(key)` could not recover them after the fact. Additive — existing listeners keep working — and the only shape change in 0.5.0.", href: "#events", more: "Events", commits: ["967419c"] },
    { kind: "testing", title: "884 automated checks, all green", desc: "621 offline package and integration tests — among them the tiered suites (metadata-only hydrate, bounded working set, quota reclamation, cross-tab tombstones) plus the regression suites pinning the hostile-payload validation, the extend-only redaction and the cross-tab store lifecycle — plus 41 opt-in live network tests, 34 benchmark-suite checks, 67 Rust engine tests, 7 allocation tests (indexes both on and off), 4 doctests, 29 wasm-binding tests, the Playwright browser suite (including the three tiered cross-tab scenarios) and the 12-test privacy gate. The live suites hit real public APIs and stay opt-in; the same-runner A/B bench gate now scores the tiered hot path too.", href: "#repo", more: "Repo & Development", commits: ["1a495b9", "47682c5", "d49f7a4", "9f39d1a"] },
  ],
  nav: NAV_050,
  coreMethods: [...CORE_METHODS, ...INTROSPECTION.map((m) => ({ ...m, isNew: false })), ...SUBSCRIPTIONS.map((m) => ({ ...m, isNew: false })), ...STORAGE_METHODS.map((m) => ({ ...m, isNew: false })), ...QUERY_METHODS, ...TIERED_METHODS],
  commands: COMMANDS_040, examples: EXAMPLES_CURRENT, layout: LAYOUT_050,
};

// The 0.6.0 prerelease line: 0.5.0 plus Stages 1–5 of the 0.6 roadmap — the framework-free
// binding runtime (@blaze-cache/integration-core: collision-free keys, the tag hierarchy,
// the shared subscription multiplexer, the server-safe snapshot bridge and the ten-case
// conformance harness) and the seven bindings built on it (@blaze-cache/react: BlazeProvider,
// the value/query/async hooks and the imperative verbs; @blaze-cache/next: the App Router
// provider, hydration gate and tagged fetch; @blaze-cache/vue: the plugin and the shallowRef
// composables; @blaze-cache/pinia: per-store persistence; @blaze-cache/svelte: context,
// readable stores and the $state.raw runes path; @blaze-cache/sveltekit: browser-only init,
// the per-request server facade and the layout hand-off; @blaze-cache/solid: the client-only
// provider and the signal-backed value, query and async accessors).
// Served on /beta (alias /rc) under npm's `beta` dist-tag. Unlike the 0.5 line — where every
// beta republished the whole workspace — beta.5 moves the whole 0.6 line (integration-core,
// react, next, vue, pinia, svelte, sveltekit and the new solid) while the nine existing
// packages and the Cargo workspace stay frozen at 0.5.0, so their cards install untagged
// (npm's `latest`) and only the 0.6 line carries @beta below. It renders the whole 0.5.0
// page — nothing the stable route documents was removed — plus the eight sections 0.6 adds.
// beta.5 is the feature freeze: nothing new lands before 0.6.0-rc.1.
const BETA_RELEASE: Release = {
  id: "beta", version: "0.6.0-beta.5", badge: "v0.6.0-beta.5", legacy: false, prerelease: true, isNew: false, installTag: "@beta",
  metaDescription: "Blaze Cache 0.6.0-beta.5 prerelease documentation: @blaze-cache/integration-core, the framework-free binding runtime (collision-free keys, a tag hierarchy, one shared subscription multiplexer, the server-safe snapshot bridge and a ten-case conformance harness), @blaze-cache/react, @blaze-cache/next — the App Router provider with a server→client snapshot bridge, a hydration-ready gate and withBlazeFetch stamping the next:route tag hierarchy — @blaze-cache/vue, the app plugin with shallowRef composables, @blaze-cache/pinia, per-store persistence through the shared multiplexer, @blaze-cache/svelte, the Svelte binding with readable stores and a $state.raw runes path, @blaze-cache/sveltekit, the SvelteKit SSR wiring: browser-only cache init in hooks.client.ts, a per-request server cache over the load snapshot and the layout context hand-off, and @blaze-cache/solid, the client-only Solid binding with a signal-backed provider and value, query and async accessors — on top of the 0.5.0 line with devtools, the typed query API and tiered offline storage — powered by Rust and WebAssembly.",
  tests: { total: 1214, detail: "953 package/integration · 41 live network (opt-in) · 28 benchmark-suite checks · 67 Rust engine · 7 allocation · 4 doctests · 29 wasm · 73 browser · 12 privacy gate" },
  packages: [
    // The nine existing packages are frozen at 0.5.0 for this release: their @beta
    // dist-tags still point at the 0.5 betas, so they install untagged (tag: "").
    { pkg: "@blaze-cache/core", note: "Cache engine (Wasm + TS bindings)", peers: "None", tag: "" },
    { pkg: "@blaze-cache/devtools", note: "Read-only observability: registry, snapshots, actions, event feed", peers: "None", tag: "" },
    { pkg: "@blaze-cache/devtools-react", note: "React panel + headless useDevtools() hook", peers: "react >= 18, react-dom >= 18", tag: "" },
    { pkg: "@blaze-cache/axios", note: "Axios HTTP adapter", peers: "axios >= 1.7.0", tag: "" },
    { pkg: "@blaze-cache/fetch", note: "Drop-in fetch() with HTTP caching", peers: "None", tag: "" },
    { pkg: "@blaze-cache/ky", note: "ky HTTP adapter (ky v1 & v2)", peers: "ky >= 1.14 || 2", tag: "" },
    { pkg: "@blaze-cache/ofetch", note: "ofetch / $fetch HTTP adapter (Nuxt & Nitro)", peers: "ofetch >= 1.0", tag: "" },
    { pkg: "@blaze-cache/react-query", note: "TanStack Query v5 integration", peers: "@tanstack/react-query >= 5.0.0", tag: "" },
    { pkg: "@blaze-cache/swr", note: "SWR persist + hook", peers: "swr >= 2", tag: "" },
    // The eight packages this prerelease publishes — no `tag` field, so they inherit @beta.
    { pkg: "@blaze-cache/integration-core", note: "Binding runtime: keys, tags, multiplexer, snapshot bridge, conformance suite", peers: "@blaze-cache/core" },
    { pkg: "@blaze-cache/react", note: "React provider, value/query/async hooks and imperative verbs", peers: "react >= 18.2, @blaze-cache/integration-core" },
    { pkg: "@blaze-cache/next", note: "Next.js App Router provider, hydration gate and tagged fetch", peers: "next >= 14.2, react >= 18.2, @blaze-cache/integration-core, @blaze-cache/react" },
    { pkg: "@blaze-cache/vue", note: "App plugin injecting the cache, shallowRef composables for value, query and tags", peers: "vue >= 3.5, @blaze-cache/integration-core" },
    { pkg: "@blaze-cache/pinia", note: "Store plugin persisting declared stores both ways through the shared multiplexer", peers: "vue >= 3.5, pinia >= 2, @blaze-cache/integration-core, @blaze-cache/vue" },
    { pkg: "@blaze-cache/svelte", note: "Svelte context, readable stores and a $state.raw runes path over the shared multiplexer", peers: "svelte >= 4.2, @blaze-cache/integration-core" },
    { pkg: "@blaze-cache/sveltekit", note: "Browser-only cache init, per-request SSR facade and the layout context hand-off", peers: "svelte >= 5, @blaze-cache/svelte, @blaze-cache/integration-core" },
    { pkg: "@blaze-cache/solid", note: "Client-only provider with signal-backed value, query and async accessors", peers: "solid-js ^1.9, @blaze-cache/integration-core" },
  ],
  quickStart: [
    "# core is the only package you must install (0.5.0 — unchanged in this prerelease)", "npm install @blaze-cache/core", "",
    "# optional: read-only observability for the cache",
    "npm install @blaze-cache/devtools",
    "# optional: the in-app React panel + headless hook (needs react, react-dom)",
    "npm install @blaze-cache/devtools-react", "",
    "# the 0.6.0 beta line — the binding runtime and the React, Next.js, Vue, Pinia, Svelte, SvelteKit and Solid bindings",
    "npm install @blaze-cache/integration-core@beta",
    "npm install @blaze-cache/react@beta",
    "npm install @blaze-cache/next@beta",
    "npm install @blaze-cache/vue@beta",
    "npm install @blaze-cache/pinia@beta",
    "npm install @blaze-cache/svelte@beta",
    "npm install @blaze-cache/sveltekit@beta",
    "npm install @blaze-cache/solid@beta", "",
    "# then only the integrations you use (0.5.0 — unchanged in this prerelease)",
    "npm install @blaze-cache/axios",
    "npm install @blaze-cache/fetch",
    "npm install @blaze-cache/ky",
    "npm install @blaze-cache/ofetch",
    "npm install @blaze-cache/react-query",
    "npm install @blaze-cache/swr", "",
    "# peers — only for the adapters above", "npm install axios", "npm install ky", "npm install ofetch", "npm install @tanstack/react-query", "",
    "# optional: SWR config", "npm install swr",
  ],
  whatsNew: [
    { kind: "new", title: "New package: `@blaze-cache/solid`", desc: "The Solid binding — and the one binding with **no server half**. Every public entry point checks `isServer` from `solid-js/web` *first*, before a subscription, a signal or a cache read, and throws an explained error during a server render instead of half-working: `renderToString()` with this binding is not supported by contract, SolidStart is a 0.7.0 target, and Solid 2.x is out of scope because 2.0 dropped `solid-js/web` — the module the guard reads. **`BlazeProvider`** takes a ready-made cache (there is no async factory form: a cache that resolves later has no Suspense to wait in) with one `onError` sink for every failure beneath it. **`createBlazeValue<V>(key)` → `Accessor<V | undefined>`** holds the cache's *live reference* — Solid signals compare by identity, so there is nothing to clone or proxy; the seed reads through the restored-snapshot overlay and every later read is a `peek`, so none of it moves the hit rate or influences eviction. **`createBlazeQuery<V>(filter)` → a live page accessor** with `loadMore()`/`refresh()` (last-key cursors): the filter may be a plain object or an accessor — `() => ({ prefix, limit: pageSize() })` — and the filter's *content* is the subscription identity, so a fresh but equivalent object never resubscribes; reactive queries require `indexes: true` and throw core's setup error naming it otherwise, and tiered mode goes through `queryAsync()`. **`createBlazeAsyncValue<V>(key, { load })` → `BlazeAsyncState<V>`** — `pending`/`ready`/`error` with `stale` built in (a value dropped to stay in capacity keeps its `value` and sets `stale: true`, renderable; an invalidation drops to `pending`), state shared per (cache, key) with one holder, one loader and one in-flight request, `load` defaulting to `cache.getAsync`, and no `suspense` option — branch on `status`, because Solid's `<Suspense>` pairs with `createResource`. Every accessor registers `onCleanup` with its owner, so tearing it down releases its view and the last one detaches the shared multiplexer listener. The `examples/solid` demo (Vite, port 5182) reads side by side with the React example: a paged `todos:` query whose getter filter changes the subscription's content live, a `same object` badge exactly while `cache.peek(key) === value()`, an async profile card behind a fake-API loader, and imperative verbs called straight on the context's cache.", href: "#solid", more: "Solid Binding", commits: ["746930f", "51cc81d", "2a44eca", "4eb904f", "d024fce", "26bf839"] },
    { kind: "testing", title: "The Solid gate set: conformance twice, a server guard tested for real, and a size budget", desc: "The shared ten-case conformance suite runs on the Solid adapter **10/10 with zero skips** — twice on one cache, leaving the cache and the multiplexer exactly as found — beside **18 tests** in the package covering value/query/async behaviour (converge-on-subscribe, cursor discipline), package shape (one entry point, peer/dependency split, no wasm, IndexedDB or DOM in any shipped module, `@blaze-cache/core` never reached) and `expect-type` contracts under **both** `bundler` and `node16` resolution. The server guard is proven the only way it can be: a child process spawned *without* `--conditions=browser`, so `solid-js/web` resolves to its server build and `isServer` is `true` — the one condition the browser-mode suite cannot create from inside itself. `@blaze-cache/solid` measures **1.45 kB** gzipped → a **1.7 kB** size-limit budget with peers externalized, and the duplicate-instance gate now walks `examples/` as well as `packages/` with `@blaze-cache/solid` guarded — an example pinned to a released copy would otherwise quietly test the registry build instead of the workspace. CI gains a **`solid 1.9 matrix`** job pinning *exact* `solid-js@1.9.0` (a caret would resolve to the same 1.9.x the workspace installs, defeating the leg), and a `parse5` override to the patched `8.1.1` keeps `pnpm audit --audit-level high` clean: `vite-plugin-solid`'s babel chain caps at `^7.1.2` and GHSA-wp8c-jm64-5g84 has no 7.x fix, so the workspace forces the fixed line — the version `jsdom` already resolves.", href: "#solid", more: "Solid Binding", commits: ["6a6ab4f", "01015d8", "7916dbe", "13a826c", "3029c65", "dc99378", "d216de5"] },
    { kind: "new", title: "New package: `@blaze-cache/svelte`", desc: "The Svelte binding, two ways to read the cache. The store path (Svelte 4 and 5): `setBlazeContext(cache)` in the root component, `getBlazeContext()` to read it back, and `blazeStore(key)` as a `readable` over `subscribeValue` — the live reference by identity, never cloned or proxied, with unmounting the unsubscription; `blazeQueryStore` pages a live query (`nextCursor`/`loadMore()`/`refresh()`, last-key cursors, requires `indexes: true` and throws core's setup error naming the option, tiered mode through `queryAsync()`). The runes path behind `/runes` (Svelte ≥ 5.7): `blazeValue(key)` bridged through `createSubscriber` and held in **`$state.raw`** — identity enforced by the state kind, never plain `$state` (which deep-proxies), with the conformance run in runes mode carrying the identity assertion so a regression fails CI. No wasm, no IndexedDB, no DOM at import time.", href: "#svelte", more: "Svelte Binding", commits: ["9a2ead0", "e515b26", "6e801c4"] },
    { kind: "new", title: "New package: `@blaze-cache/sveltekit`", desc: "SvelteKit SSR wiring, three pieces. **`createBlazeKitCache({ browser, ...options })`** resolves `undefined` *before* the single dynamic `import('@blaze-cache/core')`, so `hooks.client.ts` can call it at module scope and the server never reaches wasm. **`BlazeKitServerCache`** is the per-request `BlazeCache`-shaped facade over the `load` snapshot: one per SSR render, no module singleton, so concurrent requests share nothing; its query path mirrors core exactly (ascending keys, last-key cursors, tags, `ttlRange`, `where` guards, `includeValues` caps) and writes stay local to the render. **`setBlazeKitContext({ browser, cache, snapshot })`** does both halves in one call: the browser stages the snapshot insert-if-absent beside the real cache and installs it into Svelte's context, the server installs the facade over the same records; the returned `restore()` re-stages on client-side navigations (idempotent), and a `browser: true` call without a cache throws at initialisation, naming the fix. The snapshot itself travels through SvelteKit's `data`, built server-side by `makeSnapshotFromRecords` from the shared bridge.", href: "#sveltekit", more: "SvelteKit Binding", commits: ["1272e63", "30fd095", "1d782d8", "ca6e202"] },
    { kind: "testing", title: "The SvelteKit example: SSR parity and a server-bundle gate", desc: "`examples/sveltekit` ships on **SvelteKit 3**: the kit 2 line carries five npm advisories — including a high-severity DoS with no 2.x fix — so `pnpm audit` is clean only after the jump (config moves into the `sveltekit({...})` plugin, `$app/environment` → `$app/env`, `$lib` → `#lib`, and `ssr.noExternal` pins the workspace packages back into the SSR bundle that Vite 8 would otherwise externalise). The build runs `vite build` and then `scripts/check-server-bundle.mjs`, which walks the *built* server graph following relative and `@blaze-cache/*` edges and fails on `blaze_cache_wasm`, any `indexedDB`, or a static import outside `integration-core/snapshot` + `core/shared`; comments are stripped first (kit 3 keeps doc comments full of import-shaped examples) and the check is non-vacuous (the walk must visit files and the `[blaze-cache]` markers must be present). A Playwright suite runs against the adapter-node `node build`: the gate flips `['false','true']` exactly once, the seeded list never changes between the server paint and the first client pass, no hydration warnings or page errors, and the snapshot's records are staged (`readRestored`) while `cache.has` stays `false` — reading never writes.", href: "#sveltekit", more: "SvelteKit Binding", commits: ["9827424", "4d285e3", "d656464", "6f2eb49", "11b806a"] },
    { kind: "new", title: "New package: `@blaze-cache/vue`", desc: "The Vue binding: a plugin that injects the cache, and `shallowRef` composables over the shared subscription multiplexer. `createBlazePlugin(cacheOrOptions)` → `app.use(...)` injects the cache (or creates one from options) and hands back `ready` to await before `mount()`; **`useBlaze()`** reads it back — generically typed, never nullable, with named errors for 'no plugin above', 'creation failed' and 'still creating'. Cleanup runs through `getCurrentScope()`/`onScopeDispose`: unmounting the component *is* the unsubscription, and the shared wildcard listener is removed when the last scope disposes. Every reactive read is a `shallowRef` over the cache's live reference, so `useBlazeValue(key)` never deep-proxies a cached object, `useBlazeQuery(filter)` returns paged items plus `nextCursor`/`loadMore`/`refresh` (reactive queries require `indexes: true` and throw core's setup error naming the option; pass a getter when the filter depends on reactive state), `useBlazeTag(tag)` recomputes exactly when the tag's membership changes, and `trigger()` wraps `triggerRef` as the explicit escape hatch for in-place mutation. No wasm, no IndexedDB, no DOM at import time.", href: "#vue", more: "Vue Binding", commits: ["df0c930"] },
    { kind: "new", title: "New package: `@blaze-cache/pinia`", desc: "Pinia persistence — a store plugin that writes selected stores through the shared multiplexer, so the page still holds exactly one wildcard listener per cache. Declare per store: **`blaze: { key, ttlMs, tags, pick }`** (`blaze: {}` is a complete configuration). Store → cache runs on any change to the picked state through `$subscribe` with `detached: true` and a sync flush; cache → store patches the store back but **never over an edit in progress**; a store that never declares `blaze` is untouched — no listener, no key, no write. The restore contract is the hydration guard: hydration runs *before either direction is wired up* via `$patch`, so a restore neither re-writes storage nor reaches another tab, and afterwards insert-if-absent, a local edit wins and absence always clears keep the two directions from fighting. Keys are `pinia:<store>$<id>`, tags run `framework` → `pinia` → `pinia:<store>`, and `purgeBlazePinia(cache, storeId?)` purges one store or every record this plugin wrote, segment by segment. Cleanup is tied to the store's own effect scope — `$dispose` is the unsubscription, because stores outlive components.", href: "#pinia", more: "Pinia Binding", commits: ["df0c930"] },
    { kind: "testing", title: "The `pinia 2` matrix exercises the whole peer range", desc: "`@blaze-cache/pinia` declares `pinia ^2 || ^3`, and a peer range nobody runs is a claim, not a test: the new `pinia 2 matrix` CI job (like `react 18 matrix`) re-pins `pinia@^2` in the binding's workspace and re-runs the whole suite, so the lower major is exercised on every PR — `vue-demi`'s postinstall build is approved in `pnpm-workspace.yaml` for it, and the leg was verified locally against pinia 2.3.1 before the job was written. The duplicate-instance guard now walks `@blaze-cache/vue` as well: one realpath in every binding graph, pinia's included, so a second copy can never fork the `Symbol.for('blaze-cache.vue')` injection key or the shared listener registries.", href: "#pinia", more: "Pinia Binding", commits: ["df0c930", "f51ad28"] },
    { kind: "new", title: "New package: `@blaze-cache/next`", desc: "The App Router binding. `<BlazeCacheProvider initialSnapshot={...}>` takes the server's plain records and renders the subtree over a **snapshot window**: during SSR and the first client pass reads answer from the restored overlay, writes are queued and replayed onto the real cache, and the wasm-backed cache itself is only created in an effect, on the client, through a dynamic import. `useBlazeHydrated()` stays `false` until the snapshot restore *and* the IndexedDB hydrate have been applied and reconciled (and the queued writes replayed) — so the server HTML and the first client pass are identical, and the gate opens exactly once. `withBlazeFetch(cache, { route })` is `@blaze-cache/fetch` stamping `framework → next → next:route → next:route:<route>` on every stored response: `cache.invalidateTags('next:route')` behaves like a client-side `revalidateTag`, and a caller's own tags are appended to the hierarchy, never substituted for it. The root entry is server-safe (`'use client'` per file, no static core import); `./fetch` is the only wasm-reaching subpath, which is why it is separate.", href: "#next", more: "Next.js Binding", commits: ["c5c5f2e"] },
    { kind: "testing", title: "Release gates: size budgets and one copy per graph", desc: "Two gates every future PR now runs. `.size-limit.js` budgets all 22 shipped entry points by gzip size — the Vue binding at 1.7 kB, the Pinia binding at 1.1 kB, the Svelte binding at 1.2 kB with its runes entry at 500 B, and the SvelteKit wiring at 1.9 kB among them — each section externalizing its workspace siblings and runtime peers so it measures that package's own code, with every limit set at the measured line's baseline × 1.15. And `scripts/check-duplicate-instances.mjs` walks `pnpm ls --depth Infinity --json` across the workspace: `@blaze-cache/integration-core`, `@blaze-cache/react`, `@blaze-cache/vue` and `@blaze-cache/svelte` must each resolve to exactly one realpath — the workspace package — in every binding graph, and a binding that declares one but resolves none fails too, so the check can never pass vacuously. A second copy diverges the Symbol-guarded listener registries, React contexts, the Vue injection key and the Svelte context key silently; now it fails CI before anyone installs the package.", href: "#integration", more: "Integration Core", commits: ["c5c5f2e", "df0c930", "e4b8f26", "e5e4b51"] },
    { kind: "testing", title: "An SSR parity harness for the Next example", desc: "`examples/next` runs a real App Router production build and then a Playwright parity suite: the raw server HTML is captured first, the hydration gate must start `false` in it and flip exactly once, the seeded list must end up identical to what the server sent, and React must log no hydration mismatch (minified error codes included) while no exception escapes. A build-time check walks the server's eager module graph and fails if any of it references `@blaze-cache/core`'s wasm-backed root or carries the wasm binary's marker — the example itself reaches the server side only through `@blaze-cache/integration-core/snapshot`, and loads `withBlazeFetch` behind `next/dynamic({ ssr: false })`.", href: "#next", more: "Next.js Binding", commits: ["c5c5f2e"] },
    { kind: "new", title: "New package: `@blaze-cache/integration-core`", desc: "The framework-free runtime every binding shares — install it as your binding's peer, or directly when you want the snapshot bridge and the conformance suite. `resolveKey()` escapes its parts, so `['a:b', 'c']` can never collide with `['a', 'b', 'c']`; `makeTag()` builds a path (`react:next:route`) that `purgeKind()` sweeps without ever escaping its own branch. `subscribeValue` / `subscribeTag` / `subscribeQuery` / `subscribeAsyncValue` are views over **one** refcounted wildcard listener held in a `WeakMap` keyed by the cache: three providers, five hooks and a devtools panel pay for one listener, a synchronous burst throttles into a single microtask, a listener that observed no change receives the previous object (so `useSyncExternalStore` bails out), a throwing listener is reported through `onError` without breaking its peers, and the last unsubscribe removes the cache's wildcard listener entirely. Importing the package registers `Symbol.for('blaze-cache.integration-core')` with its version, so a second, differing copy throws at import instead of silently diverging registries.", href: "#integration", more: "Integration Core", commits: ["9aac371", "97faf6a", "4680fd0", "8cb123b"] },
    { kind: "new", title: "Snapshot bridge: server data without a flicker", desc: "`@blaze-cache/integration-core/snapshot` carries data from a server render to the client with no cache on the server: `makeSnapshotFromRecords()` turns plain rows into a versioned snapshot (no wasm, no IndexedDB, no DOM), `stringifySnapshot()` escapes `</`, `<!--`, U+2028 and U+2029 after `JSON.stringify` so it embeds as `application/json` — never inline JS — and the client's `restoreSnapshot()` stages the records in an overlay held *beside* the cache: insert-if-absent, never a persistence write, never a multi-tab publish, so newer IndexedDB data wins with no clock comparison. `readThrough()` answers cache-first, restored second; `readRestored()` exposes the overlay. Redaction is deny-unless-allow-listed on top of `REDACT_KEY_PATTERNS`, and an unknown snapshot schema degrades to 'no snapshot' on both sides instead of throwing.", href: "#integration", more: "Integration Core", commits: ["95c1c6a"] },
    { kind: "new", title: "New package: `@blaze-cache/react`", desc: "The cache as your data layer — not a wrapper around TanStack Query or SWR, which keep their own bindings. `<BlazeProvider cache={cache}>` supplies the cache through context (or a `createCache` factory with a `fallback`), with one `onError` sink for every failure beneath it and no wasm at module scope. `useBlazeValue<V>(key)` reads the live reference so `Object.is` bails out of re-renders, subscribes through `peek` so StrictMode's double render cannot move the hit rate, and passes an explicit `getServerSnapshot` that reads the *restored* overlay — the server's render and the client's hydration pass agree, with no mismatch and no post-hydration flicker; `useBlazePeek` is the same read without subscribing. `useBlazeQueryState` re-runs a cursor-paged query on every mutation through the shared multiplexer (`loadMore()` shows the next page, `refresh()` restarts at page one) and throws a setup error naming `indexes: true` instead of silently full-scanning; in tiered mode it calls `queryAsync()` instead. `useBlazeAsyncValue` returns `BlazeAsyncState<V>` — the type is re-exported, so a consumer never imports the peer just to name it — with an opt-in Suspense path that uses no `use()`, so React 18 and 19 behave identically. `useBlazeSet` / `useBlazeInvalidate` / `useBlazeFlush` are the imperative verbs, failures reported to `onError` rather than thrown inside a handler.", href: "#react", more: "React Binding", commits: ["d1a7e38", "37b3aff", "89f7ad4", "f64d767", "39e1c76"] },
    { kind: "testing", title: "One conformance suite keeps every binding honest", desc: "`runConformanceSuite()` from `@blaze-cache/integration-core/testing` takes a ~50-line adapter per binding and runs the same ten cases — identity, zero-listeners, throttling, purge-scope, error-isolation, snapshot-skew, async-state, evict-vs-invalidate, devtools-coexistence and multiplexer-refcount — each cleaning up after itself, so a run leaves the cache and the multiplexer exactly as it found them. The React adapter passes **10/10** with zero skips, and so do Next's, Vue's, Pinia's and Svelte's two runs (the store path and runes mode, the latter asserting identity under `$state.raw` so a refactor to plain `$state` fails CI) — six bindings on one suite, each cleaning up after itself: StrictMode's double mount and concurrent-transition/Suspense retries leave **zero listeners**, Vue's scope disposal, Pinia's `$dispose` and Svelte's unmount remove exactly what they added, and `expect-type` cases pin the hook generics under `moduleResolution: bundler` *and* `node16`, with both tarballs smoke-tested against the registry's `@blaze-cache/core@0.5.0`. A regression in teardown now fails one suite instead of every binding maintaining its own copy of it.", href: "#integration", more: "Integration Core", commits: ["9a2c150", "9d6d978", "df0c930", "6e801c4"] },
    { kind: "testing", title: "1214 automated checks, all green", desc: "953 offline package and integration tests — among them the binding runtime's 108, the React binding's 41, the Next binding's 51, the Vue binding's 31, the Pinia binding's 28, the Svelte binding's 28 (store path and runes), the SvelteKit binding's 27 (2 SSR + 25 browser) and the Solid binding's 18 — plus 41 opt-in live network tests, 28 benchmark-suite checks, 67 Rust engine tests, 7 allocation tests, 4 doctests, 29 wasm-binding tests, the 73-test Playwright browser matrix (devtools across Chromium, Firefox and WebKit, plus the Next and SvelteKit examples' SSR-parity suites in Chromium) and the 12-test privacy gate. The React binding runs on React 19.3.1 in the workspace and on React 18.3.1 in the `react 18 matrix` CI job; the Pinia binding runs on pinia 3 in the workspace and on pinia 2.3.1 in the `pinia 2 matrix` job; the Svelte binding runs on Svelte 5 in the workspace and on Svelte 4.2 in the `svelte 4 matrix` job; the Solid binding runs on solid-js 1.9.x in the workspace and on exact 1.9.0 in the `solid 1.9 matrix` job; `cargo fmt`/`clippy`/`test`, wasm-pack tests, the same-runner `bench:ci` gate and both audits are green on the tagged tree. The live suites hit real public APIs and stay opt-in.", href: "#repo", more: "Repo & Development", commits: ["375e20f", "c5c5f2e", "df0c930", "6952ac8"] },
  ],
  nav: NAV_BETA,
  coreMethods: [...CORE_METHODS, ...INTROSPECTION.map((m) => ({ ...m, isNew: false })), ...SUBSCRIPTIONS.map((m) => ({ ...m, isNew: false })), ...STORAGE_METHODS.map((m) => ({ ...m, isNew: false })), ...QUERY_METHODS, ...TIERED_METHODS],
  commands: COMMANDS_040, examples: EXAMPLES_060, layout: LAYOUT_060,
};

// The 0.3.0 line, archived at /0.3.0 after 0.4.0 became current. Kept as it
// shipped: untagged installs, the 0.3 What's New set and no 0.4-only sections.
const OLDER_RELEASE: Release = {
  id: "older", version: "0.3.0", badge: "v0.3.0", legacy: false, prerelease: false, isNew: false, installTag: "",
  metaDescription: "A full-featured client-side cache for the browser: TTL, tags, SIEVE eviction, and IndexedDB persistence, powered by Rust and WebAssembly. Synchronous reads, a drop-in fetch() replacement, axios, ky and SWR adapters, and TanStack Query integration.",
  tests: { total: 350, detail: "286 JS · 43 Rust engine · 4 doctests · 17 wasm" },
  packages: [
    { pkg: "@blaze-cache/core", note: "Cache engine (Wasm + TS bindings)", peers: "None" },
    { pkg: "@blaze-cache/axios", note: "Axios HTTP adapter", peers: "axios >= 1.7.0" },
    { pkg: "@blaze-cache/fetch", note: "Drop-in fetch() with HTTP caching", peers: "None" },
    { pkg: "@blaze-cache/ky", note: "ky HTTP adapter (ky v1 & v2)", peers: "ky >= 1.14 || 2" },
    { pkg: "@blaze-cache/react-query", note: "TanStack Query v5 integration", peers: "@tanstack/react-query >= 5.0.0" },
    { pkg: "@blaze-cache/swr", note: "SWR persist + hook", peers: "swr >= 2" },
  ],
  quickStart: [
    "# core is the only package you must install", "npm install @blaze-cache/core", "",
    "# then only the integrations you use",
    "npm install @blaze-cache/axios",
    "npm install @blaze-cache/fetch",
    "npm install @blaze-cache/ky",
    "npm install @blaze-cache/react-query",
    "npm install @blaze-cache/swr", "",
    "# peers — only for the adapters above", "npm install axios", "npm install ky", "npm install @tanstack/react-query", "",
    "# optional: SWR config", "npm install swr",
  ],
  whatsNew: [
    { kind: "perf", title: "The hot path stops paying for key encoding", desc: "Keys are pre-encoded into wasm memory once per distinct key and handed to the core by pointer, so a read no longer pays `passStringToWasm0`'s per-call malloc + copy + free; a delete hashes its key once instead of twice, an overwrite allocates no key at all, and the event bus short-circuits when nothing is subscribed. In the framework cache-store benchmark (50,000 × 1KB entries) warm reads dropped 21%, misses 54%, writes 26% and deletes 23%.", href: "#core", more: "Core API", commits: ["bdbbd9f", "421aa1c", "7306899", "aff2b32"] },
    { kind: "fixed", title: "ky: the caller's MISS body stays readable", desc: "ky cancels the response an `afterResponse` hook replaces, and the MISS marker rebuild wrapped around that very body — on undici, where headers are immutable, the rebuilt response reached the caller holding an already-consumed stream (`Body is unusable`). The body is now buffered and the rebuild wraps the copy; the store tee was never affected.", href: "#ky", more: "Ky Adapter", commits: ["19346f6", "b8318e7"] },
    { kind: "testing", title: "Live suites against the real GitHub API", desc: "The ky, react-query and swr adapters plus the shared integration package now ship opt-in live tests that run the cache against api.github.com — 28 network tests on top of the offline matrix, started with `pnpm test:live`. The CI live job lists every suite, and the script builds core's dist first so a fresh clone just works.", href: "#repo", more: "Repo & Development", commits: ["ee6b193", "cbe2ac0", "5699592", "28f17f6", "db6de4a", "e9bb985"] },
    { kind: "perf", title: "TTL-free caches skip the clock in bulk reads too", desc: "`entries()`, `keys()`, `keysWithTag()` and `prune()` now share the fast path `get`/`set` already had: with no entry carrying a deadline, the monotonic clock — a `performance.now()` boundary crossing per call on wasm — is never touched. The drop log's soft cap also became a true `O(1)` `VecDeque` pop instead of a scan.", href: "#core", more: "Core API", commits: ["c00f8dd", "291cd37"] },
    { kind: "fixed", title: "setMany clamps malformed tag offsets instead of trapping", desc: "The batch writer's tag offsets arrive from JS, and a non-monotonic or out-of-range pair used to panic mid-slice and trap the whole wasm instance. Bad offsets now degrade to 'no tags for this entry' — every entry is still stored and readable, only its tags are dropped, matching how short arrays were already tolerated.", href: "#core", more: "Core API", commits: ["4dacced"] },
    { kind: "fixed", title: "Persistence that survives a failed flush", desc: "Keys that repeatedly fail to flush are dropped instead of poisoning the queue — everything else stays pending; a malformed IndexedDB body aborts its own transaction; `dispose()` tears down exactly once; and `flushDelayMs` / `maxRecords` are validated at construction.", href: "#core", more: "Core API", commits: ["96db988", "ab3b1a0", "be22f0e", "55d4f6a", "c29f479"] },
    { kind: "fixed", title: "Events can no longer be disturbed mid-flight", desc: "A listener removed while an emit is running never fires, and a pending `once()` listener can be cancelled before it trips — subscriber churn can no longer change what the other listeners observe.", href: "#events", more: "Events", commits: ["c5864bd", "a894135"] },
    { kind: "fixed", title: "Axios adapter correctness", desc: "Stream response bodies are never stored; `URLSearchParams`, `FormData` and `Map` params key correctly; the HIT/MISS marker is stripped from stored headers; replayed 4xx errors surface as `ERR_BAD_REQUEST`; and malformed `Cache-Control` directives are ignored rather than thrown.", href: "#axios", more: "Axios Adapter", commits: ["c14f541", "10ee46c", "9534676", "3eb20c4", "00d025b", "376158e"] },
    { kind: "fixed", title: "Fetch adapter aborts and parsing", desc: "Status `101` never lands in the null-body set, in-flight joiners honour their own abort, caller aborts stay out of the background revalidate, and malformed `Cache-Control` directives are ignored.", href: "#fetch", more: "Fetch Adapter", commits: ["3d1da0d", "68c228e", "391cd7c", "9143685", "b459222"] },
    { kind: "new", title: "New package: `@blaze-cache/ky`", desc: "The ky adapter joins the family — cache-backed requests for ky v1 and v2 with the same marker header, TTL and tag semantics, hardened in this cycle against `101` null-body responses and malformed `Cache-Control`.", href: "#ky", more: "Ky Adapter", commits: ["1fde5e7", "c1245bd", "075b095"] },
    { kind: "fixed", title: "React Query mirror stays isolated", desc: "Removal and purge touch only mirror records, helper tags and `ttl` survive a refetch, and non-infinite data is never seeded into the mirror.", href: "#rq", more: "React Query", commits: ["9163acb", "9680723", "3e2b830", "3a72825", "8b86546"] },
    { kind: "fixed", title: "SWR per-call stamps win", desc: "A per-call `ttlMs` / `tags` now beats the provider config instead of losing to it — the options you pass at the call site are the ones that stick.", href: "#swr", more: "SWR", commits: ["4a80fd2", "757cbb4"] },
    { kind: "testing", title: "Twenty-five regression tests", desc: "Every fix above ships with a test: the offline matrix now runs 286 TypeScript tests across the workspace packages plus 64 Rust tests (43 engine, 4 doctests, 17 wasm bindings) — all green, none touching the network.", href: "#repo", more: "Repo & Development", commits: ["c29f479", "376158e", "b459222", "075b095", "8b86546", "757cbb4"] },
  ],
  nav: NAV_CURRENT,
  coreMethods: [...CORE_METHODS, ...INTROSPECTION.map((m) => ({ ...m, isNew: false }))],
  commands: COMMANDS_CURRENT, examples: EXAMPLES_CURRENT, layout: LAYOUT,
};


export const RELEASES: Record<ReleaseId, Release> = {
  beta: BETA_RELEASE,
  stable: CURRENT_RELEASE,
  previous: PREVIOUS_RELEASE,
  older: OLDER_RELEASE,
  legacy: {
    id: "legacy", version: "0.2.5", badge: "v0.2.5", legacy: true, prerelease: false, isNew: false, installTag: "",
    metaDescription: "Documentation for Blaze Cache 0.2.5, an archived release: TTLs, tags, SIEVE eviction, IndexedDB persistence, and the axios, fetch, TanStack Query and SWR integrations.",
    tests: { total: 175, detail: "119 JS · 41 Rust engine · 3 doctests · 12 wasm" },
    packages: [
      { pkg: "@blaze-cache/core", note: "Cache engine (Wasm + TS bindings)", peers: "None" },
      { pkg: "@blaze-cache/axios", note: "Axios HTTP adapter", peers: "axios >= 1.7.0" },
      { pkg: "@blaze-cache/fetch", note: "Drop-in fetch() with HTTP caching", peers: "None" },
      { pkg: "@blaze-cache/react-query", note: "TanStack Query v5 integration", peers: "@tanstack/react-query >= 5.0.0" },
      { pkg: "@blaze-cache/swr", note: "SWR persist + hook", peers: "swr >= 2" },
    ],
    quickStart: [
      "# core is the only package you must install", "npm install @blaze-cache/core", "",
      "# then only the integrations you use", "npm install @blaze-cache/axios", "npm install @blaze-cache/react-query", "npm install @blaze-cache/swr", "",
      "# peers — only for the adapters above", "npm install axios", "npm install @tanstack/react-query", "",
      "# optional: SWR config", "npm install swr",
    ],
    whatsNew: [
      { kind: "new", title: "New package: `@blaze-cache/swr`", desc: "SWR middleware + `useSWR` hook that paints instantly from the Blaze Cache and persists fetches with TTL, tags, and stale-while-revalidate semantics.", href: "#swr", more: "SWR Integration", commits: ["e38925f9ffb7c7a6e9b5cdd3be8f9c7b5a9e1d8f"] },
      { kind: "fixed", title: "Cross-integration conflict fixes", desc: "Six conflicts found during cross-integration testing were fixed: unfiltered purge helpers now scope to mirror records via shape (dataUpdatedAt), tag purges enumerate + filter by shape, axios never serves/deletes foreign values under a shared key, axios tags use the resolved URL, SWR seeds only its envelope, and react-query seeds only its own mirror records.", href: "#sharing", more: "Architecture", commits: ["aaec387c1a2b3d4e5f6g7h8i9j0k1l2m3n4o5p6q"] },
      { kind: "new", title: "New introspection reads on the core", desc: "`size()`, `capacity()`, `peek()`, `touch()`, `ttl()`, `getMany()`, `setMany()`, `hasMany()`, `deleteMany()`, `once()`, `off()` answer what the cache holds without disturbing it. These methods enable non-invasive reads and batch operations that cross the wasm boundary in a single call.", href: "#core", more: "Core API", commits: ["359967b456ad0993d1c870b4b949569e058d7ba8"] },
      { kind: "fixed", title: "A typed event system for everything the cache does", desc: "`cache.on('evict', ({ key, value }) => ...)` subscribes to one event with a payload typed to exactly that event; `cache.on(listener)` is a wildcard over all ten — `hit`, `miss`, `set`, `delete`, `clear`, `invalidate`, `prune`, `touch`, `evict`, `expire`. `once`, `off` and an unsubscribe handle from every call complete the API, and the legacy `CacheListener` form still works.", href: "#events", more: "Events", commits: ["4a97df6afb808d3e7a65fb21c9e98768673edf0e"] },
      { kind: "new", title: "New adapter: `@blaze-cache/fetch`", desc: "A drop-in replacement for the global `fetch()` backed by the same cache: TTLs, `Cache-Control`, stale-while-revalidate, request coalescing (one connection for concurrent identical requests), and an `x-blaze-cache: HIT | MISS | STALE` marker on every response.", href: "#fetch", more: "Fetch Adapter", commits: ["8d525b6bcc00611a0c5e036850da1cb564229d3c"] },
      { kind: "fixed", title: "Durable writes and flush recovery", desc: "A failed flush no longer loses writes: records claimed by a failing flush go straight back on the queue; malformed storage rows are skipped individually; and `dispose()` tears down even when the final flush rejects.", href: "#core", more: "Core API", commits: ["0bb0c2f41eac73e6e0ce328c039c229a3b59aa04"] },
      { kind: "fixed", title: "Vary validation and request coalescing", desc: "`Vary: *` is never stored; varying on a header outside `varyHeaders` is left uncached rather than replayed to the wrong caller. Concurrent identical `GET`s coalesce: one caller leads and the rest replay the record it stored.", href: "#fetch", more: "Fetch Adapter", commits: ["2d0476440740cdd81d7d7bfb06a45d45baa76193"] },
      { kind: "fixed", title: "Axios keys by the URL axios really requests", desc: "The axios adapter keys on `buildFullPath`: an absolute `url` ignores `baseURL`, slashes collapse, and one endpoint occupies one entry. Response headers (`content-encoding`, `transfer-encoding`) are normalised so a cached response never contradicts its own `data.byteLength`.", href: "#axios", more: "Axios Adapter", commits: ["ac87ec2f68918c859c7bc53531b8b552518006a2"] },
      { kind: "fixed", title: "React Query mirror survives garbage collection", desc: "Only an explicit `removeQueries` or `clear` deletes the persisted copy — a query left unobserved past `gcTime` keeps its copy, so the next session still paints instantly. Custom `queryKeyHashFn` resolves on both sides, a caller-supplied `initialData` is never overwritten, and render-time reads use `peek()`.", href: "#rq", more: "React Query", commits: ["9a9f00030974d44e0001b1873a2ac53245e9d2d0"] },
      { kind: "testing", title: "Fifty regression tests", desc: "Every fix above ships with a test: 41 Rust unit tests plus 3 doctests, 12 wasm-binding tests and 119 offline TypeScript tests across the four packages — all green without touching the network.", href: "#repo", more: "Repo & Development", commits: ["63edca3c0ccd2d363139ef9659e8b0e73e8e6730"] },
    ],
    nav: NAV_LEGACY,
    coreMethods: [...CORE_METHODS, ...INTROSPECTION],
    commands: COMMANDS_LEGACY, examples: EXAMPLES_LEGACY, layout: LAYOUT_LEGACY,
  },
};
