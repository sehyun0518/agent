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
