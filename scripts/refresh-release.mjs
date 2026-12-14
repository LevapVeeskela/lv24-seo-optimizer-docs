// Refresh active portal release facts from verified public releases.
// Supports a single-component engine refresh while Desktop stays on its already
// published release, and a later full refresh after Desktop is published.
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
//   "engine": { "version": "0.18.1", "tag": "v0.18.1", "run": 123,
//               "sha": "<optional expected commit>", "notes": "docs/releases/0.18.1.md" },
//   // Engine-only refresh while Desktop 0.9.9 remains the published release:
//   "desktop": { "version": "0.9.9", "tag": "v0.9.9", "unchanged": true },
//   // Later full refresh after Desktop 0.10.0 is publicly approved/published:
//   "desktop": { "version": "0.10.0", "tag": "v0.10.0", "run": 123,
//                "sha": "<expected commit>", "bundled_engine": "0.18.0",
//                "min_engine": "0.18.0", "notes": "docs/releases/0.10.0.md" },
//   "highlights": { "en": ["..."], "ru": ["..."], "zh": ["..."] }
// }
//
// Desktop `unchanged: true` keeps 0.9.9 and its tagged pin/bundled engine
// (0.15.3), adds no Desktop snapshot and changes no install filenames.
// Refuses a dirty worktree, unpublished/missing tags or releases, unverified
// registry entries, unexpected asset names, or hardcoded stale SHAs. Dry run is
// the default; --apply writes the planned changes and leaves historical release
// notes, the baseline snapshot and the 2026-12-14 supplement untouched.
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
const OLD = { engine: '0.18.0', desktop: '0.9.9' };
const TARGET = { engine: '0.18.1', desktop: '0.10.0', desktopCurrent: '0.9.9' };

let apply = false;
let factsPath = null;
let engineRepo = join(PARENT, 'main');
let desktopRepo = join(PARENT, 'lv24-seo-optimizer-desktop');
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

function releaseSection(lang, facts) {
  const { e, d, engineBundled, engineSha, desktopSha, date, highlights, desktopNew } = facts;
  const py = `https://pypi.org/project/lv24-seo/${e.version}/`;
  const npm = `https://www.npmjs.com/package/@lv24/seo/v/${e.version}`;
  const erun = `${ENGINE_GH}/actions/runs/${e.run}`;
  const erel = `${ENGINE_GH}/releases/tag/${e.tag}`;
  const drel = `${DESKTOP_GH}/releases/tag/${d.tag}`;
  const enotes = `${ENGINE_GH}/blob/${e.tag}/${e.notes}`;
  const dnotes = desktopNew ? `${DESKTOP_GH}/blob/${d.tag}/${d.notes}` : '';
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
    en: `Desktop **${d.version}** is published in [GitHub Releases](${drel}) and bundles engine **${engineBundled}**; release assets, \`latest.json\` and \`SHA256SUMS.txt\` were verified (tag \`${d.tag}\`, \`${short(desktopSha)}\`).`,
    ru: `Desktop **${d.version}** опубликован в [GitHub Releases](${drel}) и включает движок **${engineBundled}**; релизные файлы, \`latest.json\` и \`SHA256SUMS.txt\` проверены (тег \`${d.tag}\`, \`${short(desktopSha)}\`).`,
    zh: `桌面版 **${d.version}** 已在 [GitHub Releases](${drel}) 发布，内置引擎 **${engineBundled}**；发布文件、\`latest.json\` 与 \`SHA256SUMS.txt\` 均已验证（标签 \`${d.tag}\`，\`${short(desktopSha)}\`）。`,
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

async function main() {
  // 1. Inputs and clean worktree.
  require(existsSync(join(ROOT, 'docs', 'release', 'index.md')), 'Run from the portal worktree');
  const dirty = git(ROOT, ['status', '--porcelain'])
    .split('\n')
    .filter((line) => {
      if (!line) return false;
      const path = line.replace(/^\s*[MADRCU?!]{1,2}\s+/, '').trim();
      return path !== 'scripts/refresh-release.mjs';
    })
    .join('\n');
  require(!dirty, `Portal worktree is dirty:\n${dirty}`);
  const factsRaw = JSON.parse(readFileSync(resolve(factsPath), 'utf8'));
  const e = factsRaw.engine;
  const d = factsRaw.desktop;
  require(factsRaw.verified_at && /^\d{4}-\d{2}-\d{2}$/.test(factsRaw.verified_at), 'facts.verified_at must be YYYY-MM-DD');
  require(e?.version === TARGET.engine, `facts.engine.version must be ${TARGET.engine}`);
  require(e?.tag === `v${TARGET.engine}`, `facts.engine.tag must be v${TARGET.engine}`);
  const desktopNew = d?.version === TARGET.desktop;
  const desktopUnchanged = d?.version === TARGET.desktopCurrent && d?.unchanged === true;
  require(desktopNew || desktopUnchanged,
    `facts.desktop must be ${TARGET.desktop} published or ${TARGET.desktopCurrent} with "unchanged": true`);
  if (desktopNew) require(d?.unchanged !== true, `facts.desktop unchanged:true cannot be combined with ${TARGET.desktop}`);
  require(d?.tag === `v${d.version}`, `facts.desktop.tag must be v${d.version}`);
  e.notes ||= `docs/releases/${e.version}.md`;
  if (desktopNew) d.notes ||= `docs/releases/${d.version}.md`;

  // Current published state comes from the maintained README table.
  const stateRow = get('README.md').match(/^\| Verified published versions \| `lv24-seo ([^`]+)` \| `([^`]+)` \| (\d{4}-\d{2}-\d{2}) \|$/m);
  require(stateRow, 'README.md verified published versions row not found');
  const state = { engine: stateRow[1], desktop: stateRow[2], date: stateRow[3] };
  require([OLD.engine, TARGET.engine].includes(state.engine), `Unsupported active engine version ${state.engine}`);
  require([TARGET.desktopCurrent, TARGET.desktop].includes(state.desktop), `Unsupported active desktop version ${state.desktop}`);
  if (state.desktop === TARGET.desktop) {
    require(desktopNew, 'Desktop 0.10.0 is already active; pass published Desktop 0.10.0 facts');
    require(state.engine === TARGET.engine, `Inconsistent state: engine ${state.engine}, desktop ${state.desktop}`);
  }
  if (desktopUnchanged) require(state.desktop === TARGET.desktopCurrent, 'Desktop 0.9.9 unchanged facts cannot be used after 0.10.0 is published');

  const engineSnapPath = `_source/engine-${e.version}-release.md`;
  const desktopSnapPath = `_source/desktop-${TARGET.desktop}-release.md`;
  const engineSnapExists = existsSync(join(ROOT, engineSnapPath));
  const desktopSnapExists = existsSync(join(ROOT, desktopSnapPath));
  if (state.engine === TARGET.engine) require(engineSnapExists, `${engineSnapPath} missing for active engine ${TARGET.engine}`);
  else {
    require(state.engine === OLD.engine, `Unsupported active engine version ${state.engine}`);
    require(!engineSnapExists, `${engineSnapPath} exists while active engine is still ${OLD.engine}`);
  }
  if (desktopNew) {
    if (state.desktop === TARGET.desktopCurrent) require(!desktopSnapExists, `${desktopSnapPath} exists before desktop ${TARGET.desktop} is active`);
  } else {
    require(!desktopSnapExists, `${desktopSnapPath} exists while Desktop ${TARGET.desktop} is not published; refusing partial state`);
  }

  // Idempotent rerun on an already-refreshed clean tree.
  const alreadyTarget = state.engine === TARGET.engine && (
    (desktopUnchanged && state.desktop === TARGET.desktopCurrent && engineSnapExists && !desktopSnapExists) ||
    (desktopNew && state.desktop === TARGET.desktop && engineSnapExists && desktopSnapExists)
  );
  if (alreadyTarget) {
    console.log(`Already refreshed for engine ${e.version} and desktop ${d.version}; nothing to do.`);
    return;
  }

  const releaseEn = get('docs/release/index.md');
  require(releaseEn.includes(`Engine **${e.version}** is published`) || releaseEn.includes(`Engine **${OLD.engine}** is available`),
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
  const assets = new Map(desktopRelease.assets.map((a) => [a.name, a]));
  require(assets.has('latest.json') && assets.has('SHA256SUMS.txt'), 'Desktop release lacks latest.json or SHA256SUMS.txt');

  const latest = JSON.parse(fetchReleaseAsset(DESKTOP_REPO_SLUG, assets.get('latest.json').id));
  require(latest?.version === d.version, `Desktop latest.json version ${latest?.version} != ${d.version}`);
  const sums = fetchReleaseAsset(DESKTOP_REPO_SLUG, assets.get('SHA256SUMS.txt').id);
  const sumNames = new Set(sums.split(/\r?\n/).map((l) => l.trim().split(/\s+/).pop()).filter(Boolean));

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

  // Source snapshot files must be exact blobs from the tagged releases.
  const engineBlob = gitRaw(engineRepo, ['show', `${e.tag}:${e.notes}`]);
  require(engineBlob.trim().length > 0, 'Tagged engine release notes are empty');
  if (engineSnapExists) {
    const currentSnapshot = readFileSync(join(ROOT, engineSnapPath), 'utf8');
    require(currentSnapshot === engineBlob, `${engineSnapPath} differs from ${e.tag}:${e.notes}`);
  }
  let desktopBlob = null;
  if (desktopNew) {
    desktopBlob = gitRaw(desktopRepo, ['show', `${d.tag}:${d.notes}`]);
    require(desktopBlob.trim().length > 0, 'Tagged desktop release notes are empty');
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

  const facts = {
    e, d, engineBundled, engineSha, desktopSha,
    date: factsRaw.verified_at,
    highlights: factsRaw.highlights || {},
    desktopNew,
    desktopChanged: desktopNew,
    engineChanged: state.engine !== e.version,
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

  // 4. Snapshot provenance.
  const engineBlobSha256 = createHash('sha256').update(engineBlob).digest('hex');
  if (state.engine === OLD.engine) put(engineSnapPath, engineBlob);
  if (desktopNew) {
    require(desktopBlob && desktopBlob.trim().length > 0, 'Desktop release notes blob missing');
    require(!existsSync(join(ROOT, desktopSnapPath)), `${desktopSnapPath} already exists; refusing to overwrite an immutable snapshot`);
    put(desktopSnapPath, desktopBlob);
  }
  const sourceReadmePath = '_source/README.md';
  let sourceReadme = get(sourceReadmePath);
  const refreshStart = sourceReadme.indexOf('## Verified release refresh (');
  const engineRow = `| \`engine-${e.version}-release.md\` | \`lv24-seo-optimizer\` \`${e.tag}\` | \`${engineSha}\` |`;
  const desktopRow = desktopNew ? `| \`desktop-${d.version}-release.md\` | \`lv24-seo-optimizer-desktop\` \`${d.tag}\` | \`${desktopSha}\` |` : null;
  if (refreshStart >= 0) {
    require(state.engine === TARGET.engine, '_source/README.md already has a refresh section while engine is not yet refreshed');
    require(sourceReadme.slice(refreshStart).includes('engine-0.18.1-release.md'), '_source/README.md refresh section lacks engine 0.18.1 provenance');
    require(!sourceReadme.slice(refreshStart).includes('desktop-0.10.0-release.md') || desktopNew,
      '_source/README.md already lists desktop 0.10.0 while desktop is unchanged');
  }
  const refreshSection = [`## Verified release refresh (${facts.date})`, '',
    'The files below are exact Git blobs from the verified public release tags. They do not replace the baseline snapshot or the 2026-12-14 supplement. Candidate wording inside a tagged release note is historical evidence; actual publication status was verified against the registries, GitHub Releases and release assets.',
    '', '| File | Source tag | Commit |', '|---|---|---|', engineRow, ...(desktopRow ? [desktopRow] : [])].join('\n');
  if (refreshStart >= 0) {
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
  }
  const desiredRows = [];
  if (!mapText.includes(`engine-${e.version}-release.md`)) desiredRows.push(`| \`engine-${e.version}-release.md\` | \`/release/\` | Immutable tagged release refresh. |`);
  if (desktopNew && !mapText.includes(`desktop-${d.version}-release.md`)) desiredRows.push(`| \`desktop-${d.version}-release.md\` | \`/release/\` | Immutable tagged release refresh. |`);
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
  const refreshSources = [`engine ${OLD.engine} / Desktop ${OLD.desktop}`, `engine ${e.version}`, ...(desktopNew ? [`Desktop ${d.version}`] : [])];
  const refreshSourcesText = refreshSources.length === 2
    ? `${refreshSources[0]} and ${refreshSources[1]}`
    : `${refreshSources.slice(0, -1).join(', ')} and ${refreshSources[refreshSources.length - 1]}`;
  const summaryParagraph = `The 2026-12-14 release supplement and the ${facts.date} release refresh preserve the original guide baseline and add exact tagged sources for ${refreshSourcesText}. See [snapshot provenance](_source/README.md). The portal release page distinguishes published distributions from candidates; it does not assert that all older walkthroughs have been rewritten.`;
  for (const relPath of ['README.md', 'ARCHITECTURE.md', 'AGENTS.md']) {
    replaceIn(relPath, /The 2026-12-14 release supplement[\s\S]*?rewritten\./,
      summaryParagraph, 'release supplement paragraph');
  }
  replaceIn('docs/public/llms.txt', /verified published versions: engine [^ \n]+ \/\n> desktop [^ \n]+ \([0-9]{4}-[0-9]{2}-[0-9]{2}\)\./,
    `verified published versions: engine ${e.version} /\n> desktop ${d.version} (${facts.date}).`, 'llms published versions');
  replaceIn('docs/public/llms.txt', /supplement\.\./g, 'supplement.', 'llms double period', 0);

  // 9. Report or write; keep historical snapshots and release notes untouched.
  const changed = [];
  for (const [relPath, after] of planned) {
    const before = original.get(relPath);
    if (before !== after) changed.push(relPath);
  }
  const warnings = [];
  for (const full of walkDocs(join(ROOT, 'docs'))) {
    const relPath = rel(full);
    if (/^docs\/(ru\/|zh\/)?release\/index\.md$/.test(relPath)) continue;
    const text = planned.get(relPath) ?? normalize(readFileSync(full, 'utf8'));
    text.split('\n').forEach((line, i) => {
      if (line.includes(OLD.engine)) warnings.push(`${relPath}:${i + 1}: historical engine ${OLD.engine} reference preserved`);
      if (desktopNew && line.includes(OLD.desktop)) warnings.push(`${relPath}:${i + 1}: still mentions desktop ${OLD.desktop}`);
    });
  }
  console.log(`verified engine ${e.version} tag=${e.tag} commit=${engineSha} snapshot_sha256=${engineBlobSha256} npm/pypi/mcp=ok`);
  console.log(`verified desktop ${d.version} tag=${d.tag} commit=${desktopSha} bundled_engine=${engineBundled} min_engine=${minEngine} assets=${assets.size}${desktopUnchanged ? ' unchanged' : ' published'}`);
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

main().catch((error) => fail(error.message));
