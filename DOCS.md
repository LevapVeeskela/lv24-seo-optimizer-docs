# Maintainer documentation index

Read order for anyone (human or agent) changing this repository:

1. [`README.md`](README.md) — live site, snapshot versions, quick start, deploy and rollback.
2. [`ARCHITECTURE.md`](ARCHITECTURE.md) — content pipeline, gates, locale parity, build, CSP and the
   version snapshot policy.
3. [`AGENTS.md`](AGENTS.md) — invariants, commands, gotchas, decision ownership.
4. This file — where the remaining documentation lives.

> **Why not `docs/README.md`?** `docs/` is the VitePress content root. A Markdown file there is
> validated by `scripts/check.mjs` as a public page: it needs `title`/`description` frontmatter, a
> sidebar route in `docs/.vitepress/config.mts`, and matching `docs/ru/` + `docs/zh/` copies.
> Putting the maintainer index there would either publish an internal page or fail the gate, so it
> lives at the repository root.

## Repository documentation

| Path | Contents |
|---|---|
| [`README.md`](README.md) | product front door: live URL, snapshot vs current versions, commands, deploy, rollback |
| [`ARCHITECTURE.md`](ARCHITECTURE.md) | canonical system design and three diagrams |
| [`AGENTS.md`](AGENTS.md) | agent entry and hard invariants |
| [`architecture/README.md`](architecture/README.md) | diagram sources, renders and what each one shows |
| [`_source/README.md`](_source/README.md) | snapshot provenance, versions and date |
| [`_source/MAP.md`](_source/MAP.md) | every snapshot file mapped to the site pages that use it |
| [`deploy/README.md`](deploy/README.md) | VPS deploy, first-time setup, rollback and pruning |
| [`deploy/vps-edge.md`](deploy/vps-edge.md) | containerized edge nginx vhost and site bind |
| [`deploy/csp-hashes.txt`](deploy/csp-hashes.txt) | allowed inline-script hashes for the edge CSP |

## Site content

| Path | Audience |
|---|---|
| `docs/` | English canonical pages at `/` |
| `docs/ru/` | Russian mirror at `/ru/` |
| `docs/zh/` | Simplified Chinese mirror at `/zh/` |
| `docs/.vitepress/` | site configuration, theme, CLI data and i18n |
| `docs/public/` | static files served from the root (`robots.txt`, `llms.txt`) |

A new page needs all three locales, a sidebar route, a `Source` footer naming the `_source/` file,
and — when it comes from the snapshot — a `MAP.md` entry. See
[`README.md#how-to-add-a-page`](README.md#how-to-add-a-page).

## Gates

```bash
npm ci
npm run lint
node ./scripts/check.mjs
npm run docs:build
```

`npm run docs:build` is a local verification step; it writes ignored build output under
`docs/.vitepress/dist/`. Production deploy is owner-gated (`scripts/deploy-prod.sh`) and is not part
of a normal documentation change.
