import assert from 'node:assert/strict'
import test from 'node:test'
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync, readdirSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { parse as parseYaml } from 'yaml'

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

test('I5: 화면 팩을 고르면 documentation의 머리줄이 끼운 단계를 센 24개 중 22번째다', () => {
  assert.equal(headline('ui', 'change', 'documentation'), '단계  documentation   (change 22/24)')
})

test('I6: 화면 팩이 끼운 accessibility의 머리줄이 자기 번호와 끼운 자리를 보여 준다', () => {
  assert.equal(headline('ui', 'change', 'accessibility'),
    '단계  accessibility   (change 21/24 · 팩이 끼운 단계 — documentation 앞)')
})

test('I7: Git 단계의 머리줄은 번호 없이 Git 단계라고 적는다', () => {
  assert.equal(headline('ui', 'change', 'commit'), '단계  commit   (change · Git 단계)')
})

test('I8: 팩이 없으면 끼운 단계가 개수에 들지 않는다', () => {
  assert.equal(headline('', 'change', 'documentation'), '단계  documentation   (change 21/23)')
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

for (const flow of ['change', 'change-light', 'bugfix', 'review']) {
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
  '고른 뒤의 순서는 여기 옮겨 적지 않는다. 그 흐름의 명령과 워크플로 파일이 단일 출처다.',
]
const CODEX_NOTE = 'Codex에는 슬래시 명령이 없다. 「그 흐름의 명령」 자리에서는 `workflows/<흐름 id>.yaml`을 읽고 그 순서대로 진행한다.'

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

test('I11: 낸 /work 본문에 머리 문장과 규칙 다섯이 있고 흐름 순서의 글자는 없다', () => {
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
    const note = /Codex에는 슬래시 명령이 없다\. 「그 흐름의 명령」 자리에서는 `(.+)\/workflows\/<흐름 id>\.yaml`을 읽고 그 순서대로 진행한다\./.exec(codex)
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
