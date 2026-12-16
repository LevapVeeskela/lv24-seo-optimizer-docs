---
title: Security and privacy
description: Threat model, secret handling, write gates, SSRF defenses, desktop shell boundary and updater trust for LV24 SEO Optimizer.
---

# Security and privacy

**Version scope (2026-12-15).** Engine [0.18.1](https://pypi.org/project/lv24-seo/0.18.1/) is published; Desktop [0.9.9](https://github.com/LevapVeeskela/lv24-seo-optimizer-desktop/releases/tag/v0.9.9) remains the published desktop release (bundled engine 0.15.3). The detailed walkthrough below was originally verified against engine 0.15.2 / Desktop 0.9.8. For new features and upgrade safety see [current releases](/release/) and the [versioned engine documentation](https://github.com/LevapVeeskela/lv24-seo-optimizer/tree/v0.18.1/docs).

LV24 SEO Optimizer is local-first. The engine (`lv24-seo 0.15.2`) does the provider, crawl, storage and report work. The desktop app
(`0.9.8`) is a UI and process shell around that engine; it does not reimplement provider clients and does not proxy provider traffic.

This page separates the two products and the two kinds of signing:

- the **engine** is read-only by default and gates every provider write;
- the **desktop shell** enforces an argv, path and environment boundary;
- **OS packages** are, by default, unsigned (Windows, Linux) or ad-hoc signed (macOS);
- **updater packages** are minisign-signed, which is a different trust anchor.

## Additional trust boundaries (0.18.0)

Cloud review is not the default path. Explicitly selecting a cloud provider and typed evidence context can transmit derived SEO features and incur charges. Both selected model identities, graph and catalogue digests must be checked before a snapshot-bound review. Model responses do not authorize tool execution, provider writes or automatic retries. A started HTTP attempt does not establish cost or delivery. See the [action-plan contract](https://github.com/LevapVeeskela/lv24-seo-optimizer/blob/v0.18.0/docs/guides/action-plan.md).

Schema 17 is forward-only. Stop old writers, verify a workspace-specific backup and restore into a separate directory before rollback. Never point an older engine at a migrated database.

## Trust model at a glance

| Component | Trust level | Boundary it enforces |
|---|---|---|
| Engine | Trusted to enforce provider semantics and write gates | Runs as the user; writes only to configured paths |
| Desktop webview | Untrusted input | Fixed Tauri command table, validated arguments |
| Desktop Rust shell | Authorization boundary | Argv arrays, path allow-lists, filtered environment |
| Provider response | Untrusted data | Parsed, bounded, escaped before display |
| Update channel | Authenticated by an embedded key | HTTPS plus a minisign signature |

Local data stays local: queries, URLs, traffic, snapshots and reports live in the configured storage. Network traffic happens only for
requested provider calls, site crawling, opt-in SMTP/Telegram delivery and, in the desktop, the updater's `latest.json` request and the
package the user chooses to download. There is no LV24 telemetry endpoint.

Out of scope: a compromised operating system or keychain, a user who deliberately runs a malicious engine through `LV24_SEO_BIN`, and a
provider-side breach.

## Secrets

The engine resolves each secret in this order:

1. `LV24_SEO_*` environment variables;
2. the optional OS keyring;
3. `data/secrets.json`, only when `LV24_SEO_ALLOW_FILE_SECRETS=1` is set.

Install `lv24-seo[secrets]` for OS keychain support. On POSIX the file fallback is created with mode `0600`; Windows relies on directory and
file ACLs, because POSIX mode bits cannot enforce permissions there.

There are no token command-line flags. `auth set` reads a hidden prompt or stdin:

```bash
lv24-seo auth status --json
printf '%s' "$TOKEN" | lv24-seo auth set --provider gsc --stdin
printf '%s' "$CLIENT_SECRET" | lv24-seo auth set --provider gsc_oauth_secret --stdin
```

OAuth connectors (`auth login --provider gsc|yandex|metrika`) store access tokens, refresh tokens,
expiry stamps and the client secret in the same secret store. Google uses a loopback `127.0.0.1`
callback with S256 PKCE and a random `state`; Yandex uses the `verification_code` page. The callback
accepts one request, verifies `state` and never logs the request path because it carries the code.
The PKCE verifier is deleted after the exchange. No token is written to `seo.toml`, an envelope, a
log or a `repr()`; `auth status` reports presence and source only, and `--json` login output omits
every token.

`auth status` also reports an `oauth` object and `doctor` adds non-fatal `gsc_oauth`/`yandex_oauth`/`metrika_oauth` checks; they classify the missing prerequisite and never print a token or client secret. `auth status` reports `present`, the source (`env`, `keyring`, `file`, `missing`) and an expiry when known. It never prints a value. An
environment token is read-only: `auth set` and `auth logout` return `WRITE_DISABLED` while it is set. The desktop shows the same source,
explains that removing a file secret does not remove an environment variable, and does not offer a delete action that cannot work. An
`auth logout` that reports `deleted: false` is shown as “nothing was deleted”, not as success.

The desktop and CLI share the same OS keychain entry per provider: service `lv24-seo`, username
`gsc_token`, `psi_api_key`, and so on. A token entered in a terminal is already available in the
desktop's `auth status`, and a token entered in the desktop is visible to the CLI; there is no
second copy in the webview or the app data directory. `LV24_SEO_*` environment variables are
inherited by the desktop's CLI runner. The opt-in `<data-dir>/secrets.json` fallback is shared only
when both surfaces use the same workspace/data directory.

Secrets never belong in `seo.toml`, source control, reports or test fixtures. The redacting formatter masks sensitive keys, known token
prefixes and opaque 32+ character runs, but it is only installed when `LV24_SEO_LOG_LEVEL` is set. The CLI callback and
`lv24-seo mcp serve` are the only process entry points that install it; a library import, `create_server()`, `SeoService` or a provider
client never replaces the caller's root handlers. Output is one JSON line per record when stderr is not a terminal (pipe, scheduler log,
MCP host) and a plain line otherwise. The MCP transport logs to stderr only; stdout stays the protocol. Redaction is defence in depth;
callers must still avoid logging raw credentials. `config show` masks secret-looking keys as `***`, and the desktop must not “unredact” it.

The desktop does not retain secrets in the webview. Token input is a password field, sent once over IPC and immediately piped to
`lv24-seo auth set --provider <p> --stdin`. The OAuth Connect card never receives a token: the engine performs the exchange and
keeps the grant in the keychain, while the desktop reads only `auth status`. `auth_login` is allow-listed with `provider`, `noBrowser`,
`port`, `code` and `urlOnly`, and `open_oauth_url` accepts only the Yandex authorization host. The Rust layer zeroizes its buffer after the child exits. The value is not written to a log, a MobX store,
localStorage, the clipboard, a crash report or a support bundle. On Linux the CLI runner inherits the session-bus and XDG variables that
Secret Service needs, while unrelated host variables stay filtered; the value itself still travels only over stdin.

## Read-only by default

Provider reads are safe to run without a write flag. Provider mutations pass through `core/write_gate.py`:

1. **Plan** — a dry run renders the target, the action and a full plan hash, then
   returns a short-lived `confirm_token`.
2. **Confirm** — the caller reviews the plan and reruns with `--allow-write` (CLI) or `allow_write=true` (MCP), that token and, over MCP, the `plan_hash`.
3. **Claim** — the store claims an idempotency slot as `pending`.
4. **Apply** — the provider call runs; success promotes the claim to `sent`, a provider
   exception releases it.

The token is an HMAC over the action, target, full plan hash and expiry, and lives for 300 seconds. Changing the URLs, host, key, property
or summary invalidates it. Write calls are never retried automatically. With an initialised workspace the CLI attaches the SQLite
idempotency ledger, so replaying the same token returns `status: skipped` with `reason: duplicate` and the provider is called once.
Without a data directory the apply still runs, but the envelope warns that replay protection is off for the token's five-minute lifetime.
A dry run opens no ledger and creates no database.

| Action | State in this build |
|---|---|
| IndexNow submit | Wired; requires `--allow-write`, a confirm token and `LV24_SEO_WRITE_SECRET` |
| Bing sitemap submit | Wired through `SubmitFeed`; same two-phase gate |
| Bing URL submission | Wired through `SubmitUrlbatch`; accepted, never indexed |
| Yandex recrawl | Wired; one POST per URL, capped to the remaining daily quota |
| Indexing automation | `indexing run --allow-write` re-reads quotas, verifies the plan hash and records one run per provider; a scheduled job needs `LV24_SEO_WRITE_SECRET` in the scheduler environment, never in the generated command |
| GSC sitemap submit | `WRITE_DISABLED` — needs the full `webmasters` scope, which the engine does not request |
| MCP write tools | Two-phase `plan_hash` + `confirm_token`; Bing sitemap submit and Yandex recrawl are wired, GSC submit and Bing delete return `WRITE_DISABLED` |

The CLI and the MCP server can perform provider writes. IndexNow, Bing sitemap submit, Bing URL submission, Yandex recrawl and `indexing run --allow-write` reach a provider; GSC
sitemap submit and Bing sitemap delete do not. The MCP write tools (`seo_recrawl_request`, `seo_sitemap_submit`) carry `destructiveHint: true` and
default `allow_write` to `false`. They read `LV24_SEO_WRITE_SECRET` from the server environment; an empty secret is `WRITE_DISABLED`, never a weak
default. A call without `confirm_token` is a dry run that returns `plan_hash`, `confirm_token` and `ttl_seconds`; an apply must echo the `plan_hash`
and the token, a mismatched hash is `CONFIRM_REQUIRED`, and the workspace store claims the idempotency slot so a replay returns `skipped` instead of
calling the provider twice.

Local-state tools are different. `seo_crawl_site` and `seo_weekly_report` persist crawl and weekly snapshots, so they are marked
`writes_local_state: true` and `readOnlyHint: false`. They never mutate provider state and need no confirm token.

## MCP annotations

Annotations describe intent; they are not an authorization mechanism. The registry derives them from the tool contract:

| Tool | Kind | `writes_local_state` | `readOnlyHint` | `destructiveHint` |
|---|---|---|---|---|
| `seo_crawl_site` | read | `true` | `false` | `false` |
| `seo_weekly_report` | read | `true` | `false` | `false` |
| `seo_recrawl_request` | write | `false` | `false` | `true` |
| `seo_sitemap_submit` | write | `false` | `false` | `true` |
| Other eight tools | read | `false` | `true` | `false` |

A client that branches on `readOnlyHint` may ask for confirmation before a crawl or a weekly report. That is intentional: both write local
state. A client must not treat a read annotation as permission to skip its own confirmation for a gated write.

## Network and SSRF defenses

The default crawler resolves every requested URL — the seed and each redirect hop — and refuses private, loopback, link-local, multicast,
reserved and unspecified addresses, including the cloud metadata address `169.254.169.254`. A refusal is a typed `blocked_private` result,
not an exception. Local-site audits can opt in to private destinations only from an embedding that sets `allow_private`; there is no CLI
flag for it.

The default transport connects to the validated IP while preserving the original HTTP `Host` and TLS SNI, so connection setup cannot
re-resolve the hostname to a different address. Custom injected transports are trusted test/embedding boundaries and must enforce their own
policy. Redirects are followed manually, so every hop is validated, and an HTTPS-to-HTTP downgrade is recorded as a coverage note.

Crawl orchestration checks robots and origin scope before following a destination. Robots network and 5xx errors defer crawling; robots is a
politeness signal, not access control. Provider HTTP errors contain only host and path: query strings can carry keys and headers can carry
bearer tokens, so neither reaches an error message.

SMTP STARTTLS validates certificates before login. Telegram sends plain text and treats HTTP/Bot API errors as failures. Delivery is
at-least-once, not exactly-once: a crash after remote acceptance but before the ledger write can duplicate a message on retry. HTTP rate
limiting is process-local and cannot guarantee account-wide daily quotas across separate CLI or MCP processes.

## Data handling and injection

SQLite is local and git-ignored. A relative `storage.data_dir` written in `seo.toml` is anchored to that file's parent, so the same
config uses the same database from any working directory; the built-in default and `LV24_SEO_DATA_DIR` remain process-scoped.
`doctor --json` reports `meta.data_dir` and `meta.data_dir_source`. Schema changes ship as numbered migrations recorded in
`schema_migrations`; an upgrade does not delete user rows. Back up the database before upgrading. Legacy rows of unknown temporal
granularity are retained and labelled, not silently converted.

Repository SQL uses bound parameters, never string interpolation. Multi-dimension metric keys are JSON-encoded, so values containing `|`
cannot collide. Report HTML escapes every dynamic value and uses no external images, stylesheets, scripts or tracking pixels. The desktop
does not embed report HTML in its webview: `open_path` validates an absolute path, requires it under an approved root and enforces an
extension allow-list before handing the file to the OS handler.

## Desktop shell boundary

The webview can invoke only a fixed command table with validated arguments. It cannot pass an executable, a shell string, a raw environment
map or a path outside the approved roots. All engine calls use an argv array, an absolute canonical `--config`, `--json`, a bounded timeout
and `cwd = config parent`. A timeout kills the exact child handle or PID; there is no wildcard process cleanup, because several LV24
applications can run at once.

The child environment is filtered. Inherited names include the platform basics (`PATH`, `SYSTEMROOT`, `HOME`, `APPDATA`, proxy and CA
variables), the Linux Secret Service variables (`DBUS_SESSION_BUS_ADDRESS`, `XDG_RUNTIME_DIR`, `XDG_CONFIG_HOME`, `XDG_DATA_HOME`,
`XDG_CACHE_HOME`, `TMPDIR`) and every `LV24_SEO_*` name. Unrelated host variables are dropped.

Configuration and settings writes are durable and private: build a `toml_edit` patch, write a temporary `0600` file next to the target, fsync it,
validate it with `lv24-seo config show`, create a timestamped `0600` backup (keeping the last five) and fsync it, rename, then fsync
the parent directory and re-read the redacted effective config. A failed validation leaves the original contents and mtime unchanged.
Reads are bounded at 8 MiB and reject a non-regular or oversized file. Settings load per field, so one malformed value does not discard
the rest. A stale saved config path is tolerated and reported as missing. Windows reserved device names and trailing dots or spaces are
rejected in every path component. There is no raw editor; edits go through validated Settings forms and field-level patches.

A new config path may only become active through the native dialog: `pick_config` records the chosen file and `settings_set` rejects any
other `.toml` with `PATH_NOT_APPROVED`, so a compromised webview cannot redirect `config_write` or `config_patch` at an arbitrary file. A
`storage.data_dir` naming a UNC share or a `\\?\`/`\\.\` device is rejected with `INVALID_PATH` before it is resolved, because joining it
to the config directory would hide the share prefix and open an SMB connection on the UI thread. On Windows, config drafts and backups get
an explicit owner-only DACL instead of inheriting a directory ACL that may grant other users read access to a file holding tokens.

Workspace, report, doctor and secret state is cleared when the workspace changes or the engine goes offline, so a previous project's
data is never shown against a new workspace. Actions that cannot succeed are disabled rather than failing on click. The en/ru/zh
catalogues are at parity; a missing key is a test failure.

The production webview CSP has no remote scripts, styles, fonts, images or connect targets; it allows self-hosted assets, inline styles, app-asset/data images and IPC. `withGlobalTauri` is false, and the UI uses typed API imports. There is no local HTTP API in `0.3.0`; a future one would need its own authentication and loopback binding.

## Updater trust

Updater payloads use a free Ed25519/minisign key, separate from OS code signing. The updater endpoint is an HTTPS GitHub Releases URL configured in `src-tauri/tauri.conf.json`; the public key is embedded there too.
The private key is a repository secret passed only to the build step. `requireSignedVersion` is enabled, so the announced version is bound
to the signed package. HTTPS protects transport; the signature is the trust anchor.

The updater accepts only a version greater than the running one, so it cannot downgrade. It never downloads or installs on its own: the user
presses **Download and install**, and an unsaved configuration draft disables the button. A signature failure blocks that artifact, marks
the error as non-retryable and points to the release page; it is never downgraded to an offline warning or retried automatically.

Immediately before the installer starts, the shell stops the engine sidecar PIDs **this app instance registered**. The sidecar lives
inside the installed resource directory, so a live process keeps it locked and breaks the NSIS update. Only exact tracked PIDs are
stopped; nothing is matched by image name, so another installed copy, a portable build or a terminal run is untouched. A cleanup
failure blocks the install with `UPDATE_ENGINE_BUSY` instead of launching an installer that will fail halfway.

The webview cannot download or install an update itself. Its capability list contains `updater:allow-check` only; `update_install` in the
shell re-checks the endpoint, refuses a version that differs from the one the user saw (`UPDATE_VERSION_MISMATCH`), downloads, verifies
the signature and only then starts the installer. `update_cancel` drops the download before the installer starts and returns
`UPDATE_CANCELLED`; once installation has begun it returns `false`, so the panel never claims a cancellation that did not
happen.

Auto-update works only for Windows NSIS, macOS `.app` and Linux AppImage. deb, rpm, MSI and the portable ZIP are manual-only: the UI
disables the in-app installer and links to the release page. `0.1.0` has no updater, endpoint or public key, so its users install `0.3.0`
manually once.

OS package signing is separate. By default, Windows builds have no Authenticode signature, macOS builds are ad-hoc signed only, and Linux packages are
unsigned. The updater signature does not make an OS package trusted to SmartScreen, Gatekeeper or a distribution policy.

## Supply chain

Dependencies are pinned by `package-lock.json`, `Cargo.lock` and the engine/PyInstaller pin in `scripts/cli-checksums.json`. Engine CI actions are
SHA-pinned; desktop workflow actions are version-tagged. Downloaded release tools have checksums, and secret scanning runs in review. Release artifacts are checksummed before
publication; `SHA256SUMS.txt` lists checksums for every other published asset, including updater signatures and `latest.json`.

The sidecar is a PyInstaller **onedir** tree, not onefile. `scripts/verify-sidecar.mjs` checks the executable and the exact engine version.
The checksum policy is rebuild-aware: a reviewed local build has a strict SHA-256 pin, while CI records the actual hash of its
non-reproducible rebuild in `sidecar-checksums-<target>.json`. Those reports are CI evidence, not release assets. A `null` pin means “not
reviewed yet”, not “verified”.

The release workflow is manual and owner-gated, with no push, pull-request or tag triggers. It uses standard GitHub-hosted runners and free
minutes only. The project does not buy code-signing certificates, notarization or paid runners.

## Reporting a vulnerability

Use a private GitHub security advisory on the affected repository. Do not open a public issue with credentials, customer queries or exploit
details. The canonical contact and the supported-version policy live in `SECURITY.md` in each repository.

Include the product (engine or desktop), the exact version, the operating system, the install method and a minimal reproduction. Remove
tokens, cookies, `Authorization` headers, `LV24_SEO_WRITE_SECRET`, `.env` contents, `data/secrets.json` and service-account JSON before
sending. A secret that was exposed should be rotated, not merely deleted from the latest commit.

See [Architecture](/architecture/) for the trust boundaries and [Releases and updates](/release/) for the signed updater matrix.

Source: `_source/engine-security.md`, `_source/desktop-security.md`, `_source/engine-architecture.md`, `_source/desktop-architecture.md`, `_source/engine-auth.md`, `_source/engine-releases-0.15.2.md`, `_source/engine-releases-0.15.1.md`, `_source/engine-releases-0.15.0.md`, `_source/engine-releases-0.14.1.md`, `_source/engine-releases-0.14.0.md`, `_source/engine-releases-0.13.1.md`, `_source/engine-releases-0.13.0.md`, `_source/engine-releases-0.12.2.md`, `_source/engine-releases-0.12.0.md`, `_source/engine-releases-0.11.0.md`, `_source/engine-releases-0.5.3.md`, `_source/desktop-releases-0.9.8.md`, `_source/desktop-releases-0.9.7.md`, `_source/desktop-releases-0.9.6.md`, `_source/desktop-releases-0.9.5.md`, `_source/desktop-releases-0.9.4.md`, `_source/desktop-releases-0.9.3.md`, `_source/desktop-releases-0.9.2.md`, `_source/desktop-releases-0.9.1.md`, `_source/desktop-releases-0.9.0.md`, `_source/desktop-releases-0.2.2.md`, `_source/desktop-releases-0.2.3.md`.
