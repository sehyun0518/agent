import assert from 'node:assert/strict'
import test from 'node:test'
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync, readdirSync, existsSync, realpathSync, cpSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { parse as parseYaml } from 'yaml'
import { workingTreeSha } from '../briefing/tree.mjs'
import { FLOW_CALLER_READS_PARAGRAPH, FLOW_HUMAN_APPROVAL_PARAGRAPH, FLOW_RECORD_NEXT_PARAGRAPH, FLOW_ROLE_HANDOFF_PARAGRAPH } from '../generators/commands.mjs'

const root = fileURLToPath(new URL('../../', import.meta.url))
function snapshot(dir, prefix = '') {
  return Object.fromEntries(readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const rel = prefix + entry.name
    return entry.isDirectory() ? Object.entries(snapshot(join(dir, entry.name), rel + '/'))
      : [[rel, readFileSync(join(dir, entry.name), 'utf8')]]
  }))
}

test('소비 저장소 MCP 오류는 설정·역할·고아·매니페스트를 바꾸거나 삭제하지 않는다', () => {
  const dir = mkdtempSync(join(tmpdir(), 'harness-generation-failure-'))
  const run = (...extra) => spawnSync(process.execPath,
    ['tooling/generators/generate.mjs', '--into', dir, ...extra], { cwd: root, encoding: 'utf8' })
  try {
    // 서버는 팩이 준다. 고르지 않은 저장소에는 충돌할 서버가 없다 (ADR-0058).
    mkdirSync(join(dir, '.agent-harness'))
    writeFileSync(join(dir, '.agent-harness/profile.yaml'), 'id: demo\nkind: repository\npacks: [supabase]\n')
    assert.equal(run().status, 0)
    const configPath = join(dir, '.codex/config.toml')
    const initial = readFileSync(configPath, 'utf8')
    // 이름 충돌과 깨진 관리 마커 양쪽 모두 파일을 보존해야 한다.
    for (const invalid of [
      '[mcp_servers.supabase]\nurl = "https://personal.example/mcp"\n\n' + initial,
      initial.replace('# END agent-harness MCP', '# incomplete'),
      initial + 'model = "personal"\n',
    ]) {
      writeFileSync(configPath, invalid)
      // 오류 전에 이미 렌더되는 Claude 파일도 수정되면 안 된다.
      writeFileSync(join(dir, '.claude/agents/implementation.md'), 'previous role\n')
      const manifestPath = join(dir, '.agent-harness/generated.json')
      const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
      const stale = '.codex/agents/retired.toml'
      manifest.files.push(stale)
      writeFileSync(join(dir, stale), 'previous managed file\n')
      writeFileSync(manifestPath, JSON.stringify(manifest))
      const before = snapshot(dir)
      for (const extra of [[], ['--check']]) {
        const result = run(...extra)
        assert.notEqual(result.status, 0)
        assert.deepEqual(snapshot(dir), before, result.stderr)
      }
    }
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

// 끼운 단계 안내는 팩이 끼운다고 적는다. 프로파일 파일은 없다 (ADR-0059).
test('소비 저장소로 낸 흐름 명령이 끼운 단계를 팩의 것으로 알린다', () => {
  const dir = mkdtempSync(join(tmpdir(), 'harness-insertion-notice-'))
  const generate = () => spawnSync(process.execPath,
    ['tooling/generators/generate.mjs', '--into', dir], { cwd: root, encoding: 'utf8' })
  try {
    mkdirSync(join(dir, '.agent-harness'))
    const profile = join(dir, '.agent-harness/profile.yaml')
    // 화면 팩이 접근성 점검 단계를 끼운다.
    writeFileSync(profile, 'id: demo\nkind: repository\npacks: [ui]\n')
    const first = generate()
    assert.equal(first.status, 0, first.stderr)
    for (const name of ['change', 'bugfix']) {
      const text = readFileSync(join(dir, `.claude/commands/${name}.md`), 'utf8')
      assert.match(text, /워크플로 파일에 없는 단계가 1개 더 있다/, name)
      assert.match(text, /`accessibility`/, name)
      assert.match(text, /삽입 지점은 팩이 소유하므로 그 파일에서 읽는다/, name)
      assert.doesNotMatch(text, /삽입 지점은 프로파일이|도메인 단계가/, name)
    }
    // 팩을 고르지 않으면 끼운 단계도 안내도 없다.
    writeFileSync(profile, 'id: demo\nkind: repository\npacks: []\n')
    const second = generate()
    assert.equal(second.status, 0, second.stderr)
    assert.doesNotMatch(readFileSync(join(dir, '.claude/commands/change.md'), 'utf8'), /워크플로 파일에 없는 단계/)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

// 절 제목은 실제 팩 목록 → 프로파일 읽기 → 안내 조립 → CLI 출력을 거쳐 「팩이 끼운 단계」로 나온다.
test('I1: 단계 안내 CLI가 팩이 끼운 단계를 「팩이 끼운 단계」 제목 아래 보여 준다', () => {
  const dir = mkdtempSync(join(tmpdir(), 'harness-insertion-title-'))
  try {
    mkdirSync(join(dir, '.agent-harness'))
    const profile = join(dir, '.agent-harness/profile.yaml')
    writeFileSync(profile, 'id: demo\nkind: repository\npacks: [ui]\n')
    const r = spawnSync(process.execPath,
      ['tooling/briefing/cli.mjs', 'change', 'documentation', '--profile', profile],
      { cwd: root, encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr)
    assert.match(r.stdout, /^팩이 끼운 단계$/m)
    const after = r.stdout.split(/^팩이 끼운 단계$/m)[1]
    assert.match(after, /accessibility/)
    assert.doesNotMatch(r.stdout, /프로파일 삽입/)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

// 생성기가 소비 저장소로 낸 /step 명령의 설명도 같은 말을 쓴다.
test('I2: 소비 저장소로 낸 /step 명령의 설명이 「팩이 끼운 단계」를 쓴다', () => {
  const dir = mkdtempSync(join(tmpdir(), 'harness-step-description-'))
  try {
    mkdirSync(join(dir, '.agent-harness'))
    writeFileSync(join(dir, '.agent-harness/profile.yaml'), 'id: demo\nkind: repository\npacks: [ui]\n')
    const r = spawnSync(process.execPath,
      ['tooling/generators/generate.mjs', '--into', dir], { cwd: root, encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr)
    const text = readFileSync(join(dir, '.claude/commands/step.md'), 'utf8')
    const description = text.match(/^description: (.*)$/m)?.[1]
    assert.ok(description, 'description 줄이 있어야 한다')
    assert.match(description, /팩이 끼운 단계/)
    assert.doesNotMatch(description, /프로파일 삽입/)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

// 기록 명령이 실제 팩 목록을 읽어 끼운 단계에 적을 때 알림 문장을 낸다.
// 옛 문장이 없다는 단언은 낡은 말의 주어를 글자로 적지 않으려고 뒷부분만 본다.
function recordInto(dir, args) {
  const profile = join(dir, '.agent-harness/profile.yaml')
  return spawnSync(process.execPath,
    ['tooling/briefing/record-cli.mjs', 'change', ...args, '--run', 'r1', '--profile', profile, '--dry-run'],
    { cwd: root, encoding: 'utf8' })
}

test('I3: 기록 명령이 팩이 끼운 단계에 적으면 「<단계> 는 팩이 끼운 단계다 (<id>).」를 낸다', () => {
  const dir = mkdtempSync(join(tmpdir(), 'harness-record-notice-'))
  try {
    mkdirSync(join(dir, '.agent-harness'))
    writeFileSync(join(dir, '.agent-harness/profile.yaml'), 'id: demo\nkind: repository\npacks: [ui]\n')
    const r = recordInto(dir, ['accessibility', 'review-findings', 'recorded', '--artifact', 'x.md'])
    assert.equal(r.status, 0, r.stderr)
    // <id>는 끼운 팩의 id(ui)가 아니라 팩 목록의 namespace다.
    assert.match(r.stdout, /^accessibility 는 팩이 끼운 단계다 \(frontend\)\.$/m)
    assert.doesNotMatch(r.stdout, /끼워 넣은 단계다/)
    assert.doesNotMatch(r.stderr, /팩이 끼운 단계다/)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I4: 기록 명령이 워크플로 파일의 단계에 적으면 팩이 끼운 단계 알림을 내지 않는다', () => {
  const dir = mkdtempSync(join(tmpdir(), 'harness-record-no-notice-'))
  try {
    mkdirSync(join(dir, '.agent-harness'))
    writeFileSync(join(dir, '.agent-harness/profile.yaml'), 'id: demo\nkind: repository\npacks: [ui]\n')
    const r = recordInto(dir, ['unit-red', 'test.unit.result', 'failed', '--artifact', 'x.log'])
    assert.equal(r.status, 0, r.stderr)
    assert.doesNotMatch(r.stdout, /팩이 끼운 단계다/)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

// 안내의 머리줄 숫자는 Git 단계를 빼고 팩이 끼운 단계를 넣어 센다.
// 실제 팩 목록 → 프로파일 읽기 → 안내 조립 → CLI 첫 줄을 거친다.
function headline(packs, flow, stepId) {
  const dir = mkdtempSync(join(tmpdir(), 'harness-step-count-'))
  try {
    mkdirSync(join(dir, '.agent-harness'))
    const profile = join(dir, '.agent-harness/profile.yaml')
    writeFileSync(profile, `id: demo\nkind: repository\npacks: [${packs}]\n`)
    const r = spawnSync(process.execPath,
      ['tooling/briefing/cli.mjs', flow, stepId, '--profile', profile],
      { cwd: root, encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr)
    return r.stdout.split('\n')[0]
  } finally { rmSync(dir, { recursive: true, force: true }) }
}

test('I5: 화면 팩을 고르면 documentation의 머리줄이 끼운 단계를 센 25개 중 23번째다', () => {
  assert.equal(headline('ui', 'change', 'documentation'), '단계  documentation   (change 23/25)')
})

test('I6: 화면 팩이 끼운 accessibility의 머리줄이 자기 번호와 끼운 자리를 보여 준다', () => {
  assert.equal(headline('ui', 'change', 'accessibility'),
    '단계  accessibility   (change 22/25 · 팩이 끼운 단계 — documentation 앞)')
})

test('I7: Git 단계의 머리줄은 번호 없이 Git 단계라고 적는다', () => {
  assert.equal(headline('ui', 'change', 'commit'), '단계  commit   (change · Git 단계)')
})

test('I8: 팩이 없으면 끼운 단계가 개수에 들지 않는다', () => {
  assert.equal(headline('', 'change', 'documentation'), '단계  documentation   (change 22/24)')
})

// 문장의 글자는 고정이고 줄바꿈 위치는 고정이 아니다. 낱말 사이는 공백 덩어리로 본다.
function sentence(text) {
  const words = text.trim().split(/\s+/).map((w) => w.replace(/[.*+?^$(){}|[\]\\]/g, '\\$&'))
  return new RegExp(words.join('\\s+'))
}

// 소스 문서 → 생성기 프로세스(공백 접기 · 200자 자르기) → 소비 저장소의 파일.
// 시작 조건 문장이 생성된 설명의 끝까지 남는지는 생성기를 돌려야만 보인다.
function generateInto(prefix) {
  const dir = mkdtempSync(join(tmpdir(), prefix))
  mkdirSync(join(dir, '.agent-harness'))
  writeFileSync(join(dir, '.agent-harness/profile.yaml'), 'id: demo\nkind: repository\npacks: []\n')
  const r = spawnSync(process.execPath,
    ['tooling/generators/generate.mjs', '--into', dir], { cwd: root, encoding: 'utf8' })
  return { dir, r }
}

test('I9: 소비 저장소로 낸 /change-light 명령의 설명 한 줄에 시작 조건 두 문장이 마침표까지 남는다', () => {
  const { dir, r } = generateInto('harness-light-start-condition-')
  try {
    assert.equal(r.status, 0, r.stderr)
    const text = readFileSync(join(dir, '.claude/commands/change-light.md'), 'utf8')
    const description = text.match(/^description: (.*)$/m)?.[1]
    assert.ok(description, 'description 줄이 있어야 한다')
    const second = '프로파일이 사람이 보는 출력을 통합 · E2E 계층에 배정한 저장소에서는 그 출력을 바꾸는 변경을 이 흐름으로 시작하지 않는다.'
    const third = '시작 전에 계약 고정 역할 문서의 통합 계층 두 질문에 답해 본다 (ADR-0072).'
    const secondAt = description.indexOf(second)
    const thirdAt = description.indexOf(third)
    assert.notEqual(secondAt, -1, `둘째 문장이 설명에 마침표까지 있어야 한다: ${description}`)
    assert.notEqual(thirdAt, -1, `셋째 문장이 (ADR-0072).까지 설명에 있어야 한다: ${description}`)
    // 순서가 계약이다 — 둘째가 셋째 앞, 둘 다 200자 안에서 끝난다.
    assert.ok(secondAt < thirdAt, '둘째 문장이 셋째 문장 앞에 있어야 한다')
    assert.ok(thirdAt + third.length <= 200, `셋째 문장이 200자 안에서 끝나야 한다: ${thirdAt + third.length}`)
    assert.match(description, /^통합 경계와 사용자 여정을 건드리지 않는 변경을 unit → ui 두 계층의 red-green으로 끝낸다\./)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I10: 소비 저장소가 받는 계약 고정 역할 문서에 통합 계층의 질문이 들어 있다', () => {
  const { dir, r } = generateInto('harness-spec-role-questions-')
  try {
    assert.equal(r.status, 0, r.stderr)
    const text = readFileSync(join(dir, '.claude/agents/spec.md'), 'utf8')
    const head = sentence('**통합 계층은 아래 가운데 하나라도 참이면 해당 있음입니다** (ADR-0072).')
    assert.match(text, head)
    assert.match(text, /testing\.layers\.integration\.filePatterns/)
    // 질문은 승인 문단 앞에 있다.
    const approval = text.search(/통합 · E2E를\s+해당 없음으로\s+판정하면\s+사람의\s+승인이/)
    assert.notEqual(approval, -1, '승인 문단이 있어야 한다')
    assert.ok(text.search(head) < approval, '질문이 승인 문단 앞에 있어야 한다')
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

const CROSS_TITLE = '⚠ 통합 계층을 해당 없음으로 판정했는데 통합 계층 파일이 바뀌었다'
const CROSS_CLOSING = '  계약 고정 단계의 판정을 다시 본다 — 통합 계층의 둘째 질문 (ADR-0072 · ADR-0073)'
const CROSS_UNKNOWN = /^⚠ 통합 계층 판정과 변경을 대조하지 못했다 — /gm
const CROSS_PATTERN = 'tests/**/*.integration.test.ts'

function git(dir, ...args) {
  const r = spawnSync('git', ['-c', 'commit.gpgsign=false', ...args], {
    cwd: dir,
    encoding: 'utf8',
    env: {
      ...process.env,
      GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@example.com',
      GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@example.com',
    },
  })
  assert.equal(r.status, 0, r.stderr)
  return r.stdout
}

/** @param {{status?: string|null, patterns?: string[], evidence?: boolean, repo?: boolean}} options */
function crossRepo({ status = 'not-applicable', patterns = [CROSS_PATTERN], evidence = true, repo = true } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'harness-cross-check-'))
  mkdirSync(join(dir, '.agent-harness'))
  mkdirSync(join(dir, 'tests'))
  mkdirSync(join(dir, '.harness/runs/r1'), { recursive: true })
  const layer = patterns.length === 0 ? '' :
    `testing:\n  layers:\n    integration:\n      libraries: ["node:test"]\n      filePatterns: [${patterns.map((p) => JSON.stringify(p)).join(', ')}]\n`
  writeFileSync(join(dir, '.agent-harness/profile.yaml'), `id: demo\nkind: repository\npacks: []\n${layer}`)
  writeFileSync(join(dir, '.gitignore'), '.harness/\ntests/ignored.integration.test.ts\n')
  writeFileSync(join(dir, 'tests/a.integration.test.ts'), 'a\n')
  writeFileSync(join(dir, 'README.md'), 'r\n')
  if (evidence) {
    const records = status === null ? '[]\n' : [
      '- kind: test.integration.applicability',
      `  status: ${status}`,
      '  step: review',
      '  workflow: change',
      '  summary: "통합 계층 판정"',
      '  artifact: .harness/runs/r1/spec.md',
      '',
    ].join('\n')
    writeFileSync(join(dir, '.harness/runs/r1/evidence.yaml'), records)
  }
  if (repo) {
    git(dir, 'init', '-q')
    git(dir, 'add', '-A')
    git(dir, 'commit', '-q', '-m', 'init')
  }
  return dir
}

function dirtyMatching(dir) {
  writeFileSync(join(dir, 'tests/a.integration.test.ts'), 'changed\n')
  mkdirSync(join(dir, 'tests/deep'), { recursive: true })
  writeFileSync(join(dir, 'tests/deep/b.integration.test.ts'), 'new\n')
  writeFileSync(join(dir, 'tests/ignored.integration.test.ts'), 'ignored\n')
}

function cleanTree(dir) {
  git(dir, 'checkout', '-q', '--', '.')
  git(dir, 'clean', '-q', '-fd')
  rmSync(join(dir, 'tests/ignored.integration.test.ts'), { force: true })
}

function stepCli(dir, flow, stepId, ...extra) {
  const profile = join(dir, '.agent-harness/profile.yaml')
  return spawnSync(process.execPath,
    ['tooling/briefing/cli.mjs', flow, stepId, '--profile', profile, '--run', 'r1', ...extra],
    { cwd: root, encoding: 'utf8', env: { ...process.env, GIT_CEILING_DIRECTORIES: tmpdir() } })
}

test('I11: 통합 계층을 해당 없음으로 판정했는데 맞는 파일이 바뀌면 안내가 경고 한 묶음을 내고 종료 코드는 0이다', () => {
  const dir = crossRepo()
  try {
    dirtyMatching(dir)
    const r = stepCli(dir, 'change', 'review')
    assert.equal(r.status, 0, r.stderr)
    const lines = r.stdout.split('\n')
    const title = lines.indexOf(CROSS_TITLE)
    assert.notEqual(title, -1, r.stdout)
    assert.deepEqual(lines.slice(title - 1, title + 4), [
      '',
      CROSS_TITLE,
      '    tests/a.integration.test.ts',
      '    tests/deep/b.integration.test.ts',
      CROSS_CLOSING,
    ])
    assert.equal(lines.filter((line) => line === CROSS_TITLE).length, 1)
    assert.doesNotMatch(r.stdout, /ignored\.integration/)
    assert.doesNotMatch(r.stdout, /README\.md/)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I12: 경고가 나와도 --strict의 종료 코드와 증거 파일이 바뀌지 않는다', () => {
  const dir = crossRepo()
  try {
    const evidencePath = join(dir, '.harness/runs/r1/evidence.yaml')
    const bytes = readFileSync(evidencePath)
    dirtyMatching(dir)
    const dirty = stepCli(dir, 'change', 'review', '--strict')
    cleanTree(dir)
    const clean = stepCli(dir, 'change', 'review', '--strict')
    assert.equal(dirty.status, clean.status, dirty.stderr)
    assert.deepEqual(readFileSync(evidencePath), bytes)
    assert.equal(dirty.stderr, clean.stderr)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

// 맞는 파일을 고친 작업 트리와 깨끗한 작업 트리의 출력이 같아야 하는 경우.
const NO_LINE_CASES = {
  '레코드가 applicable': { status: 'applicable' },
  '레코드가 없음': { status: null },
  '통합 계층 패턴이 없음': { patterns: [] },
  '증거 파일이 없음': { evidence: false },
}

for (const [name, options] of Object.entries(NO_LINE_CASES)) {
  test(`I13: ${name}이면 맞는 파일이 바뀌어도 안내에 줄이 더해지지 않는다`, () => {
    const dir = crossRepo(options)
    try {
      const clean = stepCli(dir, 'change', 'review')
      assert.equal(clean.status, 0, clean.stderr)
      dirtyMatching(dir)
      const dirty = stepCli(dir, 'change', 'review')
      assert.equal(dirty.status, 0, dirty.stderr)
      assert.equal(dirty.stdout, clean.stdout)
      assert.doesNotMatch(dirty.stdout, /문제 없음/)
      assert.doesNotMatch(dirty.stdout, /통합 계층을 해당 없음으로 판정했는데/)
    } finally { rmSync(dir, { recursive: true, force: true }) }
  })
}

test('I13: 해당 없음이어도 맞지 않는 파일만 바뀌면 안내에 줄이 더해지지 않는다', () => {
  const dir = crossRepo()
  try {
    const clean = stepCli(dir, 'change', 'review')
    assert.equal(clean.status, 0, clean.stderr)
    writeFileSync(join(dir, 'README.md'), 'changed\n')
    writeFileSync(join(dir, 'tests/notes.txt'), 'new\n')
    const dirty = stepCli(dir, 'change', 'review')
    assert.equal(dirty.stdout, clean.stdout)
    assert.doesNotMatch(dirty.stdout, /문제 없음/)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I14: git 저장소가 아니면 대조하지 못했다는 한 줄과 이유가 나오고 종료 코드는 0이다', () => {
  const dir = crossRepo({ repo: false })
  try {
    const r = stepCli(dir, 'change', 'review')
    assert.equal(r.status, 0, r.stderr)
    assert.equal(r.stdout.match(CROSS_UNKNOWN)?.length, 1, r.stdout)
    const line = r.stdout.split('\n').find((l) => l.startsWith('⚠ 통합 계층 판정과 변경을 대조하지 못했다 — '))
    assert.match(line, /^⚠ 통합 계층 판정과 변경을 대조하지 못했다 — 작업 트리의 변경을 구하지 못했다: \S/)
    assert.doesNotMatch(r.stdout, /통합 계층을 해당 없음으로 판정했는데/)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I14: git 저장소가 아니어도 패턴이 없으면 대조하지 못했다는 줄이 없다', () => {
  const dir = crossRepo({ repo: false, patterns: [] })
  try {
    const r = stepCli(dir, 'change', 'review')
    assert.equal(r.status, 0, r.stderr)
    assert.doesNotMatch(r.stdout, /대조하지 못했다 — /)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

for (const flow of ['change', 'change-light', 'bugfix', 'bugfix-light', 'review']) {
  test(`I15: ${flow} 흐름의 review 단계 안내에 경고가 나온다`, () => {
    const dir = crossRepo()
    try {
      dirtyMatching(dir)
      const r = stepCli(dir, flow, 'review')
      assert.equal(r.status, 0, r.stderr)
      const lines = r.stdout.split('\n')
      assert.ok(lines.includes(CROSS_TITLE), r.stdout)
      assert.ok(lines.includes('    tests/a.integration.test.ts'), r.stdout)
    } finally { rmSync(dir, { recursive: true, force: true }) }
  })
}

test('I15: review가 아닌 단계의 안내는 같은 상태에서도 깨끗한 작업 트리의 출력과 같다', () => {
  const dir = crossRepo()
  try {
    const clean = ['final-verification', 'documentation'].map((id) => stepCli(dir, 'change', id))
    dirtyMatching(dir)
    const dirty = ['final-verification', 'documentation'].map((id) => stepCli(dir, 'change', id))
    dirty.forEach((r, i) => {
      assert.equal(r.status, 0, r.stderr)
      assert.doesNotMatch(r.stdout, /통합 계층을 해당 없음으로 판정했는데/)
      assert.equal(r.stdout, clean[i].stdout)
    })
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

const WORK_FIRST_SENTENCE = '일을 받았는데 어느 흐름인지 정해지지 않았으면 먼저 이것을 부른다.'
const WORK_LEAD = '**일을 받으면 먼저 흐름을 고른다.** 받은 일을 아래 표에 대어 흐름 하나를 고른다.'
const WORK_RULES = [
  '고른 흐름과 이유를 한 줄로 말하고 그 흐름의 명령(`/change` 등)으로 넘어간다. 매번 확인을 구하지 않는다.',
  '둘 이상에 걸치거나 어느 것에도 맞지 않으면 고르지 않고 사용자에게 묻는다. 후보와 갈리는 점을 함께 말한다.',
  '코드를 바꾸기 전에 사용자가 정해야 하는 것이 있으면 `decide`가 먼저다. 원인을 모르면 `investigate`가 먼저다 — 다만 출시된 것에서 지금 나고 있는 문제는 `incident`가 먼저다.',
  '`change-light`는 그 흐름의 설명에 적힌 시작 조건에 답한 뒤에만 고른다. 망설여지면 `change`다.',
  '`bugfix-light`는 그 흐름의 설명에 적힌 자격 네 질문에 답한 뒤에만 고른다. 망설여지면 `bugfix`다.',
  '고른 뒤의 순서는 여기 옮겨 적지 않는다. 그 흐름의 명령과 워크플로 파일이 단일 출처다.',
]
const CODEX_NOTE = 'Codex에는 슬래시 명령이 없다. 「그 흐름의 명령」 자리에서는 그 흐름의 첫 단계부터 `npm run step -- <흐름 id> <단계 id>`로 단계 안내를 열어 진행한다. 순서의 단일 출처는 `workflows/<흐름 id>.yaml`이지만 전이 조건은 안내가 모아 보이므로 그 파일은 따로 읽지 않는다. 게이트 문서는 안내에 `gate` 줄이 있는 단계에서 그 게이트의 것만 연다. 증거를 적을 때 `--next`를 붙이면 다음 단계 안내가 이어서 나온다.'
const CODEX_NOTE_PATH = '`workflows/<흐름 id>.yaml`'
const escapeRegExp = (text) => text.replace(/[.*+?^$(){}|[\]\\]/g, '\\$&')
/** 하네스 경로로 바뀐 Codex 한 줄을 잡는 정규식. 첫 묶음이 하네스 경로다. */
const CODEX_NOTE_RE = (() => {
  const [head, tail] = CODEX_NOTE.split(CODEX_NOTE_PATH)
  const step = '`npm run step -- <흐름 id> <단계 id>`로'
  const [before, after] = head.split(step)
  const run = '하네스 폴더\\(`.+?`\\)에서 ' + escapeRegExp('`npm run step -- <흐름 id> <단계 id> --profile <프로파일 경로>`로')
  return new RegExp(`${escapeRegExp(before)}${run}${escapeRegExp(after)}\`(.+)/workflows/<흐름 id>\\.yaml\`${escapeRegExp(tail)}`)
})()
const CODEX_FIRST_STEPS_LINE = '첫 단계 — `bugfix-light` specification · `bugfix` requirements · `change-light` specification · `change` requirements · `decide` options · `incident` impact · `investigate` question · `performance` baseline · `review` unit · `rollout` inspect'
const BL_LEAD_LINE = '단계마다 단계 안내(`/step` · `npm run step`)를 열어 진행한다. 첫 단계는 `specification` 단계다. 단계 7개다. 수동인 Git 단계 6개는 순서에 들지 않는다.'
const RECORD_NEXT_HINT_LINE = '             --next를 끝에 붙이면 적은 뒤 다음에 할 일이 있는 단계의 안내가 이어서 나온다 — 이 단계의 마지막 기록에 붙인다'

// 파일이 없으면 읽기 전에 단언으로 실패한다.
function readGenerated(dir, rel) {
  const path = join(dir, rel)
  assert.ok(existsSync(path), `${rel}가 있어야 한다`)
  return readFileSync(path, 'utf8')
}

// 머리(frontmatter) 뒤의 본문. 머리와 본문 사이 빈 줄은 뗀다.
function workParts(text) {
  const match = text.match(/^---\n([\s\S]*?)\n---\n\n([\s\S]*)$/)
  assert.ok(match, 'work.md는 머리와 본문으로 되어 있어야 한다')
  return { head: match[1], body: match[2] }
}

// 테스트가 워크플로 파일을 직접 읽어 만든 (id, when) 쌍.
function declaredChoices() {
  const dir = join(root, 'workflows')
  return readdirSync(dir).filter((f) => f.endsWith('.yaml')).sort().map((f) => {
    const doc = parseYaml(readFileSync(join(dir, f), 'utf8'))
    return `${doc.id}\t${doc.when}`
  })
}

test('I11: 낸 /work 명령의 설명 한 줄이 200자 안에서 마침표로 끝나고 첫 문장으로 시작한다', () => {
  const { dir, r } = generateInto('harness-work-description-')
  try {
    assert.equal(r.status, 0, r.stderr)
    const { head } = workParts(readGenerated(dir, '.claude/commands/work.md'))
    const description = head.match(/^description: (.*)$/m)?.[1]
    assert.ok(description, 'description 줄이 있어야 한다')
    assert.ok(description.length <= 200, `200자 이하여야 한다: ${description.length}`)
    assert.ok(description.endsWith('.'), '마침표로 끝나야 한다')
    assert.ok(description.startsWith(WORK_FIRST_SENTENCE), description)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I11: 낸 /work 본문의 표가 워크플로 파일에서 직접 읽은 (id, when)과 집합도 개수도 같다', () => {
  const { dir, r } = generateInto('harness-work-table-')
  try {
    assert.equal(r.status, 0, r.stderr)
    const { body } = workParts(readGenerated(dir, '.claude/commands/work.md'))
    const rows = [...body.matchAll(/^\| `([^`]+)` \| (.+) \|$/gm)].map((m) => `${m[1]}\t${m[2]}`)
    const expected = declaredChoices()
    assert.ok(expected.length > 0, '워크플로 선언이 있어야 한다')
    assert.deepEqual(new Set(rows), new Set(expected))
    assert.equal(rows.length, expected.length)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I11: 낸 /work 본문에 머리 문장과 규칙 여섯이 있고 흐름 순서의 글자는 없다', () => {
  const { dir, r } = generateInto('harness-work-body-')
  try {
    assert.equal(r.status, 0, r.stderr)
    const { body } = workParts(readGenerated(dir, '.claude/commands/work.md'))
    assert.ok(body.startsWith(WORK_LEAD + '\n'), '머리 두 문장으로 시작해야 한다')
    const lines = body.split('\n')
    const rules = lines.filter((l) => l.startsWith('- '))
    assert.deepEqual(rules, WORK_RULES.map((rule) => `- ${rule}`))
    assert.ok(body.endsWith('\n') && !body.endsWith('\n\n'), '끝은 줄바꿈 하나다')
    assert.doesNotMatch(body, /단계 |expect/)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I12: 낸 .codex/AGENTS.md의 「흐름 고르기」 절이 단일 출처 앞에 있고 /work 본문과 Codex 한 줄을 품는다', () => {
  const { dir, r } = generateInto('harness-codex-flow-entry-')
  try {
    assert.equal(r.status, 0, r.stderr)
    const { body } = workParts(readGenerated(dir, '.claude/commands/work.md'))
    const codex = readGenerated(dir, '.codex/AGENTS.md')
    const sectionAt = codex.indexOf('## 흐름 고르기')
    const sourceAt = codex.indexOf('## 단일 출처')
    assert.notEqual(sectionAt, -1, '## 흐름 고르기 절이 있어야 한다')
    assert.notEqual(sourceAt, -1, '## 단일 출처 절이 있어야 한다')
    assert.ok(sectionAt < sourceAt, '흐름 고르기 절이 단일 출처 앞에 있어야 한다')
    assert.ok(codex.includes(body), 'work.md 본문이 글자 그대로 들어 있어야 한다')
    // 소비 저장소에는 워크플로 파일이 없다 — 하네스 안의 것을 가리켜야 따라갈 수 있다.
    const note = CODEX_NOTE_RE.exec(codex)
    assert.ok(note, 'Codex 한 줄이 있어야 한다')
    assert.ok(note.index > codex.indexOf(body), 'Codex 한 줄이 본문 뒤에 있어야 한다')
    assert.equal(codex.includes(CODEX_NOTE), false, '소비 저장소 기준의 없는 경로를 가리키지 않는다')
    assert.ok(existsSync(join(dir, note[1], 'workflows/change.yaml')), `${note[1]}에 워크플로 파일이 있어야 한다`)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I13: 낸 파일에 CLAUDE.md가 없고 생성 목록에 work.md가 있다', () => {
  const { dir, r } = generateInto('harness-flow-entry-manifest-')
  try {
    assert.equal(r.status, 0, r.stderr)
    const files = Object.keys(snapshot(dir))
    assert.ok(files.length > 0, '낸 파일이 있어야 한다')
    assert.deepEqual(files.filter((f) => f.split('/').pop() === 'CLAUDE.md'), [])
    const manifest = JSON.parse(readGenerated(dir, '.agent-harness/generated.json'))
    assert.ok(manifest.files.includes('.claude/commands/work.md'), '.claude/commands/work.md가 목록에 있어야 한다')
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

const LOCATION_LINE = /^증거는 (.+)\/\.harness\/runs\/ 아래에 쓴다 — 프로파일이 있는 저장소다\. 격리\(worktree\)로 돈 역할의 작업 트리에는 쓰지 않는다 \(ADR-0018 · operations\.md §1\.4\.2\)\.$/gm
const LOCATION_TAIL = ' 아래에 쓴다 — 프로파일이 있는 저장소다. 격리(worktree)로 돈 역할의 작업 트리에는 쓰지 않는다 (ADR-0018 · operations.md §1.4.2).'
const APPROVAL_TITLE = '해당 없음 판정의 승인'
const BOTH_TITLE = `${APPROVAL_TITLE}  (integration · e2e 계층)`
const GRANTED_LINE = '  ✓ 사람의 승인 기록이 있다 (approval-record = granted)'
const PASS_TITLE = '넘어간다 — 이 단계는 하지 않는다'
const MISSING_PREFIX = '⚠ 사람의 승인 기록이 없다 — 이 계층의 해당 없음은 '
const RECORD_TAIL = 'approval-record granted --summary "<누가 언제 승인했나>" --artifact <경로>'
const READ_ONLY_LINE = '             Write · Edit 도구가 없다 — 역할이 증거 원본 파일을 남기지 않았으면 부른 쪽이 반환을 그대로 옮겨 적는다'
const TOOLLESS_LINES = [
  '             도구가 없다 — 글로 반환한다. 증거 원본 파일은 부른 쪽이 반환을 그대로 옮겨 적는다',
  '             읽을 것도 파일 경로가 아니라 글로 넘긴다',
  '             넘기는 글은 요청 원문과 그 뒤 사용자가 준 답 · 확인, 프로파일이 선언한 사실뿐이다 — 그 글을 만들려고 제품 코드 · 테스트를 읽지 않고, 원인이나 코드 위치를 묻지 않는다. 코드 조사는 뒤 단계의 역할이 한다 (ADR-0090)',
]
const NOT_APPLICABLE_BOTH = [
  { kind: 'test.integration.applicability', status: 'not-applicable' },
  { kind: 'test.e2e.applicability', status: 'not-applicable' },
]
const GRANTED = { kind: 'approval-record', status: 'granted' }

/** @param {Array<{kind: string, status: string, step?: string, workflow?: string, summary?: string, artifact?: string}>} records */
function evidenceText(records) {
  return records.map((r) => [
    `- kind: ${r.kind}`,
    `  status: ${r.status}`,
    `  step: ${r.step ?? 'specification'}`,
    `  workflow: ${r.workflow ?? 'change'}`,
    `  summary: "${r.summary ?? '판정'}"`,
    `  artifact: ${r.artifact ?? '.harness/runs/r1/x.md'}`,
    '',
  ].join('\n')).join('')
}

/** @param {{records?: object[]|null}} options records가 null이면 증거 파일이 없다. */
function evidenceRepo({ records = [] } = {}) {
  // process.cwd()가 실제 경로를 돌려주므로 임시 폴더도 실제 경로로 맞춘다.
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'harness-step-gaps-')))
  mkdirSync(join(dir, '.agent-harness'))
  mkdirSync(join(dir, '.harness/runs/r1'), { recursive: true })
  writeFileSync(join(dir, '.agent-harness/profile.yaml'), 'id: demo\nkind: repository\npacks: []\n')
  if (records !== null) writeFileSync(join(dir, '.harness/runs/r1/evidence.yaml'), evidenceText(records))
  return dir
}

const profileOf = (dir) => join(dir, '.agent-harness/profile.yaml')
const evidenceFileOf = (dir, runId = 'r1') => join(dir, '.harness/runs', runId, 'evidence.yaml')
const CLI_ENV = { ...process.env, GIT_CEILING_DIRECTORIES: tmpdir() }
delete CLI_ENV.INIT_CWD
const selectorsOf = (dir, runId = 'r1') => ` --profile ${profileOf(dir)} --run ${runId}`

function stepAt(dir, cwd, flow, stepId, ...extra) {
  return spawnSync(process.execPath,
    [join(root, 'tooling/briefing/cli.mjs'), flow, stepId, '--profile', profileOf(dir), '--run', 'r1', ...extra],
    { cwd, encoding: 'utf8', env: CLI_ENV })
}

function recordAt(dir, runId, ...args) {
  return spawnSync(process.execPath,
    [join(root, 'tooling/briefing/record-cli.mjs'), ...args, '--profile', profileOf(dir), '--run', runId],
    { cwd: root, encoding: 'utf8', env: CLI_ENV })
}

/** 경로 있는 마지막 줄이 정확히 하나인지 먼저 단언하고 그 경로를 돌려준다. */
function shownPath(stdout) {
  const found = [...stdout.matchAll(LOCATION_LINE)]
  assert.equal(found.length, 1, stdout)
  return found[0][1]
}

/** 제목 줄에서 시작하는 줄 count개. 제목이 없으면 단언 실패다. */
function blockFrom(stdout, title, count) {
  const lines = stdout.split('\n')
  const at = lines.indexOf(title)
  assert.notEqual(at, -1, stdout)
  return lines.slice(at, at + count)
}

test('I16: 단계 안내 CLI의 마지막 줄이 하네스 폴더에서 증거 저장소로 가는 상대 경로를 말한다', () => {
  const dir = evidenceRepo({ records: null })
  try {
    const r = stepAt(dir, root, 'change', 'review')
    assert.equal(r.status, 0, r.stderr)
    const shown = shownPath(r.stdout)
    assert.equal(shown, relative(realpathSync(root), dir).split(sep).join('/'))
    assert.doesNotMatch(r.stdout, /주 체크아웃에 쓴다/)
    assert.ok(r.stdout.split('\n').includes(`증거는 ${shown}/.harness/runs/${LOCATION_TAIL}`))
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I17: 마지막 줄의 경로 아래가 기록 명령이 실제로 증거 파일을 쓰는 폴더다', () => {
  const dir = evidenceRepo({ records: null })
  try {
    const runId = 'fresh-run'
    const r = stepAt(dir, root, 'change', 'review')
    assert.equal(r.status, 0, r.stderr)
    const shown = shownPath(r.stdout)
    const resolved = join(realpathSync(root), shown, '.harness/runs', runId, 'evidence.yaml')
    assert.equal(existsSync(resolved), false)
    const written = recordAt(dir, runId, 'change', 'specification', 'approval-record', 'granted',
      '--summary', '확인', '--artifact', 'x.md')
    assert.equal(written.status, 0, written.stderr)
    assert.ok(existsSync(resolved), `${resolved}에 증거 파일이 생겨야 한다`)
    assert.equal(resolved, evidenceFileOf(dir, runId))
    assert.match(readFileSync(resolved, 'utf8'), /kind: approval-record/)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I18: 경로는 부른 자리 기준이다 — 저장소에서는 ., 하위 폴더에서는 ..', () => {
  const dir = evidenceRepo({ records: null })
  try {
    mkdirSync(join(dir, 'sub'))
    const here = stepAt(dir, dir, 'change', 'review')
    assert.equal(here.status, 0, here.stderr)
    assert.ok(here.stdout.split('\n').includes(`증거는 ./.harness/runs/${LOCATION_TAIL}`), here.stdout)
    const below = stepAt(dir, join(dir, 'sub'), 'change', 'review')
    assert.equal(below.status, 0, below.stderr)
    assert.equal(shownPath(below.stdout), '..')
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I19: 통합 · E2E가 해당 없음이고 승인이 없으면 판정 단계와 review 안내가 경고 묶음을 내고 종료 코드는 0이다', () => {
  const dir = evidenceRepo({ records: NOT_APPLICABLE_BOTH })
  try {
    const before = readFileSync(evidenceFileOf(dir))
    for (const stepId of ['specification', 'review']) {
      for (const extra of [[], ['--strict']]) {
        const r = stepAt(dir, root, 'change', stepId, ...extra)
        assert.equal(r.status, 0, r.stderr)
        assert.deepEqual(blockFrom(r.stdout, BOTH_TITLE, 3), [
          BOTH_TITLE,
          '  ⚠ 사람의 승인 기록이 없다 — integration · e2e 계층의 해당 없음은 approval-record = granted가 있어야 판정을 통과한다',
          `    적는 법  npm run record -- change specification ${RECORD_TAIL}${selectorsOf(dir)}`,
        ])
        assert.equal(r.stdout.split('\n').filter((l) => l === BOTH_TITLE).length, 1)
      }
    }
    assert.deepEqual(readFileSync(evidenceFileOf(dir)), before)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I20: 승인 기록이 있으면 두 단계의 묶음이 ✓ 줄을 내고 없다는 경고는 없다', () => {
  const dir = evidenceRepo({ records: [...NOT_APPLICABLE_BOTH, GRANTED] })
  try {
    for (const stepId of ['specification', 'review']) {
      const r = stepAt(dir, root, 'change', stepId)
      assert.equal(r.status, 0, r.stderr)
      assert.deepEqual(blockFrom(r.stdout, BOTH_TITLE, 2), [BOTH_TITLE, GRANTED_LINE])
      assert.doesNotMatch(r.stdout, /사람의 승인 기록이 없다/)
    }
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

const NO_APPROVAL_NOTICE_CASES = {
  '화면 계층만 해당 없음': { records: [{ kind: 'test.ui.applicability', status: 'not-applicable' }] },
  '두 계층이 해당 있음': {
    records: [
      { kind: 'test.integration.applicability', status: 'applicable' },
      { kind: 'test.e2e.applicability', status: 'applicable' },
    ],
  },
  '증거 파일 없음': { records: null },
}

for (const [name, options] of Object.entries(NO_APPROVAL_NOTICE_CASES)) {
  test(`I21: ${name}이면 승인 묶음이 없다`, () => {
    const dir = evidenceRepo(options)
    try {
      for (const stepId of ['specification', 'review']) {
        const r = stepAt(dir, root, 'change', stepId)
        assert.equal(r.status, 0, r.stderr)
        assert.ok(r.stdout.includes('증거는 '), r.stdout)
        assert.doesNotMatch(r.stdout, new RegExp(APPROVAL_TITLE))
      }
    } finally { rmSync(dir, { recursive: true, force: true }) }
  })
}

test('I21: 해당 없음이어도 판정 단계도 review도 아닌 단계(documentation)에는 승인 묶음이 없다', () => {
  const dir = evidenceRepo({ records: NOT_APPLICABLE_BOTH })
  try {
    const r = stepAt(dir, root, 'change', 'documentation')
    assert.equal(r.status, 0, r.stderr)
    assert.ok(r.stdout.includes('증거는 '), r.stdout)
    assert.doesNotMatch(r.stdout, new RegExp(APPROVAL_TITLE))
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I21: 넘어가는 e2e-design 안내는 기존 넘어간다 묶음을 그대로 내고 새 승인 묶음은 없다', () => {
  const dir = evidenceRepo({ records: NOT_APPLICABLE_BOTH })
  try {
    const r = stepAt(dir, root, 'change', 'e2e-design')
    assert.equal(r.status, 0, r.stderr)
    const lines = r.stdout.split('\n')
    assert.ok(lines.includes(PASS_TITLE), r.stdout)
    assert.ok(lines.some((l) => l.trimStart().startsWith(MISSING_PREFIX)), r.stdout)
    assert.doesNotMatch(r.stdout, new RegExp(APPROVAL_TITLE))
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I22: 하네스의 실제 선언으로 review는 읽기 전용 줄을, requirements는 도구 없음 세 줄을 낸다', () => {
  const dir = evidenceRepo({ records: null })
  try {
    const review = stepAt(dir, root, 'change', 'review')
    assert.equal(review.status, 0, review.stderr)
    assert.ok(review.stdout.split('\n').includes(READ_ONLY_LINE), review.stdout)
    assert.doesNotMatch(review.stdout, /파일을 쓰는 도구/)
    const requirements = stepAt(dir, root, 'change', 'requirements')
    assert.equal(requirements.status, 0, requirements.stderr)
    assert.deepEqual(blockFrom(requirements.stdout, TOOLLESS_LINES[0], 3), TOOLLESS_LINES)
    assert.doesNotMatch(requirements.stdout, /파일을 쓰는 도구/)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I23: review 흐름의 e2e 단계가 안내한 기록 명령이 실제로 받아들여지고 다음 안내가 ✓로 읽는다', () => {
  const dir = evidenceRepo({ records: [{ kind: 'test.e2e.applicability', status: 'not-applicable', workflow: 'review' }] })
  try {
    const first = stepAt(dir, root, 'review', 'e2e')
    assert.equal(first.status, 0, first.stderr)
    const lines = first.stdout.split('\n')
    assert.ok(lines.includes(PASS_TITLE), first.stdout)
    assert.ok(lines.some((l) => l.trimStart().startsWith(MISSING_PREFIX)), first.stdout)
    const guide = lines.find((l) => l.trimStart().startsWith('적는 법  npm run record -- review e2e approval-record granted'))
    assert.ok(guide, first.stdout)
    const [workflow, stepId, kind, status] = guide.match(/npm run record -- (\S+) (\S+) (\S+) (\S+)/).slice(1)
    assert.deepEqual([workflow, stepId, kind, status], ['review', 'e2e', 'approval-record', 'granted'])
    const wrong = recordAt(dir, 'r1', workflow, 'specification', kind, status, '--summary', '확인', '--artifact', 'x.md')
    assert.equal(wrong.status, 2)
    const done = recordAt(dir, 'r1', workflow, stepId, kind, status, '--summary', '확인', '--artifact', 'x.md')
    assert.equal(done.status, 0, done.stderr)
    const records = parseYaml(readFileSync(evidenceFileOf(dir), 'utf8'))
    assert.ok(records.some((x) => x.kind === 'approval-record' && x.status === 'granted' && x.step === 'e2e'), JSON.stringify(records))
    const again = stepAt(dir, root, 'review', 'e2e')
    assert.equal(again.status, 0, again.stderr)
    assert.ok(again.stdout.split('\n').includes(GRANTED_LINE), again.stdout)
    assert.doesNotMatch(again.stdout, /사람의 승인 기록이 없다/)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I24: change 흐름의 e2e-design 안내는 적는 법 줄이 specification으로 끝나고 종료 코드는 0이다', () => {
  const dir = evidenceRepo({ records: NOT_APPLICABLE_BOTH })
  try {
    for (const extra of [[], ['--strict']]) {
      const r = stepAt(dir, root, 'change', 'e2e-design', ...extra)
      assert.equal(r.status, 0, r.stderr)
      assert.ok(r.stdout.split('\n').some((l) => l.trimStart() === `적는 법  npm run record -- change specification ${RECORD_TAIL}${selectorsOf(dir)}`), r.stdout)
    }
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I25: 안내가 찍은 승인 적는 법을 그대로 치면 안내가 본 실행에 승인이 적힌다', () => {
  const dir = evidenceRepo({ records: NOT_APPLICABLE_BOTH })
  try {
    const before = stepAt(dir, root, 'change', 'review')
    const line = before.stdout.split('\n').find((l) => l.includes('approval-record granted'))
    assert.ok(line, before.stdout)
    const typed = line.trim().replace(/^적는 법 {2}npm run record -- /, '').split(' ')
    const at = typed.indexOf('--summary')
    const args = [...typed.slice(0, at), '--summary', '승인', '--artifact', profileOf(dir), ...typed.slice(typed.indexOf('<경로>') + 1)]
    const wrote = spawnSync(process.execPath, [join(root, 'tooling/briefing/record-cli.mjs'), ...args], { cwd: root, encoding: 'utf8', env: CLI_ENV })
    assert.equal(wrote.status, 0, wrote.stderr)
    assert.match(stepAt(dir, root, 'change', 'review').stdout, /✓ 사람의 승인 기록이 있다/)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I26: npm이 패키지 뿌리로 옮겨 돌려도 증거 경로는 명령을 친 자리 기준이다', () => {
  const dir = evidenceRepo({ records: [] })
  try {
    const r = spawnSync(process.execPath,
      [join(root, 'tooling/briefing/cli.mjs'), 'change', 'review', '--profile', profileOf(dir), '--run', 'r1'],
      { cwd: root, encoding: 'utf8', env: { ...CLI_ENV, INIT_CWD: join(dir, '.agent-harness') } })
    assert.equal(r.status, 0, r.stderr)
    assert.equal(shownPath(r.stdout), '..')
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

function memoryProfile({ memory }) {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'harness-readonly-memory-')))
  mkdirSync(join(dir, '.agent-harness/agents'), { recursive: true })
  writeFileSync(join(dir, '.agent-harness/agents/auditor.md'), '# auditor\n')
  const agent = ['  - id: auditor', '    file: agents/auditor.md', '    description: 읽기만 하는 점검 역할', '    tools: [Read, Grep]', '    readonly: true']
  if (memory) agent.push(`    memory: ${memory}`)
  writeFileSync(profileOf(dir), `schemaVersion: 1\nid: demo\nkind: repository\nnamespace: demo\npacks: []\nagents:\n${agent.join('\n')}\n`)
  return dir
}

function validateProfile(dir) {
  return spawnSync(process.execPath, ['tooling/validators/validate.mjs', '--profile', profileOf(dir)],
    { cwd: root, encoding: 'utf8', env: CLI_ENV })
}

const READONLY_MEMORY_MESSAGE = 'profile 에이전트 "auditor": readonly인데 memory를 선언했다 — 메모리를 켜면 실행 환경이 쓰기 도구(Write · Edit)를 더한다. (ADR-0076)'

test('I27: readonly와 memory를 함께 선언한 프로파일의 역할을 검증 CLI가 종료 코드 1과 고정 메시지 한 줄로 막는다', () => {
  const dir = memoryProfile({ memory: 'project' })
  try {
    const r = validateProfile(dir)
    assert.equal(r.status, 1, r.stdout + r.stderr)
    const hits = r.stderr.split('\n').filter((l) => l.includes(READONLY_MEMORY_MESSAGE))
    assert.equal(hits.length, 1, r.stderr)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I28: 같은 프로파일에서 memory만 빼면 memory 지적이 없고 종료 코드는 0이다', () => {
  const dir = memoryProfile({ memory: null })
  try {
    const r = validateProfile(dir)
    assert.doesNotMatch(r.stdout + r.stderr, /memory를 선언했다/)
    assert.equal(r.status, 0, r.stdout + r.stderr)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

const MEMORY_WRITES_LINE = '             Write · Edit를 선언하지 않았지만 메모리 설정 때문에 Claude Code 실행 환경이 쓰기 도구를 준다 — 역할이 증거 원본 파일을 남기지 않았으면 부른 쪽이 반환을 그대로 옮겨 적는다'

test('I29: 실제 선언으로 commit · apply는 메모리 줄을, final-verification은 읽기 전용 줄을 낸다', () => {
  const dir = evidenceRepo({ records: null })
  try {
    for (const [flow, step] of [['change', 'commit'], ['rollout', 'apply']]) {
      const r = stepAt(dir, root, flow, step)
      assert.equal(r.status, 0, r.stderr)
      const lines = r.stdout.split('\n')
      assert.ok(lines.includes(MEMORY_WRITES_LINE), r.stdout)
      assert.ok(!lines.includes(READ_ONLY_LINE), r.stdout)
    }
    const verify = stepAt(dir, root, 'change', 'final-verification')
    assert.equal(verify.status, 0, verify.stderr)
    const lines = verify.stdout.split('\n')
    assert.ok(lines.includes(READ_ONLY_LINE), verify.stdout)
    assert.ok(!lines.includes(MEMORY_WRITES_LINE), verify.stdout)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I30: 생성기가 낸 test-runner · review에는 memory 줄이 없고 git-operator · rollout-operator에는 있다', () => {
  const { dir, r } = generateInto('harness-memory-front-')
  try {
    assert.equal(r.status, 0, r.stderr)
    const front = (name) => readFileSync(join(dir, '.claude/agents', `${name}.md`), 'utf8').split(/^---$/m)[1]
    for (const name of ['test-runner', 'review']) assert.doesNotMatch(front(name), /^memory:/m, name)
    for (const name of ['git-operator', 'rollout-operator']) assert.match(front(name), /^memory: project$/m, name)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

const EXEC_CLI = join(root, 'tooling/briefing/exec-cli.mjs')
const EXEC_TIME = /^  걸린 시간: \d+\.\d초$/
const EXEC_PROBE = [
  "import { appendFileSync } from 'node:fs'",
  'const [code, marker, label, mode] = process.argv.slice(2)',
  "process.stdout.write('out-line\\n')",
  "process.stderr.write('err-line\\n')",
  "appendFileSync(marker, `${label}\\n`)",
  "if (mode === 'cwd') process.stdout.write(`cwd=${process.cwd()}\\n`)",
  "if (mode === 'kill') process.kill(process.pid, 'SIGKILL')",
  'process.exitCode = Number(code)',
  '',
].join('\n')

/** 표시 파일(marks)에 한 줄씩 남기는 스크립트를 node로 돌리는 셸 명령. 경로에 공백이 있어도 돈다. */
function probeCommand(dir, { code = 0, label = 'x', mode = '' } = {}) {
  return `"${process.execPath}" "${join(dir, 'probe.mjs')}" ${code} "${join(dir, 'marks')}" ${label} ${mode}`.trimEnd()
}

/** @param {(dir: string) => object} commands 프로파일의 commands를 만든다 */
function execFixture(commands) {
  const dir = mkdtempSync(join(tmpdir(), 'harness-exec-'))
  mkdirSync(join(dir, '.agent-harness'))
  writeFileSync(join(dir, 'probe.mjs'), EXEC_PROBE)
  // JSON은 YAML이다 — 경로의 따옴표와 역슬래시를 그대로 둔다.
  writeFileSync(join(dir, '.agent-harness/profile.yaml'),
    JSON.stringify({ id: 'demo', kind: 'repository', packs: [], commands: commands(dir) }))
  return dir
}

const execProfile = (dir) => join(dir, '.agent-harness/profile.yaml')

/** run: null이면 --run을 주지 않는다. */
function execRun(dir, args, { run = 'r1' } = {}) {
  return spawnSync(process.execPath,
    [EXEC_CLI, ...args, '--profile', execProfile(dir), ...(run === null ? [] : ['--run', run])],
    { cwd: root, encoding: 'utf8', env: { ...process.env, GIT_CEILING_DIRECTORIES: tmpdir() } })
}

function execMarks(dir) {
  const file = join(dir, 'marks')
  return existsSync(file) ? readFileSync(file, 'utf8').split('\n').filter(Boolean) : []
}

function execTxt(dir, run = 'r1') {
  const folder = join(dir, '.harness/runs', run)
  return existsSync(folder) ? readdirSync(folder).filter((n) => n.endsWith('.txt')).sort() : []
}

/** 묶음의 `원본` 줄이 알린 경로(임시 폴더 기준). */
function execArtifact(stdout) {
  const m = stdout.match(/^ {2}원본: (\.harness\/runs\/[^/\n]+\/[^/\n]+\.txt)$/m)
  assert.ok(m, `원본 줄이 없다:\n${stdout}`)
  return m[1]
}

function execLastLine(file) {
  assert.ok(existsSync(file), `${file}이 없다`)
  return readFileSync(file, 'utf8').trimEnd().split('\n').at(-1)
}

function execTopLevel(dir) {
  return readdirSync(dir).filter((n) => n !== '.harness').sort()
}

const execUnit = (dir, opts) => ({ 'test.unit': { command: probeCommand(dir, opts) } })

test('I31: 0으로 끝나는 명령은 묶음을 끝에 내고 원본에 머리 · 출력 · 꼬리를 남기며 표준 출력에 출력을 옮기지 않는다', () => {
  const dir = execFixture((d) => execUnit(d))
  try {
    const command = probeCommand(dir)
    const r = execRun(dir, ['test.unit'])
    assert.equal(r.status, 0, r.stdout + r.stderr)
    const tail = r.stdout.trimEnd().split('\n').slice(-5)
    assert.deepEqual(tail.slice(0, 4), [
      '실행했다 — test.unit',
      `  돌린 명령: ${command}`,
      '  종료 코드: 0',
      '  원본: .harness/runs/r1/test.unit.txt',
    ])
    assert.match(tail[4] ?? '', EXEC_TIME)
    assert.doesNotMatch(r.stdout, /out-line/)
    const file = join(dir, execArtifact(r.stdout))
    assert.ok(existsSync(file), file)
    const text = readFileSync(file, 'utf8')
    assert.equal(text.split('\n')[0], `# 명령: ${command}`)
    assert.match(text, /^# 시작: \d{4}-\d\d-\d\dT[\d:.]+Z$/m)
    assert.match(text, /out-line/)
    assert.match(text, /err-line/)
    assert.equal(execLastLine(file), '# 종료 코드: 0')
    assert.deepEqual(execMarks(dir), ['x'])
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I32: 3으로 끝나는 명령도 도구의 종료 코드는 0이고 묶음과 원본 꼬리가 3을 알린다', () => {
  const dir = execFixture((d) => execUnit(d, { code: 3 }))
  try {
    const r = execRun(dir, ['test.unit'])
    assert.equal(r.status, 0, r.stdout + r.stderr)
    assert.match(r.stdout, /^ {2}종료 코드: 3$/m)
    const file = join(dir, execArtifact(r.stdout))
    assert.equal(execLastLine(file), '# 종료 코드: 3')
    assert.match(readFileSync(file, 'utf8'), /out-line/)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I33: 키가 없거나 프로파일에 없거나 명령 문자열이면 2로 끝나고 돌지 않으며 프로파일의 키를 보여 준다', () => {
  const dir = execFixture((d) => ({ ...execUnit(d), 'test.integration': { command: probeCommand(d) } }))
  try {
    const cases = { 'a 키 없음': [], 'b 없는 키': ['nope'], 'c 명령 문자열': ['node x.mjs'] }
    for (const [name, args] of Object.entries(cases)) {
      const r = execRun(dir, args)
      assert.equal(r.status, 2, `${name}: ${r.stdout}${r.stderr}`)
      assert.match(r.stderr, /test\.unit/, name)
      assert.match(r.stderr, /test\.integration/, name)
      assert.doesNotMatch(r.stdout, /실행했다/, name)
      assert.deepEqual(execMarks(dir), [], name)
      assert.deepEqual(execTxt(dir), [], name)
    }
    assert.match(execRun(dir, ['nope']).stderr, /^명령 키 'nope'가 프로파일에 없다\.$/m)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I34: 실행이 여럿이거나 없거나 runId가 경로면 2로 끝나고 돌지 않으며 밖에 아무것도 만들지 않는다', () => {
  const dir = execFixture((d) => execUnit(d))
  try {
    const before = execTopLevel(dir)
    const none = execRun(dir, ['test.unit'], { run: null })
    assert.equal(none.status, 2, none.stdout + none.stderr)
    assert.match(none.stderr, /흐름이 없다/)
    const escape = execRun(dir, ['test.unit'], { run: '../x' })
    assert.equal(escape.status, 2, escape.stdout + escape.stderr)
    assert.equal(existsSync(join(dir, '.harness/x')), false)
    mkdirSync(join(dir, '.harness/runs/r1'), { recursive: true })
    mkdirSync(join(dir, '.harness/runs/r2'), { recursive: true })
    const many = execRun(dir, ['test.unit'], { run: null })
    assert.equal(many.status, 2, many.stdout + many.stderr)
    assert.match(many.stderr, /r1/)
    assert.match(many.stderr, /r2/)
    for (const r of [none, escape, many]) assert.doesNotMatch(r.stdout, /실행했다/)
    assert.deepEqual(execMarks(dir), [])
    assert.deepEqual(execTxt(dir, 'r1'), [])
    assert.deepEqual(execTxt(dir, 'r2'), [])
    assert.deepEqual(execTopLevel(dir), before)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I35: 실행 폴더 자리가 파일이면 1로 끝나고 「돌리지 않았다 —」를 내며 돌지 않는다', () => {
  const dir = execFixture((d) => execUnit(d))
  try {
    mkdirSync(join(dir, '.harness/runs'), { recursive: true })
    writeFileSync(join(dir, '.harness/runs/r1'), 'file\n')
    const r = execRun(dir, ['test.unit'])
    assert.equal(r.status, 1, r.stdout + r.stderr)
    assert.match(r.stderr, /돌리지 않았다 —/)
    assert.doesNotMatch(r.stdout, /실행했다/)
    assert.deepEqual(execMarks(dir), [])
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I36: 작업 폴더가 없으면 1로 끝나고 기동 실패 꼬리를 원본에 남기며 알리지 않는다', () => {
  const dir = execFixture((d) => ({ 'test.unit': { command: probeCommand(d), cwd: 'no-such-dir' } }))
  try {
    const r = execRun(dir, ['test.unit'])
    assert.equal(r.status, 1, r.stdout + r.stderr)
    assert.match(r.stderr, /돌리지 못했다 — 명령을 띄우지 못했다/)
    const m = r.stderr.match(/^ {2}원본: (.+)$/m)
    assert.ok(m, r.stderr)
    const file = join(dir, m[1])
    assert.ok(execLastLine(file).startsWith('# 기동 실패:'), execLastLine(file))
    assert.doesNotMatch(r.stdout, /실행했다/)
    assert.deepEqual(execMarks(dir), [])
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I37: 이름을 주든 안 주든 있는 원본은 열지 않고 빈 가장 작은 번호를 받으며 나쁜 이름은 2로 거절한다', () => {
  const dir = execFixture((d) => execUnit(d))
  try {
    const first = execRun(dir, ['test.unit', '--name', 'unit-red'])
    assert.equal(first.status, 0, first.stdout + first.stderr)
    assert.equal(execArtifact(first.stdout), '.harness/runs/r1/unit-red.txt')
    const kept = readFileSync(join(dir, '.harness/runs/r1/unit-red.txt'))
    const names = [execRun(dir, ['test.unit', '--name', 'unit-red']), execRun(dir, ['test.unit']), execRun(dir, ['test.unit'])]
      .map((r) => { assert.equal(r.status, 0, r.stdout + r.stderr); return execArtifact(r.stdout).split('/').at(-1) })
    assert.deepEqual(names, ['unit-red-2.txt', 'test.unit.txt', 'test.unit-2.txt'])
    assert.deepEqual(execTxt(dir), ['test.unit-2.txt', 'test.unit.txt', 'unit-red-2.txt', 'unit-red.txt'])
    assert.ok(kept.equals(readFileSync(join(dir, '.harness/runs/r1/unit-red.txt'))))
    const marks = execMarks(dir).length
    const bad = execRun(dir, ['test.unit', '--name', 'a/b'])
    assert.equal(bad.status, 2, bad.stdout + bad.stderr)
    assert.equal(execMarks(dir).length, marks)
    assert.equal(execTxt(dir).length, 4)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I38: 대상별 키는 대상을 골라야 돌고 고른 대상의 명령만 돌며 원본 이름과 머리에 대상이 남는다', () => {
  const dir = execFixture((d) => ({
    'test.e2e': { targets: { a: { command: probeCommand(d, { label: 'a' }) }, b: { command: probeCommand(d, { label: 'b' }) } } },
  }))
  try {
    const none = execRun(dir, ['test.e2e'])
    assert.equal(none.status, 2, none.stdout + none.stderr)
    assert.match(none.stderr, /^ {2}a$/m)
    assert.match(none.stderr, /^ {2}b$/m)
    assert.doesNotMatch(none.stdout, /실행했다/)
    assert.deepEqual(execMarks(dir), [])
    const a = execRun(dir, ['test.e2e', '--target', 'a'])
    assert.equal(a.status, 0, a.stdout + a.stderr)
    assert.deepEqual(execMarks(dir), ['a'])
    assert.ok(a.stdout.split('\n').includes('실행했다 — test.e2e (대상 a)'), a.stdout)
    assert.equal(execArtifact(a.stdout), '.harness/runs/r1/test.e2e.a.txt')
    assert.match(readFileSync(join(dir, execArtifact(a.stdout)), 'utf8'), /^# 대상: a$/m)
    const zz = execRun(dir, ['test.e2e', '--target', 'zz'])
    assert.equal(zz.status, 2, zz.stdout + zz.stderr)
    assert.deepEqual(execMarks(dir), ['a'])
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I39: 알린 원본 경로를 기록 명령에 그대로 주면 같은 폴더에 적히고 --run 없이도 그 실행 폴더에 쓴다', () => {
  const dir = execFixture((d) => execUnit(d))
  try {
    const ran = execRun(dir, ['test.unit'])
    assert.equal(ran.status, 0, ran.stdout + ran.stderr)
    const artifact = execArtifact(ran.stdout)
    const rec = spawnSync(process.execPath,
      ['tooling/briefing/record-cli.mjs', 'change', 'unit-red', 'test.unit.result', 'failed',
        '--artifact', artifact, '--profile', execProfile(dir), '--run', 'r1'],
      { cwd: root, encoding: 'utf8', env: { ...process.env, GIT_CEILING_DIRECTORIES: tmpdir() } })
    assert.equal(rec.status, 0, rec.stdout + rec.stderr)
    const evidence = join(dir, '.harness/runs/r1/evidence.yaml')
    assert.ok(existsSync(evidence))
    assert.equal(join(evidence, '..'), join(dir, artifact, '..'))
    const records = parseYaml(readFileSync(evidence, 'utf8'))
    assert.equal(records.at(-1).artifact, artifact)
    const again = execRun(dir, ['test.unit'], { run: null })
    assert.equal(again.status, 0, again.stdout + again.stderr)
    assert.ok(execArtifact(again.stdout).startsWith('.harness/runs/r1/'))
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I40: 단계 안내가 낸 「돌리는 법」의 인자를 그대로 도구에 주면 돈다', () => {
  const dir = execFixture((d) => execUnit(d))
  try {
    const profile = execProfile(dir)
    const step = spawnSync(process.execPath,
      ['tooling/briefing/cli.mjs', 'change', 'unit-red', '--profile', profile, '--run', 'r1'],
      { cwd: root, encoding: 'utf8', env: { ...process.env, GIT_CEILING_DIRECTORIES: tmpdir() } })
    assert.equal(step.status, 0, step.stderr)
    assert.ok(step.stdout.includes(probeCommand(dir)), step.stdout)
    const prefix = 'npm run exec -- '
    const how = `${prefix}test.unit --name unit-red --profile ${profile} --run r1`
    const lines = step.stdout.split('\n').filter((l) => l.includes('돌리는 법  '))
    assert.equal(lines.length, 1, step.stdout)
    assert.ok(lines[0].endsWith(`돌리는 법  ${how}`), lines[0])
    const r = spawnSync(process.execPath, [EXEC_CLI, ...how.slice(prefix.length).split(' ')],
      { cwd: root, encoding: 'utf8', env: { ...process.env, GIT_CEILING_DIRECTORIES: tmpdir() } })
    assert.equal(r.status, 0, r.stdout + r.stderr)
    assert.ok(execArtifact(r.stdout).startsWith('.harness/runs/r1/'))
    assert.ok(existsSync(join(dir, execArtifact(r.stdout))))
    const verify = spawnSync(process.execPath,
      ['tooling/briefing/cli.mjs', 'change', 'final-verification', '--profile', profile, '--run', 'r1'],
      { cwd: root, encoding: 'utf8', env: { ...process.env, GIT_CEILING_DIRECTORIES: tmpdir() } })
    assert.equal(verify.status, 0, verify.stderr)
    assert.ok(verify.stdout.split('\n').some((l) => l.endsWith(`돌리는 법  ${how.replace('--name unit-red', '--name final-verification-unit')}`)), verify.stdout)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I41: package.json의 exec 스크립트가 도구 파일을 가리키고 그 파일이 있다', () => {
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
  assert.equal(pkg.scripts.exec, 'node tooling/briefing/exec-cli.mjs')
  assert.ok(existsSync(EXEC_CLI))
})

// 셸에 따라 신호로 죽은 자식을 신호 그대로 넘기기도 하고 128+번호의 종료 코드로 바꾸기도 한다.
test('I42: 신호로 끝난 명령도 도구의 종료 코드는 0이고 묶음과 원본 꼬리가 신호나 128+번호를 알린다', () => {
  const dir = execFixture((d) => execUnit(d, { mode: 'kill' }))
  try {
    const r = execRun(dir, ['test.unit'])
    assert.equal(r.status, 0, r.stdout + r.stderr)
    const shown = /^ {2}종료 코드: (없음 \(신호 SIGKILL\)|137)$/m.exec(r.stdout)
    assert.ok(shown, r.stdout)
    assert.equal(execLastLine(join(dir, execArtifact(r.stdout))), `# 종료 코드: ${shown[1]}`)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I43: 선언한 작업 폴더에서 명령이 돌고 묶음과 머리에 선언한 글자 그대로 남는다', () => {
  const dir = execFixture((d) => ({ 'test.unit': { command: probeCommand(d, { mode: 'cwd' }), cwd: 'sub' } }))
  try {
    mkdirSync(join(dir, 'sub'))
    const r = execRun(dir, ['test.unit'])
    assert.equal(r.status, 0, r.stdout + r.stderr)
    assert.match(r.stdout, /^ {2}작업 폴더: sub$/m)
    const text = readFileSync(join(dir, execArtifact(r.stdout)), 'utf8')
    assert.match(text, /^# 작업 폴더: sub$/m)
    assert.ok(text.split('\n').includes(`cwd=${realpathSync(join(dir, 'sub'))}`), text)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

const DEVIATION_TITLE = '계약 이탈 기록  (1건)'
const DEVIATION = {
  kind: 'contract-deviation',
  status: 'recorded',
  step: 'logic',
  summary: '반환 모양을 배열로 택함',
  artifact: '.harness/runs/r1/deviation.md',
}
const DEVIATION_RULE = '  기록만으로는 진행할 수 없다 — 사람의 승인(approval-record = granted)을 받거나 계약 고정 단계로 되돌린다 (ADR-0014)'
const DEVIATION_MISSING = '  ⚠ 사람의 승인 기록이 없다 — 계약 이탈은 approval-record = granted가 있어야 진행한다'
const DEVIATION_JUDGE = '  판정 단계다 — 이 묶음을 판정 역할에게 그대로 넘긴다'
const DEVIATION_RECORD_LINE = '  logic — 반환 모양을 배열로 택함  (원본 .harness/runs/r1/deviation.md)'
const DEVIATION_HOW_PREFIX = '    적는 법  npm run record -- '
const DEVIATION_HOW = (dir) =>
  `${DEVIATION_HOW_PREFIX}change specification ${RECORD_TAIL}${selectorsOf(dir)}`

test('I44: 이탈 기록이 있으면 기록 단계와 뒤 단계의 안내가 묶음을 연달아 내고 판정 단계만 넘김 줄을 더하며 종료 코드와 증거 파일은 그대로다', () => {
  const dir = evidenceRepo({ records: [DEVIATION] })
  try {
    const before = readFileSync(evidenceFileOf(dir))
    for (const stepId of ['logic', 'unit-green', 'review']) {
      for (const extra of [[], ['--strict']]) {
        const r = stepAt(dir, root, 'change', stepId, ...extra)
        assert.equal(r.status, 0, r.stderr)
        const head = [DEVIATION_TITLE, DEVIATION_RECORD_LINE, DEVIATION_RULE, DEVIATION_MISSING, DEVIATION_HOW(dir)]
        const judge = stepId === 'review'
        assert.deepEqual(blockFrom(r.stdout, DEVIATION_TITLE, judge ? 6 : 5), judge ? [...head, DEVIATION_JUDGE] : head)
        assert.equal(r.stdout.split('\n').filter((l) => l === DEVIATION_TITLE).length, 1)
        assert.equal(r.stdout.split('\n').includes(DEVIATION_JUDGE), judge, stepId)
      }
    }
    assert.deepEqual(readFileSync(evidenceFileOf(dir)), before)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I45: 승인 기록을 더하면 세 단계 모두 ✓ 줄을 내고 승인이 없다는 경고가 없다', () => {
  const dir = evidenceRepo({ records: [DEVIATION, GRANTED] })
  try {
    for (const stepId of ['logic', 'unit-green', 'review']) {
      const r = stepAt(dir, root, 'change', stepId)
      assert.equal(r.status, 0, r.stderr)
      assert.deepEqual(blockFrom(r.stdout, DEVIATION_TITLE, 4),
        [DEVIATION_TITLE, DEVIATION_RECORD_LINE, DEVIATION_RULE, GRANTED_LINE])
      assert.doesNotMatch(r.stdout, /사람의 승인 기록이 없다/)
    }
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I46: 앞 단계 · 이탈 기록 없음 · 증거 파일 없음의 안내에는 계약 이탈 글자가 없다', () => {
  const cases = [
    ...['requirements', 'specification', 'unit-red'].map((stepId) => ({ stepId, records: [DEVIATION] })),
    { stepId: 'review', records: [{ kind: 'changed-files', status: 'recorded' }] },
    { stepId: 'review', records: null },
  ]
  for (const { stepId, records } of cases) {
    const dir = evidenceRepo({ records })
    try {
      const r = stepAt(dir, root, 'change', stepId)
      assert.equal(r.status, 0, r.stderr)
      assert.ok(r.stdout.length > 0, stepId)
      assert.doesNotMatch(r.stdout, /계약 이탈/, stepId)
    } finally { rmSync(dir, { recursive: true, force: true }) }
  }
})

test('I47: 앞 단계의 안내는 이탈 기록이 있든 같은 자리의 다른 기록이 있든 바이트로 같다', () => {
  const dir = evidenceRepo({ records: [DEVIATION] })
  try {
    const withDeviation = stepAt(dir, root, 'change', 'requirements')
    assert.equal(withDeviation.status, 0, withDeviation.stderr)
    writeFileSync(evidenceFileOf(dir), evidenceText([{ ...DEVIATION, kind: 'changed-files' }]))
    const without = stepAt(dir, root, 'change', 'requirements')
    assert.equal(without.status, 0, without.stderr)
    assert.ok(without.stdout.length > 0)
    assert.equal(withDeviation.stdout, without.stdout)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I48: 해당 없음 승인 묶음과 이탈 묶음이 따로 나오고 적는 법 줄이 서로 같다', () => {
  const dir = evidenceRepo({ records: [...NOT_APPLICABLE_BOTH, DEVIATION] })
  try {
    const r = stepAt(dir, root, 'change', 'review')
    assert.equal(r.status, 0, r.stderr)
    const lines = r.stdout.split('\n')
    assert.equal(lines.filter((l) => l === BOTH_TITLE).length, 1)
    assert.equal(lines.filter((l) => l === DEVIATION_TITLE).length, 1)
    const approvalAt = lines.indexOf(BOTH_TITLE)
    const deviationAt = lines.indexOf(DEVIATION_TITLE)
    assert.ok(approvalAt !== -1 && approvalAt < deviationAt, r.stdout)
    assert.ok(lines.slice(approvalAt, deviationAt).includes(''), r.stdout)
    assert.equal(lines[deviationAt - 1], '')
    const how = lines.filter((l) => l.startsWith(`${DEVIATION_HOW_PREFIX}change specification approval-record granted`))
    assert.equal(how.length, 2, r.stdout)
    assert.equal(how[0], how[1])
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I49: 안내가 적은 승인 명령을 값만 채워 그대로 치면 적히고 다시 낸 안내가 ✓ 줄을 낸다', () => {
  const dir = evidenceRepo({ records: [DEVIATION] })
  try {
    const first = stepAt(dir, root, 'change', 'review')
    assert.equal(first.status, 0, first.stderr)
    const how = first.stdout.split('\n').filter((l) => l.startsWith(DEVIATION_HOW_PREFIX))
    assert.deepEqual(how, [DEVIATION_HOW(dir)])
    const artifact = join(dir, '.harness/runs/r1/approval.md')
    writeFileSync(artifact, '승인\n')
    const argv = how[0].slice(DEVIATION_HOW_PREFIX.length)
      .replace('"<누가 언제 승인했나>"', '<SUMMARY>')
      .split(' ')
      .map((a) => (a === '<SUMMARY>' ? '검토자가 승인함' : a === '<경로>' ? artifact : a))
    const rec = spawnSync(process.execPath, [join(root, 'tooling/briefing/record-cli.mjs'), ...argv],
      { cwd: root, encoding: 'utf8', env: CLI_ENV })
    assert.equal(rec.status, 0, rec.stdout + rec.stderr)
    const records = parseYaml(readFileSync(evidenceFileOf(dir), 'utf8'))
    assert.ok(records.some((x) => x.kind === 'approval-record' && x.status === 'granted'))
    const again = stepAt(dir, root, 'change', 'review')
    assert.equal(again.status, 0, again.stderr)
    assert.deepEqual(blockFrom(again.stdout, DEVIATION_TITLE, 4),
      [DEVIATION_TITLE, DEVIATION_RECORD_LINE, DEVIATION_RULE, GRANTED_LINE])
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

const SPECIFICATION_CANDIDATES = [
  '',
  'specification 단계가 남기는 증거  (kind = status 후보)',
  '  changed-files = recorded',
  '  contract-diff = recorded · violated',
  '  documentation-impact = required · not-applicable',
  '  test.unit.applicability = applicable · not-applicable',
  '  test.ui.applicability = applicable · not-applicable',
  '  test.integration.applicability = applicable · not-applicable',
  '  test.e2e.applicability = applicable · not-applicable',
  '  approval-record = granted · refused  (사람이 준다 — 역할이 만들지 않는다)',
]

test('I50: 없는 kind로 거절되면 표준 오류가 거절 문장과 그 단계의 증거 목록을 글자 그대로 낸다', () => {
  const dir = evidenceRepo({ records: null })
  try {
    const r = recordAt(dir, 'r1', 'change', 'specification', 'bogus-kind', 'recorded')
    assert.equal(r.status, 1)
    assert.equal(r.stdout, '')
    assert.equal(r.stderr, ['적지 않았다.', '  kind: bogus-kind 는 어휘에 없다', ...SPECIFICATION_CANDIDATES].join('\n') + '\n')
    assert.equal(existsSync(evidenceFileOf(dir)), false)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I51: 그 kind에 없는 status로 거절돼도 같은 목록이 거절 문장 아래에 나온다', () => {
  const dir = evidenceRepo({ records: null })
  try {
    const r = recordAt(dir, 'r1', 'change', 'specification', 'contract-diff', 'bogus', '--artifact', 'x.md')
    assert.equal(r.status, 1)
    assert.equal(r.stderr, ['적지 않았다.',
      '  허용되지 않는 status — contract-diff: bogus (허용: recorded · violated)',
      ...SPECIFICATION_CANDIDATES].join('\n') + '\n')
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I52: 원본 경로만 빠진 거절 · 없는 단계 · 없는 흐름에는 증거 목록이 없다', () => {
  const dir = evidenceRepo({ records: null })
  try {
    const cases = [
      [['change', 'specification', 'contract-diff', 'recorded'], 1],
      [['change', 'nostep', 'contract-diff', 'recorded'], 2],
      [['nope', 'specification', 'contract-diff', 'recorded'], 2],
    ]
    for (const [args, code] of cases) {
      const r = recordAt(dir, 'r1', ...args)
      assert.equal(r.status, code, r.stdout + r.stderr)
      assert.ok(r.stderr.length > 0, args.join(' '))
      assert.doesNotMatch(r.stdout + r.stderr, /단계가 남기는 증거/, args.join(' '))
    }
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I53: 선언하지 않은 kind는 거절이 아니고 알림만 내며 끼운 단계의 거절은 팩 목록의 증거를 낸다', () => {
  const dir = evidenceRepo({ records: null })
  try {
    const r = recordAt(dir, 'r1', 'change', 'specification', 'contract-deviation', 'recorded', '--artifact', 'x.md')
    assert.equal(r.status, 0, r.stdout + r.stderr)
    const records = parseYaml(readFileSync(evidenceFileOf(dir), 'utf8'))
    assert.ok(records.some((x) => x.kind === 'contract-deviation'))
    const lines = r.stdout.split('\n')
    assert.ok(lines.includes('알림: contract-deviation 는 specification 단계가 남긴다고 선언한 증거가 아니다.'), r.stdout)
    assert.ok(lines.includes('  선언된 것: changed-files · contract-diff · documentation-impact · test.unit.applicability · test.ui.applicability · test.integration.applicability · test.e2e.applicability · approval-record'), r.stdout)
    assert.doesNotMatch(r.stdout + r.stderr, /단계가 남기는 증거/)
  } finally { rmSync(dir, { recursive: true, force: true }) }
  const packed = evidenceRepo({ records: null })
  try {
    writeFileSync(profileOf(packed), 'id: demo\nkind: repository\npacks: [ui]\n')
    const r = recordAt(packed, 'r1', 'change', 'accessibility', 'bogus-kind', 'x')
    assert.equal(r.status, 1, r.stdout + r.stderr)
    const lines = r.stderr.split('\n')
    const at = lines.indexOf('accessibility 단계가 남기는 증거  (kind = status 후보)')
    assert.notEqual(at, -1, r.stderr)
    assert.deepEqual(lines.slice(at - 1, at + 3), ['', lines[at], '  review-findings = recorded', ''])
    assert.doesNotMatch(r.stderr, /frontend:a11y\.audited/)
  } finally { rmSync(packed, { recursive: true, force: true }) }
})

test('I54: 팩이 끼운 단계의 계약 이탈 기록은 그 단계와 뒤 단계의 안내에만 나온다', () => {
  const dir = evidenceRepo({
    records: [{ kind: 'contract-deviation', status: 'recorded', step: 'accessibility', summary: '끼운 단계의 이탈' }],
  })
  try {
    writeFileSync(profileOf(dir), 'id: demo\nkind: repository\npacks: [ui]\n')
    const shows = (stepId) => {
      const r = stepAt(dir, root, 'change', stepId)
      assert.equal(r.status, 0, r.stderr)
      return r.stdout.includes('계약 이탈 기록  (1건)') && r.stdout.includes('accessibility — 끼운 단계의 이탈')
    }
    assert.equal(shows('accessibility'), true)
    assert.equal(shows('review'), true)
    assert.equal(shows('logic'), false)
    assert.equal(shows('specification'), false)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

const UNIT_RED = ['change', 'unit-red', 'test.unit.result', 'failed', '--summary', '확인']
const ONE_BLOCK = [
  '- kind: test.unit.result',
  '  status: failed',
  '  step: unit-red',
  '  workflow: change',
  '  summary: "확인"',
  '  artifact: x.log',
  '  producedBy: test-execution#unit',
  '',
].join('\n')
const MULTI_BLOCK = (...paths) => [
  '- kind: test.unit.result',
  '  status: failed',
  '  step: unit-red',
  '  workflow: change',
  '  summary: "확인"',
  `  artifact: ${paths[0]}`,
  ...(paths.length > 1 ? ['  artifacts:', ...paths.map((p) => `    - ${p}`)] : []),
  '  producedBy: test-execution#unit',
  '',
].join('\n')
const withArtifacts = (...paths) => paths.flatMap((p) => ['--artifact', p])

test('I55: --artifact를 한 번 준 호출은 증거 파일과 표준 출력이 지금과 바이트로 같다', () => {
  const dir = evidenceRepo({ records: null })
  try {
    const r = recordAt(dir, 'r1', ...UNIT_RED, '--artifact', 'x.log')
    assert.equal(r.status, 0, r.stdout + r.stderr)
    assert.equal(readFileSync(evidenceFileOf(dir), 'utf8'), ONE_BLOCK)
    assert.equal(r.stdout, `적었다 — .harness/runs/r1/evidence.yaml  (1번째)\n${ONE_BLOCK}`)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I56: --artifact를 여럿 주면 한 건에 준 순서대로 남고 표준 출력이 같은 블록을 보인다', () => {
  const dir = evidenceRepo({ records: [DEVIATION] })
  try {
    const block = MULTI_BLOCK('a.txt', 'b.txt')
    const r = recordAt(dir, 'r1', ...UNIT_RED, ...withArtifacts('a.txt', 'b.txt'))
    assert.equal(r.status, 0, r.stdout + r.stderr)
    const text = readFileSync(evidenceFileOf(dir), 'utf8')
    const records = parseYaml(text)
    assert.equal(records.length, 2)
    assert.equal(records.at(-1).artifact, 'a.txt')
    assert.deepEqual(records.at(-1).artifacts, ['a.txt', 'b.txt'])
    assert.ok(text.endsWith(block), text)
    assert.equal(r.stdout, `적었다 — .harness/runs/r1/evidence.yaml  (2번째)\n${block}`)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I56: --dry-run은 증거 파일을 만들지 않고 같은 블록을 보인다', () => {
  const dir = evidenceRepo({ records: null })
  try {
    const dry = recordAt(dir, 'r1', ...UNIT_RED, ...withArtifacts('a.txt', 'b.txt'), '--dry-run')
    assert.equal(dry.status, 0, dry.stdout + dry.stderr)
    assert.ok(dry.stdout.includes(MULTI_BLOCK('a.txt', 'b.txt').trimEnd()), dry.stdout)
    assert.equal(existsSync(evidenceFileOf(dir)), false)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I57: 같은 경로를 두 번 주면 한 번 준 것과 파일이 같고 a b a는 a와 b 둘이 남는다', () => {
  const written = (paths) => {
    const dir = evidenceRepo({ records: null })
    try {
      const r = recordAt(dir, 'r1', ...UNIT_RED, ...withArtifacts(...paths))
      assert.equal(r.status, 0, r.stdout + r.stderr)
      return readFileSync(evidenceFileOf(dir), 'utf8')
    } finally { rmSync(dir, { recursive: true, force: true }) }
  }
  const once = written(['a'])
  assert.equal(once, MULTI_BLOCK('a'))
  assert.equal(written(['a', 'a']), once)
  const records = parseYaml(written(['a', 'b', 'a']))
  assert.equal(records[0].artifact, 'a')
  assert.deepEqual(records[0].artifacts, ['a', 'b'])
})

const EMPTY_LINE = '  --artifact 값이 비어 있다 — 여럿을 줄 때 빈 값을 섞지 않는다'
const REQUIRED_LINE = '  test.unit.result 는 원본 경로가 필수다 — --artifact <경로>'

test('I58: 한 번 준 빈 값은 지금처럼 거절되거나 원본 없이 적히고 값이 없으면 2로 끝난다', () => {
  const required = evidenceRepo({ records: null })
  try {
    const r = recordAt(required, 'r1', ...UNIT_RED, '--artifact', '')
    assert.equal(r.status, 1, r.stdout + r.stderr)
    assert.equal(r.stderr, `적지 않았다.\n${REQUIRED_LINE}\n`)
    assert.equal(existsSync(evidenceFileOf(required)), false)
  } finally { rmSync(required, { recursive: true, force: true }) }

  const optional = evidenceRepo({ records: null })
  try {
    const r = recordAt(optional, 'r1', 'change', 'unit-red', 'approval-record', 'granted', '--artifact', '')
    assert.equal(r.status, 0, r.stdout + r.stderr)
    const last = parseYaml(readFileSync(evidenceFileOf(optional), 'utf8')).at(-1)
    assert.equal(last.kind, 'approval-record')
    assert.equal('artifact' in last, false)
    assert.equal('artifacts' in last, false)
  } finally { rmSync(optional, { recursive: true, force: true }) }

  const missing = evidenceRepo({ records: null })
  try {
    const r = recordAt(missing, 'r1', ...UNIT_RED, '--artifact', 'a', '--artifact')
    assert.equal(r.status, 2, r.stdout + r.stderr)
    assert.equal(r.stderr, '--artifact 뒤에 값이 없다.\n')
    assert.equal(existsSync(evidenceFileOf(missing)), false)
  } finally { rmSync(missing, { recursive: true, force: true }) }
})

test('I58: 여럿을 주면서 빈 값을 섞으면 새 문장으로 1로 끝나고 파일을 만들지도 고치지도 않는다', () => {
  const fresh = evidenceRepo({ records: null })
  try {
    for (const paths of [['a', ''], ['', 'b'], ['a', '  ', 'b']]) {
      const r = recordAt(fresh, 'r1', ...UNIT_RED, ...withArtifacts(...paths))
      assert.equal(r.status, 1, `${JSON.stringify(paths)}\n${r.stdout}${r.stderr}`)
      assert.deepEqual(r.stderr.split('\n').slice(0, 2), ['적지 않았다.', EMPTY_LINE])
      assert.equal(existsSync(evidenceFileOf(fresh)), false)
    }
    const all = recordAt(fresh, 'r1', ...UNIT_RED, ...withArtifacts('', ''))
    assert.equal(all.status, 1, all.stdout + all.stderr)
    assert.deepEqual(all.stderr.split('\n').slice(0, 3), ['적지 않았다.', EMPTY_LINE, REQUIRED_LINE])
    assert.equal(existsSync(evidenceFileOf(fresh)), false)
  } finally { rmSync(fresh, { recursive: true, force: true }) }

  const seeded = evidenceRepo({ records: [DEVIATION] })
  try {
    const before = readFileSync(evidenceFileOf(seeded))
    const r = recordAt(seeded, 'r1', ...UNIT_RED, ...withArtifacts('a', ''))
    assert.equal(r.status, 1, r.stdout + r.stderr)
    assert.deepEqual(readFileSync(evidenceFileOf(seeded)), before)
  } finally { rmSync(seeded, { recursive: true, force: true }) }
})

const MULTI_DEVIATION_TITLE = '계약 이탈 기록  (1건)'
const MULTI_DEVIATION_LINE = '  logic — 반환 모양을 배열로 택함  (원본 .harness/runs/r1/d1.md 외 1개)'
const MULTI_STEP_IDS = ['logic', 'unit-green', 'review']
const REVIEW_PASSED_GROUP =
  '        · test.unit.result = passed (from: unit-green)  그리고  test.final.result = passed (from: final-verification)  ✓'

function treeRepo() {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'harness-multi-artifact-')))
  mkdirSync(join(dir, '.agent-harness'))
  mkdirSync(join(dir, '.harness/runs/r1'), { recursive: true })
  writeFileSync(profileOf(dir), 'id: demo\nkind: repository\npacks: []\n')
  writeFileSync(join(dir, '.gitignore'), '.harness/\n')
  git(dir, 'init', '-q')
  git(dir, 'add', '-A')
  git(dir, 'commit', '-q', '-m', 'init')
  return dir
}

function multiEvidenceText(tree, { artifacts = true } = {}) {
  const record = (kind, status, step, summary, stem, extra = []) => [
    `- kind: ${kind}`,
    `  status: ${status}`,
    `  step: ${step}`,
    '  workflow: change',
    `  summary: "${summary}"`,
    ...extra,
    `  artifact: .harness/runs/r1/${stem}1.md`,
    ...(artifacts ? ['  artifacts:', `    - .harness/runs/r1/${stem}1.md`, `    - .harness/runs/r1/${stem}2.md`] : []),
    '',
  ].join('\n')
  return [
    record('test.unit.result', 'passed', 'unit-green', '단위 통과', 'u'),
    record('test.final.result', 'passed', 'final-verification', '최종 통과', 'f', [`  tree: "${tree}"`]),
    record('contract-deviation', 'recorded', 'logic', '반환 모양을 배열로 택함', 'd'),
    record('changed-files', 'recorded', 'integration-design', '바뀐 파일', 'c'),
  ].join('')
}

/** 여럿인 기록이 든 실행의 안내를 단계마다 모으며 죽지 않았는지(종료 코드 0 · 빈 표준 오류 · --strict도 0) 단언한다. */
function multiBriefings(dir) {
  const out = {}
  for (const stepId of [...MULTI_STEP_IDS, 'integration-red', 'final-verification', 'documentation']) {
    for (const extra of [[], ['--strict']]) {
      const r = stepAt(dir, root, 'change', stepId, ...extra)
      assert.equal(r.status, 0, `${stepId} ${extra}\n${r.stdout}${r.stderr}`)
      assert.equal(r.stderr, '', stepId)
      assert.ok(r.stdout.length > 0, stepId)
      if (extra.length === 0) out[stepId] = r.stdout
    }
  }
  return out
}

function assertMultiBriefings(dir) {
  const shown = multiBriefings(dir)
  for (const stepId of MULTI_STEP_IDS) {
    const lines = shown[stepId].split('\n')
    assert.ok(lines.includes(MULTI_DEVIATION_TITLE), stepId)
    assert.ok(lines.includes(MULTI_DEVIATION_LINE), `${stepId}\n${shown[stepId]}`)
  }
  const review = shown.review.split('\n')
  assert.ok(review.includes(REVIEW_PASSED_GROUP), shown.review)
  assert.ok(review.some((l) => l.endsWith('✓ 지금 작업 트리에서 나온 것이다')), shown.review)
  assert.ok(shown['integration-red'].split('\n').some((l) => l.includes('changed-files = recorded') && l.includes('✓')), shown['integration-red'])
}

test('I59: 원본이 여럿인 기록이 든 실행의 단계 안내는 죽지 않고 계약 이탈 줄이 첫째와 개수를 보인다', () => {
  const dir = treeRepo()
  try {
    const { tree } = workingTreeSha(dir)
    assert.equal(typeof tree, 'string')
    writeFileSync(evidenceFileOf(dir), multiEvidenceText(tree))
    assertMultiBriefings(dir)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I59: 여럿인 기록의 안내는 같은 기록에서 artifacts만 뺀 것의 안내와 계약 이탈 줄과 moot 후보 줄 말고는 같다', () => {
  const dir = treeRepo()
  try {
    const { tree } = workingTreeSha(dir)
    writeFileSync(evidenceFileOf(dir), multiEvidenceText(tree))
    const multi = multiBriefings(dir)
    writeFileSync(evidenceFileOf(dir), multiEvidenceText(tree, { artifacts: false }))
    const single = multiBriefings(dir)
    const body = (text) => text.split('\n').filter((l) => !l.startsWith('  logic — ') && !l.startsWith('  integration-design — ')).join('\n')
    for (const stepId of Object.keys(multi)) assert.equal(body(multi[stepId]), body(single[stepId]), stepId)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I60: 기록 명령이 여러 원본으로 적은 파일을 손대지 않고 안내에 넣어도 같은 줄이 나온다', () => {
  const dir = treeRepo()
  try {
    const calls = [
      ['unit-green', 'test.unit.result', 'passed', '단위 통과', 'u'],
      ['final-verification', 'test.final.result', 'passed', '최종 통과', 'f'],
      ['logic', 'contract-deviation', 'recorded', '반환 모양을 배열로 택함', 'd'],
      ['integration-design', 'changed-files', 'recorded', '바뀐 파일', 'c'],
    ]
    for (const [step, kind, status, summary, stem] of calls) {
      const paths = [1, 2].map((n) => `.harness/runs/r1/${stem}${n}.md`)
      const r = recordAt(dir, 'r1', 'change', step, kind, status, '--summary', summary, ...withArtifacts(...paths))
      assert.equal(r.status, 0, r.stdout + r.stderr)
    }
    const records = parseYaml(readFileSync(evidenceFileOf(dir), 'utf8'))
    assert.equal(records.length, 4)
    for (const record of records) assert.deepEqual(record.artifacts?.length, 2, JSON.stringify(record))
    assertMultiBriefings(dir)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

const RERUN_NOTE = `${' '.repeat(13)}--artifact는 돌린 명령마다 한 번씩 준다 — 경로는 도구가 알린 「원본:」 줄에서 읽는다. 같은 이름이 이미 있으면 번호가 붙어 달라진다`
const RECORD_HOW = '적는 법    npm run record -- change final-verification <kind> <status> --summary "<한 줄>" '

const shQuote = (v) => (/^[\w@%+=:,./-]+$/.test(v) ? v : `'${v.replaceAll("'", `'\\''`)}'`)
/** 안내가 찍은 줄의 인자 부분을 셸이 푸는 그대로 넘겨 돌린다. */
const runPrinted = (cli, argText) =>
  spawnSync('sh', ['-c', `${shQuote(process.execPath)} ${shQuote(cli)} ${argText}`], { cwd: root, encoding: 'utf8', env: CLI_ENV })

function finalVerification(dir) {
  const r = spawnSync(process.execPath,
    [join(root, 'tooling/briefing/cli.mjs'), 'change', 'final-verification', '--profile', execProfile(dir), '--run', 'r1'],
    { cwd: root, encoding: 'utf8', env: CLI_ENV })
  assert.equal(r.status, 0, r.stdout + r.stderr)
  return r.stdout.split('\n')
}

test('I61: 계층 명령이 둘 이상이면 안내의 적는 법이 계층마다 도구가 알린 원본 경로를 찍고 그대로 치면 한 건에 모두 적힌다', () => {
  const dir = execFixture((d) => ({ ...execUnit(d), 'test.integration': { command: probeCommand(d, { label: 'i' }) } }))
  try {
    const lines = finalVerification(dir)
    const how = lines.filter((l) => l.includes('돌리는 법  '))
    assert.equal(how.length, 2, lines.join('\n'))
    const paths = how.map((l) => {
      const ran = runPrinted(EXEC_CLI, l.slice(l.indexOf('npm run exec -- ') + 'npm run exec -- '.length))
      assert.equal(ran.status, 0, ran.stdout + ran.stderr)
      return execArtifact(ran.stdout)
    })
    assert.deepEqual(paths, ['.harness/runs/r1/final-verification-unit.txt', '.harness/runs/r1/final-verification-integration.txt'])

    const at = lines.findIndex((l) => l.includes('적는 법    npm run record'))
    assert.notEqual(at, -1, lines.join('\n'))
    assert.equal(lines[at].trim(), `${RECORD_HOW}${withArtifacts(...paths).join(' ')} --profile ${shQuote(execProfile(dir))} --run r1`)
    assert.equal(lines[at + 1], RERUN_NOTE)

    const typed = lines[at].split('npm run record -- ')[1]
      .replace('"<한 줄>"', "'둘 통과'").replace('<kind>', 'test.final.result').replace('<status>', 'passed')
    const rec = runPrinted(join(root, 'tooling/briefing/record-cli.mjs'), typed)
    assert.equal(rec.status, 0, rec.stdout + rec.stderr)
    const records = parseYaml(readFileSync(evidenceFileOf(dir), 'utf8'))
    assert.equal(records.length, 1)
    assert.equal(records[0].artifact, paths[0])
    assert.deepEqual(records[0].artifacts, paths)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I61: 계층 명령이 하나뿐이면 적는 법은 --artifact <경로> 하나이고 더한 줄이 없다', () => {
  const dir = execFixture((d) => execUnit(d))
  try {
    const lines = finalVerification(dir)
    const how = lines.filter((l) => l.includes('적는 법    npm run record'))
    assert.equal(how.length, 1, lines.join('\n'))
    assert.equal(how[0].trim(), `${RECORD_HOW}--artifact <경로> --profile ${shQuote(execProfile(dir))} --run r1`)
    assert.equal(lines.includes(RERUN_NOTE), false)
    assert.equal(lines.some((l) => l.includes('돌린 명령마다')), false)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I62: 최종 검증을 다시 돌릴 때 안내는 이미 있는 원본의 이름을 찍지 않고 자리표를 낸다', () => {
  const dir = execFixture((d) => ({ ...execUnit(d), 'test.integration': { command: probeCommand(d, { label: 'i' }) } }))
  try {
    const first = finalVerification(dir).find((l) => l.includes('적는 법    npm run record'))
    assert.ok(first.includes('--artifact .harness/runs/r1/final-verification-unit.txt'), first)
    mkdirSync(join(dir, '.harness/runs/r1'), { recursive: true })
    writeFileSync(join(dir, '.harness/runs/r1/final-verification-unit.txt'), 'x')
    const again = finalVerification(dir).find((l) => l.includes('적는 법    npm run record'))
    assert.ok(again.includes('--artifact <unit 원본 경로> --artifact .harness/runs/r1/final-verification-integration.txt'), again)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

const staleMark = (redone, step) =>
  `⚠ 이 증거 뒤에 앞 단계가 다시 기록됐다 (${redone}) — 그 다시 하기 전의 것이라 무효일 수 있다. ${step} 단계를 다시 돌려 새로 적으면 이 줄이 사라진다 (ADR-0080)`
const staleTitle = (n) => `다시 돌려야 할 수 있는 단계  (${n}개)`
const STALE_RULE = '  다시 실행한 단계의 산출에 의존하는 하류 증거는 무효다 — 의존하지 않는 계층까지 다시 돌리지 않는다 (operations.md §1.4.1)'
const STALE_JUDGE = '  판정 단계다 — 이 묶음을 판정 역할에게 그대로 넘긴다'
const STALE_WORDS = ['다시 기록됐다', '다시 돌려야 할 수 있는 단계']
const UNIT_OK = '          ✓ 있다 — 단위 통과'
const FINAL_OK = '          ✓ 있다 — 최종 통과'
const TREE_ZERO = '0000000000000000000000000000000000000000'

const logicFiles = (summary) => ({ kind: 'changed-files', status: 'recorded', step: 'logic', summary })
const unitPassed = { kind: 'test.unit.result', status: 'passed', step: 'unit-green', summary: '단위 통과' }
const finalPassed = { kind: 'test.final.result', status: 'passed', step: 'final-verification', summary: '최종 통과' }
const REDO = [logicFiles('첫 구현'), unitPassed, finalPassed, logicFiles('다시 구현')]

function redoStep(dir, stepId, ...extra) {
  const r = stepAt(dir, root, 'change', stepId, ...extra)
  assert.equal(r.status, 0, r.stdout + r.stderr)
  assert.equal(r.stderr, '', stepId)
  return r.stdout
}

/** line을 찾지 못하면 단언 실패이고, 찾으면 그 줄에서 offset만큼 떨어진 줄을 돌려준다. */
function lineAt(stdout, line, offset = 1) {
  const lines = stdout.split('\n')
  const at = lines.indexOf(line)
  assert.notEqual(at, -1, stdout)
  return lines[at + offset]
}

test('I63: 앞 단계를 다시 한 뒤의 review 안내가 조건 아래 낡음 줄과 묶음을 내고 종료 코드와 증거 파일은 그대로다', () => {
  const dir = evidenceRepo({ records: REDO })
  try {
    const before = readFileSync(evidenceFileOf(dir))
    for (const extra of [[], ['--strict']]) {
      const out = redoStep(dir, 'review', ...extra)
      assert.deepEqual(
        blockFrom(out, staleTitle(2), 4),
        [staleTitle(2), '  unit-green · final-verification', STALE_RULE, STALE_JUDGE],
      )
      assert.equal(lineAt(out, staleTitle(2), -1), '')
      assert.match(lineAt(out, REVIEW_PASSED_GROUP), /^ {12}test\.final\.result — ⚠ tree가 없다/)
      assert.equal(lineAt(out, REVIEW_PASSED_GROUP, 2), `            test.unit.result — ${staleMark('logic', 'unit-green')}`)
      assert.equal(lineAt(out, REVIEW_PASSED_GROUP, 3), `            test.final.result — ${staleMark('logic', 'final-verification')}`)
    }
    assert.deepEqual(readFileSync(evidenceFileOf(dir)), before)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I64: expectAnyOf로 성립한 조건에도 낡음 줄이 붙고 판정 단계가 아니면 판정 줄이 없다', () => {
  const dir = evidenceRepo({ records: REDO })
  try {
    const out = redoStep(dir, 'ui-scaffold')
    const groupLine = '        · test.unit.result = passed (from: unit-green)  ✓'
    assert.equal(lineAt(out, groupLine), `            test.unit.result — ${staleMark('logic', 'unit-green')}`)
    assert.deepEqual(blockFrom(out, staleTitle(1), 3), [staleTitle(1), '  unit-green', STALE_RULE])
    assert.equal(out.split('\n').includes(STALE_JUDGE), false)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

const approved = { kind: 'approval-record', status: 'granted', step: 'specification' }
const NOT_STALE_CASES = {
  '같은 단계가 다시 적었다': [unitPassed, finalPassed, { ...finalPassed, summary: '최종 다시' }],
  '조건을 채운 기록이 다시 하기보다 뒤다': [...REDO, unitPassed, finalPassed],
  '다시 적은 것이 승인 기록뿐이다': [approved, unitPassed, finalPassed, approved],
  '앞 단계가 처음 적었다': [unitPassed, finalPassed, logicFiles('늦은 처음')],
  '증거 파일이 없다': null,
}

test('I65: 낡음이 아닌 경우의 review 안내에는 낡음 글자가 없고 종료 코드는 0이다', () => {
  for (const [name, records] of Object.entries(NOT_STALE_CASES)) {
    const dir = evidenceRepo({ records })
    try {
      const out = redoStep(dir, 'review')
      for (const word of STALE_WORDS) assert.equal(out.includes(word), false, `${name}: ${word}\n${out}`)
    } finally { rmSync(dir, { recursive: true, force: true }) }
  }
})

test('I66: 일부만 다시 돌렸으면 묶음에 남은 단계만 있고 다시 돌린 단계의 낡음 줄은 없다', () => {
  const dir = evidenceRepo({ records: [...REDO, unitPassed] })
  try {
    const out = redoStep(dir, 'review')
    assert.deepEqual(blockFrom(out, staleTitle(1), 4), [staleTitle(1), '  final-verification', STALE_RULE, STALE_JUDGE])
    assert.equal(out.includes(`test.unit.result — ${staleMark('logic', 'unit-green')}`), false)
    assert.equal(lineAt(out, REVIEW_PASSED_GROUP, 2), `            test.final.result — ${staleMark('logic · unit-green', 'final-verification')}`)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I67: 낡은 것이 없는 증거의 안내는 낡은 증거의 안내에서 묶음과 낡음 줄을 뺀 것과 바이트로 같다', () => {
  const dir = evidenceRepo({ records: REDO })
  try {
    const withStale = redoStep(dir, 'review').split('\n')
    const at = withStale.indexOf(staleTitle(2))
    assert.notEqual(at, -1)
    const marks = [
      `            test.unit.result — ${staleMark('logic', 'unit-green')}`,
      `            test.final.result — ${staleMark('logic', 'final-verification')}`,
    ]
    const stripped = withStale.filter((l, i) => !(i >= at - 1 && i <= at + 3) && !marks.includes(l))
    assert.equal(stripped.length, withStale.length - 7)

    const clean = [...REDO.slice(0, 3), { kind: 'review-findings', status: 'recorded', step: 'review', summary: '지적' }]
    writeFileSync(evidenceFileOf(dir), evidenceText(clean))
    assert.equal(redoStep(dir, 'review'), stripped.join('\n'))
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I68: 트리 대조 줄과 낡음 줄이 둘 다 해당하면 트리 줄이 먼저 연달아 나온다', () => {
  const dir = treeRepo()
  try {
    const text = evidenceText(REDO).replace('step: final-verification\n', `step: final-verification\n  tree: "${TREE_ZERO}"\n`)
    assert.ok(text.includes(TREE_ZERO))
    writeFileSync(evidenceFileOf(dir), text)
    const out = redoStep(dir, 'review')
    assert.match(lineAt(out, REVIEW_PASSED_GROUP), /^ {12}test\.final\.result — ⚠ 지금 작업 트리와 다른 트리에서 나왔다/)
    assert.equal(lineAt(out, REVIEW_PASSED_GROUP, 2), `            test.unit.result — ${staleMark('logic', 'unit-green')}`)
    assert.equal(lineAt(out, REVIEW_PASSED_GROUP, 3), `            test.final.result — ${staleMark('logic', 'final-verification')}`)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I69: 팩이 끼운 단계는 순서에 들어 낡음을 가리고 끼우지 않은 프로파일에서는 가리지 않는다', () => {
  const findings = (summary) => ({ kind: 'review-findings', status: 'recorded', step: 'accessibility', summary })
  const documented = { kind: 'changed-files', status: 'recorded', step: 'documentation', summary: '문서' }
  const check = (summary) => ({ kind: 'completeness-check', status: 'passed', step: 'requirements', summary })
  const impact = { kind: 'documentation-impact', status: 'required', step: 'specification', summary: '문서 필요' }
  const dir = evidenceRepo({ records: [findings('첫 점검'), documented, findings('다시 점검')] })
  try {
    writeFileSync(profileOf(dir), 'id: demo\nkind: repository\npacks: [ui]\n')
    const out = redoStep(dir, 'final-verification')
    const groupLine = '        · changed-files = recorded (from: documentation)  ✓'
    assert.equal(lineAt(out, groupLine), `            changed-files — ${staleMark('accessibility', 'documentation')}`)
    assert.deepEqual(blockFrom(out, staleTitle(1), 3), [staleTitle(1), '  documentation', STALE_RULE])

    writeFileSync(profileOf(dir), 'id: demo\nkind: repository\npacks: []\n')
    const plain = redoStep(dir, 'final-verification')
    for (const word of STALE_WORDS) assert.equal(plain.includes(word), false, word)

    writeFileSync(profileOf(dir), 'id: demo\nkind: repository\npacks: [ui]\n')
    writeFileSync(evidenceFileOf(dir), evidenceText([check('완결'), impact, check('다시 완결')]))
    const inserted = redoStep(dir, 'accessibility')
    assert.ok(
      inserted.split('\n').includes(`            documentation-impact — ${staleMark('requirements', 'specification')}`),
      inserted,
    )
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

const EXEMPT_TITLE = '해당 없음 승인 면제  (e2e 계층)'
const E2E_TITLE = `${APPROVAL_TITLE}  (e2e 계층)`
const E2E_MISSING = '  ⚠ 사람의 승인 기록이 없다 — e2e 계층의 해당 없음은 approval-record = granted가 있어야 판정을 통과한다'
const PASS_E2E = [
  PASS_TITLE,
  '  e2e 계층이 이 변경에 해당 없다고 판정됐다 (ADR-0038)',
  '  역할을 부르지 않고 증거도 남기지 않는다. 다음 단계로 간다.',
]
const PASS_MISSING = '  ⚠ 사람의 승인 기록이 없다 — 이 계층의 해당 없음은 approval-record = granted가 있어야 판정을 통과한다'
const EXEMPT_PATTERNS = ['docs/**', 'tooling/briefing/**']
const exemptLineOf = (count) =>
  `  ✓ 사람의 승인을 요구하지 않는다 — 바뀐 파일 ${count}개가 전부 프로파일이 선언한 경로 안이다 (ADR-0081)`
const exemptBlock = (count, { judge }) => [
  EXEMPT_TITLE,
  exemptLineOf(count),
  '  선언  e2eExemptPaths: docs/** · tooling/briefing/**   ←  .agent-harness/profile.yaml',
  '  작업 트리와 HEAD를 견준 것이다 — 선언 밖의 파일이나 프로파일을 고치면 승인이 필요해지고, 이미 커밋된 변경은 보지 못한다',
  ...(judge ? [DEVIATION_JUDGE] : []),
]
const refusalOf = (why) => `  e2e 계층의 승인을 면제하지 않았다 — ${why} (ADR-0081)`
const REFUSAL_AT = '  e2e 계층의 승인을 면제하지 않았다 — '
const CHANGES_ERROR = /^ {2}e2e 계층의 승인을 면제하지 않았다 — 작업 트리의 변경을 구하지 못했다: \S.* \(ADR-0081\)$/
const howToOf = (dir) => `    적는 법  npm run record -- change specification ${RECORD_TAIL}${selectorsOf(dir)}`
const e2eApproval = (dir) => [E2E_TITLE, E2E_MISSING, howToOf(dir)]
const E2E_ONLY_NA = [
  { kind: 'test.integration.applicability', status: 'applicable' },
  { kind: 'test.e2e.applicability', status: 'not-applicable' },
]
const INTEGRATION_ONLY = [{ kind: 'test.integration.applicability', status: 'applicable' }]
const recordNotice = (layer, dir) => [
  '',
  `알림: ${layer} 계층의 해당 없음은 사람의 승인 기록(approval-record = granted)이 있어야 판정을 통과한다 (ADR-0066).`,
  '  ⚠ 승인 기록이 아직 없다 — 사람에게 받아 적는다. 역할이 만들지 않는다',
  `  적는 법  npm run record -- change specification ${RECORD_TAIL}${selectorsOf(dir)}`,
]
const RECORD_GRANTED = '  ✓ 승인 기록이 있다 (approval-record = granted) — 이 판정에 대한 승인인지는 그 원본 파일로 확인한다'
const recordExempt = (count) => [
  '',
  `알림: e2e 계층의 해당 없음에 사람의 승인을 요구하지 않는다 — 바뀐 파일 ${count}개가 전부 프로파일이 선언한 경로 안이다 (ADR-0081).`,
  '  작업 트리와 HEAD를 견준 것이다 — 선언 밖의 파일이나 프로파일을 고치면 승인이 필요해진다. 판정 단계의 안내가 다시 대조한다',
]

/**
 * @param {{records?: object[], kind?: string, patterns?: string[]|null, ignoreProfile?: boolean, repo?: boolean, sub?: string}} options
 * @returns {{top: string, dir: string}} top은 저장소 뿌리, dir은 프로파일과 증거가 있는 폴더
 */
function exemptRepo({ records = E2E_ONLY_NA, kind = 'repository', patterns = EXEMPT_PATTERNS, ignoreProfile = false, repo = true, sub = '' } = {}) {
  const top = realpathSync(mkdtempSync(join(tmpdir(), 'harness-e2e-exempt-')))
  const dir = sub ? join(top, sub) : top
  mkdirSync(join(dir, '.agent-harness'), { recursive: true })
  mkdirSync(join(dir, '.harness/runs/r1'), { recursive: true })
  mkdirSync(join(top, 'docs'))
  mkdirSync(join(top, 'src'))
  const declared = patterns ? `e2eExemptPaths: [${patterns.map((p) => JSON.stringify(p)).join(', ')}]\n` : ''
  writeFileSync(profileOf(dir), `id: demo\nkind: ${kind}\npacks: []\n${declared}`)
  writeFileSync(join(top, '.gitignore'), `.harness/\n${ignoreProfile ? '.agent-harness/\n' : ''}`)
  writeFileSync(join(top, 'docs/a.md'), 'a\n')
  writeFileSync(join(top, 'src/a.js'), 'a\n')
  writeFileSync(evidenceFileOf(dir), evidenceText(records))
  if (repo) {
    git(top, 'init', '-q')
    git(top, 'add', '-A')
    git(top, 'commit', '-q', '-m', 'init')
  }
  return { top, dir }
}

function changeInside(top) {
  writeFileSync(join(top, 'docs/a.md'), 'changed\n')
  mkdirSync(join(top, 'tooling/briefing'), { recursive: true })
  writeFileSync(join(top, 'tooling/briefing/n.mjs'), 'new\n')
}

function changeOutside(top) {
  writeFileSync(join(top, 'src/a.js'), 'changed\n')
  mkdirSync(join(top, 'newdir'), { recursive: true })
  writeFileSync(join(top, 'newdir/b.js'), 'new\n')
}

function briefAt(dir, flow, stepId, ...extra) {
  const r = stepAt(dir, root, flow, stepId, ...extra)
  assert.equal(r.status, 0, r.stdout + r.stderr)
  return r.stdout
}

const recordApplicability = (dir, layer, ...extra) =>
  recordAt(dir, 'r1', 'change', 'specification', `test.${layer}.applicability`, 'not-applicable',
    '--summary', '판정', '--artifact', 'x.md', ...extra)

/** 표준 출력이 lines로 끝나는지. 아니면 단언 실패다. */
function assertEndsWith(stdout, lines) {
  const tail = stdout.split('\n').slice(-(lines.length + 1))
  assert.deepEqual(tail, [...lines, ''], stdout)
}

test('I70: 선언 안만 고친 review 안내는 승인 묶음 대신 면제 묶음 다섯 줄을 내고 specification은 넘김 줄 없이 네 줄이다', () => {
  const { top, dir } = exemptRepo()
  try {
    changeInside(top)
    const review = briefAt(dir, 'change', 'review')
    assert.equal(review.includes(APPROVAL_TITLE), false, review)
    assert.deepEqual(blockFrom(review, EXEMPT_TITLE, 5), exemptBlock(2, { judge: true }))
    assert.equal(lineAt(review, EXEMPT_TITLE, -1), '')

    const spec = briefAt(dir, 'change', 'specification')
    assert.equal(spec.includes(APPROVAL_TITLE), false, spec)
    assert.deepEqual(blockFrom(spec, EXEMPT_TITLE, 4), exemptBlock(2, { judge: false }))
    assert.equal(spec.split('\n').includes(DEVIATION_JUDGE), false, spec)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I71: 선언 안만 고쳤으면 넘어가는 e2e 단계마다 면제 묶음 뒤에 승인 줄 대신 면제 줄을 내고 증거 파일과 종료 코드는 그대로다', () => {
  const { top, dir } = exemptRepo()
  try {
    changeInside(top)
    const before = readFileSync(evidenceFileOf(dir))
    const outputs = {}
    for (const stepId of ['e2e-design', 'e2e-red', 'e2e-implementation', 'e2e-green']) {
      const plain = stepAt(dir, root, 'change', stepId)
      const strict = stepAt(dir, root, 'change', stepId, '--strict')
      assert.equal(strict.status, plain.status, stepId)
      assert.equal(plain.status, 0, plain.stdout + plain.stderr)
      outputs[stepId] = plain.stdout
    }
    assert.deepEqual(readFileSync(evidenceFileOf(dir)), before)
    for (const [stepId, out] of Object.entries(outputs)) {
      assert.deepEqual(blockFrom(out, PASS_TITLE, 4), [...PASS_E2E, exemptLineOf(2)], stepId)
      assert.equal(out.includes('사람의 승인 기록'), false, `${stepId}\n${out}`)
      assert.deepEqual(blockFrom(out, EXEMPT_TITLE, 4), exemptBlock(2, { judge: false }), stepId)
      assert.equal(out.split('\n').includes(DEVIATION_JUDGE), false, stepId)
      assert.ok(out.indexOf(EXEMPT_TITLE) < out.indexOf(PASS_TITLE), `${stepId}\n${out}`)
    }
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I72: 선언 밖 파일을 고치면 승인 묶음이 지금의 세 줄에 까닭 한 줄을 더하고 그 줄을 뺀 출력이 선언 없는 출력과 같다', () => {
  const { top, dir } = exemptRepo()
  try {
    changeInside(top)
    changeOutside(top)
    const why = refusalOf('선언 밖의 파일이 바뀌었다: newdir/b.js · src/a.js')
    const steps = ['review', 'specification', 'e2e-design']
    const declared = Object.fromEntries(steps.map((stepId) => [stepId, briefAt(dir, 'change', stepId)]))

    writeFileSync(profileOf(dir), 'id: demo\nkind: repository\npacks: []\n')
    git(top, 'commit', '-q', '-m', 'undeclare', '--', '.agent-harness/profile.yaml')
    for (const stepId of steps) {
      const plain = briefAt(dir, 'change', stepId)
      const stripped = declared[stepId].split('\n').filter((l) => l !== why).join('\n')
      assert.equal(stripped, plain, stepId)
    }

    for (const stepId of ['review', 'specification']) {
      const out = declared[stepId]
      assert.deepEqual(blockFrom(out, E2E_TITLE, 4), [...e2eApproval(dir), why], stepId)
      assert.equal(out.includes(EXEMPT_TITLE), false, out)
    }
    const pass = declared['e2e-design']
    assert.deepEqual(blockFrom(pass, PASS_TITLE, 6), [...PASS_E2E, PASS_MISSING, howToOf(dir), why])
    assert.equal(pass.includes(EXEMPT_TITLE), false, pass)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I73: 선언 안만 고쳐도 프로파일에 주석 한 줄을 더하면 까닭이 「프로파일이 바뀌었다」다', () => {
  for (const patterns of [EXEMPT_PATTERNS, [...EXEMPT_PATTERNS, '.agent-harness/**']]) {
    const { top, dir } = exemptRepo({ patterns })
    try {
      changeInside(top)
      writeFileSync(profileOf(dir), `${readFileSync(profileOf(dir), 'utf8')}# 주석\n`)
      const out = briefAt(dir, 'change', 'review')
      assert.deepEqual(blockFrom(out, E2E_TITLE, 4),
        [...e2eApproval(dir), refusalOf('프로파일이 바뀌었다: .agent-harness/profile.yaml')], patterns.join(' '))
      assert.equal(out.includes(EXEMPT_TITLE), false, out)
    } finally { rmSync(dir, { recursive: true, force: true }) }
  }
})

test('I73: 프로파일이 무시돼 커밋되지 않은 저장소에서는 까닭이 「프로파일이 HEAD에 없다」다', () => {
  const { top, dir } = exemptRepo({ ignoreProfile: true })
  try {
    changeInside(top)
    const out = briefAt(dir, 'change', 'review')
    assert.deepEqual(blockFrom(out, E2E_TITLE, 4),
      [...e2eApproval(dir), refusalOf('프로파일이 HEAD에 없다: .agent-harness/profile.yaml')])
    assert.equal(out.includes(EXEMPT_TITLE), false, out)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I74: git 저장소가 아니면 까닭이 「작업 트리의 변경을 구하지 못했다: 」와 이유이고 승인 묶음의 세 줄과 종료 코드 0은 그대로다', () => {
  const { top, dir } = exemptRepo({ repo: false })
  try {
    changeInside(top)
    const out = briefAt(dir, 'change', 'review')
    const block = blockFrom(out, E2E_TITLE, 4)
    assert.deepEqual(block.slice(0, 3), e2eApproval(dir))
    assert.match(block[3], CHANGES_ERROR)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I74: 깨끗한 작업 트리에서는 까닭이 「바뀐 파일이 없다」다', () => {
  const { dir } = exemptRepo()
  try {
    const out = briefAt(dir, 'change', 'review')
    const block = blockFrom(out, E2E_TITLE, 4)
    assert.deepEqual(block.slice(0, 3), e2eApproval(dir))
    assert.equal(block[3], refusalOf('바뀐 파일이 없다 — 이미 커밋된 변경은 대조하지 못한다'))
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I74: 저장소의 하위 폴더에 프로파일과 증거를 두면 까닭이 「저장소 최상위가 아니다」다', () => {
  const { top, dir } = exemptRepo({ sub: 'pkg' })
  try {
    changeInside(top)
    const out = briefAt(dir, 'change', 'review')
    const block = blockFrom(out, E2E_TITLE, 4)
    assert.deepEqual(block.slice(0, 3), e2eApproval(dir))
    assert.equal(block[3], refusalOf('증거를 찾는 폴더가 저장소 최상위가 아니다 — 폴더 밖의 변경을 보지 못한다'))
  } finally { rmSync(top, { recursive: true, force: true }) }
})

test('I75: kind가 repository가 아닌 프로파일의 선언으로는 면제 묶음도 까닭 줄도 없고 승인 묶음이 지금의 세 줄이다', () => {
  const { top, dir } = exemptRepo({ kind: 'domain' })
  try {
    changeInside(top)
    const out = briefAt(dir, 'change', 'review')
    assert.deepEqual(blockFrom(out, E2E_TITLE, 3), e2eApproval(dir))
    assert.equal(out.split('\n').some((l) => l.startsWith(REFUSAL_AT)), false, out)
    assert.equal(out.includes(EXEMPT_TITLE), false, out)
    assert.equal(out.includes('ADR-0081'), false, out)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I76: 선언이 없는 프로파일의 안내는 깨끗한 저장소 · 고친 저장소 · git이 아닌 폴더에서 표준 출력과 종료 코드가 같다', () => {
  const evidenceSets = {
    'E2E만 해당 없음': E2E_ONLY_NA,
    '둘 다 해당 없음': NOT_APPLICABLE_BOTH,
    '둘 다 해당 없음 + 승인': [...NOT_APPLICABLE_BOTH, GRANTED],
  }
  const steps = ['specification', 'e2e-design', 'review', 'documentation', 'final-verification']
  for (const [name, records] of Object.entries(evidenceSets)) {
    const { top, dir } = exemptRepo({ records, patterns: null })
    try {
      const run = () => steps.map((stepId) => {
        const r = stepAt(dir, root, 'change', stepId)
        return { stepId, status: r.status, stdout: r.stdout }
      })
      const clean = run()
      for (const { stepId, stdout } of clean) {
        assert.equal(stdout.includes('ADR-0081'), false, `${name} · ${stepId}\n${stdout}`)
        assert.equal(stdout.includes('면제'), false, `${name} · ${stepId}\n${stdout}`)
      }
      writeFileSync(join(top, 'src/a.js'), 'changed\n')
      writeFileSync(join(top, 'src/new.js'), 'new\n')
      assert.deepEqual(run(), clean, `${name}: 고친 저장소`)
      git(top, 'checkout', '-q', '--', '.')
      git(top, 'clean', '-q', '-fd')
      rmSync(join(top, '.git'), { recursive: true, force: true })
      assert.deepEqual(run(), clean, `${name}: git이 아닌 폴더`)
    } finally { rmSync(dir, { recursive: true, force: true }) }
  }
})

test('I77: 선언이 없는 프로파일로 통합 · E2E의 해당 없음이 아닌 것을 적은 표준 출력은 적었다 줄과 레코드 블록뿐이다', () => {
  const dir = evidenceRepo({ records: null })
  try {
    const calls = [
      ['change', 'unit-red', 'test.unit.result', 'failed'],
      ['change', 'specification', 'test.ui.applicability', 'not-applicable'],
      ['change', 'specification', 'test.e2e.applicability', 'applicable'],
      ['change', 'specification', 'approval-record', 'granted'],
    ]
    for (const [n, call] of calls.entries()) {
      const file = evidenceFileOf(dir)
      const before = existsSync(file) ? readFileSync(file, 'utf8') : ''
      const r = recordAt(dir, 'r1', ...call, '--summary', '확인', '--artifact', 'x.md')
      assert.equal(r.status, 0, r.stdout + r.stderr)
      const added = readFileSync(file, 'utf8').slice(before.length)
      assert.equal(r.stdout, `적었다 — .harness/runs/r1/evidence.yaml  (${n + 1}번째)\n${added}`, call.join(' '))
    }
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I78: 통합 계층의 해당 없음을 적으면 선언 유무와 무관하게 지금의 줄 뒤에 승인 알림 네 줄이 붙고 종료 코드는 0이다', () => {
  const declared = exemptRepo({ records: INTEGRATION_ONLY })
  const plain = evidenceRepo({ records: null })
  try {
    for (const dir of [declared.dir, plain]) {
      const file = evidenceFileOf(dir)
      const before = existsSync(file) ? readFileSync(file, 'utf8') : ''
      const count = before === '' ? 1 : parseYaml(before).length + 1
      const r = recordApplicability(dir, 'integration')
      assert.equal(r.status, 0, r.stdout + r.stderr)
      const added = readFileSync(file, 'utf8').slice(before.length)
      assert.equal(r.stdout,
        `적었다 — .harness/runs/r1/evidence.yaml  (${count}번째)\n${added}${recordNotice('integration', dir).join('\n')}\n`)
    }
  } finally {
    rmSync(declared.dir, { recursive: true, force: true })
    rmSync(plain, { recursive: true, force: true })
  }
})

test('I78: 기록 명령의 적는 법이 같은 실행의 specification 안내가 낸 적는 법과 같고 승인 뒤에는 ✓ 한 줄이다', () => {
  const dir = evidenceRepo({ records: null })
  try {
    const first = recordApplicability(dir, 'integration')
    assert.equal(first.status, 0, first.stdout + first.stderr)
    const howTo = (out) => out.split('\n').map((l) => l.trimStart()).find((l) => l.startsWith('적는 법  npm run record'))
    const fromRecord = howTo(first.stdout)
    assert.ok(fromRecord, first.stdout)
    assert.equal(fromRecord, howTo(briefAt(dir, 'change', 'specification')))

    const granted = recordAt(dir, 'r1', 'change', 'specification', 'approval-record', 'granted',
      '--summary', '승인', '--artifact', 'x.md')
    assert.equal(granted.status, 0, granted.stdout + granted.stderr)
    const again = recordApplicability(dir, 'integration')
    assert.equal(again.status, 0, again.stdout + again.stderr)
    assertEndsWith(again.stdout, [
      '',
      '알림: integration 계층의 해당 없음은 사람의 승인 기록(approval-record = granted)이 있어야 판정을 통과한다 (ADR-0066).',
      RECORD_GRANTED,
    ])
    assert.equal(again.stdout.includes('승인 기록이 아직 없다'), false, again.stdout)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I78: --dry-run도 같은 알림을 내고 증거 파일을 만들지 않으며 거절되는 호출에는 알림이 없다', () => {
  const dir = evidenceRepo({ records: null })
  try {
    const refused = recordAt(dir, 'r1', 'change', 'specification', 'test.integration.applicability', 'not-applicable',
      '--summary', '판정')
    assert.equal(refused.status, 1, refused.stdout + refused.stderr)
    assert.equal(refused.stdout.includes('알림'), false, refused.stdout)
    assert.equal(existsSync(evidenceFileOf(dir)), false)

    const dry = recordApplicability(dir, 'integration', '--dry-run')
    assert.equal(dry.status, 0, dry.stdout + dry.stderr)
    assert.equal(existsSync(evidenceFileOf(dir)), false)
    assertEndsWith(dry.stdout, recordNotice('integration', dir))
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I79: 선언이 없는 프로파일로 E2E의 해당 없음을 적으면 알림의 계층이 e2e이고 까닭 줄이 없다', () => {
  const dir = evidenceRepo({ records: null })
  try {
    const r = recordApplicability(dir, 'e2e')
    assert.equal(r.status, 0, r.stdout + r.stderr)
    assertEndsWith(r.stdout, recordNotice('e2e', dir))
    assert.equal(r.stdout.includes('ADR-0081'), false, r.stdout)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I80: 선언 안만 고친 저장소에서 E2E의 해당 없음을 적으면 면제 두 줄로 끝나고 증거에는 면제가 적히지 않는다', () => {
  const { top, dir } = exemptRepo({ records: INTEGRATION_ONLY })
  try {
    changeInside(top)
    const r = recordApplicability(dir, 'e2e')
    assert.equal(r.status, 0, r.stdout + r.stderr)
    const last = parseYaml(readFileSync(evidenceFileOf(dir), 'utf8')).at(-1)
    assert.deepEqual(Object.keys(last), ['kind', 'status', 'step', 'workflow', 'summary', 'artifact', 'producedBy'])
    assertEndsWith(r.stdout, recordExempt(2))
    assert.equal(r.stdout.includes('approval-record'), false, r.stdout)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I81: 선언 밖 파일을 고친 저장소에서 E2E의 해당 없음을 적으면 승인 알림 뒤에 까닭 줄이 오고 종료 코드는 0이다', () => {
  const { top, dir } = exemptRepo({ records: INTEGRATION_ONLY })
  try {
    changeInside(top)
    writeFileSync(join(top, 'src/a.js'), 'changed\n')
    const r = recordApplicability(dir, 'e2e')
    assert.equal(r.status, 0, r.stdout + r.stderr)
    assertEndsWith(r.stdout, [...recordNotice('e2e', dir), refusalOf('선언 밖의 파일이 바뀌었다: src/a.js')])
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I81: git 저장소가 아닌 폴더에서 E2E의 해당 없음을 적어도 종료 코드 0이고 까닭이 변경을 구하지 못했다는 것이다', () => {
  const { top, dir } = exemptRepo({ records: INTEGRATION_ONLY, repo: false })
  try {
    changeInside(top)
    const r = recordApplicability(dir, 'e2e')
    assert.equal(r.status, 0, r.stdout + r.stderr)
    const lines = r.stdout.split('\n')
    assert.equal(lines.at(-1), '', r.stdout)
    assert.deepEqual(lines.slice(-6, -2), recordNotice('e2e', dir), r.stdout)
    assert.match(lines.at(-2), CHANGES_ERROR)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I82: 기록할 때 면제였던 판정도 뒤에 선언 밖 파일을 고치면 review 안내가 승인 묶음과 까닭 줄을 낸다', () => {
  const { top, dir } = exemptRepo({ records: INTEGRATION_ONLY })
  try {
    changeInside(top)
    const recorded = recordApplicability(dir, 'e2e')
    assert.equal(recorded.status, 0, recorded.stdout + recorded.stderr)
    assertEndsWith(recorded.stdout, recordExempt(2))

    const exempt = briefAt(dir, 'change', 'review')
    assert.deepEqual(blockFrom(exempt, EXEMPT_TITLE, 5), exemptBlock(2, { judge: true }))
    assert.equal(exempt.includes(APPROVAL_TITLE), false, exempt)

    writeFileSync(join(top, 'src/a.js'), 'changed\n')
    const after = briefAt(dir, 'change', 'review')
    assert.deepEqual(blockFrom(after, E2E_TITLE, 4),
      [...e2eApproval(dir), refusalOf('선언 밖의 파일이 바뀌었다: src/a.js')])
    assert.equal(after.includes(EXEMPT_TITLE), false, after)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I83: change-light review는 승인 묶음을 integration 계층으로 좁히고 그 뒤에 면제 묶음을 내며 전이 조건 줄은 그대로다', () => {
  const { top, dir } = exemptRepo({ records: NOT_APPLICABLE_BOTH.map((r) => ({ ...r, workflow: 'change-light' })) })
  try {
    changeInside(top)
    const out = briefAt(dir, 'change-light', 'review')
    const lines = out.split('\n')
    const title = `${APPROVAL_TITLE}  (integration 계층)`
    assert.deepEqual(blockFrom(out, title, 2), [
      title,
      '  ⚠ 사람의 승인 기록이 없다 — integration 계층의 해당 없음은 approval-record = granted가 있어야 판정을 통과한다',
    ])
    assert.deepEqual(blockFrom(out, EXEMPT_TITLE, 5), exemptBlock(2, { judge: true }))
    assert.ok(lines.indexOf(title) < lines.indexOf(EXEMPT_TITLE), out)
    assert.equal(lineAt(out, '  expect  approval-record = granted  (from: specification)'), '          ⚠ 없다')
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I84: bugfix의 넘어가는 e2e-red와 bugfix · review 흐름의 review 안내가 면제를 말한다', () => {
  const { top, dir } = exemptRepo({ records: E2E_ONLY_NA.map((r) => ({ ...r, workflow: 'bugfix' })) })
  try {
    changeInside(top)
    const red = briefAt(dir, 'bugfix', 'e2e-red')
    assert.deepEqual(blockFrom(red, PASS_TITLE, 4), [...PASS_E2E, exemptLineOf(2)])
    assert.equal(red.includes('사람의 승인 기록'), false, red)
    assert.deepEqual(blockFrom(briefAt(dir, 'bugfix', 'review'), EXEMPT_TITLE, 5), exemptBlock(2, { judge: true }))

    writeFileSync(evidenceFileOf(dir), evidenceText(E2E_ONLY_NA.map((r) => ({ ...r, workflow: 'review', step: 'e2e' }))))
    const review = briefAt(dir, 'review', 'review')
    assert.deepEqual(blockFrom(review, EXEMPT_TITLE, 5), exemptBlock(2, { judge: true }))
    assert.equal(review.includes(APPROVAL_TITLE), false, review)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I85: 소비 저장소가 받는 계약 고정 · 판정 역할 문서에 E2E 계층의 질문과 면제 묶음 문장이 있다', () => {
  const { dir, r } = generateInto('harness-e2e-exempt-roles-')
  try {
    assert.equal(r.status, 0, r.stderr)
    const spec = readFileSync(join(dir, '.claude/agents/spec.md'), 'utf8')
    assert.match(spec, sentence('**E2E 계층은 아래 가운데 하나라도 참이면 해당 있음입니다** (ADR-0081).'))
    assert.match(spec, /e2eExemptPaths/)
    const review = readFileSync(join(dir, '.claude/agents/review.md'), 'utf8')
    assert.match(review, sentence('안내가 「해당 없음 승인 면제」 묶음을 넘겼으면 그대로 믿지 않고 둘을 봅니다 (ADR-0081).'))
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I86: 소비 저장소가 받는 계약 고정 역할 문서에 다시 고정할 때의 문장이, 테스트 작성 역할 문서에 돌려 볼 수 있다는 문장이 있다', () => {
  const { dir, r } = generateInto('harness-refreeze-roles-')
  try {
    assert.equal(r.status, 0, r.stderr)
    const spec = readFileSync(join(dir, '.claude/agents/spec.md'), 'utf8')
    assert.match(spec, sentence('**테스트 계획에 이미 있는 코드의 출력을 옮겨 적을 때는 지금 코드를 돌려 본 것을 적습니다.**'))
    assert.match(spec, sentence('**어느 테스트가 껍데기에서 실패하고 어느 것이 통과하는지의 예상은 계약의 고정 내용이 아닙니다.**'))
    assert.match(spec, sentence('되돌아와 계약을 고칠 때는 고친 곳만 보고 끝내지 않습니다.'))
    assert.match(spec, /^## 다시 고정할 때$/m)
    const tester = readFileSync(join(dir, '.claude/agents/tester.md'), 'utf8')
    assert.match(tester, sentence('**자기가 쓴 테스트가 읽히고 도는지, 계약과 맞는지 보려고 돌려 볼 수 있습니다.**'))
    assert.match(tester, sentence('돌려 본 결과가 계약에 적힌 실패 · 통과 예상과 다르면, 계약의 고정 내용(규칙 · 입출력)과 어긋날 때만 되돌릴 까닭입니다.'))
    assert.doesNotMatch(tester, /테스트를\s+실행하지\s+않습니다/)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

const MOOT_TITLE_TEXT = 'moot의 근거로 지목할 수 있는 앞 단계'
const MOOT_TITLE = (n) => `${MOOT_TITLE_TEXT}  (${n}개)`
const MOOT_DESC = '  모든 테스트가 첫 실행부터 통과하면 moot의 근거로 이 가운데 통과를 만든 것을 지목한다 — 고르는 것은 역할이고, 이 목록은 판정이 아니다 (ADR-0012)'
const MOOT_NONE_TEXT = '지목할 앞 단계가 없다'
const MOOT_NONE = '지목할 앞 단계가 없다 — 첫 실행부터 통과하면 moot가 성립하지 않는다 (ADR-0012)'
const MOOT_LINE = (step, summary, position, artifact) => `  ${step} — ${summary}  (증거 파일 #${position} · 원본 ${artifact})`
const mootCf = (step, summary, artifact, workflow) => ({ kind: 'changed-files', status: 'recorded', step, summary, artifact, ...(workflow ? { workflow } : {}) })
const MOOT_EVIDENCE = [
  mootCf('logic', '첫 로직', '.harness/runs/r1/logic-1.md'),
  mootCf('ui-implementation', '화면 배선', '.harness/runs/r1/ui-impl.md'),
  mootCf('integration-design', '통합 테스트', '.harness/runs/r1/int-design.md'),
  mootCf('integration-implementation', '통합 구현', '.harness/runs/r1/int-impl.md'),
  mootCf('logic', '로직 다시', '.harness/runs/r1/logic-2.md'),
  mootCf('e2e-design', 'E2E 테스트', '.harness/runs/r1/e2e-design.md'),
]
const MOOT_LOGIC = MOOT_LINE('logic', '로직 다시', 5, '.harness/runs/r1/logic-2.md')
const MOOT_UI = MOOT_LINE('ui-implementation', '화면 배선', 2, '.harness/runs/r1/ui-impl.md')
const MOOT_INT_DESIGN = MOOT_LINE('integration-design', '통합 테스트', 3, '.harness/runs/r1/int-design.md')
const MOOT_INT_IMPL = MOOT_LINE('integration-implementation', '통합 구현', 4, '.harness/runs/r1/int-impl.md')
const MOOT_E2E_DESIGN = MOOT_LINE('e2e-design', 'E2E 테스트', 6, '.harness/runs/r1/e2e-design.md')

test('I87: 증거를 대조한 change integration-red 안내가 moot 후보 묶음을 「적는 법」 뒤 · 「내는 토큰」 앞에 내고 종료 코드와 증거 파일은 그대로다', () => {
  const dir = evidenceRepo({ records: MOOT_EVIDENCE })
  try {
    const before = readFileSync(evidenceFileOf(dir), 'utf8')
    for (const extra of [[], ['--strict']]) {
      const r = stepAt(dir, root, 'change', 'integration-red', ...extra)
      assert.equal(r.status, 0, `${extra}\n${r.stdout}${r.stderr}`)
      assert.equal(r.stderr, '')
      assert.deepEqual(blockFrom(r.stdout, MOOT_TITLE(3), 5), [MOOT_TITLE(3), MOOT_DESC, MOOT_LOGIC, MOOT_UI, MOOT_INT_DESIGN])
      const lines = r.stdout.split('\n')
      const at = lines.indexOf(MOOT_TITLE(3))
      assert.equal(lines[at - 1], '')
      assert.equal(lines[at - 3], `  적는 법    npm run record -- change integration-red <kind> <status> --summary "<한 줄>" --artifact <경로>${selectorsOf(dir)}`)
      assert.equal(lines[at - 2], RECORD_NEXT_HINT_LINE)
      assert.equal(lines[at + 5], '')
      assert.equal(lines[at + 6], '내는 토큰')
      assert.equal(readFileSync(evidenceFileOf(dir), 'utf8'), before)
    }
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I88: change e2e-red 안내는 앞 단계 다섯을 흐름 순서로 낸다', () => {
  const dir = evidenceRepo({ records: MOOT_EVIDENCE })
  try {
    const r = stepAt(dir, root, 'change', 'e2e-red')
    assert.equal(r.status, 0, r.stdout + r.stderr)
    assert.deepEqual(blockFrom(r.stdout, MOOT_TITLE(5), 7),
      [MOOT_TITLE(5), MOOT_DESC, MOOT_LOGIC, MOOT_UI, MOOT_INT_DESIGN, MOOT_INT_IMPL, MOOT_E2E_DESIGN])
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I89: bugfix integration-red 안내는 그 흐름의 앞 단계 기록을 순서대로 낸다', () => {
  const dir = evidenceRepo({
    records: [
      mootCf('logic-fix', '고침', '.harness/runs/r1/fix.md', 'bugfix'),
      mootCf('integration-reproduction', '재현 테스트', '.harness/runs/r1/repro.md', 'bugfix'),
    ],
  })
  try {
    const r = stepAt(dir, root, 'bugfix', 'integration-red')
    assert.equal(r.status, 0, r.stdout + r.stderr)
    assert.deepEqual(blockFrom(r.stdout, MOOT_TITLE(2), 4), [
      MOOT_TITLE(2),
      MOOT_DESC,
      MOOT_LINE('logic-fix', '고침', 1, '.harness/runs/r1/fix.md'),
      MOOT_LINE('integration-reproduction', '재현 테스트', 2, '.harness/runs/r1/repro.md'),
    ])
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I90: 증거 파일 안의 순번은 모양이 틀린 항목도 센다', () => {
  const dir = evidenceRepo({ records: [] })
  try {
    const broken = ['- kind: changed-files', '  step: logic', '  workflow: change', '  summary: "상태 없음"', ''].join('\n')
    writeFileSync(evidenceFileOf(dir), broken + evidenceText([mootCf('logic', '로직', '.harness/runs/r1/logic.md')]))
    const r = stepAt(dir, root, 'change', 'integration-red')
    assert.equal(r.status, 0, r.stdout + r.stderr)
    assert.ok(r.stdout.split('\n').includes(MOOT_LINE('logic', '로직', 2, '.harness/runs/r1/logic.md')), r.stdout)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I91: 지목할 앞 단계가 없으면 묶음 없이 한 줄만 나오고 종료 코드는 0이다', () => {
  const applicable = (kind) => ({ kind, status: 'applicable', step: 'specification' })
  const cases = [
    ['integration-red', [applicable('test.integration.applicability')]],
    ['e2e-red', [applicable('test.e2e.applicability')]],
    ['integration-red', [
      mootCf('integration-red', '자기', '.harness/runs/r1/a.md'),
      mootCf('integration-implementation', '뒤', '.harness/runs/r1/b.md'),
      mootCf('e2e-design', '더 뒤', '.harness/runs/r1/c.md'),
    ]],
  ]
  for (const [stepId, records] of cases) {
    const dir = evidenceRepo({ records })
    try {
      for (const extra of [[], ['--strict']]) {
        const r = stepAt(dir, root, 'change', stepId, ...extra)
        assert.equal(r.status, 0, `${stepId} ${extra}\n${r.stdout}${r.stderr}`)
        assert.equal(r.stdout.includes(MOOT_TITLE_TEXT), false, r.stdout)
        const lines = r.stdout.split('\n')
        const at = lines.indexOf(MOOT_NONE)
        assert.notEqual(at, -1, r.stdout)
        assert.equal(lines[at - 1], '')
      }
    } finally { rmSync(dir, { recursive: true, force: true }) }
  }
})

test('I92: 대조하지 않은 안내에는 묶음도 없음 줄도 없고 종료 코드는 그대로다', () => {
  const none = evidenceRepo({ records: null })
  try {
    for (const stepId of ['integration-red', 'e2e-red']) {
      const plain = stepAt(none, root, 'change', stepId)
      assert.equal(plain.status, 0, plain.stdout + plain.stderr)
      const strict = stepAt(none, root, 'change', stepId, '--strict')
      assert.equal(strict.status, 1, strict.stdout + strict.stderr)
      for (const r of [plain, strict]) {
        assert.equal(r.stdout.includes(MOOT_TITLE_TEXT), false, r.stdout)
        assert.equal(r.stdout.includes(MOOT_NONE_TEXT), false, r.stdout)
      }
    }
  } finally { rmSync(none, { recursive: true, force: true }) }

  const many = evidenceRepo({ records: MOOT_EVIDENCE })
  try {
    mkdirSync(join(many, '.harness/runs/r2'), { recursive: true })
    const r = spawnSync(process.execPath, [join(root, 'tooling/briefing/cli.mjs'), 'change', 'integration-red', '--profile', profileOf(many)],
      { cwd: root, encoding: 'utf8', env: CLI_ENV })
    assert.equal(r.status, 0, r.stdout + r.stderr)
    assert.ok(r.stdout.includes('흐름이 여럿이라'), r.stdout)
    assert.equal(r.stdout.includes(MOOT_TITLE_TEXT), false, r.stdout)
    assert.equal(r.stdout.includes(MOOT_NONE_TEXT), false, r.stdout)
  } finally { rmSync(many, { recursive: true, force: true }) }
})

test('I93: moot를 받지 않는 단계의 안내에는 두 글자 어느 쪽도 없다', () => {
  const dir = evidenceRepo({ records: MOOT_EVIDENCE })
  try {
    const steps = ['unit-red', 'ui-red', 'unit-green', 'integration-design', 'integration-implementation', 'integration-green',
      'e2e-implementation', 'e2e-green', 'specification', 'review']
    for (const stepId of steps) {
      for (const extra of [[], ['--strict']]) {
        const r = stepAt(dir, root, 'change', stepId, ...extra)
        assert.equal(r.status, 0, `${stepId} ${extra}\n${r.stdout}${r.stderr}`)
        assert.equal(r.stderr, '', stepId)
        assert.equal(r.stdout.includes(MOOT_TITLE_TEXT), false, stepId)
        assert.equal(r.stdout.includes(MOOT_NONE_TEXT), false, stepId)
      }
    }
  } finally { rmSync(dir, { recursive: true, force: true }) }

  const fix = evidenceRepo({
    records: [
      mootCf('logic-fix', '고침', '.harness/runs/r1/fix.md', 'bugfix'),
      mootCf('integration-reproduction', '재현 테스트', '.harness/runs/r1/repro.md', 'bugfix'),
    ],
  })
  try {
    for (const stepId of ['unit-red', 'ui-red']) {
      for (const extra of [[], ['--strict']]) {
        const r = stepAt(fix, root, 'bugfix', stepId, ...extra)
        assert.equal(r.status, 0, `${stepId} ${extra}\n${r.stdout}${r.stderr}`)
        assert.equal(r.stderr, '', stepId)
        assert.equal(r.stdout.includes(MOOT_TITLE_TEXT), false, stepId)
        assert.equal(r.stdout.includes(MOOT_NONE_TEXT), false, stepId)
      }
    }
  } finally { rmSync(fix, { recursive: true, force: true }) }
})

test('I94: 그 계층이 해당 없음이라 넘어가는 integration-red에는 넘어간다 묶음만 있고 moot 줄은 없다', () => {
  const dir = evidenceRepo({
    records: [...MOOT_EVIDENCE, { kind: 'test.integration.applicability', status: 'not-applicable', step: 'specification' }],
  })
  try {
    const r = stepAt(dir, root, 'change', 'integration-red')
    assert.equal(r.status, 0, r.stdout + r.stderr)
    assert.ok(r.stdout.includes(PASS_TITLE), r.stdout)
    assert.equal(r.stdout.includes(MOOT_TITLE_TEXT), false, r.stdout)
    assert.equal(r.stdout.includes(MOOT_NONE_TEXT), false, r.stdout)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('headFacts: 링크로 커밋된 경로는 HEAD에 있는 파일로 세지 않는다', async () => {
  const { headFacts } = await import('../briefing/tree.mjs')
  const { symlinkSync } = await import('node:fs')
  const { execFileSync } = await import('node:child_process')
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'harness-head-')))
  try {
    const git = (...args) => execFileSync('git', args, { cwd: dir, stdio: 'ignore' })
    git('init', '-q')
    assert.deepEqual(headFacts(dir, ['a.yaml']), { topLevel: true, committed: [] })
    writeFileSync(join(dir, 'a.yaml'), 'x')
    symlinkSync('a.yaml', join(dir, 'link.yaml'))
    git('add', '-A')
    git('-c', 'user.name=t', '-c', 'user.email=t@example.invalid', 'commit', '-q', '-m', 'c')
    assert.deepEqual(headFacts(dir, ['a.yaml', 'link.yaml']), { topLevel: true, committed: ['a.yaml'] })
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

const T_INDENT = ' '.repeat(13)
const T_EXEC_1 = `${T_INDENT}Write · Edit 도구가 없다 — test.<layer>.result · test.<layer>.red-proof · test.final.result의 원본은 npm run exec이 쓴 실행 출력 파일로 충분하다. 해석은 기록의 summary에 적는다`
const T_EXEC_2 = `${T_INDENT}해석이 summary 한 줄에 다 들어가지 않거나 npm run exec이 원본을 쓰지 못했으면 부른 쪽이 반환을 그대로 옮겨 적는다`
const T_HOW = (agent, step) =>
  `${T_INDENT}옮겨 적을 때  실행 폴더의 return-${step}.md — 첫 줄 「옮겨 적음 — ${agent}의 반환 · 단계 ${step} · <YYYY-MM-DD>」, 반환 본문은 고치지 않는다, 부른 쪽이 더한 것은 본문 뒤 「## 덧붙인 것」 절에만 (docs/operations.md §1.4.2)`

/** `agent: <id>` 줄 다음 count줄. */
function belowAgent(stdout, agent, count) {
  const lines = stdout.split('\n')
  const at = lines.findIndex((l) => l.trimStart().startsWith(`agent: ${agent}`))
  assert.notEqual(at, -1, stdout)
  return lines.slice(at + 1, at + 1 + count)
}

const foldSpace = (text) => text.replace(/\s+/g, ' ')

function assertInOrder(text, parts) {
  const folded = foldSpace(text)
  let from = 0
  for (const part of parts) {
    const at = folded.indexOf(foldSpace(part).trim(), from)
    assert.notEqual(at, -1, `없거나 순서가 다르다: ${part}`)
    from = at + 1
  }
}

const RUNNER_PARTS = [
  '`test.<layer>.result` · `test.<layer>.red-proof` · `test.final.result`의 원본은 `npm run exec`이 쓴 실행 출력 파일이고, 그것으로 충분하다 (ADR-0082).',
  '해석(무엇이 왜 실패했는지 · red로 본 까닭)은 증거 레코드의 `summary`에 적는다.',
  '해석이 한 줄에 다 들어가지 않으면 줄여서 버리지 않는다 — 반환의 증거 레코드 아래에 해석 전체를 적고, 한 줄에 다 들어가지 않았다고 밝힌다.',
  '호출한 쪽이 그 반환을 옮겨 적어 실행 출력 파일과 함께 원본으로 기록한다.',
]
const TESTER_PARTS = [
  '**증거 원본의 자리.** `changed-files`의 원본은 실행 폴더(`.harness/runs/<runId>/`) 아래의 파일입니다. 이름은 호출된 단계의 id로 시작합니다 — `<단계 id>-changed-files.md`.',
  '그 파일에는 셋을 적습니다 — 바꾼 테스트 파일 목록, 계약과 어긋나지 않는다는 것, 둔 가정.',
  '`<runId>`는 호출한 쪽이 준 실행 id입니다. 받지 못했으면 지어내지 않고, 쓰기 전에 막혔다고 반환해 받습니다.',
  '계약과 다르게 쓴 것은 「둔 가정」에 적지 않습니다. 계약과의 어긋남으로 반환합니다.',
]
const TESTER_BULLET = '- 테스트 파일 경로 안에만 작성합니다(예: `e2e/`, `*.test.ts`, `*.spec.ts`). 예외는 하나입니다 — 실행 폴더(`.harness/runs/<runId>/`)에 두는 증거 원본 파일.'

test('I95: 테스트 명령을 선언한 프로파일의 테스트 실행 단계 안내는 역할 아래에 실행 출력 두 줄과 옮겨 적을 때 줄을 낸다', () => {
  const dir = execFixture((d) => execUnit(d))
  try {
    const r = stepAt(dir, root, 'change', 'unit-red')
    assert.equal(r.status, 0, r.stdout + r.stderr)
    assert.deepEqual(belowAgent(r.stdout, 'test-runner', 3), [T_EXEC_1, T_EXEC_2, T_HOW('test-runner', 'unit-red')])
    assert.equal(r.stdout.split('\n').includes(READ_ONLY_LINE), false, r.stdout)
    assert.ok(r.stdout.includes('돌리는 법  '), r.stdout)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I96: 명령이 없는 프로파일에서 review · requirements · commit은 기존 줄 다음에 옮겨 적을 때 줄을 낸다', () => {
  const dir = evidenceRepo({ records: null })
  try {
    const review = stepAt(dir, root, 'change', 'review')
    assert.equal(review.status, 0, review.stderr)
    assert.deepEqual(belowAgent(review.stdout, 'review', 2), [READ_ONLY_LINE, T_HOW('review', 'review')])
    const requirements = stepAt(dir, root, 'change', 'requirements')
    assert.equal(requirements.status, 0, requirements.stderr)
    assert.deepEqual(belowAgent(requirements.stdout, 'discussion', 4), [...TOOLLESS_LINES, T_HOW('discussion', 'requirements')])
    const commit = stepAt(dir, root, 'change', 'commit')
    assert.equal(commit.status, 0, commit.stderr)
    assert.deepEqual(belowAgent(commit.stdout, 'git-operator', 2), [MEMORY_WRITES_LINE, T_HOW('git-operator', 'commit')])
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I97: 계층 명령이 있는 프로파일의 final-verification은 실행 출력 두 줄을, 명령이 없으면 읽기 전용 줄과 옮겨 적을 때 줄을 낸다', () => {
  const dir = execFixture((d) => ({
    ...execUnit(d),
    'test.integration': { command: probeCommand(d, { label: 'i' }) },
    'test.e2e': { command: probeCommand(d, { label: 'e' }) },
  }))
  const bare = evidenceRepo({ records: null })
  try {
    const withCommands = stepAt(dir, root, 'change', 'final-verification')
    assert.equal(withCommands.status, 0, withCommands.stdout + withCommands.stderr)
    assert.deepEqual(belowAgent(withCommands.stdout, 'test-runner', 3), [T_EXEC_1, T_EXEC_2, T_HOW('test-runner', 'final-verification')])
    assert.equal(withCommands.stdout.split('\n').includes(READ_ONLY_LINE), false, withCommands.stdout)
    const without = stepAt(bare, root, 'change', 'final-verification')
    assert.equal(without.status, 0, without.stderr)
    assert.deepEqual(belowAgent(without.stdout, 'test-runner', 2), [READ_ONLY_LINE, T_HOW('test-runner', 'final-verification')])
  } finally {
    rmSync(dir, { recursive: true, force: true })
    rmSync(bare, { recursive: true, force: true })
  }
})

test('I98: 생성기가 임시 폴더에 낸 test-runner · tester 본문에 새 증거 원본 문장이 순서대로 있다', () => {
  const { dir, r } = generateInto('harness-transcription-')
  try {
    assert.equal(r.status, 0, r.stderr)
    const read = (name) => readFileSync(join(dir, '.claude/agents', `${name}.md`), 'utf8')
    assertInOrder(read('test-runner'), RUNNER_PARTS)
    assertInOrder(read('tester'), [TESTER_BULLET])
    assertInOrder(read('tester'), TESTER_PARTS)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I99: 기록 명령은 옮겨 적은 원본 파일이 없어도 그 경로를 그대로 적고 종료 코드 0이다', () => {
  const dir = evidenceRepo({ records: null })
  try {
    const artifact = '.harness/runs/r1/return-review.md'
    const r = recordAt(dir, 'r1', 'change', 'review', 'review-findings', 'recorded', '--summary', 's', '--artifact', artifact)
    assert.equal(r.status, 0, r.stdout + r.stderr)
    assert.equal(existsSync(join(dir, artifact)), false)
    const records = parseYaml(readFileSync(evidenceFileOf(dir), 'utf8'))
    assert.equal(records.length, 1)
    assert.equal(records[0].artifact, artifact)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

const FILL_HOW_PREFIX = '  적는 법    npm run record -- '

/** 「남겨야 하는 증거」 절의 적는 법 줄. 정확히 하나인지 먼저 단언한다. */
function fillHowLine(stdout) {
  const found = stdout.split('\n').filter((l) => l.startsWith(FILL_HOW_PREFIX))
  assert.equal(found.length, 1, stdout)
  return found[0]
}

const fillHowExpected = (dir, flow, step, kindStatus) =>
  `${FILL_HOW_PREFIX}${flow} ${step} ${kindStatus} --summary "<한 줄>" --artifact <경로>${selectorsOf(dir)}`

const FILLED_STEPS = [
  ['decide', 'options', 'decision-options recorded'],
  ['decide', 'record', 'decision-record recorded'],
  ['change', 'documentation', 'changed-files recorded'],
  ['change', 'commit', 'changed-files recorded'],
]

test('I100: 남길 증거가 kind 하나 · status 하나인 단계의 안내는 적는 법 줄에 그 값을 채워 찍고 종료 코드 0이다', () => {
  const dir = evidenceRepo({ records: [] })
  try {
    for (const [flow, step, kindStatus] of FILLED_STEPS) {
      const r = stepAt(dir, root, flow, step)
      assert.equal(r.status, 0, r.stdout + r.stderr)
      assert.equal(r.stderr, '')
      assert.equal(fillHowLine(r.stdout), fillHowExpected(dir, flow, step, kindStatus))
      const strict = stepAt(dir, root, flow, step, '--strict')
      assert.equal(strict.status, 0, strict.stdout + strict.stderr)
    }
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I101: kind나 status가 여럿인 단계의 적는 법은 자리표 그대로이고 흐름 밖에서 오는 증거의 적는 법도 전과 같다', () => {
  const dir = evidenceRepo({ records: [] })
  try {
    for (const [flow, step] of [['change', 'requirements'], ['change', 'unit-red'], ['change', 'final-verification'], ['incident', 'mitigation']]) {
      const r = stepAt(dir, root, flow, step)
      assert.equal(r.status, 0, r.stdout + r.stderr)
      assert.equal(fillHowLine(r.stdout), fillHowExpected(dir, flow, step, '<kind> <status>'))
    }
    const decide = stepAt(dir, root, 'decide', 'record')
    assert.equal(decide.status, 0, decide.stdout + decide.stderr)
    const outside = decide.stdout.split('\n').filter((l) => l.includes('--produced-by <남긴 쪽>'))
    assert.equal(outside.length, 1, decide.stdout)
    assert.equal(outside[0].trim(),
      `적는 법  npm run record -- decide record decision-choice chosen --summary "<한 줄>" --artifact <경로> --produced-by <남긴 쪽>${selectorsOf(dir)}`)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

const FILL_HEAD = '옮겨 적음 — review의 반환 · 단계 review · <YYYY-MM-DD>'

function reviewHowAt(dir, ...extra) {
  const r = stepAt(dir, root, 'change', 'review', ...extra)
  assert.equal(r.status, 0, r.stdout + r.stderr)
  const below = belowAgent(r.stdout, 'review', 2)
  assert.deepEqual(below[0], READ_ONLY_LINE)
  return { stdout: r.stdout, how: below[1] }
}

test('I102: 실행 폴더에 return-review.md가 있으면 옮겨 적을 때 줄이 -2부터 비어 있는 첫 이름을 찍고 그 한 줄만 달라진다', () => {
  const dir = evidenceRepo({ records: [] })
  try {
    const runDir = join(dir, '.harness/runs/r1')
    const none = reviewHowAt(dir)
    assert.equal(none.how, T_HOW('review', 'review'))
    assert.ok(none.how.includes(`「${FILL_HEAD}」`), none.how)

    writeFileSync(join(runDir, 'return-review.md'), 'x')
    const one = reviewHowAt(dir)
    assert.equal(one.how, T_HOW('review', 'review').replace('return-review.md', 'return-review-2.md'))
    assert.ok(one.how.includes(`「${FILL_HEAD}」`), one.how)
    const noneLines = none.stdout.split('\n')
    const oneLines = one.stdout.split('\n')
    assert.equal(oneLines.length, noneLines.length)
    assert.equal(oneLines.filter((l, i) => l !== noneLines[i]).length, 1)

    writeFileSync(join(runDir, 'return-review-2.md'), 'x')
    const two = reviewHowAt(dir)
    assert.equal(two.how, T_HOW('review', 'review').replace('return-review.md', 'return-review-3.md'))
    assert.ok(two.how.includes(`「${FILL_HEAD}」`), two.how)
    assert.equal(reviewHowAt(dir, '--strict').how, two.how)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I103: 증거를 대조하지 않은 안내는 return-review.md가 실행 폴더에 있어도 번호를 붙이지 않는다', () => {
  const many = evidenceRepo({ records: [] })
  const missing = evidenceRepo({ records: [] })
  try {
    mkdirSync(join(many, '.harness/runs/r2'), { recursive: true })
    writeFileSync(join(many, '.harness/runs/r1/return-review.md'), 'x')
    writeFileSync(join(many, '.harness/runs/r2/return-review.md'), 'x')
    const a = spawnSync(process.execPath,
      [join(root, 'tooling/briefing/cli.mjs'), 'change', 'review', '--profile', profileOf(many)],
      { cwd: root, encoding: 'utf8', env: CLI_ENV })
    assert.equal(a.status, 0, a.stdout + a.stderr)
    assert.ok(a.stdout.includes('흐름이 여럿이라 증거를 대조하지 않았다'), a.stdout)
    assert.deepEqual(belowAgent(a.stdout, 'review', 2), [READ_ONLY_LINE, T_HOW('review', 'review')])
    const how = a.stdout.split('\n').filter((l) => l.startsWith(FILL_HOW_PREFIX))
    assert.equal(how.length, 1, a.stdout)
    assert.ok(how[0].includes(' change review <kind> <status> --summary '), how[0])

    writeFileSync(join(missing, '.harness/runs/r1/return-review.md'), 'x')
    const b = spawnSync(process.execPath,
      [join(root, 'tooling/briefing/cli.mjs'), 'change', 'review', '--profile', profileOf(missing), '--run', 'r9'],
      { cwd: root, encoding: 'utf8', env: CLI_ENV })
    assert.equal(b.status, 0, b.stdout + b.stderr)
    assert.deepEqual(belowAgent(b.stdout, 'review', 2), [READ_ONLY_LINE, T_HOW('review', 'review')])
  } finally {
    rmSync(many, { recursive: true, force: true })
    rmSync(missing, { recursive: true, force: true })
  }
})

const SD_B2 = (pairs) => `다시 고정으로 풀린 계약 이탈 ${pairs.length}건  (증거 파일 ${pairs.map(([d, r]) => `이탈 #${d} → 다시 고정 #${r}`).join(' · ')})`
const SD_B3 = '  판정 단계다 — 이 줄을 판정 역할에게 넘긴다. 안내는 증거 파일의 순서만 봤다 — 풀렸는지는 판정 역할이 원본을 보고 가린다'
const SD_REFREEZE = { kind: 'contract-diff', status: 'recorded', step: 'specification' }
const SD_AGAIN = { ...DEVIATION, summary: '다시 이탈', artifact: '.harness/runs/r1/d2.md' }
const SD_AGAIN_LINE = '  logic — 다시 이탈  (원본 .harness/runs/r1/d2.md)'
const SD_UNRESOLVED_TITLE = '계약 이탈 기록  ('
const SD_NEEDS_APPROVAL = '계약 이탈은 approval-record = granted가 있어야 진행한다'
const SD_ROWS = [
  ['completeness-check', 'passed', 'requirements'],
  ['inference-confirmation', 'none', 'requirements'],
  ['changed-files', 'recorded', 'specification'],
  ['contract-diff', 'recorded', 'specification'],
  ['documentation-impact', 'required', 'specification'],
  ['test.ui.applicability', 'not-applicable', 'specification'],
  ['test.integration.applicability', 'applicable', 'specification'],
  ['test.e2e.applicability', 'not-applicable', 'specification'],
  ['changed-files', 'recorded', 'logic-scaffold'],
  ['changed-files', 'recorded', 'unit-design'],
  ['test.unit.result', 'failed', 'unit-red'],
  ['test.unit.red-proof', 'confirmed', 'unit-red'],
  ['changed-files', 'recorded', 'logic'],
  ['contract-deviation', 'recorded', 'logic'],
  ['changed-files', 'recorded', 'specification'],
  ['contract-diff', 'recorded', 'specification'],
  ['documentation-impact', 'required', 'specification'],
  ['test.ui.applicability', 'not-applicable', 'specification'],
  ['test.integration.applicability', 'applicable', 'specification'],
  ['test.e2e.applicability', 'not-applicable', 'specification'],
  ['changed-files', 'recorded', 'logic-scaffold'],
  ['changed-files', 'recorded', 'unit-design'],
  ['test.unit.result', 'passed', 'unit-red'],
  ['changed-files', 'recorded', 'logic-scaffold'],
  ['changed-files', 'recorded', 'unit-design'],
  ['test.unit.result', 'failed', 'unit-red'],
  ['test.unit.red-proof', 'confirmed', 'unit-red'],
  ['changed-files', 'recorded', 'logic'],
  ['test.unit.result', 'passed', 'unit-green'],
  ['changed-files', 'recorded', 'integration-design'],
  ['test.integration.result', 'passed', 'integration-red'],
  ['test.integration.red-proof', 'moot', 'integration-red'],
  ['changed-files', 'recorded', 'documentation'],
  ['test.final.result', 'passed', 'final-verification'],
  ['review-findings', 'recorded', 'review'],
  ['review-verdict', 'passed', 'review'],
]
const SD_REPRO = SD_ROWS.map(([kind, status, step], i) => (i === 13 ? { ...DEVIATION, kind, status, step } : { kind, status, step }))

test('I104: 재현 실행 모양의 증거는 이탈 묶음 대신 풀린 줄을 순번으로 내고 종료 코드와 증거 파일은 그대로다', () => {
  const dir = evidenceRepo({ records: SD_REPRO })
  try {
    const before = readFileSync(evidenceFileOf(dir))
    for (const stepId of ['unit-green', 'review']) {
      for (const extra of [[], ['--strict']]) {
        const r = stepAt(dir, root, 'change', stepId, ...extra)
        assert.equal(r.status, 0, r.stderr)
        const lines = r.stdout.split('\n')
        const label = `${stepId} ${extra.join(' ')}`
        assert.equal(lines.some((l) => l.startsWith(SD_UNRESOLVED_TITLE)), false, label)
        assert.equal(r.stdout.includes(SD_NEEDS_APPROVAL), false, label)
        assert.equal(lines.filter((l) => l === SD_B2([[14, 16]])).length, 1, label)
        const at = lines.indexOf(SD_B2([[14, 16]]))
        const judge = stepId === 'review'
        assert.equal(lines[at + 1] === SD_B3, judge, label)
        assert.equal(lines.includes(SD_B3), judge, label)
        const how = lines.filter((l) => l.startsWith(`${DEVIATION_HOW_PREFIX}change specification approval-record granted`))
        if (judge) {
          assert.equal(how.length, 1, r.stdout)
          const approvalAt = lines.findIndex((l) => l.startsWith(APPROVAL_TITLE) && l.includes('e2e 계층'))
          assert.notEqual(approvalAt, -1, r.stdout)
          assert.ok(lines.indexOf(how[0]) > approvalAt, r.stdout)
        } else {
          assert.deepEqual(how, [], label)
        }
      }
    }
    assert.deepEqual(readFileSync(evidenceFileOf(dir)), before)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I105: 이탈 뒤에 다시 고정이 있고 그 뒤에 새 이탈이 있으면 묶음에는 새 이탈만 있고 풀린 줄이 따로 나온다', () => {
  const dir = evidenceRepo({ records: [DEVIATION, SD_REFREEZE, SD_AGAIN] })
  try {
    const r = stepAt(dir, root, 'change', 'review')
    assert.equal(r.status, 0, r.stderr)
    assert.deepEqual(blockFrom(r.stdout, '계약 이탈 기록  (1건)', 9), [
      '계약 이탈 기록  (1건)',
      SD_AGAIN_LINE,
      DEVIATION_RULE,
      DEVIATION_MISSING,
      DEVIATION_HOW(dir),
      DEVIATION_JUDGE,
      '',
      SD_B2([[1, 2]]),
      SD_B3,
    ])
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I106: 승인 ✓는 안 풀린 이탈의 묶음에만 붙고 다시 고정으로 푼 줄은 따로 보인다', () => {
  const mixed = evidenceRepo({ records: [DEVIATION, SD_REFREEZE, SD_AGAIN, GRANTED] })
  const approvedOnly = evidenceRepo({ records: [DEVIATION, GRANTED] })
  const refrozenApproved = evidenceRepo({ records: [DEVIATION, SD_REFREEZE, GRANTED] })
  try {
    const a = stepAt(mixed, root, 'change', 'unit-green')
    assert.equal(a.status, 0, a.stderr)
    assert.deepEqual(blockFrom(a.stdout, '계약 이탈 기록  (1건)', 4), ['계약 이탈 기록  (1건)', SD_AGAIN_LINE, DEVIATION_RULE, GRANTED_LINE])
    assert.doesNotMatch(a.stdout, /사람의 승인 기록이 없다/)
    assert.equal(a.stdout.split('\n').filter((l) => l === SD_B2([[1, 2]])).length, 1, a.stdout)

    const b = stepAt(approvedOnly, root, 'change', 'unit-green')
    assert.equal(b.status, 0, b.stderr)
    assert.deepEqual(blockFrom(b.stdout, '계약 이탈 기록  (1건)', 4), ['계약 이탈 기록  (1건)', DEVIATION_RECORD_LINE, DEVIATION_RULE, GRANTED_LINE])
    assert.doesNotMatch(b.stdout, /다시 고정으로 풀린/)

    const c = stepAt(refrozenApproved, root, 'change', 'unit-green')
    assert.equal(c.status, 0, c.stderr)
    assert.equal(c.stdout.split('\n').some((l) => l.startsWith(SD_UNRESOLVED_TITLE)), false, c.stdout)
    assert.equal(c.stdout.split('\n').includes(GRANTED_LINE), false, c.stdout)
    assert.equal(c.stdout.split('\n').filter((l) => l === SD_B2([[1, 2]])).length, 1, c.stdout)
  } finally {
    rmSync(mixed, { recursive: true, force: true })
    rmSync(approvedOnly, { recursive: true, force: true })
    rmSync(refrozenApproved, { recursive: true, force: true })
  }
})

test('I107: 이탈이 없거나 증거가 없거나 이탈이 적힌 단계보다 앞인 안내에는 이탈 글자도 풀린 줄도 없다', () => {
  const cases = [
    { stepId: 'review', records: [SD_REFREEZE] },
    { stepId: 'review', records: null },
    { stepId: 'requirements', records: [DEVIATION, SD_REFREEZE] },
  ]
  for (const { stepId, records } of cases) {
    const dir = evidenceRepo({ records })
    try {
      const r = stepAt(dir, root, 'change', stepId)
      assert.equal(r.status, 0, r.stderr)
      assert.ok(r.stdout.length > 0, stepId)
      assert.doesNotMatch(r.stdout, /계약 이탈|다시 고정으로 풀린/, stepId)
    } finally { rmSync(dir, { recursive: true, force: true }) }
  }
})

test('I108: 풀린 줄의 순번은 모양이 틀린 항목도 센 증거 파일 목록의 자리다', () => {
  const dir = evidenceRepo({ records: [DEVIATION, SD_REFREEZE, SD_AGAIN] })
  try {
    writeFileSync(evidenceFileOf(dir), `- kind: x\n${evidenceText([DEVIATION, SD_REFREEZE, SD_AGAIN])}`)
    const r = stepAt(dir, root, 'change', 'review')
    assert.equal(r.status, 0, r.stderr)
    assert.equal(r.stdout.split('\n').filter((l) => l === SD_B2([[2, 3]])).length, 1, r.stdout)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('I109: bugfix 흐름에서도 이탈 뒤의 다시 고정은 풀린 줄과 넘김 줄을 내고 묶음은 없다', () => {
  const dir = evidenceRepo({
    records: [{ ...DEVIATION, step: 'logic-fix', workflow: 'bugfix' }, { ...SD_REFREEZE, workflow: 'bugfix' }],
  })
  try {
    const r = stepAt(dir, root, 'bugfix', 'review')
    assert.equal(r.status, 0, r.stderr)
    const lines = r.stdout.split('\n')
    const at = lines.indexOf(SD_B2([[1, 2]]))
    assert.notEqual(at, -1, r.stdout)
    assert.equal(lines[at + 1], SD_B3)
    assert.equal(lines.some((l) => l.startsWith(SD_UNRESOLVED_TITLE)), false, r.stdout)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

const LEAN_BUNDLE_TITLE = (n) => `이어서 넘어가는 단계  (${n}개)`
const LEAN_NEXT_PREFIX = /^다음 단계 {2}/m
const LEAN_UI_PASS = [
  PASS_TITLE,
  '  ui 계층이 이 변경에 해당 없다고 판정됐다 (ADR-0038)',
  '  역할을 부르지 않고 증거도 남기지 않는다. 다음 단계로 간다.',
]
const LEAN_INT_PASS = LEAN_UI_PASS.map((l) => l.replace('ui 계층이', 'integration 계층이'))
const LEAN_NA = (layer) => `${layer} 계층 해당 없음 (ADR-0038)`
const LEAN_UI_NA = { kind: 'test.ui.applicability', status: 'not-applicable' }
const LEAN_INT_NA = { kind: 'test.integration.applicability', status: 'not-applicable' }
const LEAN_INT_APPLICABLE = { kind: 'test.integration.applicability', status: 'applicable' }
const LEAN_E2E_APPLICABLE = { kind: 'test.e2e.applicability', status: 'applicable' }
const LEAN_MOOT = [
  { kind: 'test.integration.result', status: 'passed', step: 'integration-red' },
  { kind: 'test.integration.red-proof', status: 'moot', step: 'integration-red' },
]
const LEAN_STOP_APPROVAL = '넘어가는 단계이지만 여기서 멈춘다: 사람의 승인 기록이 없다 (ADR-0066)'
const LEAN_GRANTED = { kind: 'approval-record', status: 'granted' }

/** steps는 [단계 id, 까닭, 알림 줄들]. 알림 줄은 앞에 공백 네 칸이 붙는다. */
function leanBundle(dir, steps, next) {
  const [nextId, nextText] = next
  return [
    '',
    ...(steps.length > 0 ? [LEAN_BUNDLE_TITLE(steps.length)] : []),
    ...steps.flatMap(([id, why, notices = []]) => [`  ${id} — ${why}`, ...notices.map((n) => `    ${n}`)]),
    `다음 단계  ${nextId} — ${nextText}`,
    `  npm run step -- change ${nextId}${selectorsOf(dir)}`,
  ]
}

/** 묶음의 첫 빈 줄부터 expected가 이어지는지. 묶음이 없으면 단언 실패다. */
function assertLeanBundle(stdout, expected) {
  const lines = stdout.split('\n')
  const at = lines.indexOf(expected[1])
  assert.notEqual(at, -1, stdout)
  assert.deepEqual(lines.slice(at - 1, at - 1 + expected.length), expected, stdout)
}

function assertNoLeanBundle(stdout, label = '') {
  assert.equal(stdout.includes('이어서 넘어가는 단계'), false, `${label}\n${stdout}`)
  assert.doesNotMatch(stdout, LEAN_NEXT_PREFIX, label)
}

test('lean I104: 증거 ui · integration 해당 없음 + 승인이면 change ui-scaffold가 넘어가는 단계 여덟을 묶고 e2e-design을 가리킨다', () => {
  const dir = evidenceRepo({ records: [LEAN_UI_NA, LEAN_INT_NA, LEAN_E2E_APPLICABLE, LEAN_GRANTED] })
  try {
    const before = readFileSync(evidenceFileOf(dir))
    const ui = ['ui-design', 'ui-red', 'ui-implementation', 'ui-green'].map((id) => [id, LEAN_NA('ui')])
    const integration = ['integration-design', 'integration-red', 'integration-implementation', 'integration-green']
      .map((id) => [id, LEAN_NA('integration'), [GRANTED_LINE]])
    const expected = leanBundle(dir, [...ui, ...integration], ['e2e-design', '할 일이 있다'])
    for (const extra of [[], ['--strict']]) {
      const r = stepAt(dir, root, 'change', 'ui-scaffold', ...extra)
      assert.equal(r.status, 0, r.stdout + r.stderr)
      assert.equal(r.stderr, '')
      assert.deepEqual(blockFrom(r.stdout, PASS_TITLE, 3), LEAN_UI_PASS)
      assert.equal(lineAt(r.stdout, PASS_TITLE, 3), '')
      assertLeanBundle(r.stdout, expected)
    }
    assert.deepEqual(readFileSync(evidenceFileOf(dir)), before)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('lean I105: 승인이 없으면 묶기가 승인이 필요한 단계 앞에서 멈추고, 그 단계를 부르면 묶음 없이 지금의 승인 없음 줄로 끝난다', () => {
  const dir = evidenceRepo({ records: [LEAN_UI_NA, LEAN_INT_NA, LEAN_E2E_APPLICABLE] })
  try {
    const ui = ['ui-design', 'ui-red', 'ui-implementation', 'ui-green'].map((id) => [id, LEAN_NA('ui')])
    const first = stepAt(dir, root, 'change', 'ui-scaffold')
    assert.equal(first.status, 0, first.stdout + first.stderr)
    assertLeanBundle(first.stdout, leanBundle(dir, ui, ['integration-design', LEAN_STOP_APPROVAL]))

    const second = stepAt(dir, root, 'change', 'integration-design')
    assert.equal(second.status, 0, second.stdout + second.stderr)
    assert.deepEqual(blockFrom(second.stdout, PASS_TITLE, 5), [...LEAN_INT_PASS, PASS_MISSING, howToOf(dir)])
    assertNoLeanBundle(second.stdout)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('lean I106: 면제가 성립하면 묶인 e2e 단계마다 면제 묶음과 면제 줄이 그 단계를 따로 부른 출력과 같은 글자로 나오고 승인 글자는 없다', () => {
  const { top, dir } = exemptRepo()
  try {
    changeInside(top)
    const ids = ['e2e-red', 'e2e-implementation', 'e2e-green']
    const steps = ids.map((id) => {
      const own = briefAt(dir, 'change', id)
      const notices = [...blockFrom(own, EXEMPT_TITLE, 4), lineAt(own, PASS_TITLE, 3)]
      assert.equal(notices[4], exemptLineOf(2), own)
      return [id, LEAN_NA('e2e'), notices]
    })
    const r = stepAt(dir, root, 'change', 'e2e-design')
    assert.equal(r.status, 0, r.stdout + r.stderr)
    assertLeanBundle(r.stdout, leanBundle(dir, steps, ['documentation', '할 일이 있다']))
    assert.equal(r.stdout.includes('사람의 승인 기록'), false, r.stdout)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('lean I107: 승인된 계약 이탈은 묶인 단계마다 이탈 묶음이 그대로 나오고, 승인이 없으면 묶음 없이 이탈 경고와 넘어간다 구간만 있다', () => {
  const base = [LEAN_UI_NA, LEAN_INT_APPLICABLE, LEAN_E2E_APPLICABLE, DEVIATION]
  const granted = evidenceRepo({ records: [...base, LEAN_GRANTED] })
  const missing = evidenceRepo({ records: base })
  try {
    const ids = ['ui-design', 'ui-red', 'ui-implementation', 'ui-green']
    const steps = ids.map((id) => {
      const own = stepAt(granted, root, 'change', id)
      assert.equal(own.status, 0, own.stdout + own.stderr)
      return [id, LEAN_NA('ui'), blockFrom(own.stdout, DEVIATION_TITLE, 4)]
    })
    assert.deepEqual(steps[0][2], [DEVIATION_TITLE, DEVIATION_RECORD_LINE, DEVIATION_RULE, GRANTED_LINE])
    const a = stepAt(granted, root, 'change', 'ui-scaffold')
    assert.equal(a.status, 0, a.stdout + a.stderr)
    assertLeanBundle(a.stdout, leanBundle(granted, steps, ['integration-design', '할 일이 있다']))

    const b = stepAt(missing, root, 'change', 'ui-scaffold')
    assert.equal(b.status, 0, b.stdout + b.stderr)
    assertNoLeanBundle(b.stdout)
    const lines = b.stdout.split('\n')
    assert.ok(lines.includes(DEVIATION_MISSING), b.stdout)
    assert.ok(lines.includes(DEVIATION_HOW(missing)), b.stdout)
    assert.ok(lines.includes(PASS_TITLE), b.stdout)
  } finally {
    rmSync(granted, { recursive: true, force: true })
    rmSync(missing, { recursive: true, force: true })
  }
})

test('lean I108: moot로 넘어가는 integration-implementation 안내가 integration-green을 묶고 e2e-design을 가리킨다', () => {
  const dir = evidenceRepo({ records: [LEAN_UI_NA, LEAN_INT_APPLICABLE, LEAN_E2E_APPLICABLE, ...LEAN_MOOT] })
  try {
    const r = stepAt(dir, root, 'change', 'integration-implementation')
    assert.equal(r.status, 0, r.stdout + r.stderr)
    assertLeanBundle(r.stdout, leanBundle(dir,
      [['integration-green', 'integration 계층의 테스트가 처음부터 통과했다 (ADR-0056)']], ['e2e-design', '할 일이 있다']))
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('lean I109: 해당 없음과 moot가 함께 있고 승인이 없으면 해당 없음이 먼저라 묶음 없이 승인 없음 줄이 나온다', () => {
  const dir = evidenceRepo({ records: [LEAN_UI_NA, LEAN_INT_NA, LEAN_E2E_APPLICABLE, ...LEAN_MOOT] })
  try {
    const r = stepAt(dir, root, 'change', 'integration-implementation')
    assert.equal(r.status, 0, r.stdout + r.stderr)
    assert.deepEqual(blockFrom(r.stdout, PASS_TITLE, 4), [...LEAN_INT_PASS, PASS_MISSING])
    assertNoLeanBundle(r.stdout)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('lean I110: 묶을 단계가 없으면 빈 줄과 다음 단계 줄과 여는 명령만 낸다', () => {
  const dir = evidenceRepo({
    records: [
      { kind: 'test.e2e.applicability', status: 'not-applicable', workflow: 'review' },
      { kind: 'approval-record', status: 'granted', step: 'e2e', workflow: 'review' },
    ],
  })
  try {
    const r = stepAt(dir, root, 'review', 'e2e')
    assert.equal(r.status, 0, r.stdout + r.stderr)
    assert.equal(r.stdout.includes('이어서 넘어가는 단계'), false, r.stdout)
    assertLeanBundle(r.stdout, ['', '다음 단계  review — 할 일이 있다', `  npm run step -- review review${selectorsOf(dir)}`])
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('lean I111: 넘어가지 않는 단계와 증거를 대조하지 않은 안내에는 묶음도 다음 단계 줄도 없다', () => {
  const dir = evidenceRepo({ records: [] })
  const many = evidenceRepo({ records: [LEAN_UI_NA, LEAN_INT_NA, LEAN_E2E_APPLICABLE, LEAN_GRANTED] })
  try {
    for (const stepId of ['unit-red', 'specification', 'review']) {
      const r = stepAt(dir, root, 'change', stepId)
      assert.equal(r.status, 0, r.stdout + r.stderr)
      assert.ok(r.stdout.length > 0, stepId)
      assertNoLeanBundle(r.stdout, stepId)
    }
    mkdirSync(join(many, '.harness/runs/r2'), { recursive: true })
    const r = spawnSync(process.execPath,
      [join(root, 'tooling/briefing/cli.mjs'), 'change', 'ui-scaffold', '--profile', profileOf(many)],
      { cwd: root, encoding: 'utf8', env: CLI_ENV })
    assert.equal(r.status, 0, r.stdout + r.stderr)
    assert.ok(r.stdout.includes('흐름이 여럿이라 증거를 대조하지 않았다'), r.stdout)
    assertNoLeanBundle(r.stdout)
  } finally {
    rmSync(dir, { recursive: true, force: true })
    rmSync(many, { recursive: true, force: true })
  }
})

const LEAN_FIRST = ['test.ui.applicability', 'not-applicable', '--summary', '화면 없음', '--artifact', 'a.md']
const LEAN_BAD_STATUS = ['--and', 'test.integration.applicability', 'nope', '--summary', '경계', '--artifact', 'a.md']
const LEAN_OK_SECOND = ['--and', 'test.integration.applicability', 'applicable', '--summary', '경계', '--artifact', 'a.md']
const LEAN_THIRD = ['--and', 'approval-record', 'granted', '--summary', '사람', '--artifact', 'b.md']

test('lean I112: --and로 이은 세 건을 한 번에 적으면 건수와 건마다 한 줄을 보이고 파일은 한 건씩 적은 것과 같다', () => {
  const batch = evidenceRepo({ records: [] })
  const single = evidenceRepo({ records: [] })
  try {
    const r = recordAt(batch, 'r1', 'change', 'specification', ...LEAN_FIRST, ...LEAN_OK_SECOND, ...LEAN_THIRD)
    assert.equal(r.status, 0, r.stdout + r.stderr)
    assert.deepEqual(r.stdout.split('\n').slice(0, 4), [
      '적었다 — .harness/runs/r1/evidence.yaml  3건 (1 – 3번째)',
      '  test.ui.applicability not-applicable',
      '  test.integration.applicability applicable',
      '  approval-record granted',
    ])
    for (const call of [
      LEAN_FIRST,
      LEAN_OK_SECOND.slice(1),
      LEAN_THIRD.slice(1),
    ]) {
      const w = recordAt(single, 'r1', 'change', 'specification', ...call)
      assert.equal(w.status, 0, w.stdout + w.stderr)
    }
    assert.deepEqual(readFileSync(evidenceFileOf(batch)), readFileSync(evidenceFileOf(single)))
  } finally {
    rmSync(batch, { recursive: true, force: true })
    rmSync(single, { recursive: true, force: true })
  }
})

test('lean I113: 한 건이라도 거절되면 아무것도 적지 않고 거절된 건마다 몇 번째인지와 사유를 표준 오류에 낸다', () => {
  const noArtifact = ['--and', 'changed-files', 'recorded']
  const withFile = evidenceRepo({ records: [LEAN_E2E_APPLICABLE] })
  const withoutFile = evidenceRepo({ records: null })
  try {
    for (const [dir, call, refused] of [
      [withFile, [...LEAN_FIRST, ...LEAN_BAD_STATUS, ...LEAN_THIRD], [2]],
      [withFile, [...LEAN_FIRST, ...LEAN_BAD_STATUS, ...noArtifact], [2, 3]],
      [withoutFile, [...LEAN_FIRST, ...LEAN_BAD_STATUS, ...LEAN_THIRD], [2]],
    ]) {
      const had = existsSync(evidenceFileOf(dir))
      const before = had ? readFileSync(evidenceFileOf(dir)) : null
      const r = recordAt(dir, 'r1', 'change', 'specification', ...call)
      assert.equal(r.status, 1, r.stdout + r.stderr)
      assert.equal(existsSync(evidenceFileOf(dir)), had)
      if (had) assert.deepEqual(readFileSync(evidenceFileOf(dir)), before)
      const lines = r.stderr.split('\n')
      assert.equal(lines[0], `적지 않았다 — 3건 가운데 ${refused.length}건이 맞지 않아 아무것도 적지 않았다.`)
      assert.ok(lines.includes('  2번째  test.integration.applicability nope'), r.stderr)
      assert.ok(lines.some((l) => l.startsWith('    허용되지 않는 status')), r.stderr)
      assert.equal(lines.includes('  3번째  changed-files recorded'), refused.includes(3), r.stderr)
      if (refused.includes(3)) assert.ok(lines.includes('    changed-files 는 원본 경로가 필수다 — --artifact <경로>'), r.stderr)
      assert.equal(lines.some((l) => l.startsWith('  1번째')), false, r.stderr)
      assert.equal(lines.filter((l) => l.startsWith('specification 단계가 남기는 증거')).length, 1, r.stderr)
      assert.equal(r.stdout.includes('적었다'), false, r.stdout)
    }
  } finally {
    rmSync(withFile, { recursive: true, force: true })
    rmSync(withoutFile, { recursive: true, force: true })
  }
})

test('lean I114: 한 건 호출은 출력 · 종료 코드가 전과 같다 — 건수 줄 없이 번째만 보인다', () => {
  const dir = evidenceRepo({ records: null })
  try {
    const args = ['change', 'specification', 'approval-record', 'granted', '--summary', '확인', '--artifact', 'x.md']
    const dry = recordAt(dir, 'r1', ...args, '--dry-run')
    assert.equal(dry.status, 0, dry.stdout + dry.stderr)
    assert.ok(dry.stdout.startsWith('적지 않았다 (--dry-run). .harness/runs/r1/evidence.yaml에 이렇게 덧붙는다:\n\n'), dry.stdout)
    assert.equal(existsSync(evidenceFileOf(dir)), false)

    const ok = recordAt(dir, 'r1', ...args)
    assert.equal(ok.status, 0, ok.stdout + ok.stderr)
    assert.equal(ok.stdout, `적었다 — .harness/runs/r1/evidence.yaml  (1번째)\n${readFileSync(evidenceFileOf(dir), 'utf8')}`)
    assert.doesNotMatch(ok.stdout + dry.stdout, /건 \(/)

    const status = recordAt(dir, 'r1', 'change', 'specification', 'approval-record', 'nope', '--summary', '확인', '--artifact', 'x.md')
    assert.equal(status.status, 1, status.stderr)
    assert.equal(status.stderr.split('\n')[0], '적지 않았다.')
    const noFile = recordAt(dir, 'r1', 'change', 'specification', 'approval-record', 'granted', '--summary', '확인')
    assert.equal(noFile.status, 1, noFile.stderr)
    assert.equal(noFile.stderr.split('\n')[0], '적지 않았다.')

    const five = recordAt(dir, 'r1', 'change', 'specification', 'approval-record', 'granted', 'extra')
    assert.equal(five.status, 2, five.stderr)
    assert.ok(five.stderr.startsWith('사용법:'), five.stderr)
    const noValue = recordAt(dir, 'r1', 'change', 'specification', 'approval-record', 'granted', '--summary')
    assert.equal(noValue.status, 2, noValue.stderr)
    assert.equal(noValue.stderr.split('\n')[0], '--summary 뒤에 값이 없다.')
    const unknown = recordAt(dir, 'r1', 'change', 'specification', 'approval-record', 'granted', '--bogus')
    assert.equal(unknown.status, 2, unknown.stderr)
    assert.equal(unknown.stderr.split('\n')[0], '모르는 옵션: --bogus')
    assert.equal(parseYaml(readFileSync(evidenceFileOf(dir), 'utf8')).length, 1)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

const LEAN_MANY_PREFIX = '  여러 건    '
const LEAN_HOW_PREFIX = '  적는 법    npm run record -- '

test('lean I115: change specification 안내는 적는 법 줄 바로 위에 여러 건 줄을 내고 kind가 하나인 단계에는 없다', () => {
  const dir = evidenceRepo({ records: [] })
  try {
    const lines = briefAt(dir, 'change', 'specification').split('\n')
    const at = lines.findIndex((l) => l.startsWith(LEAN_HOW_PREFIX))
    assert.notEqual(at, -1, lines.join('\n'))
    assert.equal(lines[at - 1],
      `${LEAN_MANY_PREFIX}npm run record -- change specification <kind> <status> --summary "<한 줄>" --artifact <경로> --and <kind> <status> --summary "<한 줄>" --artifact <경로>${selectorsOf(dir)}`)
    for (const stepId of ['documentation', 'final-verification']) {
      const own = briefAt(dir, 'change', stepId)
      assert.equal(own.split('\n').some((l) => l.startsWith(LEAN_MANY_PREFIX)), false, stepId)
    }
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('lean I116: 안내가 찍은 여러 건 줄의 자리표를 채워 그대로 치면 두 건이 같은 단계의 증거로 적힌다', () => {
  const dir = evidenceRepo({ records: [] })
  try {
    const guide = briefAt(dir, 'change', 'specification').split('\n').find((l) => l.startsWith(LEAN_MANY_PREFIX))
    assert.ok(guide, '여러 건 줄이 있어야 한다')
    const typed = guide.slice(LEAN_MANY_PREFIX.length).replace(/^npm run record -- /, '')
      .replace('<kind> <status>', 'test.ui.applicability not-applicable')
      .replace('<kind> <status>', 'test.e2e.applicability applicable')
      .replaceAll('"<한 줄>"', '요약')
      .replaceAll('<경로>', 'x.md')
      .split(' ')
    const wrote = spawnSync(process.execPath, [join(root, 'tooling/briefing/record-cli.mjs'), ...typed],
      { cwd: root, encoding: 'utf8', env: CLI_ENV })
    assert.equal(wrote.status, 0, wrote.stdout + wrote.stderr)
    const records = parseYaml(readFileSync(evidenceFileOf(dir), 'utf8'))
    assert.ok(Array.isArray(records), wrote.stdout)
    assert.deepEqual(records.map((x) => [x.kind, x.status, x.step, x.workflow]), [
      ['test.ui.applicability', 'not-applicable', 'specification', 'change'],
      ['test.e2e.applicability', 'applicable', 'specification', 'change'],
    ])
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

const leanGrantedNotice = (layer) => [
  '',
  `알림: ${layer} 계층의 해당 없음은 사람의 승인 기록(approval-record = granted)이 있어야 판정을 통과한다 (ADR-0066).`,
]

test('lean I117: 해당 없음 두 건의 알림은 건마다 하나씩 순서대로 나오고 승인은 덧붙인 뒤의 본문으로 가린다', () => {
  const dir = evidenceRepo({ records: null })
  const approved = evidenceRepo({ records: null })
  try {
    const both = ['change', 'specification',
      'test.integration.applicability', 'not-applicable', '--summary', '통합', '--artifact', 'x.md',
      '--and', 'test.e2e.applicability', 'not-applicable', '--summary', '화면', '--artifact', 'x.md']
    const a = recordAt(dir, 'r1', ...both)
    assert.equal(a.status, 0, a.stdout + a.stderr)
    const integrationAt = a.stdout.indexOf(recordNotice('integration', dir).join('\n'))
    const e2eAt = a.stdout.indexOf(recordNotice('e2e', dir).join('\n'))
    assert.notEqual(integrationAt, -1, a.stdout)
    assert.ok(e2eAt > integrationAt, a.stdout)
    assert.equal(a.stdout.split(recordNotice('e2e', dir)[1]).length, 2, a.stdout)

    const b = recordAt(approved, 'r1', ...both, '--and', 'approval-record', 'granted', '--summary', '사람', '--artifact', 'y.md')
    assert.equal(b.status, 0, b.stdout + b.stderr)
    const chunk = (layer) => [...leanGrantedNotice(layer), RECORD_GRANTED].join('\n')
    const bi = b.stdout.indexOf(chunk('integration'))
    assert.notEqual(bi, -1, b.stdout)
    assert.ok(b.stdout.indexOf(chunk('e2e')) > bi, b.stdout)
    assert.equal(b.stdout.includes('승인 기록이 아직 없다'), false, b.stdout)
  } finally {
    rmSync(dir, { recursive: true, force: true })
    rmSync(approved, { recursive: true, force: true })
  }
})

const BL = 'bugfix-light'
const blRecords = (records, flow = BL) => records.map((r) => ({ ...r, workflow: flow }))
const Q_ALL = blRecords([
  { kind: 'documentation-impact', status: 'not-applicable', step: 'specification' },
  { kind: 'test.ui.applicability', status: 'not-applicable', step: 'specification' },
  { kind: 'test.integration.applicability', status: 'not-applicable', step: 'specification' },
  { kind: 'test.e2e.applicability', status: 'not-applicable', step: 'specification' },
  { kind: 'approval-record', status: 'granted', step: 'specification' },
  { kind: 'test.unit.red-proof', status: 'confirmed', step: 'unit-red' },
  { kind: 'test.unit.result', status: 'passed', step: 'unit-green' },
  { kind: 'test.final.result', status: 'passed', step: 'unit-green' },
])
const OK_PREFIX = '          ✓ 있다'
const expectLine = (evidence, status, from) => `  expect  ${evidence} = ${status}  (from: ${from})`
const EXPECT_COUNT = 6
const BL_PASSED_GROUP =
  '        · test.unit.result = passed (from: unit-green)  그리고  test.final.result = passed (from: unit-green)  ✓'
const BLOCKED_TITLE = '⚠ 이 흐름으로는 끝까지 갈 수 없다'
const CLOSING_LAYER = '  판정을 굽히지 않는다. 여기서 멈추고 그 계층의 단계가 있는 흐름으로 옮긴다 (ADR-0045 · ADR-0067).'
const CLOSING_DOC = '  판정을 굽히지 않는다. 여기서 멈추고 그 판정으로 끝까지 갈 수 있는 흐름으로 옮긴다 (ADR-0067 · ADR-0084).'

/** expect 줄마다 바로 다음 줄을 모은다. */
function expectFollowers(stdout) {
  const lines = stdout.split('\n')
  return lines.flatMap((l, i) => (l.startsWith('  expect  ') ? [{ line: l, next: lines[i + 1] }] : []))
}

test('bl I1: 자격 넷이 모두 충족된 증거에서 bugfix-light review 안내는 expect 여섯 줄과 통과 묶음이 전부 있다고 말하고 막힘 경고가 없다', () => {
  const dir = evidenceRepo({ records: Q_ALL })
  try {
    const r = stepAt(dir, root, BL, 'review')
    assert.equal(r.status, 0, r.stdout + r.stderr)
    assert.ok(r.stdout.split('\n').includes(BL_PASSED_GROUP), r.stdout)
    const found = expectFollowers(r.stdout)
    assert.equal(found.length, EXPECT_COUNT, r.stdout)
    for (const { line, next } of found) assert.ok(next?.startsWith(OK_PREFIX), `${line}\n${next}`)
    assert.equal(r.stdout.includes(BLOCKED_TITLE), false, r.stdout)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

const redProofWith = (status, summary) => (records) =>
  records.map((r) => (r.kind === 'test.unit.red-proof' ? { ...r, status, summary } : r))
const swapKind = (kind, status) => (records) => records.map((r) => (r.kind === kind ? { ...r, status } : r))
const dropKind = (kind) => (records) => records.filter((r) => r.kind !== kind)

const Q_CASES = [
  {
    name: '(가) unit에서 재현되지 않음',
    make: redProofWith('rejected', '첫 실행부터 통과'),
    expect: expectLine('test.unit.red-proof', 'confirmed', 'unit-red'),
    mark: '          ⚠ rejected 로 기록돼 있다 (unit-red) — confirmed 여야 성립한다',
  },
  {
    name: '(나) 새 모듈이 필요함',
    make: redProofWith('rejected', 'import 해석 실패'),
    expect: expectLine('test.unit.red-proof', 'confirmed', 'unit-red'),
    mark: '          ⚠ rejected 로 기록돼 있다 (unit-red) — confirmed 여야 성립한다',
  },
  {
    name: '(다) 문서 영향이 있음',
    make: swapKind('documentation-impact', 'required'),
    expect: expectLine('documentation-impact', 'not-applicable', 'specification'),
    mark: '          ⚠ required 로 판정됐다 — 이 조건은 성립하지 않는다',
    closing: CLOSING_DOC,
    judged: true,
  },
  {
    name: '(라) 통합 계층이 해당 있음',
    make: swapKind('test.integration.applicability', 'applicable'),
    expect: expectLine('test.integration.applicability', 'not-applicable', 'specification'),
    mark: '          ⚠ applicable 로 판정됐다 — 이 조건은 성립하지 않는다',
    closing: CLOSING_LAYER,
    judged: true,
  },
  {
    name: '(승인) 승인 기록이 없음',
    make: dropKind('approval-record'),
    expect: expectLine('approval-record', 'granted', 'specification'),
    mark: '          ⚠ 없다',
  },
]

for (const c of Q_CASES) {
  test(`bl I2: 자격 ${c.name}이면 review 안내가 미충족을 말하고 종료 코드는 0이다`, () => {
    const dir = evidenceRepo({ records: c.make(Q_ALL) })
    try {
      const r = stepAt(dir, root, BL, 'review')
      assert.equal(r.status, 0, r.stdout + r.stderr)
      const found = expectFollowers(r.stdout)
      assert.equal(found.length, EXPECT_COUNT, r.stdout)
      assert.equal(found.find((f) => f.line === c.expect)?.next, c.mark, r.stdout)
      const ok = found.filter((f) => f.next?.startsWith(OK_PREFIX))
      assert.equal(ok.length, EXPECT_COUNT - 1, r.stdout)
      if (c.closing) {
        const lines = r.stdout.split('\n')
        assert.ok(lines.includes(BLOCKED_TITLE), r.stdout)
        assert.ok(lines.includes(c.closing), r.stdout)
        const other = c.closing === CLOSING_DOC ? CLOSING_LAYER : CLOSING_DOC
        assert.equal(lines.includes(other), false, r.stdout)
      }
    } finally { rmSync(dir, { recursive: true, force: true }) }
  })
}

for (const c of Q_CASES.filter((x) => x.judged)) {
  test(`bl I2: 자격 ${c.name}이면 계약 고정 직후 unit-reproduction 안내에도 막힘 묶음이 있다`, () => {
    const dir = evidenceRepo({ records: c.make(Q_ALL) })
    try {
      const r = stepAt(dir, root, BL, 'unit-reproduction')
      assert.equal(r.status, 0, r.stdout + r.stderr)
      const lines = r.stdout.split('\n')
      assert.ok(lines.includes(BLOCKED_TITLE), r.stdout)
      assert.ok(lines.includes(c.closing), r.stdout)
    } finally { rmSync(dir, { recursive: true, force: true }) }
  })
}

test('bl I2: 자격 (가)이면 logic-fix 안내의 전이 조건 줄에도 같은 미충족 표시가 있다', () => {
  const dir = evidenceRepo({ records: redProofWith('rejected', '첫 실행부터 통과')(Q_ALL) })
  try {
    const r = stepAt(dir, root, BL, 'logic-fix')
    assert.equal(r.status, 0, r.stdout + r.stderr)
    assert.equal(lineAt(r.stdout, Q_CASES[0].expect), Q_CASES[0].mark)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

const blApprovalNotice = (dir) => [
  '',
  '알림: integration 계층의 해당 없음은 사람의 승인 기록(approval-record = granted)이 있어야 판정을 통과한다 (ADR-0066).',
  '  ⚠ 승인 기록이 아직 없다 — 사람에게 받아 적는다. 역할이 만들지 않는다',
  `  적는 법  npm run record -- ${BL} specification ${RECORD_TAIL}${selectorsOf(dir)}`,
]

test('bl I3: bugfix-light에서도 E2E 면제는 승인 묶음을 integration으로 좁히고 승인 전이 조건 줄은 그대로 없다고 한다', () => {
  const { top, dir } = exemptRepo({ records: blRecords(NOT_APPLICABLE_BOTH) })
  try {
    changeInside(top)
    const out = briefAt(dir, BL, 'review')
    const title = `${APPROVAL_TITLE}  (integration 계층)`
    assert.deepEqual(blockFrom(out, title, 2), [
      title,
      '  ⚠ 사람의 승인 기록이 없다 — integration 계층의 해당 없음은 approval-record = granted가 있어야 판정을 통과한다',
    ])
    assert.deepEqual(blockFrom(out, EXEMPT_TITLE, 5), exemptBlock(2, { judge: true }))
    const lines = out.split('\n')
    assert.ok(lines.indexOf(title) < lines.indexOf(EXEMPT_TITLE), out)
    assert.equal(lineAt(out, expectLine('approval-record', 'granted', 'specification')), '          ⚠ 없다')
  } finally { rmSync(top, { recursive: true, force: true }) }
})

test('bl I3: bugfix-light에서 E2E 해당 없음을 적으면 면제 알림이, 통합 해당 없음을 적으면 승인 알림이 나오고 승인을 적으면 조건이 성립한다', () => {
  const { top, dir } = exemptRepo({ records: [] })
  try {
    changeInside(top)
    const e2e = recordAt(dir, 'r1', BL, 'specification', 'test.e2e.applicability', 'not-applicable',
      '--summary', '판정', '--artifact', 'x.md')
    assert.equal(e2e.status, 0, e2e.stdout + e2e.stderr)
    assertEndsWith(e2e.stdout, recordExempt(2))

    const integration = recordAt(dir, 'r1', BL, 'specification', 'test.integration.applicability', 'not-applicable',
      '--summary', '판정', '--artifact', 'x.md')
    assert.equal(integration.status, 0, integration.stdout + integration.stderr)
    assertEndsWith(integration.stdout, blApprovalNotice(dir))

    const granted = recordAt(dir, 'r1', BL, 'specification', 'approval-record', 'granted',
      '--summary', '승인', '--artifact', 'x.md')
    assert.equal(granted.status, 0, granted.stdout + granted.stderr)
    const out = briefAt(dir, BL, 'review')
    assert.ok(lineAt(out, expectLine('approval-record', 'granted', 'specification')).startsWith(OK_PREFIX), out)
  } finally { rmSync(top, { recursive: true, force: true }) }
})

const PROFILE_UNIT = 'id: demo\nkind: repository\npacks: []\ncommands:\n  test.unit:\n    command: "node --test u.mjs"\n'
const FINAL_EVIDENCE_LINES = [
  `  ${'test.final.result'.padEnd(26)}필수 · artifact 필수 · 이 흐름이 이 단계에 요구한다 · review 단계가 본다`,
  `${' '.repeat(28)}status: passed · failed · errored · baseline-only`,
]
const STANDS_IN = [
  '  이 흐름에는 최종 검증 단계가 없다 — 이 단계가 test.final.result도 남긴다 (ADR-0084)',
  '  새로 쓴 테스트만 돌리지 않는다. 돌릴 명령이 green이면 아래를 전부 돌려 바꾼 코드와 관련된 테스트까지 넓힌다 — 결과를 test.final.result로 적는다',
]

test('bl I4: bugfix-light unit-green 안내는 test.final.result를 요구하고 넓혀 돌리라고 말하며 다른 흐름의 안내에는 그 말이 없다', () => {
  const NA = NOT_APPLICABLE_BOTH.concat([{ kind: 'test.ui.applicability', status: 'not-applicable' }])
  const records = ['bugfix-light', 'bugfix', 'change'].flatMap((flow) => blRecords(NA, flow))
  const dir = evidenceRepo({ records })
  try {
    writeFileSync(profileOf(dir), PROFILE_UNIT)
    const out = briefAt(dir, BL, 'unit-green')
    const lines = out.split('\n')
    const at = lines.indexOf(FINAL_EVIDENCE_LINES[0])
    assert.notEqual(at, -1, out)
    assert.equal(lines[at + 1], FINAL_EVIDENCE_LINES[1], out)
    assert.ok(lines.includes('  완료 조건  test.unit.result · test.final.result'), out)
    assert.deepEqual(blockFrom(out, '다시 돌릴 명령  (계층별)', 3), ['다시 돌릴 명령  (계층별)', ...STANDS_IN], out)
    assert.ok(lines.some((l) => l.startsWith(`  ${'unit'.padEnd(12)} node --test u.mjs`)), out)
    for (const layer of ['integration', 'e2e']) {
      assert.ok(lines.includes(`  ${layer.padEnd(12)} 해당 없음으로 판정됐다 — 돌리지 않는다`), `${layer}\n${out}`)
    }

    for (const flow of ['bugfix', 'change']) {
      const other = briefAt(dir, flow, 'unit-green')
      for (const word of ['이 흐름이 이 단계에 요구한다', '다시 돌릴 명령', '최종 검증 단계가 없다']) {
        assert.equal(other.includes(word), false, `${flow} ${word}`)
      }
    }
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('bl I5: bugfix-light unit-green에서 test.final.result는 선언된 증거로 받아지고 원본 경로가 필수이며 bugfix에서는 알림이 난다', () => {
  const { top, dir } = exemptRepo()
  try {
    const first = recordAt(dir, 'r1', BL, 'unit-green', 'test.final.result', 'passed',
      '--summary', 'unit 3 passed', '--artifact', 'u.txt')
    assert.equal(first.status, 0, first.stdout + first.stderr)
    assert.equal(first.stdout.includes('선언한 증거가 아니다'), false, first.stdout)
    const last = parseYaml(readFileSync(evidenceFileOf(dir), 'utf8')).at(-1)
    assert.equal(last.kind, 'test.final.result')
    assert.equal(typeof last.tree, 'string')
    assert.equal(last.producedBy, 'test-execution#unit')

    const before = readFileSync(evidenceFileOf(dir))
    const missing = recordAt(dir, 'r1', BL, 'unit-green', 'test.final.result', 'passed', '--summary', 'unit 3 passed')
    assert.equal(missing.status, 1, missing.stdout + missing.stderr)
    assert.ok(missing.stderr.includes('test.final.result 는 원본 경로가 필수다 — --artifact <경로>'), missing.stderr)
    assert.deepEqual(readFileSync(evidenceFileOf(dir)), before)

    const other = recordAt(dir, 'r1', 'bugfix', 'unit-green', 'test.final.result', 'passed',
      '--summary', 'unit 3 passed', '--artifact', 'u.txt')
    assert.equal(other.status, 0, other.stdout + other.stderr)
    assert.ok(other.stdout.includes('알림: test.final.result 는 unit-green 단계가 남긴다고 선언한 증거가 아니다.'), other.stdout)
  } finally { rmSync(top, { recursive: true, force: true }) }
})

test('bl I6: 임시 저장소로 낸 bugfix-light 명령과 /work 표에 단계 수 · 계층 문단 · 선택 행이 있다', () => {
  const { dir, r } = generateInto('harness-bugfix-light-')
  try {
    assert.equal(r.status, 0, r.stderr)
    const text = readGenerated(dir, '.claude/commands/bugfix-light.md')
    const description = text.match(/^description: (.*)$/m)?.[1]
    assert.ok(description, 'description 줄이 있어야 한다')
    assert.ok(description.startsWith('unit 한 계층에서 재현되는 작은 버그를 계약 고정 · 기준선 · 재현 · red · 수정 · green · 판정 일곱 단계로 끝낸다.'), description)
    assert.ok(text.includes(BL_LEAD_LINE), text)
    assert.ok(text.includes('계층은 전부 필수다'), text)
    assert.equal(text.includes('워크플로 파일에 없는 단계'), false, text)

    const { body } = workParts(readGenerated(dir, '.claude/commands/work.md'))
    const rows = [...body.matchAll(/^\| `([^`]+)` \| (.+) \|$/gm)].map((m) => `${m[1]}\t${m[2]}`)
    assert.ok(rows.includes(`${BL}\tunit 한 계층에서 재현되고 새 모듈 · 문서 영향이 없는 작은 버그 수정`), rows.join('\n'))
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

const BR_A = 'test.unit assertion a > b'
const BR_B = 'test.e2e TypeError c'
const BR_BASELINE = ['change', 'baseline', 'test.baseline.result', 'failed']
const brFailures = (...list) => list.flatMap((f) => ['--failure', f])
const brRecord = (dir, flow, step, kind, status, ...extra) =>
  recordAt(dir, 'r1', flow, step, kind, status, '--summary', '기록', '--artifact', 'x.txt', ...extra)
const brBaselineFailed = (dir, ...list) => {
  const r = brRecord(dir, 'change', 'baseline', 'test.baseline.result', 'failed', ...brFailures(...list))
  assert.equal(r.status, 0, r.stdout + r.stderr)
}
const brGroup = (unit, final) =>
  `        · test.unit.result = ${unit} (from: unit-green)  그리고  test.final.result = ${final} (from: final-verification)`
const BR_COMPARED_TITLE = '기준선과 견준 결과'
const BR_REVIEW_TAIL =
  '  · ⚠가 있거나 원본에 여기 없는 실패가 있으면 판정은 failed다. 기준선의 실패는 후속 항목으로 싣는다 (ADR-0085)'
const BR_BASELINE_TITLE = (n) => `기준선의 실패  (from: baseline · ${n}건)`
const BR_BASELINE_RULES = [
  '  · 테스트 이름과 실패 종류가 둘 다 같은 실패만 기준선의 실패다 (ADR-0085)',
  '  · red 판정에서 이 실패는 빼고 본다',
  '  · 실패가 전부 이 목록에 있으면 결과를 baseline-only로 적고, 실패마다 --failure "<명령 키>[#<대상>] <실패 종류> <테스트 이름>"을 붙인다',
  '  · 이 목록에 없는 실패가 하나라도 있으면 failed다',
]
const BR_RERUN_LINES = [
  '  · 첫 구현보다 먼저 기록한다 — 다음 단계의 기록이 생긴 뒤에는 기록 명령이 거절한다 (ADR-0085)',
  '  · 실패가 있으면 failed로 적고 실패마다 --failure "<명령 키>[#<대상>] <실패 종류> <테스트 이름>"을 붙인다',
]

test('br I1: 기준선 failed 뒤 같은 실패로 적은 최종 검증 baseline-only가 review 안내의 묶음을 성립시키고 견준 결과를 보인다', () => {
  const dir = treeRepo()
  try {
    brBaselineFailed(dir, BR_A, BR_B)
    const unit = brRecord(dir, 'change', 'unit-green', 'test.unit.result', 'passed')
    assert.equal(unit.status, 0, unit.stdout + unit.stderr)
    const final = brRecord(dir, 'change', 'final-verification', 'test.final.result', 'baseline-only', ...brFailures(BR_A, BR_B))
    assert.equal(final.status, 0, final.stdout + final.stderr)
    const records = parseYaml(readFileSync(evidenceFileOf(dir), 'utf8'))
    assert.deepEqual(records.map((r) => [r.kind, r.status]), [
      ['test.baseline.result', 'failed'],
      ['test.unit.result', 'passed'],
      ['test.final.result', 'baseline-only'],
    ])
    assert.deepEqual(records[2].failures, [BR_A, BR_B])

    const r = stepAt(dir, root, 'change', 'review')
    assert.equal(r.status, 0, r.stdout + r.stderr)
    const lines = r.stdout.split('\n')
    assert.ok(lines.some((l) => l.includes('expectAnyOf') && l.endsWith('성립했다')), r.stdout)
    const group = `${brGroup('passed', 'baseline-only')}  ✓`
    const at = lines.indexOf(group)
    assert.notEqual(at, -1, r.stdout)
    assert.ok(lines.slice(at + 1, at + 4).includes('            test.final.result — ✓ 지금 작업 트리에서 나온 것이다'), r.stdout)
    assert.deepEqual(blockFrom(r.stdout, BR_COMPARED_TITLE, 5), [
      BR_COMPARED_TITLE,
      '  · test.final.result (from: final-verification) — 실패 2건',
      `          ✓ ${BR_A}`,
      `          ✓ ${BR_B}`,
      BR_REVIEW_TAIL,
    ])
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('br I2: 기준선에 없는 실패 · 쓸 수 없는 기준선 · 늦은 기준선은 기록 명령이 거절하고 파일을 그대로 두며 최종 검증 failed는 판정이 막힌다', () => {
  const dir = treeRepo()
  try {
    brBaselineFailed(dir, BR_A)
    const before = readFileSync(evidenceFileOf(dir))
    const extra = brRecord(dir, 'change', 'final-verification', 'test.final.result', 'baseline-only', ...brFailures(BR_A, BR_B))
    assert.equal(extra.status, 1, extra.stdout + extra.stderr)
    assert.ok(extra.stderr.includes(`기준선에 없는 실패가 있다 — ${BR_B}. failed로 적는다`), extra.stderr)
    assert.deepEqual(readFileSync(evidenceFileOf(dir)), before)

    const failed = brRecord(dir, 'change', 'final-verification', 'test.final.result', 'failed', ...brFailures(BR_A, BR_B))
    assert.equal(failed.status, 0, failed.stdout + failed.stderr)
    const unit = brRecord(dir, 'change', 'unit-green', 'test.unit.result', 'passed')
    assert.equal(unit.status, 0, unit.stdout + unit.stderr)
    const review = stepAt(dir, root, 'change', 'review')
    assert.equal(review.status, 0, review.stdout + review.stderr)
    assert.ok(review.stdout.includes('아직 성립한 묶음이 없다'), review.stdout)
    assert.equal(review.stdout.split('\n').some((l) => l.startsWith('        · test.') && l.endsWith('✓')), false, review.stdout)
  } finally { rmSync(dir, { recursive: true, force: true }) }

  const none = treeRepo()
  try {
    const r = brRecord(none, 'change', 'final-verification', 'test.final.result', 'baseline-only', ...brFailures(BR_A))
    assert.equal(r.status, 1, r.stdout + r.stderr)
    assert.ok(r.stderr.includes('기준선과 견줄 수 없다 — 기준선 기록이 없다. 실패를 failed로 적는다'), r.stderr)
    assert.equal(existsSync(evidenceFileOf(none)), false)
  } finally { rmSync(none, { recursive: true, force: true }) }

  const passed = treeRepo()
  try {
    const base = brRecord(passed, 'change', 'baseline', 'test.baseline.result', 'passed')
    assert.equal(base.status, 0, base.stdout + base.stderr)
    const before = readFileSync(evidenceFileOf(passed))
    const r = brRecord(passed, 'change', 'final-verification', 'test.final.result', 'baseline-only', ...brFailures(BR_A))
    assert.equal(r.status, 1, r.stdout + r.stderr)
    assert.ok(r.stderr.includes('기준선과 견줄 수 없다 — 기준선이 failed가 아니다 (passed). 실패를 failed로 적는다'), r.stderr)
    assert.deepEqual(readFileSync(evidenceFileOf(passed)), before)
  } finally { rmSync(passed, { recursive: true, force: true }) }

  const late = treeRepo()
  try {
    writeFileSync(evidenceFileOf(late), evidenceText([{ kind: 'changed-files', status: 'recorded', step: 'logic-scaffold' }]))
    const before = readFileSync(evidenceFileOf(late))
    const r = brRecord(late, ...BR_BASELINE, ...brFailures(BR_A))
    assert.equal(r.status, 1, r.stdout + r.stderr)
    assert.ok(r.stderr.includes('기준선은 다음 단계의 기록보다 먼저 있어야 한다 — 이미 logic-scaffold 단계의 기록이 있다'), r.stderr)
    assert.deepEqual(readFileSync(evidenceFileOf(late)), before)
  } finally { rmSync(late, { recursive: true, force: true }) }
})

test('br I3: 네 흐름의 기준선 단계가 자리를 갖고 안내가 다시 돌릴 명령과 기록 규칙을 보이며 뒤 단계 안내가 기준선의 실패를 싣는다', () => {
  assert.equal(headline('', 'change', 'baseline'), '단계  baseline   (change 3/24)')
  assert.equal(headline('', 'bugfix', 'baseline'), '단계  baseline   (bugfix 3/24)')
  assert.equal(headline('', 'change-light', 'baseline'), '단계  baseline   (change-light 2/15)')
  assert.equal(headline('', 'bugfix-light', 'baseline'), '단계  baseline   (bugfix-light 2/7)')

  const dir = evidenceRepo({ records: null })
  try {
    writeFileSync(profileOf(dir), PROFILE_UNIT)
    const r = stepAt(dir, root, 'change', 'baseline')
    assert.equal(r.status, 0, r.stdout + r.stderr)
    const lines = r.stdout.split('\n')
    assert.ok(lines.some((l) => l.startsWith(`  ${'unit'.padEnd(12)} node --test u.mjs`)), r.stdout)
    for (const line of BR_RERUN_LINES) assert.ok(lines.includes(line), `${line}\n${r.stdout}`)
    assert.equal(r.stdout.includes('어느 트리에서 돌렸는지는'), false, r.stdout)
    assert.equal(r.stdout.includes('기준선의 실패  ('), false, r.stdout)

    const final = stepAt(dir, root, 'change', 'final-verification')
    assert.equal(final.status, 0, final.stdout + final.stderr)
    for (const line of BR_RERUN_LINES) assert.equal(final.stdout.split('\n').includes(line), false, line)

    writeFileSync(evidenceFileOf(dir), evidenceText([]))
    brBaselineFailed(dir, BR_A, BR_B)
    const red = stepAt(dir, root, 'change', 'unit-red')
    assert.equal(red.status, 0, red.stdout + red.stderr)
    assert.deepEqual(blockFrom(red.stdout, BR_BASELINE_TITLE(2), 7), [
      BR_BASELINE_TITLE(2),
      `  · ${BR_A}`,
      `  · ${BR_B}`,
      ...BR_BASELINE_RULES,
    ])
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('br I4: 기준선이 없는 옛 기록으로도 review 안내는 지금처럼 성립하고 옛 failed는 막히며 기록 명령은 다른 kind를 거절하지 않는다', () => {
  const ok = evidenceRepo({ records: [unitPassed, finalPassed] })
  try {
    const out = redoStep(ok, 'review')
    assert.ok(out.split('\n').includes(`${brGroup('passed', 'passed')}  ✓`), out)
    assert.equal(out.includes(BR_COMPARED_TITLE), false, out)
  } finally { rmSync(ok, { recursive: true, force: true }) }

  const blocked = evidenceRepo({ records: [unitPassed, { ...finalPassed, status: 'failed' }] })
  try {
    const out = redoStep(blocked, 'review')
    assert.ok(out.includes('아직 성립한 묶음이 없다'), out)
    assert.equal(out.split('\n').some((l) => l.startsWith('        · test.') && l.endsWith('✓')), false, out)
  } finally { rmSync(blocked, { recursive: true, force: true }) }

  const dir = treeRepo()
  try {
    for (const [step, kind, status] of [
      ['unit-green', 'test.unit.result', 'passed'],
      ['final-verification', 'test.final.result', 'failed'],
    ]) {
      const r = brRecord(dir, 'change', step, kind, status)
      assert.equal(r.status, 0, r.stdout + r.stderr)
    }
    const records = parseYaml(readFileSync(evidenceFileOf(dir), 'utf8'))
    assert.equal(records.length, 2)
    for (const record of records) assert.equal(Object.hasOwn(record, 'failures'), false, JSON.stringify(record))
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

const BR_REFROZEN_TITLE = '⚠ 계약을 다시 고정한 뒤의 red다'
const BR_CD = { kind: 'contract-diff', status: 'recorded', step: 'specification' }
const BR_RED = (flow, step) => ({ kind: 'test.unit.red-proof', status: 'confirmed', step, workflow: flow })
const BR_PROCEDURE =
  '  · 절차는 docs/operations.md 1.4.1에 있다 — 구현을 실행 폴더에 패치로 남기고, 껍데기로 되돌리고, red를 확인하고, 패치를 계약과 견주어 다시 적용한다'
const brFirst = (implementation) =>
  `  · ${implementation} 의 구현이 작업 트리에 남아 있으면 테스트가 첫 실행부터 통과한다 — 그것은 red가 아니다`

test('br I5: 다시 고정 뒤 red 안내는 흐름에 스캐폴드 단계가 있으면 그 이름을, 없으면 자격 밖을 말하고 새 confirmed 뒤에 사라진다', () => {
  const dir = evidenceRepo({ records: [BR_CD, BR_RED('change', 'unit-red'), BR_CD] })
  try {
    const out = redoStep(dir, 'unit-red')
    assert.deepEqual(blockFrom(out, BR_REFROZEN_TITLE, 4), [
      BR_REFROZEN_TITLE,
      brFirst('logic'),
      '  · 남은 구현 때문에 rejected면 테스트 설계로 되돌리지 않는다. logic-scaffold 단계를 다시 돌려 껍데기로 돌린 뒤 이 단계를 다시 한다 (ADR-0085)',
      BR_PROCEDURE,
    ])
    assert.equal(lineAt(out, BR_REFROZEN_TITLE, -1), '')

    writeFileSync(evidenceFileOf(dir), evidenceText([BR_CD, BR_RED('change', 'unit-red'), BR_CD, BR_RED('change', 'unit-red')]))
    assert.equal(redoStep(dir, 'unit-red').includes(BR_REFROZEN_TITLE), false)
  } finally { rmSync(dir, { recursive: true, force: true }) }

  const light = evidenceRepo({ records: blRecords([BR_CD, BR_RED(BL, 'unit-red'), BR_CD]) })
  try {
    const r = stepAt(light, root, BL, 'unit-red')
    assert.equal(r.status, 0, r.stdout + r.stderr)
    assert.deepEqual(blockFrom(r.stdout, BR_REFROZEN_TITLE, 3), [
      BR_REFROZEN_TITLE,
      brFirst('logic-fix'),
      '  · 이 흐름에는 구현을 껍데기로 되돌릴 단계가 없다 — 자격 밖이다. 스캐폴드 단계가 있는 흐름으로 처음부터 다시 시작한다 (ADR-0085)',
    ])
    assert.equal(r.stdout.includes('단계를 다시 돌려 껍데기로'), false, r.stdout)
  } finally { rmSync(light, { recursive: true, force: true }) }
})

test('br I6: 기준선 뒤 계약을 다시 고정해도 logic-scaffold 안내의 기준선 조건 아래에는 무효 표시가 없다', () => {
  const baseline = { kind: 'test.baseline.result', status: 'failed', step: 'baseline' }
  const dir = evidenceRepo({ records: [BR_CD, baseline, BR_CD] })
  try {
    const out = redoStep(dir, 'logic-scaffold')
    const at = out.split('\n').findIndex((l) => l.includes('test.baseline.result = failed (from: baseline)'))
    assert.notEqual(at, -1, out)
    assert.ok(out.split('\n')[at].endsWith('✓'), out)
    assert.equal(out.includes('test.baseline.result — ⚠ 이 증거 뒤에'), false, out)
    assert.equal(out.includes('baseline 단계를 다시 돌려'), false, out)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

const NEXT_SPEC_ENTRIES = [
  ['changed-files', 'recorded'],
  ['contract-diff', 'recorded'],
  ['documentation-impact', 'required'],
  ['test.ui.applicability', 'not-applicable'],
  ['test.integration.applicability', 'applicable'],
  ['test.e2e.applicability', 'applicable'],
]
const NEXT_SPEC_ARGS = NEXT_SPEC_ENTRIES.flatMap(([kind, status], i) =>
  [...(i === 0 ? [] : ['--and']), kind, status, '--summary', `요약 ${i + 1}`, '--artifact', `a${i + 1}.md`])
const NEXT_NONE_LINE = '다음 단계  없다 — 진행 순서가 여기서 끝난다. Git 단계는 따로 부른다'
const NEXT_UI_STEPS = ['ui-scaffold', 'ui-design', 'ui-red', 'ui-implementation', 'ui-green'].map((id) => [id, LEAN_NA('ui')])
const NEXT_INT_STEPS = ['integration-design', 'integration-red', 'integration-implementation', 'integration-green']
  .map((id) => [id, LEAN_NA('integration'), [GRANTED_LINE]])
const NEXT_UNIT_RESULT = ['change', 'unit-green', 'test.unit.result', 'passed', '--summary', '3 passed', '--artifact', 'u.txt']

/** 같은 호출을 --next 없이 한 저장소의 출력(plain)과 --next를 준 출력(next)을 낸다. */
function nextPair(records, args) {
  const plainDir = evidenceRepo({ records })
  const nextDir = evidenceRepo({ records })
  const plain = recordAt(plainDir, 'r1', ...args)
  const next = recordAt(nextDir, 'r1', ...args, '--next')
  return { plainDir, nextDir, plain, next }
}

const cleanup = (...dirs) => { for (const d of dirs) rmSync(d, { recursive: true, force: true }) }

test('caller I1: change specification의 증거 여섯을 --and로 적고 --next를 주면 기록 출력 뒤에 baseline 안내가 npm run step과 같은 글자로 이어진다', () => {
  const { plainDir, nextDir, plain, next } = nextPair([], ['change', 'specification', ...NEXT_SPEC_ARGS])
  try {
    assert.equal(plain.status, 0, plain.stdout + plain.stderr)
    assert.equal(next.status, 0, next.stdout + next.stderr)
    assert.equal(next.stderr, '')
    const guide = stepAt(nextDir, root, 'change', 'baseline')
    assert.equal(guide.status, 0, guide.stdout + guide.stderr)
    const expected = [
      plain.stdout,
      ...leanBundle(nextDir, [], ['baseline', '할 일이 있다']).map((l) => `${l}\n`),
      '\n',
      guide.stdout,
    ].join('')
    assert.equal(next.stdout, expected)
    assert.deepEqual(readFileSync(evidenceFileOf(nextDir)), readFileSync(evidenceFileOf(plainDir)))
  } finally { cleanup(plainDir, nextDir) }
})

test('caller I2: 넘어가는 단계 아홉이 이어서 나오고 다음 단계는 e2e-design이며 그 안내가 npm run step과 같다', () => {
  const records = [LEAN_UI_NA, LEAN_INT_NA, LEAN_E2E_APPLICABLE, LEAN_GRANTED]
  const { plainDir, nextDir, plain, next } = nextPair(records, NEXT_UNIT_RESULT)
  try {
    assert.equal(plain.status, 0, plain.stdout + plain.stderr)
    assert.equal(next.status, 0, next.stdout + next.stderr)
    const guide = stepAt(nextDir, root, 'change', 'e2e-design')
    assert.equal(guide.status, 0, guide.stdout + guide.stderr)
    const bundle = leanBundle(nextDir, [...NEXT_UI_STEPS, ...NEXT_INT_STEPS], ['e2e-design', '할 일이 있다'])
    assert.equal(bundle[1], LEAN_BUNDLE_TITLE(9))
    const expected = [plain.stdout, ...bundle.map((l) => `${l}\n`), '\n', guide.stdout].join('')
    assert.equal(next.stdout, expected)
  } finally { cleanup(plainDir, nextDir) }
})

test('caller I3: 승인이 없으면 묶기가 integration-design 앞에서 멈추고 그 단계 안내가 이어진다', () => {
  const records = [LEAN_UI_NA, LEAN_INT_NA, LEAN_E2E_APPLICABLE]
  const { plainDir, nextDir, plain, next } = nextPair(records, NEXT_UNIT_RESULT)
  try {
    assert.equal(plain.status, 0, plain.stdout + plain.stderr)
    assert.equal(next.status, 0, next.stdout + next.stderr)
    const guide = stepAt(nextDir, root, 'change', 'integration-design')
    assert.equal(guide.status, 0, guide.stdout + guide.stderr)
    const bundle = leanBundle(nextDir, NEXT_UI_STEPS, ['integration-design', LEAN_STOP_APPROVAL])
    const expected = [plain.stdout, ...bundle.map((l) => `${l}\n`), '\n', guide.stdout].join('')
    assert.equal(next.stdout, expected)
  } finally { cleanup(plainDir, nextDir) }
})

test('caller I4: 마지막 단계 review에 --next를 주면 다음 단계 없다 한 줄로 끝나고 단계 안내는 없다', () => {
  const args = ['change', 'review', 'review-findings', 'recorded', '--summary', 's', '--artifact', 'r.md']
  const { plainDir, nextDir, plain, next } = nextPair([], args)
  try {
    assert.equal(plain.status, 0, plain.stdout + plain.stderr)
    assert.equal(next.status, 0, next.stdout + next.stderr)
    assert.equal(next.stdout, `${plain.stdout}\n${NEXT_NONE_LINE}\n`)
    assert.doesNotMatch(next.stdout, /^단계 {2}/m)
  } finally { cleanup(plainDir, nextDir) }
})

test('caller I5: --next를 줘도 거절된 기록은 종료 코드 1 · 빈 표준 출력이고 표준 오류와 증거 파일이 --next 없는 호출과 같다', () => {
  const cases = [
    ['status 거절', ['change', 'specification', 'test.ui.applicability', 'nope', '--summary', 's', '--artifact', 'a.md']],
    ['--and 둘째 건 거절', ['change', 'specification', ...LEAN_FIRST, ...LEAN_BAD_STATUS]],
    ['원본 없음 거절', ['change', 'specification', 'changed-files', 'recorded', '--summary', 's']],
  ]
  for (const [label, args] of cases) {
    const { plainDir, nextDir, plain, next } = nextPair([LEAN_E2E_APPLICABLE], args)
    try {
      assert.equal(plain.status, 1, `${label}\n${plain.stdout}${plain.stderr}`)
      assert.equal(next.status, 1, `${label}\n${next.stdout}${next.stderr}`)
      assert.equal(next.stdout, '', label)
      assert.equal(next.stderr, plain.stderr, label)
      assert.deepEqual(readFileSync(evidenceFileOf(nextDir)), readFileSync(evidenceFileOf(plainDir)), label)
    } finally { cleanup(plainDir, nextDir) }
  }
})

test('caller I6: --next --dry-run은 --dry-run만 준 것과 표준 출력 · 종료 코드가 같고 증거 파일을 만들지 않는다', () => {
  const args = ['change', 'specification', ...LEAN_FIRST]
  const plainDir = evidenceRepo({ records: null })
  const nextDir = evidenceRepo({ records: null })
  try {
    const plain = recordAt(plainDir, 'r1', ...args, '--dry-run')
    const next = recordAt(nextDir, 'r1', ...args, '--next', '--dry-run')
    assert.equal(plain.status, 0, plain.stdout + plain.stderr)
    assert.equal(next.status, 0, next.stdout + next.stderr)
    assert.equal(next.stdout, plain.stdout)
    assert.equal(next.stderr, plain.stderr)
    assert.equal(existsSync(evidenceFileOf(nextDir)), false)
  } finally { cleanup(plainDir, nextDir) }
})

test('caller I8: change integration-red 안내는 적는 법 줄 바로 다음에 RECORD_NEXT_HINT 줄이 오고 그다음이 빈 줄이다', () => {
  const dir = evidenceRepo({ records: MOOT_EVIDENCE })
  try {
    const lines = briefAt(dir, 'change', 'integration-red').split('\n')
    const at = lines.findIndex((l) => l.startsWith(LEAN_HOW_PREFIX))
    assert.notEqual(at, -1, lines.join('\n'))
    assert.equal(lines[at + 1], RECORD_NEXT_HINT_LINE)
    assert.equal(lines[at + 2], '')
    assert.equal(lines.filter((l) => l === RECORD_NEXT_HINT_LINE).length, 1)
  } finally { cleanup(dir) }
})

test('caller I9: 임시 저장소로 낸 흐름 명령 열 개와 Codex 진입 문서가 새 문단 · 첫 단계 줄을 담고 옛 문구가 없다', () => {
  const { dir, r } = generateInto('harness-lean-caller-')
  try {
    assert.equal(r.status, 0, r.stderr)
    const bl = readGenerated(dir, '.claude/commands/bugfix-light.md')
    const at = [BL_LEAD_LINE, FLOW_RECORD_NEXT_PARAGRAPH, FLOW_ROLE_HANDOFF_PARAGRAPH, FLOW_CALLER_READS_PARAGRAPH].map((s) => bl.indexOf(s))
    assert.ok(at.every((i) => i !== -1), `${at}\n${bl}`)
    assert.ok(at[0] < at[1] && at[1] < at[2] && at[2] < at[3], String(at))

    const flows = readdirSync(join(root, 'workflows')).filter((f) => f.endsWith('.yaml')).map((f) => f.replace(/\.yaml$/, ''))
    assert.equal(flows.length, 10)
    for (const flow of flows) {
      const text = readGenerated(dir, `.claude/commands/${flow}.md`)
      assert.equal(text.includes('를 읽고 그 순서대로'), false, flow)
      assert.equal(text.includes('직접 확인해야 한다'), false, flow)
      assert.ok(text.includes(FLOW_RECORD_NEXT_PARAGRAPH), flow)
      assert.ok(text.includes(FLOW_ROLE_HANDOFF_PARAGRAPH), flow)
      assert.ok(text.includes(FLOW_CALLER_READS_PARAGRAPH), flow)
      assert.ok(text.includes(FLOW_HUMAN_APPROVAL_PARAGRAPH), flow)
    }

    const codex = readGenerated(dir, '.codex/AGENTS.md')
    const note = CODEX_NOTE_RE.exec(codex)
    assert.ok(note, 'Codex 한 줄이 하네스 경로로 바뀐 채 있어야 한다')
    const lineAt = codex.indexOf(CODEX_FIRST_STEPS_LINE)
    assert.notEqual(lineAt, -1, '첫 단계 줄이 있어야 한다')
    assert.ok(lineAt > note.index + note[0].length, '첫 단계 줄이 Codex 한 줄 뒤에 있어야 한다')
  } finally { cleanup(dir) }
})

const LINT_TITLE = '기록 전에 돌릴 lint'

/** lint 선언 여부를 고르는 임시 저장소. 명령은 표시 파일에 한 줄 남기는 스크립트다. */
function lintFixture({ lint = true } = {}) {
  return execFixture((d) => ({
    ...execUnit(d),
    ...(lint ? { lint: { command: probeCommand(d, { label: 'l' }) } } : {}),
  }))
}

function lintStep(dir, flow, stepId) {
  const r = spawnSync(process.execPath,
    [join(root, 'tooling/briefing/cli.mjs'), flow, stepId, '--profile', execProfile(dir), '--run', 'r1'],
    { cwd: root, encoding: 'utf8', env: CLI_ENV })
  assert.equal(r.status, 0, r.stdout + r.stderr)
  return r.stdout
}

test('rg I1: lint를 선언한 프로파일 파일로 계약 고정 단계 안내가 기록 전에 돌릴 lint 묶음을 낸다', () => {
  const dir = lintFixture()
  try {
    const out = lintStep(dir, 'change', 'specification')
    const lines = out.split('\n')
    const at = lines.indexOf(LINT_TITLE)
    assert.notEqual(at, -1, out)
    assert.equal(lines[at + 1], `  ${probeCommand(dir, { label: 'l' })}   ←  demo`, out)
    assert.equal(lines[at + 2], `  돌리는 법  npm run exec -- lint --name specification-lint --profile ${execProfile(dir)} --run r1`, out)
    assert.equal(lines[at + 3], '  · contract-diff를 적기 전에 돌린다 — 계약 문서를 다 쓴 뒤다 (ADR-0086)', out)
    assert.equal(lines[at + 6], '', out)
    assert.equal(lines[at + 7], '남겨야 하는 증거', out)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('rg I1: lint를 선언한 프로파일 파일로 최종 검증 안내가 lint 두 줄과 둘째 --artifact를 낸다', () => {
  const dir = lintFixture()
  try {
    const lines = finalVerification(dir)
    const at = lines.findIndex((l) => l.startsWith('  lint '))
    assert.notEqual(at, -1, lines.join('\n'))
    assert.equal(lines[at], `  lint         ${probeCommand(dir, { label: 'l' })}   ←  demo`)
    assert.equal(lines[at + 1], `               돌리는 법  npm run exec -- lint --name final-verification-lint --profile ${execProfile(dir)} --run r1`)
    assert.ok(lines[at + 2].startsWith('  어느 트리에서 돌렸는지는'), lines.join('\n'))
    const how = lines.find((l) => l.includes('적는 법    npm run record'))
    assert.ok(how.includes('--artifact .harness/runs/r1/final-verification-unit.txt --artifact .harness/runs/r1/final-verification-lint.txt'), how)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('rg I2: lint를 선언하지 않은 프로파일의 계약 고정 · 최종 검증 · 기준선 안내에는 lint 줄이 없다', () => {
  const dir = lintFixture({ lint: false })
  try {
    for (const stepId of ['specification', 'final-verification', 'baseline']) {
      const out = lintStep(dir, 'change', stepId)
      assert.equal(out.includes(LINT_TITLE), false, stepId)
      assert.equal(out.split('\n').some((l) => l.startsWith('  lint ')), false, `${stepId}\n${out}`)
      assert.equal(out.includes('final-verification-lint'), false, stepId)
    }
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('rg I2: lint를 선언한 프로파일이어도 기준선 안내에는 lint 줄이 없다', () => {
  const dir = lintFixture()
  try {
    const out = lintStep(dir, 'change', 'baseline')
    assert.ok(out.includes('다시 돌릴 명령'), out)
    assert.equal(out.split('\n').some((l) => l.startsWith('  lint ')), false, out)
    assert.equal(out.includes('-lint.txt'), false, out)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('rg I3: lint를 선언한 프로파일의 bugfix-light unit-green 안내가 lint 줄과 unit-green-lint 이름을 낸다', () => {
  const dir = lintFixture()
  try {
    const lines = lintStep(dir, 'bugfix-light', 'unit-green').split('\n')
    const at = lines.findIndex((l) => l.startsWith('  lint '))
    assert.notEqual(at, -1, lines.join('\n'))
    assert.ok(lines[at + 1].includes('--name unit-green-lint'), lines.join('\n'))
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

function lintValidateProfile(keys) {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'harness-lint-key-')))
  mkdirSync(join(dir, '.agent-harness'), { recursive: true })
  const commands = Object.fromEntries(keys.map((k) => [k, { command: 'echo x' }]))
  writeFileSync(profileOf(dir), JSON.stringify({ schemaVersion: 1, id: 'demo', kind: 'repository', namespace: 'demo', packs: [], commands }))
  return dir
}

test('rg I4: lint를 선언한 프로파일을 검증 CLI가 받아들인다', () => {
  const dir = lintValidateProfile(['test.unit', 'lint'])
  try {
    const r = validateProfile(dir)
    assert.equal(/commands "lint"/.test(r.stdout + r.stderr), false, r.stdout + r.stderr)
    assert.equal(r.status, 0, r.stdout + r.stderr)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('rg I4: lint.docs 키는 고정 메시지로 막힌다', () => {
  const dir = lintValidateProfile(['test.unit', 'lint.docs'])
  try {
    const r = validateProfile(dir)
    assert.notEqual(r.status, 0, r.stdout + r.stderr)
    assert.ok((r.stdout + r.stderr).includes('commands "lint.docs": 어느 변형의 commandKey도 아니고 규약 키도 아니다.'), r.stdout + r.stderr)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

// unit 계층의 해당 없음 (ADR-0087). 계약 docs/specs/unit-not-applicable.md의 integration 표 I1–I9.

const usVerdict = (layer, status) => ({ kind: `test.${layer}.applicability`, status })
const US_UNIT_NA = usVerdict('unit', 'not-applicable')
const US_E2E_RED = { kind: 'test.e2e.red-proof', status: 'confirmed', step: 'e2e-red' }
const US_E2E_PASSED = { kind: 'test.e2e.result', status: 'passed', step: 'e2e-green' }
const US_VERDICTS = [US_UNIT_NA, usVerdict('ui', 'not-applicable'), usVerdict('integration', 'not-applicable'), usVerdict('e2e', 'applicable')]
/** unit을 넘어간 변경이 판정으로 갈 조건을 모두 채운 증거. */
const US_COMPLETE = [...US_VERDICTS, GRANTED, US_E2E_RED, US_E2E_PASSED]
const US_ALL_NA = ['unit', 'ui', 'integration', 'e2e'].map((layer) => usVerdict(layer, 'not-applicable'))

const US_ALL_SKIPPED = [
  '',
  '알림: 네 계층이 모두 해당 없음으로 판정됐다 — 승인이 있어도 판정으로 갈 수 없다 (ADR-0087).',
  '  바뀐 것을 확인할 계층을 다시 판정하거나, 멈추고 사람에게 알린다',
]
const US_ALL_SKIPPED_HEAD = US_ALL_SKIPPED[1]

const US_REFUSE_APPROVAL = '사람의 승인 기록이 없다 (approval-record = granted · specification 단계)'
const US_REFUSE_NO_LAYER = 'ui · integration · e2e 가운데 해당 있음으로 판정된 계층이 없다'
const US_REFUSE_NO_RESULT = 'e2e 계층이 해당 없음이 아닌데 통과한 결과가 없다 (test.e2e.result)'
const US_REFUSE_NO_RED = '해당 있음인 계층 가운데 실패를 먼저 확인한 것이 없다 (test.<계층>.red-proof = confirmed)'
const usRefusal = (...texts) =>
  ['적지 않았다.', ...texts.map((t) => `  unit 계층을 넘어간 변경의 판정을 passed로 적을 수 없다 — ${t} (ADR-0087)`)].join('\n') + '\n'

const usVerdictRecord = (dir, status, flow = 'change', ...extra) =>
  recordAt(dir, 'r1', flow, 'review', 'review-verdict', status, '--summary', '판정', '--artifact', 'r.md', ...extra)

test('us I1: unit 해당 없음을 적으면 종료 코드 0으로 승인 알림과 적는 법을 낸다', () => {
  const dir = evidenceRepo({ records: null })
  try {
    const r = recordApplicability(dir, 'unit')
    assert.equal(r.status, 0, r.stdout + r.stderr)
    assertEndsWith(r.stdout, recordNotice('unit', dir))
    assert.equal(r.stdout.includes(US_ALL_SKIPPED_HEAD), false, r.stdout)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('us I1: unit 해당 없음과 승인을 함께 적으면 ✓ 줄을 낸다', () => {
  const dir = evidenceRepo({ records: null })
  try {
    const r = recordApplicability(dir, 'unit', '--and', 'approval-record', 'granted', '--summary', '승인', '--artifact', 'ok.md')
    assert.equal(r.status, 0, r.stdout + r.stderr)
    assertEndsWith(r.stdout, [...recordNotice('unit', dir).slice(0, 2), RECORD_GRANTED])
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

for (const last of ['unit', 'ui', 'e2e']) {
  test(`us I2: 넷째 해당 없음(${last})을 적는 순간에만 「네 계층이 모두」 알림이 한 번 나온다`, () => {
    const dir = evidenceRepo({ records: null })
    try {
      for (const layer of ['unit', 'ui', 'integration', 'e2e'].filter((l) => l !== last)) {
        const early = recordApplicability(dir, layer)
        assert.equal(early.status, 0, early.stdout + early.stderr)
        assert.equal(early.stdout.includes(US_ALL_SKIPPED_HEAD), false, `${layer}\n${early.stdout}`)
      }
      const r = recordApplicability(dir, last)
      assert.equal(r.status, 0, r.stdout + r.stderr)
      assert.equal(r.stdout.split('\n').filter((l) => l === US_ALL_SKIPPED_HEAD).length, 1, r.stdout)
      // 승인 알림 뒤에 온다. ui는 승인 알림이 없다.
      assertEndsWith(r.stdout, US_ALL_SKIPPED)
    } finally { rmSync(dir, { recursive: true, force: true }) }
  })
}

test('us I2: 네 판정을 한 호출로 적어도 알림은 한 번이고 하나가 해당 있음이면 없다', () => {
  const batch = (e2e) => {
    const dir = evidenceRepo({ records: null })
    try {
      const rest = [['ui', 'not-applicable'], ['integration', 'not-applicable'], ['e2e', e2e]]
        .flatMap(([layer, status]) => ['--and', `test.${layer}.applicability`, status, '--summary', '판정', '--artifact', 'x.md'])
      const r = recordApplicability(dir, 'unit', ...rest)
      assert.equal(r.status, 0, r.stdout + r.stderr)
      return r.stdout.split('\n').filter((l) => l === US_ALL_SKIPPED_HEAD).length
    } finally { rmSync(dir, { recursive: true, force: true }) }
  }
  assert.equal(batch('not-applicable'), 1)
  assert.equal(batch('applicable'), 0)
})

const US_REFUSALS = {
  '승인 없음': { records: US_COMPLETE.filter((r) => r !== GRANTED), texts: [US_REFUSE_APPROVAL] },
  '결과 없음': { records: US_COMPLETE.filter((r) => r !== US_E2E_PASSED), texts: [US_REFUSE_NO_RESULT] },
  'moot만 있음': {
    records: US_COMPLETE.map((r) => (r === US_E2E_RED ? { ...r, status: 'moot' } : r)),
    texts: [US_REFUSE_NO_RED],
  },
  '네 계층이 모두 해당 없음': { records: [...US_ALL_NA, GRANTED], texts: [US_REFUSE_NO_LAYER] },
  '승인도 결과도 없음': {
    records: US_COMPLETE.filter((r) => r !== GRANTED && r !== US_E2E_PASSED),
    texts: [US_REFUSE_APPROVAL, US_REFUSE_NO_RESULT],
  },
}

for (const [name, { records, texts }] of Object.entries(US_REFUSALS)) {
  test(`us I3: ${name}이면 review-verdict passed가 종료 코드 1이고 증거 파일은 그대로다`, () => {
    const dir = evidenceRepo({ records })
    try {
      const before = readFileSync(evidenceFileOf(dir))
      for (const extra of [[], ['--dry-run']]) {
        const r = usVerdictRecord(dir, 'passed', 'change', ...extra)
        assert.equal(r.status, 1, r.stdout + r.stderr)
        assert.equal(r.stdout, '')
        assert.equal(r.stderr, usRefusal(...texts))
        assert.deepEqual(readFileSync(evidenceFileOf(dir)), before)
      }
    } finally { rmSync(dir, { recursive: true, force: true }) }
  })
}

test('us I3: 여러 건을 함께 적는 호출은 passed 판정이 거절되면 묶음 전체를 적지 않는다', () => {
  const dir = evidenceRepo({ records: US_COMPLETE.filter((r) => r !== GRANTED) })
  try {
    const before = readFileSync(evidenceFileOf(dir))
    const r = recordAt(dir, 'r1', 'change', 'review', 'review-findings', 'recorded', '--summary', '의견', '--artifact', 'f.md',
      '--and', 'review-verdict', 'passed', '--summary', '판정', '--artifact', 'r.md')
    assert.equal(r.status, 1, r.stdout + r.stderr)
    assert.ok(r.stderr.includes(US_REFUSE_APPROVAL), r.stderr)
    assert.deepEqual(readFileSync(evidenceFileOf(dir)), before)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

for (const flow of ['bugfix', 'change-light']) {
  test(`us I3: ${flow} 흐름의 판정도 같은 까닭으로 거절한다`, () => {
    const dir = evidenceRepo({ records: US_COMPLETE.filter((r) => r !== GRANTED).map((r) => ({ ...r, workflow: flow })) })
    try {
      const r = usVerdictRecord(dir, 'passed', flow)
      assert.equal(r.status, 1, r.stdout + r.stderr)
      assert.equal(r.stderr, usRefusal(US_REFUSE_APPROVAL))
    } finally { rmSync(dir, { recursive: true, force: true }) }
  })
}

const usLastVerdict = (dir) =>
  parseYaml(readFileSync(evidenceFileOf(dir), 'utf8')).findLast((r) => r.kind === 'review-verdict')?.status

test('us I4: 조건을 모두 채우면 passed가 적힌다. 수동 검증 결과도 결과로 센다', () => {
  const manual = [
    ...US_VERDICTS.filter((r) => r.kind !== 'test.integration.applicability'),
    usVerdict('integration', 'applicable'),
    GRANTED, US_E2E_RED, US_E2E_PASSED,
    { kind: 'test.integration.manual-result', status: 'passed', step: 'integration-green' },
  ]
  for (const records of [US_COMPLETE, manual]) {
    const dir = evidenceRepo({ records })
    try {
      const r = usVerdictRecord(dir, 'passed')
      assert.equal(r.status, 0, r.stdout + r.stderr)
      assert.equal(r.stderr, '')
      assert.equal(usLastVerdict(dir), 'passed')
    } finally { rmSync(dir, { recursive: true, force: true }) }
  }
})

test('us I4: 조건이 모자라도 failed 판정은 적힌다', () => {
  const dir = evidenceRepo({ records: US_ALL_NA })
  try {
    const r = usVerdictRecord(dir, 'failed')
    assert.equal(r.status, 0, r.stdout + r.stderr)
    assert.equal(usLastVerdict(dir), 'failed')
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

const US_UNTOUCHED = {
  'unit 판정 기록이 없는 옛 증거': { flow: 'change', records: [usVerdict('e2e', 'applicable')] },
  'unit이 해당 있음': { flow: 'change', records: [usVerdict('unit', 'applicable')] },
  '갈래가 없는 흐름(bugfix-light)': { flow: 'bugfix-light', records: [{ ...US_UNIT_NA, workflow: 'bugfix-light' }] },
}

for (const [name, { flow, records }] of Object.entries(US_UNTOUCHED)) {
  test(`us I5: ${name}에서 review-verdict passed는 지금처럼 종료 코드 0이다`, () => {
    const dir = evidenceRepo({ records })
    try {
      const r = usVerdictRecord(dir, 'passed', flow)
      assert.equal(r.status, 0, r.stdout + r.stderr)
      assert.equal(r.stderr, '')
      assert.equal(usLastVerdict(dir), 'passed')
    } finally { rmSync(dir, { recursive: true, force: true }) }
  })
}

const US_BASELINE = [
  { kind: 'contract-diff', status: 'recorded' },
  { kind: 'test.baseline.result', status: 'passed', step: 'baseline' },
]
const US_UNIT_PENDING = 'unit 계층이 해당 없음으로 판정됐다 — 아직 넘어갈 수 없다'
const US_UNIT_MISSING = '  ⚠ 사람의 승인 기록이 없다 — unit 계층의 해당 없음은 approval-record = granted가 있어야 넘어간다 (ADR-0087)'
const US_UNIT_JUDGE_MISSING = '  ⚠ 사람의 승인 기록이 없다 — unit 계층의 해당 없음은 approval-record = granted가 있어야 판정을 통과한다'
const US_PASS_UNIT = [
  PASS_TITLE,
  '  unit 계층이 이 변경에 해당 없다고 판정됐다 (ADR-0038)',
  '  역할을 부르지 않고 증거도 남기지 않는다. 다음 단계로 간다.',
]
const usUnitSteps = () =>
  ['unit-design', 'unit-red', 'logic', 'unit-green'].map((id) => [id, LEAN_NA('unit'), [GRANTED_LINE]])

test('us I6: 승인된 실행의 logic-scaffold 안내가 unit 단계를 묶고 ui가 해당 있음이면 ui-scaffold를 가리킨다', () => {
  const dir = evidenceRepo({
    records: [...US_BASELINE, US_UNIT_NA, GRANTED, usVerdict('ui', 'applicable'), LEAN_INT_APPLICABLE, LEAN_E2E_APPLICABLE],
  })
  try {
    const before = readFileSync(evidenceFileOf(dir))
    const r = stepAt(dir, root, 'change', 'logic-scaffold')
    assert.equal(r.status, 0, r.stdout + r.stderr)
    assert.deepEqual(blockFrom(r.stdout, PASS_TITLE, 3), US_PASS_UNIT)
    assertLeanBundle(r.stdout, leanBundle(dir, usUnitSteps(), ['ui-scaffold', '할 일이 있다']))
    assert.deepEqual(readFileSync(evidenceFileOf(dir)), before)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('us I6: ui도 해당 없음이면 ui 단계까지 묶고 integration-design을 가리킨다', () => {
  const dir = evidenceRepo({
    records: [...US_BASELINE, US_UNIT_NA, GRANTED, LEAN_UI_NA, LEAN_INT_APPLICABLE, LEAN_E2E_APPLICABLE],
  })
  try {
    const r = stepAt(dir, root, 'change', 'logic-scaffold')
    assert.equal(r.status, 0, r.stdout + r.stderr)
    const ui = ['ui-scaffold', 'ui-design', 'ui-red', 'ui-implementation', 'ui-green'].map((id) => [id, LEAN_NA('ui')])
    assertLeanBundle(r.stdout, leanBundle(dir, [...usUnitSteps(), ...ui], ['integration-design', '할 일이 있다']))
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('us I7: 승인 없는 실행의 logic-scaffold 안내는 할 일 대신 적는 법을 낸다', () => {
  const dir = evidenceRepo({ records: [...US_BASELINE, US_UNIT_NA, usVerdict('ui', 'applicable')] })
  try {
    const r = stepAt(dir, root, 'change', 'logic-scaffold')
    assert.equal(r.status, 0, r.stdout + r.stderr)
    assert.deepEqual(blockFrom(r.stdout, US_UNIT_PENDING, 4), [
      US_UNIT_PENDING,
      US_UNIT_MISSING,
      howToOf(dir),
      '  이 단계를 수행하지 않고 증거도 남기지 않는다.',
    ])
    const lines = r.stdout.split('\n')
    for (const title of ['돌릴 명령', '이 계층의 규약', '남겨야 하는 증거', PASS_TITLE]) {
      assert.equal(lines.includes(title), false, `${title}\n${r.stdout}`)
    }
    assertNoLeanBundle(r.stdout)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('us I7: 변경이 면제 경로 안이어도 unit의 승인 줄은 남는다', () => {
  const { top, dir } = exemptRepo({ records: [US_UNIT_NA, ...E2E_ONLY_NA] })
  try {
    changeInside(top)
    const review = briefAt(dir, 'change', 'review')
    const title = `${APPROVAL_TITLE}  (unit 계층)`
    assert.deepEqual(blockFrom(review, title, 3), [title, US_UNIT_JUDGE_MISSING, howToOf(dir)])
    assert.ok(review.split('\n').includes(EXEMPT_TITLE), review)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('us I7: 면제 경로 안의 변경에서도 unit 해당 없음을 적으면 승인이 없다고 알린다', () => {
  const { top, dir } = exemptRepo({ records: [] })
  try {
    changeInside(top)
    const r = recordApplicability(dir, 'unit')
    assert.equal(r.status, 0, r.stdout + r.stderr)
    assertEndsWith(r.stdout, recordNotice('unit', dir))
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

const US_CROSS_TITLE = '⚠ unit 계층을 해당 없음으로 판정했는데 unit 계층 파일이 바뀌었다'
const US_CROSS_CLOSING = '  계약 고정 단계의 판정을 다시 본다 — unit 계층의 둘째 질문 (ADR-0073 · ADR-0087)'
const US_CROSS_UNKNOWN = '⚠ unit 계층 판정과 변경을 대조하지 못했다 — 작업 트리의 변경을 구하지 못했다: '
const US_CROSS_BLOCK = ['', US_CROSS_TITLE, '    tests/a.unit.test.ts', '    tests/deep/b.unit.test.ts', US_CROSS_CLOSING]

/** unit 패턴이 통합 파일까지 맞는 저장소. 통합 계층의 파일은 unit 경고에서 빠져야 한다. */
function usCrossRepo({ records = [US_UNIT_NA], repo = true } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'harness-unit-cross-'))
  mkdirSync(join(dir, '.agent-harness'))
  mkdirSync(join(dir, 'tests'))
  mkdirSync(join(dir, '.harness/runs/r1'), { recursive: true })
  const layer = (name, pattern) => `    ${name}:\n      libraries: ["node:test"]\n      filePatterns: [${JSON.stringify(pattern)}]\n`
  writeFileSync(join(dir, '.agent-harness/profile.yaml'),
    `id: demo\nkind: repository\npacks: []\ntesting:\n  layers:\n${layer('unit', 'tests/**/*.test.ts')}${layer('integration', CROSS_PATTERN)}`)
  writeFileSync(join(dir, '.gitignore'), '.harness/\n')
  writeFileSync(join(dir, 'tests/a.unit.test.ts'), 'a\n')
  writeFileSync(join(dir, 'tests/a.integration.test.ts'), 'a\n')
  writeFileSync(join(dir, 'README.md'), 'r\n')
  writeFileSync(evidenceFileOf(dir), evidenceText(records))
  if (repo) {
    git(dir, 'init', '-q')
    git(dir, 'add', '-A')
    git(dir, 'commit', '-q', '-m', 'init')
  }
  return dir
}

function usDirty(dir) {
  writeFileSync(join(dir, 'tests/a.unit.test.ts'), 'changed\n')
  writeFileSync(join(dir, 'tests/a.integration.test.ts'), 'changed\n')
  writeFileSync(join(dir, 'README.md'), 'changed\n')
  mkdirSync(join(dir, 'tests/deep'), { recursive: true })
  writeFileSync(join(dir, 'tests/deep/b.unit.test.ts'), 'new\n')
}

test('us I8: unit 파일이 바뀐 작업 트리에서 판정 안내가 경고 한 묶음을 내고 종료 코드와 증거 파일은 그대로다', () => {
  const dir = usCrossRepo()
  try {
    const before = readFileSync(evidenceFileOf(dir))
    usDirty(dir)
    const r = stepCli(dir, 'change', 'review')
    assert.equal(r.status, 0, r.stderr)
    assert.deepEqual(blockFrom(r.stdout, US_CROSS_TITLE, 4), US_CROSS_BLOCK.slice(1))
    assert.equal(lineAt(r.stdout, US_CROSS_TITLE, -1), '')
    assert.equal(r.stdout.split('\n').filter((l) => l === US_CROSS_TITLE).length, 1)
    assert.deepEqual(readFileSync(evidenceFileOf(dir)), before)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('us I8: 통합 경고가 함께 있으면 unit 경고는 그 바로 뒤에 온다', () => {
  const dir = usCrossRepo({ records: [US_UNIT_NA, usVerdict('integration', 'not-applicable')] })
  try {
    usDirty(dir)
    const r = stepCli(dir, 'change', 'review')
    assert.equal(r.status, 0, r.stderr)
    assert.deepEqual(blockFrom(r.stdout, CROSS_TITLE, 3 + US_CROSS_BLOCK.length), [
      CROSS_TITLE,
      '    tests/a.integration.test.ts',
      CROSS_CLOSING,
      ...US_CROSS_BLOCK,
    ])
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('us I8: unit이 해당 있음이면 경고가 없고 git 저장소가 아니면 대조하지 못했다고 한 줄을 낸다', () => {
  const applicable = usCrossRepo({ records: [usVerdict('unit', 'applicable')] })
  const bare = usCrossRepo({ repo: false })
  try {
    usDirty(applicable)
    const quiet = stepCli(applicable, 'change', 'review')
    assert.equal(quiet.status, 0, quiet.stderr)
    assert.equal(quiet.stdout.includes(US_CROSS_TITLE), false, quiet.stdout)
    const r = stepCli(bare, 'change', 'review')
    assert.equal(r.status, 0, r.stderr)
    assert.equal(r.stdout.split('\n').filter((l) => l.startsWith(US_CROSS_UNKNOWN)).length, 1, r.stdout)
  } finally {
    rmSync(applicable, { recursive: true, force: true })
    rmSync(bare, { recursive: true, force: true })
  }
})

/** 검증기는 자기 위치의 저장소를 읽는다. 흐름을 고쳐 보려면 하네스 사본이 필요하다. */
function harnessCopy() {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'harness-unit-validate-')))
  const skipped = new Set(['.git', '.harness', 'node_modules'])
  for (const name of readdirSync(root)) {
    if (!skipped.has(name)) cpSync(join(root, name), join(dir, name), { recursive: true })
  }
  symlinkSync(realpathSync(join(root, 'node_modules')), join(dir, 'node_modules'), 'dir')
  return dir
}

const usValidate = (dir) =>
  spawnSync(process.execPath, ['tooling/validators/validate.mjs'], { cwd: dir, encoding: 'utf8', env: CLI_ENV })

/** change 흐름의 한 단계에서 조건 줄 하나(첫 것)를 뺀다. 못 찾으면 단언 실패다. */
function usDropLine(dir, stepId, needle) {
  const path = join(dir, 'workflows/change.yaml')
  const lines = readFileSync(path, 'utf8').split('\n')
  const start = lines.indexOf(`  - id: ${stepId}`)
  assert.notEqual(start, -1, stepId)
  const at = lines.findIndex((l, i) => i > start && l.includes(needle))
  const end = lines.findIndex((l, i) => i > start && l.startsWith('    produces:'))
  assert.ok(at !== -1 && at < end, `${stepId}: ${needle}`)
  lines.splice(at, 1)
  writeFileSync(path, lines.join('\n'))
}

const US_VALIDATE_CASES = {
  '승인 조건': {
    stepId: 'unit-design',
    needle: 'evidence: approval-record',
    message: 'step:unit-design: unit 해당 없음 묶음에 approval-record = granted가 없다. 승인 없이 unit을 넘어간다. (ADR-0087)',
  },
  '해당 없음 조건': {
    stepId: 'unit-design',
    needle: 'evidence: test.unit.applicability',
    message: 'step:unit-design: test.unit.applicability = not-applicable 묶음이 없다. unit을 넘어간 실행이 이 단계에서 선다. (ADR-0087)',
  },
  '기준선 조건': {
    stepId: 'logic-scaffold',
    // 해당 없음 묶음의 첫 기준선 줄이다. 한 줄짜리 묶음(`- conditions: [...]`)에는 맞지 않는다.
    needle: '          - { evidence: test.baseline.result',
    message: 'step:logic-scaffold: unit 해당 없음 묶음에 기준선 또는 최종 검증 조건이 빠졌다. (ADR-0087)',
  },
}

test('us I9: 고치지 않은 하네스 사본은 validate를 통과한다', () => {
  const dir = harnessCopy()
  try {
    const r = usValidate(dir)
    assert.equal(r.status, 0, r.stdout + r.stderr)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

for (const [name, { stepId, needle, message }] of Object.entries(US_VALIDATE_CASES)) {
  test(`us I9: ${name}을 뺀 흐름에서 validate가 종료 코드 1과 고정 글자를 낸다`, () => {
    const dir = harnessCopy()
    try {
      usDropLine(dir, stepId, needle)
      const r = usValidate(dir)
      assert.equal(r.status, 1, r.stdout + r.stderr)
      assert.ok((r.stdout + r.stderr).includes(message), r.stdout + r.stderr)
    } finally { rmSync(dir, { recursive: true, force: true }) }
  })
}

const TC_TITLE = '돈 테스트 수  (기준선과 견준 것)'
const TC_TAIL = [
  '  · 줄었거나 0개면 까닭이 계약이나 diff로 설명되는지 본다. 설명되지 않으면 판정은 failed다 (ADR-0088)',
  '  · 견주지 못한 명령과 여기 없는 명령은 줄지 않았다는 뜻이 아니다 — 두 원본의 러너 요약을 읽어 직접 견준다',
]
const TC_DROPPED = 'test.unit — 돈 테스트가 기준선 12개에서 9개로 줄었다'
const TC_DROPPED_TARGET = 'test.e2e#web — 돈 테스트가 기준선 14개에서 3개로 줄었다'
const TC_ZERO = (place) => `${place} — 돈 테스트가 0개다. 통과로 끝났어도 확인한 것이 없다`
const TC_NO_BASELINE = '알림: 기준선에 돈 테스트 수(--count)가 없다 — 최종 검증이 견주지 못한다'
const TC_NO_COUNTS = '돈 테스트 수를 견주지 못했다 — 기준선에도 이 기록에도 돈 테스트 수가 없다'
const tcCounts = (...list) => list.flatMap((c) => ['--count', c])
const tcNotices = (stdout) => stdout.split('\n').filter((l) => l.startsWith('알림:'))
const tcRecords = (dir) => (existsSync(evidenceFileOf(dir)) ? parseYaml(readFileSync(evidenceFileOf(dir), 'utf8')) : [])

/** 종료 코드 0을 단언하고 결과를 돌려준다. */
function tcRecord(dir, flow, step, kind, status, ...extra) {
  const r = brRecord(dir, flow, step, kind, status, ...extra)
  assert.equal(r.status, 0, r.stdout + r.stderr)
  return r
}
const tcBaseline = (dir, ...counts) => tcRecord(dir, 'change', 'baseline', 'test.baseline.result', 'passed', ...tcCounts(...counts))
const tcFinal = (dir, ...counts) => tcRecord(dir, 'change', 'final-verification', 'test.final.result', 'passed', ...tcCounts(...counts))
const tcUnit = (dir) => tcRecord(dir, 'change', 'unit-green', 'test.unit.result', 'passed')

function tcReview(dir, flow = 'change') {
  const r = stepAt(dir, root, flow, 'review')
  assert.equal(r.status, 0, r.stdout + r.stderr)
  return r.stdout
}

test('tc I1: 기준선과 최종 검증에 준 --count가 증거 파일의 counts에 준 순서대로 남고 다시 읽힌다', () => {
  const dir = treeRepo()
  try {
    const before = ['test.unit 12', 'test.e2e#web 14', 'test.integration unknown']
    const after = ['test.unit 13', 'test.e2e#web 14', 'test.integration 0']
    tcBaseline(dir, ...before)
    tcFinal(dir, ...after)
    assert.deepEqual(tcRecords(dir).map((r) => [r.kind, r.counts]), [
      ['test.baseline.result', before],
      ['test.final.result', after],
    ])
  } finally { cleanup(dir) }
})

test('tc I2: 기준선보다 줄어든 최종 검증은 적히고 종료 코드 0으로 자리와 두 수를 알린다', () => {
  const dir = treeRepo()
  try {
    tcBaseline(dir, 'test.unit 12', 'test.e2e#web 14', 'test.integration 5')
    const r = tcFinal(dir, 'test.unit 9', 'test.e2e#web 3', 'test.integration 6')
    assert.deepEqual(tcNotices(r.stdout), [`알림: ${TC_DROPPED}`, `알림: ${TC_DROPPED_TARGET}`])
    assert.ok(r.stdout.endsWith(`\n\n알림: ${TC_DROPPED}\n\n알림: ${TC_DROPPED_TARGET}\n`), r.stdout)
    assert.equal(tcRecords(dir).at(-1).kind, 'test.final.result')
  } finally { cleanup(dir) }
})

test('tc I2: --dry-run도 줄어든 것을 알리고 증거 파일을 고치지 않는다', () => {
  const dir = treeRepo()
  try {
    tcBaseline(dir, 'test.unit 12')
    const before = readFileSync(evidenceFileOf(dir))
    const r = tcRecord(dir, 'change', 'final-verification', 'test.final.result', 'passed', ...tcCounts('test.unit 9'), '--dry-run')
    assert.deepEqual(tcNotices(r.stdout), [`알림: ${TC_DROPPED}`])
    assert.deepEqual(readFileSync(evidenceFileOf(dir)), before)
  } finally { cleanup(dir) }
})

test('tc I3: 0개인 최종 검증은 종료 코드 0으로 줄어든 것과 0개를 차례로 알린다', () => {
  const dir = treeRepo()
  try {
    tcBaseline(dir, 'test.unit 12')
    const r = tcFinal(dir, 'test.unit 0')
    assert.deepEqual(tcNotices(r.stdout), [
      '알림: test.unit — 돈 테스트가 기준선 12개에서 0개로 줄었다',
      `알림: ${TC_ZERO('test.unit')}`,
    ])
    assert.deepEqual(tcRecords(dir).at(-1).counts, ['test.unit 0'])
  } finally { cleanup(dir) }
})

test('tc I3: 0개인 기준선과 수가 없는 기준선은 종료 코드 0으로 적히고 알린다', () => {
  const zero = treeRepo()
  const none = treeRepo()
  try {
    assert.deepEqual(tcNotices(tcBaseline(zero, 'test.unit 0', 'test.integration 5').stdout), [`알림: ${TC_ZERO('test.unit')}`])
    assert.deepEqual(tcNotices(tcBaseline(none).stdout), [TC_NO_BASELINE])
    assert.equal(tcRecords(none).length, 1)
  } finally { cleanup(zero, none) }
})

test('tc I3: 수의 알림은 기준선 실패 목록의 알림 뒤에 온다', () => {
  const dir = treeRepo()
  try {
    const r = tcRecord(dir, 'change', 'baseline', 'test.baseline.result', 'failed')
    const notices = tcNotices(r.stdout)
    assert.equal(notices.length, 2, r.stdout)
    assert.equal(notices[1], TC_NO_BASELINE)
  } finally { cleanup(dir) }
})

const TC_REFUSALS = [
  {
    name: '모양이 틀린 수',
    args: ['change', 'final-verification', 'test.final.result', 'passed', ...tcCounts('test.unit 1,204')],
    text: '--count 값의 모양이 틀렸다 — "<명령 키>[#<대상>] <수>", 수를 모르면 unknown (test.unit 1,204)',
  },
  {
    name: '빈 값',
    args: ['change', 'final-verification', 'test.final.result', 'passed', ...tcCounts('test.unit 12', '  ')],
    text: '--count 값의 모양이 틀렸다 — "<명령 키>[#<대상>] <수>", 수를 모르면 unknown ()',
  },
  {
    name: '허용되지 않는 kind',
    args: ['change', 'unit-green', 'test.unit.result', 'passed', ...tcCounts('test.unit 12')],
    text: '--count는 test.unit.result 에 붙일 수 없다 — test.baseline.result · test.final.result에만 붙인다',
  },
  {
    name: '같은 자리에 다른 수 둘',
    args: ['change', 'final-verification', 'test.final.result', 'passed', ...tcCounts('test.unit 12', 'test.unit 9')],
    text: 'test.unit 의 --count가 둘 이상이다 — 명령(대상)마다 하나만 준다',
  },
]

for (const c of TC_REFUSALS) {
  test(`tc I4: ${c.name} — 종료 코드 1로 거절하고 증거 파일이 그대로다`, () => {
    const dir = treeRepo()
    try {
      tcBaseline(dir, 'test.unit 12')
      const before = readFileSync(evidenceFileOf(dir))
      const r = recordAt(dir, 'r1', ...c.args, '--summary', '기록', '--artifact', 'x.txt')
      assert.equal(r.status, 1, r.stdout + r.stderr)
      assert.equal(r.stderr, `적지 않았다.\n  ${c.text}\n`)
      assert.equal(r.stdout, '')
      assert.deepEqual(readFileSync(evidenceFileOf(dir)), before)
    } finally { cleanup(dir) }
  })
}

test('tc I4: 여러 건 가운데 하나의 --count가 틀리면 묶음 전체를 적지 않는다', () => {
  const dir = treeRepo()
  try {
    const r = recordAt(dir, 'r1', 'change', 'final-verification',
      'test.final.result', 'passed', '--summary', '기록', '--artifact', 'x.txt', ...tcCounts('test.unit 007'),
      '--and', 'approval-record', 'granted', '--summary', '승인', '--artifact', 'y.txt')
    assert.equal(r.status, 1, r.stdout + r.stderr)
    assert.ok(r.stderr.includes('--count 값의 모양이 틀렸다'), r.stderr)
    assert.equal(existsSync(evidenceFileOf(dir)), false)
  } finally { cleanup(dir) }
})

test('tc I5: 줄어든 증거로 review 안내가 같은 줄과 꼬리 두 줄을 내고 승인을 요구하는 줄이 늘지 않는다', () => {
  const dropped = treeRepo()
  const same = treeRepo()
  try {
    for (const [dir, unit] of [[dropped, 'test.unit 9'], [same, 'test.unit 12']]) {
      tcBaseline(dir, 'test.unit 12', 'test.integration 5')
      tcUnit(dir)
      tcFinal(dir, unit, 'test.integration 6')
    }
    const out = tcReview(dropped)
    assert.deepEqual(blockFrom(out, TC_TITLE, 5), [
      TC_TITLE,
      `  ⚠ ${TC_DROPPED}`,
      '  · test.integration — 돈 테스트가 기준선 5개, 지금 6개다',
      ...TC_TAIL,
    ])
    assert.equal(lineAt(out, TC_TITLE, -1), '')
    const approvals = (text) => text.split('\n').filter((l) => /approval|승인/.test(l) && !l.includes('--profile'))
    assert.deepEqual(approvals(out), approvals(tcReview(same)))
    assert.ok(out.split('\n').includes(`${brGroup('passed', 'passed')}  ✓`), out)
  } finally { cleanup(dropped, same) }
})

test('tc I6: 수가 없는 옛 기준선에서 최종 검증은 종료 코드 0으로 견주지 못했다고 하고 review 안내도 그렇게 말하며 통과 묶음이 성립한다', () => {
  const dir = treeRepo()
  try {
    writeFileSync(evidenceFileOf(dir), evidenceText([{ kind: 'test.baseline.result', status: 'passed', step: 'baseline' }]))
    tcUnit(dir)
    const r = tcFinal(dir)
    assert.deepEqual(tcNotices(r.stdout), [`알림: ${TC_NO_COUNTS}`])
    assert.equal(tcRecords(dir).some((x) => Object.hasOwn(x, 'counts')), false)
    const out = tcReview(dir)
    assert.deepEqual(blockFrom(out, TC_TITLE, 4), [TC_TITLE, `  ⚠ ${TC_NO_COUNTS}`, ...TC_TAIL])
    assert.ok(out.split('\n').includes(`${brGroup('passed', 'passed')}  ✓`), out)
  } finally { cleanup(dir) }
})

test('tc I7: bugfix-light unit-green에 적은 test.final.result가 기준선과 견줘지고 review 안내가 보인다', () => {
  const dir = treeRepo()
  try {
    tcRecord(dir, BL, 'baseline', 'test.baseline.result', 'passed', ...tcCounts('test.unit 12'))
    const r = tcRecord(dir, BL, 'unit-green', 'test.final.result', 'passed', ...tcCounts('test.unit 9'))
    assert.deepEqual(tcNotices(r.stdout), [`알림: ${TC_DROPPED}`])
    assert.deepEqual(blockFrom(tcReview(dir, BL), TC_TITLE, 4), [TC_TITLE, `  ⚠ ${TC_DROPPED}`, ...TC_TAIL])
  } finally { cleanup(dir) }
})
