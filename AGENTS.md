# Agent entry

## Start here

1. [`README.md`](README.md) — live site, snapshot versions, deploy and rollback.
2. [`ARCHITECTURE.md`](ARCHITECTURE.md) — content pipeline, gates, build, deploy, CSP and the
   version snapshot policy.
3. [`DOCS.md`](DOCS.md) — maintainer index (why it is not `docs/README.md`: see Gotchas).
4. [`_source/README.md`](_source/README.md) and [`_source/MAP.md`](_source/MAP.md) — snapshot
   provenance and file-to-page mapping.

## What this repo is / is not

- **Is:** the static VitePress portal at <https://seo.lv24.by/> (en `/`, ru `/ru/`, zh `/zh/`), plus
  the immutable `_source/` product-doc snapshot and the deploy/CSP scripts.
- **Is not:** the product, its API or a backend. There is no server runtime, database, analytics,
  external font/CDN or paid service.
- **Is not:** a place to edit product docs. Fix the engine/desktop repo, then refresh the snapshot.

## Commands (verified)

```bash
npm ci                    # lockfile install, Node >= 20
npm run docs:dev          # authoring preview
npm run lint              # markdownlint-cli2 over docs/**/*.md
npm run test              # node ./scripts/check.mjs (source map, links, CLI data, sidebar, parity)
node ./scripts/check.mjs  # the same gate directly, no npm wrapper
npm run docs:build        # VitePress build + scripts/postbuild.mjs
```

`npm run docs:build` writes `docs/.vitepress/dist/` (ignored build output). Do not commit it and do
not treat it as source.

Production deploy is owner-gated and intentionally outside the normal loop:

```bash
bash scripts/deploy-prod.sh        # needs SSH host `lv24` and sudo on the target
```

Do not run it without an explicit owner request. It builds, checks CSP hashes, uploads, swaps the
root and verifies the public URLs. CI never deploys.

## Repository map

| Path | Purpose |
|---|---|
| `_source/` | immutable snapshot: engine `0.15.2`, desktop `0.9.8` (2026-11-18) |
| `docs/` | English site; one directory per route with `index.md` |
| `docs/ru/`, `docs/zh/` | translated routes with identical code fences |
| `docs/.vitepress/config.mts` | locales, nav/sidebar, clean URLs, search, sitemap, hreflang |
| `docs/.vitepress/theme/` | design system, home, shell tabs, CLI tables, i18n, update prompt |
| `docs/public/` | copied verbatim to the site root (`robots.txt`, `llms.txt`, icons) |
| `scripts/check.mjs` | authoritative content gate |
| `scripts/postbuild.mjs` | externalizes the inline data script; writes `version.json` |
| `scripts/deploy-prod.sh` | gated production build, upload, root swap, verification |
| `deploy/` | nginx vhost sample, `csp-hashes.txt`, VPS runbook |
| `architecture/` | this repo's three diagrams (not published) |

## Invariants (never break)

- **Never edit `_source/`.** It is an immutable snapshot; replace files only when refreshing the
  snapshot, and update `_source/README.md` + `MAP.md` in the same change.
- **Locale parity.** Every English page needs `docs/ru/<same path>` and `docs/zh/<same path>`, with
  byte-identical code fences after trimming. Translated prose links are absolute and locale-prefixed.
- **Frontmatter.** Every page has `title` and `description`; every route is registered in
  `ROUTE_GROUPS` in `config.mts` with labels for all locales.
- **Internal links are absolute routes** (`/install/`, never `install.md`) and anchors must match a
  markdown heading.
- **Generated assets stay generated.** Do not hand-edit `dist/`, `assets/vp-data.*.js` or the
  committed `.svg`/`.png` next to a diagram `.mmd`.
- **No secrets or personal data** in the repo, snapshot, docs, fixtures or examples.
- **No new runtime dependency** (analytics, font, CDN, search service) without an explicit owner
  decision; the default path is static and zero-spend.

## CSP hash check

VitePress emits two stable inline scripts on every page. `deploy-prod.sh` hashes every unique inline
script, prints the values and compares them with `deploy/csp-hashes.txt`; a missing hash aborts
before upload. If a VitePress upgrade changes a stable script, update `deploy/csp-hashes.txt` **and**
the nginx vhost CSP together, reload the edge, then deploy. `scripts/postbuild.mjs` keeps the
per-build data script external so it never needs a hash.

## Deploy and rollback

- Deploy: `deploy-prod.sh` → gates → tar/scp → unpack `root.new` → rename live root to
  `root.prev-<ts>` → atomic swap → `curl` checks `/`, `/ru/`, `/zh/`, `/reference/cli/`.
- A failed swap restores the previous root. Rollback is a directory swap (no nginx reload); prune
  old `root.prev-*` only after verification.
- Production is the containerized `lv24-city-edge-nginx`; follow `deploy/vps-edge.md`, not a host
  nginx install.
- Never publish a release claim without an immutable versioned source snapshot and verified publication evidence.

## Gotchas

- **`docs/` is the VitePress content root.** A `docs/README.md` would be validated as a public page
  (frontmatter, sidebar route, ru/zh parity) and would break `node scripts/check.mjs`. The maintainer
  index therefore lives at [`DOCS.md`](DOCS.md). Do not "fix" this by excluding files in the gate.
- `_source/` is a historical guide baseline: snapshot engine `0.15.2` / desktop
  `0.9.8`; current products engine `0.18.2` / desktop `0.11.1`. State both when versions matter.
- Old release pages describe their release, not current behavior. Do not rewrite history.
- Windows checkouts may use CRLF; the gate normalizes line endings, but keep committed files LF.
- Node >= 20 is required by `engines`; `npm ci` needs the committed lockfile.

## Where to record decisions

Company Brain is **disabled for this repository** — it is not registered as a project. Do not run
`brain note`/`brain handoff` against it. Record durable decisions in the owning product repository
(`lv24-seo-optimizer` or `lv24-seo-optimizer-desktop`) and mirror the outcome in the snapshot refresh
that publishes it.

## Links

- Live site: <https://seo.lv24.by/>
- Engine repo: <https://github.com/LevapVeeskela/lv24-seo-optimizer>
- Desktop repo: <https://github.com/LevapVeeskela/lv24-seo-optimizer-desktop>
- Deploy runbook: [`deploy/README.md`](deploy/README.md) · edge: [`deploy/vps-edge.md`](deploy/vps-edge.md)

The 2026-12-14 release supplement and the 2026-12-15, 2026-12-17, 2026-12-18 and 2026-12-20 release refreshes preserve the original guide baseline and add exact tagged sources for engine 0.18.1 / Desktop 0.9.9, engine 0.18.2, Desktop 0.10.0, Desktop 0.11.0 and Desktop 0.11.1. See [snapshot provenance](_source/README.md). The portal release page distinguishes published distributions from candidates; it does not assert that all older walkthroughs have been rewritten.
