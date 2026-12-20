// Refresh active portal release facts from verified public releases.
// Supports an engine refresh, a Desktop refresh on an unchanged engine line,
// and a full refresh after a new Desktop release is published.
//
//   node scripts/refresh-release.mjs --facts <verified-facts.json>          # dry run
//   node scripts/refresh-release.mjs --facts <verified-facts.json> --apply  # write
//
// Optional: --engine-repo <path>, --desktop-repo <path>.
// Defaults resolve the sibling checkouts from the worktree parent:
//   ../main and ../lv24-seo-optimizer-desktop
//
// Facts shape (no version claims are invented here; tag SHAs, asset names,
// bundled engine and registry state are verified live):
// {
//   "verified_at": "YYYY-MM-DD",
//   "engine": { "version": "0.18.2", "tag": "v0.18.2", "run": 123,
//               "sha": "<optional expected commit>", "notes": "docs/releases/0.18.2.md" },
//   // Desktop 0.11.1 refresh while engine 0.18.2 stays published:
//   // `notes` is the exact historical tagged blob; it may remain candidate-at-build
//   // wording (immutable tags must not be rewritten). `post_release` is a separate
//   // verified post-release commit on public main descending from the tag and
//   // supplies the final published notes blob; sources are never mixed.
//   // Final notes must be the canonical docs/releases/<version>.md file with
//   // title `# LV24 SEO Optimizer Desktop <version>` and an explicit
//   // `**Status: released (YYYY-MM-DD).**` line (valid calendar date; when the
//   // public release API supplies published_at, the UTC date must match).
//   "desktop": { "version": "0.11.1", "tag": "v0.11.1", "run": 123,
//                "sha": "<expected tag commit>", "bundled_engine": "0.18.2",
//                "min_engine": "0.18.2", "notes": "docs/releases/0.11.1.md",
//                "post_release": { "commit": "<40-hex verified post-release commit>",
//                                  "notes": "docs/releases/0.11.1.md" } },
//   "highlights": { "en": ["..."], "ru": ["..."], "zh": ["..."] }
// }
//
// Refuses a dirty worktree, unpublished/missing tags or releases, unverified
// registry entries, unexpected asset names, missing final post-release notes,
// or hardcoded stale SHAs. Signatures/flags in synthetic tests are metadata
// shape fixtures only; this script does not perform cryptographic verification.
// Dry run is the default; --apply writes the planned changes and leaves
// historical release notes, the baseline snapshot and earlier refresh sections untouched.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PARENT = resolve(ROOT, '..');
const ENGINE_REPO_SLUG = 'LevapVeeskela/lv24-seo-optimizer';
const DESKTOP_REPO_SLUG = 'LevapVeeskela/lv24-seo-optimizer-desktop';
const ENGINE_GH = `https://github.com/${ENGINE_REPO_SLUG}`;
const DESKTOP_GH = `https://github.com/${DESKTOP_REPO_SLUG}`;
const OLD = { engine: '0.18.2', desktop: '0.11.0' };
const TARGET = { engine: '0.18.2', desktop: '0.11.1', desktopCurrent: '0.11.0' };

let apply = false;
let factsPath = null;
let engineRepo = join(PARENT, 'main');
let desktopRepo = join(PARENT, 'lv24-seo-optimizer-desktop');

function fail(message) {
  console.error(`ERROR: ${message}`);
  process.exit(1);
}
function require(value, message) {
  if (!value) fail(message);
}
function run(cmd, args, opts = {}) {
  try {
    return execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], ...opts }).trim();
  } catch (error) {
    const detail = error.stderr ? String(error.stderr).trim() : error.message;
    throw new Error(`${cmd} ${args.join(' ')}: ${detail}`);
  }
}
function git(repo, args) {
  return run('git', ['-C', repo, ...args]);
}
function gitRaw(repo, args) {
  try {
    return execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  } catch (error) {
    const detail = error.stderr ? String(error.stderr).trim() : error.message;
    throw new Error(`git -C ${repo} ${args.join(' ')}: ${detail}`);
  }
}
function gh(args) {
  return run('gh', args, { cwd: ROOT });
}
function normalize(text) {
  return text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
}
function rel(path) {
  return relative(ROOT, path).replace(/\\/g, '/');
}
function walkDocs(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== '.vitepress' && entry.name !== 'dist') walkDocs(full, out);
    } else if (entry.name.endsWith('.md')) out.push(full);
  }
  return out;
}

const original = new Map();
const planned = new Map();
function get(relPath) {
  if (!planned.has(relPath)) {
    const full = join(ROOT, relPath);
    const text = normalize(readFileSync(full, 'utf8'));
    original.set(relPath, text);
    planned.set(relPath, text);
  }
  return planned.get(relPath);
}
function put(relPath, text) {
  if (!original.has(relPath)) {
    const full = join(ROOT, relPath);
    original.set(relPath, existsSync(full) ? normalize(readFileSync(full, 'utf8')) : null);
  }
  planned.set(relPath, text);
}
function replaceIn(relPath, regex, replacement, label, min = 1) {
  const before = get(relPath);
  let count = 0;
  const after = before.replace(regex, (...args) => {
    count += 1;
    return typeof replacement === 'function' ? replacement(...args) : replacement;
  });
  require(count >= min, `${relPath}: expected ${label} (${count} match(es))`);
  put(relPath, after);
  return count;
}
function short(sha) {
  return sha.slice(0, 9);
}

async function fetchJson(url) {
  const response = await fetch(url, { headers: { 'user-agent': 'lv24-docs-release-refresh' } });
  if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
  return response.json();
}

async function verifyRegistries(version) {
  const pypi = await fetchJson('https://pypi.org/pypi/lv24-seo/json');
  require(pypi?.releases?.[version]?.length > 0, `PyPI has no files for lv24-seo ${version}`);
  const npm = await fetchJson('https://registry.npmjs.org/@lv24/seo');
  require(Boolean(npm?.versions?.[version]), `npm has no @lv24/seo ${version}`);
  let cursor = null;
  let mcpFound = false;
  for (let page = 0; page < 100 && !mcpFound; page += 1) {
    const url = new URL('https://registry.modelcontextprotocol.io/v0/servers');
    url.searchParams.set('search', 'io.github.LevapVeeskela/lv24-seo');
    if (cursor) url.searchParams.set('cursor', cursor);
    const body = await fetchJson(url.toString());
    for (const row of body?.servers || []) {
      const s = row?.server || row;
      if (s?.name === 'io.github.LevapVeeskela/lv24-seo' && s?.version === version) {
        mcpFound = true;
        break;
      }
    }
    cursor = body?.metadata?.nextCursor || null;
    if (!cursor) break;
  }
  require(mcpFound, `MCP Registry has no io.github.LevapVeeskela/lv24-seo ${version}`);
  return ['pypi', 'npm', 'mcp'];
}

function remoteTagCommit(repo, tag) {
  const out = git(repo, ['ls-remote', 'origin', `refs/tags/${tag}`, `refs/tags/${tag}^{}`]);
  require(out, `Remote tag ${tag} not found in ${repo}`);
  const lines = out.split(/\r?\n/);
  const peeled = lines.find((l) => l.endsWith(`${tag}^{}`));
  const plain = lines.find((l) => l.endsWith(`\trefs/tags/${tag}`));
  const chosen = peeled || plain;
  require(chosen, `Cannot resolve remote tag ${tag}`);
  return chosen.split(/\s+/)[0];
}

function localTagCommit(repo, tag) {
  return git(repo, ['rev-parse', '--verify', `${tag}^{commit}`]);
}

async function verifyRun(runId, slug, expectedSha, label) {
  require(/^\d+$/.test(String(runId || '')), `${label} run ID must be numeric`);
  let run;
  try {
    run = JSON.parse(gh(['api', `repos/${slug}/actions/runs/${runId}`]));
  } catch (error) {
    fail(`${label} run ${runId} is not readable: ${error.message}`);
  }
  const jobs = JSON.parse(gh(['api', `repos/${slug}/actions/runs/${runId}/jobs?per_page=100`]));
  const successful = (namePart) => (jobs.jobs || []).some((j) => j.name.toLowerCase().includes(namePart.toLowerCase()) && j.conclusion === 'success');
  require(run.status === 'completed', `${label} run ${runId} is not completed`);
  if (expectedSha) require(run.head_sha === expectedSha, `${label} run ${runId} head ${run.head_sha} != tag commit ${expectedSha}`);
  if (slug === ENGINE_REPO_SLUG) {
    require(successful('publish to PyPI') && successful('publish to MCP Registry'),
      `${label} run ${runId} lacks successful PyPI/MCP publish jobs`);
  } else {
    require(run.conclusion === 'success', `${label} run ${runId} conclusion is ${run.conclusion}`);
  }
  console.log(`${label} run ${runId}: head=${run.head_sha} conclusion=${run.conclusion} workflow=${run.name}`);
  return run;
}

function fetchReleaseAsset(repoSlug, assetId) {
  return gh(['api', '-H', 'Accept: application/octet-stream', `repos/${repoSlug}/releases/assets/${assetId}`]);
}

function versionScopeLineUpdate(line, facts) {
  const { e, d, engineBundled, desktopChanged } = facts;
  let next = line.replace(/(\d{4}-\d{2}-\d{2})/, facts.date);
  next = next.replace(/\[[^\]]+\]\(https:\/\/pypi\.org\/project\/lv24-seo\/[^)]+\)/g,
    `[${e.version}](https://pypi.org/project/lv24-seo/${e.version}/)`);
  next = next.replace(/\[[^\]]+\]\(https:\/\/github\.com\/LevapVeeskela\/lv24-seo-optimizer-desktop\/releases\/tag\/v[^)]+\)/g,
    `[${d.version}](https://github.com/LevapVeeskela/lv24-seo-optimizer-desktop/releases/tag/v${d.version})`);
  next = next.replace(/https:\/\/github\.com\/LevapVeeskela\/lv24-seo-optimizer\/tree\/v[^/]+\/docs/g,
    `https://github.com/LevapVeeskela/lv24-seo-optimizer/tree/v${e.version}/docs`);
  next = next.replace(/(\(bundled engine |\(встроенный движок |（内置引擎 )[^)）]+/, `$1${engineBundled}`);
  if (desktopChanged) next = next.replace('remains the published desktop release', 'is the published desktop release');
  return next;
}

export function releaseSection(lang, facts) {
  const { e, d, engineBundled, engineSha, desktopSha, date, highlights, desktopNew } = facts;
  const py = `https://pypi.org/project/lv24-seo/${e.version}/`;
  const npm = `https://www.npmjs.com/package/@lv24/seo/v/${e.version}`;
  const erun = `${ENGINE_GH}/actions/runs/${e.run}`;
  const erel = `${ENGINE_GH}/releases/tag/${e.tag}`;
  const drel = `${DESKTOP_GH}/releases/tag/${d.tag}`;
  const enotes = `${ENGINE_GH}/blob/${e.tag}/${e.notes}`;
  const dnotes = desktopNew
    ? `${DESKTOP_GH}/blob/${facts.desktopPublishedNotesCommit}/${facts.desktopPublishedNotesPath}`
    : '';
  const bullets = (highlights?.[lang] || []).map((text) => `- ${text}`);
  const headings = {
    en: `## Verified release status (${date})`,
    ru: `## Проверенный статус релизов (${date})`,
    zh: `## 已验证的发布状态（${date}）`,
  };
  const unchangedDesktop = {
    en: `Desktop **${d.version}** remains the published desktop release ([GitHub Releases](${drel})) and bundles engine **${engineBundled}**; ${TARGET.desktop} is not yet published.`,
    ru: `Desktop **${d.version}** остаётся опубликованным релизом Desktop ([GitHub Releases](${drel})) и включает движок **${engineBundled}**; ${TARGET.desktop} ещё не опубликован.`,
    zh: `桌面版 **${d.version}** 仍为已发布的桌面版本（[GitHub Releases](${drel})），内置引擎 **${engineBundled}**；${TARGET.desktop} 尚未发布。`,
  };
  const publishedDesktop = {
    en: `Desktop **${d.version}** is published in [GitHub Releases](${drel}) and bundles engine **${engineBundled}**; the release asset set, \`latest.json\` and the \`SHA256SUMS.txt\` manifest were verified (tag \`${d.tag}\`, \`${short(desktopSha)}\`).`,
    ru: `Desktop **${d.version}** опубликован в [GitHub Releases](${drel}) и включает движок **${engineBundled}**; набор релизных файлов, \`latest.json\` и манифест \`SHA256SUMS.txt\` проверены (тег \`${d.tag}\`, \`${short(desktopSha)}\`).`,
    zh: `桌面版 **${d.version}** 已在 [GitHub Releases](${drel}) 发布，内置引擎 **${engineBundled}**；发布资源集合、\`latest.json\` 与 \`SHA256SUMS.txt\` 清单均已核对（标签 \`${d.tag}\`，\`${short(desktopSha)}\`）。`,
  };
  const baseBullets = {
    en: ['- SQLite schema 17 and the 20-tool MCP contract are unchanged; stop old writers and verify a backup before upgrading, and do not downgrade a migrated database.'],
    ru: ['- SQLite schema 17 и контракт из 20 MCP-инструментов не меняются; остановите старые процессы записи и проверьте резервную копию перед обновлением; не понижайте версию мигрированной базы.'],
    zh: ['- SQLite schema 17 与 20 个 MCP 工具契约保持不变；升级前请停止旧写入进程并验证备份，不要降级已迁移的数据库。'],
  };
  const notesLines = {
    en: desktopNew ? `- [Engine release notes](${enotes}) · [Desktop release notes](${dnotes})` : `- [Engine release notes](${enotes})`,
    ru: desktopNew ? `- [Примечания к релизу движка](${enotes}) · [Примечания к релизу Desktop](${dnotes})` : `- [Примечания к релизу движка](${enotes})`,
    zh: desktopNew ? `- [引擎发布说明](${enotes}) · [桌面版发布说明](${dnotes})` : `- [引擎发布说明](${enotes})`,
  };
  const body = {
    en: [
      `Engine **${e.version}** is published on [PyPI](${py}), [npm](${npm}), and the MCP Registry. Its artifacts were verified against the [tagged release workflow](${erun}) at tag \`${e.tag}\` (\`${short(engineSha)}\`). See the [GitHub Release](${erel}). ${desktopNew ? publishedDesktop.en : unchangedDesktop.en}`,
      '',
      notesLines.en,
      ...baseBullets.en,
      ...bullets,
    ],
    ru: [
      `Движок **${e.version}** опубликован на [PyPI](${py}), [npm](${npm}) и в MCP Registry. Артефакты сверены с [релизным workflow](${erun}) для тега \`${e.tag}\` (\`${short(engineSha)}\`). См. [GitHub Release](${erel}). ${desktopNew ? publishedDesktop.ru : unchangedDesktop.ru}`,
      '',
      notesLines.ru,
      ...baseBullets.ru,
      ...bullets,
    ],
    zh: [
      `引擎 **${e.version}** 已在 [PyPI](${py})、[npm](${npm}) 和 MCP Registry 发布。制品已与标签 \`${e.tag}\`（\`${short(engineSha)}\`）的[发布工作流](${erun})核对。参见 [GitHub Release](${erel})。${desktopNew ? publishedDesktop.zh : unchangedDesktop.zh}`,
      '',
      notesLines.zh,
      ...baseBullets.zh,
      ...bullets,
    ],
  };
  return [headings[lang], '', ...body[lang], ''];
}

function exactAssetMatches(names, pattern, count, label) {
  const matches = names.filter((name) => pattern.test(name));
  if (matches.length !== count) {
    throw new Error(`${label}: expected ${count}, found ${matches.length}${matches.length ? ` (${matches.join(', ')})` : ''}`);
  }
  return matches;
}

const CANDIDATE_RELEASE_PATTERNS = [
  ['release candidate', /\brelease candidate\b/i],
  ['patch candidate; not published', /\bpatch candidate;\s*not published\b/i],
  ['source candidate only', /\bsource candidate only\b/i],
  ['remains the published version', /\bremains the published (?:desktop )?(?:version|release)\b/i],
  ['sidecar checksums have been reset', /\bsidecar checksums have been reset\b/i],
  ['regenerate from actual released builds', /\bregenerate from actual released builds\b/i],
  ['before shipping', /\bbefore shipping\b/i],
  ['unchanged until qualification', /\bunchanged until qualification\b/i],
  ['Do not advertise ... verified before testing it', /\bdo not advertise\b[^\n]*\bverified\b[^\n]*\bbefore testing it\b/i],
  ['needs repository-owner approval', /\bneeds repository-owner approval\b/i],
  ['pending release qualification', /\bpending release qualification\b/i],
];

function candidateReleaseMarkers(text) {
  const normalized = normalize(String(text || ''));
  return CANDIDATE_RELEASE_PATTERNS.filter(([, pattern]) => pattern.test(normalized)).map(([name]) => name);
}

export function classifyReleaseNotes(text) {
  const normalized = normalize(String(text || ''));
  if (!normalized.trim()) throw new Error('release notes is empty');
  const candidateMarkers = candidateReleaseMarkers(normalized);
  return {
    status: candidateMarkers.length > 0 ? 'candidate-at-build' : 'published-at-tag',
    candidateMarkers,
  };
}

export function assertPublishedReleaseNotes(text, label = 'release notes') {
  const normalized = normalize(String(text || ''));
  if (!normalized.trim()) throw new Error(`${label} is empty`);
  for (const [name, pattern] of CANDIDATE_RELEASE_PATTERNS) {
    if (pattern.test(normalized)) {
      throw new Error(`${label} is not a published release note: contains candidate/unpublished wording (${name})`);
    }
  }
  return true;
}

export function validateDesktopPostRelease(postRelease, { tagCommit = null, defaultNotes = 'docs/releases/0.11.1.md' } = {}) {
  if (!postRelease || typeof postRelease !== 'object' || Array.isArray(postRelease)) {
    throw new Error('facts.desktop.post_release {commit, notes} is required for a new Desktop publication; a tagged blob may remain candidate-at-build');
  }
  const commit = String(postRelease.commit || '').toLowerCase();
  if (!/^[0-9a-f]{40}$/.test(commit)) {
    throw new Error('facts.desktop.post_release.commit must be a 40-character commit SHA');
  }
  if (tagCommit && commit === String(tagCommit).toLowerCase()) {
    throw new Error('facts.desktop.post_release.commit must be a separate post-release commit, not the tag commit');
  }
  const notes = postRelease.notes === undefined ? defaultNotes : postRelease.notes;
  if (typeof notes !== 'string' || !notes.trim() || notes.startsWith('/') || notes.includes('\\') || notes.split('/').includes('..')) {
    throw new Error('facts.desktop.post_release.notes must be a repository-relative path');
  }
  return { commit, notes };
}

function assertCalendarDate(value, label) {
  const date = new Date(`${value}T00:00:00Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new Error(`${label} is invalid`);
  }
}

function assertVerifiedPublishedAt(publishedAt, releasedDate) {
  const normalized = String(publishedAt);
  const canonical = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/;
  const pad = normalized.replace(/\.(\d+)Z$/, (_, fraction) => `.${fraction.padEnd(3, '0')}Z`);
  const expected = pad.includes('.') ? pad : pad.replace(/Z$/, '.000Z');
  const date = new Date(normalized);
  if (!canonical.test(normalized) || !Number.isFinite(date.getTime()) || date.toISOString() !== expected) {
    throw new Error('Verified release published_at is not a valid UTC timestamp');
  }
  const publishedDate = normalized.slice(0, 10);
  if (publishedDate !== releasedDate) {
    throw new Error(`Post-release notes release date ${releasedDate} does not match verified published_at date ${publishedDate}`);
  }
}

export function buildDesktopProvenance({
  version,
  tag,
  tagCommit,
  tagNotesPath,
  tagNotesText,
  postReleaseCommit,
  postReleaseNotesPath,
  postReleaseNotesText,
  postReleaseDescendsFromTag,
  postReleaseOnMain,
  verifiedPublishedAt = null,
}) {
  const tagText = normalize(String(tagNotesText || ''));
  if (!tagText.trim()) throw new Error('Tagged desktop release notes are empty');
  const taggedClass = classifyReleaseNotes(tagNotesText);
  const commit = String(postReleaseCommit || '').toLowerCase();
  if (!/^[0-9a-f]{40}$/.test(commit)) throw new Error('Post-release commit must be a 40-character commit SHA');
  if (commit === String(tagCommit).toLowerCase()) {
    throw new Error('Post-release commit must be a separate commit, not the tag commit');
  }
  if (postReleaseDescendsFromTag !== true) {
    throw new Error(`Post-release commit ${commit} is not a verified descendant of tag ${tag} (${tagCommit})`);
  }
  if (postReleaseOnMain !== true) {
    throw new Error(`Post-release commit ${commit} is not reachable from public main`);
  }
  const publishedText = normalize(String(postReleaseNotesText || ''));
  if (!publishedText.trim()) throw new Error('Post-release desktop notes are empty');
  assertPublishedReleaseNotes(postReleaseNotesText, `Desktop post-release ${commit}:${postReleaseNotesPath}`);
  // Bind final notes to the canonical versioned document, version title,
  // explicit released calendar status, and optionally the verified public
  // release timestamp. Historical tagged snapshots are never mutated by this.
  if (postReleaseNotesPath !== `docs/releases/${version}.md`) {
    throw new Error('Post-release notes path does not match release version');
  }
  if (publishedText.split('\n')[0] !== `# LV24 SEO Optimizer Desktop ${version}`) {
    throw new Error('Post-release notes title does not match release version');
  }
  const status = publishedText.match(/^\*\*Status: released \((\d{4}-\d{2}-\d{2})\)\.\*\*/m);
  if (!status) throw new Error('Post-release notes require explicit released status');
  if ([...publishedText.matchAll(/^\*\*Status: released \(/gm)].length !== 1) throw new Error('Post-release notes require exactly one released status');
  assertCalendarDate(status[1], 'Post-release notes release date');
  if (verifiedPublishedAt !== null && verifiedPublishedAt !== undefined) {
    assertVerifiedPublishedAt(verifiedPublishedAt, status[1]);
  }
  const sha256 = (text) => createHash('sha256').update(text, 'utf8').digest('hex');
  return {
    tagged: {
      path: `_source/desktop-${version}-release.md`,
      source: `tag ${tag}`,
      commit: String(tagCommit).toLowerCase(),
      notesPath: tagNotesPath,
      status: taggedClass.status,
      candidateMarkers: taggedClass.candidateMarkers,
      sha256: sha256(tagNotesText),
    },
    published: {
      path: `_source/desktop-${version}-published-notes.md`,
      source: 'verified post-release commit',
      commit,
      notesPath: postReleaseNotesPath,
      status: 'published',
      sha256: sha256(postReleaseNotesText),
    },
  };
}

export function buildRefreshSection({ date, engine = null, desktop = null }) {
  const rows = [];
  if (engine) {
    const engineStatusNote = engine.status === 'candidate-at-build'
      ? '`candidate-at-build` wording retained as historical provenance; publication verified separately'
      : `\`${engine.status}\`; publication verified separately`;
    rows.push(`| \`engine-${engine.version}-release.md\` | exact tagged release notes blob | \`lv24-seo-optimizer\` \`${engine.tag}\` | \`${engine.commit}\` | ${engineStatusNote} |`);
  }
  let paragraph = 'The files below are exact Git blobs from verified release sources. They do not replace the baseline snapshot or the 2026-12-14 supplement. Tagged release notes can contain `candidate-at-build` wording; that wording is retained as historical provenance only and is not publication evidence. Publication status was verified separately against the registries, GitHub Releases, validated release assets and the completed release run. Final published notes are bound to the canonical `docs/releases/<version>.md` path, the versioned Desktop title, an explicit `**Status: released (YYYY-MM-DD).**` line with a valid calendar date, and the public release `published_at` UTC date when provided.';
  if (desktop) {
    const taggedNote = desktop.taggedStatus === 'candidate-at-build'
      ? '`candidate-at-build` wording retained as historical provenance; not publication evidence'
      : `\`${desktop.taggedStatus}\`; publication status verified separately`;
    rows.push(`| \`desktop-${desktop.version}-release.md\` | exact historical tagged notes blob | \`lv24-seo-optimizer-desktop\` \`${desktop.tag}\` | \`${desktop.tagCommit}\` | ${taggedNote} |`);
    rows.push(`| \`desktop-${desktop.version}-published-notes.md\` | final published notes blob | verified post-release commit descending from \`${desktop.tag}\` | \`${desktop.publishedCommit}\` | \`published\`; verified final notes, separate source from tagged blob |`);
    paragraph += ` For Desktop ${desktop.version}, the historical tagged blob and final published notes are separate files from separate sources: \`desktop-${desktop.version}-release.md\` is the exact \`${desktop.tag}:${desktop.notesPath}\` blob from commit \`${desktop.tagCommit}\` (\`${desktop.taggedStatus}\`), while \`desktop-${desktop.version}-published-notes.md\` is the exact \`${desktop.publishedNotesPath}\` blob from verified post-release commit \`${desktop.publishedCommit}\`, a public \`main\` commit descending from the tag; the two sources are not mixed.`;
  }
  return [
    `## Verified release refresh (${date})`,
    '',
    paragraph,
    '',
    '| File | Role | Source | Commit | Status |',
    '|---|---|---|---|---|',
    ...rows,
  ].join('\n');
}

export function parseSha256Sums(text, sumsFile = 'SHA256SUMS.txt') {
  const normalized = normalize(String(text || '')).trim();
  if (!normalized) throw new Error(`${sumsFile} is empty`);
  const entries = new Map();
  for (const [index, rawLine] of normalized.split('\n').entries()) {
    const line = rawLine.trimEnd();
    const match = line.match(/^([a-f0-9]{64}) {2}([^\s/\\].*)$/);
    if (!match) throw new Error(`${sumsFile}:${index + 1}: malformed checksum line`);
    const [, digest, name] = match;
    if (/^0{64}$/.test(digest)) throw new Error(`${sumsFile}:${index + 1}: placeholder all-zero digest for ${name}`);
    if (entries.has(name)) throw new Error(`${sumsFile}: duplicate entry for ${name}`);
    entries.set(name, digest);
  }
  return { entries, names: new Set(entries.keys()) };
}

export function validateLatestJson(latest, { version, tag, repoSlug = DESKTOP_REPO_SLUG, assetNames, sumsNames }) {
  if (!latest || typeof latest !== 'object' || Array.isArray(latest)) {
    throw new Error('latest.json must be a JSON object');
  }
  if (latest.version !== version) throw new Error(`latest.json version ${latest.version} != ${version}`);
  if (typeof latest.pub_date !== 'string' || !latest.pub_date.endsWith('Z')) {
    throw new Error('latest.json pub_date is not RFC3339 UTC');
  }
  if (!latest.platforms || typeof latest.platforms !== 'object' || Array.isArray(latest.platforms)) {
    throw new Error('latest.json platforms must be an object');
  }
  const required = [
    'windows-x86_64', 'linux-x86_64', 'darwin-aarch64', 'darwin-x86_64',
    'windows-x86_64-nsis', 'linux-x86_64-appimage', 'darwin-aarch64-app', 'darwin-x86_64-app',
  ];
  for (const key of required) {
    if (!latest.platforms[key]) throw new Error(`latest.json missing platform ${key}`);
  }
  const prefix = `https://github.com/${repoSlug}/releases/download/${tag}/`;
  for (const [key, entry] of Object.entries(latest.platforms)) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      throw new Error(`latest.json platform ${key} must be an object`);
    }
    if (typeof entry.signature !== 'string' || entry.signature.length < 64) {
      throw new Error(`latest.json: ${key} signature is missing or too short`);
    }
    if (typeof entry.url !== 'string' || !entry.url.startsWith(prefix)) {
      throw new Error(`latest.json: ${key} URL is not under ${prefix}`);
    }
    const asset = entry.url.slice(prefix.length);
    if (!asset || asset.includes('/') || asset.includes('\\')) {
      throw new Error(`latest.json: ${key} references an invalid asset path`);
    }
    if (!assetNames.has(asset)) throw new Error(`latest.json: ${key} references missing asset ${asset}`);
    if (!sumsNames.has(asset)) throw new Error(`latest.json: ${key} asset ${asset} is not covered by SHA256SUMS.txt`);
  }
  if (version === TARGET.desktop) {
    const canonical = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/;
    const date = new Date(latest.pub_date);
    const normalizedDate = latest.pub_date.replace(/\.(\d+)Z$/, (_, fraction) => '.' + fraction.padEnd(3, '0') + 'Z');
    const expectedDate = normalizedDate.includes('.') ? normalizedDate : normalizedDate.replace(/Z$/, '.000Z');
    if (!canonical.test(latest.pub_date) || !Number.isFinite(date.valueOf()) || date.toISOString() !== expectedDate) {
      throw new Error('latest.json pub_date is not a valid UTC calendar date');
    }
    const base = 'LV24.SEO.Optimizer';
    const platformAssets = {
      'windows-x86_64': base+'_'+version+'_x64-setup.exe',
      'linux-x86_64': base+'_'+version+'_amd64.AppImage',
      'linux-x86_64-deb': base+'_'+version+'_amd64.deb',
      'linux-x86_64-rpm': base+'-'+version+'-1.x86_64.rpm',
      'darwin-aarch64': base+'_'+version+'_aarch64.app.tar.gz',
      'darwin-x86_64': base+'_'+version+'_x64.app.tar.gz',
    };
    const aliases = {
      'windows-x86_64-nsis':'windows-x86_64',
      'linux-x86_64-appimage':'linux-x86_64',
      'darwin-aarch64-app':'darwin-aarch64',
      'darwin-x86_64-app':'darwin-x86_64',
    };
    for (const [alias,key] of Object.entries(aliases)) platformAssets[alias]=platformAssets[key];
    if (Object.keys(latest.platforms).length !== Object.keys(platformAssets).length) throw new Error('latest.json unexpected platform inventory');
    for (const [key,asset] of Object.entries(platformAssets)) {
      if (latest.platforms[key]?.url !== prefix+asset) throw new Error('latest.json wrong platform asset: '+key);
    }
    for (const [alias,key] of Object.entries(aliases)) {
      if (latest.platforms[alias].signature !== latest.platforms[key].signature) throw new Error('latest.json alias signature mismatch: '+alias);
    }
  }
  return Object.keys(latest.platforms).length;
}

export function validateDesktopReleaseContract({
  version, tag, repoSlug = DESKTOP_REPO_SLUG, assetNames, latest, sumsText, sumsFile = 'SHA256SUMS.txt',
}) {
  const names = [...assetNames];
  if (new Set(names).size !== names.length) throw new Error('duplicate release asset names');
  const assets = new Set(names);
  if (!assets.has('latest.json')) throw new Error('Desktop release lacks latest.json');
  if (!assets.has(sumsFile)) throw new Error(`Desktop release lacks ${sumsFile}`);
  for (const name of names) {
    if (name !== 'latest.json' && name !== sumsFile && !name.includes(version)) {
      throw new Error(`Release asset ${name} does not carry version ${version}`);
    }
  }
  const [setup] = exactAssetMatches(names, /-setup\.exe$/, 1, 'Windows NSIS installer');
  if (!assets.has(`${setup}.sig`)) throw new Error(`Windows NSIS installer signature missing: ${setup}.sig`);
  const [portable] = exactAssetMatches(names, /-portable\.zip$/, 1, 'Windows portable ZIP');
  if (!assets.has(`${portable}.sha256`)) throw new Error(`Windows portable checksum missing: ${portable}.sha256`);
  const [appImage] = exactAssetMatches(names, /\.AppImage$/, 1, 'Linux AppImage');
  if (!assets.has(`${appImage}.sig`)) throw new Error(`Linux AppImage updater signature missing: ${appImage}.sig`);
  exactAssetMatches(names, /\.deb$/, 1, 'Linux deb package');
  exactAssetMatches(names, /\.rpm$/, 1, 'Linux rpm package');
  const dmgs = exactAssetMatches(names, /\.dmg$/, 2, 'macOS DMG');
  if (!dmgs.some((name) => name.includes('_aarch64.dmg'))) throw new Error('macOS DMGs: no arm64 DMG');
  if (!dmgs.some((name) => name.includes('_x64.dmg'))) throw new Error('macOS DMGs: no x64 DMG');
  const appArchives = exactAssetMatches(names, /\.app\.tar\.gz$/, 2, 'macOS updater archive');
  if (!appArchives.some((name) => name.includes('_aarch64.app.tar.gz'))) throw new Error('macOS updater archives: no arm64 archive');
  if (!appArchives.some((name) => name.includes('_x64.app.tar.gz'))) throw new Error('macOS updater archives: no x64 archive');
  for (const archive of appArchives) {
    if (!assets.has(`${archive}.sig`)) throw new Error(`macOS updater signature missing: ${archive}.sig`);
  }
  if (version === TARGET.desktop) {
    const base = 'LV24.SEO.Optimizer';
    const signed = [setup,appImage,base+'_'+version+'_amd64.deb',base+'-'+version+'-1.x86_64.rpm',...appArchives];
    for (const asset of signed) if (!assets.has(asset+'.sig')) throw new Error('Desktop signature missing: '+asset+'.sig');
    const canonicalPortable = 'LV24-SEO-Optimizer_'+version+'_x64-portable.zip';
    const canonicalDmgs = [base+'_'+version+'_aarch64.dmg',base+'_'+version+'_x64.dmg'];
    const expected = new Set(['latest.json',sumsFile,canonicalPortable,canonicalPortable+'.sha256',...canonicalDmgs,...signed,...signed.map(x=>x+'.sig')]);
    if (expected.size !== 18 || names.length !== expected.size || names.some(name=>!expected.has(name))) throw new Error('Desktop unexpected asset inventory');
  }
  const sums = parseSha256Sums(sumsText, sumsFile);
  const expected = new Set(names.filter((name) => name !== sumsFile));
  const missing = [...expected].filter((name) => !sums.names.has(name));
  const extra = [...sums.names].filter((name) => !expected.has(name));
  if (missing.length > 0) throw new Error(`${sumsFile} missing entries: ${missing.join(', ')}`);
  if (extra.length > 0) throw new Error(`${sumsFile} has unexpected entries: ${extra.join(', ')}`);
  const platformCount = validateLatestJson(latest, {
    version, tag, repoSlug, assetNames: assets, sumsNames: sums.names,
  });
  return { assetCount: names.length, checksumCount: sums.names.size, platformCount, sumNames: sums.names };
}

export function validateLocalIdempotence({
  verifiedAt,
  engine,
  desktop,
  desktopNew,
  engineShaLocal,
  desktopShaLocal,
  engineSnapshotText,
  engineTagText,
  desktopSnapshotText = null,
  desktopTagText = null,
  desktopPublishedSnapshotText = null,
  desktopPublishedTagText = null,
  postReleaseDescendsFromTag = true,
  postReleaseOnMain = true,
}) {
  assertCalendarDate(verifiedAt, 'facts.verified_at');
  if (engine.sha && engine.sha.toLowerCase() !== engineShaLocal) throw new Error('Local engine tag SHA mismatch');
  if (desktop.sha && desktop.sha.toLowerCase() !== desktopShaLocal) throw new Error('Local desktop tag SHA mismatch');
  if (engineSnapshotText !== engineTagText) throw new Error('Engine snapshot differs from local tag blob');
  if (desktopNew) {
    const post = validateDesktopPostRelease(desktop.post_release, { tagCommit: desktopShaLocal, defaultNotes: desktop.notes });
    if (desktopSnapshotText !== desktopTagText) throw new Error('Desktop snapshot differs from local tag blob');
    if (desktopPublishedSnapshotText !== desktopPublishedTagText) throw new Error('Published desktop snapshot differs from local commit blob');
    buildDesktopProvenance({
      version: desktop.version,
      tag: desktop.tag,
      tagCommit: desktopShaLocal,
      tagNotesPath: desktop.notes,
      tagNotesText: desktopTagText,
      postReleaseCommit: post.commit,
      postReleaseNotesPath: post.notes,
      postReleaseNotesText: desktopPublishedTagText,
      postReleaseDescendsFromTag,
      postReleaseOnMain,
    });
  }
  return true;
}

function isStaleDesktopOccurrence(line, index, oldDesktop) {
  const immediate = line.slice(Math.max(0, index - 30), index);
  const before = line.slice(0, index);
  const after = line.slice(index + oldDesktop.length);
  // Historical engine 0.10.0 references share a version number with old
  // Desktop releases; only flag occurrences used in Desktop context.
  const engineContext = /(Engine|Движок|движ\w*|引擎|lv24-seo|MIN_ENGINE_VERSION|engine-releases-|engine version)[^0-9]{0,25}$/i.test(immediate);
  const desktopContext = /(Desktop|Настольн|настольн|桌面|приложен|optimizer[_-])/i.test(before)
    || /(Desktop|Настольн|桌面)/i.test(after);
  return !engineContext && desktopContext;
}

export function findStaleDesktopMentions(fileTexts, oldDesktop) {
  const hits = [];
  for (const [relPath, text] of fileTexts) {
    normalize(String(text || '')).split('\n').forEach((line, index) => {
      let from = 0;
      let stale = false;
      while (!stale) {
        const at = line.indexOf(oldDesktop, from);
        if (at < 0) break;
        if (isStaleDesktopOccurrence(line, at, oldDesktop)) stale = true;
        from = at + oldDesktop.length;
      }
      if (stale) hits.push(`${relPath}:${index + 1}: ${line.trim()}`);
    });
  }
  return hits;
}

async function main() {
  // 1. Inputs and clean worktree.
  const argv = process.argv.slice(2);
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--apply') apply = true;
    else if (a === '--facts') factsPath = argv[++i];
    else if (a === '--engine-repo') engineRepo = resolve(argv[++i]);
    else if (a === '--desktop-repo') desktopRepo = resolve(argv[++i]);
    else fail(`Unknown argument: ${a}`);
  }
  if (!factsPath) fail('Missing --facts <verified-facts.json>');
  require(existsSync(join(ROOT, 'docs', 'release', 'index.md')), 'Run from the portal worktree');
  const dirty = git(ROOT, ['status', '--porcelain', '--untracked-files=all']).trim();
  require(!dirty, `Portal worktree is dirty:\n${dirty}`);
  const factsRaw = JSON.parse(readFileSync(resolve(factsPath), 'utf8'));
  const e = factsRaw.engine;
  const d = factsRaw.desktop;
  require(factsRaw.verified_at && /^\d{4}-\d{2}-\d{2}$/.test(factsRaw.verified_at), 'facts.verified_at must be YYYY-MM-DD');
  assertCalendarDate(factsRaw.verified_at, 'facts.verified_at');
  require(e?.version === TARGET.engine, `facts.engine.version must be ${TARGET.engine}`);
  require(e?.tag === `v${TARGET.engine}`, `facts.engine.tag must be v${TARGET.engine}`);
  const desktopNew = d?.version === TARGET.desktop;
  const desktopUnchanged = d?.version === TARGET.desktopCurrent && d?.unchanged === true;
  require(desktopNew || desktopUnchanged,
    `facts.desktop must be ${TARGET.desktop} published or ${TARGET.desktopCurrent} with "unchanged": true`);
  if (desktopNew) require(d?.unchanged !== true, `facts.desktop unchanged:true cannot be combined with ${TARGET.desktop}`);
  require(d?.tag === `v${d.version}`, `facts.desktop.tag must be v${d.version}`);
  e.notes ||= `docs/releases/${e.version}.md`;
  if (desktopNew) {
    d.notes ||= `docs/releases/${d.version}.md`;
    try {
      validateDesktopPostRelease(d.post_release, { defaultNotes: d.notes });
    } catch (error) {
      fail(error.message);
    }
  }

  // Current published state comes from the maintained README table.
  const stateRow = get('README.md').match(/^\| Verified published versions \| `lv24-seo ([^`]+)` \| `([^`]+)` \| (\d{4}-\d{2}-\d{2}) \|$/m);
  require(stateRow, 'README.md verified published versions row not found');
  const state = { engine: stateRow[1], desktop: stateRow[2], date: stateRow[3] };
  const engineChanged = state.engine !== e.version;
  require([OLD.engine, TARGET.engine].includes(state.engine), `Unsupported active engine version ${state.engine}`);
  require([TARGET.desktopCurrent, TARGET.desktop].includes(state.desktop), `Unsupported active desktop version ${state.desktop}`);
  if (state.desktop === TARGET.desktop) {
    require(desktopNew, `Desktop ${TARGET.desktop} is already active; pass published Desktop ${TARGET.desktop} facts`);
    require(state.engine === TARGET.engine, `Inconsistent state: engine ${state.engine}, desktop ${state.desktop}`);
  }
  if (desktopUnchanged) require(state.desktop === TARGET.desktopCurrent, `Desktop ${TARGET.desktopCurrent} unchanged facts cannot be used after ${TARGET.desktop} is published`);

  const engineSnapPath = `_source/engine-${e.version}-release.md`;
  const desktopSnapPath = `_source/desktop-${TARGET.desktop}-release.md`;
  const desktopPublishedSnapPath = `_source/desktop-${TARGET.desktop}-published-notes.md`;
  const engineSnapExists = existsSync(join(ROOT, engineSnapPath));
  const desktopSnapExists = existsSync(join(ROOT, desktopSnapPath));
  const desktopPublishedSnapExists = existsSync(join(ROOT, desktopPublishedSnapPath));
  if (state.engine === TARGET.engine) require(engineSnapExists, `${engineSnapPath} missing for active engine ${TARGET.engine}`);
  else {
    require(state.engine === OLD.engine, `Unsupported active engine version ${state.engine}`);
    require(!engineSnapExists, `${engineSnapPath} exists while active engine is still ${OLD.engine}`);
  }
  if (desktopNew) {
    if (state.desktop === TARGET.desktopCurrent) {
      require(!desktopSnapExists, `${desktopSnapPath} exists before desktop ${TARGET.desktop} is active`);
      require(!desktopPublishedSnapExists, `${desktopPublishedSnapPath} exists before desktop ${TARGET.desktop} is active`);
    } else {
      require(desktopSnapExists, `${desktopSnapPath} missing for active desktop ${TARGET.desktop}`);
      require(desktopPublishedSnapExists, `${desktopPublishedSnapPath} missing for active desktop ${TARGET.desktop}`);
    }
  } else {
    require(!desktopSnapExists, `${desktopSnapPath} exists while Desktop ${TARGET.desktop} is not published; refusing partial state`);
    require(!desktopPublishedSnapExists, `${desktopPublishedSnapPath} exists while Desktop ${TARGET.desktop} is not published; refusing partial state`);
  }

  // Idempotent rerun on an already-refreshed clean tree.
  const alreadyTarget = state.engine === TARGET.engine && (
    (desktopUnchanged && state.desktop === TARGET.desktopCurrent && engineSnapExists && !desktopSnapExists && !desktopPublishedSnapExists) ||
    (desktopNew && state.desktop === TARGET.desktop && engineSnapExists && desktopSnapExists && desktopPublishedSnapExists)
  );
  if (alreadyTarget) {
    const engineShaLocal = localTagCommit(engineRepo, e.tag);
    const desktopShaLocal = localTagCommit(desktopRepo, d.tag);
    const engineTagText = gitRaw(engineRepo, ['show', `${e.tag}:${e.notes}`]);
    let desktopTagText = null;
    let desktopPublishedTagText = null;
    if (desktopNew) {
      const post = validateDesktopPostRelease(d.post_release, { tagCommit: desktopShaLocal, defaultNotes: d.notes });
      desktopTagText = gitRaw(desktopRepo, ['show', `${d.tag}:${d.notes}`]);
      desktopPublishedTagText = gitRaw(desktopRepo, ['show', `${post.commit}:${post.notes}`]);
      git(desktopRepo, ['merge-base', '--is-ancestor', desktopShaLocal, post.commit]);
      git(desktopRepo, ['merge-base', '--is-ancestor', post.commit, 'main']);
    }
    validateLocalIdempotence({
      verifiedAt: factsRaw.verified_at,
      engine: e,
      desktop: d,
      desktopNew,
      engineShaLocal,
      desktopShaLocal,
      engineSnapshotText: readFileSync(join(ROOT, engineSnapPath), 'utf8'),
      engineTagText,
      desktopSnapshotText: desktopNew ? readFileSync(join(ROOT, desktopSnapPath), 'utf8') : null,
      desktopTagText,
      desktopPublishedSnapshotText: desktopNew ? readFileSync(join(ROOT, desktopPublishedSnapPath), 'utf8') : null,
      desktopPublishedTagText,
      postReleaseDescendsFromTag: true,
      postReleaseOnMain: true,
    });
    console.log('Already refreshed: local snapshot integrity checked; public release not reverified.');
    return;
  }

  const releaseEn = get('docs/release/index.md');
  require(releaseEn.includes(`Engine **${e.version}** is published`) || releaseEn.includes(`Engine **${OLD.engine}** is published`) || releaseEn.includes(`Engine **${OLD.engine}** is available`),
    'Unexpected active release page; refusing to edit');

  // 2. Verify tags and public releases live.
  console.log(`Resolving tags from ${engineRepo} and ${desktopRepo} ...`);
  const engineSha = localTagCommit(engineRepo, e.tag);
  const desktopSha = localTagCommit(desktopRepo, d.tag);
  const remoteEngineSha = remoteTagCommit(engineRepo, e.tag);
  const remoteDesktopSha = remoteTagCommit(desktopRepo, d.tag);
  require(remoteEngineSha === engineSha, `${e.tag}: local ${engineSha} != remote ${remoteEngineSha}`);
  require(remoteDesktopSha === desktopSha, `${d.tag}: local ${desktopSha} != remote ${remoteDesktopSha}`);
  if (e.sha) require(e.sha.toLowerCase() === engineSha, `facts.engine.sha ${e.sha} != tag ${e.tag} commit ${engineSha}`);
  if (d.sha) require(d.sha.toLowerCase() === desktopSha, `facts.desktop.sha ${d.sha} != tag ${d.tag} commit ${desktopSha}`);

  const engineRelease = JSON.parse(gh(['api', `repos/${ENGINE_REPO_SLUG}/releases/tags/${e.tag}`]));
  require(!engineRelease.draft && !engineRelease.prerelease && engineRelease.tag_name === e.tag, `Engine release ${e.tag} is not public`);
  const desktopRelease = JSON.parse(gh(['api', `repos/${DESKTOP_REPO_SLUG}/releases/tags/${d.tag}`]));
  require(!desktopRelease.draft && !desktopRelease.prerelease && desktopRelease.tag_name === d.tag, `Desktop release ${d.tag} is not public`);
  if (desktopNew) require(typeof desktopRelease.published_at === 'string' && desktopRelease.published_at.length > 0, 'Desktop release published_at is missing');
  const assets = new Map(desktopRelease.assets.map((a) => [a.name, a]));
  require(assets.has('latest.json') && assets.has('SHA256SUMS.txt'), 'Desktop release lacks latest.json or SHA256SUMS.txt');

  let latest;
  try {
    latest = JSON.parse(fetchReleaseAsset(DESKTOP_REPO_SLUG, assets.get('latest.json').id));
  } catch (error) {
    fail(`Desktop latest.json is not valid JSON: ${error.message}`);
  }
  const sums = fetchReleaseAsset(DESKTOP_REPO_SLUG, assets.get('SHA256SUMS.txt').id);
  let releaseContract;
  try {
    releaseContract = validateDesktopReleaseContract({
      version: d.version,
      tag: d.tag,
      repoSlug: DESKTOP_REPO_SLUG,
      assetNames: [...assets.keys()],
      latest,
      sumsText: sums,
    });
  } catch (error) {
    fail(`Desktop ${d.tag} release contract invalid: ${error.message}`);
  }
  const sumNames = releaseContract.sumNames;

  // Desktop bundled engine and minimum come from the tagged desktop source, not from a guess.
  const pin = JSON.parse(git(desktopRepo, ['show', `${d.tag}:scripts/cli-checksums.json`]));
  require(pin?.engine === 'lv24-seo' && typeof pin?.version === 'string', `Desktop ${d.tag} has no engine pin`);
  const commandsRs = git(desktopRepo, ['show', `${d.tag}:src-tauri/src/commands.rs`]);
  const minMatch = commandsRs.match(/pub const MIN_ENGINE_VERSION: &str = "([^"]+)";/);
  require(minMatch, `Desktop ${d.tag} MIN_ENGINE_VERSION not found`);
  const engineBundled = pin.version;
  const minEngine = minMatch[1];
  if (desktopNew) {
    require(d.bundled_engine === engineBundled, `facts.desktop.bundled_engine ${d.bundled_engine} != tagged desktop pin ${engineBundled}`);
    require(d.min_engine === minEngine, `facts.desktop.min_engine ${d.min_engine} != tagged MIN_ENGINE_VERSION ${minEngine}`);
  } else {
    if (d.bundled_engine !== undefined) require(d.bundled_engine === engineBundled, `facts.desktop.bundled_engine ${d.bundled_engine} != tagged desktop pin ${engineBundled}`);
    if (d.min_engine !== undefined) require(d.min_engine === minEngine, `facts.desktop.min_engine ${d.min_engine} != tagged MIN_ENGINE_VERSION ${minEngine}`);
    require(engineBundled === '0.15.3', `Desktop 0.9.9 tagged pin changed unexpectedly: ${engineBundled}`);
  }

  // Registers, workflows and assets.
  const verifiedRegistries = await verifyRegistries(e.version);
  if (Array.isArray(e.registries_verified)) {
    const expected = [...e.registries_verified].sort().join(',');
    require(expected === [...verifiedRegistries].sort().join(','), `facts.engine.registries_verified mismatch; live=${verifiedRegistries.join(',')}`);
  }
  await verifyRun(e.run, ENGINE_REPO_SLUG, engineSha, 'engine');
  if (desktopNew) require(d.run, 'facts.desktop.run is required for a new Desktop publication');
  if (d.run) await verifyRun(d.run, DESKTOP_REPO_SLUG, desktopSha, 'desktop');

  // Source snapshots: exact tagged blobs plus, for Desktop, separate final
  // published notes from a verified post-release commit (never mixed sources).
  const engineBlob = gitRaw(engineRepo, ['show', `${e.tag}:${e.notes}`]);
  require(engineBlob.trim().length > 0, 'Tagged engine release notes are empty');
  if (engineSnapExists) {
    const currentSnapshot = readFileSync(join(ROOT, engineSnapPath), 'utf8');
    require(currentSnapshot === engineBlob, `${engineSnapPath} differs from ${e.tag}:${e.notes}`);
  }
  const engineStatus = classifyReleaseNotes(engineBlob).status;
  let desktopBlob = null;
  let desktopPublishedBlob = null;
  let postRelease = null;
  let desktopProvenance = null;
  if (desktopNew) {
    try {
      postRelease = validateDesktopPostRelease(d.post_release, { tagCommit: desktopSha, defaultNotes: d.notes });
    } catch (error) {
      fail(error.message);
    }
    desktopBlob = gitRaw(desktopRepo, ['show', `${d.tag}:${d.notes}`]);
    require(desktopBlob.trim().length > 0, 'Tagged desktop release notes are empty');

    // Verify the final post-release source live: public commit descending from
    // the immutable tag commit and reachable from public main.
    let compareFromTag;
    let compareToMain;
    let mainSha;
    try {
      compareFromTag = JSON.parse(gh(['api', `repos/${DESKTOP_REPO_SLUG}/compare/${desktopSha}...${postRelease.commit}`]));
      require(compareFromTag.status === 'ahead' && compareFromTag.merge_base_commit?.sha === desktopSha,
        `Desktop post-release commit ${postRelease.commit} is not a descendant of tag ${d.tag} (${desktopSha})`);
      const mainRef = JSON.parse(gh(['api', `repos/${DESKTOP_REPO_SLUG}/git/ref/heads/main`]));
      mainSha = mainRef?.object?.sha;
      require(/^[0-9a-f]{40}$/.test(String(mainSha || '')), 'Cannot resolve public Desktop main commit');
      compareToMain = JSON.parse(gh(['api', `repos/${DESKTOP_REPO_SLUG}/compare/${postRelease.commit}...${mainSha}`]));
      require(['ahead', 'identical'].includes(compareToMain.status) && compareToMain.merge_base_commit?.sha === postRelease.commit,
        `Desktop post-release commit ${postRelease.commit} is not reachable from public main ${mainSha}`);
    } catch (error) {
      fail(error.message);
    }
    try {
      git(desktopRepo, ['cat-file', '-e', `${postRelease.commit}^{commit}`]);
      git(desktopRepo, ['merge-base', '--is-ancestor', desktopSha, postRelease.commit]);
      git(desktopRepo, ['merge-base', '--is-ancestor', postRelease.commit, 'main']);
    } catch (error) {
      fail(`Desktop post-release commit ${postRelease.commit} is not available locally as a descendant of ${d.tag} reachable from main; sync the Desktop checkout: ${error.message}`);
    }
    desktopPublishedBlob = gitRaw(desktopRepo, ['show', `${postRelease.commit}:${postRelease.notes}`]);
    require(desktopPublishedBlob.trim().length > 0, `Desktop post-release notes ${postRelease.commit}:${postRelease.notes} are empty`);
    try {
      desktopProvenance = buildDesktopProvenance({
        version: d.version,
        tag: d.tag,
        tagCommit: desktopSha,
        tagNotesPath: d.notes,
        tagNotesText: desktopBlob,
        postReleaseCommit: postRelease.commit,
        postReleaseNotesPath: postRelease.notes,
        postReleaseNotesText: desktopPublishedBlob,
        postReleaseDescendsFromTag: compareFromTag.status === 'ahead' && compareFromTag.merge_base_commit?.sha === desktopSha,
        postReleaseOnMain: ['ahead', 'identical'].includes(compareToMain.status) && compareToMain.merge_base_commit?.sha === postRelease.commit,
        verifiedPublishedAt: desktopRelease.published_at,
      });
    } catch (error) {
      fail(error.message);
    }
  }

  const facts = {
    e, d, engineBundled, engineSha, desktopSha,
    date: factsRaw.verified_at,
    highlights: factsRaw.highlights || {},
    desktopNew,
    desktopChanged: desktopNew,
    engineChanged,
    desktopTaggedStatus: desktopProvenance?.tagged.status || null,
    desktopPublishedNotesCommit: postRelease?.commit || null,
    desktopPublishedNotesPath: postRelease?.notes || null,
  };

  // 3. Validate every desktop asset filename referenced by active install pages before editing.
  const assetPages = [
    'docs/install/index.md', 'docs/ru/install/index.md', 'docs/zh/install/index.md',
    'docs/desktop/index.md', 'docs/ru/desktop/index.md', 'docs/zh/desktop/index.md',
  ];
  const oldNameRe = new RegExp(`LV24[.\\-]SEO[.\\-]Optimizer[_-]${OLD.desktop.replace(/\./g, '\\.')}[^\\s\`/;,，）)]*`, 'g');
  let referencedAssets = 0;
  for (const relPath of assetPages) {
    const lines = get(relPath).split('\n');
    for (const line of lines) {
      for (const match of line.match(oldNameRe) || []) {
        const newName = desktopNew ? match.replaceAll(OLD.desktop, d.version) : match;
        require(assets.has(newName), `${relPath}: release ${d.tag} has no asset ${newName}`);
        require(sumNames.has(newName), `SHA256SUMS.txt lacks ${newName}`);
        referencedAssets += 1;
      }
    }
  }
  require(referencedAssets > 0, 'No desktop install filenames found in active install pages');

  // 4. Snapshot provenance: exact historical tagged blob and separate final
  // post-release notes blob. Sources are stored separately and never mixed.
  const engineBlobSha256 = createHash('sha256').update(engineBlob).digest('hex');
  if (facts.engineChanged && state.engine === OLD.engine) put(engineSnapPath, engineBlob);
  let desktopPublishedBlobSha256 = null;
  if (desktopNew) {
    require(desktopBlob && desktopBlob.trim().length > 0, 'Desktop release notes blob missing');
    require(desktopPublishedBlob && desktopPublishedBlob.trim().length > 0, 'Desktop post-release notes blob missing');
    require(!existsSync(join(ROOT, desktopSnapPath)), `${desktopSnapPath} already exists; refusing to overwrite an immutable snapshot`);
    require(!existsSync(join(ROOT, desktopPublishedSnapPath)), `${desktopPublishedSnapPath} already exists; refusing to overwrite an immutable snapshot`);
    put(desktopSnapPath, desktopBlob);
    put(desktopPublishedSnapPath, desktopPublishedBlob);
    desktopPublishedBlobSha256 = createHash('sha256').update(desktopPublishedBlob).digest('hex');
  }
  const sourceReadmePath = '_source/README.md';
  let sourceReadme = get(sourceReadmePath);
  const refreshStart = sourceReadme.lastIndexOf('## Verified release refresh (');
  const existingRefreshSection = refreshStart >= 0
    ? (() => {
        const afterHeading = sourceReadme.indexOf('\n## ', refreshStart + 1);
        return afterHeading >= 0 ? sourceReadme.slice(refreshStart, afterHeading) : sourceReadme.slice(refreshStart);
      })()
    : '';
  if (refreshStart >= 0) {
    if (state.engine === TARGET.engine && !engineChanged) {
      require(sourceReadme.includes(`engine-${e.version}-release.md`), `_source/README.md lacks engine ${e.version} provenance`);
      require(!sourceReadme.includes(`desktop-${TARGET.desktop}-release.md`),
        `_source/README.md already lists desktop ${TARGET.desktop} before refresh`);
      require(!sourceReadme.includes(`desktop-${TARGET.desktop}-published-notes.md`),
        `_source/README.md already lists desktop ${TARGET.desktop} published notes before refresh`);
    } else if (state.engine === TARGET.engine) {
      require(existingRefreshSection.includes(`engine-${e.version}-release.md`), `_source/README.md refresh section lacks engine ${e.version} provenance`);
      require(!existingRefreshSection.includes(`desktop-${TARGET.desktop}-release.md`) || desktopNew,
        `_source/README.md already lists desktop ${TARGET.desktop} while desktop is unchanged`);
      require(!existingRefreshSection.includes(`desktop-${TARGET.desktop}-published-notes.md`) || desktopNew,
        `_source/README.md already lists desktop ${TARGET.desktop} published notes while desktop is unchanged`);
    } else {
      require(state.engine === OLD.engine, '_source/README.md already has a refresh section while engine is not yet refreshed');
      require(existingRefreshSection.includes(`engine-${OLD.engine}-release.md`), `_source/README.md refresh section lacks engine ${OLD.engine} provenance`);
      require(!existingRefreshSection.includes(`engine-${e.version}-release.md`), `_source/README.md already lists engine ${e.version} before refresh`);
      require(!existingRefreshSection.includes(`desktop-${TARGET.desktop}-release.md`) && !existingRefreshSection.includes(`desktop-${TARGET.desktop}-published-notes.md`),
        `_source/README.md already lists desktop ${TARGET.desktop} before refresh`);
    }
  }
  const refreshSection = buildRefreshSection({
    date: facts.date,
    engine: engineChanged ? { version: e.version, tag: e.tag, commit: engineSha, status: engineStatus } : null,
    desktop: desktopNew ? {
      version: d.version,
      tag: d.tag,
      tagCommit: desktopSha,
      notesPath: d.notes,
      taggedStatus: desktopProvenance.tagged.status,
      publishedCommit: postRelease.commit,
      publishedNotesPath: postRelease.notes,
    } : null,
  });
  const replaceLatestRefresh = refreshStart >= 0
    && state.engine === TARGET.engine
    && !existingRefreshSection.includes(`desktop-${TARGET.desktopCurrent}-release.md`);
  if (replaceLatestRefresh) {
    const afterHeading = sourceReadme.indexOf('\n## ', refreshStart + 1);
    const suffix = afterHeading >= 0 ? sourceReadme.slice(afterHeading).replace(/^\n+/, '\n\n') : '';
    sourceReadme = `${sourceReadme.slice(0, refreshStart).replace(/\s*$/, '')}\n\n${refreshSection}${suffix}`.replace(/\s*$/, '') + '\n';
  } else {
    sourceReadme = `${sourceReadme.replace(/\s*$/, '')}\n\n${refreshSection}\n`;
  }
  put(sourceReadmePath, sourceReadme);

  const mapPath = '_source/MAP.md';
  const mapText = get(mapPath);
  if (state.engine === TARGET.engine) {
    require(mapText.includes(`engine-${e.version}-release.md`), `MAP.md lacks engine-${e.version}-release.md for active engine`);
  } else {
    require(!mapText.includes(`engine-${e.version}-release.md`), 'MAP.md already lists engine snapshot before refresh');
  }
  if (desktopNew && state.desktop === TARGET.desktopCurrent) {
    require(!mapText.includes(`desktop-${d.version}-release.md`), 'MAP.md already lists desktop snapshot before refresh');
    require(!mapText.includes(`desktop-${d.version}-published-notes.md`), 'MAP.md already lists desktop published-notes before refresh');
  }
  const desiredRows = [];
  if (!mapText.includes(`engine-${e.version}-release.md`)) desiredRows.push(`| \`engine-${e.version}-release.md\` | \`/release/\` | Exact tagged blob; \`candidate-at-build\` wording retained as historical provenance (publication verified separately). |`);
  const taggedMapNote = desktopProvenance?.tagged.status === 'candidate-at-build'
    ? 'Exact historical tagged blob; `candidate-at-build` wording retained as historical provenance, not publication evidence.'
    : 'Exact tagged blob; publication verified separately.';
  if (desktopNew && !mapText.includes(`desktop-${d.version}-release.md`)) desiredRows.push(`| \`desktop-${d.version}-release.md\` | \`/release/\` | ${taggedMapNote} |`);
  if (desktopNew && !mapText.includes(`desktop-${d.version}-published-notes.md`)) desiredRows.push(`| \`desktop-${d.version}-published-notes.md\` | \`/release/\` | Final published notes blob from verified post-release commit descending from the tag; separate source from tagged blob. |`);
  if (desiredRows.length > 0) {
    const tension = mapText.indexOf('## Known source tensions');
    require(tension > 0, 'MAP.md lacks Known source tensions heading');
    const before = mapText.slice(0, tension);
    const linesBefore = before.split('\n');
    let lastRow = -1;
    for (let i = 0; i < linesBefore.length; i += 1) if (linesBefore[i].trimStart().startsWith('|')) lastRow = i;
    require(lastRow >= 0, 'MAP.md has no table rows');
    linesBefore.splice(lastRow + 1, 0, ...desiredRows);
    put(mapPath, `${linesBefore.join('\n')}${mapText.slice(tension)}`);
  }

  // 5. Active release status pages in three locales.
  const releasePages = [
    { rel: 'docs/release/index.md', lang: 'en' },
    { rel: 'docs/ru/release/index.md', lang: 'ru' },
    { rel: 'docs/zh/release/index.md', lang: 'zh' },
  ];
  for (const { rel: relPath, lang } of releasePages) {
    let text = get(relPath);
    text = text.replace(/^(description:.*)$/m, (line) => line.replaceAll(OLD.engine, e.version).replaceAll(OLD.desktop, d.version));
    const lines = text.split('\n');
    const start = lines.findIndex((l) => /^## (Verified release status|Проверенный статус релизов|已验证的发布状态)/.test(l));
    require(start >= 0, `${relPath}: active release status heading not found`);
    let end = lines.findIndex((l, i) => i > start && l.startsWith('## '));
    require(end > start, `${relPath}: historical release heading not found`);
    lines.splice(start, end - start, ...releaseSection(lang, facts));
    put(relPath, lines.join('\n'));
  }

  // 6. Version-scope banners on every active walkthrough page (45 banners today).
  let expectedBanners = 0;
  for (const full of walkDocs(join(ROOT, 'docs'))) {
    const relPath = rel(full);
    if (/^docs\/(ru\/|zh\/)?release\/index\.md$/.test(relPath)) continue;
    if (/^\*\*(Version scope|Версии|版本范围)[ (（]/m.test(get(relPath))) expectedBanners += 1;
  }
  require(expectedBanners === 45, `Expected 45 active walkthrough pages with a banner, found ${expectedBanners}`);
  let banners = 0;
  for (const full of walkDocs(join(ROOT, 'docs'))) {
    const relPath = rel(full);
    if (/^docs\/(ru\/|zh\/)?release\/index\.md$/.test(relPath)) continue;
    const text = get(relPath);
    const lines = text.split('\n');
    let changed = false;
    for (let i = 0; i < lines.length; i += 1) {
      const l = lines[i];
      if (/^\*\*(Version scope|Версии|版本范围)[ (（]/.test(l)) {
        const next = versionScopeLineUpdate(l, facts);
        require(next !== l, `${relPath}: version-scope banner did not change`);
        require(next.includes(e.version) && next.includes(d.version) && next.includes(engineBundled), `${relPath}: banner missing new version facts`);
        lines[i] = next;
        changed = true;
        banners += 1;
      }
    }
    if (changed) put(relPath, lines.join('\n'));
  }
  require(banners === expectedBanners, `Expected ${expectedBanners} active version-scope banners, updated ${banners}`);

  // 7. Current install sentence and asset filenames (outside banners).
  let previousBundled = null;
  try {
    previousBundled = JSON.parse(git(desktopRepo, ['show', `v${OLD.desktop}:scripts/cli-checksums.json`])).version;
  } catch { /* optional: only used to rewrite the current-release sentence */ }
  let currentInstallSentences = 0;
  for (const relPath of assetPages) {
    const lines = get(relPath).split('\n');
    let fileChanged = false;
    for (let i = 0; i < lines.length; i += 1) {
      let l = lines[i];
      if (/^\*\*(Version scope|Версии|版本范围)[ (（]/.test(l)) continue;
      if (l.includes(OLD.desktop)) {
        if (desktopNew && l.includes('LV24')) {
          const oldRe = new RegExp(oldNameRe.source, 'g');
          l = l.replace(oldRe, (m) => m.replaceAll(OLD.desktop, d.version));
          require(!new RegExp(oldNameRe.source).test(l), `${relPath}: old desktop filename remains on line ${i + 1}`);
        }
        if (/is the current release|текущий релиз|当前版本/.test(l)) {
          if (desktopNew) {
            l = l.replaceAll(OLD.desktop, d.version);
            if (previousBundled) l = l.replaceAll(previousBundled, engineBundled);
            require(l.includes(d.version) && l.includes(engineBundled), `${relPath}: current-release sentence was not fully updated`);
          } else {
            require(l.includes(d.version) && l.includes(engineBundled), `${relPath}: unchanged desktop sentence drifted from tagged pin`);
          }
          currentInstallSentences += 1;
        }
      }
      if (l !== lines[i]) { lines[i] = l; fileChanged = true; }
    }
    if (fileChanged) put(relPath, lines.join('\n'));
  }
  require(currentInstallSentences === 3, `Expected 3 current-release install sentences (en/ru/zh), updated ${currentInstallSentences}`);

  // 8. Home page copy, docs metadata and maintainer active-version facts.
  if (facts.engineChanged) replaceIn('docs/.vitepress/theme/home.i18n.ts', new RegExp(OLD.engine.replace(/\./g, '\\.'), 'g'), e.version, 'home engine version', 3);
  if (desktopNew) replaceIn('docs/.vitepress/theme/home.i18n.ts', new RegExp(OLD.desktop.replace(/\./g, '\\.'), 'g'), d.version, 'home desktop version', 3);
  for (const relPath of ['README.md', 'ARCHITECTURE.md']) {
    replaceIn(relPath, /^\| Verified published versions \|.*$/m,
      `| Verified published versions | \`lv24-seo ${e.version}\` | \`${d.version}\` | ${facts.date} |`, 'verified versions table row');
  }
  replaceIn('ARCHITECTURE.md',
    /(?:The product repositories are current at engine|The verified published versions are engine) `[^`]+` and desktop `[^`]+`\s*\n?\([^)]+\)/,
    `The verified published versions are engine \`${e.version}\` and desktop \`${d.version}\` (${facts.date})`,
    'current published-versions sentence');
  replaceIn('AGENTS.md', /current products engine `[^`]+` \/ desktop `[^`]+`/,
    `current products engine \`${e.version}\` / desktop \`${d.version}\``, 'AGENTS current products line');
  const refreshSources = engineChanged
    ? [`engine ${OLD.engine} / Desktop ${OLD.desktop}`, `engine ${e.version}`, ...(desktopNew ? [`Desktop ${d.version}`] : [])]
    : ['engine 0.18.1 / Desktop 0.9.9', `engine ${e.version}`, 'Desktop 0.10.0', `Desktop ${TARGET.desktopCurrent}`, ...(desktopNew ? [`Desktop ${d.version}`] : [])];
  const refreshSourcesText = refreshSources.length === 2
    ? `${refreshSources[0]} and ${refreshSources[1]}`
    : `${refreshSources.slice(0, -1).join(', ')} and ${refreshSources[refreshSources.length - 1]}`;
  const refreshDates = engineChanged ? `${facts.date} release refresh` : `2026-12-15, 2026-12-17, 2026-12-18 and ${facts.date} release refreshes`;
  const summaryParagraph = `The 2026-12-14 release supplement and the ${refreshDates} preserve the original guide baseline and add exact tagged sources for ${refreshSourcesText}. See [snapshot provenance](_source/README.md). The portal release page distinguishes published distributions from candidates; it does not assert that all older walkthroughs have been rewritten.`;
  for (const relPath of ['README.md', 'ARCHITECTURE.md', 'AGENTS.md']) {
    replaceIn(relPath, /The 2026-12-14 release supplement[\s\S]*?rewritten\./,
      summaryParagraph, 'release supplement paragraph');
  }
  replaceIn('docs/public/llms.txt', /verified published versions: engine [^ \n]+ \/\n> desktop [^ \n]+ \([0-9]{4}-[0-9]{2}-[0-9]{2}\)\./,
    `verified published versions: engine ${e.version} /\n> desktop ${d.version} (${facts.date}).`, 'llms published versions');
  replaceIn('docs/public/llms.txt', /supplement\.\./g, 'supplement.', 'llms double period', 0);

  if (desktopNew) {
    const activeTexts = walkDocs(join(ROOT, 'docs')).map((full) => {
      const relPath = rel(full);
      return [relPath, planned.has(relPath) ? planned.get(relPath) : normalize(readFileSync(full, 'utf8'))];
    });
    const staleDesktop = findStaleDesktopMentions(activeTexts, OLD.desktop);
    require(staleDesktop.length === 0, `Active docs still mention previous desktop ${OLD.desktop}:\n${staleDesktop.join('\n')}`);
  }

  // 9. Report or write; keep historical snapshots and release notes untouched.
  const changed = [];
  for (const [relPath, after] of planned) {
    const before = original.get(relPath);
    if (before !== after) changed.push(relPath);
  }
  const warnings = [];
  if (facts.engineChanged) {
    for (const full of walkDocs(join(ROOT, 'docs'))) {
      const relPath = rel(full);
      if (/^docs\/(ru\/|zh\/)?release\/index\.md$/.test(relPath)) continue;
      const text = planned.get(relPath) ?? normalize(readFileSync(full, 'utf8'));
      text.split('\n').forEach((line, i) => {
        if (line.includes(OLD.engine)) warnings.push(`${relPath}:${i + 1}: historical engine ${OLD.engine} reference preserved`);
      });
    }
  }
  console.log(`verified engine ${e.version} tag=${e.tag} commit=${engineSha} snapshot_sha256=${engineBlobSha256} status=${engineStatus} npm/pypi/mcp=ok`);
  console.log(`verified desktop ${d.version} tag=${d.tag} commit=${desktopSha} bundled_engine=${engineBundled} min_engine=${minEngine} assets=${assets.size}${desktopUnchanged ? ' unchanged' : ' published'}${desktopNew ? ` tagged_status=${desktopProvenance.tagged.status} tagged_snapshot_sha256=${desktopProvenance.tagged.sha256} post_release_commit=${postRelease.commit} published_notes_sha256=${desktopPublishedBlobSha256}` : ''}`);
  console.log(`verified registries: ${verifiedRegistries.join(', ')}; referenced desktop assets: ${referencedAssets}`);
  console.log(`planned changes (${changed.length} files):`);
  for (const relPath of changed) console.log(`  ${original.get(relPath) === null ? 'A' : 'M'} ${relPath}`);
  for (const warning of warnings) console.warn(`WARN: ${warning}`);
  if (!apply) {
    console.log('DRY RUN: no files written. Re-run with --apply after reviewing this plan.');
    return;
  }
  for (const relPath of changed) writeFileSync(join(ROOT, relPath), planned.get(relPath), { encoding: 'utf8' });
  console.log(`APPLIED ${changed.length} file(s). Run: npm test && npm run lint && npm run docs:build`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => fail(error.message));
}
