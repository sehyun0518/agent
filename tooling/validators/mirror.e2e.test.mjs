// 하네스 저장소에서 흐름 명령을 여는 사람이 실제로 읽는 파일을 본다 — 커밋된 생성물이다.
// 생성기를 돌리지 않는다. 생성물과 소스의 어긋남은 `generate --check`가 따로 본다.

import assert from 'node:assert/strict'
import test from 'node:test'
import { existsSync, readdirSync, readFileSync } from 'node:fs'

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8')

test('하네스 자신의 흐름 명령이 끼운 단계를 팩의 것으로 알린다', () => {
  for (const name of ['change', 'bugfix']) {
    const text = read(`.claude/commands/${name}.md`)
    assert.match(text, /\*\*워크플로 파일에 없는 단계가 1개 더 있다\.\*\*/, name)
    assert.match(text, /- `packs\/packs\.yaml`의 팩이 `workflowExtensions`로 끼운다 — `accessibility`/, name)
    assert.match(text, /삽입 지점은 팩이 소유하므로 그 파일에서 읽는다/, name)
    assert.doesNotMatch(text, /삽입 지점은 프로파일이|도메인 단계가/, name)
  }
})

test('/step 명령의 설명이 「팩이 끼운 단계」라고 말하고 옛 말을 쓰지 않는다', () => {
  const text = read('.claude/commands/step.md')
  const description = text.match(/^description:\s*(.*)$/m)
  assert.ok(description, 'frontmatter에 description이 있다')
  assert.match(description[1], /팩이 끼운 단계/)
  assert.doesNotMatch(description[1], /프로파일 삽입/)
})

test('끼운 단계가 없는 판정 흐름의 명령에는 안내가 없다', () => {
  assert.doesNotMatch(read('.claude/commands/review.md'), /워크플로 파일에 없는 단계/)
})

// ADR-0072 — 문장은 글자를 고정하고 줄바꿈 위치는 고정하지 않는다. 낱말 사이는 \s+로 본다.
const phrase = (text) =>
  new RegExp(
    text
      .trim()
      .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      .replace(/\s+/g, '\\s+'),
  )

test('E1: /change-light 명령의 설명이 시작 조건 문장 둘을 마침표까지 담는다', () => {
  const text = read('.claude/commands/change-light.md')
  const description = text.match(/^description:\s*(.*)$/m)
  assert.ok(description, 'frontmatter에 description이 있다')
  assert.match(
    description[1],
    phrase(
      '프로파일이 사람이 보는 출력을 통합 · E2E 계층에 배정한 저장소에서는 그 출력을 바꾸는 변경을 이 흐름으로 시작하지 않는다.',
    ),
  )
  assert.match(description[1], phrase('시작 전에 계약 고정 역할 문서의 통합 계층 두 질문에 답해 본다 (ADR-0072).'))
})

test('E2: 커밋된 계약 고정 역할 문서가 통합 계층의 두 질문과 맺음 문장을 담고 승인 문단이 그 뒤에 온다', () => {
  const text = read('.claude/agents/spec.md')
  const parts = [
    '**통합 계층은 아래 가운데 하나라도 참이면 해당 있음입니다** (ADR-0072).',
    '수용 기준의 관찰 지점이 둘 이상의 실제 모듈 또는 프로세스 경계를 지난 뒤에 있고, unit · ui 테스트가 그 경로를 보지 못하는가.',
    '프로파일이 통합 계층에 배정한 파일(`testing.layers.integration.filePatterns`)이나 수동 절차(`testing.layers.integration.manual.procedure`)가 이 변경이 바꾸는 값 · 동작을 이미 단언 · 확인하는가.',
    '둘 다 거짓이면 해당 없음입니다. 질문마다 어떻게 확인했는지(읽은 파일 · 돌린 검색)를 사유에 적습니다.',
    '**통합 · E2E를 해당 없음으로 판정하면 사람의 승인이 있어야 판정 단계를 통과합니다** (ADR-0066).',
  ]
  let from = 0
  for (const part of parts) {
    const found = phrase(part).exec(text.slice(from))
    assert.ok(found, `순서대로 있어야 한다: ${part}`)
    from += found.index + found[0].length
  }
})

const exists = (path) => existsSync(new URL(`../../${path}`, import.meta.url))

const FIRST_SENTENCE = '일을 받았는데 어느 흐름인지 정해지지 않았으면 먼저 이것을 부른다.'
const LEAD = '**일을 받으면 먼저 흐름을 고른다.** 받은 일을 아래 표에 대어 흐름 하나를 고른다.'
const RULES = [
  '고른 흐름과 이유를 한 줄로 말하고 그 흐름의 명령(`/change` 등)으로 넘어간다. 매번 확인을 구하지 않는다.',
  '둘 이상에 걸치거나 어느 것에도 맞지 않으면 고르지 않고 사용자에게 묻는다. 후보와 갈리는 점을 함께 말한다.',
  '코드를 바꾸기 전에 사용자가 정해야 하는 것이 있으면 `decide`가 먼저다. 원인을 모르면 `investigate`가 먼저다 — 다만 출시된 것에서 지금 나고 있는 문제는 `incident`가 먼저다.',
  '`change-light`는 그 흐름의 설명에 적힌 시작 조건에 답한 뒤에만 고른다. 망설여지면 `change`다.',
  '고른 뒤의 순서는 여기 옮겨 적지 않는다. 그 흐름의 명령과 워크플로 파일이 단일 출처다.',
]

/** @returns {Array<[string, string]>} 표 행의 (흐름 id, 둘째 칸) */
const tableRows = (text) => [...text.matchAll(/^\| `([^`]+)` \| (.*) \|$/gm)].map((m) => [m[1], m[2]])

test('E3: 커밋된 /work 명령이 설명 · 표 · 규칙 다섯을 담고 표의 흐름마다 명령이 있다', () => {
  assert.ok(exists('.claude/commands/work.md'), '.claude/commands/work.md가 있다')
  const text = read('.claude/commands/work.md')
  const description = text.match(/^description:\s*(.*)$/m)
  assert.ok(description, 'frontmatter에 description이 있다')
  assert.ok(description[1].length <= 200, `설명이 200자 이하다: ${description[1].length}`)
  assert.ok(description[1].endsWith('.'), '설명이 마침표로 끝난다')
  assert.ok(description[1].startsWith(FIRST_SENTENCE), '설명이 C4의 첫 문장으로 시작한다')

  const rows = tableRows(text)
  assert.ok(rows.length > 0, '본문에 표 행이 있다')
  for (const [id] of rows) assert.ok(exists(`.claude/commands/${id}.md`), `.claude/commands/${id}.md가 있다`)
  assert.deepEqual(rows.find(([id]) => id === 'change'), ['change', '새 기능·변경'])

  assert.match(text, phrase(LEAD))
  for (const rule of RULES) assert.match(text, phrase(`- ${rule}`))
})

test('E4: 커밋된 Codex 진입 문서의 흐름 고르기 절이 /work의 표와 같은 줄을 담는다', () => {
  assert.ok(exists('.codex/AGENTS.md'), '.codex/AGENTS.md가 있다')
  assert.ok(exists('.claude/commands/work.md'), '.claude/commands/work.md가 있다')
  const codex = read('.codex/AGENTS.md')
  const start = codex.indexOf('## 흐름 고르기')
  assert.ok(start >= 0, '## 흐름 고르기 절이 있다')
  const next = codex.indexOf('\n## ', start + 1)
  const section = codex.slice(start, next < 0 ? undefined : next)
  assert.match(section, /일을 받으면 먼저 흐름을 고른다/)

  const claudeRows = tableRows(read('.claude/commands/work.md'))
  assert.ok(claudeRows.length > 0, 'work.md에 표 행이 있다')
  assert.deepEqual(tableRows(section), claudeRows)
})

/** 첫 `---` 묶음의 줄들. */
const frontmatterLines = (text) => {
  const m = text.match(/^---\n([\s\S]*?)\n---/)
  assert.ok(m, '앞머리가 있다')
  return m[1].split('\n')
}

test('E5: 커밋된 test-runner · review 앞머리에 memory 줄이 없고 tools에 쓰기 도구가 없다', () => {
  for (const name of ['test-runner', 'review']) {
    const lines = frontmatterLines(read(`.claude/agents/${name}.md`))
    assert.deepEqual(
      lines.filter((l) => l.startsWith('memory:')),
      [],
      name,
    )
    const tools = lines.find((l) => l.startsWith('tools:'))
    assert.ok(tools, `${name}: tools 줄이 있다`)
    assert.doesNotMatch(tools, /\b(Write|Edit|NotebookEdit)\b/, name)
  }
})

test('E6: 커밋된 review 본문이 메모리 문장 대신 넘겨받은 기록 문장을 담는다', () => {
  const text = read('.claude/agents/review.md')
  assert.doesNotMatch(text, /메모리에서 이전에 지적했던/)
  assert.match(text, phrase('4. 넘겨받은 기록에 이전 판정의 지적이 있으면 반복 이슈를 확인하고 같은 기준을 적용합니다.'))
})

test('E7: 범위 밖 생성물은 그대로다 — codex 둘은 read-only, git-operator · rollout-operator는 memory: project', () => {
  for (const name of ['test-runner', 'review']) {
    assert.match(read(`.codex/agents/${name}.toml`), /^sandbox_mode = "read-only"$/m, name)
  }
  for (const name of ['git-operator', 'rollout-operator']) {
    assert.ok(frontmatterLines(read(`.claude/agents/${name}.md`)).includes('memory: project'), name)
  }
})

const TEST_RUNNER_SENTENCES = [
  '단계 안내의 「돌리는 법」 줄(`npm run exec`)을 그대로 돌린다.',
  '명령 문자열을 직접 치지 않고, 출력을 리다이렉트나 이어 붙인 명령으로 받지 않는다.',
  '종료 코드는 도구가 알린 「종료 코드:」 줄에서 읽는다. 러너의 요약 글에서 추론하지 않는다.',
  '도구가 알린 「원본:」 줄의 경로를 그대로 적는다.',
  '도구를 쓸 수 없으면 그 사실과 대신 한 것을 반환에 적는다.',
]

test('E8: 커밋된 test-runner 본문이 도구로 돌리는 문장 다섯을 담고 옛 원본 문장이 없다', () => {
  const text = read('.claude/agents/test-runner.md')
  for (const sentence of TEST_RUNNER_SENTENCES) assert.match(text, phrase(sentence))
  assert.doesNotMatch(text, /러너가\s+남긴\s+파일이\s+원본/)
})

test('E9: test-runner 생성물이 쓰기 도구 · memory를 얻지 않고 Codex 래퍼는 원본을 가리키며 read-only다', () => {
  const lines = frontmatterLines(read('.claude/agents/test-runner.md'))
  assert.deepEqual(lines.filter((l) => l.startsWith('memory:')), [])
  const tools = lines.find((l) => l.startsWith('tools:'))
  assert.ok(tools, 'tools 줄이 있다')
  assert.doesNotMatch(tools, /\b(Write|Edit|NotebookEdit)\b/)
  const source = 'capabilities/test-execution/agents/test-runner.md'
  assert.ok(read('.codex/agents/test-runner.md').includes(source))
  assert.ok(read('.codex/agents/test-runner.toml').includes(source))
  assert.match(read('.codex/agents/test-runner.toml'), /^sandbox_mode = "read-only"$/m)
})

const DEVIATION_SENTENCE =
  '- 계약과 어긋나는 것을 발견하면 스스로 맞추지 않습니다. 그 사실을 반환해 계약 고정 단계로 되돌리게 합니다.'

const DEVIATION_ROLES = [
  ['implementation', 'capabilities/implementation/agents/implementation.md'],
  ['tester', 'capabilities/test-design/agents/tester.md'],
]

test('E10: 커밋된 구현 · 테스트 작성 역할 본문이 계약과 어긋남을 되돌리라는 문장을 담는다', () => {
  for (const [name] of DEVIATION_ROLES) {
    const text = read(`.claude/agents/${name}.md`)
    assert.match(text, phrase(DEVIATION_SENTENCE), name)
  }
})

test('E11: 범위 밖은 그대로다 — Codex 래퍼는 소스 경로를 담고 두 생성물 본문에 백틱 친 specification이 없다', () => {
  for (const [name, source] of DEVIATION_ROLES) {
    assert.ok(read(`.codex/agents/${name}.md`).includes(source), `${name}.md`)
    assert.ok(read(`.codex/agents/${name}.toml`).includes(source), `${name}.toml`)
    assert.doesNotMatch(read(`.claude/agents/${name}.md`), /`specification`/, name)
  }
})

const RECORD_SENTENCES = [
  '원본은 돌린 명령마다 따로 나옵니다(계층마다, 대상별 명령이면 대상마다). 증거 한 건에 그 원본을 모두 적습니다 — 기록 명령의 `--artifact`를 돌린 명령마다 한 번씩 줍니다.',
  '원본들을 가리키는 색인 파일을 따로 만들지 않습니다.',
  '증거 레코드의 `summary`에는 통과 · 실패 건수를 반드시 담습니다.',
  '건수는 원본 파일에 남은 러너의 요약에서 읽고, 읽지 못했으면 읽지 못했다고 적습니다.',
]

test('E12: 커밋된 test-runner 본문이 계층별 원본 · 색인 파일 금지 · 요약의 건수 문장 넷을 담는다', () => {
  const text = read('.claude/agents/test-runner.md')
  for (const sentence of RECORD_SENTENCES) assert.match(text, phrase(sentence))
})

const NAME_SENTENCES = [
  '증거 원본 파일의 이름은 호출된 단계의 id로 시작합니다.',
  '다른 단계가 쓰는 이름으로 짓지 않습니다.',
]

test('E13: 커밋된 구현 역할 본문이 원본 이름 규칙 둘을 담고 단계 id 낱말과 이웃 capability id가 없다', () => {
  const text = read('.claude/agents/implementation.md')
  for (const sentence of NAME_SENTENCES) assert.match(text, phrase(sentence))
  assert.doesNotMatch(text, /\b(unit|ui|integration|e2e)-(red|green)\b/)
  const ids = readdirSync(new URL('../../capabilities/', import.meta.url), { withFileTypes: true })
    .filter((d) => d.isDirectory() && d.name !== 'implementation')
    .map((d) => d.name)
  assert.ok(ids.length > 0, 'capability 폴더가 있다')
  for (const id of ids) assert.ok(!text.includes(`\`${id}\``), `백틱 친 ${id}가 없다`)
})

test('E14: 커밋된 /record 명령의 사용법 줄이 --artifact를 여러 번 받는다고 적는다', () => {
  assert.ok(read('.claude/commands/record.md').includes('[--artifact <경로>]...'))
})
