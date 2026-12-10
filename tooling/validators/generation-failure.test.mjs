import assert from 'node:assert/strict'
import test from 'node:test'
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'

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
