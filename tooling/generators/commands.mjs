import { shellArg } from '../shell.mjs'
import { toPosix } from './consumer-mirror.mjs'

/**
 * 수동 실행 대상을 계약에서 유도한다.
 *
 * 중앙 목록을 두지 않는다. 커맨드로 낼 것을 따로 선언하면 선언과 계약이 어긋날 수
 * 있고, 새 변형을 넣으면서 목록을 안 고치면 조용히 빠진다(ADR-0001).
 *
 * 세 축에서 유도한다.
 *   1. chaining.autoTriggerable이 false인 Capability의 각 변형
 *   2. workflowExtensions에 삽입되지 않은 프로파일 역할
 *   3. 워크플로 자체 — 흐름의 진입점
 */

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
 * 삽입 지점이 없는 프로파일 역할은 어느 워크플로에도 들어가지 않는다.
 * 그것이 곧 수동 전용이라는 선언이다(ADR-0010).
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
 * 고른 팩이 이 워크플로에 끼우는 단계.
 *
 * 순서의 단일 출처는 워크플로이고 삽입 지점은 팩이 소유한다
 * (`packs.schema.json`). 그 분리는 의도된 설계인데, 대가로 워크플로 파일만 읽는
 * 실행자에게 끼운 단계의 **존재 자체**가 전달되지 않았다. 실제로 `design`과
 * `state-data`를 빠뜨린 실행이 있었다 (#52).
 *
 * 여기서 순서를 계산하지 않는다. 무엇이 이 흐름에 붙는지만 낸다 — 어디에 붙는지는
 * 팩이 계속 소유한다.
 *
 * `workflow: "*"` 삽입이라도 앵커 capability가 그 흐름에 없으면 붙지 않는다.
 * 팩이 note에 적어 둔 동작이다 — "review 전용 흐름에는 계약 고정 단계가
 * 없으므로 이 삽입은 건너뛰어진다".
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

/**
 * 이 삽입이 이 흐름의 것인가. `*`는 모든 흐름이다.
 *
 * 흐름을 안 가리면 `bugfix`용 삽입이 `change`에 섞인다 — 브리핑을 만들다 실제로 그랬다
 * (ADR-0032).
 */
export function extensionApplies(extension, workflowId) {
  return extension?.workflow === '*' || extension?.workflow === workflowId
}

/**
 * 이 삽입이 이 단계에 붙는가.
 *
 * `== null`인 것은 YAML이 값 없는 키(`anchorStep:`)를 `null`로 파싱하기 때문이다.
 * `=== undefined`로 보면 그 선언이 어떤 step과도 안 맞아 **삽입이 통째로 사라진다.**
 * 값 없는 키는 스키마 위반이라 `npm run validate`가 거부하지만, 거부당하는 입력에
 * 대고 조용히 단계를 지우는 것과 없는 제약으로 보는 것 중에서는 후자가 낫다.
 */
export function anchoredAt(step, insert) {
  return (
    step?.capability === insert?.anchorCapability &&
    (insert?.anchorStep == null || step?.id === insert.anchorStep)
  )
}

function hasAnchor(steps, insert) {
  return steps.some((step) => anchoredAt(step, insert))
}

/** 이름이 겹치면 어느 쪽이 불릴지 알 수 없다. 생성 전에 잡는다. */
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
  return c.runner
}

/**
 * 워크플로는 그 자체가 진입점이다.
 *
 * 실행 코드가 없는 것과 실행 주체가 없는 것은 다르다. 이 하네스는 "실제 단계 호출과
 * 증거 기록은 사람 또는 메인 에이전트가 수행한다"고 정해뒀다(ADR-0004·0005·0010).
 * 커맨드는 그 주체에게 흐름을 건네는 것이지 대신 도는 것이 아니다.
 *
 * 단계 수는 워크플로가 가진 것만 센다. 프로파일이 끼우는 것은 insertions가 따로
 * 담는다 — 둘을 더해 하나의 수로 내면 커맨드를 읽는 사람이 워크플로 파일에서 그
 * 수를 확인할 수 없다.
 *
 * @param {Array<{id: string, title?: string, description?: string, steps?: Array}>} workflows
 * @param {Array<{id: string, workflowExtensions?: Array}>} profiles
 * @returns {Array<{name, kind, workflow, title, description, stepCount, insertions}>}
 */
/**
 * 흐름을 돌리는 사람을 돕는 도구 커맨드.
 *
 * Capability도 워크플로도 아니라 선언에서 유도되지 않는다. 그래서 여기 적는다 —
 * 대신 **본문에 절차를 옮겨 적지 않고 스크립트를 가리키기만 한다.** 스크립트가
 * 호출 시점에 원본을 읽으므로 드리프트가 생길 자리가 없다 (ADR-0032).
 *
 * `note`는 도구마다 다르다. 하나로 묶으면 읽는 원본도 하는 일도 다른 도구가 같은
 * 설명을 달게 된다 — 실제로 `reviews`가 `step`의 문구를 그대로 받았다.
 */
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
      'npm run record -- <workflow> <step> <kind> <status> [--summary "<한 줄>"] [--artifact <경로>] [--profile <경로>] [--run <runId>]',
    description:
      '증거 레코드 한 건을 모양을 확인한 뒤 그 흐름의 증거 파일 끝에 덧붙인다. 맞지 않으면 적지 않는다.',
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

/**
 * 있지도 않은 npm 스크립트를 가리키는 도구 커맨드.
 *
 * 커맨드 본문이 `npm run step`이라고 적는데 그 스크립트가 없으면, 부른 사람은
 * 커맨드가 깨졌는지 자기가 틀렸는지 모른다. 이름이 두 곳에 있으므로 대조한다 —
 * `commandKey` 오타(ADR-0026)와 같은 자리다.
 *
 * @param {Array<{name: string, script?: string}>} tools
 * @param {Record<string, string>} packageScripts
 * @returns {Array<{command: string, script: string}>}
 */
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

/**
 * 설명(`note`)이 없는 도구 커맨드.
 *
 * 없으면 생성된 파일에 `undefined`가 그대로 찍힌다. 폴백으로 빈 문자열을 두면
 * 찍히지는 않지만 **설명 없는 커맨드가 조용히 남는다** — 도구는 무엇을 읽고
 * 무엇을 안 하는지가 설명의 전부라 그것이 없으면 커맨드가 아니라 명령 한 줄이다.
 *
 * @param {Array<{name: string, note?: string}>} tools
 * @returns {string[]} 설명 없는 커맨드 이름
 */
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
    // 수동이고 서로 연쇄하지 않아 진행 순서에 들지 않는 단계. 단계 안내의 번호는 이것을
    // 뺀 개수로 센다 (ADR-0068) — 명령 본문이 다른 수를 말하면 어긋나 보인다.
    gitStepCount: (w.steps ?? []).filter((step) => step?.capability === 'git-operations').length,
    // 계층 해당 여부를 전이 조건으로 보는 흐름인가. 조사 · 결정처럼 계층이 없는 흐름의
    // 명령 본문에 계층 이야기가 붙어 나왔다 (ADR-0071).
    readsApplicability: readsApplicability(w),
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

/**
 * 소비 저장소에서 하네스 스크립트를 부를 때 서 있어야 하는 곳.
 *
 * 도구 커맨드는 `npm run step -- ...`을 시키는데 **그 스크립트는 하네스의
 * `package.json`에 있다.** 소비 저장소에서 그대로 치면 `Missing script: "step"`이다.
 * 실제로 그랬다 (#106).
 *
 * 배치를 하드코딩하지 않는다. 하네스가 소비 저장소 안에 있을 수도 있고 나란히
 * 있을 수도 있다(ADR-0020) — 둘 다 상대 경로로 나온다.
 *
 * @param {string|null} into 소비 저장소 절대 경로. 하네스 자기 미러면 null
 * @param {string} root 하네스 절대 경로
 * @param {(from: string, to: string) => string} relative
 * @returns {string|null} 소비 저장소 기준 하네스 경로. 자기 미러면 null
 */
export function harnessPathFrom(into, root, relative) {
  if (!into) return null
  // 문서로 나가는 줄이다. Windows의 백슬래시를 그대로 적으면 셸에서 안 먹는다 —
  // 매니페스트에서 같은 실수를 이미 했다 (ADR-0040).
  const rel = toPosix(relative(into, root))
  return rel === '' ? '.' : rel
}

/**
 * 도구 커맨드의 실행 줄.
 *
 * 하네스 자기 미러에서는 `cd` 없이 적는다 — 이미 거기 서 있다. 프로파일은 하네스 자신의
 * 것을 가리킨다. 소비 저장소로 낼 때는 `cd`와 그 저장소의 프로파일 경로를 붙인다.
 *
 * @param {{script: string, name: string}} command
 * @param {string|null} harnessPath
 * @returns {string}
 */
/** 하네스가 자기 흐름을 돌릴 때 쓰는 프로파일. 하네스 루트 기준이다. */
export const OWN_PROFILE = '.agent-harness/profile.yaml'

export function toolScript(command, harnessPath) {
  // 하네스 자신도 프로파일을 갖는다 (ADR-0062). 자리표시자로 두면 명령 · 계층 규약 없이
  // 안내가 나오고, 증거가 어느 흐름의 것인지도 프로파일 없이 본다.
  if (!harnessPath || harnessPath === '.') {
    return command.script.replace('[--profile <경로>]', `--profile ${OWN_PROFILE}`)
  }
  // `cd` 뒤에는 소비 저장소 기준 경로가 안 맞는다. 도구가 인자를 현재 위치에서
  // 푸므로, 읽는 사람이 알던 경로를 그대로 쓰면 **하네스 안을 가리킨다** (#106 리뷰).
  // 그래서 자리표시자를 하네스에서 본 경로로 바꿔 준다.
  const back = backTo(harnessPath)
  const script = command.script
    .replace('[--profile <경로>]', `--profile ${shellArg(`${back}/.agent-harness/profile.yaml`)}`)
    .replace('<소비저장소 경로>', shellArg(back))
  return [`cd ${shellArg(harnessPath)}   # npm 스크립트는 하네스에 있다`, script].join('\n')
}

/**
 * 하네스에서 소비 저장소로 돌아가는 경로.
 *
 * `harnessPath`가 소비 저장소에서 하네스로 가는 길이므로, 되돌아가는 길은 그
 * 구성 요소 수만큼 올라가는 것이다. `.agent-harness/harness` → `../..`.
 *
 * **하네스가 밖에 있으면 못 만든다.** `../side/agent`를 뒤집으면 소비 저장소의
 * 이름을 알아야 하는데 여기 없다. 그때는 절대 경로를 쓰라고 자리표시자를 남긴다.
 *
 * @param {string} harnessPath
 * @returns {string}
 */
export function backTo(harnessPath) {
  const parts = harnessPath.split('/').filter((p) => p !== '' && p !== '.')
  if (parts.some((p) => p === '..')) return '<소비저장소 절대경로>'
  return parts.map(() => '..').join('/')
}

/**
 * 워크플로 파일에 없는 단계가 있다는 사실을 알린다.
 *
 * 삽입 지점은 팩이 소유하므로 여기에 옮겨 적지 않는다. 무엇이 붙는지와 어디를 읽어야
 * 하는지까지만 낸다 — 그것이 없으면 워크플로 파일을 충실히 따를수록 팩이 끼운 단계가
 * 조용히 빠진다 (#52).
 *
 * @param {Array<{profile: string, id: string}>} insertions
 * @param {string} catalogLabel 팩 목록의 경로
 * @returns {string}
 */
export function renderInsertionNotice(insertions, catalogLabel) {
  // 모양이 틀린 원소는 세지 않는다 — 죽거나 `undefined`를 찍지 않는다 (#145 리뷰).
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
    // 이 문서는 팩 목록에서 만든다. 팩을 켜지 않은 저장소에서도 같은 말이 나와, 없는
    // 단계를 있다고 읽혔다 (ADR-0070).
    `저장소가 그 팩을 켰을 때만 붙는다. 붙는지는 \`npm run step\`이 말한다.\n\n`
  )
}

/**
 * 명령 본문의 전이 조건 문단. 계층 이야기는 계층 해당 여부를 보는 흐름에만 붙는다 (ADR-0071).
 */
export function transitionParagraph(command) {
  const head =
    `각 step의 \`expect\`·\`expectAnyOf\`가 전이 조건이고, \`gate\`가 가리키는\n` +
    `\`workflows/gates/*.md\`가 무엇을 봐야 하는지 정한다.`
  if (command?.readsApplicability !== true) return `${head}\n\n`
  return (
    `${head} 계층은 전부 필수다 —\n` +
    `건너뛰는 것이 아니라 계약 고정 단계의 \`test.<layer>.applicability\` 판정이\n` +
    `\`not-applicable\`일 때 넘어간다 (ADR-0038).\n\n`
  )
}

/**
 * 명령 본문의 단계 수. 단계 안내의 번호와 같은 수를 말한다 — Git 단계를 뺀다 (ADR-0068 · ADR-0070).
 */
export function stepCountLine(command) {
  const total = Number.isInteger(command?.stepCount) ? command.stepCount : 0
  const git = Number.isInteger(command?.gitStepCount) ? command.gitStepCount : 0
  if (git <= 0 || git > total) return `단계 ${total}개다.`
  return `단계 ${total - git}개다. 수동인 Git 단계 ${git}개는 순서에 들지 않는다.`
}
