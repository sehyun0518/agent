/** @typedef {{id: string, when: string}} FlowChoice */

export const FLOW_ENTRY_COMMAND = 'work'

export const FLOW_ENTRY_DESCRIPTION =
  '일을 받았는데 어느 흐름인지 정해지지 않았으면 먼저 이것을 부른다. 받은 일을 흐름 표에 대어 하나를 고르고 그 흐름의 명령으로 넘어간다.'

export const FLOW_ENTRY_LEAD =
  '**일을 받으면 먼저 흐름을 고른다.** 받은 일을 아래 표에 대어 흐름 하나를 고른다.'

export const FLOW_ENTRY_RULES = [
  '고른 흐름과 이유를 한 줄로 말하고 그 흐름의 명령(`/change` 등)으로 넘어간다. 매번 확인을 구하지 않는다.',
  '둘 이상에 걸치거나 어느 것에도 맞지 않으면 고르지 않고 사용자에게 묻는다. 후보와 갈리는 점을 함께 말한다.',
  '코드를 바꾸기 전에 사용자가 정해야 하는 것이 있으면 `decide`가 먼저다. 원인을 모르면 `investigate`가 먼저다 — 다만 출시된 것에서 지금 나고 있는 문제는 `incident`가 먼저다.',
  '`change-light`는 그 흐름의 설명에 적힌 시작 조건에 답한 뒤에만 고른다. 망설여지면 `change`다.',
  '`bugfix-light`는 그 흐름의 설명에 적힌 자격 네 질문에 답한 뒤에만 고른다. 망설여지면 `bugfix`다.',
  '고른 뒤의 순서는 여기 옮겨 적지 않는다. 그 흐름의 명령과 워크플로 파일이 단일 출처다.',
]

export const CODEX_FLOW_NOTE =
  'Codex에는 슬래시 명령이 없다. 「그 흐름의 명령」 자리에서는 `workflows/<흐름 id>.yaml`을 읽고 그 순서대로 진행한다.'

const nonEmpty = (value) => typeof value === 'string' && value.trim().length > 0

/** 입력 순서를 지키고 `id`·`when`이 문자열인 원소만 남긴다. */
export function flowChoices(workflows) {
  if (!Array.isArray(workflows)) return []
  return workflows
    .filter((w) => nonEmpty(w?.id) && nonEmpty(w?.when))
    .map((w) => ({ id: w.id, when: w.when }))
}

/** @param {FlowChoice[]} choices */
export function renderFlowTable(choices) {
  if (!Array.isArray(choices) || choices.length === 0) return ''
  const rows = choices.map((c) => `| \`${c.id}\` | ${c.when} |`)
  return ['| 흐름 | 언제 고르나 |', '|---|---|', ...rows].join('\n') + '\n'
}

/** @param {FlowChoice[]} choices */
export function renderFlowEntry(choices) {
  const table = renderFlowTable(choices)
  if (table === '') return ''
  const rules = FLOW_ENTRY_RULES.map((rule) => `- ${rule}`).join('\n')
  return `${FLOW_ENTRY_LEAD}\n\n${table}\n${rules}\n`
}

/** 소비 저장소로 낼 때는 워크플로 파일이 하네스 안에 있다. */
export function codexFlowNote(harnessPath) {
  if (!nonEmpty(harnessPath) || harnessPath === '.') return CODEX_FLOW_NOTE
  return CODEX_FLOW_NOTE.replace('`workflows/<흐름 id>.yaml`', `\`${harnessPath}/workflows/<흐름 id>.yaml\``)
}

/**
 * @param {FlowChoice[]} choices
 * @param {string|null} [harnessPath] 소비 저장소 기준 하네스 경로
 */
export function renderCodexFlowSection(choices, harnessPath) {
  const entry = renderFlowEntry(choices)
  if (entry === '') return ''
  return `## 흐름 고르기\n\n${entry}\n${codexFlowNote(harnessPath)}\n\n`
}

/** @returns {Array<{name: 'work', kind: 'entry', title: string, description: string, choices: FlowChoice[]}>} */
export function commandsFromFlowEntry(workflows) {
  const choices = flowChoices(workflows)
  if (choices.length === 0) return []
  return [
    {
      name: FLOW_ENTRY_COMMAND,
      kind: 'entry',
      title: '흐름 고르기',
      description: FLOW_ENTRY_DESCRIPTION,
      choices,
    },
  ]
}
