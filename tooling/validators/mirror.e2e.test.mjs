// 하네스 저장소에서 흐름 명령을 여는 사람이 실제로 읽는 파일을 본다 — 커밋된 생성물이다.
// 생성기를 돌리지 않는다. 생성물과 소스의 어긋남은 `generate --check`가 따로 본다.

import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'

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
