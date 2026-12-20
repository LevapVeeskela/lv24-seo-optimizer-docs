import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  assertPublishedReleaseNotes,
  buildDesktopProvenance,
  buildRefreshSection,
  classifyReleaseNotes,
  findStaleDesktopMentions,
  parseSha256Sums,
  releaseSection,
  validateDesktopPostRelease,
  validateDesktopReleaseContract,
  validateLocalIdempotence,
} from './refresh-release.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const VERSION = '0.11.1';
const TAG = 'v0.11.1';
const REPO_SLUG = 'LevapVeeskela/lv24-seo-optimizer-desktop';
const TAG_COMMIT = '094cd021534623e9dab9b857d44b1b5cc36c84bb';
const POST_COMMIT = '1'.repeat(40);
const CANDIDATE_NOTES = [
  '# LV24 SEO Optimizer Desktop 0.11.1 — release candidate',
  '',
  'Status: source candidate only; Desktop 0.11.1 remains the published version.',
  'Engine target: 0.18.2 / schema 17 (candidate). The 0.18.2 sidecar checksums have been reset; regenerate from actual released builds, and check contracts against the published engine before shipping.',
  'Run qualification before shipping. The owner-gated publish job needs repository-owner approval. Do not advertise an installer or updater path as verified before testing it.',
].join('\n');
const RELEASED_NOTES = [
  '# LV24 SEO Optimizer Desktop 0.11.1',
  '',
  '**Status: released (2026-12-20).** Published on GitHub Releases bundling `lv24-seo 0.18.2`.',
  'Verify SHA256SUMS.txt before installing.',
].join('\n');

function fixtureAssets(version = VERSION) {
  return [
    'latest.json',
    'SHA256SUMS.txt',
    `LV24.SEO.Optimizer_${version}_x64-setup.exe`,
    `LV24.SEO.Optimizer_${version}_x64-setup.exe.sig`,
    `LV24-SEO-Optimizer_${version}_x64-portable.zip`,
    `LV24-SEO-Optimizer_${version}_x64-portable.zip.sha256`,
    `LV24.SEO.Optimizer_${version}_amd64.AppImage`,
    `LV24.SEO.Optimizer_${version}_amd64.AppImage.sig`,
    `LV24.SEO.Optimizer_${version}_amd64.deb`,
    `LV24.SEO.Optimizer_${version}_amd64.deb.sig`,
    `LV24.SEO.Optimizer-${version}-1.x86_64.rpm`,
    `LV24.SEO.Optimizer-${version}-1.x86_64.rpm.sig`,
    `LV24.SEO.Optimizer_${version}_aarch64.dmg`,
    `LV24.SEO.Optimizer_${version}_x64.dmg`,
    `LV24.SEO.Optimizer_${version}_aarch64.app.tar.gz`,
    `LV24.SEO.Optimizer_${version}_aarch64.app.tar.gz.sig`,
    `LV24.SEO.Optimizer_${version}_x64.app.tar.gz`,
    `LV24.SEO.Optimizer_${version}_x64.app.tar.gz.sig`,
  ];
}

function fixtureSums(assetNames = fixtureAssets()) {
  return `${assetNames
    .filter((name) => name !== 'SHA256SUMS.txt')
    .map((name) => `${createHash('sha256').update(name).digest('hex')}  ${name}`)
    .join('\n')}\n`;
}

function fixtureAssetName(kind) {
  const assets = fixtureAssets();
  const match = assets.find((name) => {
    if (kind === 'setup') return name.endsWith('-setup.exe');
    if (kind === 'appimage') return name.endsWith('.AppImage');
    if (kind === 'deb') return name.endsWith('.deb');
    if (kind === 'rpm') return name.endsWith('.rpm');
    if (kind === 'mac-arm') return name.endsWith('_aarch64.app.tar.gz');
    if (kind === 'mac-x64') return name.endsWith('_x64.app.tar.gz');
    return false;
  });
  assert.ok(match, `fixture asset missing for ${kind}`);
  return match;
}

function fixtureLatest(version = VERSION, tag = TAG) {
  const prefix = `https://github.com/${REPO_SLUG}/releases/download/${tag}/`;
  const platformAssets = {
    'windows-x86_64': fixtureAssetName('setup'),
    'windows-x86_64-nsis': fixtureAssetName('setup'),
    'linux-x86_64': fixtureAssetName('appimage'),
    'linux-x86_64-appimage': fixtureAssetName('appimage'),
    'linux-x86_64-deb': fixtureAssetName('deb'),
    'linux-x86_64-rpm': fixtureAssetName('rpm'),
    'darwin-aarch64': fixtureAssetName('mac-arm'),
    'darwin-aarch64-app': fixtureAssetName('mac-arm'),
    'darwin-x86_64': fixtureAssetName('mac-x64'),
    'darwin-x86_64-app': fixtureAssetName('mac-x64'),
  };
  return {
    version,
    pub_date: '2026-12-20T00:00:00Z',
    platforms: Object.fromEntries(
      Object.entries(platformAssets).map(([key, asset]) => [
        key,
        { url: `${prefix}${asset}`, signature: 'A'.repeat(88) },
      ]),
    ),
  };
}

function contractFixture(overrides = {}) {
  const assetNames = overrides.assetNames ?? fixtureAssets();
  return {
    version: overrides.version ?? VERSION,
    tag: overrides.tag ?? TAG,
    repoSlug: REPO_SLUG,
    assetNames,
    latest: overrides.latest ?? fixtureLatest(),
    sumsText: overrides.sumsText ?? fixtureSums(assetNames),
  };
}

test('accepts the complete 18-asset Desktop contract and 17-line checksum manifest', () => {
  const result = validateDesktopReleaseContract(contractFixture());
  assert.equal(result.assetCount, 18);
  assert.equal(result.checksumCount, 17);
  assert.equal(result.platformCount, 10);
  assert.ok(result.sumNames.has('latest.json'));
  assert.ok(result.sumNames.has(`LV24.SEO.Optimizer_${VERSION}_x64-setup.exe.sig`));
  assert.ok(result.sumNames.has(`LV24-SEO-Optimizer_${VERSION}_x64-portable.zip.sha256`));
});

test('rejects the synthetic 11-asset / all-zero checksum release fixture', () => {
  const synthetic = [
    'latest.json',
    'SHA256SUMS.txt',
    `LV24.SEO.Optimizer_${VERSION}_x64-setup.exe`,
    `LV24-SEO-Optimizer_${VERSION}_x64-portable.zip`,
    `LV24.SEO.Optimizer_${VERSION}_amd64.AppImage`,
    `LV24.SEO.Optimizer_${VERSION}_amd64.deb`,
    `LV24.SEO.Optimizer-${VERSION}-1.x86_64.rpm`,
    `LV24.SEO.Optimizer_${VERSION}_x64.dmg`,
    `LV24.SEO.Optimizer_${VERSION}_aarch64.dmg`,
    `LV24.SEO.Optimizer_${VERSION}_x64.app.tar.gz`,
    `LV24.SEO.Optimizer_${VERSION}_aarch64.app.tar.gz`,
  ];
  const syntheticSums = `${synthetic
    .filter((name) => name !== 'SHA256SUMS.txt')
    .map((name) => `${'0'.repeat(64)}  ${name}`)
    .join('\n')}\n`;
  assert.throws(
    () => validateDesktopReleaseContract(contractFixture({
      assetNames: synthetic,
      latest: { version: VERSION },
      sumsText: syntheticSums,
    })),
    /Windows NSIS installer signature missing/,
  );
  assert.throws(() => parseSha256Sums(syntheticSums), /placeholder all-zero digest/);
});

test('requires every required signature/checksum sidecar and exact checksum coverage', () => {
  const withoutSetupSig = fixtureAssets().filter((name) => !name.endsWith('-setup.exe.sig'));
  assert.throws(
    () => validateDesktopReleaseContract(contractFixture({ assetNames: withoutSetupSig })),
    /Windows NSIS installer signature missing/,
  );
  const withoutPortableSidecar = fixtureAssets().filter((name) => !name.endsWith('-portable.zip.sha256'));
  assert.throws(
    () => validateDesktopReleaseContract(contractFixture({ assetNames: withoutPortableSidecar })),
    /Windows portable checksum missing/,
  );
  const withoutAppImageSig = fixtureAssets().filter((name) => !name.endsWith('.AppImage.sig'));
  assert.throws(
    () => validateDesktopReleaseContract(contractFixture({ assetNames: withoutAppImageSig })),
    /Linux AppImage updater signature missing/,
  );
  const completedFixture = contractFixture();
  const missingLine = completedFixture.sumsText.split('\n').slice(1).join('\n');
  assert.throws(
    () => validateDesktopReleaseContract({ ...completedFixture, sumsText: missingLine }),
    /SHA256SUMS\.txt missing entries/,
  );
  assert.throws(
    () => validateDesktopReleaseContract({ ...completedFixture, sumsText: completedFixture.sumsText.replace(/\n/g, '\n ').trim() }),
    /malformed checksum line/,
  );
});

test('validates latest.json version, required platforms, signatures, URLs and asset references', () => {
  const current = contractFixture();
  const missingPlatform = structuredClone(current.latest);
  delete missingPlatform.platforms['windows-x86_64-nsis'];
  assert.throws(
    () => validateDesktopReleaseContract({ ...current, latest: missingPlatform }),
    /latest\.json missing platform windows-x86_64-nsis/,
  );
  const shortSignature = structuredClone(current.latest);
  shortSignature.platforms['darwin-x86_64-app'].signature = 'short';
  assert.throws(
    () => validateDesktopReleaseContract({ ...current, latest: shortSignature }),
    /signature is missing or too short/,
  );
  const foreignUrl = structuredClone(current.latest);
  foreignUrl.platforms['windows-x86_64'].url = 'https://example.com/setup.exe';
  assert.throws(
    () => validateDesktopReleaseContract({ ...current, latest: foreignUrl }),
    /URL is not under/,
  );
  const wrongVersion = structuredClone(current.latest);
  wrongVersion.version = '0.9.9';
  assert.throws(
    () => validateDesktopReleaseContract({ ...current, latest: wrongVersion }),
    /latest\.json version 0\.9\.9 != 0\.11\.1/,
  );
  const missingAsset = structuredClone(current.latest);
  missingAsset.platforms['windows-x86_64'].url = `${missingAsset.platforms['windows-x86_64'].url.replace(/-setup\.exe$/, '-missing.exe')}`;
  assert.throws(
    () => validateDesktopReleaseContract({ ...current, latest: missingAsset }),
    /references missing asset/,
  );
});

test('rejects candidate/unpublished Desktop release notes as a published snapshot', () => {
  assert.throws(() => assertPublishedReleaseNotes(CANDIDATE_NOTES, 'v0.11.1:docs/releases/0.11.1.md'), /not a published release note/);
  assert.equal(assertPublishedReleaseNotes(RELEASED_NOTES), true);
  assert.throws(() => assertPublishedReleaseNotes('   '), /is empty/);
});

test('detects stale prior Desktop version mentions across active docs', () => {
  const hits = findStaleDesktopMentions([
    ['docs/ru/start/index.md', 'Версия `0.11.1`.\nНастольное приложение — версия `0.9.9` с движком `lv24-seo 0.15.3`.'],
  ], '0.9.9');
  assert.equal(hits.length, 1);
  assert.match(hits[0], /docs\/ru\/start\/index\.md:2/);
  assert.deepEqual(findStaleDesktopMentions([['docs/a.md', 'Desktop `0.11.1`']], '0.9.9'), []);
  assert.equal(findStaleDesktopMentions([['docs/a.md', 'Desktop `0.10.0` is current.']], '0.10.0').length, 1);
  assert.deepEqual(findStaleDesktopMentions([
    ['docs/a.md', '**Engine 0.10.0** and `lv24-seo 0.10.0`; `MIN_ENGINE_VERSION` is `0.10.0`; Known limits in 0.10.0; _source/engine-releases-0.10.0.md.'],
  ], '0.10.0'), []);
});

test('published release status template uses precise manifest/checksum wording in all locales', () => {
  const facts = {
    e: { version: '0.18.1', tag: 'v0.18.1', run: 49411678327, notes: 'docs/releases/0.18.1.md' },
    d: { version: VERSION, tag: TAG, notes: 'docs/releases/0.11.1.md' },
    engineBundled: '0.18.0',
    engineSha: 'dfbe018a882548c9f2f8224853fb590e4eff9b92',
    desktopSha: TAG_COMMIT,
    date: '2026-12-15',
    highlights: { en: [], ru: [], zh: [] },
    desktopNew: true,
    desktopPublishedNotesCommit: POST_COMMIT,
    desktopPublishedNotesPath: 'docs/releases/0.11.1.md',
  };
  const en = releaseSection('en', facts).join('\n');
  assert.match(en, /release asset set, `latest\.json` and the `SHA256SUMS\.txt` manifest were verified/);
  assert.match(en, new RegExp(`blob/${POST_COMMIT}/docs/releases/0\\.11\\.1\\.md`));
  assert.doesNotMatch(en, /blob\/v0\.11\.1\/docs\/releases\/0\.11\.1\.md/);
  assert.match(releaseSection('ru', facts).join('\n'), /набор релизных файлов, `latest\.json` и манифест `SHA256SUMS\.txt` проверены/);
  assert.match(releaseSection('zh', facts).join('\n'), /发布资源集合、`latest\.json` 与 `SHA256SUMS\.txt` 清单均已核对/);
});

test('active checksum wording and RU quickstart baseline do not overclaim or drift', () => {
  const wording = [
    ['docs/install/index.md', /every other published asset/i],
    ['docs/ru/install/index.md', /всех остальных опубликованных файлов/],
    ['docs/zh/install/index.md', /其余所有已发布资源/],
    ['docs/security/index.md', /every other published asset/i],
    ['docs/ru/security/index.md', /всех остальных опубликованных файлов/],
    ['docs/zh/security/index.md', /其余所有已发布文件/],
  ];
  for (const [relPath, expected] of wording) {
    const text = readFileSync(join(ROOT, relPath), 'utf8');
    assert.doesNotMatch(text, /covers every published asset|покрывает все опубликованные файлы|覆盖所有已发布资源|覆盖每个已发布文件|覆盖每个已发布产物/i, relPath);
    assert.match(text, expected, relPath);
  }
  const ruStart = readFileSync(join(ROOT, 'docs/ru/start/index.md'), 'utf8').split('\n');
  const desktopLine = ruStart.find((line) => line.includes('Настольное приложение — версия'));
  assert.ok(desktopLine, 'RU quickstart desktop baseline line missing');
  assert.match(desktopLine, /`0\.9\.8`.*`lv24-seo 0\.15\.2`.*`0\.15\.2`/);
  assert.doesNotMatch(desktopLine, /`0\.9\.9`|`0\.15\.3`/);
});

test('0.11.1 requires deb and rpm signatures and exact asset inventory', () => {
 for (const suffix of ['.deb.sig','.rpm.sig']) {
  const names = fixtureAssets().filter(x=>!x.endsWith(suffix));
  assert.throws(()=>validateDesktopReleaseContract(contractFixture({assetNames:names})),/signature|inventory/);
 }
 const names=[...fixtureAssets(),'unknown-0.11.1.txt'];
 assert.throws(()=>validateDesktopReleaseContract(contractFixture({assetNames:names})),/inventory/);
});
test('0.11.1 requires exact ten platforms, correct per-platform assets and alias signatures', () => {
 const variants=[
  x=>delete x.platforms['linux-x86_64-deb'],
  x=>delete x.platforms['linux-x86_64-rpm'],
  x=>x.platforms['unknown']=x.platforms['linux-x86_64'],
  x=>x.platforms['windows-x86_64'].url=x.platforms['linux-x86_64'].url,
  x=>x.platforms['darwin-aarch64-app'].url=x.platforms['darwin-x86_64-app'].url,
  x=>x.platforms['linux-x86_64-appimage'].signature='B'.repeat(88),
 ];
 for(const mutate of variants){
  const latest=fixtureLatest();mutate(latest);
  assert.throws(()=>validateDesktopReleaseContract(contractFixture({latest})));
 }
});
test('0.11.1 rejects nonexistent or malformed UTC calendar dates',()=>{
 for(const date of ['2026-02-30T00:00:00Z','invalidZ','2026-12-15T25:00:00Z']){
  const latest=fixtureLatest();latest.pub_date=date;
  assert.throws(()=>validateDesktopReleaseContract(contractFixture({latest})),/pub_date/);
 }
});

test('candidate-at-build tagged blob stays historical while final notes come from a separate verified post-release commit', () => {
  const taggedClass = classifyReleaseNotes(CANDIDATE_NOTES);
  assert.equal(taggedClass.status, 'candidate-at-build');
  assert.ok(taggedClass.candidateMarkers.includes('release candidate'));
  assert.throws(() => assertPublishedReleaseNotes(CANDIDATE_NOTES), /not a published release note/);
  assert.equal(classifyReleaseNotes(RELEASED_NOTES).status, 'published-at-tag');
  const patchCandidate = classifyReleaseNotes('# 0.18.2 - hardening\n\nStatus: patch candidate; not published.\n');
  assert.equal(patchCandidate.status, 'candidate-at-build');
  assert.ok(patchCandidate.candidateMarkers.includes('patch candidate; not published'));
  const post = validateDesktopPostRelease(
    { commit: POST_COMMIT, notes: 'docs/releases/0.11.1.md' },
    { tagCommit: TAG_COMMIT, defaultNotes: 'docs/releases/0.11.1.md' },
  );
  assert.equal(post.commit, POST_COMMIT);
  assert.equal(post.notes, 'docs/releases/0.11.1.md');
  const provenance = buildDesktopProvenance({
    version: VERSION,
    tag: TAG,
    tagCommit: TAG_COMMIT,
    tagNotesPath: 'docs/releases/0.11.1.md',
    tagNotesText: CANDIDATE_NOTES,
    postReleaseCommit: POST_COMMIT,
    postReleaseNotesPath: 'docs/releases/0.11.1.md',
    postReleaseNotesText: RELEASED_NOTES,
    postReleaseDescendsFromTag: true,
    postReleaseOnMain: true,
  });
  assert.equal(provenance.tagged.path, '_source/desktop-0.11.1-release.md');
  assert.equal(provenance.tagged.status, 'candidate-at-build');
  assert.equal(provenance.tagged.commit, TAG_COMMIT);
  assert.equal(provenance.published.path, '_source/desktop-0.11.1-published-notes.md');
  assert.equal(provenance.published.status, 'published');
  assert.equal(provenance.published.commit, POST_COMMIT);
  assert.notEqual(provenance.tagged.path, provenance.published.path);
  assert.notEqual(provenance.tagged.sha256, provenance.published.sha256);
  const section = buildRefreshSection({
    date: '2026-12-15',
    engine: { version: '0.18.1', tag: 'v0.18.1', commit: 'dfbe018a882548c9f2f8224853fb590e4eff9b92', status: 'candidate-at-build' },
    desktop: {
      version: VERSION,
      tag: TAG,
      tagCommit: TAG_COMMIT,
      notesPath: 'docs/releases/0.11.1.md',
      taggedStatus: provenance.tagged.status,
      publishedCommit: POST_COMMIT,
      publishedNotesPath: 'docs/releases/0.11.1.md',
    },
  });
  const tableRows = section.split('\n').filter((line) => line.startsWith('|'));
  const taggedRow = tableRows.find((line) => line.includes('`desktop-0.11.1-release.md`'));
  const publishedRow = tableRows.find((line) => line.includes('`desktop-0.11.1-published-notes.md`'));
  assert.ok(taggedRow.includes(TAG_COMMIT) && !taggedRow.includes(POST_COMMIT));
  assert.ok(taggedRow.includes('candidate-at-build') && taggedRow.includes('not publication evidence'));
  assert.ok(publishedRow.includes(POST_COMMIT) && !publishedRow.includes(TAG_COMMIT));
  assert.ok(publishedRow.includes('separate source'));
  assert.match(section, /the two sources are not mixed/);
});

test('provenance rejects missing, same-commit, non-descendant, off-main or candidate post-release sources', () => {
  assert.throws(() => validateDesktopPostRelease(null, { tagCommit: TAG_COMMIT }), /post_release/);
  assert.throws(() => validateDesktopPostRelease({ commit: 'abc' }, { tagCommit: TAG_COMMIT }), /40-character/);
  assert.throws(() => validateDesktopPostRelease({ commit: TAG_COMMIT }, { tagCommit: TAG_COMMIT }), /separate post-release commit/);
  assert.throws(() => validateDesktopPostRelease({ commit: POST_COMMIT, notes: '../outside.md' }, { tagCommit: TAG_COMMIT }), /repository-relative/);
  assert.throws(() => validateDesktopPostRelease({ commit: POST_COMMIT, notes: 'docs\\releases\\0.11.1.md' }, { tagCommit: TAG_COMMIT }), /repository-relative/);

  const base = {
    version: VERSION,
    tag: TAG,
    tagCommit: TAG_COMMIT,
    tagNotesPath: 'docs/releases/0.11.1.md',
    tagNotesText: CANDIDATE_NOTES,
    postReleaseCommit: POST_COMMIT,
    postReleaseNotesPath: 'docs/releases/0.11.1.md',
    postReleaseNotesText: RELEASED_NOTES,
    postReleaseDescendsFromTag: true,
    postReleaseOnMain: true,
  };
  assert.throws(() => buildDesktopProvenance({ ...base, postReleaseCommit: TAG_COMMIT }), /separate commit/);
  assert.throws(() => buildDesktopProvenance({ ...base, postReleaseDescendsFromTag: false }), /not a verified descendant/);
  assert.throws(() => buildDesktopProvenance({ ...base, postReleaseOnMain: false }), /not reachable from public main/);
  assert.throws(() => buildDesktopProvenance({ ...base, postReleaseNotesText: CANDIDATE_NOTES }), /not a published release note/);
  assert.throws(() => buildDesktopProvenance({ ...base, postReleaseNotesText: '   ' }), /Post-release desktop notes are empty/);
  assert.throws(() => classifyReleaseNotes('   '), /is empty/);
});

test('engine-only provenance README matches the generated candidate-at-build model', () => {
  const generated = buildRefreshSection({
    date: '2026-12-15',
    engine: { version: '0.18.1', tag: 'v0.18.1', commit: 'dfbe018a882548c9f2f8224853fb590e4eff9b92', status: 'candidate-at-build' },
    desktop: null,
  });
  const readme = readFileSync(join(ROOT, '_source/README.md'), 'utf8');
  assert.ok(readme.includes(generated), 'generated engine-only provenance section missing from _source/README.md');
  assert.match(readme, /candidate-at-build/);
  const desktopOnly = buildRefreshSection({
    date: '2026-12-18',
    engine: null,
    desktop: {
      version: '0.11.0',
      tag: 'v0.11.0',
      tagCommit: '833086cec71ddde277edd32bb27df9a7b7ff9d77',
      notesPath: 'docs/releases/0.11.0.md',
      taggedStatus: 'published-at-tag',
      publishedCommit: '3168a79501da2c49fb9552c0e75a907c5d726444',
      publishedNotesPath: 'docs/releases/0.11.0.md',
    },
  });
  assert.ok(readme.includes(desktopOnly), 'generated Desktop 0.11.0 provenance section missing from _source/README.md');
  assert.match(readme, /desktop-0\.10\.0-release\.md/);
});

test('desktop-only provenance section omits the unchanged engine row and keeps the separate Desktop sources', () => {
  const section = buildRefreshSection({
    date: '2026-12-20',
    engine: null,
    desktop: {
      version: VERSION,
      tag: TAG,
      tagCommit: TAG_COMMIT,
      notesPath: 'docs/releases/0.11.1.md',
      taggedStatus: 'candidate-at-build',
      publishedCommit: POST_COMMIT,
      publishedNotesPath: 'docs/releases/0.11.1.md',
    },
  });
  assert.doesNotMatch(section, /engine-0\.18\.2-release\.md/);
  assert.match(section, /desktop-0\.11\.1-release\.md/);
  assert.match(section, /desktop-0\.11\.1-published-notes\.md/);
  assert.match(section, /the two sources are not mixed/);
});

test('final notes are bound to canonical versioned path/title, explicit released calendar status and verified published_at date', () => {
  const base = {
    version: VERSION,
    tag: TAG,
    tagCommit: TAG_COMMIT,
    tagNotesPath: 'docs/releases/0.11.1.md',
    tagNotesText: CANDIDATE_NOTES,
    postReleaseCommit: POST_COMMIT,
    postReleaseNotesPath: 'docs/releases/0.11.1.md',
    postReleaseNotesText: RELEASED_NOTES,
    postReleaseDescendsFromTag: true,
    postReleaseOnMain: true,
  };
  assert.equal(buildDesktopProvenance(base).published.status, 'published');
  assert.equal(buildDesktopProvenance({ ...base, verifiedPublishedAt: '2026-12-20T10:20:30Z' }).published.status, 'published');
  assert.equal(buildDesktopProvenance({ ...base, verifiedPublishedAt: '2026-12-20T10:20:30.123Z' }).published.status, 'published');
  assert.throws(() => buildDesktopProvenance({ ...base, postReleaseNotesPath: 'README.md' }), /path does not match release version/);
  assert.throws(() => buildDesktopProvenance({ ...base, postReleaseNotesPath: 'docs/releases/0.9.9.md' }), /path does not match release version/);
  assert.throws(() => buildDesktopProvenance({ ...base, postReleaseNotesPath: 'docs\\releases\\0.11.1.md' }), /path does not match release version/);
  assert.throws(() => buildDesktopProvenance({ ...base, postReleaseNotesText: RELEASED_NOTES.replace('Desktop 0.11.1', 'Desktop 0.9.9') }), /title does not match release version/);
  assert.throws(() => buildDesktopProvenance({ ...base, postReleaseNotesText: '# LV24 SEO Optimizer Desktop 0.11.1\n\nInstallation guide.' }), /explicit released status/);
  assert.throws(() => buildDesktopProvenance({ ...base, postReleaseNotesText: '**Status: released (2026-12-15).** Published.\n# LV24 SEO Optimizer Desktop 0.11.1' }), /title does not match release version/);
  for (const invalidDate of ['2026-02-30', '2026-13-01', '2026-00-10', 'not-a-date']) {
    assert.throws(
      () => buildDesktopProvenance({
        ...base,
        postReleaseNotesText: `# LV24 SEO Optimizer Desktop 0.11.1\n\n**Status: released (${invalidDate}).** Published.`,
      }),
      /release date is invalid|explicit released status/,
    );
  }
  assert.throws(() => buildDesktopProvenance({ ...base, verifiedPublishedAt: '2026-12-21T10:20:30Z' }), /does not match verified published_at date/);
  for (const badPublishedAt of ['2026-12-15', '2026-12-15T25:00:00Z', 'not-a-date', '2026-12-15T10:20:30+00:00']) {
    assert.throws(() => buildDesktopProvenance({ ...base, verifiedPublishedAt: badPublishedAt }), /published_at is not a valid UTC timestamp/);
  }
});

test('accepts the actual 0.9.9 released notes format and binds its release date to verified published_at', () => {
  const notes099 = [
    '# LV24 SEO Optimizer Desktop 0.9.9',
    '',
    '**Status: released (2026-11-20).** `0.9.9` is published on GitHub Releases for Windows x64, Linux x64',
    'and macOS arm64/x64. `0.9.8` remains available for rollback and as the previous in-app update source.',
    'See [`0.9.8.md`](0.9.8.md) for that release\'s notes.',
    '',
    '## Limitations',
    '',
    '- OS packages remain unsigned (Windows, Linux) or ad-hoc signed (macOS). Verify `SHA256SUMS.txt`.',
  ].join('\n');
  const provenance = buildDesktopProvenance({
    version: '0.9.9',
    tag: 'v0.9.9',
    tagCommit: 'e'.repeat(40),
    tagNotesPath: 'docs/releases/0.9.9.md',
    tagNotesText: 'release candidate',
    postReleaseCommit: 'a'.repeat(40),
    postReleaseNotesPath: 'docs/releases/0.9.9.md',
    postReleaseNotesText: notes099,
    postReleaseDescendsFromTag: true,
    postReleaseOnMain: true,
    verifiedPublishedAt: '2026-11-20T12:00:00Z',
  });
  assert.equal(provenance.published.status, 'published');
  assert.equal(provenance.published.path, '_source/desktop-0.9.9-published-notes.md');
  assert.throws(
    () => buildDesktopProvenance({
      version: '0.9.9',
      tag: 'v0.9.9',
      tagCommit: 'e'.repeat(40),
      tagNotesPath: 'docs/releases/0.9.9.md',
      tagNotesText: 'release candidate',
      postReleaseCommit: 'a'.repeat(40),
      postReleaseNotesPath: 'docs/releases/0.9.9.md',
      postReleaseNotesText: notes099,
      postReleaseDescendsFromTag: true,
      postReleaseOnMain: true,
      verifiedPublishedAt: '2026-11-21T12:00:00Z',
    }),
    /does not match verified published_at date/,
  );
});

test('rejects noncanonical non-updater distribution names',()=>{
 for(const suffix of ['_x64-portable.zip','_aarch64.dmg','_x64.dmg']){
  const names=fixtureAssets().map(n=>n.includes(suffix)?n.replace('Optimizer','Unexpected'):n);
  assert.throws(()=>validateDesktopReleaseContract(contractFixture({assetNames:names})),/inventory|canonical/);
 }
});
test('rejects conflicting released status dates',()=>{
 assert.throws(()=>buildDesktopProvenance({version:VERSION,tag:TAG,tagCommit:TAG_COMMIT,tagNotesPath:'docs/releases/0.11.1.md',tagNotesText:CANDIDATE_NOTES,postReleaseCommit:POST_COMMIT,postReleaseNotesPath:'docs/releases/0.11.1.md',postReleaseNotesText:RELEASED_NOTES+'\n**Status: released (2026-12-14).**',postReleaseDescendsFromTag:true,postReleaseOnMain:true,verifiedPublishedAt:'2026-12-15T01:00:00Z'}),/status/);
});

function runGit(repo, args) {
  return execFileSync('git', ['-C', repo, '-c', 'core.autocrlf=false', ...args], {
    encoding: 'utf8',
    env: {
      ...process.env,
      GIT_AUTHOR_NAME: 'Fixture',
      GIT_AUTHOR_EMAIL: 'fixture@example.invalid',
      GIT_COMMITTER_NAME: 'Fixture',
      GIT_COMMITTER_EMAIL: 'fixture@example.invalid',
    },
  }).trim();
}
function initFixtureRepo(repo) {
  mkdirSync(repo, { recursive: true });
  execFileSync('git', ['init', '-q', '-b', 'main'], { cwd: repo, encoding: 'utf8' });
}
function writeFixtureFile(repo, relPath, text) {
  const full = join(repo, ...relPath.split('/'));
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, text, 'utf8');
}
function commitFixtureRepo(repo, message, returnSha = true) {
  runGit(repo, ['add', '-A']);
  runGit(repo, ['commit', '-q', '-m', message]);
  return returnSha ? runGit(repo, ['rev-parse', 'HEAD']) : null;
}
function runIdempotentCli(fixture, facts) {
  writeFileSync(fixture.factsPath, `${JSON.stringify(facts, null, 2)}\n`, 'utf8');
  return spawnSync(
    process.execPath,
    [
      join(fixture.portal, 'scripts', 'refresh-release.mjs'),
      '--facts', fixture.factsPath,
      '--engine-repo', fixture.engineRepo,
      '--desktop-repo', fixture.desktopRepo,
    ],
    { cwd: fixture.portal, encoding: 'utf8' },
  );
}

test('local idempotence guard rejects wrong SHA, tampered blobs, noncanonical notes/date and ancestry failures', () => {
  const engine = { version: '0.18.1', tag: 'v0.18.1', sha: 'e'.repeat(40), notes: 'docs/releases/0.18.1.md' };
  const desktop = { version: '0.9.9', tag: 'v0.9.9', unchanged: true, sha: 'd'.repeat(40) };
  const base = {
    verifiedAt: '2026-12-15', engine, desktop, desktopNew: false,
    engineShaLocal: 'e'.repeat(40), desktopShaLocal: 'd'.repeat(40),
    engineSnapshotText: 'engine notes', engineTagText: 'engine notes',
  };
  assert.equal(validateLocalIdempotence(base), true);
  assert.throws(() => validateLocalIdempotence({ ...base, engine: { ...engine, sha: '0'.repeat(40) } }), /Local engine tag SHA mismatch/);
  assert.throws(() => validateLocalIdempotence({ ...base, engineSnapshotText: 'tampered' }), /Engine snapshot differs from local tag blob/);
  assert.throws(() => validateLocalIdempotence({ ...base, verifiedAt: '2026-02-30' }), /facts\.verified_at is invalid/);

  const desktopNew = {
    version: '0.11.1', tag: 'v0.11.1', notes: 'docs/releases/0.11.1.md',
    sha: 'd'.repeat(40), post_release: { commit: 'a'.repeat(40), notes: 'docs/releases/0.11.1.md' },
  };
  const newBase = {
    verifiedAt: '2026-12-15', engine, desktop: desktopNew, desktopNew: true,
    engineShaLocal: 'e'.repeat(40), desktopShaLocal: 'd'.repeat(40),
    engineSnapshotText: 'engine notes', engineTagText: 'engine notes',
    desktopSnapshotText: CANDIDATE_NOTES, desktopTagText: CANDIDATE_NOTES,
    desktopPublishedSnapshotText: RELEASED_NOTES, desktopPublishedTagText: RELEASED_NOTES,
  };
  assert.equal(validateLocalIdempotence(newBase), true);
  assert.throws(() => validateLocalIdempotence({ ...newBase, desktop: { ...desktopNew, sha: '0'.repeat(40) } }), /Local desktop tag SHA mismatch/);
  assert.throws(() => validateLocalIdempotence({ ...newBase, desktopSnapshotText: 'tampered' }), /Desktop snapshot differs from local tag blob/);
  assert.throws(() => validateLocalIdempotence({ ...newBase, desktopPublishedSnapshotText: 'tampered' }), /Published desktop snapshot differs from local commit blob/);
  assert.throws(() => validateLocalIdempotence({ ...newBase, desktop: { ...desktopNew, post_release: { ...desktopNew.post_release, commit: 'd'.repeat(40) } } }), /separate post-release commit/);
  assert.throws(() => validateLocalIdempotence({ ...newBase, postReleaseDescendsFromTag: false }), /not a verified descendant/);
  assert.throws(() => validateLocalIdempotence({ ...newBase, postReleaseOnMain: false }), /not reachable from public main/);
  assert.throws(() => validateLocalIdempotence({ ...newBase, desktop: { ...desktopNew, post_release: { ...desktopNew.post_release, notes: 'README.md' } }, desktopPublishedTagText: RELEASED_NOTES }), /path does not match release version/);
  assert.throws(() => validateLocalIdempotence({ ...newBase, desktopPublishedSnapshotText: RELEASED_NOTES.replace('0.11.1', '0.9.9'), desktopPublishedTagText: RELEASED_NOTES.replace('0.11.1', '0.9.9') }), /title does not match release version/);
  const invalidDateNotes = '# LV24 SEO Optimizer Desktop 0.11.1\n\n**Status: released (2026-02-30).** Published.\n';
  assert.throws(() => validateLocalIdempotence({ ...newBase, desktopPublishedSnapshotText: invalidDateNotes, desktopPublishedTagText: invalidDateNotes }), /release date is invalid/);
});

test('actual CLI idempotent early return on synthetic Desktop 0.11.1 tags/post-release commit uses local integrity only', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'lv24-portal-idem-'));
  const portal = join(tmp, 'portal');
  const engineRepo = join(tmp, 'engine');
  const desktopRepo = join(tmp, 'desktop');
  const factsPath = join(tmp, 'facts.json');
  try {
    const engineNotes = '# 0.18.2 - CPU-only isolated replay hardening\n\nStatus: patch candidate; not published.\n';
    initFixtureRepo(engineRepo);
    writeFixtureFile(engineRepo, 'docs/releases/0.18.2.md', engineNotes);
    const engineCommit = commitFixtureRepo(engineRepo, 'synthetic engine tag');
    runGit(engineRepo, ['tag', 'v0.18.2']);

    initFixtureRepo(desktopRepo);
    writeFixtureFile(desktopRepo, 'docs/releases/0.11.0.md', '# LV24 SEO Optimizer Desktop 0.11.0\n\n**Status: released (2026-12-18).** Published.\n');
    commitFixtureRepo(desktopRepo, 'synthetic desktop 0.11.0 tag', false);
    runGit(desktopRepo, ['tag', 'v0.11.0']);
    writeFixtureFile(desktopRepo, 'docs/releases/0.11.1.md', CANDIDATE_NOTES);
    const desktopTagCommit = commitFixtureRepo(desktopRepo, 'synthetic desktop candidate tag');
    runGit(desktopRepo, ['tag', 'v0.11.1']);
    writeFixtureFile(desktopRepo, 'docs/releases/0.11.1.md', RELEASED_NOTES);
    const postCommit = commitFixtureRepo(desktopRepo, 'synthetic post-release notes commit');

    initFixtureRepo(portal);
    writeFixtureFile(portal, 'docs/release/index.md', 'synthetic fixture\n');
    writeFixtureFile(portal, 'scripts/refresh-release.mjs', readFileSync(join(ROOT, 'scripts/refresh-release.mjs'), 'utf8'));
    writeFixtureFile(portal, '_source/engine-0.18.2-release.md', engineNotes);
    writeFixtureFile(portal, '_source/desktop-0.11.1-release.md', CANDIDATE_NOTES);
    writeFixtureFile(portal, '_source/desktop-0.11.1-published-notes.md', RELEASED_NOTES);
    writeFixtureFile(portal, 'README.md', '| Verified published versions | `lv24-seo 0.18.2` | `0.11.1` | 2026-12-20 |\n');
    commitFixtureRepo(portal, 'synthetic portal refreshed state', false);

    const facts = {
      verified_at: '2026-12-20',
      engine: { version: '0.18.2', tag: 'v0.18.2', sha: engineCommit, notes: 'docs/releases/0.18.2.md' },
      desktop: {
        version: '0.11.1', tag: 'v0.11.1', sha: desktopTagCommit, notes: 'docs/releases/0.11.1.md',
        post_release: { commit: postCommit, notes: 'docs/releases/0.11.1.md' },
      },
    };
    let result = runIdempotentCli({ portal, engineRepo, desktopRepo, factsPath }, facts);
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /Already refreshed: local snapshot integrity checked; public release not reverified\./);

    // A refresh must not trust a locally modified executable, even on the
    // idempotent path.
    const originalScript = readFileSync(join(portal, 'scripts/refresh-release.mjs'), 'utf8');
    writeFixtureFile(portal, 'scripts/refresh-release.mjs', originalScript + '\n// synthetic dirty script\n');
    result = runIdempotentCli({ portal, engineRepo, desktopRepo, factsPath }, facts);
    assert.equal(result.status, 1, 'locally modified refresh script must be rejected');
    assert.match(result.stderr, /Portal worktree is dirty/);
    writeFixtureFile(portal, 'scripts/refresh-release.mjs', originalScript);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});
