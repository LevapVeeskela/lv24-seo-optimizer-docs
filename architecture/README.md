# Architecture diagrams

Mermaid sources live next to the generated files. Edit the `.mmd`, re-render with
`lv24-diagram render <file.mmd> --saved "<title>"`, and commit the `.svg`/`.png` with it. Do not
hand-edit generated files. These diagrams document the docs repository; they are not published by
the VitePress build.

| # | Diagram | Source | Rendered | What it shows |
|---|---|---|---|---|
| 01 | Content pipeline | [.mmd](01-content-pipeline.mmd) | [.svg](01-content-pipeline.svg) · [.png](01-content-pipeline.png) | Snapshot plus authored pages, quality gates, build and `version.json`. |
| 02 | Deploy and rollback | [.mmd](02-deploy-and-rollback.mmd) | [.svg](02-deploy-and-rollback.svg) · [.png](02-deploy-and-rollback.png) | Gated build, root upload, atomic swap, verification and rollback. |
| 03 | Locale parity gate | [.mmd](03-locale-parity-gate.mmd) | [.svg](03-locale-parity-gate.svg) · [.png](03-locale-parity-gate.png) | English/ru/zh page sets and identical code fences. |

Updated 2026-11-27.
