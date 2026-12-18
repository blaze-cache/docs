# Blaze Cache — Documentation Site

Modern documentation site for Blaze Cache, a full-featured client-side cache powered by Rust and WebAssembly.

Built with:
- React + TypeScript + Vite
- Tailwind CSS v4
- shadcn/ui-style components (Card, Badge, Button, Separator)
- vite.dev-style surfaces (flat, border-driven) with a light/dark theme toggle: light base is white text on `#3c3c43`, dark is `#16171d` with `#14121a` cards — Blaze crimson (`#8a1e2e` / `#e8a0aa`) stays the accent
- System font stacks (no web fonts): system-ui for prose, ui-monospace for code and section headings
- Theme resolves from a saved choice, then OS preference; the toggle persists to localStorage
- Tailwind CSS v4 with `cn()` routed through `tailwind-merge` so call-site overrides win

## Features

- Five routes: `/beta` (alias `/rc`) the current prerelease line (0.6.0-beta.1, behind an amber banner), `/` the current stable release (0.5.0, marked **new**), `/0.4.0` and `/0.3.0` the archived stable lines and `/0.2.5` the archived 0.2 line. Package lists, install commands, nav and API tables all come from `src/lib/releases.ts`
- Responsive documentation layout with sticky sidebar timeline navigation
- Interactive scroll-tracking indicator (dots highlight active section)
- Mobile drawer navigation
- Copy-to-clipboard buttons on all code snippets
- Sections: Overview, What's New, Installation, Core API, Events (plus subscriptions), Typed Query API, Shared Contract, Persistence, Wasm Loading, Storage & Memory, Multi-Tab Sync, Devtools, React Panel, Cross-Tab, Integration Core, React Binding, Benchmarks, Axios Adapter, Fetch Adapter, Ky Adapter, Ofetch Adapter, React Query, SWR, Usage, Advanced (grouped techniques for the core and its adapters), Architecture (animated SVG), Problems Solved, Philosophy, Repo & Development

## Updating a release

`src/lib/releases.ts` is the single source of truth: bump `version`, `badge` and `installTag`,
refresh `whatsNew` and `coreMethods`, and every label on the page follows — the header badge, the
version switcher, the install cards and the What's New grid.

`RELEASES.stable` (0.5.0) is the current release served at `/` behind the `stable` banner; its
`isNew: true` flag adds the "new" chip to the header and switcher, and `installTag` stays empty so
every install command resolves to npm's `latest`. `RELEASES.previous` (0.4.0), `RELEASES.older`
(0.3.0) and `RELEASES.legacy` (0.2.5) are archived lines served at `/0.4.0`, `/0.3.0` and
`/0.2.5` behind an `archive` banner. In `DocsPage.tsx`, `has050` gates the sections 0.5
introduced — the typed query API, the shared contract, the devtools chapters and the tiered
offline storage material — and `has040` (stable *and* the 0.4.0 archive) gates the sections the
0.4 line introduced — persistence, wasm loading, storage modes, multi-tab sync, benchmarks and
ofetch — so older lines keep rendering exactly what they shipped, while `newIn` keeps "New in …"
labels naming the 0.4 line. The Benchmarks section leads with the 0.5.0 vs 0.4.0 same-machine
version A/B (flat: no measurable hot-path cost from 0.5.0's features) — every published
benchmark compares a release against the previous one, never another library — plus the
real-IndexedDB medians from `bench:browser -- --idb`. The stable route also gets four sections
of its own (listed in `NAV_050`): `Typed Query API` (`#query`) with a runnable
`query()` / `queryKeys()` / `count()` example and the `QueryOptions` table; `Devtools` (`#devtools`)
with an `attach` → `snapshot` / `events` → `detach` example and the full API/options reference;
`React Panel` (`#panel`) with the `<DevtoolsPanel>` / `useDevtools()` / `commit()` example, the
component reference, the twelve-action grid and the paged `scan()` read story; and `Shared Contract`
(`#shared`) with a server-safe `@blaze-cache/core/shared` example and the redaction/record/kind
helpers.

Cutting the next prerelease restores the `beta` id, the `/beta` (alias `/rc`) route and the
amber prerelease banner the way `fdda453` did after 0.4.0 went stable — which is how
`RELEASES.beta` (0.6.0-beta.1) is set up now: `prerelease: true`, `installTag: "@beta"`, and
`has060` gates the two sections Stage 1 ships (`Integration Core` `#integration` and
`React Binding` `#react`) plus the 0.6 advanced technique, so the beta route renders the whole
0.5.0 page and only adds what the prerelease adds. Unlike the 0.5 betas — which republished
the whole workspace — `0.6.0-beta.1` moves only the two new packages: their cards inherit
`installTag`, while the nine frozen cards carry `tag: ""` and install untagged, because their
`@beta` dist-tags still point at the 0.5 betas.

## Development

```bash
npm install
npm run dev
npm run build
npm run preview
```

## Link

Repo: https://github.com/blaze-cache/blaze-cache
