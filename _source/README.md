# Source snapshot

Immutable snapshot of the public documentation used to build this portal.

| Field | Value |
|---|---|
| Engine | `lv24-seo-optimizer` 0.15.2, released 2026-11-18 (`3328e44`, tag `v0.15.2`) |
| Desktop | `lv24-seo-optimizer-desktop` 0.9.8, released 2026-11-18 (`902d0aa`, tag `v0.9.8`) |
| Snapshot date | 2026-11-18 |
| License | Apache-2.0 |

Files in this directory are copied from the two product repositories. Do not
edit them here. When the products change, replace the affected files, update
this README and `MAP.md`, then update the site pages.

The site is the public documentation portal; the product repositories remain
the source of truth for commands, limits and security guarantees.

## Release supplement (2026-12-14)

The baseline above is historical, not the current version. The added versioned files are exact Git blobs from engine tag `v0.18.0` (`3d5483693795236ab5493a56d468c222fea719b4`) and Desktop tag `v0.9.9` (`4e492a6561f0b8d1c6294bffde80f0468f671cac`). The engine tag's draft wording is retained as provenance; actual release status is verified separately against PyPI and GitHub. The older walkthroughs remain version-labelled, with current documentation links. This does not claim every historical walkthrough has been rewritten.

## Verified release refresh (2026-12-15)

The files below are exact Git blobs from verified release sources. They do not replace the baseline snapshot or the 2026-12-14 supplement. Tagged release notes can contain `candidate-at-build` wording; that wording is retained as historical provenance only and is not publication evidence. Publication status was verified separately against the registries, GitHub Releases, validated release assets and the completed release run. Final published notes are bound to the canonical `docs/releases/<version>.md` path, the versioned Desktop title, an explicit `**Status: released (YYYY-MM-DD).**` line with a valid calendar date, and the public release `published_at` UTC date when provided.

| File | Role | Source | Commit | Status |
|---|---|---|---|---|
| `engine-0.18.1-release.md` | exact tagged release notes blob | `lv24-seo-optimizer` `v0.18.1` | `dfbe018a882548c9f2f8224853fb590e4eff9b92` | `candidate-at-build` wording retained as historical provenance; publication verified separately |
