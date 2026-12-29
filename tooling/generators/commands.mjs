import { shellArg } from '../shell.mjs'
import { toPosix } from './consumer-mirror.mjs'

/** `git-operations#pr-create` → `git-pr-create` */
function shortId(capabilityId, variant) {
  const head = capabilityId.replace(/-operations$/, '').replace(/^project-design$/, 'project')
  return `${head}-${variant}`
}

/**
 * @param {Map<string, any>|Iterable<[string, any]>} capabilities
 * @returns {Array<{name, kind, capability, variant, title, description}>}
 */
export function commandsFromCapabilities(capabilities) {
  const entries = capabilities instanceof Map ? capabilities : new Map(capabilities)
  const out = []
  for (const [id, capability] of entries) {
    // 워크플로가 자동 단계로 둘 수 없는 것 = 사람이 직접 부르는 것.
    if (capability?.chaining?.autoTriggerable !== false) continue
    for (const [variant, scope] of Object.entries(capability.variants ?? {})) {
      out.push({
        name: shortId(id, variant),
        kind: 'variant',
        capability: id,
        variant,
        title: scope.title ?? variant,
        description: (scope.description ?? capability.description ?? '').trim(),
      })
    }
  }
  return out
}

/**
 * 삽입 지점이 없는 프로파일 역할은 수동 전용이다 (ADR-0010).
 *
 * @param {{agents?: Array, workflowExtensions?: Array}} profile
 * @returns {Array<{name, kind, runner, title, description}>}
 */
export function commandsFromProfile(profile) {
  const inserted = new Set(
    (profile.workflowExtensions ?? []).flatMap((e) => (e.insert ?? []).map((i) => i.runner)),
  )
  return (profile.agents ?? [])
    .filter((agent) => !inserted.has(agent.id))
    .map((agent) => ({
      name: agent.id.replace(/^project-design-/, 'project-'),
      kind: 'agent',
      runner: agent.id,
      title: agent.id,
      description: (agent.description ?? '').trim(),
    }))
}

/**
 * 고른 팩이 이 워크플로에 끼우는 단계. `workflow: "*"` 삽입도 앵커 capability가 흐름에 없으면 붙지 않는다.
 *
 * @returns {Array<{profile: string, id: string, runner: string}>}
 */
export function insertionsForWorkflow(workflow, profiles) {
  const steps = workflow?.steps ?? []
  const out = []
  for (const profile of profiles ?? []) {
    for (const extension of profile.workflowExtensions ?? []) {
      if (!extensionApplies(extension, workflow?.id)) continue
      for (const insert of extension.insert ?? []) {
        if (!hasAnchor(steps, insert)) continue
        out.push({ profile: profile.id, id: insert.id, runner: insert.runner })
      }
    }
  }
  return out
}

/** 이 삽입이 이 흐름의 것인가. `*`는 모든 흐름이다 (ADR-0032). */
export function extensionApplies(extension, workflowId) {
  return extension?.workflow === '*' || extension?.workflow === workflowId
}

/** 이 삽입이 이 단계에 붙는가. YAML이 값 없는 키(`anchorStep:`)를 `null`로 파싱하므로 `== null`로 본다. */
export function anchoredAt(step, insert) {
  return (
    step?.capability === insert?.anchorCapability &&
    (insert?.anchorStep == null || step?.id === insert.anchorStep)
  )
}

function hasAnchor(steps, insert) {
  return steps.some((step) => anchoredAt(step, insert))
}

export function findDuplicateCommands(commands) {
  const seen = new Map()
  const dupes = []
  for (const c of commands) {
    if (seen.has(c.name)) dupes.push({ name: c.name, sources: [seen.get(c.name), sourceOf(c)] })
    else seen.set(c.name, sourceOf(c))
  }
  return dupes
}

function sourceOf(c) {
  if (c.kind === 'variant') return `${c.capability}#${c.variant}`
  if (c.kind === 'workflow') return `workflows/${c.workflow}.yaml`
  if (c.kind === 'entry') return 'tooling/generators/flow-entry.mjs'
  return c.runner
}

/** 흐름을 돌리는 사람을 돕는 도구 커맨드. 본문에 절차를 옮겨 적지 않고 스크립트만 가리킨다 (ADR-0032). */
export const TOOL_COMMANDS = [
  {
    name: 'step',
    kind: 'tool',
    script: 'npm run step -- <workflow> <step> [--profile <경로>] [--run <runId>]',
    description:
      '워크플로 단계 하나에 필요한 것을 한 화면으로 모은다 — 돌릴 명령·계층 규약·게이트·선행 증거·남길 증거·내는 토큰·팩이 끼운 단계.',
    note:
      '출력은 선언에서 그때그때 조립된다. **실행하지 않는다** — 단계를 부르는 것도 증거를 남기는 것도 사람이 한다 (ADR-0002 · ADR-0032).',
  },
  {
    name: 'record',
    kind: 'tool',
    script:
      'npm run record -- <workflow> <step> <kind> <status> [--summary "<한 줄>"] [--artifact <경로>]... [--and <kind> <status> ...]... [--next] [--profile <경로>] [--run <runId>]',
    description:
      '증거 레코드를 모양을 확인한 뒤 그 흐름의 증거 파일 끝에 덧붙인다. --and로 같은 단계의 여러 건을 한 번에 받고, 하나라도 맞지 않으면 아무것도 적지 않는다. --next를 주면 적은 뒤 다음에 할 일이 있는 단계의 안내를 이어서 찍는다.',
    note:
      '**판정하지 않는다** — 없는 단계 · 어휘에 없는 kind · 허용되지 않는 status · 빠진 원본 경로만 거절한다. 증거가 옳은지는 게이트와 사람이 본다 (ADR-0052).',
  },
  {
    name: 'init',
    kind: 'tool',
    script: 'npm run init -- <소비저장소 경로>',
    description:
      '소비 저장소에 프로파일 뼈대를 놓고 코어가 찾는 명령 키를 알려준다. 이미 있으면 손대지 않는다.',
    note:
      '**탐지하지 않는다** — package.json을 읽어 라이브러리를 알아내면 하네스가 생태계를 아는 것이 된다 (ADR-0026). 채울 것을 선언에서 유도해 보여줄 뿐이고 무엇을 쓸지는 저장소가 정한다 (ADR-0039).',
  },
  {
    name: 'reviews',
    kind: 'tool',
    script: 'npm run reviews -- <pr번호>',
    description:
      '머지 전에 답하지 않은 리뷰 지적과 진행 중인 체크를 센다. 남아 있으면 0이 아닌 코드로 끝난다.',
    note:
      'GitHub에서 그때그때 읽는다. **막지 않는다** — 머지 여부는 사람이 정하고, 이 명령은 아직 볼 것이 남았는지만 말한다 (ADR-0034).',
  },
]

/** @returns {Array<{command: string, script: string}>} */
export function findMissingToolScripts(tools, packageScripts) {
  const known = new Set(Object.keys(packageScripts ?? {}))
  const missing = []
  for (const tool of tools ?? []) {
    const script = /^npm run ([a-z][a-z0-9:-]*)/.exec(tool?.script ?? '')?.[1]
    if (!script || known.has(script)) continue
    missing.push({ command: tool.name, script })
  }
  return missing
}

export function findToolCommandsWithoutNote(tools) {
  return (tools ?? []).filter((t) => !t?.note?.trim()).map((t) => t?.name).filter(Boolean)
}

export function commandsFromTools() {
  return TOOL_COMMANDS.map((c) => ({ ...c }))
}

export function commandsFromWorkflows(workflows, profiles = []) {
  return (workflows ?? []).map((w) => ({
    name: w.id,
    kind: 'workflow',
    workflow: w.id,
    title: w.title ?? w.id,
    description: (w.description ?? '').trim(),
    stepCount: (w.steps ?? []).length,
    // 진행 순서에 들지 않는 수동 Git 단계 수. 단계 안내의 번호는 이것을 뺀 개수다 (ADR-0068).
    gitStepCount: (w.steps ?? []).filter((step) => step?.capability === 'git-operations').length,
    readsApplicability: readsApplicability(w),
    firstStep: firstStepOf(w),
    insertions: insertionsForWorkflow(w, profiles),
  }))
}

const APPLICABILITY = /^test\.[a-z0-9-]+\.applicability$/

/** 이 흐름의 어느 단계든 계층 해당 여부(`test.<layer>.applicability`)를 전이 조건으로 보는가. */
export function readsApplicability(workflow) {
  const steps = Array.isArray(workflow?.steps) ? workflow.steps : []
  return steps.some((step) => {
    const groups = Array.isArray(step?.expectAnyOf) ? step.expectAnyOf : []
    const conditions = [
      ...(Array.isArray(step?.expect) ? step.expect : []),
      ...groups.flatMap((g) => (Array.isArray(g?.conditions) ? g.conditions : [])),
    ]
    return conditions.some((c) => typeof c?.evidence === 'string' && APPLICABILITY.test(c.evidence))
  })
}

/** 소비 저장소 기준 하네스 상대 경로. 하네스 자기 미러(`into`가 null)면 null (ADR-0020). */
export function harnessPathFrom(into, root, relative) {
  if (!into) return null
  // Windows의 백슬래시는 셸에서 안 먹는다 (ADR-0040).
  const rel = toPosix(relative(into, root))
  return rel === '' ? '.' : rel
}

/** 하네스가 자기 흐름을 돌릴 때 쓰는 프로파일. 하네스 루트 기준이다. */
export const OWN_PROFILE = '.agent-harness/profile.yaml'

export function toolScript(command, harnessPath) {
  // 하네스 자신도 프로파일을 갖는다 (ADR-0062).
  if (!harnessPath || harnessPath === '.') {
    return command.script.replace('[--profile <경로>]', `--profile ${OWN_PROFILE}`)
  }
  // 도구가 인자를 현재 위치에서 푸므로, `cd` 뒤에는 자리표시자를 하네스에서 본 경로로 바꾼다.
  const back = backTo(harnessPath)
  const script = command.script
    .replace('[--profile <경로>]', `--profile ${shellArg(`${back}/.agent-harness/profile.yaml`)}`)
    .replace('<소비저장소 경로>', shellArg(back))
  return [`cd ${shellArg(harnessPath)}   # npm 스크립트는 하네스에 있다`, script].join('\n')
}

/** 하네스에서 소비 저장소로 돌아가는 경로. 하네스가 밖(`..`)에 있으면 못 만들어 자리표시자를 남긴다. */
export function backTo(harnessPath) {
  const parts = harnessPath.split('/').filter((p) => p !== '' && p !== '.')
  if (parts.some((p) => p === '..')) return '<소비저장소 절대경로>'
  return parts.map(() => '..').join('/')
}

/** 워크플로 파일에 없는, 팩이 끼운 단계가 있다는 사실을 알린다. */
export function renderInsertionNotice(insertions, catalogLabel) {
  // 모양이 틀린 원소는 세지 않는다.
  const known = (Array.isArray(insertions) ? insertions : [])
    .map((insertion) => insertion?.id)
    .filter((id) => typeof id === 'string' && id.length > 0)
  if (known.length === 0) return ''
  const ids = known.map((id) => `\`${id}\``).join(' · ')
  return (
    `**워크플로 파일에 없는 단계가 ${known.length}개 더 있다.**\n\n` +
    `- \`${catalogLabel}\`의 팩이 \`workflowExtensions\`로 끼운다 — ${ids}\n\n` +
    `삽입 지점은 팩이 소유하므로 그 파일에서 읽는다. 워크플로 파일만 따르면\n` +
    `팩이 끼운 단계가 통째로 빠지고, 아무것도 그것을 지적하지 않는다.\n\n` +
    `저장소가 그 팩을 켰을 때만 붙는다. 붙는지는 \`npm run step\`이 말한다.\n\n`
  )
}

/** 명령 본문의 전이 조건 문단. 계층 이야기는 계층 해당 여부를 보는 흐름에만 붙는다 (ADR-0071). */
export function transitionParagraph(command) {
  const head =
    `각 step의 \`expect\`·\`expectAnyOf\`가 전이 조건이고, \`gate\`가 가리키는\n` +
    `\`workflows/gates/*.md\`가 무엇을 봐야 하는지 정한다. 단계 안내가 둘을 호출 시점에\n` +
    `모아 보이므로 워크플로 파일은 따로 읽지 않는다. 게이트 문서는 안내에 \`gate\` 줄이 있는\n` +
    `단계에서 그 게이트의 것만 연다 — 통과 조건의 확인 항목은 안내에 없고 게이트 문서에 있다.`
  if (command?.readsApplicability !== true) return `${head}\n\n`
  return (
    `${head} 계층은 전부 필수다 —\n` +
    `건너뛰는 것이 아니라 계약 고정 단계의 \`test.<layer>.applicability\` 판정이\n` +
    `\`not-applicable\`일 때 넘어간다 (ADR-0038).\n\n`
  )
}

/** 워크플로 파일 순서로 첫 단계 가운데 Git 단계가 아닌 것의 id. 없거나 모양이 틀리면 null. */
export function firstStepOf(workflow) {
  const steps = Array.isArray(workflow?.steps) ? workflow.steps : []
  for (const step of steps) {
    if (step?.capability === 'git-operations') continue
    if (typeof step?.id === 'string' && step.id !== '') return step.id
  }
  return null
}

/** 흐름 명령 본문의 첫 줄. */
export function flowLeadLine(command) {
  const lead = '단계마다 단계 안내(`/step` · `npm run step`)를 열어 진행한다.'
  const first = command?.firstStep
  if (typeof first === 'string' && first !== '') return `${lead} 첫 단계는 \`${first}\` 단계다. ${stepCountLine(command)}`
  return `${lead} ${stepCountLine(command)}`
}

export const FLOW_RECORD_NEXT_PARAGRAPH =
  '**다음 단계 안내.** 증거를 `npm run record`로 적을 때 `--next`를 붙이면 적은 뒤 다음에 할 일이 있는 단계의 안내가 이어서 나온다. 그 안내를 따로 열지 않는다. `--next`는 한 단계의 증거를 다 적는 마지막 기록에 붙인다.'

export const FLOW_ROLE_HANDOFF_PARAGRAPH =
  '**역할에게 넘기는 것.** 셸을 쓰는 역할(capability가 선언한 `tools`에 `Bash`가 있거나 `tools`를 선언하지 않은 역할)에게는 단계 안내 전문을 붙이지 않는다. 흐름 id · 단계 id · 실행 id · 프로파일 경로와 안내를 여는 명령 한 줄을 넘기고, 역할이 그 명령으로 자기 단계의 안내를 직접 연다. 도구가 없는 역할(`tools`가 비었거나 `Bash`가 없는 역할)에게는 안내를 글로 붙여 넘긴다. 어느 쪽이든 사람의 답처럼 안내에 없는 것은 함께 넘긴다. 부를 때 모델을 지정하지 않는다 — 역할 파일이 정한 모델로 돈다. 사용자가 모델을 정해 준 때만 예외다 (ADR-0093).'

export const FLOW_CALLER_READS_PARAGRAPH =
  '**부르기 전에 읽지 않는 것.** 역할을 부르기 전에 읽는 것은 요청 원문 · 프로파일 · 단계 안내다. 넘길 재료를 만들려고 저장소의 제품 코드 · 테스트나 하네스의 구현 코드를 미리 읽지 않는다 — 조사는 그 단계의 역할이 하고, 미리 읽은 것은 흐름이 끝날 때까지 부른 쪽의 컨텍스트에 남는다. 요구사항 역할에는 요청 원문과 그 뒤 사용자가 준 답 · 확인, 프로파일이 선언한 사실만 넘긴다. 코드에서 읽은 사실을 얹지 않고, 원인이나 코드 위치를 묻지 않는다 (ADR-0090).'

export const FLOW_HUMAN_APPROVAL_PARAGRAPH =
  '**사람의 승인이 필요하다는 반환.** 역할이 「사람의 승인 필요」로 막혔다고 반환하면 사용자에게 그것만 따로 묻는다. 받아들인 요구사항 · 추론 확인 · 부른 쪽의 판단은 승인이 아니다. 답할 사람이 없으면 막힌 것을 알리고 흐름을 멈춘다 (ADR-0094).'

export const FLOW_MANUAL_PARAGRAPH =
  '**자동이 아닌 것.** 이 저장소에는 워크플로 실행 엔진도 증거 저장소도 없다\n(ADR-0002). 단계 호출과 증거 기록은 사람 또는 메인 에이전트가 한다. 증거를\n실제로 남겼는지는 다음 단계 안내의 「먼저 있어야 하는 것」이 ✓ · ⚠로 보인다.'

/** 명령 본문의 단계 수. 단계 안내의 번호와 같은 수를 말한다 — Git 단계를 뺀다 (ADR-0068 · ADR-0070). */
export function stepCountLine(command) {
  const total = Number.isInteger(command?.stepCount) ? command.stepCount : 0
  const git = Number.isInteger(command?.gitStepCount) ? command.gitStepCount : 0
  if (git <= 0 || git > total) return `단계 ${total}개다.`
  return `단계 ${total - git}개다. 수동인 Git 단계 ${git}개는 순서에 들지 않는다.`
}

/** 설명을 200자 안에서 끊는다. 넘치면 마지막 문장 끝에서, 문장 끝이 없으면 낱말 사이에서 끊는다. */
export function commandDescription(text) {
  const folded = String(text ?? '').replace(/\s+/g, ' ').trim()
  if (folded.length <= 200) return folded
  const sentence = folded.slice(0, 201).lastIndexOf('. ')
  if (sentence > 0) return folded.slice(0, sentence + 1)
  const word = folded.slice(0, 200).lastIndexOf(' ')
  return `${folded.slice(0, word > 0 ? word : 199)}…`
}
