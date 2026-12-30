// 하네스 저장소에서 흐름 명령을 여는 사람이 실제로 읽는 파일을 본다 — 커밋된 생성물이다.
// 생성기는 파일을 쓰지 않는 `generate --check`로만 돌려 생성물과 소스의 어긋남을 본다.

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
  '`bugfix-light`는 그 흐름의 설명에 적힌 자격 네 질문에 답한 뒤에만 고른다. 망설여지면 `bugfix`다.',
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

/** parts가 text 안에 이 순서로 있는지 보고, 각 문장의 시작 위치를 돌려준다. */
const inOrder = (text, parts, from = 0) => {
  const starts = []
  for (const part of parts) {
    const found = phrase(part).exec(text.slice(from))
    assert.ok(found, `순서대로 있어야 한다: ${part}`)
    starts.push(from + found.index)
    from += found.index + found[0].length
  }
  return starts
}

const INTEGRATION_CLOSING =
  '둘 다 거짓이면 해당 없음입니다. 질문마다 어떻게 확인했는지(읽은 파일 · 돌린 검색)를 사유에 적습니다.'
const APPROVAL_FIRST = '**통합 · E2E를 해당 없음으로 판정하면 사람의 승인이 있어야 판정 단계를 통과합니다** (ADR-0066).'
const E2E_SENTENCES = [
  '**E2E 계층은 아래 가운데 하나라도 참이면 해당 있음입니다** (ADR-0081).',
  '수용 기준의 관찰 지점이 사용자가 시작하는 자리부터 최종 결과까지 간 끝에 있고, unit · ui · integration 테스트가 그 끝을 보지 못하는가.',
  '프로파일이 E2E 계층에 배정한 파일(`testing.layers.e2e.filePatterns`) · 수동 절차(`testing.layers.e2e.manual.procedure`) · 사람 확인(`testing.layers.e2e.humanCheck.procedure`)이 이 변경이 바꾸는 값 · 동작을 이미 단언 · 확인하거나, 그것들이 읽는 입력이 이 변경으로 달라지는가.',
  'E2E 계층도 둘 다 거짓이면 해당 없음이고, 질문마다 어떻게 확인했는지를 사유에 적습니다.',
  '러너 없이 수동 절차나 사람 확인만 선언한 계층도 같은 질문으로 읽습니다 — 그 절차 문서가 따라가는 화면 · 흐름 · 값을 이 변경이 바꾸면 둘째 질문이 참입니다.',
  '판정은 두 질문이 합니다. 프로파일의 `e2eExemptPaths`는 판정을 대신하지 않습니다 — 둘째 질문의 「읽는 입력이 달라지는가」에 저장소가 미리 적어 둔 답일 뿐이고, 변경이 전부 그 경로 안이어도 질문 하나가 참이면 해당 있음입니다.',
]
const E2E_EXCEPTION_FIRST = '**E2E의 해당 없음에는 예외가 하나 있습니다** (ADR-0081).'

test('E15: 커밋된 계약 고정 역할 문서가 E2E 문장 여섯을 통합 맺음 문장과 승인 문단 사이에 담고 예외 문단이 승인 문단 뒤에 온다', () => {
  const text = read('.claude/agents/spec.md')
  const [closing, approval, exception] = inOrder(text, [INTEGRATION_CLOSING, APPROVAL_FIRST, E2E_EXCEPTION_FIRST])
  const between = text.slice(closing, approval)
  inOrder(between, E2E_SENTENCES)
  assert.ok(exception > approval, '예외 문단이 승인 문단 뒤에 있다')
})

const REVIEW_EXEMPTION_SENTENCES = [
  '안내가 「해당 없음 승인 면제」 묶음을 넘겼으면 그대로 믿지 않고 둘을 봅니다 (ADR-0081).',
  'base 대비 `git diff`의 변경 파일이 전부 프로파일의 `e2eExemptPaths` 안이고 프로파일 파일이 그 변경에 없는가 — 안내는 작업 트리와 HEAD만 견주므로 이미 커밋된 변경은 여기서만 보입니다.',
  '선언한 경로가 E2E 계층이 읽는 것(그 계층의 테스트 파일과 그 테스트가 읽는 입력)을 담고 있지 않은가.',
  '하나라도 아니면 면제가 아닙니다 — 승인 기록이 없으면 **판정하지 않고 되돌립니다.**',
]

test('E16: 커밋된 판정 역할 문서가 E2E 승인 면제를 확인하는 문장 넷을 이 순서로 담는다', () => {
  inOrder(read('.claude/agents/review.md'), REVIEW_EXEMPTION_SENTENCES)
})

const REFREEZE_SPEC_SENTENCES = [
  '**테스트 계획에 이미 있는 코드의 출력을 옮겨 적을 때는 지금 코드를 돌려 본 것을 적습니다.**',
  '출력 글자 · 종료 코드 · 들여쓰기가 그렇습니다.',
  '돌려 볼 수 없으면 글자를 고정하지 않고 무엇을 단언하는지만 적습니다.',
  '**어느 테스트가 껍데기에서 실패하고 어느 것이 통과하는지의 예상은 계약의 고정 내용이 아닙니다.**',
  '적더라도 예상이라고 밝히고, 예상과 다르다는 것만으로는 계약 고정으로 되돌릴 까닭이 아니라고 함께 적습니다.',
  'red인지의 판정은 테스트를 실행하는 쪽의 것입니다.',
  '되돌아와 계약을 고칠 때는 고친 곳만 보고 끝내지 않습니다.',
  '그 계약으로 이미 쓰인 테스트가 있으면 고친 계약과 견주어 돌려 봅니다. 무엇을 돌렸고 무엇이 맞았는지를 `contract-diff` 원본에 적습니다.',
  '고친 절이 계약의 다른 절(규칙 · 예시 · 테스트 계획)과 맞는지 다시 봅니다.',
]

test('E17: 커밋된 계약 고정 역할 문서가 옮겨 적기 규칙 · 예상의 지위 · 다시 고정할 때의 문장을 이 순서로 담고 Codex 래퍼가 소스를 가리킨다', () => {
  inOrder(read('.claude/agents/spec.md'), REFREEZE_SPEC_SENTENCES)
  assert.ok(
    read('.codex/agents/spec.md').includes('capabilities/specification/agents/spec.md'),
    'Codex 래퍼가 소스 경로를 담는다',
  )
})

const REFREEZE_TESTER_SENTENCES = [
  '- **자기가 쓴 테스트가 읽히고 도는지, 계약과 맞는지 보려고 돌려 볼 수 있습니다.** 그 결과를 증거로 적지 않고, red 여부를 판정하지도 않습니다 — `test.<layer>.red-proof` 증거는 이 층이 만드는 것이 아닙니다.',
  '- 돌려 본 결과가 계약에 적힌 실패 · 통과 예상과 다르면, 계약의 고정 내용(규칙 · 입출력)과 어긋날 때만 되돌릴 까닭입니다. 예상과만 다르면 그 사실을 반환에 적고 계속합니다.',
  '4. 작성한 테스트가 **문법적으로 유효하고 러너가 수집할 수 있는 상태**인지 확인합니다. 돌려 보았더라도 통과/실패 판정은 하지 않습니다.',
]

test('E18: 커밋된 테스트 작성 역할 문서가 돌려 볼 수 있다는 문장 · 예상과만 다른 결과의 처리 · 작업 순서 4번을 담고 옛 문장이 없다', () => {
  const text = read('.claude/agents/tester.md')
  inOrder(text, REFREEZE_TESTER_SENTENCES)
  assert.doesNotMatch(text, phrase('테스트를 실행하지 않습니다'))
  assert.doesNotMatch(text, /인지까지만/)
})

const TRANSCRIPTION_RUNNER_SENTENCES = [
  '`test.<layer>.result` · `test.<layer>.red-proof` · `test.final.result`의 원본은 `npm run exec`이 쓴 실행 출력 파일이고, 그것으로 충분하다 (ADR-0082).',
  '해석(무엇이 왜 실패했는지 · red로 본 까닭)은 증거 레코드의 `summary`에 적는다.',
  '해석이 한 줄에 다 들어가지 않으면 줄여서 버리지 않는다 — 반환의 증거 레코드 아래에 해석 전체를 적고, 한 줄에 다 들어가지 않았다고 밝힌다.',
  '호출한 쪽이 그 반환을 옮겨 적어 실행 출력 파일과 함께 원본으로 기록한다.',
]
const RUNNER_FALLBACK_SENTENCES = [
  '**도구가 원본을 「쓰지 못했다」고 하면**(읽기 전용 샌드박스에서 도는 실행 환경이 그렇다) 프로파일의 명령을 그대로 한 번 돌리고, 출력과 종료 코드를 반환에 옮긴다.',
  '증거 원본은 호출한 쪽이 그 반환을 옮겨 적는다.',
  '쓸 자리를 찾아 다른 폴더에 쓰지 않는다.',
]

test('E19: 커밋된 test-runner 본문이 실행 출력 원본 문단 넷을 담고 대체 길 문장이 그대로이며 옛 문장이 없다', () => {
  const text = read('.claude/agents/test-runner.md')
  inOrder(text, TRANSCRIPTION_RUNNER_SENTENCES)
  inOrder(text, RUNNER_FALLBACK_SENTENCES)
  assert.match(text, phrase('걸린 테스트 이름과 이유를 `summary`에 적는다'))
  assert.doesNotMatch(text, phrase('이유를 원본에 적는다'))
})

const TRANSCRIPTION_TESTER_BULLET =
  '- 테스트 파일 경로 안에만 작성합니다(예: `e2e/`, `*.test.ts`, `*.spec.ts`). 예외는 하나입니다 — 실행 폴더(`.harness/runs/<runId>/`)에 두는 증거 원본 파일.'
const TRANSCRIPTION_TESTER_SENTENCES = [
  '**증거 원본의 자리.** `changed-files`의 원본은 실행 폴더(`.harness/runs/<runId>/`) 아래의 파일입니다. 이름은 호출된 단계의 id로 시작합니다 — `<단계 id>-changed-files.md`.',
  '그 파일에는 셋을 적습니다 — 바꾼 테스트 파일 목록, 계약과 어긋나지 않는다는 것, 둔 가정.',
  '`<runId>`는 호출한 쪽이 준 실행 id입니다. 받지 못했으면 지어내지 않고, 쓰기 전에 막혔다고 반환해 받습니다.',
  '계약과 다르게 쓴 것은 「둔 가정」에 적지 않습니다. 계약과의 어긋남으로 반환합니다.',
]

test('E20: 커밋된 테스트 작성 역할 본문이 쓰기 경계 예외와 증거 원본 문단 넷을 순서대로 담고 Codex 래퍼가 소스를 가리킨다', () => {
  const text = read('.claude/agents/tester.md')
  assert.match(text, phrase(TRANSCRIPTION_TESTER_BULLET))
  const starts = inOrder(text, [
    '**산출은 작업 폴더에 남긴 테스트 파일입니다.**',
    ...TRANSCRIPTION_TESTER_SENTENCES,
    '반환에 넣는 것은 넷입니다.',
  ])
  assert.equal(starts.length, 6)
  assert.doesNotMatch(text, /`specification`/)
  const source = 'capabilities/test-design/agents/tester.md'
  assert.ok(read('.codex/agents/tester.md').includes(source))
  assert.ok(read('.codex/agents/tester.toml').includes(source))
})

const RETURN_CAP_ROLES = [
  ['decision-facilitator', 'capabilities/decision/agents/decision-facilitator.md'],
  ['documentation', 'capabilities/documentation/agents/documentation.md'],
  ['implementation', 'capabilities/implementation/agents/implementation.md'],
  ['incident-responder', 'capabilities/incident/agents/incident-responder.md'],
  ['investigator', 'capabilities/investigation/agents/investigator.md'],
  ['performance-analyst', 'capabilities/performance/agents/performance-analyst.md'],
  ['spec', 'capabilities/specification/agents/spec.md'],
  ['tester', 'capabilities/test-design/agents/tester.md'],
]

const RETURN_CAP_FIRST =
  '**반환은 1,200바이트를 넘기지 않습니다** (ADR-0083). 한글 한 글자는 3바이트라 한글로만 쓰면 400자 남짓입니다. 넘칠 내용은 줄여 버리지 않고 실행 폴더(`.harness/runs/<runId>/`)의 원본 파일에 적고, 반환에는 그 경로를 적습니다. 원본 파일은 이 문서가 실행 폴더 안에 정한 파일이 있으면 그 파일이고, 없으면 `<단계 id>-report.md`입니다. 같은 이름이 이미 있으면 덮어쓰지 않고 `-2`부터 번호를 붙입니다. 증거 레코드가 상한 안에 다 들어가지 않으면 원본 파일의 「증거」 절에 적고, 반환의 증거 칸에는 그 절과 건수만 적습니다. 파일 쓰기가 거부돼 원본을 쓰지 못했으면 이 상한을 따르지 않고 넘칠 내용을 반환에 그대로 두고, 막힌 것 칸에 쓰지 못했다고 적습니다.'
const RETURN_CAP_SHAPE =
  '반환의 꼴은 아래 다섯 칸입니다. 위 넷 가운데 파일 경로는 바꾼 파일과 원본 두 칸으로 나누고, 넷째는 막힌 것 칸에 적습니다.'
const RETURN_CAP_LINES = [
  '결과       됐다 — <한 줄>',
  '바꾼 파일  <경로> · <경로>',
  '원본       .harness/runs/<runId>/<파일>',
  '증거       <kind> <status> — <summary> · <artifact>',
  '막힌 것    없음',
]
const RETURN_CAP_LAST =
  '증거 칸은 한 건에 한 줄이라, 여러 건이면 그 칸이 여러 줄이 됩니다. 바꾼 파일 · 원본 · 막힌 것은 없으면 「없음」이라고 적습니다 — 원본이 「없음」이면 넘칠 내용이 없었다는 뜻입니다. 실행 id를 받지 못했으면 지어내지 않습니다. 이 문서가 그때 할 일을 따로 정했으면 그것을 따르고, 아니면 원본을 쓰지 않고 넘칠 내용을 반환에 그대로 둔 채 막힌 것 줄에 「원본 없음 — 실행 id를 받지 못했다」를 적습니다.'

test('E21: 커밋된 쓰기 역할 여덟이 반환 상한 문단 · 다섯 줄 꼴을 순서대로 담고 읽기 전용 역할에는 상한이 없다', () => {
  for (const [name, source] of RETURN_CAP_ROLES) {
    const text = read(`.claude/agents/${name}.md`)
    const starts = inOrder(text, [
      '넣지 않는 것:',
      RETURN_CAP_FIRST,
      RETURN_CAP_SHAPE,
      ...RETURN_CAP_LINES,
      RETURN_CAP_LAST,
    ])
    assert.equal(starts.length, 9, name)
    assert.ok(read(`.codex/agents/${name}.md`).includes(source), `${name} codex md`)
    assert.ok(read(`.codex/agents/${name}.toml`).includes(source), `${name} codex toml`)
  }
  for (const name of ['review', 'test-runner', 'discussion', 'git-operator', 'rollout-operator']) {
    const text = read(`.claude/agents/${name}.md`)
    assert.ok(!text.includes('1,200바이트'), `${name}: 1,200바이트`)
    assert.ok(!text.includes('ADR-0083'), `${name}: ADR-0083`)
  }
})

const BUGFIX_LIGHT_WHEN = 'unit 한 계층에서 재현되고 새 모듈 · 문서 영향이 없는 작은 버그 수정'
const BUGFIX_LIGHT_DESCRIPTION_SENTENCES = [
  'unit 한 계층에서 재현되는 작은 버그를 계약 고정 · 기준선 · 재현 · red · 수정 · green · 판정 일곱 단계로 끝낸다.',
  '시작 전에 계약 고정 역할 문서의 자격 네 질문에 답해 본다 (ADR-0084).',
]
const BUGFIX_LIGHT_RULE = RULES[4]

test('bl E1: 커밋된 /bugfix-light 명령이 있고 설명 · 단계 수 · 계층 문단을 담고 앞머리 키가 /bugfix와 같다', () => {
  assert.ok(exists('.claude/commands/bugfix-light.md'), '.claude/commands/bugfix-light.md가 있다')
  const text = read('.claude/commands/bugfix-light.md')
  const description = text.match(/^description:\s*(.*)$/m)
  assert.ok(description, 'frontmatter에 description이 있다')
  for (const sentence of BUGFIX_LIGHT_DESCRIPTION_SENTENCES) assert.match(description[1], phrase(sentence))
  assert.match(
    text,
    phrase(
      '단계마다 단계 안내(`/step` · `npm run step`)를 열어 진행한다. 첫 단계는 `specification` 단계다. 단계 7개다. 수동인 Git 단계 6개는 순서에 들지 않는다.',
    ),
  )
  assert.ok(text.includes('계층은 전부 필수다'))
  assert.doesNotMatch(text, /워크플로 파일에 없는 단계/)
  const keys = (name) => frontmatterLines(read(`.claude/commands/${name}.md`)).map((l) => l.split(':')[0])
  assert.deepEqual(keys('bugfix-light'), keys('bugfix'))
})

test('bl E2: 커밋된 /work 표와 Codex 진입 문서가 bugfix-light 행 · 규칙 · 목록 줄을 담는다', () => {
  assert.ok(exists('.claude/commands/work.md'), '.claude/commands/work.md가 있다')
  assert.ok(exists('.codex/AGENTS.md'), '.codex/AGENTS.md가 있다')
  const work = read('.claude/commands/work.md')
  assert.deepEqual(
    tableRows(work).find(([id]) => id === 'bugfix-light'),
    ['bugfix-light', BUGFIX_LIGHT_WHEN],
  )
  assert.match(work, phrase(`- ${BUGFIX_LIGHT_RULE}`))

  const codex = read('.codex/AGENTS.md')
  const start = codex.indexOf('## 흐름 고르기')
  assert.ok(start >= 0, '## 흐름 고르기 절이 있다')
  const next = codex.indexOf('\n## ', start + 1)
  const section = codex.slice(start, next < 0 ? undefined : next)
  assert.deepEqual(
    tableRows(section).find(([id]) => id === 'bugfix-light'),
    ['bugfix-light', BUGFIX_LIGHT_WHEN],
  )
  assert.match(codex, phrase(`- ${BUGFIX_LIGHT_RULE}`))
  assert.ok(codex.includes('- `bugfix-light` — 가벼운 버그 수정'))
})

const SPEC_QUALIFICATION_PARAGRAPHS = [
  '**판정 단계의 전이 조건이 이 단계의 판정을 정한 값으로 요구하는 흐름이 있습니다** (ADR-0084). 부른 쪽이 알려 준 흐름의 워크플로 파일에서 판정 단계의 `expect`를 읽습니다. 그 값으로 판정할 수 없으면 판정을 굽히지 않습니다 — 사실대로 적고, 반환의 막힌 것 칸에 「자격 밖 — <어느 증거가 무엇이어야 하는데 무엇인지>」를 적습니다. 부른 쪽이 계층 단계가 있는 흐름으로 처음부터 다시 시작합니다. 증거는 이어받지 않습니다.',
  '**버그 수정을 unit 한 계층으로 끝내는 흐름이면 자격 넷에 답합니다.** 넷 다 참이어야 그 흐름으로 끝까지 갑니다. 질문마다 어떻게 확인했는지(읽은 파일 · 돌린 명령)를 테스트 계획의 자격 절에 적습니다.',
  '1. 버그가 unit 테스트 하나의 단언 실패로 재현되는가 — 재현 테스트가 부를 함수와 그 함수가 지금 내는 틀린 값을 적을 수 있는가.',
  '2. 재현 테스트가 import하는 저장소의 모듈이 전부 지금 저장소에 있는가(`git ls-files <경로>`로 확인 — 런타임 내장 모듈과 설치된 의존성은 이 확인에서 뺍니다). 새 모듈이 필요하면 거짓입니다 — 모듈 해석 실패는 red가 아니고, 그 흐름에는 껍데기를 만들 단계가 없습니다.',
  '3. 문서 영향이 해당 없음인가.',
  '4. ui · 통합 · E2E 계층이 모두 해당 없음인가.',
]
const RUNNER_FIRST_PASS_SENTENCE =
  'unit · ui에서 첫 실행부터 전부 통과하면 red가 관찰되지 않은 것입니다. 두 계층에는 `moot`가 없으므로 `rejected`로 기록하고 `summary`에 「첫 실행부터 통과」라고 적습니다.'
const RUNNER_NO_FINAL_SECTION = [
  '## 3.2 최종 검증 단계가 없는 흐름의 green 확인',
  '단계 안내의 「남겨야 하는 증거」에 `test.final.result`가 「이 흐름이 이 단계에 요구한다」로 나오면, 그 흐름에는 최종 검증 단계가 없고 이 green 확인이 판정 전 마지막 실행입니다 (ADR-0084).',
  '- 먼저 「돌릴 명령」으로 이 계층의 green을 확인해 `test.<layer>.result`로 기록합니다.',
  '- 이어서 「다시 돌릴 명령」을 전부 돌립니다. 새로 쓴 테스트만 돌리지 않습니다 — 바꾼 코드와 관련된 테스트까지 넓혀 돌린 결과가 `test.final.result`입니다.',
  '- 3.1절의 규칙이 그대로 붙습니다. 다 돌린 뒤 아무것도 고치지 않은 채로 기록하고, 원본마다 `--artifact`를 주고, 하나라도 실패하면 `failed`입니다.',
]
const REVIEW_NO_FINAL_SENTENCE = '흐름에 최종 검증 단계가 없으면 그 증거를 남긴 단계(전이 조건의 `from`)로 되돌립니다.'

test('bl E3: 커밋된 역할 정의 셋이 자격 문단 · 첫 실행 통과 문장 · 3.2절 · 판정 문장을 정해진 자리에 담는다', () => {
  const spec = read('.claude/agents/spec.md')
  inOrder(spec, [E2E_EXCEPTION_FIRST, ...SPEC_QUALIFICATION_PARAGRAPHS, '5. 계약 고정 요약'])

  const runner = read('.claude/agents/test-runner.md')
  const [, , , , section3_2] = inOrder(runner, [
    '## 2. red 확인',
    RUNNER_FIRST_PASS_SENTENCE,
    '## 3. 증거 기록',
    '## 3.1 최종 검증',
    ...RUNNER_NO_FINAL_SECTION,
    '## 4. 해당 없음',
  ])
  assert.ok(section3_2 > runner.indexOf('## 3.1 최종 검증'), '3.2절이 3.1절 뒤에 있다')

  assert.match(read('.claude/agents/review.md'), phrase(REVIEW_NO_FINAL_SENTENCE))
})

test('bl E4: 흐름마다 커밋된 명령이 있고 계층 문단은 계층 해당 여부를 읽는 흐름에만 있다', async () => {
  const { parse } = await import('yaml')
  const { commandsFromWorkflows } = await import('../generators/commands.mjs')
  const ids = readdirSync(new URL('../../workflows/', import.meta.url))
    .filter((name) => name.endsWith('.yaml'))
    .map((name) => name.replace(/\.yaml$/, ''))
  assert.ok(ids.length > 0, '흐름 파일이 있다')
  let withParagraph = 0
  let withoutParagraph = 0
  for (const id of ids) {
    assert.ok(exists(`.claude/commands/${id}.md`), `.claude/commands/${id}.md가 있다`)
    const workflow = parse(read(`workflows/${id}.yaml`))
    const [command] = commandsFromWorkflows([workflow])
    const has = read(`.claude/commands/${id}.md`).includes('계층은 전부 필수다')
    assert.equal(has, command.readsApplicability, id)
    if (has) withParagraph += 1
    else withoutParagraph += 1
  }
  assert.ok(withParagraph >= 1, '계층 문단이 있는 명령이 하나 이상 있다')
  assert.ok(withoutParagraph >= 1, '계층 문단이 없는 명령이 하나 이상 있다')
  assert.doesNotMatch(read('.claude/commands/investigate.md'), /계약 고정/)
})

test('E22: 커밋된 /record 명령이 --and 사용법을 담고 설명에 한 건이 없다', () => {
  const text = read('.claude/commands/record.md')
  assert.ok(text.includes('[--and <kind> <status> ...]...'))
  assert.ok(text.includes('[--artifact <경로>]...'))
  const description = text.split('\n').find((line) => line.startsWith('description:'))
  assert.ok(description, 'description 줄')
  assert.ok(description.includes('--and'))
  assert.ok(!description.includes('한 건'))
})

const BASELINE_FLOWS = [
  ['change', 24],
  ['change-light', 15],
  ['bugfix', 24],
  ['bugfix-light', 7],
]

test('br E1: 네 흐름의 명령 문서가 기준선을 더한 단계 수를 말하고 흐름 파일에서 baseline이 specification 바로 뒤에 온다', async () => {
  const { parse } = await import('yaml')
  for (const [name, total] of BASELINE_FLOWS) {
    const text = read(`.claude/commands/${name}.md`)
    const steps = parse(read(`workflows/${name}.yaml`)).steps
    const git = steps.filter((s) => s.capability === 'git-operations').length
    assert.ok(text.includes(`단계 ${total}개다. 수동인 Git 단계 ${git}개는 순서에 들지 않는다.`), `${name}: 단계 ${total}개`)
    const ids = steps.map((s) => s.id)
    const at = ids.indexOf('specification')
    assert.ok(at >= 0, `${name}: specification 단계가 있다`)
    assert.equal(ids[at + 1], 'baseline', `${name}: baseline이 specification 바로 뒤`)
  }
  const description = read('.claude/commands/bugfix-light.md').match(/^description:\s*(.*)$/m)
  assert.ok(description, 'frontmatter에 description이 있다')
  assert.match(
    description[1],
    phrase('unit 한 계층에서 재현되는 작은 버그를 계약 고정 · 기준선 · 재현 · red · 수정 · green · 판정 일곱 단계로 끝낸다.'),
  )
})

const BASELINE_TEST_RUNNER_SENTENCES = [
  '단계 안내에 「기준선의 실패」 묶음이 있으면 그 목록과 같은 실패는 red 판정에서 빼고 남은 실패로 판정합니다 (ADR-0085). 남은 실패가 없으면 첫 실행부터 통과한 것과 같습니다.',
  '예외가 하나 있습니다. 계약을 다시 고정한 뒤 이미 있던 구현이 작업 트리에 남아 첫 실행부터 통과했으면 `summary`에 「첫 실행부터 통과 — 남은 구현」이라고 적습니다. 고칠 곳은 테스트가 아니라 작업 트리입니다 — 스캐폴드 단계로 되돌린다고 반환에 적습니다 (ADR-0085).',
  '실패가 전부 단계 안내의 「기준선의 실패」 목록에 있으면 `failed` 대신 `baseline-only`로 적고, 실패마다 `--failure "<명령 키>[#<대상>] <실패 종류> <테스트 이름>"`을 붙입니다. 실패 종류는 단언 실패면 `assertion`, 예외면 출력에 찍힌 예외 이름 그대로입니다. 테스트 이름은 러너가 찍은 전체 이름이고 중첩은 ` > `로 잇습니다. 하나라도 목록에 없으면 `failed`입니다 (ADR-0085).',
  '## 3.3 기준선',
  '첫 구현 전에 한 번 부릅니다. 판정 전의 실패가 이 변경이 만든 것인지 가를 재료를 남깁니다 (ADR-0085).',
  '- 「다시 돌릴 명령」을 최종 검증과 똑같이 전부 돌립니다. 테스트를 고치지 않고 red를 확인하지 않습니다.',
  '- 결과를 `test.baseline.result`로 적습니다. 다 통과하면 `passed`, 실패가 있으면 `failed`, 돌지 못했으면 `errored`입니다.',
  '- `failed`면 실패마다 `--failure`를 붙입니다. 모양은 3절과 같습니다. 목록이 없으면 뒤 단계가 견줄 수 없습니다.',
  '- 다음 단계의 기록보다 먼저 적습니다. 늦으면 기록 명령이 거절합니다.',
]
const BASELINE_REVIEW_SENTENCE =
  '`test.final.result` · `test.unit.result`가 `baseline-only`면 실패가 전부 기준선과 같다는 뜻입니다. 이 단계의 안내가 「기준선과 견준 결과」를 보입니다. ⚠가 있거나 원본에 그 목록에 없는 실패가 있으면 `failed`로 판정합니다. 아니면 기준선의 실패를 후속 항목으로 싣습니다 (ADR-0085).'
const BASELINE_IMPLEMENTATION_SENTENCE =
  '계약을 다시 고정한 뒤 껍데기 변형으로 다시 불렸으면, 이미 있던 구현을 실행 폴더에 패치로 남긴 것을 확인한 뒤에만 그 구현을 껍데기로 되돌립니다. 패치가 없으면 되돌리지 않고 멈춥니다. 동작 변형으로 다시 불렸으면 그 패치를 다시 고정한 계약과 견주어 다시 적용합니다 (ADR-0085).'

test('br E2: 커밋된 test-runner · review · implementation 본문이 기준선 · 다시 고정 뒤 red 문장을 담는다', () => {
  inOrder(read('.claude/agents/test-runner.md'), BASELINE_TEST_RUNNER_SENTENCES)
  assert.match(read('.claude/agents/review.md'), phrase(BASELINE_REVIEW_SENTENCE))
  assert.match(read('.claude/agents/implementation.md'), phrase(BASELINE_IMPLEMENTATION_SENTENCE))
})

test('생성된 명령 본문의 단계 수가 단계 안내의 분모와 같다', async () => {
  const { parse: parseYaml } = await import('yaml')
  const { buildStepBriefing } = await import('../briefing/step.mjs')
  for (const name of ['change', 'change-light', 'bugfix', 'review']) {
    const wf = parseYaml(read(`workflows/${name}.yaml`))
    const first = wf.steps.find((s) => s.capability !== 'git-operations')
    const { total } = buildStepBriefing({ workflow: wf, stepId: first.id, capabilities: new Map() }).position
    const git = wf.steps.length - total
    assert.ok(git > 0, name)
    assert.ok(read(`.claude/commands/${name}.md`).includes(`단계 ${total}개다. 수동인 Git 단계 ${git}개는 순서에 들지 않는다.`), name)
  }
})

const FIRST_STEPS = [
  ['bugfix-light', 'specification'],
  ['bugfix', 'requirements'],
  ['change-light', 'specification'],
  ['change', 'requirements'],
  ['decide', 'options'],
  ['incident', 'impact'],
  ['investigate', 'question'],
  ['performance', 'baseline'],
  ['review', 'unit'],
  ['rollout', 'inspect'],
]

test('caller E1: 커밋된 흐름 명령 열 개가 첫 단계 · 다음 안내 · 역할 넘김 문단을 담고 옛 읽기 문구가 없다', async () => {
  const { FLOW_CALLER_READS_PARAGRAPH, FLOW_HUMAN_APPROVAL_PARAGRAPH, FLOW_RECORD_NEXT_PARAGRAPH, FLOW_ROLE_HANDOFF_PARAGRAPH } = await import('../generators/commands.mjs')
  assert.equal(typeof FLOW_RECORD_NEXT_PARAGRAPH, 'string')
  assert.equal(typeof FLOW_ROLE_HANDOFF_PARAGRAPH, 'string')
  for (const [id, first] of FIRST_STEPS) {
    assert.ok(exists(`.claude/commands/${id}.md`), `.claude/commands/${id}.md가 있다`)
    const text = read(`.claude/commands/${id}.md`)
    assert.match(text, phrase(FLOW_RECORD_NEXT_PARAGRAPH), `${id}: 다음 단계 안내 문단`)
    assert.match(text, phrase(FLOW_ROLE_HANDOFF_PARAGRAPH), `${id}: 역할에게 넘기는 것 문단`)
    assert.match(text, phrase(FLOW_CALLER_READS_PARAGRAPH), `${id}: 부르기 전에 읽지 않는 것 문단`)
    assert.match(text, phrase(FLOW_HUMAN_APPROVAL_PARAGRAPH), `${id}: 사람의 승인 문단`)
    assert.match(text, phrase(`첫 단계는 \`${first}\` 단계다.`), `${id}: 첫 단계`)
    assert.doesNotMatch(text, phrase('를 읽고 그 순서대로'), `${id}: 옛 읽기 문구`)
    assert.doesNotMatch(text, phrase('직접 확인해야 한다'), `${id}: 옛 확인 문구`)
    assert.match(text, phrase('워크플로 파일은 따로 읽지 않는다'), `${id}: 따로 읽지 않는다`)
  }
})

test('caller E2: 커밋된 Codex 진입 문서의 흐름 고르기 절이 새 note와 첫 단계 줄을 담는다', async () => {
  const { CODEX_FLOW_NOTE } = await import('../generators/flow-entry.mjs')
  assert.equal(typeof CODEX_FLOW_NOTE, 'string')
  const codex = read('.codex/AGENTS.md')
  const start = codex.indexOf('## 흐름 고르기')
  assert.ok(start >= 0, '## 흐름 고르기 절이 있다')
  const next = codex.indexOf('\n## ', start + 1)
  const section = codex.slice(start, next < 0 ? undefined : next)
  const noteAt = section.search(phrase(CODEX_FLOW_NOTE))
  assert.ok(noteAt >= 0, 'C8의 note 글자가 있다')
  const line = '첫 단계 — ' + FIRST_STEPS.map(([id, step]) => `\`${id}\` ${step}`).join(' · ')
  const lineAt = section.indexOf(line)
  assert.ok(lineAt > noteAt, '첫 단계 줄이 note 뒤에 있다')
})

test('caller E3: 커밋된 /record 명령이 [--next]를 담고 설명에 --next가 있다', () => {
  const text = read('.claude/commands/record.md')
  assert.ok(text.includes('[--next]'))
  const description = text.split('\n').find((line) => line.startsWith('description:'))
  assert.ok(description, 'description 줄')
  assert.ok(description.includes('--next'))
})

const REMAINING_RUNNER_SENTENCES = [
  '테스트 설계로 되돌린 뒤에도 같습니다. 통합 · E2E에서 첫 실행부터 통과했는데 그 원인이 같은 계층의 구현 단계가 남긴 구현이면 `moot`가 아닙니다 — `rejected`로 적고 `summary`에 「첫 실행부터 통과 — 남은 구현」이라고 적습니다. 껍데기 변형이 없는 계층이면 구현 전 상태로 되돌린다고 반환에 적습니다. 부른 쪽이 남은 구현을 되돌린 패치 경로를 넘겼으면 `red-proof` 기록에 실행 출력 다음으로 그 패치를 `--artifact`로 하나 더 줍니다 (ADR-0086).',
  '- 「다시 돌릴 명령」에 `lint` 줄이 있으면 프로파일이 lint 키를 선언한 것입니다. 계층 명령과 함께 돌리고 원본을 `--artifact`로 줍니다. lint가 실패하면 결과는 `failed`입니다 — 기준선은 lint를 돌리지 않으므로 lint 실패는 `baseline-only`가 될 수 없습니다. 되돌릴 곳은 실패한 파일을 쓴 단계라고 반환에 적습니다 (ADR-0086).',
]
const REMAINING_TESTER_SENTENCE =
  '- 돌려 보니 같은 계층의 구현이 작업 트리에 남아 있어 구현 없이 실패하는 모습(red)을 볼 수 없으면, 테스트를 약하게 고치거나 구현을 되돌리지 않습니다. 반환의 막힌 것 칸에 `남은 구현 — red를 볼 수 없다 · <계층> · <남은 구현 파일 또는 「모른다」>`를 한 줄로 적습니다. 테스트를 다 썼으면 결과 칸은 「됐다」입니다 (ADR-0086).'
const REMAINING_IMPLEMENTATION_SENTENCE =
  '테스트 설계로 되돌린 뒤에도 같습니다. 되돌리거나 다시 적용하는 명령(`git restore` · `git apply` · 생성 명령 · 껍데기를 쓰는 쓰기 도구)이 실행 환경의 권한에 막히면 다른 표기로 같은 일을 하지 않습니다 — 리다이렉트로 HEAD 내용을 쓰거나, 다른 git 명령으로 바꾸거나, 패치를 손으로 옮겨 적지 않습니다. 반환의 막힌 것 칸에 `되돌림 막힘 — <막힌 명령> · <막은 쪽이 낸 까닭> · <작업 트리 상태>`를 적고 멈춥니다. 생성 명령이 쓰는 파일은 패치로 다시 적용하지 않고 생성 명령으로 맞춥니다 (ADR-0086).'
const REMAINING_SPEC_SENTENCE =
  '**계약 문서를 다 쓴 뒤 lint를 돌립니다** (ADR-0086). 단계 안내에 「기록 전에 돌릴 lint」 묶음이 있으면 `contract-diff`를 적기 전에 그 「돌리는 법」 줄을 돌립니다. 이 단계가 쓴 파일의 실패는 고치고 다시 돌립니다. 쓰지 않은 파일의 실패는 고치지 않고 반환의 막힌 것 칸에 적습니다. 돌린 원본은 통과했든 실패했든 `contract-diff` 기록에 `--artifact`로 하나 더 줍니다. 그 줄이 권한에 막히면 lint 도구를 직접 부르는 다른 표기로 대신하지 않고 막혔다고 적습니다. 묶음이 없으면 프로파일이 lint 키를 선언하지 않은 것이고 할 일이 없습니다.'

for (const dir of ['.claude']) {
  test(`rg E1: 커밋된 ${dir} 역할 문서 넷이 남은 구현 되돌림 · 멈춤 · lint 문장을 담고 기존 기준선 문장 순서가 그대로다`, () => {
    const runner = read(`${dir}/agents/test-runner.md`)
    inOrder(runner, BASELINE_TEST_RUNNER_SENTENCES.slice(0, 2))
    inOrder(runner, [BASELINE_TEST_RUNNER_SENTENCES[1], REMAINING_RUNNER_SENTENCES[0]])
    inOrder(runner, REMAINING_RUNNER_SENTENCES)
    assert.match(read(`${dir}/agents/tester.md`), phrase(REMAINING_TESTER_SENTENCE))
    inOrder(read(`${dir}/agents/implementation.md`), [
      BASELINE_IMPLEMENTATION_SENTENCE,
      REMAINING_IMPLEMENTATION_SENTENCE,
      'UI 구현에서는:',
    ])
    inOrder(read(`${dir}/agents/spec.md`), [REMAINING_SPEC_SENTENCE, '## 다시 고정할 때'])
  })
}

// ADR-0087 — unit 계층의 해당 없음. 계약 C8의 문장이다.
const UNIT_APPLICABILITY_SENTENCES = [
  '**unit 계층은 해당 있음이 기본이고, 아래 가운데 하나라도 참이면 해당 있음입니다** (ADR-0087).',
  '1. 입력과 출력이 있는 동작(계산 · 판정 · 변환 · 상태 전이)이 하나라도 바뀌는가.',
  '2. 프로파일이 unit 계층에 배정한 파일(`testing.layers.unit.filePatterns`)이 이 변경이 바꾸는 값 · 동작을 이미 단언하는가.',
  '둘 다 거짓일 때만 해당 없음입니다. 질문마다 어떻게 확인했는지(읽은 파일 · 돌린 검색)를 사유에 적습니다. 「테스트를 쓰기 귀찮다」 · 「작은 변경이다」는 까닭이 아닙니다. 어떤 단언이 실패를 먼저 보일 수 없다는 것도 까닭이 아닙니다 — 그때 unit은 해당 있음입니다.',
  '**unit을 해당 없음으로 판정하면 조건 둘이 붙습니다** (ADR-0087). 사람의 승인이 있어야 하고, 이 승인에는 면제가 없습니다 — `e2eExemptPaths`는 unit에 적용되지 않습니다. 그리고 ui · 통합 · E2E 가운데 적어도 하나가 해당 있음이고 그 계층이 실패를 먼저 확인한 뒤 통과해야 합니다. 넷이 모두 해당 없음이면 승인이 있어도 끝까지 갈 수 없습니다. 판정을 굽히지 않고 반환의 막힌 것 칸에 적습니다. 승인이 필요하면 지어내지 않고 같은 칸에 올립니다.',
  'unit을 해당 없음으로 판정했으면 테스트 계획에 구현을 할 계층을 적습니다. ui · 통합 · E2E 순서로 처음 해당 있음인 계층입니다. 그 계층의 테스트는 구현 전에 실패해야 합니다. 이런 변경이 데이터 레이어도 바꾸면 통합 계층은 해당 있음입니다.',
]

test('una E1: 커밋된 계약 고정 역할 문서가 unit 해당 여부 문단을 통합 문단 앞에 담고 unit을 판정 대상에 넣는다', () => {
  const text = read('.claude/agents/spec.md')
  inOrder(text, [
    '증거로 남기는 것은 넷이고 `required`는 `applicable`로 적습니다 (아래 해당 여부 판정)',
    '동작 변경 작업의 unit은 `not-applicable`로 둘 수 없습니다. unit의 해당 없음은 그런 동작이 하나도 바뀌지 않을 때만입니다.',
    '`test.unit.applicability` · `test.ui.applicability`',
    ...UNIT_APPLICABILITY_SENTENCES,
    '**통합 계층은 아래 가운데 하나라도 참이면 해당 있음입니다** (ADR-0072).',
  ])
  assert.doesNotMatch(text, phrase('`unit`은 해당 여부 증거가 없습니다'))
})

const UNIT_IMPLEMENTATION_SENTENCE =
  '앞 계층이 해당 없음이어서 넘어왔으면, 처음 해당 있음인 계층의 변형이 이 변경의 구현을 합니다. 그때도 그 계층의 red 증거가 먼저입니다. 데이터 레이어의 변경은 그것을 쓸 수 있는 변형이 자기 계층의 red 뒤에 합니다. 그 변형이 해당 없음으로 넘어가면 쓰지 않고 멈춰 계약 고정으로 되돌립니다 (ADR-0087).'
const UNIT_RUNNER_SENTENCES = [
  '해당 없음으로 판정된 계층과 수동으로 검증한 계층은 돌리지 않는다. unit은 해당 없음으로 판정됐어도 돌린다 — 있던 테스트가 깨지지 않았는지 본다 (ADR-0087).',
  '## 4. 해당 없음 (unit · ui · integration · e2e)',
  'unit의 해당 없음에는 사람의 승인이 있어야 하고, 다른 계층이 하나는 확인해야 한다 (ADR-0087).',
]
const UNIT_REVIEW_SENTENCE =
  '`test.unit.result` 또는 해당 없음 판정(`test.unit.applicability: not-applicable`). 해당 없음이면 넷을 봅니다. 사람의 승인 원본이 unit 계층에 대한 것인가. 사유가 unit 계층의 두 질문에 답하고 둘 다 거짓인가. diff에 입력과 출력이 있는 동작의 변화가 없는가. 해당 있음인 계층의 테스트가 이 변경을 실제로 보는가. 하나라도 아니면 `passed`로 판정하지 않습니다 (ADR-0087).'

test('una E2: 커밋된 구현 · 테스트 실행 · 판정 역할 문서가 unit 해당 없음 문장을 담고 생략 불가라는 옛 문장이 없다', () => {
  inOrder(read('.claude/agents/implementation.md'), [
    '`e2e`: 사용자 여정을 막는 마지막 애플리케이션 연결만 구현합니다.',
    UNIT_IMPLEMENTATION_SENTENCE,
    BASELINE_IMPLEMENTATION_SENTENCE,
  ])

  const runner = read('.claude/agents/test-runner.md')
  inOrder(runner, UNIT_RUNNER_SENTENCES)
  assert.doesNotMatch(runner, phrase('unit은 생략할 수 없다.'))

  const review = read('.claude/agents/review.md')
  inOrder(review, [UNIT_REVIEW_SENTENCE, '`test.final.result` — 생략 불가.'])
  assert.doesNotMatch(review, phrase('`test.unit.result` — 생략 불가'))
})

test('rg E2: 커밋된 생성물이 지금 소스로 다시 생성한 결과와 같다', async () => {
  const { spawnSync } = await import('node:child_process')
  const r = spawnSync(process.execPath, ['tooling/generators/generate.mjs', '--check'], {
    cwd: new URL('../../', import.meta.url),
    encoding: 'utf8',
  })
  assert.equal(r.status, 0, `${r.stdout}\n${r.stderr}`)
})

const COUNT_RUNNER_SENTENCE =
  '- 명령마다(대상별 명령이면 대상마다) 실제로 돈 테스트 수를 원본 출력의 러너 요약에서 옮겨 적습니다. 기록 명령의 `--count "<명령 키>[#<대상>] <수>"`를 명령마다 한 번씩 붙이고, 반환의 증거에도 같은 글자를 적습니다. 수는 통과와 실패를 더한 것입니다. skip · todo처럼 돌지 않은 테스트와 취소된 테스트는 세지 않습니다. 파일 수가 아니라 테스트 수이고, 요약이 여럿이면 더합니다. 러너가 수를 내지 않거나 명령이 돌지 못했으면 짐작하지 않고 수 자리에 `unknown`을 적습니다. lint에는 붙이지 않습니다 (ADR-0088).'
const COUNT_BASELINE_SENTENCE =
  '- 돈 테스트 수를 3.1절과 똑같이 명령마다 붙입니다. 수가 없으면 최종 검증이 견주지 못합니다 (ADR-0088).'
const COUNT_REVIEW_SENTENCE =
  '- 이 단계의 안내가 「돈 테스트 수」를 보입니다. 기준선보다 줄었거나 0개면 까닭이 계약이나 diff로 설명되는지 확인하고, 설명되지 않으면 `passed`로 판정하지 않습니다. 설명되면 그 까닭을 판정에 적습니다. 「견주지 못했다」와 묶음에 없는 명령은 줄지 않았다는 뜻이 아닙니다 — 기준선과 최종 검증의 원본에서 러너 요약을 읽어 직접 견줍니다. 기준선에서 돈 명령이 최종 검증에서 돌지 않았으면 줄어든 것으로 봅니다. 읽어도 알 수 없으면 견주지 못했다고 후속 항목으로 싣습니다 (ADR-0088).'

/** `from` 제목부터 `to` 제목 앞까지. */
const between = (text, from, to) => {
  const start = text.indexOf(from)
  const end = text.indexOf(to, start + from.length)
  assert.ok(start >= 0 && end > start, `${from} … ${to} 절이 있다`)
  return text.slice(start, end)
}

test('tc E1: 커밋된 test-runner 본문이 3.1절의 lint 항목 바로 뒤와 3.3절 목록 끝에 돈 테스트 수 문장을 담는다', () => {
  const text = read('.claude/agents/test-runner.md')
  const final = between(text, '## 3.1 최종 검증', '## 3.2 ')
  assert.match(final, phrase(`${REMAINING_RUNNER_SENTENCES[1]} ${COUNT_RUNNER_SENTENCE} ${RECORD_SENTENCES[0]}`))
  const baseline = between(text, '## 3.3 기준선', '## 4. 해당 없음')
  assert.match(baseline, phrase(`${BASELINE_TEST_RUNNER_SENTENCES.at(-1)} ${COUNT_BASELINE_SENTENCE}`))
  assert.match(baseline.trimEnd(), new RegExp(`${phrase(COUNT_BASELINE_SENTENCE).source}$`))
})

test('tc E2: 커밋된 review 본문이 baseline-only 항목과 ui 결과 항목 사이에 돈 테스트 수 문장을 담는다', () => {
  assert.match(
    read('.claude/agents/review.md'),
    phrase(`${BASELINE_REVIEW_SENTENCE} ${COUNT_REVIEW_SENTENCE} - \`test.ui.result\``),
  )
})

test('커밋된 review 본문이 통합 · E2E 해당 없음의 사유를 읽는 항목을 담는다', () => {
  assert.match(
    read('.claude/agents/review.md'),
    phrase(
      '- 통합이나 E2E가 해당 없음이면 계층마다 판정 증거의 원본에서 사유를 읽습니다. 요약이 짧은 것은 문제가 아닙니다. 그 계층의 두 질문에 각각 답했는가 — 질문은 계약 고정 역할 문서의 해당 여부 판정에 있는 글자를 열어 읽고, 빠뜨린 조건이 없는지 견줍니다. 질문마다 어떻게 확인했는지(읽은 파일 · 돌린 검색)를 적었는가. 두 답이 모두 거짓인가. 하나라도 아니면 승인이나 면제가 있어도 **판정하지 않고 되돌립니다.** 빠진 답을 직접 확인해 채우지 않습니다 (ADR-0072 · ADR-0081).',
    ),
  )
})

test('커밋된 테스트 실행 · 판정 역할 본문이 해당 없음인 통합 계층의 규칙을 담는다', () => {
  inOrder(read('.claude/agents/test-runner.md'), [
    '해당 없음으로 판정된 통합 계층도 프로파일에 명령이 있으면 돌린다 — 새 테스트는 쓰지 않고, 있던 테스트가 깨지지 않았는지만 본다 (ADR-0089).',
    '- 해당 없음인 통합 계층의 명령이 기준선에서 환경이 없어(서버 · 데이터베이스 · 기기) 돌지 못했으면, 그 명령 때문에 결과를 `errored`로 적지 않습니다. 수 자리에 `unknown`을 적고 원본을 함께 주고 요약에 까닭을 적습니다. 최종 검증에서도 같은 까닭이면 똑같이 합니다. 기준선에서는 돌았는데 최종 검증에서 돌지 못했으면 `errored`입니다 (ADR-0089).',
    '- 해당 없음인 통합 계층에서 기준선에 없던 실패가 나오면 `failed`로 남깁니다. 되돌릴 곳은 구현이 아니라 계약 고정이라고 반환에 적습니다 — 해당 없음 판정이 틀렸다는 신호입니다 (ADR-0089).',
  ])
  assert.match(
    read('.claude/agents/review.md'),
    phrase(
      '- 해당 없음인 통합 계층도 프로파일에 명령이 있으면 기준선과 최종 검증이 돌립니다. `test.final.result`의 원본에 그 명령이 없으면 **판정하지 않고 그 증거를 남긴 단계(전이 조건의 `from`)로 되돌립니다.** 대상별 명령이면 프로파일의 대상이 전부 있어야 합니다. 두 원본이 모두 환경이 없어 돌지 못했다고 하면 막지 않고 후속 항목으로 싣습니다 (ADR-0089).',
    ),
  )
})

test('있던 테스트의 약화 규칙이 역할 셋과 게이트에 있고 커밋된 역할 본문도 담는다', () => {
  for (const [path, sentence] of [
    ['capabilities/specification/agents/spec.md', '요구사항의 추론을 한꺼번에 확인받은 것은 이 승인이 아닙니다.'],
    ['.claude/agents/spec.md', '`기존 테스트 약화 — 사람의 승인 필요 · <건수> · 테스트마다 전과 뒤를 보이고 사용자에게 따로 묻는다. 받아들인 요구사항이나 부른 쪽의 판단은 답이 아니다 · 답할 사람이 없으면 여기서 멈춘다 · 답의 원문은 contract-diff를 기록할 때 --artifact로 하나 더 준다 · 승인 전에는 기록하지 않는다`를 적습니다.'],
    ['.claude/agents/tester.md', '계약의 「약해지는 기존 테스트」 절에 적힌 테스트만 적힌 만큼 고칩니다.'],
    ['.claude/agents/review.md', '약해진 테스트마다 diff에 보이는 그 약화를 승인한 사람의 답 원본이 `contract-diff`의 artifact에 있어야 합니다. 거절했거나 다른 약화를 승인한 답은 승인이 아닙니다.'],
    ['.claude/agents/review.md', '없으면 까닭이 맞아 보여도 Critical로 싣고 `passed`로 판정하지 않습니다.'],
    ['workflows/gates/require-test-evidence.md', '`approval-record`로 적지 않는다'],
    ...[
      ['.claude/agents/spec.md', '입니다', '아닙니다'],
      ['.claude/agents/tester.md', '입니다', '아닙니다'],
      ['.claude/agents/review.md', '입니다', '아닙니다'],
      ['workflows/gates/require-test-evidence.md', '다', '아니다'],
    ].flatMap(([path, is, isNot]) => [
      [path, `다른 경로나 다른 구현이 낸 답과 견주던 단언에서 그 견주는 상대를 새로 쓴 계산이나 고정값으로 바꾸는 것도 약화${is}.`],
      [path, `적혀 있던 고정값이나 저장된 기대 출력을 새 값으로 고치는 것은 약화가 ${isNot}`],
    ]),
  ]) {
    assert.match(read(path), phrase(sentence), path)
  }
})
