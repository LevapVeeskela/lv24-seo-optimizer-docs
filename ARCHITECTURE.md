# Architecture

Status: canonical system design for the **LV24 SEO Optimizer documentation portal**, live at
<https://seo.lv24.by/>. This repository is a static VitePress site; it has no application runtime,
no database and no server-side rendering.

## 1. Purpose and scope

The portal publishes the public engine and desktop documentation in English (`/`), Russian (`/ru/`)
and Simplified Chinese (`/zh/`), with identical commands and code blocks in every locale. It exists
so users and agents can install, configure and operate the products without reading the source
repositories, and so the product teams can publish release notes and architecture pages.

It **does**:

- keep an immutable `_source/` snapshot of the public product docs;
- author locale pages that restate the snapshot as routes, warnings and examples;
- enforce locale parity, link integrity, frontmatter and sidebar coverage in CI;
- build a static site with a CSP-friendly postbuild step and deploy it by atomic root swap.

It **does not**:

- serve the product, run the engine or proxy any API;
- edit the product repositories, `_source/` or the snapshot in place;
- include analytics, external fonts, CDNs, a backend or paid services;
- deploy automatically. Production deploy is an explicit owner action over SSH.

## 2. Content pipeline

![Content pipeline](architecture/01-content-pipeline.png)

1. **Snapshot.** `_source/` holds the public files copied from `lv24-seo-optimizer` and
   `lv24-seo-optimizer-desktop`, plus `README.md` (provenance) and `MAP.md` (snapshot file → site
   pages). It is immutable: never edit a file under `_source/`.
2. **Author.** Each route is an `index.md` under `docs/` with `title`/`description` frontmatter,
   exactly one `#` heading, a `Source` footer naming the snapshot file, and the same page under
   `docs/ru/` and `docs/zh/`.
3. **Gate.** `node scripts/check.mjs` validates the snapshot map, frontmatter, internal links and
   anchors, CLI data, sidebar coverage and locale parity. `npm run lint` runs markdownlint.
4. **Build.** `npm run docs:build` runs VitePress 1.6.4 and then `scripts/postbuild.mjs`.
5. **Publish artifact.** `docs/.vitepress/dist` is the deployable site; `version.json` is the
   build marker polled by the "documentation updated" prompt.

The snapshot currently documents **engine `0.15.2`** and **desktop `0.9.8`** (snapshot date
2026-11-18). The verified published versions are engine `0.18.2` and desktop `0.11.1` (2026-12-20); see [section 9](#9-version-snapshot-policy).

## 3. Repository layout

| Path | Responsibility |
|---|---|
| `_source/` | immutable snapshot of product docs + `MAP.md` + snapshot `README.md` |
| `docs/` | English site at `/`; one directory per route with `index.md` |
| `docs/ru/`, `docs/zh/` | translated routes; identical code fences and locale-prefixed links |
| `docs/.vitepress/config.mts` | locales, nav/sidebar, clean URLs, local search, sitemap, hreflang |
| `docs/.vitepress/theme/` | design tokens, home page, shell tabs, CLI tables, i18n, update prompt |
| `docs/public/` | files copied verbatim to the site root (`robots.txt`, `llms.txt`, icons) |
| `scripts/check.mjs` | dependency-free quality gate (the contract for page structure) |
| `scripts/postbuild.mjs` | externalizes the inline data script and writes `version.json` |
| `scripts/deploy-prod.sh` | gated production build, upload, swap and verification |
| `deploy/` | nginx vhost sample, CSP hashes, VPS edge runbook |
| `architecture/` | this repo's diagrams (not published by the build) |

## 4. Quality gates

`node scripts/check.mjs` is the authoritative content contract. It fails on:

1. a `_source/*.md` file missing from `_source/MAP.md`;
2. a page without `title` or `description` frontmatter;
3. a non-absolute internal link, a missing route, or an anchor absent from the target page;
4. a duplicate/empty CLI id, an empty command, or a missing group/description in
   `docs/.vitepress/theme/commands.json`;
5. a route that is not declared in `docs/.vitepress/config.mts` (sidebar/route coverage);
6. a locale page missing under `docs/ru/` or `docs/zh/`, or a code fence that differs from English.

`npm run lint` (markdownlint-cli2 0.18.1) runs over `docs/**/*.md`. CI runs both plus
`npm run docs:build` on every push to `main` and every pull request, with `contents: read` and no
uploaded artifacts.

## 5. Locale parity

![Locale parity gate](architecture/03-locale-parity-gate.png)

Every English page must exist at the same relative path under `docs/ru/` and `docs/zh/`. The gate
compares code fences byte-for-byte after trimming, so commands, flags, JSON samples and file names
cannot drift between languages. Prose is translated; code is not. Internal links in translated pages
must be absolute and prefixed with `/ru` or `/zh`.

The VitePress config declares routes once, locale-neutral, and prefixes them per locale. A new route
needs: the English page, both translations, a sidebar label in every locale, and a `_source/` map
entry when it comes from the snapshot. Missing any of these fails the gate.

## 6. Build and postbuild

`npm run docs:build`:

1. VitePress builds `docs/` into `docs/.vitepress/dist`, using `DOCS_SITE_URL` (default
   `https://seo.lv24.by`) for canonical URLs, `hreflang` and the sitemap.
2. `scripts/postbuild.mjs` finds the per-build inline `window.__VP_HASH_MAP__` script, writes it as
   `assets/vp-data.<hash>.js`, and replaces the tag with a same-origin `<script src>`.
3. The same script writes `version.json` (`{version: package.json version, buildId}`). The client
   polls it without caching and offers a reload when `buildId` changes under an open tab.

The postbuild step is a CSP requirement, not an optimization: the edge allows only same-origin
scripts and two stable inline hashes (theme bootstrap and macOS detection). A VitePress upgrade that
changes either stable script requires updating `deploy/csp-hashes.txt` and the nginx CSP together.

## 7. Deploy and rollback

![Deploy and rollback](architecture/02-deploy-and-rollback.png)

Production is the containerized `lv24-city-edge-nginx`; the exact vhost and site bind are in
[`deploy/vps-edge.md`](deploy/vps-edge.md). The bare-metal nginx steps are a fallback.

`bash scripts/deploy-prod.sh [ssh-host]` (default host `lv24`):

1. runs `npm ci`, `npm run lint`, `npm test` and `DOCS_SITE_URL=… npm run docs:build`;
2. computes the SHA-256 of every unique inline script in the built HTML and compares it with
   `deploy/csp-hashes.txt`; a missing hash aborts before upload (if the file is absent, the script
   writes it and continues);
3. tars `docs/.vitepress/dist`, copies it to the host and unpacks it into
   `/opt/lv24-sites/lv24-seo-site/root.new`;
4. renames the live `root` to `root.prev-<UTC timestamp>` and swaps `root.new` into place; if the
   swap fails, it restores the previous root;
5. verifies `https://seo.lv24.by/`, `/ru/`, `/zh/` and `/reference/cli/` with `curl -f`.

Rollback is a directory swap, no nginx reload: rename the failed `root` aside, move a retained
`root.prev-*` back, then repeat the verification URLs. Old `root.prev-*` directories are pruned only
after the rollback is confirmed (`find … -mtime +14`). The full procedure is in
[`deploy/README.md`](deploy/README.md) and [`README.md`](README.md#rollback).

Deploy is **owner-gated**: it needs SSH access to `lv24` and `sudo` on the host. CI never deploys,
never holds the host key and never publishes artifacts.

## 8. CSP and security

- The vhost serves same-origin scripts, styles, fonts and images only (`connect-src 'self'`), denies
  framing and non-GET/HEAD methods, and sets HSTS, `nosniff`, a referrer policy and a permissions
  policy.
- Two stable inline scripts are allowed by SHA-256 in the vhost and recorded in
  `deploy/csp-hashes.txt`; the deploy script refuses a build whose hashes are not listed.
- No secrets, tokens, `.env` values or personal data belong in this repository, the snapshot, docs
  or fixtures. `_source/` is public product documentation only.
- TLS certificates come from Let's Encrypt via certbot. The deploy path uses SSH and `sudo` only on
  the target host; nothing is written outside the site directory.
- `robots.txt` belongs to this build and points at `https://seo.lv24.by/sitemap.xml`.

## 9. Version snapshot policy

There are two verified version sets, and they must never be mixed:

| Set | Engine | Desktop | Date |
|---|---|---|---|
| Documented snapshot (`_source/`) | `0.15.2` | `0.9.8` | 2026-11-18 |
| Verified published versions | `lv24-seo 0.18.2` | `0.11.1` | 2026-12-20 |

The historical walkthroughs describe the baseline snapshot; a versioned release supplement documents verified later releases. the README states both sets and the snapshot date. A product
patch release does not automatically update the site: refreshing `_source/`, `MAP.md`, the affected
pages in all three locales and the snapshot table is a deliberate change with its own review. Until the corresponding walkthrough refresh lands, its original version scope must remain explicit.

## 10. Invariants and failure modes

- **`_source/` is immutable.** A correction is made in the product repo, then the snapshot file is
  replaced and `MAP.md`/pages are updated.
- **One route, three locales.** A page without both translations fails the gate; code fences are
  identical across locales.
- **No relative internal links.** They fail the gate; anchors must match a markdown heading.
- **No hand-edited generated output.** `docs/.vitepress/dist` is build output, not source.
- **A failed gate never reaches production.** `deploy-prod.sh` runs the gates and the CSP check
  before upload; a failed root swap restores the previous root.
- **A missing CSP hash is a blocker.** Update `deploy/csp-hashes.txt` and the nginx vhost first,
  then deploy.
- **No automatic deploy.** CI builds and tests only; production is an explicit owner action.

## 11. Extension points

- **New page:** add `docs/<route>/index.md` with frontmatter and a `Source` footer; add the same
  route under `ru/` and `zh/`; register the route in `ROUTE_GROUPS` in `docs/.vitepress/config.mts`
  with labels for every locale; add the `_source/` map entry if it comes from the snapshot; then run
  `npm run lint`, `node scripts/check.mjs` and `npm run docs:build`.
- **New locale:** add the locale key, hreflang, site name/description, nav/sidebar labels and the
  `docs/<locale>/` tree; extend the parity check in `scripts/check.mjs` in the same change.
- **New snapshot:** copy the product files, update `_source/README.md` with versions and snapshot
  date, update `MAP.md`, then update every affected page in all locales.
- **VitePress upgrade:** re-check both stable inline scripts, `deploy/csp-hashes.txt`, the vhost CSP,
  `postbuild.mjs` and the `@localSearchIndex*` assets before deploying.

## 12. Related repos and decisions

- Engine: <https://github.com/LevapVeeskela/lv24-seo-optimizer> — source of truth for commands,
  limits and security guarantees.
- Desktop: <https://github.com/LevapVeeskela/lv24-seo-optimizer-desktop> — source of truth for the
  desktop architecture and release matrix.
- Snapshot provenance: [`_source/README.md`](_source/README.md) · mapping:
  [`_source/MAP.md`](_source/MAP.md).
- Deploy runbooks: [`deploy/README.md`](deploy/README.md) · [`deploy/vps-edge.md`](deploy/vps-edge.md).
- Agent rules: [`AGENTS.md`](AGENTS.md). Company Brain is intentionally disabled for this repo (it
  is not registered); decisions live in the two product repositories.

The 2026-12-14 release supplement and the 2026-12-15, 2026-12-17, 2026-12-18 and 2026-12-20 release refreshes preserve the original guide baseline and add exact tagged sources for engine 0.18.1 / Desktop 0.9.9, engine 0.18.2, Desktop 0.10.0, Desktop 0.11.0 and Desktop 0.11.1. See [snapshot provenance](_source/README.md). The portal release page distinguishes published distributions from candidates; it does not assert that all older walkthroughs have been rewritten.
