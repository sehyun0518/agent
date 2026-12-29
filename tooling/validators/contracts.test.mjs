import assert from 'node:assert/strict'
import test from 'node:test'
import { parse as parseYaml } from 'yaml'
import { relative as require_relative } from 'node:path'
import { resolveTestingLayers, findTestLayerConflicts, findIndistinctLayers, describeIndistinctLayers } from './profile-testing.mjs'
import { lintEvidenceRecords, describeEvidenceProblem } from '../briefing/evidence.mjs'
import { createWorkflowGraph } from './workflow-graph.mjs'
import { findSpecificationDirectoryProblem, DEFAULT_SPECIFICATION_DIRECTORY } from './profile-specification.mjs'
import { resolveRunners, findUnresolvedRunners, findDuplicateInserts } from './profile-roster.mjs'
import { findDocumentationBypass } from './documentation-gate.mjs'
import { findReadonlyWriteTools, findReadonlyMemory } from './agent-readonly.mjs'
import { findEvidenceWithoutArtifact } from './evidence-artifact.mjs'
import { commandsInScript, findChecksMissingFromCi } from './pipeline.mjs'
import { findForeignNamespaceTokens, insertTokens } from './profile-namespace.mjs'
import { findUndeclaredNestedRepos, submodulePathsFrom } from './nested-repo.mjs'
import { findWidenedHosts, findUnfilledAllowlist } from './network-scope.mjs'
import { adrNumbers, findAdrIndexDrift } from './adr-index.mjs'
import { harnessPathFrom, toolScript, backTo, renderInsertionNotice, OWN_PROFILE } from '../generators/commands.mjs'
import { shellArg } from '../shell.mjs'
import {
  CONVENTION_KEYS,
  declaredCommandKeys,
  findUnusedCommandKeys,
} from './command-keys.mjs'
import {
  MANIFEST_PATH,
  toPosix,
  escapesBase,
  buildManifest,
  findStaleMirrorFiles,
  findUnmanagedFiles,
} from '../generators/consumer-mirror.mjs'
import {
  normalize,
  classifyPack,
  extractVendoredBody,
  findDrift,
  parseFrontmatter,
} from '../vendoring/vendored-files.mjs'
import { findMissingMootBranches } from './workflow-red-proof.mjs'
import { findMissingScaffolds } from './workflow-scaffold.mjs'
import { findVendorNames, VENDOR_NAMES } from './vendor-names.mjs'
import { findUnisolatedBackgroundAgents, findIsolatedRolesFeedingLaterSteps } from './background-isolation.mjs'
import { writesFilesystem, toolRequirement } from './tools.mjs'
import { findEscalationCycles, findDanglingEscalations } from './escalation.mjs'
import {
  findMissingAggregationInputs,
  findAggregationTableDrift,
  AGGREGATION_INPUTS,
} from './reliability-inputs.mjs'
import { findUnknownTelemetryEvents, knownEventNames } from './telemetry-mapping.mjs'
import {
  TOOL_COMMANDS,
  findMissingToolScripts,
  findToolCommandsWithoutNote,
  extensionApplies,
  anchoredAt,
} from '../generators/commands.mjs'
import { buildStepBriefing, renderStepBriefing, parseGateHeader, stepIds, stepPosition } from '../briefing/step.mjs'
import { walk } from '../walk.mjs'
import { matchExpectations, readEvidenceRecords } from '../briefing/evidence.mjs'
import { findUnansweredReviews, findPendingChecks, reviewers } from '../briefing/reviews.mjs'
import { findBrokenSectionRefs, sectionNumbers } from './doc-refs.mjs'
import { findUnknownHookEvents, hookEventOf, knownHookEvents, isHookDoc } from './hook-events.mjs'
import { findLayerAdvice, renderLayerAdvice, testLayersInCommands } from './layer-advice.mjs'
import {
  findLayerStepsWithoutEscape,
  findLayerEntriesBlockedByPreviousLayer,
  findUnproducedVerdicts,
  layerOfStep,
} from './layer-applicability.mjs'
import { skeleton, slug, yamlScalar, submoduleProblem, whatIsLeft } from '../setup/init.mjs'
import {
  findUnreachablePreconditions,
  findUnusedAssumes,
} from './workflow-return-path.mjs'
import {
  normalizeRequiredEvidence,
  findUndeclaredCompletionEvidence,
} from './completion-alternatives.mjs'
import {
  findUnofferedManualResults,
  findMissingManualBranches,
} from './manual-result.mjs'
import {
  VALIDATOR_REGISTRY,
  findUnknownValidators,
  findUnreferencedValidators,
  PROJECTION_REGISTRY,
  findUnknownProjections,
  findEnforcementTableDrift,
} from './policy-enforcement.mjs'
import {
  approvalRequiredVariants,
  findPermissionMismatches,
  findUndeclaredPlatforms,
  buildSettings,
  renderPermissionFile,
} from '../generators/permissions.mjs'
import {
  commandsFromCapabilities,
  commandsFromProfile,
  commandsFromWorkflows,
  findDuplicateCommands,
  insertionsForWorkflow,
} from '../generators/commands.mjs'

test('계층별 red 생산자가 구현의 조상이면 전이를 허용한다', () => {
  const graph = createWorkflowGraph([
    { id: 'ui-design', produces: ['test-design.ui.completed'] },
    { id: 'ui-red', dependsOn: ['ui-design'], produces: ['test.ui.red-confirmed'] },
    { id: 'ui-implementation', dependsOn: ['ui-red'] },
  ])

  assert.equal(graph.hasAncestorProducer('ui-implementation', 'test.ui.red-confirmed'), true)
  assert.deepEqual(graph.duplicates, [])
  assert.deepEqual(graph.cycles, [])
})

test('red 생산자가 있어도 구현의 조상이 아니면 우회로 판정한다', () => {
  const graph = createWorkflowGraph([
    { id: 'ui-red', produces: ['test.ui.red-confirmed'] },
    { id: 'unit-green' },
    { id: 'ui-implementation', dependsOn: ['unit-green'] },
  ])

  assert.equal(graph.producerIds('test.ui.red-confirmed').length, 1)
  assert.equal(graph.hasAncestorProducer('ui-implementation', 'test.ui.red-confirmed'), false)
})

test('중복 단계와 의존 순환을 검출한다', () => {
  const duplicateGraph = createWorkflowGraph([
    { id: 'a' },
    { id: 'a' },
  ])
  const cycleGraph = createWorkflowGraph([
    { id: 'a', dependsOn: ['b'] },
    { id: 'b', dependsOn: ['a'] },
  ])

  assert.deepEqual(duplicateGraph.duplicates, ['a'])
  assert.ok(cycleGraph.cycles.length > 0)
})

test('repository 테스트 계층은 domain 기본값과 섞지 않고 전체 대체한다', () => {
  const resolved = resolveTestingLayers(
    { ui: { libraries: ['vitest', '@testing-library/react'], filePatterns: ['*.ui.test.tsx'] } },
    { ui: { libraries: ['jest', '@testing-library/react'] } },
  )

  assert.deepEqual(resolved.ui, { libraries: ['jest', '@testing-library/react'] })
})

// ---------------------------------------------------------------- 문서화 선행 관계
// 선행 토큰 검사는 생산 단계가 이미 있을 때만 조상 여부를 본다. 단계를 통째로 뺀
// 우회는 그 검사에 걸리지 않으므로 별도 규칙이 잡아야 한다.

const CAPABILITIES = new Map([
  ['specification', {}],
  ['documentation', {}],
  ['review', {}],
  ['test-execution', { variants: { unit: {}, e2e: {} } }],
])

test('문서 단계가 판정 단계의 조상이면 통과한다', () => {
  const steps = [
    { id: 'specification', capability: 'specification' },
    { id: 'documentation', capability: 'documentation', dependsOn: ['specification'] },
    { id: 'review', capability: 'review', dependsOn: ['documentation'] },
  ]

  assert.deepEqual(findDocumentationBypass(steps, createWorkflowGraph(steps)), [])
})

test('문서 단계 없이 판정으로 가는 워크플로를 우회로 판정한다', () => {
  const steps = [
    { id: 'specification', capability: 'specification' },
    { id: 'review', capability: 'review', dependsOn: ['specification'] },
  ]

  assert.deepEqual(findDocumentationBypass(steps, createWorkflowGraph(steps)), [
    { stepId: 'review', reason: 'missing' },
  ])
})

test('문서 단계가 있어도 판정의 조상이 아니면 우회로 판정한다', () => {
  const steps = [
    { id: 'specification', capability: 'specification' },
    { id: 'documentation', capability: 'documentation', dependsOn: ['specification'] },
    { id: 'review', capability: 'review', dependsOn: ['specification'] },
  ]

  assert.deepEqual(findDocumentationBypass(steps, createWorkflowGraph(steps)), [
    { stepId: 'review', reason: 'not-ancestor' },
  ])
})

test('계약 고정 단계가 없는 흐름에는 문서 단계를 요구하지 않는다', () => {
  // review 전용 워크플로. 문서 영향을 판정할 주체가 흐름 안에 없다 (ADR-0005 결정 4).
  const steps = [
    { id: 'unit', capability: 'test-execution', variant: 'unit' },
    { id: 'review', capability: 'review', dependsOn: ['unit'] },
  ]

  assert.deepEqual(findDocumentationBypass(steps, createWorkflowGraph(steps)), [])
})

// ---------------------------------------------------------------- 프로파일 실행자 해석

test('실행자 집합은 capability id, variant, 프로파일 agent를 모두 담는다', () => {
  const runners = resolveRunners(CAPABILITIES, [{ id: 'design' }])

  assert.ok(runners.has('documentation'))
  assert.ok(runners.has('test-execution#unit'))
  assert.ok(runners.has('design'))
  assert.equal(runners.has('test-execution#ui'), false)
})

test('roster의 미등록 실행자를 검출한다', () => {
  const runners = resolveRunners(CAPABILITIES, [])
  const profile = {
    roster: [
      { unit: '문서 갱신', runner: 'documentation' },
      { unit: '토큰·시각 스펙', runner: 'design' },
    ],
  }

  assert.deepEqual(findUnresolvedRunners(profile, runners), [
    { field: 'roster', index: 1, name: 'design', label: '토큰·시각 스펙' },
  ])
})

test('routing owner가 실행자로 해석되지 않으면 검출한다', () => {
  const runners = resolveRunners(CAPABILITIES, [])
  const profile = {
    routing: [
      { symptom: '문서 누락', owner: 'documentation' },
      { symptom: '키보드·포커스', owner: 'accessibility' },
    ],
  }

  assert.deepEqual(findUnresolvedRunners(profile, runners), [
    { field: 'routing', index: 1, name: 'accessibility', label: '키보드·포커스' },
  ])
})

// ---------------------------------------------------------------- 삽입 겹침
// workflow "*"는 모든 워크플로를 대상으로 하므로 특정 워크플로 블록과 겹칠 수 있다.
// 삽입 하나씩 보는 검사는 이 겹침을 놓친다.

const WORKFLOWS = new Map([
  ['change', {}],
  ['bugfix', {}],
  ['review', {}],
])

test('서로 다른 워크플로에 같은 id를 넣는 것은 중복이 아니다', () => {
  const profile = {
    workflowExtensions: [
      { workflow: 'change', insert: [{ id: 'state-data', runner: 'state-data' }] },
      { workflow: 'bugfix', insert: [{ id: 'state-data', runner: 'state-data' }] },
    ],
  }

  assert.deepEqual(findDuplicateInserts(profile, WORKFLOWS), [])
})

test('"*"와 특정 워크플로가 같은 id를 넣으면 중복으로 판정한다', () => {
  const profile = {
    workflowExtensions: [
      { workflow: '*', insert: [{ id: 'state-data', runner: 'state-data' }] },
      { workflow: 'change', insert: [{ id: 'state-data', runner: 'state-data' }] },
    ],
  }

  assert.deepEqual(findDuplicateInserts(profile, WORKFLOWS), [
    { workflowId: 'change', insertId: 'state-data', count: 2 },
  ])
})

test('한 블록 안에서 같은 id를 두 번 넣어도 중복으로 판정한다', () => {
  const profile = {
    workflowExtensions: [
      {
        workflow: 'change',
        insert: [
          { id: 'design', runner: 'design' },
          { id: 'design', runner: 'design' },
        ],
      },
    ],
  }

  assert.deepEqual(findDuplicateInserts(profile, WORKFLOWS), [
    { workflowId: 'change', insertId: 'design', count: 2 },
  ])
})

test('같은 runner를 다른 id로 넣는 것은 막지 않는다', () => {
  const profile = {
    workflowExtensions: [
      {
        workflow: 'change',
        insert: [
          { id: 'a11y-early', runner: 'accessibility' },
          { id: 'a11y-final', runner: 'accessibility' },
        ],
      },
    ],
  }

  assert.deepEqual(findDuplicateInserts(profile, WORKFLOWS), [])
})

// ---------------------------------------------------------------- 커맨드 유도
// 중앙 목록 없이 계약에서 유도한다. 목록을 두면 새 변형을 넣으면서 안 고쳤을 때
// 조용히 빠진다.

test('autoTriggerable이 false인 Capability의 변형만 커맨드가 된다', () => {
  const caps = new Map([
    ['git-operations', {
      chaining: { autoTriggerable: false },
      variants: { inspect: { title: '상태 확인', description: '읽기 전용' }, commit: { title: '커밋' } },
    }],
    ['implementation', {
      chaining: { autoInvoke: false },   // autoTriggerable 선언 없음 = 자동 가능
      variants: { logic: {}, ui: {} },
    }],
  ])

  assert.deepEqual(commandsFromCapabilities(caps).map((c) => c.name), ['git-inspect', 'git-commit'])
})

test('변형이 없는 Capability는 커맨드를 내지 않는다', () => {
  const caps = new Map([['review', { chaining: { autoTriggerable: false } }]])
  assert.deepEqual(commandsFromCapabilities(caps), [])
})

test('워크플로에 삽입되지 않은 프로파일 역할만 커맨드가 된다', () => {
  const profile = {
    agents: [
      { id: 'design', description: '토큰' },
      { id: 'project-design-inspect', description: '조사' },
    ],
    workflowExtensions: [{ workflow: '*', insert: [{ id: 'design', runner: 'design' }] }],
  }

  assert.deepEqual(commandsFromProfile(profile).map((c) => c.name), ['project-inspect'])
})

test('삽입 선언이 아예 없으면 모든 역할이 커맨드가 된다', () => {
  const profile = { agents: [{ id: 'project-design-decide', description: '결정' }] }
  assert.deepEqual(commandsFromProfile(profile).map((c) => c.name), ['project-decide'])
})

test('이름이 겹치면 출처와 함께 검출한다', () => {
  const dupes = findDuplicateCommands([
    { name: 'git-commit', kind: 'variant', capability: 'git-operations', variant: 'commit' },
    { name: 'git-commit', kind: 'agent', runner: 'git-commit' },
  ])

  assert.deepEqual(dupes, [{ name: 'git-commit', sources: ['git-operations#commit', 'git-commit'] }])
})

test('워크플로는 그 자체가 커맨드가 된다', () => {
  const commands = commandsFromWorkflows([
    { id: 'change', title: '계층별 TDD 변경 작업', description: '설명', steps: [{}, {}, {}] },
    { id: 'review', title: '검토 전용', steps: [{}] },
  ])

  assert.deepEqual(commands.map((c) => [c.name, c.stepCount]), [['change', 3], ['review', 1]])
  assert.equal(commands[0].kind, 'workflow')
})

test('단계가 없는 워크플로도 커맨드가 되고 개수는 0이다', () => {
  assert.deepEqual(commandsFromWorkflows([{ id: 'empty' }]).map((c) => c.stepCount), [0])
})

test('워크플로와 변형이 같은 이름이면 출처와 함께 검출한다', () => {
  const dupes = findDuplicateCommands([
    { name: 'review', kind: 'workflow', workflow: 'review' },
    { name: 'review', kind: 'variant', capability: 'review', variant: 'main' },
  ])

  assert.deepEqual(dupes, [
    { name: 'review', sources: ['workflows/review.yaml', 'review#main'] },
  ])
})

// ---------------------------------------------------------------- readonly 역할
// ADR-0007이 이 필드에 기대는데 아무도 읽지 않고 있었다.

test('readonly 역할이 쓰기 도구를 들면 검출한다', () => {
  const found = findReadonlyWriteTools([
    { id: 'accessibility', readonly: true, tools: ['Read', 'Edit'] },
  ])
  assert.deepEqual(found, [{ agent: 'accessibility', tool: 'Edit' }])
})

test('readonly 역할이 읽기 도구만 들면 통과한다', () => {
  const found = findReadonlyWriteTools([
    { id: 'review', readonly: true, tools: ['Read', 'Grep', 'Glob'] },
  ])
  assert.deepEqual(found, [])
})

test('readonly가 아닌 역할은 쓰기 도구를 들어도 대상이 아니다', () => {
  const found = findReadonlyWriteTools([{ id: 'implementation', tools: ['Write', 'Edit'] }])
  assert.deepEqual(found, [])
})

test('Write·Edit·NotebookEdit를 모두 검출한다', () => {
  const found = findReadonlyWriteTools([
    { id: 'a', readonly: true, tools: ['Write', 'Edit', 'NotebookEdit', 'Read'] },
  ])
  assert.deepEqual(
    found.map((v) => v.tool),
    ['Write', 'Edit', 'NotebookEdit'],
  )
})

// 알려진 구멍을 케이스로 박아 둔다. Bash는 쓰기·삭제가 되는데 검증기의 도구-권한
// 매핑이 filesystem:read로 분류한다. 이 케이스가 초록인 동안 readonly는 Bash를 막지
// 못한다. #46이 Bash 분류를 정하면 이 케이스가 먼저 빨개진다.
test('Bash는 readonly 검사가 잡지 못한다 — 알려진 한계 (#46)', () => {
  const found = findReadonlyWriteTools([{ id: 'review', readonly: true, tools: ['Bash'] }])
  assert.deepEqual(found, [])
})

test('tools가 없어도 터지지 않는다', () => {
  assert.deepEqual(findReadonlyWriteTools([{ id: 'discussion', readonly: true }]), [])
  assert.deepEqual(findReadonlyWriteTools(undefined), [])
})

// ---------------------------------------------------------------- 정책 강제 수단
// 정책이 이름으로 지정한 검사가 실재하는지. 연결이 주석뿐이면 양방향으로 어긋난다.

test('레지스트리에 등록된 검증기를 가리키는 정책은 통과한다', () => {
  const found = findUnknownValidators([
    { id: 'filesystem-boundary', validator: 'tools-within-permissions' },
  ])
  assert.deepEqual(found, [])
})

test('레지스트리에 없는 검증기 이름을 검출한다', () => {
  const found = findUnknownValidators([{ id: 'filesystem-boundary', validator: '오타난-이름' }])
  assert.deepEqual(found, [{ policy: 'filesystem-boundary', validator: '오타난-이름' }])
})

test('validator 없이 훅만 선언한 정책은 대상이 아니다', () => {
  const found = findUnknownValidators([
    { id: 'secrets-redaction', validator: undefined },
    { id: 'sensitive-data-storage' },
  ])
  assert.deepEqual(found, [])
})

// 구현 상태와 등록 여부는 다른 축이다. partial·pending도 이름은 실재하므로 통과한다.
// 무엇이 아직 강제되지 않는지는 레지스트리의 status가 말한다.
test('partial 상태의 검증기도 등록된 것으로 본다', () => {
  const registry = { 'x': { status: 'partial' }, 'y': { status: 'pending' } }
  assert.deepEqual(
    findUnknownValidators([{ id: 'p', validator: 'x' }, { id: 'q', validator: 'y' }], registry),
    [],
  )
})

test('어떤 정책도 가리키지 않는 검증기를 검출한다', () => {
  const registry = { '쓰이는-검사': {}, '고아-검사': {} }
  const found = findUnreferencedValidators([{ id: 'p', validator: '쓰이는-검사' }], registry)
  assert.deepEqual(found, ['고아-검사'])
})

test('레지스트리의 모든 항목에 status가 있다', () => {
  const 허용 = new Set(['implemented', 'partial', 'pending'])
  for (const [name, entry] of Object.entries(VALIDATOR_REGISTRY)) {
    assert.ok(허용.has(entry.status), `${name}: 알 수 없는 status "${entry.status}"`)
    assert.ok(entry.by, `${name}: 어느 검사인지 by에 적어야 한다`)
    // 덜 강제되는데 무엇이 남았는지 안 적으면 policies/README.md의 표가 거짓말을 한다.
    // 투영 레지스트리도 같은 규칙을 쓴다 — 두 축이 다른 모양이면 표를 읽는 사람이
    // 어느 쪽이 덜 강제되는지 가릴 수 없다.
    if (entry.status !== 'implemented') {
      assert.ok(entry.pending, `${name}: status가 "${entry.status}"인데 남은 것이 안 적혀 있다`)
    }
  }
})

// ---------------------------------------------------------------- 증거의 원본 경로
// 컨텍스트는 작업 공간이지 데이터베이스가 아니다. status와 summary만 남는 증거는
// 세션과 함께 사라진다 (#45).

test('코어 증거가 artifactRequired 없이 선언되면 검출한다', () => {
  const found = findEvidenceWithoutArtifact([
    { label: 'variant:push', evidence: [{ kind: 'approval-record', required: true }] },
  ])
  assert.deepEqual(found, [{ scope: 'variant:push', kind: 'approval-record' }])
})

test('artifactRequired가 true면 통과한다', () => {
  const found = findEvidenceWithoutArtifact([
    { label: 'capability', evidence: [{ kind: 'changed-files', artifactRequired: true }] },
  ])
  assert.deepEqual(found, [])
})

// required와 artifactRequired는 다른 축이다. 선택 증거라도 남긴다면 재현 가능해야 한다.
// test.skip-justification이 정확히 이 자리에 있었다 — required:false인데 status가
// "recorded" 하나뿐이라 경로가 없으면 아무것도 남지 않는다.
test('required가 false여도 artifactRequired는 면제되지 않는다', () => {
  const found = findEvidenceWithoutArtifact([
    { label: 'variant:e2e', evidence: [{ kind: 'test.skip-justification', required: false }] },
  ])
  assert.deepEqual(found, [{ scope: 'variant:e2e', kind: 'test.skip-justification' }])
})

// artifactRequired: false는 기본값과 같지만 "생각해 보고 껐다"는 뜻이 될 수 있다.
// 그 예외를 허용하면 규칙이 사라지므로 명시적 false도 똑같이 걸린다.
test('artifactRequired를 명시적으로 false로 적어도 걸린다', () => {
  const found = findEvidenceWithoutArtifact([
    { label: 'capability', evidence: [{ kind: 'review-findings', artifactRequired: false }] },
  ])
  assert.deepEqual(found, [{ scope: 'capability', kind: 'review-findings' }])
})

// 코어는 프로파일 증거의 status를 규정하지 않는다. 경로 요구도 같은 경계를 따른다.
test('프로파일 네임스페이스 증거는 대상이 아니다', () => {
  const found = findEvidenceWithoutArtifact([
    { label: 'capability', evidence: [{ kind: 'frontend:a11y.axe-result' }] },
  ])
  assert.deepEqual(found, [])
})

test('여러 스코프의 위반을 스코프와 함께 모아서 돌려준다', () => {
  const found = findEvidenceWithoutArtifact([
    { label: 'capability', evidence: [{ kind: 'completeness-check' }] },
    { label: 'variant:ui', evidence: [{ kind: 'test.ui.result', artifactRequired: true }] },
    { label: 'variant:e2e', evidence: [{ kind: 'policy-decision' }] },
  ])
  assert.deepEqual(found, [
    { scope: 'capability', kind: 'completeness-check' },
    { scope: 'variant:e2e', kind: 'policy-decision' },
  ])
})

test('evidence가 없어도 터지지 않는다', () => {
  assert.deepEqual(findEvidenceWithoutArtifact([{ label: 'capability' }]), [])
  assert.deepEqual(findEvidenceWithoutArtifact(undefined), [])
})

// ---------------------------------------------------------------- 팩이 끼운 단계
// 순서의 단일 출처는 워크플로이고 삽입 지점은 팩이 소유한다. 그 분리 때문에
// 워크플로 파일만 읽는 실행자에게 끼운 단계의 존재가 전달되지 않았다 (#52).

const 프로파일 = [
  {
    id: 'frontend',
    workflowExtensions: [
      {
        workflow: '*',
        insert: [
          { id: 'design', runner: 'design', anchorCapability: 'specification' },
          { id: 'accessibility', runner: 'accessibility', anchorCapability: 'documentation' },
        ],
      },
      {
        workflow: 'change',
        insert: [
          {
            id: 'state-data',
            runner: 'state-data',
            anchorCapability: 'implementation',
            anchorStep: 'logic',
          },
        ],
      },
    ],
  },
]

test('"*" 삽입과 해당 워크플로 삽입을 함께 모은다', () => {
  const found = insertionsForWorkflow(
    {
      id: 'change',
      steps: [
        { id: 'specification', capability: 'specification' },
        { id: 'logic', capability: 'implementation', variant: 'logic' },
        { id: 'documentation', capability: 'documentation' },
      ],
    },
    프로파일,
  )
  assert.deepEqual(
    found.map((i) => i.id),
    ['design', 'accessibility', 'state-data'],
  )
  assert.equal(found[0].profile, 'frontend')
})

// 프로파일이 스스로 적어 둔 것 — "review 전용 흐름에는 계약 고정 단계가 없으므로 이
// 삽입은 건너뛰어진다". 그 문장이 실제로 성립하는지 여기서 고정한다.
test('앵커 capability가 없는 흐름에서는 "*" 삽입도 빠진다', () => {
  const found = insertionsForWorkflow(
    { id: 'review', steps: [{ id: 'review', capability: 'review' }] },
    프로파일,
  )
  assert.deepEqual(found, [])
})

test('다른 워크플로 전용 삽입은 넘어오지 않는다', () => {
  const found = insertionsForWorkflow(
    {
      id: 'bugfix',
      steps: [
        { id: 'specification', capability: 'specification' },
        { id: 'logic-fix', capability: 'implementation', variant: 'logic' },
      ],
    },
    프로파일,
  )
  assert.deepEqual(
    found.map((i) => i.id),
    ['design'],
  )
})

// anchorStep이 있으면 capability만 같아서는 안 된다. bugfix의 로직 단계는 id가
// logic-fix라 change용 state-data 삽입의 앵커가 되지 못한다.
test('anchorStep이 있으면 step id까지 맞아야 한다', () => {
  const ext = [
    {
      id: 'state-data',
      runner: 'state-data',
      anchorCapability: 'implementation',
      anchorStep: 'logic',
    },
  ]
  const profiles = [{ id: 'p', workflowExtensions: [{ workflow: '*', insert: ext }] }]
  const 맞음 = insertionsForWorkflow(
    { id: 'w', steps: [{ id: 'logic', capability: 'implementation' }] },
    profiles,
  )
  const 틀림 = insertionsForWorkflow(
    { id: 'w', steps: [{ id: 'logic-fix', capability: 'implementation' }] },
    profiles,
  )
  assert.equal(맞음.length, 1)
  assert.deepEqual(틀림, [])
})

// YAML은 값 없는 키를 null로 파싱한다. undefined만 보면 그 선언이 어떤 step과도 맞지
// 않아 삽입이 커맨드에서 통째로 사라진다 — 이 모듈이 막으려는 실패와 같은 모양이다.
test('anchorStep이 값 없는 키로 들어와도 삽입이 사라지지 않는다', () => {
  const profiles = [
    {
      id: 'p',
      workflowExtensions: [
        {
          workflow: '*',
          insert: [
            { id: 'state-data', runner: 'state-data', anchorCapability: 'implementation', anchorStep: null },
          ],
        },
      ],
    },
  ]
  const found = insertionsForWorkflow(
    { id: 'change', steps: [{ id: 'logic', capability: 'implementation' }] },
    profiles,
  )
  assert.deepEqual(
    found.map((i) => i.id),
    ['state-data'],
  )
})

test('프로파일이 없으면 삽입도 없다', () => {
  const w = { id: 'change', steps: [{ id: 'specification', capability: 'specification' }] }
  assert.deepEqual(insertionsForWorkflow(w, []), [])
  assert.deepEqual(insertionsForWorkflow(w, undefined), [])
})

// 커맨드 본문이 "단계 N개다"라고 적는 근거가 여기다. 삽입을 세지 않으면 그 문장이
// 흐름이 N에서 완결됐다고 읽히게 만든다.
test('워크플로 커맨드가 삽입 수를 함께 낸다', () => {
  const [command] = commandsFromWorkflows(
    [
      {
        id: 'change',
        steps: [
          { id: 'specification', capability: 'specification' },
          { id: 'documentation', capability: 'documentation' },
        ],
      },
    ],
    프로파일,
  )
  assert.equal(command.stepCount, 2)
  assert.deepEqual(
    command.insertions.map((i) => i.id),
    ['design', 'accessibility'],
  )
})

// ---------------------------------------------------------------- moot 분기
// ADR-0012가 integration·e2e에 moot을 열었는데, 그 분기를 지워도 아무것도 빨개지지
// 않았다 (#51). 허용되지 않는 계층에 moot을 쓰는 것은 어휘 검사가 이미 잡는다 —
// 없는 쪽만 이 검사가 본다.

const 어휘 = {
  'test.unit.red-proof': { statuses: ['confirmed', 'rejected'] },
  'test.ui.red-proof': { statuses: ['confirmed', 'rejected'] },
  'test.integration.red-proof': { statuses: ['confirmed', 'rejected', 'moot'] },
  'test.e2e.red-proof': { statuses: ['confirmed', 'rejected', 'moot'] },
}

test('moot이 허용된 계층인데 분기가 없으면 검출한다', () => {
  const found = findMissingMootBranches(
    [
      {
        id: 'integration-implementation',
        expectAnyOf: [
          { conditions: [{ evidence: 'test.integration.red-proof', status: 'confirmed' }] },
          { conditions: [{ evidence: 'test.skip-justification', status: 'recorded' }] },
        ],
      },
    ],
    어휘,
  )
  assert.deepEqual(found, [
    { step: 'integration-implementation', evidence: 'test.integration.red-proof' },
  ])
})

test('moot 분기가 있으면 통과한다', () => {
  const found = findMissingMootBranches(
    [
      {
        id: 'e2e-fix',
        expectAnyOf: [
          { conditions: [{ evidence: 'test.e2e.red-proof', status: 'confirmed' }] },
          { conditions: [{ evidence: 'test.e2e.red-proof', status: 'moot' }] },
        ],
      },
    ],
    어휘,
  )
  assert.deepEqual(found, [])
})

// unit·ui는 앞의 스캐폴드가 동작을 비우므로 red가 반드시 관찰된다. moot이 없는 것이
// 정상이다 (ADR-0012). 이 케이스가 빨개지면 두 ADR의 대칭이 깨진 것이다.
test('moot이 허용되지 않는 계층은 분기가 없어도 대상이 아니다', () => {
  const found = findMissingMootBranches(
    [
      { id: 'logic-fix', expect: [{ evidence: 'test.unit.red-proof', status: 'confirmed' }] },
      {
        id: 'ui-implementation',
        expectAnyOf: [{ conditions: [{ evidence: 'test.ui.red-proof', status: 'confirmed' }] }],
      },
    ],
    어휘,
  )
  assert.deepEqual(found, [])
})

// expectAnyOf를 통째로 expect로 바꿔 분기를 없애는 우회도 같은 자리에서 걸린다.
test('expect로 바꿔 분기를 없애도 검출한다', () => {
  const found = findMissingMootBranches(
    [{ id: 'e2e-implementation', expect: [{ evidence: 'test.e2e.red-proof', status: 'confirmed' }] }],
    어휘,
  )
  assert.deepEqual(found, [{ step: 'e2e-implementation', evidence: 'test.e2e.red-proof' }])
})

// 어휘가 단일 출처다. 계층 목록을 검사기에 박아두지 않는다 — vocabulary.json에서
// moot을 빼면 그 계층은 자동으로 대상에서 빠진다.
test('어휘에서 moot을 빼면 그 계층은 요구하지 않는다', () => {
  const 좁힌어휘 = { 'test.integration.red-proof': { statuses: ['confirmed', 'rejected'] } }
  const steps = [
    {
      id: 'integration-implementation',
      expectAnyOf: [{ conditions: [{ evidence: 'test.integration.red-proof', status: 'confirmed' }] }],
    },
  ]
  assert.equal(findMissingMootBranches(steps, 어휘).length, 1)
  assert.deepEqual(findMissingMootBranches(steps, 좁힌어휘), [])
})

test('red-proof를 안 보는 단계와 빈 입력은 대상이 아니다', () => {
  const found = findMissingMootBranches(
    [
      { id: 'specification' },
      { id: 'unit-design', expect: [{ evidence: 'contract-diff', status: 'recorded' }] },
    ],
    어휘,
  )
  assert.deepEqual(found, [])
  assert.deepEqual(findMissingMootBranches(undefined, 어휘), [])
})

// ---------------------------------------------------------------- 스캐폴드 단계
// ADR-0011이 만든 단계를 지워도 아무것도 빨개지지 않았다 (#51 통제 1). 규칙은
// 변형 이름에서 나온다 — logic ↔ logic-scaffold, ui ↔ ui-scaffold.

const 구현 = {
  implementation: {
    variants: {
      'logic-scaffold': { produces: ['implementation.logic-scaffold.completed'] },
      logic: { produces: ['implementation.logic.completed'] },
      'ui-scaffold': { produces: ['implementation.ui-scaffold.completed'] },
      ui: { produces: ['implementation.ui.completed'] },
      integration: { produces: ['implementation.integration.completed'] },
    },
  },
}

function 그래프(steps) {
  return createWorkflowGraph(steps)
}

test('스캐폴드 변형이 선언됐는데 워크플로가 안 쓰면 검출한다', () => {
  const steps = [
    { id: 'specification' },
    { id: 'unit-design', dependsOn: ['specification'] },
    { id: 'logic-fix', capability: 'implementation', variant: 'logic', dependsOn: ['unit-design'] },
  ]
  const found = findMissingScaffolds(steps, 그래프(steps), new Map(Object.entries(구현)))
  assert.deepEqual(found, [{ step: 'logic-fix', scaffold: 'logic-scaffold' }])
})

test('스캐폴드 단계가 조상에 있으면 통과한다', () => {
  const steps = [
    {
      id: 'logic-scaffold',
      capability: 'implementation',
      variant: 'logic-scaffold',
      produces: ['implementation.logic-scaffold.completed'],
    },
    { id: 'unit-design', dependsOn: ['logic-scaffold'] },
    { id: 'logic', capability: 'implementation', variant: 'logic', dependsOn: ['unit-design'] },
  ]
  const found = findMissingScaffolds(steps, 그래프(steps), new Map(Object.entries(구현)))
  assert.deepEqual(found, [])
})

// 존재하는 것으로는 부족하다. 조상이 아니면 red 앞에 온다는 보장이 없다.
test('스캐폴드 단계가 있어도 조상이 아니면 검출한다', () => {
  const steps = [
    {
      id: 'ui-scaffold',
      capability: 'implementation',
      variant: 'ui-scaffold',
      produces: ['implementation.ui-scaffold.completed'],
    },
    { id: 'ui-design' },
    { id: 'ui-implementation', capability: 'implementation', variant: 'ui', dependsOn: ['ui-design'] },
  ]
  const found = findMissingScaffolds(steps, 그래프(steps), new Map(Object.entries(구현)))
  assert.deepEqual(found, [{ step: 'ui-implementation', scaffold: 'ui-scaffold' }])
})

// integration·e2e에는 비울 스캐폴드가 없다. moot이 그 자리를 대신한다 (ADR-0012).
test('스캐폴드 변형이 선언되지 않은 계층은 대상이 아니다', () => {
  const steps = [
    { id: 'integration-implementation', capability: 'implementation', variant: 'integration' },
  ]
  const found = findMissingScaffolds(steps, 그래프(steps), new Map(Object.entries(구현)))
  assert.deepEqual(found, [])
})

// 스캐폴드 단계 자신은 자기를 요구하지 않는다. logic-scaffold-scaffold는 없다.
test('스캐폴드 단계 자신은 대상이 아니다', () => {
  const steps = [
    { id: 'logic-scaffold', capability: 'implementation', variant: 'logic-scaffold' },
  ]
  const found = findMissingScaffolds(steps, 그래프(steps), new Map(Object.entries(구현)))
  assert.deepEqual(found, [])
})

test('다른 capability의 단계와 빈 입력은 대상이 아니다', () => {
  const steps = [{ id: 'review', capability: 'review' }, { id: 'x' }]
  assert.deepEqual(findMissingScaffolds(steps, 그래프(steps), new Map(Object.entries(구현))), [])
  assert.deepEqual(findMissingScaffolds(undefined, 그래프([]), new Map()), [])
})

// ---------------------------------------------------------------- completion 대안
// 같은 것을 다른 방법으로 증명하는 증거가 생겼다 — 러너 결과와 수동 검증 결과.
// requiresEvidence가 AND 목록뿐이라 그 둘을 적을 수 없었다 (ADR-0013).

test('문자열 하나는 대안이 하나인 묶음으로 읽는다', () => {
  assert.deepEqual(normalizeRequiredEvidence(['changed-files']), [['changed-files']])
})

test('배열은 대안 묶음으로 읽는다', () => {
  assert.deepEqual(
    normalizeRequiredEvidence([['test.e2e.result', 'test.e2e.manual-result'], 'changed-files']),
    [['test.e2e.result', 'test.e2e.manual-result'], ['changed-files']],
  )
})

test('requiresEvidence가 없으면 빈 목록이다', () => {
  assert.deepEqual(normalizeRequiredEvidence(undefined), [])
})

// 선언하지 않은 경로를 대안으로 내놓을 수 없다. 묶음 안의 하나만 빠져도 그 경로는
// 실제로는 없는 것이고, 있는 것처럼 읽히면 completion이 느슨해 보인다.
test('묶음 안에 선언되지 않은 kind가 있으면 검출한다', () => {
  const found = findUndeclaredCompletionEvidence(
    [['test.e2e.result', 'test.e2e.manual-result']],
    new Set(['test.e2e.result']),
  )
  assert.deepEqual(found, [{ kind: 'test.e2e.manual-result' }])
})

test('묶음 안의 kind가 전부 선언돼 있으면 통과한다', () => {
  const found = findUndeclaredCompletionEvidence(
    [['test.e2e.result', 'test.e2e.manual-result'], ['changed-files']],
    new Set(['test.e2e.result', 'test.e2e.manual-result', 'changed-files']),
  )
  assert.deepEqual(found, [])
})

test('단일 항목도 같은 규칙으로 본다', () => {
  const found = findUndeclaredCompletionEvidence([['completeness-check']], new Set())
  assert.deepEqual(found, [{ kind: 'completeness-check' }])
})

// ---------------------------------------------------------------- manual-result 제공
// 어휘가 경로를 열었는데 선언이 그것을 내놓지 않으면 그 경로는 없는 것이다 (ADR-0013).
// moot 검사와 같은 모양이고, 붙는 자리만 다르다 — 저쪽은 워크플로 step, 이쪽은 선언.

const 결과어휘 = {
  'test.unit.result': {},
  'test.integration.result': {},
  'test.integration.manual-result': {},
  'test.e2e.result': {},
  'test.e2e.manual-result': {},
}

test('어휘에 manual-result가 있는데 변형이 안 내놓으면 검출한다', () => {
  const found = findUnofferedManualResults(
    [{ label: 'variant:e2e', evidence: [{ kind: 'test.e2e.result' }] }],
    결과어휘,
  )
  assert.deepEqual(found, [{ scope: 'variant:e2e', kind: 'test.e2e.manual-result' }])
})

test('둘 다 내놓으면 통과한다', () => {
  const found = findUnofferedManualResults(
    [
      {
        label: 'variant:e2e',
        evidence: [{ kind: 'test.e2e.result' }, { kind: 'test.e2e.manual-result' }],
      },
    ],
    결과어휘,
  )
  assert.deepEqual(found, [])
})

// unit·ui는 같은 프로세스 안에서 도므로 "러너를 둘 수 없다"가 성립하지 않는다.
// 어휘에 manual-result가 없고, 따라서 요구하지도 않는다.
test('어휘에 manual-result가 없는 계층은 대상이 아니다', () => {
  const found = findUnofferedManualResults(
    [{ label: 'variant:unit', evidence: [{ kind: 'test.unit.result' }] }],
    결과어휘,
  )
  assert.deepEqual(found, [])
})

test('결과 증거를 선언하지 않은 스코프는 대상이 아니다', () => {
  const found = findUnofferedManualResults(
    [{ label: 'capability', evidence: [{ kind: 'changed-files' }] }, { label: 'x' }],
    결과어휘,
  )
  assert.deepEqual(found, [])
  assert.deepEqual(findUnofferedManualResults(undefined, 결과어휘), [])
})

// ---------------------------------------------------------------- 계층 검증 수단
// 러너를 두거나 문서화된 수동 절차로 검증하거나 둘 중 하나다 (ADR-0013).

test('libraries와 manual이 함께 있으면 검출한다', () => {
  const found = findTestLayerConflicts(
    { e2e: { libraries: ['@playwright/test'], manual: { procedure: 'docs/e2e/*.md', reason: 'x' } } },
    {},
    'domain',
  )
  assert.deepEqual(found, [{ layer: 'e2e', problem: 'both-runner-and-manual' }])
})

// 러너가 있는데 수동으로 하겠다는 뜻이 된다. 어느 쪽이 진짜인지 알 수 없다.
test('manual인데 러너 명령이 있으면 검출한다', () => {
  const found = findTestLayerConflicts(
    { e2e: { manual: { procedure: 'docs/e2e/*.md', reason: 'x' } } },
    { 'test.e2e': { command: 'pnpm test:e2e' } },
    'repository',
  )
  assert.deepEqual(found, [{ layer: 'e2e', problem: 'manual-with-command' }])
})

// manual은 러너가 없는 것이 선언의 내용이다. 명령을 요구하면 선언 자체가 불가능해진다.
test('manual 계층에는 repository여도 명령을 요구하지 않는다', () => {
  const found = findTestLayerConflicts(
    { e2e: { manual: { procedure: 'docs/e2e/*.md', reason: 'x' } } },
    {},
    'repository',
  )
  assert.deepEqual(found, [])
})

test('러너 계층은 repository면 명령이 필요하다', () => {
  const 있음 = findTestLayerConflicts(
    { unit: { libraries: ['vitest'] } },
    { 'test.unit': { command: 'pnpm test:unit' } },
    'repository',
  )
  const 없음 = findTestLayerConflicts({ unit: { libraries: ['vitest'] } }, {}, 'repository')
  assert.deepEqual(있음, [])
  assert.deepEqual(없음, [{ layer: 'unit', problem: 'missing-command' }])
})

// domain 프로파일은 명령을 소유하지 않는다. 소비 저장소가 채운다.
test('domain 프로파일에는 명령을 요구하지 않는다', () => {
  const found = findTestLayerConflicts({ unit: { libraries: ['vitest'] } }, {}, 'domain')
  assert.deepEqual(found, [])
})

// 러너가 있는 계층이 러너가 판정하지 못하는 잔여분만 사람에게 남긴다 (ADR-0041).
test('러너 명령과 humanCheck는 함께 둘 수 있다', () => {
  const found = findTestLayerConflicts(
    { e2e: { humanCheck: { procedure: 'docs/e2e/*.md', reason: 'x' } } },
    { 'test.e2e': { command: 'pnpm test:e2e' } },
    'repository',
  )
  assert.deepEqual(found, [])
})

// 러너가 없으면 잔여분이 아니라 계층 전체가 수동이다. 그것은 manual이 말한다.
test('humanCheck인데 러너 명령이 없으면 검출한다', () => {
  const found = findTestLayerConflicts(
    { e2e: { humanCheck: { procedure: 'docs/e2e/*.md', reason: 'x' } } },
    {},
    'repository',
  )
  assert.deepEqual(found, [
    { layer: 'e2e', problem: 'human-check-without-runner' },
    { layer: 'e2e', problem: 'missing-command' },
  ])
})

// domain 프로파일은 명령을 소유하지 않으므로 러너의 유무를 libraries로 본다.
test('domain 프로파일에서 humanCheck인데 libraries가 없으면 검출한다', () => {
  const humanCheck = { procedure: 'docs/e2e/*.md', reason: 'x' }
  const 없음 = findTestLayerConflicts({ e2e: { humanCheck } }, {}, 'domain')
  const 있음 = findTestLayerConflicts({ e2e: { libraries: ['runner'], humanCheck } }, {}, 'domain')
  assert.deepEqual(없음, [{ layer: 'e2e', problem: 'human-check-without-libraries' }])
  assert.deepEqual(있음, [])
})

test('manual과 humanCheck가 함께 있으면 검출한다', () => {
  const layer = { procedure: 'docs/e2e/*.md', reason: 'x' }
  const found = findTestLayerConflicts({ e2e: { manual: layer, humanCheck: layer } }, {}, 'repository')
  assert.deepEqual(found, [{ layer: 'e2e', problem: 'human-check-with-manual' }])
})

test('빈 입력은 대상이 아니다', () => {
  assert.deepEqual(findTestLayerConflicts(undefined, undefined, 'repository'), [])
})

// 선언이 경로를 내놓아도 워크플로가 그 분기를 안 두면 결과는 같다 — 그 계층은 러너
// 결과와 승인된 생략 둘뿐이 된다. review.yaml이 실제로 그 상태였다 (ADR-0013).

test('result를 조건으로 보는데 manual 분기가 없으면 검출한다', () => {
  const found = findMissingManualBranches(
    [
      {
        id: 'e2e',
        expectAnyOf: [
          { conditions: [{ evidence: 'test.integration.result', status: 'passed' }] },
          { conditions: [{ evidence: 'test.skip-justification', status: 'recorded' }] },
        ],
      },
    ],
    결과어휘,
  )
  assert.deepEqual(found, [{ step: 'e2e', kind: 'test.integration.manual-result' }])
})

test('manual 분기가 있으면 통과한다', () => {
  const found = findMissingManualBranches(
    [
      {
        id: 'e2e-design',
        expectAnyOf: [
          { conditions: [{ evidence: 'test.integration.result', status: 'passed' }] },
          { conditions: [{ evidence: 'test.integration.manual-result', status: 'passed' }] },
        ],
      },
    ],
    결과어휘,
  )
  assert.deepEqual(found, [])
})

// unit은 어휘에 manual-result가 없다. 분기를 요구하지 않는다.
test('어휘에 짝이 없는 계층은 대상이 아니다', () => {
  const found = findMissingManualBranches(
    [{ id: 'review', expect: [{ evidence: 'test.unit.result', status: 'passed' }] }],
    결과어휘,
  )
  assert.deepEqual(found, [])
})

// expect는 AND라 대안이 아예 없다. 분기를 두려면 expectAnyOf로 가야 한다.
test('expect로만 요구하면 대안이 없으므로 검출한다', () => {
  const found = findMissingManualBranches(
    [{ id: 'x', expect: [{ evidence: 'test.e2e.result', status: 'passed' }] }],
    결과어휘,
  )
  assert.deepEqual(found, [{ step: 'x', kind: 'test.e2e.manual-result' }])
})

test('result를 안 보는 단계와 빈 입력은 대상이 아니다', () => {
  assert.deepEqual(findMissingManualBranches([{ id: 'spec' }], 결과어휘), [])
  assert.deepEqual(findMissingManualBranches(undefined, 결과어휘), [])
})

// ---------------------------------------------------------------- 되돌림 목적지
// return-to-producer가 발동해도 그 producer가 흐름 안에 없으면 갈 곳이 없다 (#51 통제 3).
// FE 실행에서 실제로 났다 — producer가 선행 step이 아니라 "저장소 온보딩"이었다.

const 계약 = new Map([
  ['test-execution', {
    requires: [],
    variants: { unit: { requires: ['test-design.unit.suite'] } },
  }],
  ['specification', { requires: ['requirements.spec'] }],
])

test('요구 토큰을 아무도 생산하지 않으면 검출한다', () => {
  const steps = [
    { id: 'unit-design', capability: 'test-design', produces: ['test-design.unit.completed'] },
    { id: 'unit-red', capability: 'test-execution', variant: 'unit', dependsOn: ['unit-design'] },
  ]
  const found = findUnreachablePreconditions(steps, 계약)
  assert.deepEqual(found, [{ step: 'unit-red', token: 'test-design.unit.suite' }])
})

test('생산자가 있으면 통과한다', () => {
  const steps = [
    { id: 'unit-design', capability: 'test-design', produces: ['test-design.unit.suite'] },
    { id: 'unit-red', capability: 'test-execution', variant: 'unit', dependsOn: ['unit-design'] },
  ]
  assert.deepEqual(findUnreachablePreconditions(steps, 계약), [])
})

// 루트 requires도 함께 본다. 변형이 자기 것만 적어도 루트는 상속된다.
test('루트 requires의 생산자가 없어도 검출한다', () => {
  const steps = [{ id: 'spec', capability: 'specification' }]
  const found = findUnreachablePreconditions(steps, 계약)
  assert.deepEqual(found, [{ step: 'spec', token: 'requirements.spec' }])
})

// 조상인지 여부는 기존 검사가 본다. 여기는 "아예 없다"만 본다 — 있는데 순서가
// 틀린 것과 애초에 없는 것은 되돌림 관점에서 다른 사건이다.
test('생산자가 조상이 아니어도 존재하면 대상이 아니다', () => {
  const steps = [
    { id: 'unit-red', capability: 'test-execution', variant: 'unit' },
    { id: 'unit-design', capability: 'test-design', produces: ['test-design.unit.suite'] },
  ]
  assert.deepEqual(findUnreachablePreconditions(steps, 계약), [])
})

// review는 앞선 실행이 남긴 산출을 판정만 한다. 흐름 안에 생산자가 없는 것이 결함이
// 아니라 그 워크플로의 정의다. 선언은 면제가 아니라 되돌림이 흐름 밖으로 나간다는 표시다.
test('assumes에 선언된 토큰은 대상이 아니다', () => {
  const steps = [{ id: 'unit-red', capability: 'test-execution', variant: 'unit' }]
  assert.equal(findUnreachablePreconditions(steps, 계약).length, 1)
  assert.deepEqual(findUnreachablePreconditions(steps, 계약, ['test-design.unit.suite']), [])
})

test('assumes에 없는 토큰은 여전히 검출한다', () => {
  const steps = [{ id: 'spec', capability: 'specification' }]
  const found = findUnreachablePreconditions(steps, 계약, ['다른.토큰'])
  assert.deepEqual(found, [{ step: 'spec', token: 'requirements.spec' }])
})

test('모르는 capability와 빈 입력은 대상이 아니다', () => {
  assert.deepEqual(findUnreachablePreconditions([{ id: 'x', capability: '없음' }], 계약), [])
  assert.deepEqual(findUnreachablePreconditions(undefined, 계약), [])
})

// assumes는 흐름 밖 의존을 적어 두는 목록이다. 필요 없어진 항목이 남으면 그 흐름이
// 실제보다 많은 것을 가정하는 것처럼 읽힌다 (ADR-0014).

test('아무 step도 요구하지 않는 assumes를 검출한다', () => {
  const steps = [{ id: 'spec', capability: 'specification' }]
  const found = findUnusedAssumes(steps, 계약, ['requirements.spec', '아무도.안쓰는것'])
  assert.deepEqual(found, [{ token: '아무도.안쓰는것', reason: 'unrequired' }])
})

// 나중에 흐름 안에 생산자가 생겼는데 목록이 남은 경우가 더 나쁘다 — 되돌림이 흐름
// 안으로 갈 수 있는데도 밖으로 나간다고 적혀 있게 된다.
test('흐름이 스스로 생산하는 assumes를 검출한다', () => {
  const steps = [
    { id: 'req', capability: 'x', produces: ['requirements.spec'] },
    { id: 'spec', capability: 'specification' },
  ]
  const found = findUnusedAssumes(steps, 계약, ['requirements.spec'])
  assert.deepEqual(found, [{ token: 'requirements.spec', reason: 'produced-in-flow' }])
})

test('필요하고 흐름 밖인 assumes는 통과한다', () => {
  const steps = [{ id: 'spec', capability: 'specification' }]
  assert.deepEqual(findUnusedAssumes(steps, 계약, ['requirements.spec']), [])
  assert.deepEqual(findUnusedAssumes(steps, 계약), [])
})

// ---------------------------------------------------------------- 승인 투영
// 승인 선언을 플랫폼 permission 런타임으로 옮긴다. 무엇이 승인 대상인지는
// capability.yaml이 정하고 표는 명령 패턴만 안다 (ADR-0015).

const 승인표 = {
  unprojected: { codex: '승인 정책을 파일로 받는 자리를 아직 정하지 않았다' },
  approvalRequired: { 'git-operations#push': { claude: ['Bash(git push:*)'] } },
  neverAllowed: { 'file-deletion': { why: '파일 삭제', claude: ['Bash(rm -rf:*)'] } },
}

const Codex승인표 = {
  approvalRequired: { 'git-operations#push': { codex: [['git', 'push']] } },
  neverAllowed: { 'file-deletion': { why: '파일 삭제', codex: [['rm', '-rf']] } },
}

const 선언 = new Map([
  ['git-operations', { variants: { push: { requiresApproval: true }, commit: {} } }],
  ['review', {}],
])

test('requiresApproval인 변형만 모은다', () => {
  assert.deepEqual(approvalRequiredVariants(선언), ['git-operations#push'])
})

// 변형이 없는 capability는 루트가 직접 선언한다.
test('변형 없는 capability의 루트 선언도 본다', () => {
  const found = approvalRequiredVariants(new Map([['x', { requiresApproval: true }]]))
  assert.deepEqual(found, ['x'])
})

// 승인을 요구하는데 그 플랫폼의 패턴이 없으면 선언이 그 런타임에 도달하지 않는다.
test('투영되지 않은 승인 선언을 검출한다', () => {
  const found = findPermissionMismatches(선언, { approvalRequired: {} }, 'claude')
  assert.deepEqual(found, [{ key: 'git-operations#push', problem: 'unprojected' }])
})

// 하네스는 한 플랫폼의 것이 아니다. claude에만 패턴이 있으면 codex 쪽은 비어 있다.
test('플랫폼마다 따로 본다', () => {
  assert.deepEqual(findPermissionMismatches(선언, 승인표, 'claude'), [])
  assert.deepEqual(findPermissionMismatches(선언, 승인표, 'codex'), [
    { key: 'git-operations#push', problem: 'unprojected' },
  ])
})

test('Codex 패턴을 지우면 그 플랫폼의 미투영으로 판정한다', () => {
  assert.deepEqual(findPermissionMismatches(선언, Codex승인표, 'codex'), [])
  assert.deepEqual(
    findPermissionMismatches(
      선언,
      { approvalRequired: { 'git-operations#push': { codex: [] } } },
      'codex',
    ),
    [{ key: 'git-operations#push', problem: 'unprojected' }],
  )
})

// 표가 오래된 경우. 변형을 지웠는데 패턴이 남으면 없는 것을 막고 있는 셈이다.
test('선언에 없는 표 항목을 검출한다', () => {
  const found = findPermissionMismatches(
    선언,
    { approvalRequired: { 'git-operations#push': { claude: ['x'] }, '없어진#변형': { claude: ['y'] } } },
    'claude',
  )
  assert.deepEqual(found, [{ key: '없어진#변형', problem: 'orphan' }])
})

test('ask는 승인 선언에서, deny는 표에서 온다', () => {
  assert.deepEqual(buildSettings(선언, 승인표, 'claude'), {
    permissions: { ask: ['Bash(git push:*)'], deny: ['Bash(rm -rf:*)'] },
  })
})

test('Codex 명령 토큰을 Starlark prefix_rule로 렌더링한다', () => {
  const settings = buildSettings(선언, Codex승인표, 'codex')
  assert.equal(
    renderPermissionFile('codex-rules', settings),
    `# 이 파일은 생성물이다. tooling/generators/permissions.json을 고치고 npm run generate를 실행한다.\n\n` +
      `prefix_rule(\n` +
      `    pattern = ["git", "push"],\n` +
      `    decision = "prompt",\n` +
      `    justification = "capability.yaml의 requiresApproval 선언에서 생성됨",\n` +
      `)\n\n` +
      `prefix_rule(\n` +
      `    pattern = ["rm", "-rf"],\n` +
      `    decision = "forbidden",\n` +
      `    justification = "permissions.json의 neverAllowed 선언에서 생성됨",\n` +
      `)\n`,
  )
})

test('모르는 permission 형식은 생성하지 않는다', () => {
  assert.throws(
    () => renderPermissionFile('없는-형식', { permissions: { ask: [], deny: [] } }),
    /permissionFormat "없는-형식"에 렌더러가 없다/,
  )
})

// 투영하지 않는 플랫폼은 빈 설정이 아니라 아무것도 내지 않는다. 빈 permissions를
// 내면 "아무것도 막지 않기로 했다"로 읽힌다.
test('패턴이 없는 플랫폼은 빈 목록이 된다', () => {
  assert.deepEqual(buildSettings(선언, 승인표, 'codex'), {
    permissions: { ask: [], deny: [] },
  })
})

// 단일 출처는 선언이다. 표에 있어도 선언이 승인을 요구하지 않으면 ask에 안 들어간다.
test('선언이 승인을 요구하지 않으면 패턴이 있어도 ask에 안 들어간다', () => {
  const settings = buildSettings(
    new Map([['git-operations', { variants: { push: {} } }]]),
    승인표,
    'claude',
  )
  assert.deepEqual(settings.permissions.ask, [])
})

// 투영하지 않는 것 자체는 정당할 수 있다. 조용한 것이 문제다 — 사유가 없으면 그
// 플랫폼에서 승인이 강제되지 않는다는 사실을 아무도 모른다.
test('투영도 안 하고 사유도 없는 플랫폼을 검출한다', () => {
  const platforms = {
    $comment: '무시된다',
    claude: { enabled: true, permissionFile: 'settings.json' },
    codex: { enabled: true },
    사유있음: { enabled: true },
    꺼진것: { enabled: false },
  }
  const table = { unprojected: { 사유있음: '아직 자리를 안 정했다' } }
  assert.deepEqual(findUndeclaredPlatforms(platforms, table), ['codex'])
})

// 변형 둘이 같은 패턴을 요구하면 목록에 두 번 들어간다. 생성물이 그대로 두면 무엇이
// 왜 있는지 읽기 어렵고 드리프트 비교도 흔들린다.
test('같은 패턴을 여러 변형이 요구해도 한 번만 낸다', () => {
  const 선언둘 = new Map([
    ['git-operations', { variants: { push: { requiresApproval: true }, sync: { requiresApproval: true } } }],
  ])
  const 표 = {
    approvalRequired: {
      'git-operations#push': { claude: ['Bash(git push:*)'] },
      'git-operations#sync': { claude: ['Bash(git push:*)'] },
    },
  }
  assert.deepEqual(buildSettings(선언둘, 표, 'claude').permissions.ask, ['Bash(git push:*)'])
})

// 빈 배열은 "패턴을 적었다"가 아니다. 문자열 하나를 배열 대신 적은 것도 마찬가지다 —
// 둘 다 그 플랫폼에는 투영이 없는 상태다.
test('빈 배열이나 배열 아닌 값은 투영으로 보지 않는다', () => {
  const 빈것 = { approvalRequired: { 'git-operations#push': { claude: [] } } }
  const 문자열 = { approvalRequired: { 'git-operations#push': { claude: 'Bash(git push:*)' } } }
  assert.deepEqual(findPermissionMismatches(선언, 빈것, 'claude'), [
    { key: 'git-operations#push', problem: 'unprojected' },
  ])
  assert.deepEqual(findPermissionMismatches(선언, 문자열, 'claude'), [
    { key: 'git-operations#push', problem: 'unprojected' },
  ])
  assert.deepEqual(buildSettings(선언, 문자열, 'claude').permissions.ask, [])
})

test('빈 입력은 대상이 아니다', () => {
  assert.deepEqual(findUndeclaredPlatforms(undefined, undefined), [])
  assert.deepEqual(approvalRequiredVariants(undefined), [])
})

// ---------------------------------------------------------------- 투영 레지스트리
// ADR-0015가 검증기도 훅도 아닌 강제 수단을 하나 만들었다. 그대로 두면 강제 현황표가
// 실제로 도는 강제를 빠뜨린다 — #50이 고친 것과 같은 종류의 드리프트다.

test('정책 선언이 없는 레지스트리 항목을 검출한다', () => {
  const found = findUnknownProjections([{ id: 'destructive-approval' }], {
    'destructive-approval': {},
    '없어진-정책': {},
  })
  assert.deepEqual(found, ['없어진-정책'])
})

// 반대 방향은 보지 않는다. 대부분의 정책은 투영 대상이 아니고 투영이 없는 것이 정상이다.
test('투영이 없는 정책은 대상이 아니다', () => {
  const found = findUnknownProjections(
    [{ id: 'destructive-approval' }, { id: 'secrets-redaction' }],
    { 'destructive-approval': {} },
  )
  assert.deepEqual(found, [])
})

test('실제 레지스트리의 모든 항목에 근거와 출처가 있다', () => {
  const 허용 = new Set(['implemented', 'partial', 'pending'])
  for (const [id, entry] of Object.entries(PROJECTION_REGISTRY)) {
    assert.ok(허용.has(entry.status), `${id}: 알 수 없는 status "${entry.status}"`)
    assert.ok(entry.by, `${id}: 무엇이 강제하는지 by에 적어야 한다`)
    assert.ok(entry.source, `${id}: 어느 파일이 소유하는지 source에 적어야 한다`)
  }
})

// 덜 강제되는데 무엇이 남았는지 안 적으면 표가 "이 정책이 강제된다"로 읽힌다.
// 검증기 레지스트리도 같은 규칙을 쓴다 (위 "status가 있다").
test('전부 강제하지 못하는 항목은 무엇이 남았는지 적는다', () => {
  for (const [id, entry] of Object.entries(PROJECTION_REGISTRY)) {
    if (entry.status === 'implemented') continue
    assert.ok(entry.pending, `${id}: status가 "${entry.status}"인데 남은 것이 안 적혀 있다`)
  }
})

// 이 표는 세 번 갈라졌다 (#49 · #50 · 이 변경). 단일 출처를 레지스트리로 정해 뒀지만
// 표를 손으로 옮겨 적는 한 네 번째가 난다.

const 레지스트리 = { 'tools-within-permissions': {}, 'network-within-allowlist': {} }

test('레지스트리에 있는데 표에 안 적힌 검증기를 검출한다', () => {
  const md = '| a | b | validator `tools-within-permissions` ✅ |'
  assert.deepEqual(findEnforcementTableDrift(md, 레지스트리), [
    { name: 'network-within-allowlist', problem: 'not-in-table' },
  ])
})

test('표에 있는데 레지스트리에 없는 이름을 검출한다', () => {
  const md = [
    '| a | b | validator `tools-within-permissions` ✅ |',
    '| a | b | validator `network-within-allowlist` ✅ |',
    '| a | b | validator `sensitive-data-blocked` ✅ |',
  ].join('\n')
  assert.deepEqual(findEnforcementTableDrift(md, 레지스트리), [
    { name: 'sensitive-data-blocked', problem: 'not-in-registry' },
  ])
})

// 검증기 id는 policy.schema.json이 소문자 kebab으로 고정한다. 그 밖의 표기는 검증기
// 참조로 보지 않는다 — 실제 이름이 될 수 없기 때문이다. 다만 오타가 그 형태를 벗어나면
// "표에 없다"로 잡히지 "이상한 이름이 있다"로 잡히지 않는다. 어느 쪽이든 실패한다.
test('소문자 kebab이 아닌 표기는 검증기 참조로 보지 않는다', () => {
  const md = [
    '| a | b | validator `tools-within-permissions` ✅ |',
    '| a | b | validator `Network-Within-Allowlist` ✅ |',
  ].join('\n')
  assert.deepEqual(findEnforcementTableDrift(md, 레지스트리), [
    { name: 'network-within-allowlist', problem: 'not-in-table' },
  ])
})

test('양쪽이 맞으면 통과한다', () => {
  const md = [
    '| a | b | validator `tools-within-permissions` ✅ |',
    '| a | b | validator `network-within-allowlist` 🟡 + 플랫폼 투영 🛡️ |',
  ].join('\n')
  assert.deepEqual(findEnforcementTableDrift(md, 레지스트리), [])
})

test('빈 입력은 레지스트리 전체를 미기재로 본다', () => {
  assert.deepEqual(
    findEnforcementTableDrift(undefined, 레지스트리).map((d) => d.problem),
    ['not-in-table', 'not-in-table'],
  )
})

// ---------------------------------------------------------------- 벤더링 드리프트
// ADR-0008이 바이트 일치를 요구하는데 대조 도구가 없었다. 두 번 어겼고 둘 다 사람이
// 우연히 잡았다 (#33 · ADR-0016).

test('CRLF와 파일 끝 개행만 고른다', () => {
  assert.equal(normalize('a\r\nb\n\n\n'), 'a\nb\n')
  assert.equal(normalize('a'), 'a\n')
  assert.equal(normalize(undefined), '\n')
})

// 그 밖에는 아무것도 하지 않는다. 공백을 다듬으면 상류의 공백 변경을 못 본다.
test('그 밖의 공백은 건드리지 않는다', () => {
  assert.equal(normalize('a  \n\n  b'), 'a  \n\n  b\n')
})

test('source가 없으면 우리 것으로 본다', () => {
  assert.equal(classifyPack(undefined), 'own')
  assert.equal(classifyPack({ author: 'x' }), 'own')
})

// 마커 유무가 아니라 선언으로 가른다. 마커로 가르면 마커를 지우는 것만으로
// "우리가 새로 쓴 파일"이 되어 검사를 빠져나간다.
test('본문을 다시 썼다는 선언이 있어야 대조를 면한다', () => {
  assert.equal(classifyPack({ source: 'u' }), 'vendored')
  assert.equal(classifyPack({ source: 'u', vendored: 'body-rewritten' }), 'body-rewritten')
})

test('마커 사이 본문을 앞뒤 개행 없이 떼어낸다', () => {
  const md = ['머리말', '<!-- vendored:begin -->', '', '# 상류', '본문', '', '<!-- vendored:end -->', '꼬리말'].join('\n')
  assert.equal(extractVendoredBody(md).body, '# 상류\n본문')
})

test('마커가 없거나 순서가 뒤집히거나 여러 번이면 사유를 낸다', () => {
  assert.equal(extractVendoredBody('마커 없음').problem, 'missing-marker')
  assert.equal(
    extractVendoredBody('<!-- vendored:end -->\nx\n<!-- vendored:begin -->').problem,
    'marker-out-of-order',
  )
  assert.equal(
    extractVendoredBody(
      ['<!-- vendored:begin -->', 'a', '<!-- vendored:end -->', '<!-- vendored:begin -->', 'b', '<!-- vendored:end -->'].join('\n'),
    ).problem,
    'marker-repeated',
  )
})

test('내용이 기록과 다르면 검출한다', () => {
  assert.deepEqual(findDrift({ 'a.md': 'x' }, { 'a.md': 'y' }), [{ path: 'a.md', problem: 'changed' }])
  assert.deepEqual(findDrift({ 'a.md': 'x' }, { 'a.md': 'x' }), [])
})

// 한쪽만 보면 지우거나 더해서 빠져나갈 수 있다.
test('파일이 사라진 것도 기록에 없는 것도 검출한다', () => {
  const found = findDrift({ 'b.md': 'x' }, { 'a.md': 'x' })
  assert.deepEqual(found, [
    { path: 'a.md', problem: 'missing' },
    { path: 'b.md', problem: 'unrecorded' },
  ])
})

// ---------------------------------------------------------------- check와 CI
// 둘은 서로 다른 파일에 있는 같은 목록이다. 벤더링 검사를 만들면서 check에는 넣고
// CI에는 안 넣었다 — 손으로 찾았고, 못 찾았으면 그 검사는 병합을 막지 못했을 것이다.

test('&& 사슬을 명령 목록으로 가른다', () => {
  assert.deepEqual(commandsInScript('npm run a && npm run b'), ['npm run a', 'npm run b'])
  assert.deepEqual(commandsInScript(undefined), [])
})

test('check에 있는데 CI에 없는 명령을 검출한다', () => {
  const found = findChecksMissingFromCi('npm run a && npm run b', ['npm run a'])
  assert.deepEqual(found, ['npm run b'])
})

// CI에 더 있는 것은 정상이다. npm ci 같은 준비 단계도, 로컬에서 돌릴 일이 없는
// 전체 재생성 대조도 CI에만 있어야 한다. 위험한 쪽은 반대다.
test('CI에만 있는 명령은 대상이 아니다', () => {
  const found = findChecksMissingFromCi('npm run a', ['npm ci', 'npm run a', 'rm -rf .claude'])
  assert.deepEqual(found, [])
})

// CRLF frontmatter를 못 읽으면 그 팩이 "우리 것"으로 분류돼 대조에서 통째로 빠진다.
// 기존 팩은 기록에 남아 "파일이 없다"로 걸리지만, 새 팩을 CRLF로 넣으면 기록에
// 들어가지도 않는다 — 조용한 우회다.

test('CRLF frontmatter도 읽는다', () => {
  const lf = '---\nname: x\nmetadata:\n  source: https://u\n---\n\n본문\n'
  assert.equal(classifyPack(parseFrontmatter(lf).data?.metadata), 'vendored')
  assert.equal(classifyPack(parseFrontmatter(lf.replace(/\n/g, '\r\n')).data?.metadata), 'vendored')
})

// 읽을 수 없는 것을 "없는 것"으로 흘려보내면 CRLF 말고 다른 이유로 못 읽는 경우도
// 같은 자리로 새어 나간다. 사유를 내고 호출부가 실패로 다룬다.
test('frontmatter가 없거나 깨지면 사유를 낸다', () => {
  assert.ok(parseFrontmatter('frontmatter 없음').problem)
  assert.ok(parseFrontmatter('---\na: 1\na: 2\n---\n').problem)
  assert.ok(parseFrontmatter(undefined).problem)
})

test('빈 frontmatter는 빈 객체로 읽는다', () => {
  const parsed = parseFrontmatter('---\n\n---\n본문')
  assert.deepEqual(parsed.data, {})
  assert.equal(classifyPack(parsed.data?.metadata), 'own')
})

// CI step 하나가 여러 줄이거나 &&로 이어질 수 있다. 통째로 대조하면 오탐이 난다.
test('CI의 멀티라인·체인 step도 명령 단위로 가른다', () => {
  const found = findChecksMissingFromCi('npm run a && npm run b', [
    'npm ci',
    'npm run a && npm run b',
  ])
  assert.deepEqual(found, [])
})

test('여러 줄 run에 섞여 있어도 찾는다', () => {
  const found = findChecksMissingFromCi('npm run a', ['echo x\nnpm run a\necho y'])
  assert.deepEqual(found, [])
})

// ---------------------------------------------------------------- 네임스페이스 소유권
// ADR-0001이 프로파일마다 네임스페이스를 준 이유는 중앙 등록 없이 자기 토큰을 만들게
// 하기 위해서다. 남의 접두사를 쓰면 그 프로파일을 떼어냈을 때 없는 것을 가리킨다.

test('자기 것이 아닌 네임스페이스를 검출한다', () => {
  const found = findForeignNamespaceTokens(['backend:x.y', 'frontend:a.b'], 'frontend')
  assert.deepEqual(found, [{ token: 'backend:x.y', namespace: 'backend' }])
})

// 코어 토큰은 프로파일을 떼어내도 남는 것이라 대상이 아니다.
test('접두사 없는 코어 토큰은 대상이 아니다', () => {
  assert.deepEqual(findForeignNamespaceTokens(['changed-files', 'review-findings'], 'frontend'), [])
  assert.deepEqual(findForeignNamespaceTokens(undefined, 'frontend'), [])
})

// 계약 필드가 늘면 이 함수도 늘어야 한다. 하나라도 빠지면 그 자리로 남의
// 네임스페이스가 새어 들어온다.
test('삽입 단계의 네 자리에서 토큰을 모은다', () => {
  const tokens = insertTokens({
    produces: ['frontend:a.b'],
    evidence: [{ kind: 'changed-files' }, { kind: 'frontend:c.d' }],
    completion: { requiresEvidence: ['changed-files'] },
    skippable: { evidenceOnSkip: 'frontend:e.f' },
  })
  assert.deepEqual(tokens, [
    'frontend:a.b',
    'changed-files',
    'frontend:c.d',
    'changed-files',
    'frontend:e.f',
  ])
})

test('계약 필드가 비어도 터지지 않는다', () => {
  assert.deepEqual(insertTokens({}), [])
  assert.deepEqual(insertTokens(undefined), [])
})

// ---------------------------------------------------------------- 중첩 저장소
// 소비 저장소를 하네스 안에 두면 그 디렉터리가 worktree에 존재하지 않아
// isolation: worktree가 아무것도 격리하지 못한다 (ADR-0020).

test('선언되지 않은 중첩 저장소를 검출한다', () => {
  const found = findUndeclaredNestedRepos(['FE', 'vendor/lib'], ['vendor/lib'])
  assert.deepEqual(found, ['FE'])
})

// submodule은 선언된 중첩이라 하네스가 아는 상태다.
test('submodule로 선언된 것은 대상이 아니다', () => {
  assert.deepEqual(findUndeclaredNestedRepos(['vendor/lib'], ['vendor/lib']), [])
  assert.deepEqual(findUndeclaredNestedRepos([], []), [])
  assert.deepEqual(findUndeclaredNestedRepos(undefined, undefined), [])
})

test('.gitmodules에서 path만 뽑는다', () => {
  const text = [
    '[submodule "lib"]',
    '\tpath = vendor/lib',
    '\turl = https://example.com/lib.git',
    '[submodule "other"]',
    '  path   =   tools/other  ',
  ].join('\n')
  assert.deepEqual(submodulePathsFrom(text), ['vendor/lib', 'tools/other'])
  assert.deepEqual(submodulePathsFrom(undefined), [])
})

// ---------------------------------------------------------------- 네트워크 범위
// 정책이 "등재된 호스트로만 나갈 수 있다"와 "프로파일은 좁힐 수만 있다"를 적어 뒀는데
// 둘 다 아무도 읽지 않았다. networkAllowlist는 선언돼 있고 검증기가 값을 본 적이 없다
// (ADR-0024).

test('프로파일이 코어 밖 호스트를 더하면 검출한다', () => {
  const found = findWidenedHosts(['github.com'], ['github.com', 'evil.example.com'])
  assert.deepEqual(found, ['evil.example.com'])
})

test('좁히는 것은 통과한다', () => {
  assert.deepEqual(findWidenedHosts(['github.com', 'npmjs.org'], ['github.com']), [])
  assert.deepEqual(findWidenedHosts(['github.com'], []), [])
})

// 코어 목록이 비면 아직 정해지지 않은 것이다. 그때 프로파일이 처음 정하는 것을
// "넓힘"으로 보면 아무도 호스트를 정할 수 없게 된다.
test('코어가 비어 있으면 넓힘을 판정하지 않는다', () => {
  assert.deepEqual(findWidenedHosts([], ['github.com']), [])
  assert.deepEqual(findWidenedHosts(undefined, ['github.com']), [])
})

// 호스트는 저장소의 사실이다. 공용 하네스와 domain 프로파일은 비어 있는 것이 정상이고,
// 실제로 도는 저장소에서만 채워져야 한다 — commands.test.<layer>와 같은 이유다.
test('repository 프로파일의 빈 allowlist를 검출한다', () => {
  const perms = { network: 'allowlist', networkAllowlist: [] }
  assert.equal(findUnfilledAllowlist(perms, 'repository'), true)
  assert.equal(findUnfilledAllowlist(perms, 'domain'), false)
})

test('allowlist가 아니면 대상이 아니다', () => {
  assert.equal(findUnfilledAllowlist({ network: 'none' }, 'repository'), false)
  assert.equal(findUnfilledAllowlist({ network: 'allowlist', networkAllowlist: ['x'] }, 'repository'), false)
  assert.equal(findUnfilledAllowlist(undefined, 'repository'), false)
})

// ---------------------------------------------------------------- 명령 키
// commands는 임의 키를 받고 commandKey가 그것을 찾는다. 한쪽에 오타가 나면
// 선언한 명령은 아무도 안 부르고 부르는 쪽은 없는 키를 찾는다 — 둘 다 조용하다
// (ADR-0026).

const 능력 = new Map([
  ['test-execution', { variants: { unit: { commandKey: 'test.unit' }, ui: { commandKey: 'test.ui' } } }],
  ['review', {}],
])

test('변형이 선언한 commandKey를 모은다', () => {
  assert.deepEqual(declaredCommandKeys(능력), ['test.ui', 'test.unit'])
  assert.deepEqual(declaredCommandKeys(undefined), [])
})

test('오타 난 명령 키를 검출한다', () => {
  const found = findUnusedCommandKeys({ 'test.unit': {}, 'test.unti': {} }, declaredCommandKeys(능력))
  assert.deepEqual(found, ['test.unti'])
})

// 규약 키는 어느 변형도 가리키지 않지만 하네스가 뜻을 안다. 오타와 가르려면
// 아는 이름을 적어 둬야 한다.
test('규약 키는 대상이 아니다', () => {
  assert.deepEqual(findUnusedCommandKeys({ preflight: {} }, declaredCommandKeys(능력)), [])
  assert.ok(CONVENTION_KEYS.includes('preflight'))
})

// 반대 방향은 보지 않는다. 러너 없이 수동으로 검증하는 계층은 명령이 없는 것이
// 정상이고(ADR-0013), 그 판정은 findTestLayerConflicts가 계층별로 한다.
test('선언되지 않은 commandKey는 여기서 보지 않는다', () => {
  assert.deepEqual(findUnusedCommandKeys({ 'test.unit': {} }, declaredCommandKeys(능력)), [])
})

test('빈 입력은 대상이 아니다', () => {
  assert.deepEqual(findUnusedCommandKeys(undefined, undefined), [])
  assert.deepEqual(findUnusedCommandKeys({}, ['test.unit']), [])
})

// ---------------------------------------------------------------- 결정 기록 표
// README의 ADR 표는 손으로 옮겨 적는 목록이다. 실제로 갈라졌다 — ADR이 스물다섯인데
// 표는 열을 적고 있었다. 같은 부류를 이 저장소가 여러 번 고쳤다 (#66 · #69 · ADR-0021).

test('파일 이름에서 번호만 뽑는다', () => {
  assert.deepEqual(adrNumbers(['0011-a.md', '0002-b.md', 'README.md']), ['0002', '0011'])
  assert.deepEqual(adrNumbers(undefined), [])
})

test('표에 없는 ADR을 검출한다', () => {
  const md = '## 결정 기록\n[ADR-0001](docs/adr/0001-a.md)'
  assert.deepEqual(findAdrIndexDrift(md, ['0001-a.md', '0002-b.md']), [
    { number: '0002', problem: 'not-in-index' },
  ])
})

// 문서 전체를 보면 본문의 링크가 표의 누락을 가린다. README는 설명 중에 특정 ADR을
// 링크하므로, 표에서 그 줄을 지워도 본문 링크가 남아 검사가 통과한다.
test('본문 링크는 표를 대신하지 못한다', () => {
  const md = ['본문에서 [ADR-0002](docs/adr/0002-b.md)를 설명한다.', '', '## 결정 기록', '[ADR-0001](docs/adr/0001-a.md)'].join('\n')
  assert.deepEqual(findAdrIndexDrift(md, ['0001-a.md', '0002-b.md']), [
    { number: '0002', problem: 'not-in-index' },
  ])
})

// 다음 `## `까지만 자른다. 끝까지 자르면 뒤에 절이 붙는 순간 같은 구멍이 다시 생긴다.
test('결정 기록 절 뒤의 링크도 표가 아니다', () => {
  const md = ['## 결정 기록', '[ADR-0001](docs/adr/0001-a.md)', '', '## 그다음', '[ADR-0002](docs/adr/0002-b.md)'].join('\n')
  assert.deepEqual(findAdrIndexDrift(md, ['0001-a.md', '0002-b.md']), [
    { number: '0002', problem: 'not-in-index' },
  ])
})

// 표가 통째로 사라진 것도 드리프트다.
test('결정 기록 절이 없으면 전부 누락으로 본다', () => {
  const found = findAdrIndexDrift('# 제목뿐', ['0001-a.md'])
  assert.deepEqual(found, [{ number: '0001', problem: 'not-in-index' }])
})

// 파일을 지웠는데 표가 남으면 죽은 링크가 된다.
test('파일이 없는 표 항목을 검출한다', () => {
  const found = findAdrIndexDrift('## 결정 기록\n[ADR-0009](docs/adr/0009-x.md)', ['0001-a.md'])
  assert.deepEqual(found, [
    { number: '0001', problem: 'not-in-index' },
    { number: '0009', problem: 'no-file' },
  ])
})

// 표의 설명 문구는 ADR 제목과 같을 필요가 없다. 번호만 본다.
test('설명이 달라도 번호가 맞으면 통과한다', () => {
  const md = '## 결정 기록\n| [ADR-0011](docs/adr/0011-logic-scaffold.md) | 전혀 다른 한 줄 요약 |'
  assert.deepEqual(findAdrIndexDrift(md, ['0011-logic-scaffold.md']), [])
})

// ── 백그라운드 격리 (ADR-0028 · #84) ───────────────────────────────────────
//
// 규칙은 선언에서 나왔다. background: true가 둘이고 isolation: worktree도 정확히
// 그 둘이다. 짝은 맞는데 강제가 없었다.

const 역할 = (over = {}) => ({
  id: 'implementation',
  tools: ['Read', 'Grep', 'Bash', 'Write', 'Edit'],
  background: true,
  isolation: 'worktree',
  ...over,
})
const 맵 = (...agents) => new Map([['implementation', { entrypoints: { agents } }]])

test('백그라운드인데 격리 없이 쓰면 검출한다', () => {
  assert.deepEqual(findUnisolatedBackgroundAgents(맵(역할({ isolation: 'none' }))),
    [{ capability: 'implementation', agent: 'implementation' }])
})

test('isolation을 아예 안 적어도 none으로 본다', () => {
  const { isolation, ...격리없음 } = 역할()
  assert.deepEqual(findUnisolatedBackgroundAgents(맵(격리없음)),
    [{ capability: 'implementation', agent: 'implementation' }])
})

test('백그라운드이고 격리했으면 통과한다', () => {
  assert.deepEqual(findUnisolatedBackgroundAgents(맵(역할())), [])
})

// 같은 트리를 봐도 고치지 않으면 부딪히지 않는다.
test('백그라운드여도 읽기만 하면 대상이 아니다', () => {
  assert.deepEqual(findUnisolatedBackgroundAgents(
    맵(역할({ isolation: 'none', tools: ['Read', 'Grep', 'Glob'] }))), [])
})

// Bash는 tools.mjs가 read로 분류한다. write로 세면 거의 모든 역할이 쓰기 역할이 되고
// 규칙이 "백그라운드면 무조건 격리"가 된다.
test('Bash만 있으면 쓰기로 세지 않는다', () => {
  assert.deepEqual(findUnisolatedBackgroundAgents(
    맵(역할({ isolation: 'none', tools: ['Read', 'Bash'] }))), [])
})

// 쓰기 도구 목록을 이 검사가 따로 갖고 있었고 NotebookEdit이 빠져 있었다 (#88 리뷰).
// 이제 tools.mjs가 단일 출처다.
test('NotebookEdit도 쓰기로 센다', () => {
  assert.deepEqual(findUnisolatedBackgroundAgents(
    맵(역할({ isolation: 'none', tools: ['Read', 'NotebookEdit'] }))),
    [{ capability: 'implementation', agent: 'implementation' }])
})

// 모르는 도구 하나가 역할 전체를 쓰기로 만들면 안 된다.
test('모르는 도구는 쓰기로 세지 않는다', () => {
  assert.deepEqual(findUnisolatedBackgroundAgents(
    맵(역할({ isolation: 'none', tools: ['Read', 'Unknown'] }))), [])
})

test('쓰기 도구 표가 권한 대조와 같은 출처다', () => {
  assert.equal(writesFilesystem('Write'), true)
  assert.equal(writesFilesystem('Edit'), true)
  assert.equal(writesFilesystem('NotebookEdit'), true)
  assert.equal(writesFilesystem('Bash'), false)
  assert.equal(writesFilesystem('mcp__x__y'), false)
  assert.equal(toolRequirement('mcp__x__y').filesystem, 'read')
  assert.equal(toolRequirement('Unknown'), null)
})

test('포그라운드는 격리 없이 써도 대상이 아니다', () => {
  assert.deepEqual(findUnisolatedBackgroundAgents(
    맵(역할({ background: false, isolation: 'none' }))), [])
})

test('역할이 없어도 터지지 않는다', () => {
  assert.deepEqual(findUnisolatedBackgroundAgents(new Map([['x', {}]])), [])
  assert.deepEqual(findUnisolatedBackgroundAgents(undefined), [])
})

// ── 에스컬레이션 종료 (ADR-0029 · #85) ─────────────────────────────────────
//
// 재시도는 스키마가 묶는다 — maxAttempts가 maximum: 3이고 action이 분류마다
// const다. 에스컬레이션에는 그런 것이 없어서 사슬이 돌 수 있다.

const 넘김 = (to) => ({ failure: { 'contract-violation': { action: 'escalate', escalateTo: to } } })
const 사슬 = (entries) => new Map(entries.map(([id, to]) => [id, 넘김(to)]))

test('에스컬레이션 사슬이 orchestrator에서 끝나면 통과한다', () => {
  const capabilities = 사슬([
    ['implementation', 'specification'],
    ['specification', 'requirements'],
    ['requirements', 'orchestrator'],
  ])
  assert.deepEqual(findEscalationCycles(capabilities), [])
  assert.deepEqual(findDanglingEscalations(capabilities), [])
})

test('사슬이 돌면 검출한다', () => {
  assert.deepEqual(
    findEscalationCycles(사슬([['a', 'b'], ['b', 'c'], ['c', 'a']])),
    [{ cycle: ['a', 'b', 'c'] }],
  )
})

test('자기 자신을 가리켜도 순환이다', () => {
  assert.deepEqual(findEscalationCycles(사슬([['a', 'a']])), [{ cycle: ['a'] }])
})

// 시작점이 셋이어도 순환은 하나다. 시작점마다 보고하면 같은 것을 세 번 말한다.
test('같은 순환을 시작점마다 보고하지 않는다', () => {
  assert.equal(findEscalationCycles(사슬([['a', 'b'], ['b', 'c'], ['c', 'a']])).length, 1)
})

test('순환에 닿는 사슬이 있어도 순환만 보고한다', () => {
  assert.deepEqual(
    findEscalationCycles(사슬([['entry', 'a'], ['a', 'b'], ['b', 'a']])),
    [{ cycle: ['a', 'b'] }],
  )
})

test('escalateTo가 없으면 orchestrator로 본다', () => {
  assert.deepEqual(findEscalationCycles(new Map([['a', {}]])), [])
  assert.deepEqual(findDanglingEscalations(new Map([['a', {}]])), [])
})

// 스키마가 action을 const로 막지만 이 검사는 스키마 검증과 독립적으로 돈다.
// 스키마 실패한 문서도 여기 들어오므로 action을 직접 본다 (#89 리뷰).
test('action이 escalate가 아니면 escalateTo를 따라가지 않는다', () => {
  const capabilities = new Map([
    ['a', { failure: { 'contract-violation': { action: 'halt', escalateTo: 'b' } } }],
    ['b', 넘김('a')],
  ])
  assert.deepEqual(findEscalationCycles(capabilities), [])
  assert.deepEqual(findDanglingEscalations(capabilities), [])
})

test('action이 escalate가 아니면 없는 대상도 보고하지 않는다', () => {
  assert.deepEqual(
    findDanglingEscalations(new Map([
      ['a', { failure: { 'contract-violation': { action: 'halt', escalateTo: 'ghost' } } }],
    ])),
    [],
  )
})

test('없는 Capability를 가리키면 검출한다', () => {
  assert.deepEqual(
    findDanglingEscalations(사슬([['a', 'ghost']])),
    [{ capability: 'a', escalateTo: 'ghost' }],
  )
})

// 없는 대상은 순환이 아니다. 두 검사가 나눠 갖고 겹치지 않는다.
test('없는 대상을 순환으로 세지 않는다', () => {
  assert.deepEqual(findEscalationCycles(사슬([['a', 'ghost']])), [])
})

test('capability가 없어도 터지지 않는다', () => {
  assert.deepEqual(findEscalationCycles(undefined), [])
  assert.deepEqual(findDanglingEscalations(undefined), [])
})

// ── 집계 입력 (ADR-0030 · #83) ────────────────────────────────────────────
//
// 집계는 읽는 쪽이 만들지만(ADR-0023 결정 2) 필요한 사실이 기록에 있어야 만든다.
// 필드를 지우면 그 지표를 영영 못 만든다.

test('필요한 필드가 다 있으면 통과한다', () => {
  const schema = { properties: { runId: {}, outcome: {} } }
  assert.deepEqual(
    findMissingAggregationInputs(schema, [
      { field: 'runId', metric: 'x' },
      { field: 'outcome', metric: 'y' },
    ]),
    [],
  )
})

test('없는 필드를 이유와 함께 낸다', () => {
  assert.deepEqual(
    findMissingAggregationInputs({ properties: { runId: {} } }, [
      { field: 'runId', metric: 'x' },
      { field: 'workflow', metric: '종류를 못 가른다' },
    ]),
    [{ field: 'workflow', metric: '종류를 못 가른다' }],
  )
})

test('스키마가 비어도 터지지 않는다', () => {
  assert.deepEqual(findMissingAggregationInputs(undefined, [{ field: 'a', metric: 'z' }]),
    [{ field: 'a', metric: 'z' }])
  assert.deepEqual(findMissingAggregationInputs({ properties: {} }, undefined), [])
})

// 목록에 이름만 있고 이유가 없으면 실패 메시지가 무엇을 잃는지 말하지 못한다.
test('AGGREGATION_INPUTS의 모든 항목이 이유를 갖는다', () => {
  for (const entry of AGGREGATION_INPUTS) {
    assert.ok(entry.field, '필드 이름이 없다')
    assert.ok(entry.metric?.length > 0, `${entry.field}에 이유가 없다`)
  }
})

// 표와 목록은 두 곳에 적힌 같은 것이다. 실제로 갈렸다 — 표에 event·capability·variant가
// 있는데 목록에는 없었다 (#90 리뷰).

const 표 = (rows) => `## 조사\n\n| 지표 | 필요한 입력 |\n|---|---|\n${rows}\n\n## 결정 1\n`

test('표와 목록이 같으면 통과한다', () => {
  const drift = findAggregationTableDrift(표('| a | `runId` · `outcome` |'), [
    { field: 'runId' },
    { field: 'outcome' },
  ])
  assert.deepEqual(drift, { onlyInTable: [], onlyInList: [] })
})

test('표에만 있으면 검출한다', () => {
  const drift = findAggregationTableDrift(표('| a | `runId` · `policy` |'), [{ field: 'runId' }])
  assert.deepEqual(drift.onlyInTable, ['policy'])
})

test('목록에만 있으면 검출한다', () => {
  const drift = findAggregationTableDrift(표('| a | `runId` |'), [
    { field: 'runId' },
    { field: 'variant' },
  ])
  assert.deepEqual(drift.onlyInList, ['variant'])
})

// 본문이 표의 누락을 가리면 안 된다. adr-index.mjs가 같은 구멍을 실제로 겪었다.
test('절 밖의 산문은 표로 세지 않는다', () => {
  const md = '## 조사\n\n| a | `runId` |\n\n## 결정 1\n\n`variant`를 산문에서 언급한다.\n'
  const drift = findAggregationTableDrift(md, [{ field: 'runId' }, { field: 'variant' }])
  assert.deepEqual(drift.onlyInList, ['variant'])
})

test('실제 ADR-0030과 실제 목록이 일치한다', async () => {
  const { readFileSync } = await import('node:fs')
  const md = readFileSync(new URL('../../docs/adr/0030-reliability-inputs.md', import.meta.url), 'utf8')
  assert.deepEqual(findAggregationTableDrift(md, AGGREGATION_INPUTS), {
    onlyInTable: [],
    onlyInList: [],
  })
})

// ── 텔레메트리 매핑 (ADR-0031 · #83) ──────────────────────────────────────
//
// profile.telemetry가 additionalProperties로 아무 키나 받는다. 없는 이름을 적으면
// 매핑은 영영 안 걸리고 Adapter는 오지 않는 이벤트를 기다린다 — 둘 다 조용하다.

const 코어이벤트 = ['run.started', 'run.completed', 'tool.invoked']
const 매핑프로파일 = (telemetry) => new Map([['profiles/x/profile.yaml', { telemetry }]])

test('아는 이벤트만 매핑하면 통과한다', () => {
  assert.deepEqual(
    findUnknownTelemetryEvents(매핑프로파일({ 'run.completed': 'fe.done' }), 코어이벤트),
    [],
  )
})

test('없는 이벤트를 매핑하면 검출한다', () => {
  assert.deepEqual(
    findUnknownTelemetryEvents(매핑프로파일({ 'run.startd': 'fe.begin' }), 코어이벤트),
    [{ profile: 'profiles/x/profile.yaml', event: 'run.startd' }],
  )
})

// 값은 저장소가 정하는 이름이라 하네스가 모른다. 키만 본다.
test('값이 무엇이든 보지 않는다', () => {
  assert.deepEqual(
    findUnknownTelemetryEvents(매핑프로파일({ 'run.started': '' }), 코어이벤트),
    [],
  )
})

test('telemetry가 없어도 터지지 않는다', () => {
  assert.deepEqual(findUnknownTelemetryEvents(new Map([['p', {}]]), 코어이벤트), [])
  assert.deepEqual(findUnknownTelemetryEvents(undefined, 코어이벤트), [])
})

test('아는 이벤트 목록을 스키마에서 뽑는다', () => {
  assert.deepEqual(knownEventNames({ properties: { event: { enum: 코어이벤트 } } }), 코어이벤트)
  assert.deepEqual(knownEventNames({}), [])
  assert.deepEqual(knownEventNames(undefined), [])
})

// 목록이 비면 모든 매핑이 틀린 것이 된다. 순수 함수는 그대로 두고 호출부가 막는다 —
// 목록이 비었다는 것은 프로파일의 문제가 아니라 스키마를 못 읽은 것이므로 한 건으로
// 끝내야 한다 (#91 리뷰). 고아 검증기 게이트가 같은 이유로 같은 가드를 갖고 있다.
test('아는 이벤트가 없으면 전부 검출된다 — 호출부가 이 상태를 막는다', () => {
  assert.equal(findUnknownTelemetryEvents(매핑프로파일({ 'run.started': 'x' }), []).length, 1)
})

// 스키마는 object라고 적었지만 이 검사는 스키마 검증과 독립적으로 돈다 (ADR-0029).
// 가드가 없으면 Object.keys가 인덱스를 내고 '0'이 없는 이벤트로 보고된다.
test('telemetry가 배열이면 인덱스를 이벤트로 세지 않는다', () => {
  assert.deepEqual(
    findUnknownTelemetryEvents(매핑프로파일(['run.started']), 코어이벤트),
    [],
  )
})

test('telemetry가 문자열이어도 터지지 않는다', () => {
  assert.deepEqual(findUnknownTelemetryEvents(매핑프로파일('run.started'), 코어이벤트), [])
})

test('telemetry가 null이어도 터지지 않는다', () => {
  assert.deepEqual(findUnknownTelemetryEvents(매핑프로파일(null), 코어이벤트), [])
})

// ── 단계 브리핑 (ADR-0032) ────────────────────────────────────────────────
//
// 파일 다섯을 열어야 하던 것을 한 번으로 줄인다. 실행하지 않고 읽어서 인쇄만 한다.

const 워크플로 = {
  id: 'change',
  steps: [
    { id: 'spec', capability: 'specification', variant: 'freeze' },
    {
      id: 'logic',
      capability: 'implementation',
      variant: 'logic',
      gate: 'require-red-evidence',
      dependsOn: ['spec'],
      expect: [{ evidence: 'test.unit.red-proof', status: 'confirmed', from: 'unit-red' }],
      produces: ['implementation.logic.completed'],
    },
  ],
}
const 역량 = new Map([
  ['implementation', {
    title: '구현',
    entrypoints: { agents: [{ id: 'implementation', background: true, isolation: 'worktree' }] },
    variants: {
      logic: {
        title: '순수 로직 구현',
        requires: ['test.unit.red-confirmed'],
        evidence: [{ kind: 'changed-files', required: true, artifactRequired: true }],
        completion: { requiresEvidence: ['changed-files'] },
      },
    },
  }],
])

test('단계를 찾아 브리핑을 만든다', () => {
  const b = buildStepBriefing({ workflow: 워크플로, stepId: 'logic', capabilities: 역량 })
  assert.equal(b.position.index, 2)
  assert.equal(b.position.total, 2)
  assert.equal(b.title, '순수 로직 구현')
  assert.deepEqual(b.requires, ['test.unit.red-confirmed'])
  assert.deepEqual(b.agents, [{ id: 'implementation', background: true, isolation: 'worktree' }])
})

test('없는 단계는 null이다', () => {
  assert.equal(buildStepBriefing({ workflow: 워크플로, stepId: '없다', capabilities: 역량 }), null)
})

// 흐름을 안 가리면 bugfix용 삽입이 change 브리핑에 섞인다. 실제로 그랬다.
test('다른 흐름의 삽입은 섞이지 않는다', () => {
  const 프로파일 = [{
    id: 'frontend',
    workflowExtensions: [
      { workflow: 'bugfix', insert: [{ id: 'state-data', anchorCapability: 'implementation' }] },
      { workflow: '*', insert: [{ id: 'design', anchorCapability: 'implementation' }] },
    ],
  }]
  const b = buildStepBriefing({ workflow: 워크플로, stepId: 'logic', capabilities: 역량, profiles: 프로파일 })
  assert.deepEqual(b.insertions.map((i) => i.id), ['design'])
})

// anchorStep이 있으면 capability만 같아서는 안 된다.
test('anchorStep이 다르면 붙지 않는다', () => {
  const 프로파일 = [{
    id: 'frontend',
    workflowExtensions: [{
      workflow: '*',
      insert: [{ id: 'x', anchorCapability: 'implementation', anchorStep: '다른단계' }],
    }],
  }]
  const b = buildStepBriefing({ workflow: 워크플로, stepId: 'logic', capabilities: 역량, profiles: 프로파일 })
  assert.deepEqual(b.insertions, [])
})

test('삽입 판정을 생성기와 같은 함수로 한다', () => {
  assert.equal(extensionApplies({ workflow: '*' }, 'change'), true)
  assert.equal(extensionApplies({ workflow: 'bugfix' }, 'change'), false)
  assert.equal(anchoredAt({ capability: 'a', id: 's' }, { anchorCapability: 'a' }), true)
  assert.equal(anchoredAt({ capability: 'a', id: 's' }, { anchorCapability: 'a', anchorStep: 's' }), true)
  assert.equal(anchoredAt({ capability: 'a', id: 's' }, { anchorCapability: 'a', anchorStep: 't' }), false)
})

test('게이트 머리에서 blocking과 소비 증거를 뽑는다', () => {
  const md = '# 게이트\n\n- 소유: 하네스\n- blocking: 예. 통과 못 하면 멈춘다.\n' +
    '- 소비 증거: `a` · `b`\n\n## 본문\n\n`c`를 산문에서 언급한다.\n'
  assert.deepEqual(parseGateHeader(md), { blocking: true, consumes: ['a', 'b'] })
})

test('게이트 문서가 없어도 터지지 않는다', () => {
  assert.deepEqual(parseGateHeader(undefined), { blocking: false, consumes: [] })
  const b = buildStepBriefing({ workflow: 워크플로, stepId: 'logic', capabilities: 역량 })
  assert.deepEqual(b.gates, [{ name: 'require-red-evidence', blocking: false, consumes: [] }])
})

// 브리핑은 원본을 복제하지 않는다. 렌더가 선언에 있는 값만 담는지 본다.
test('렌더가 선언에 없는 것을 지어내지 않는다', () => {
  const b = buildStepBriefing({ workflow: 워크플로, stepId: 'spec', capabilities: 역량 })
  const text = renderStepBriefing(b)
  assert.match(text, /단계  spec   \(change 1\/2\)/)
  assert.doesNotMatch(text, /요구 토큰/)
  assert.doesNotMatch(text, /^팩이 끼운 단계$/m)
  assert.doesNotMatch(text, /프로파일 삽입/)
  assert.match(text, /하네스가 단계를 스스로 부르지 않는다/)
})

// 계약 C1: 앵커 단계의 안내가 끼운 단계를 「팩이 끼운 단계」 제목 아래 보여 준다.
test('끼운 단계가 있으면 절 제목이 「팩이 끼운 단계」다', () => {
  const 프로파일 = [{
    id: 'frontend',
    workflowExtensions: [
      { workflow: '*', insert: [{ id: 'accessibility', anchorCapability: 'implementation', runner: 'audit' }] },
    ],
  }]
  const text = renderStepBriefing(
    buildStepBriefing({ workflow: 워크플로, stepId: 'logic', capabilities: 역량, profiles: 프로파일 }),
  )
  assert.match(text, /^팩이 끼운 단계$/m)
  const lines = text.split('\n')
  const at = lines.findIndex((l) => l === '팩이 끼운 단계')
  assert.ok(at > 0)
  assert.equal(lines[at - 1], '')
  assert.match(lines[at + 1], /accessibility/)
  assert.doesNotMatch(text, /프로파일 삽입/)
})

// 계약 C2
test('/step 명령의 설명이 「팩이 끼운 단계」를 쓴다', () => {
  const step = TOOL_COMMANDS.find((c) => c.name === 'step')
  assert.ok(step)
  assert.ok(step.description.includes('팩이 끼운 단계'))
  assert.ok(!step.description.includes('프로파일 삽입'))
})

// expectAnyOf는 {conditions} 묶음의 배열이다 — 바깥이 OR, 안이 AND
// (workflow.schema.json). 짐작하고 썼다가 undefined=undefined가 인쇄됐다.
test('expectAnyOf를 묶음 단위로 낸다', () => {
  const wf = {
    id: 'review',
    steps: [{
      id: 'integration',
      capability: 'test-execution',
      expectAnyOf: [
        { conditions: [{ evidence: 'test.ui.result', status: 'passed', from: 'ui' }] },
        { conditions: [{ evidence: 'test.skip-justification', status: 'recorded', from: 'ui' }] },
      ],
    }],
  }
  const text = renderStepBriefing(buildStepBriefing({ workflow: wf, stepId: 'integration', capabilities: new Map() }))
  assert.match(text, /아래 묶음 중 하나/)
  assert.match(text, /test\.ui\.result = passed \(from: ui\)/)
  assert.match(text, /test\.skip-justification = recorded \(from: ui\)/)
  assert.doesNotMatch(text, /undefined/)
})

// 증거 이름이 칸보다 길면 상태가 이름에 붙어 읽히지 않았다.
test('긴 증거 이름에도 상태가 떨어져 나온다', () => {
  const wf = { id: 'w', steps: [{ id: 's', capability: 'c' }] }
  const caps = new Map([['c', { evidence: [{ kind: 'test.integration.manual-result', required: false, artifactRequired: true }] }]])
  const text = renderStepBriefing(buildStepBriefing({ workflow: wf, stepId: 's', capabilities: caps }))
  assert.match(text, /test\.integration\.manual-result {2,}선택/)
})

// 이 도구는 검증 안 된 선언을 읽는다 — 고치는 중에 부르는 것이 정상 사용이다.
// 스키마가 보장한다고 가정하면 스택 트레이스가 난다 (#92 리뷰 · ADR-0029와 같은 자리).
test('망가진 선언에도 터지지 않는다', () => {
  const wf = {
    id: 'w',
    steps: [{
      id: 's',
      capability: 'c',
      expect: [null, { status: 'x' }, { evidence: 'ok', status: 'passed' }],
      expectAnyOf: [{ conditions: [null, { evidence: 'a', status: 'b' }] }],
    }],
  }
  const caps = new Map([['c', { entrypoints: { agents: [null, { id: 'r' }] }, evidence: [null, { kind: 'k' }] }]])
  const text = renderStepBriefing(buildStepBriefing({ workflow: wf, stepId: 's', capabilities: caps }))
  assert.match(text, /agent: r/)
  assert.match(text, /expect  ok = passed/)
  assert.doesNotMatch(text, /undefined/)
})

// 브리핑이 한 겹만 봤다. 검증기는 재귀로 걷고 워크플로 참조까지 대조하므로, 중첩된
// capability를 워크플로가 가리키면 검증은 통과하는데 브리핑에서만 조용히 사라졌다
// (#92 리뷰). 이제 같은 walk를 쓴다.
test('탐색이 중첩된 선언도 찾는다', () => {
  const found = walk(
    new URL('../../capabilities', import.meta.url).pathname,
    (p) => p.endsWith('capability.yaml'),
  )
  assert.ok(found.length >= 8, `capability.yaml을 ${found.length}개만 찾았다`)
  assert.ok(found.every((p) => p.endsWith('capability.yaml')))
})

// 한 저장소가 대상마다 다른 러너 명령을 쓴다. 명령 하나만 받으면 한 대상의 통과가
// 계층 전체의 통과로 읽힌다 (ADR-0042).
test('대상별 명령을 전부 낸다', () => {
  const wf = { id: 'w', steps: [{ id: 's', capability: 'te', variant: 'e2e' }] }
  const caps = new Map([['te', { variants: { e2e: { commandKey: 'test.e2e' } } }]])
  const profiles = [
    {
      id: 'app',
      kind: 'repository',
      commands: {
        'test.e2e': {
          targets: {
            ios: { command: 'pnpm test:e2e', description: 'iOS 호스트' },
            android: { command: 'pnpm test:e2e:android', cwd: 'apps/android' },
          },
        },
      },
    },
  ]
  const b = buildStepBriefing({ workflow: wf, stepId: 's', capabilities: caps, profiles })
  assert.equal(b.command.command, null)
  assert.deepEqual(
    b.command.targets.map((t) => t.name),
    ['ios', 'android'],
  )
  const text = renderStepBriefing(b)
  assert.match(text, /ios\s+pnpm test:e2e/)
  assert.match(text, /android\s+pnpm test:e2e:android.*cwd: apps\/android/)
  assert.doesNotMatch(text, /채워지지 않았다/)
})

// 고치는 중의 프로파일을 읽는 도구다. 덜 채운 대상 하나가 브리핑 전체를 막으면 안 된다.
test('덜 채운 대상이 있어도 브리핑이 터지지 않는다', () => {
  const wf = { id: 'w', steps: [{ id: 's', capability: 'te', variant: 'e2e' }] }
  const caps = new Map([['te', { variants: { e2e: { commandKey: 'test.e2e' } } }]])
  const profiles = [
    {
      id: 'app',
      kind: 'repository',
      commands: { 'test.e2e': { command: 'pnpm test:e2e', targets: { ios: null, android: { command: 'x' } } } },
    },
  ]
  const text = renderStepBriefing(buildStepBriefing({ workflow: wf, stepId: 's', capabilities: caps, profiles }))
  assert.match(text, /pnpm test:e2e/)
  assert.match(text, /ios\s+— 명령이 채워지지 않았다/)
  assert.match(text, /android\s+x/)
})

// 어휘에 test.<layer>.human-check가 있는 계층만 humanCheck를 둘 수 있다.
test('human-check 증거가 없는 계층의 humanCheck를 검출한다', () => {
  const humanCheck = { procedure: 'docs/e2e/*.md', reason: 'x' }
  const 어휘맵 = { 'test.e2e.human-check': {} }
  const commands = { 'test.integration': { command: 'a' }, 'test.e2e': { command: 'b' } }
  const found = findTestLayerConflicts({ integration: { humanCheck }, e2e: { humanCheck } }, commands, 'repository', 어휘맵)
  assert.deepEqual(found, [{ layer: 'integration', problem: 'human-check-unsupported-layer' }])
})

// 대상만 선언해도 그 계층에는 러너가 있다.
test('대상별 명령만 있어도 러너 명령이 있는 것으로 본다', () => {
  const found = findTestLayerConflicts(
    { e2e: { humanCheck: { procedure: 'docs/e2e/*.md', reason: 'x' } } },
    { 'test.e2e': { targets: { ios: { command: 'pnpm test:e2e' } } } },
    'repository',
  )
  assert.deepEqual(found, [])
})

test('탐색이 없는 디렉터리에 터지지 않는다', () => {
  assert.deepEqual(walk('/없는경로/여기', () => true), [])
})

// 명령을 돌리는 것이 일인 단계인데 명령이 안 나왔다. 실제 소비 저장소에 돌려 보고
// 알았다 — capability에서 키를 찾고 프로파일에서 명령을 찾느라 파일 둘을 더 열었다.
test('변형이 부르는 명령을 낸다', () => {
  const wf = { id: 'w', steps: [{ id: 's', capability: 'te', variant: 'unit' }] }
  const caps = new Map([['te', { variants: { unit: { commandKey: 'test.unit' } } }]])
  const profiles = [{ id: 'blog', kind: 'repository', commands: { 'test.unit': { command: 'vitest run', cwd: 'apps/x' } } }]
  const b = buildStepBriefing({ workflow: wf, stepId: 's', capabilities: caps, profiles })
  assert.deepEqual(b.command, { key: 'test.unit', command: 'vitest run', cwd: 'apps/x', from: 'blog' })
  const text = renderStepBriefing(b)
  assert.match(text, /vitest run.*cwd: apps\/x/)
})

// "아직 안 읽었다"와 "읽었는데 그 키가 없다"는 다른 상태다. 뒤쪽은 프로파일이 잘못된
// 것이고, 실제로 blog가 test.ui를 test.component로 부르고 있었다.
test('프로파일을 읽었는데 키가 없는 것과 안 읽은 것을 가른다', () => {
  const wf = { id: 'w', steps: [{ id: 's', capability: 'te', variant: 'ui' }] }
  const caps = new Map([['te', { variants: { ui: { commandKey: 'test.ui' } } }]])
  const 없음 = buildStepBriefing({ workflow: wf, stepId: 's', capabilities: caps, profiles: [] })
  assert.equal(없음.command.sawCommands, false)
  assert.match(renderStepBriefing(없음), /--profile/)

  const 있음 = buildStepBriefing({
    workflow: wf, stepId: 's', capabilities: caps,
    profiles: [{ id: 'blog', kind: 'repository', commands: { 'test.component': { command: 'x' } } }],
  })
  assert.equal(있음.command.sawCommands, true)
  assert.match(renderStepBriefing(있음), /다른 이름으로 선언했는지/)
})

// 고른 팩이 commands: {} 를 갖고 있다. 빈 객체는 봤다고 세지 않는다.
test('빈 commands는 봤다고 세지 않는다', () => {
  const wf = { id: 'w', steps: [{ id: 's', capability: 'te', variant: 'ui' }] }
  const caps = new Map([['te', { variants: { ui: { commandKey: 'test.ui' } } }]])
  const b = buildStepBriefing({
    workflow: wf, stepId: 's', capabilities: caps, profiles: [{ id: 'frontend', commands: {} }],
  })
  assert.equal(b.command.sawCommands, false)
})

test('commandKey가 없는 변형은 명령 절이 없다', () => {
  const wf = { id: 'w', steps: [{ id: 's', capability: 'te', variant: 'x' }] }
  const caps = new Map([['te', { variants: { x: {} } }]])
  const text = renderStepBriefing(buildStepBriefing({ workflow: wf, stepId: 's', capabilities: caps }))
  assert.doesNotMatch(text, /돌릴 명령/)
})

// 테스트를 쓰는 단계는 라이브러리와 파일 규약이 필요하다. 그것도 프로파일에 있다.
test('그 계층의 라이브러리·파일 규약을 낸다', () => {
  const wf = { id: 'w', steps: [{ id: 's', capability: 'td', variant: 'unit' }] }
  const caps = new Map([['td', { variants: { unit: {} } }]])
  const profiles = [{ id: 'fe', kind: 'domain', testing: { layers: { unit: { libraries: ['vitest'], filePatterns: ['**/*.unit.test.ts'] } } } }]
  const text = renderStepBriefing(buildStepBriefing({ workflow: wf, stepId: 's', capabilities: caps, profiles }))
  assert.match(text, /라이브러리 {2}vitest/)
  assert.match(text, /\*\*\/\*\.unit\.test\.ts/)
})

// 소비 저장소가 도메인을 덮는다 — consumer-profile.md가 "같은 계층의 domain 기본값을
// 전체 대체"라고 적었다. 순서를 반대로 뒀다가 예시 저장소의 파일 패턴이 가려졌다.
test('소비 저장소 계층이 도메인을 덮는다', () => {
  const wf = { id: 'w', steps: [{ id: 's', capability: 'td', variant: 'unit' }] }
  const caps = new Map([['td', { variants: { unit: { commandKey: 'test.unit' } } }]])
  // 도메인을 **먼저** 둔다. 순서로 판정하면 여기서 도메인이 이긴다 — kind로 가르는지
  // 보는 것이 이 케이스의 내용이다 (#99 리뷰).
  const profiles = [
    { id: 'frontend', kind: 'domain', testing: { layers: { unit: { filePatterns: ['a', 'b'] } } }, commands: { 'test.unit': { command: '도메인' } } },
    { id: 'blog', kind: 'repository', testing: { layers: { unit: { filePatterns: ['a'] } } }, commands: { 'test.unit': { command: '저장소' } } },
  ]
  const b = buildStepBriefing({ workflow: wf, stepId: 's', capabilities: caps, profiles })
  assert.deepEqual(b.testLayer.filePatterns, ['a'])
  assert.equal(b.testLayer.from, 'blog')
  assert.equal(b.command.command, '저장소')
})

test('소비 저장소에 그 계층이 없으면 도메인이 남는다', () => {
  const wf = { id: 'w', steps: [{ id: 's', capability: 'td', variant: 'unit' }] }
  const caps = new Map([['td', { variants: { unit: {} } }]])
  const profiles = [
    { id: 'blog', kind: 'repository', testing: { layers: {} } },
    { id: 'frontend', kind: 'domain', testing: { layers: { unit: { libraries: ['vitest'] } } } },
  ]
  const b = buildStepBriefing({ workflow: wf, stepId: 's', capabilities: caps, profiles })
  assert.equal(b.testLayer.from, 'frontend')
})

test('수동 계층은 러너가 없다고 낸다', () => {
  const wf = { id: 'w', steps: [{ id: 's', capability: 'td', variant: 'integration' }] }
  const caps = new Map([['td', { variants: { integration: {} } }]])
  const profiles = [{ id: 'fe', kind: 'domain', testing: { layers: { integration: { manual: { document: 'x' } } } } }]
  assert.match(
    renderStepBriefing(buildStepBriefing({ workflow: wf, stepId: 's', capabilities: caps, profiles })),
    /수동 — 러너가 없다/,
  )
})

test('단계 목록을 낸다', () => {
  assert.deepEqual(stepIds(워크플로), ['spec', 'logic'])
  assert.deepEqual(stepIds(undefined), [])
})

// 커맨드가 없는 스크립트를 가리키면 부른 사람은 무엇이 틀렸는지 모른다.
test('도구 커맨드가 없는 스크립트를 가리키면 검출한다', () => {
  assert.deepEqual(
    findMissingToolScripts([{ name: 'step', script: 'npm run step -- a b' }], { validate: 'x' }),
    [{ command: 'step', script: 'step' }],
  )
})

// note가 없으면 생성된 파일에 undefined가 찍힌다. 폴백을 두면 안 찍히지만 설명 없는
// 커맨드가 조용히 남는다 — 도구는 무엇을 읽고 무엇을 안 하는지가 설명의 전부다.
test('note 없는 도구 커맨드를 검출한다', () => {
  assert.deepEqual(findToolCommandsWithoutNote([{ name: 'a' }, { name: 'b', note: '  ' }, { name: 'c', note: 'x' }]),
    ['a', 'b'])
  assert.deepEqual(findToolCommandsWithoutNote(undefined), [])
})

test('실제 도구 커맨드가 전부 note를 갖는다', () => {
  assert.deepEqual(findToolCommandsWithoutNote(TOOL_COMMANDS), [])
})

test('실제 도구 커맨드가 전부 실재하는 스크립트를 가리킨다', async () => {
  const { readFileSync } = await import('node:fs')
  const pkg = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'))
  assert.deepEqual(findMissingToolScripts(TOOL_COMMANDS, pkg.scripts), [])
})

// ── 증거 대조 (ADR-0033) ──────────────────────────────────────────────────
//
// 말과 파일을 대조할 대상이 처음 생긴다. 판정하지 않고 있는지 없는지만 말한다.

const 레코드 = (over = {}) => ({
  kind: 'test.unit.red-proof',
  status: 'confirmed',
  step: 'unit-red',
  producedBy: 'test-execution#unit',
  ...over,
})
const 기대 = { evidence: 'test.unit.red-proof', status: 'confirmed', from: 'unit-red' }

test('맞는 증거를 찾는다', () => {
  const [m] = matchExpectations([레코드({ summary: 'ok' })], [기대])
  assert.equal(m.found.summary, 'ok')
})

test('없으면 sameKind도 거짓이다', () => {
  const [m] = matchExpectations([레코드({ kind: '다른것' })], [기대])
  assert.equal(m.found, null)
  assert.equal(m.sameKind, false)
})

test('status가 다르면 kind만 있다고 말한다', () => {
  const [m] = matchExpectations([레코드({ status: 'pending' })], [기대])
  assert.equal(m.found, null)
  assert.equal(m.sameKind, true)
})

// producedBy로는 못 가린다 — test-execution#unit이 unit-red와 unit-green 둘 다다.
// step을 넣은 이유가 이것이고, 이 케이스가 그 이유를 고정한다 (ADR-0033 결정 2).
test('다른 단계의 증거로 통과하지 않는다', () => {
  const [m] = matchExpectations([레코드({ step: 'unit-green' })], [기대])
  assert.equal(m.found, null)
  assert.equal(m.sameKind, true)
})

// 정정은 덧붙인다. 같은 단계의 같은 kind는 마지막 것만 본다 (ADR-0033).
// 첫 실제 실행에서 「해당 없음」을 「해당」으로 정정했는데 두 묶음이 함께 성립한다고 나왔다.
test('같은 단계의 나중 기록이 앞 기록을 바꾼다', () => {
  const 판정 = (status, summary) => ({ kind: 'documentation-impact', status, step: 'specification', summary })
  const records = [판정('not-applicable', '처음'), 판정('required', '정정')]
  const [옛, 새] = matchExpectations(records, [
    { evidence: 'documentation-impact', status: 'not-applicable', from: 'specification' },
    { evidence: 'documentation-impact', status: 'required', from: 'specification' },
  ])
  assert.equal(옛.found, null)
  assert.equal(옛.superseded.summary, '처음')
  assert.equal(옛.sameKind, true)
  assert.equal(새.found.summary, '정정')
  assert.equal(새.superseded, null)
})
test('같은 status로 다시 적으면 마지막 것을 돌려준다', () => {
  const [m] = matchExpectations([레코드({ summary: '처음' }), 레코드({ summary: '다시' })], [기대])
  assert.equal(m.found.summary, '다시')
})
test('다른 단계의 기록은 서로를 바꾸지 않는다', () => {
  // unit-red의 failed가 unit-green의 passed를, 그 반대도 밀어내지 않는다.
  const records = [
    { kind: 'test.unit.result', status: 'failed', step: 'unit-red' },
    { kind: 'test.unit.result', status: 'passed', step: 'unit-green' },
  ]
  const [red, green, 아무] = matchExpectations(records, [
    { evidence: 'test.unit.result', status: 'failed', from: 'unit-red' },
    { evidence: 'test.unit.result', status: 'passed', from: 'unit-green' },
    { evidence: 'test.unit.result', status: 'failed' },
  ])
  assert.ok(red.found)
  assert.ok(green.found)
  // from이 없으면 단계마다 마지막 것을 본다 — unit-red의 마지막은 failed다.
  assert.equal(아무.found.step, 'unit-red')
})
test('from이 없어도 같은 단계 안에서는 나중 기록이 이긴다', () => {
  const records = [
    { kind: 'test.ui.applicability', status: 'not-applicable', step: 'specification' },
    { kind: 'test.ui.applicability', status: 'applicable', step: 'specification' },
  ]
  const [m] = matchExpectations(records, [{ evidence: 'test.ui.applicability', status: 'not-applicable' }])
  assert.equal(m.found, null)
  assert.ok(m.superseded)
})

test('from이 없으면 단계를 보지 않는다', () => {
  const [m] = matchExpectations([레코드({ step: '아무거나' })],
    [{ evidence: 'test.unit.red-proof', status: 'confirmed' }])
  assert.ok(m.found)
})

// 재시도하면 같은 단계의 레코드가 둘이 된다. 덮어쓰지 않으므로 마지막을 본다.
test('같은 단계가 여럿이면 마지막을 본다', () => {
  const [m] = matchExpectations(
    [레코드({ summary: '첫 시도' }), 레코드({ summary: '재시도' })],
    [기대],
  )
  assert.equal(m.found.summary, '재시도')
})

test('evidence 키가 있어도 없어도 읽는다', () => {
  const one = { kind: 'k', status: 's' }
  assert.deepEqual(readEvidenceRecords({ evidence: [one] }), { records: [one], malformed: 0 })
  assert.deepEqual(readEvidenceRecords([one]), { records: [one], malformed: 0 })
})

// 조용히 버리면 "증거가 없다"와 구분되지 않는다. 몇 건인지 말한다.
test('모양이 틀린 레코드를 세어 돌려준다', () => {
  const r = readEvidenceRecords({ evidence: [null, { kind: 'k' }, { kind: 'k', status: 's' }, 'x'] })
  assert.equal(r.records.length, 1)
  assert.equal(r.malformed, 3)
})

// 없는 것끼리 undefined === undefined로 맞으면 빈 레코드가 빈 기대를 채웠다고 말한다.
test('빈 기대와 빈 레코드가 서로 맞지 않는다', () => {
  assert.equal(matchExpectations([{ status: 's' }], [{ status: 's' }])[0].found, null)
  assert.equal(matchExpectations([{ kind: 'k' }], [{ evidence: 'k' }])[0].found?.kind, 'k')
  assert.equal(matchExpectations([{}], [{}])[0].found, null)
})

// expectAnyOf를 쓰는 단계가 서른이다. expect만 대조하면 그쪽은 통째로 안 보였다.
test('expectAnyOf 묶음마다 대조한다', () => {
  const wf = {
    id: 'review',
    steps: [{
      id: 'integration',
      capability: 'test-execution',
      expectAnyOf: [
        { conditions: [{ evidence: 'test.ui.result', status: 'passed', from: 'ui' }] },
        { conditions: [{ evidence: 'test.skip-justification', status: 'recorded', from: 'ui' }] },
      ],
    }],
  }
  const text = renderStepBriefing(buildStepBriefing({
    workflow: wf,
    stepId: 'integration',
    capabilities: new Map(),
    evidence: [{ kind: 'test.ui.result', status: 'passed', step: 'ui' }],
  }))
  assert.match(text, /test\.ui\.result = passed \(from: ui\)  ✓/)
  // 한 묶음이 성립했으면 나머지는 필요 없다. 경고로 표시하지 않는다 (ADR-0065).
  assert.match(text, /test\.skip-justification = recorded \(from: ui\)$/m)
  assert.match(text, /하나가 성립하면 된다 — 성립했다/)
  assert.doesNotMatch(text, /⚠/)

  // 아무 묶음도 성립하지 않으면 전부 경고다.
  const none = renderStepBriefing(buildStepBriefing({ workflow: wf, stepId: 'integration', capabilities: new Map(), evidence: [] }))
  assert.match(none, /하나가 성립하면 된다 — 아직 성립한 묶음이 없다/)
  assert.match(none, /test\.ui\.result = passed \(from: ui\)  ⚠/)
  assert.match(none, /test\.skip-justification = recorded \(from: ui\)  ⚠/)
})

// 묶음 안은 AND다. 하나라도 없으면 그 묶음은 성립하지 않는다.
test('묶음 안의 조건 하나가 없으면 묶음이 성립하지 않는다', () => {
  const wf = {
    id: 'w',
    steps: [{
      id: 's',
      capability: 'c',
      expectAnyOf: [{ conditions: [{ evidence: 'a', status: 'ok' }, { evidence: 'b', status: 'ok' }] }],
    }],
  }
  const text = renderStepBriefing(buildStepBriefing({
    workflow: wf, stepId: 's', capabilities: new Map(),
    evidence: [{ kind: 'a', status: 'ok' }],
  }))
  assert.match(text, /⚠/)
})

test('증거를 안 넘기면 대조 표시가 없다', () => {
  const wf = { id: 'w', steps: [{ id: 's', capability: 'c', expect: [{ evidence: 'a', status: 'ok' }] }] }
  const text = renderStepBriefing(buildStepBriefing({ workflow: wf, stepId: 's', capabilities: new Map() }))
  assert.doesNotMatch(text, /✓|⚠/)
})

test('증거 파일이 비어도 터지지 않는다', () => {
  assert.deepEqual(readEvidenceRecords(undefined), { records: [], malformed: 0 })
  assert.deepEqual(matchExpectations(undefined, [기대])[0].found, null)
  assert.deepEqual(matchExpectations([], undefined), [])
})

// ── 리뷰 미응답 (ADR-0034) ────────────────────────────────────────────────
//
// 이 세션이 리뷰 세 건을 놓쳤다. 늦게 온 것이 아니라 머지 28분 전에 도착해 있었고
// 안 돌아봤다. 사람이 기억하는 것으로 고치면 같은 실패가 또 난다.

const 봇글 = (id, bot = 'reviewer[bot]', over = {}) =>
  ({ id, in_reply_to_id: null, user: { login: bot }, path: 'a.mjs', line: 1, ...over })
const 답글 = (id, root, login) => ({ id, in_reply_to_id: root, user: { login } })

test('답한 지적은 세지 않는다', () => {
  assert.deepEqual(
    findUnansweredReviews([봇글(1), 답글(2, 1, 'sehyun0518')]),
    [],
  )
})

test('답 없는 봇 지적을 낸다', () => {
  const found = findUnansweredReviews([봇글(1), 봇글(2)])
  assert.deepEqual(found.map((f) => f.id), [1, 2])
})

// 봇이 내 답글에 다시 답한다. 그것은 내가 답한 증거가 아니다.
test('봇이 봇에게 단 답글은 응답으로 세지 않는다', () => {
  assert.deepEqual(
    findUnansweredReviews([봇글(1), 답글(2, 1, 'reviewer[bot]')]).map((f) => f.id),
    [1],
  )
})

test('사람이 연 스레드는 대상이 아니다', () => {
  assert.deepEqual(findUnansweredReviews([봇글(1, 'sehyun0518')]), [])
})

test('코멘트가 없어도 터지지 않는다', () => {
  assert.deepEqual(findUnansweredReviews(undefined), [])
  assert.deepEqual(findUnansweredReviews([null, undefined]), [])
})

// "지적 없음"과 "아직 안 봤다"는 다르다. 인라인만 세면 둘이 같아 보이고, 아무도 안 본
// PR이 깨끗하다고 보고된다 — 이 도구를 처음 돌렸을 때 실제로 그랬다.
test('리뷰를 낸 쪽을 낸다', () => {
  assert.deepEqual(
    reviewers([{ author: { login: 'reviewer' } }, { author: { login: 'sehyun0518' } },
      { author: { login: 'reviewer' } }]),
    ['reviewer', 'sehyun0518'],
  )
})

test('아무도 안 봤으면 빈 목록이다', () => {
  assert.deepEqual(reviewers([]), [])
  assert.deepEqual(reviewers(undefined), [])
  assert.deepEqual(reviewers([null, { author: null }]), [])
})

test('진행 중인 체크를 낸다', () => {
  assert.deepEqual(
    findPendingChecks([
      { name: 'check', bucket: 'pass' },
      { name: 'review-bot', bucket: 'pending' },
      { name: 'x', state: 'IN_PROGRESS' },
      { name: 'y' },
    ]),
    ['review-bot', 'x', 'y'],
  )
})

test('체크가 없어도 터지지 않는다', () => {
  assert.deepEqual(findPendingChecks(undefined), [])
})

// ── 문서 절 참조 (ADR-0034) ──────────────────────────────────────────────
//
// `docs/operations.md §2.8`이라고 적었는데 그 절이 없었다. 읽는 사람은 문서가 낡은
// 것인지 참조가 틀린 것인지 모른다.

test('절 번호를 뽑는다', () => {
  const md = '## 2. 관리\n\n### 2.6.1 머지하기 전에\n\n#### 등급\n\n## 3. 실수\n'
  assert.deepEqual([...sectionNumbers(md)].sort(), ['2', '2.6.1', '3'])
})

test('없는 절을 가리키면 검출한다', () => {
  const docs = new Map([['docs/operations.md', '## 2. 관리\n\n### 2.6.1 x\n']])
  assert.deepEqual(
    findBrokenSectionRefs([{ path: 'a.mjs', text: '(`docs/operations.md` §2.8)' }], docs),
    [{ source: 'a.mjs', target: 'docs/operations.md', section: '2.8' }],
  )
})

test('있는 절은 통과한다', () => {
  const docs = new Map([['docs/operations.md', '### 2.6.1 x\n']])
  assert.deepEqual(findBrokenSectionRefs([{ path: 'a.mjs', text: '`docs/operations.md` §2.6.1' }], docs), [])
})

// 파일을 명시하지 않은 참조는 어느 문서인지 기계가 모른다. 넓게 잡으면 정상 참조를
// 틀렸다고 말한다 — 실제로 어휘 §5·§6 같은 것이 넷 있었다.
test('파일을 명시하지 않은 참조는 보지 않는다', () => {
  const docs = new Map([['docs/operations.md', '## 1. x\n']])
  assert.deepEqual(findBrokenSectionRefs([{ path: 'a.md', text: '어휘 §5의 예시가' }], docs), [])
})

// 없는 문서는 다른 축이다. 함께 보면 "문서가 아직 없다"와 "절이 없다"가 같은 말이 된다.
test('없는 문서를 가리키는 것은 보지 않는다', () => {
  assert.deepEqual(findBrokenSectionRefs([{ path: 'a.md', text: '`docs/없다.md` §1' }], new Map()), [])
})

test('입력이 없어도 터지지 않는다', () => {
  assert.deepEqual(findBrokenSectionRefs(undefined, undefined), [])
  assert.deepEqual([...sectionNumbers(undefined)], [])
})

// ── 훅 이벤트 (ADR-0036) ──────────────────────────────────────────────────
//
// 훅은 마크다운이고 이벤트를 산문으로 적는다. `before-없는것`이라고 바꿔도 검증이
// 통과했다. 이름이 틀리면 실행 주체가 생겨도 영영 안 불리는데, 문서는 blocking이라
// 적혀 있어 읽는 사람은 막힌다고 믿는다.

const 이벤트목록 = ['before-capability', 'after-capability', 'before-tool', 'after-tool', 'on-evidence', 'on-failure']

test('훅 문서에서 이벤트를 뽑는다', () => {
  assert.equal(hookEventOf('# Hook\n\n- 이벤트: `before-tool`\n- blocking: 예.\n'), 'before-tool')
  assert.equal(hookEventOf('# Hook\n\n- blocking: 예.\n'), null)
  assert.equal(hookEventOf(undefined), null)
})

test('없는 이벤트를 선언하면 검출한다', () => {
  assert.deepEqual(
    findUnknownHookEvents([{ path: 'a.md', text: '- 이벤트: `before-없는것`' }], 이벤트목록),
    [{ hook: 'a.md', event: 'before-없는것' }],
  )
})

// 언제 도는지 안 적힌 훅은 실행 주체가 생겨도 붙일 자리가 없다.
test('이벤트를 아예 안 적어도 검출한다', () => {
  assert.deepEqual(
    findUnknownHookEvents([{ path: 'a.md', text: '# Hook\n\n- blocking: 예.' }], 이벤트목록),
    [{ hook: 'a.md', event: null }],
  )
})

test('있는 이벤트는 통과한다', () => {
  assert.deepEqual(findUnknownHookEvents([{ path: 'a.md', text: '- 이벤트: `on-evidence`' }], 이벤트목록), [])
})

// 목록은 policy.schema.json이 갖는다. 여기 옮겨 적지 않는다.
test('이벤트 목록을 정책 스키마에서 뽑는다', () => {
  const schema = { x: { properties: { event: { enum: 이벤트목록 } } } }
  assert.deepEqual(knownHookEvents(schema), 이벤트목록)
  assert.deepEqual(knownHookEvents(undefined), [])
})

// p.includes('/hooks/')로 썼더니 Windows의 \hooks\에서 아무것도 안 걸렸다. 실패가
// 아니라 검사가 조용히 꺼진다 — 이 저장소가 반복해 싸운 모양이다 (#49 · #97 리뷰).
test('경로 구분자와 무관하게 훅 문서를 가린다', () => {
  assert.equal(isHookDoc('a/hooks/x.md'), true)
  assert.equal(isHookDoc('a\\hooks\\x.md'), true)
  assert.equal(isHookDoc('hooks/x.md'), true) // 맨 앞에 와도 훅이다
  assert.equal(isHookDoc('a/x.md'), false)
  assert.equal(isHookDoc('a/hooks/x.txt'), false)
  // 작업 공간 경로에 hooks가 끼면 그 아래 전부가 훅으로 걸렸다 (#98 리뷰).
  assert.equal(isHookDoc('/Users/x/hooks/repo/docs/foo.md'), false)
  assert.equal(isHookDoc('C:\\\\u\\\\hooks\\\\repo\\\\docs\\\\foo.md'), false)
  // 저장소가 hooks라는 이름의 경로 아래 클론돼도 그 안의 다른 .md는 훅이 아니다.
  assert.equal(isHookDoc('/home/u/hooks/proj/capabilities/c/agents/x.md'), false)
  assert.equal(isHookDoc('/home/u/hooks/proj/capabilities/c/hooks/x.md'), true)
  assert.equal(isHookDoc(undefined), false)
})

// hooks/ 안에 설명 문서를 두면 이벤트가 없다고 걸린다. 지금은 없지만 자연스러운 자리다.
test('hooks 안의 README는 훅이 아니다', () => {
  assert.equal(isHookDoc('a/hooks/README.md'), false)
  assert.equal(isHookDoc('a/hooks/readme.md'), false)
  assert.equal(isHookDoc('a\\hooks\\README.md'), false)
})

test('실제 훅 문서가 전부 실재하는 이벤트를 쓴다', async () => {
  const { readFileSync, readdirSync } = await import('node:fs')
  const base = new URL('../../capabilities/', import.meta.url)
  const docs = []
  for (const dir of readdirSync(base)) {
    let files = []
    try { files = readdirSync(new URL(`${dir}/hooks/`, base)) } catch { continue }
    for (const f of files.filter((n) => isHookDoc(`hooks/${n}`))) {
      docs.push({ path: `${dir}/hooks/${f}`, text: readFileSync(new URL(`${dir}/hooks/${f}`, base), 'utf8') })
    }
  }
  assert.ok(docs.length >= 4, `훅 문서를 ${docs.length}개만 찾았다`)
  // 목록을 여기 적지 않는다. 스키마가 단일 출처이고, 위 픽스처와 달리 이 케이스는
  // 실제 상태를 본다 — 하드코딩하면 스키마가 늘 때 이 테스트만 낡는다 (#97 리뷰).
  const schema = JSON.parse(
    readFileSync(new URL('../../packages/policy-contracts/policy.schema.json', import.meta.url), 'utf8'),
  )
  const events = knownHookEvents(schema)
  assert.ok(events.length > 0, '스키마에서 이벤트를 못 읽었다')
  assert.deepEqual(findUnknownHookEvents(docs, events), [])
})

// ── 계층 추천 (ADR-0037) ──────────────────────────────────────────────────
//
// blog가 명령 넷을 선언하고 testing.layers는 하나도 안 적었다. 아무도 아무 말을
// 안 했다 — 테스트를 쓰는 단계가 vitest인지 jest인지 모르는 상태다.
//
// 막지 않는다. 저장소가 자기 도구를 고르는 자리이고, 하네스가 라이브러리를 아는
// 순간 도메인 무관이 무너진다.

const 소비 = (over = {}) => ({ id: 'blog', kind: 'repository', commands: { 'test.unit': { command: 'x' } }, ...over })
const 도메인 = (layers) => ({ id: 'frontend', kind: 'domain', testing: { layers } })

test('명령 키에서 계층 이름을 뽑는다', () => {
  assert.deepEqual(
    testLayersInCommands({ 'test.unit': {}, 'test.e2e': {}, preflight: {}, 'lint': {} }),
    ['unit', 'e2e'],
  )
  assert.deepEqual(testLayersInCommands(undefined), [])
})

test('계층 선언이 없으면 도메인의 것을 제안한다', () => {
  const advice = findLayerAdvice(소비(), [도메인({ unit: { libraries: ['vitest'] } })])
  assert.deepEqual(advice, [{ layer: 'unit', suggestions: [{ from: 'frontend', libraries: ['vitest'], filePatterns: [] }] }])
})

test('저장소가 적었으면 조언하지 않는다', () => {
  const advice = findLayerAdvice(
    소비({ testing: { layers: { unit: { libraries: ['jest'] } } } }),
    [도메인({ unit: { libraries: ['vitest'] } })],
  )
  assert.deepEqual(advice, [])
})

// 도메인이 그 계층을 모르면 지어내지 않는다. 이름이 틀린 계층이 여기로 온다.
test('도메인에도 없으면 제안 없이 빠졌다는 것만 말한다', () => {
  const advice = findLayerAdvice(소비(), [도메인({ ui: { libraries: ['x'] } })])
  assert.deepEqual(advice, [{ layer: 'unit', suggestions: [] }])
  assert.match(renderLayerAdvice(advice)[0], /제안할 것이 없다/)
})

// 어느 도메인인지 하네스가 정하지 않는다. 소비 프로파일에 도메인을 가리키는 자리가
// 없고, 단정하면 그것이 곧 도메인을 아는 것이다.
test('도메인이 여럿이면 전부 출처와 함께 낸다', () => {
  const advice = findLayerAdvice(소비(), [
    도메인({ unit: { libraries: ['vitest'] } }),
    { id: 'backend', kind: 'domain', testing: { layers: { unit: { libraries: ['jest'] } } } },
  ])
  assert.deepEqual(advice[0].suggestions.map((s) => s.from), ['frontend', 'backend'])
})

// 자기 자신을 id로 거르는 가드를 뒀다가 뺐다. consumer는 repository이고 후보는
// domain이라 같을 수 없는데, id로 걸면 두 프로파일이 같은 id를 쓸 때 멀쩡한 제안이
// 사라진다 — 없는 위험을 막으려다 있는 것을 막는다 (#99 리뷰).
test('id가 같아도 도메인 제안은 살아 있다', () => {
  const advice = findLayerAdvice(
    { id: '같은이름', kind: 'repository', commands: { 'test.unit': { command: 'x' } } },
    [{ id: '같은이름', kind: 'domain', testing: { layers: { unit: { libraries: ['vitest'] } } } }],
  )
  assert.deepEqual(advice[0].suggestions.map((x) => x.from), ['같은이름'])
})

test('suggestions가 없어도 렌더가 터지지 않는다', () => {
  assert.deepEqual(renderLayerAdvice([{ layer: 'unit' }]), [
    'testing.layers.unit가 없다. 팩 목록에도 그 계층이 없어 제안할 것이 없다.',
  ])
  assert.deepEqual(renderLayerAdvice(undefined), [])
})

test('kind가 repository가 아니면 대상이 아니다', () => {
  assert.deepEqual(findLayerAdvice(도메인({ unit: {} }), []), [])
  assert.deepEqual(findLayerAdvice(undefined, []), [])
})

// 수동 계층은 러너가 없는 것이 선언의 내용이라 라이브러리를 제안하지 않는다.
test('수동 계층은 제안하지 않는다', () => {
  const advice = findLayerAdvice(소비(), [도메인({ unit: { manual: { document: 'x' } } })])
  assert.deepEqual(advice, [{ layer: 'unit', suggestions: [] }])
})

// ── 계층 해당 여부 (ADR-0038) ─────────────────────────────────────────────
//
// 계층은 전부 필수다. 건너뛰는 것이 아니라 해당되지 않을 때 넘어간다. 판정은 실행자가
// 아니라 계약 고정 단계가 한다 — 스스로 선언하면 그 판정을 검증할 근거가 사라진다.
//
// 전에는 skippable이 단계마다 있었다. 설계가 "UI가 있다"고 해도 실행자가 사유 한 줄로
// 통째로 건너뛸 수 있었고, 둘이 어긋나도 아무도 몰랐다.

const 탈출 = (layer) => ({
  conditions: [{ evidence: `test.${layer}.applicability`, status: 'not-applicable', from: 'specification' }],
})

test('계층 단계를 id로 가린다', () => {
  assert.equal(layerOfStep('ui-scaffold'), 'ui')
  // review.yaml의 단계는 하이픈 없이 계층 이름 그 자체다. 접두사만 봤더니 그 흐름이
  // 통째로 검사에서 빠졌다 — 실패가 아니라 검사가 조용히 꺼졌다 (#100 리뷰).
  assert.equal(layerOfStep('ui'), 'ui')
  assert.equal(layerOfStep('integration'), 'integration')
  assert.equal(layerOfStep('e2e'), 'e2e')
  assert.equal(layerOfStep('integration-design'), 'integration')
  assert.equal(layerOfStep('e2e-red'), 'e2e')
  assert.equal(layerOfStep('unit-red'), null)
  assert.equal(layerOfStep('review'), null)
  assert.equal(layerOfStep(undefined), null)
})

test('탈출구가 있으면 통과한다', () => {
  assert.deepEqual(findLayerStepsWithoutEscape([{ id: 'ui-red', expectAnyOf: [탈출('ui')] }]), [])
})

test('탈출구가 없으면 검출한다', () => {
  assert.deepEqual(
    findLayerStepsWithoutEscape([{ id: 'ui-red', expect: [{ evidence: 'x', status: 'y' }] }]),
    [{ step: 'ui-red', layer: 'ui' }],
  )
})

// 다른 계층의 판정으로는 넘어갈 수 없다.
test('다른 계층의 탈출구는 세지 않는다', () => {
  assert.deepEqual(
    findLayerStepsWithoutEscape([{ id: 'e2e-red', expectAnyOf: [탈출('ui')] }]),
    [{ step: 'e2e-red', layer: 'e2e' }],
  )
})

test('unit 단계는 탈출구를 요구하지 않는다', () => {
  assert.deepEqual(findLayerStepsWithoutEscape([{ id: 'unit-red', expect: [] }]), [])
})

test('판정을 내는 단계가 흐름 안에 있어야 한다', () => {
  const steps = [
    { id: 'specification', capability: 'specification' },
    { id: 'ui-red', expectAnyOf: [탈출('ui')] },
  ]
  const 있음 = new Map([['specification', { evidence: [{ kind: 'test.ui.applicability' }] }]])
  assert.deepEqual(findUnproducedVerdicts(steps, 있음), [])
  const 없음 = new Map([['specification', { evidence: [] }]])
  assert.deepEqual(findUnproducedVerdicts(steps, 없음), ['test.ui.applicability (from specification)'])
})

// review는 앞선 실행의 판정을 받는다. from이 없으면 흐름 밖이라는 뜻이다 (ADR-0014).
test('from이 없으면 흐름 밖 판정이라 보지 않는다', () => {
  const steps = [{ id: 'ui', expectAnyOf: [{ conditions: [{ evidence: 'test.ui.applicability', status: 'not-applicable' }] }] }]
  assert.deepEqual(findUnproducedVerdicts(steps, new Map()), [])
})

// 검사가 실제로 review.yaml을 보는지 — 세 단계가 전부 탈출구를 갖는지 확인한다.
test('실제 review 흐름의 계층 단계가 전부 탈출구를 갖는다', async () => {
  const { readFileSync } = await import('node:fs')
  const { parse } = await import('yaml')
  const wf = parse(readFileSync(new URL('../../workflows/review.yaml', import.meta.url), 'utf8'))
  const layered = (wf.steps ?? []).filter((s) => layerOfStep(s.id))
  assert.equal(layered.length, 3, `계층 단계를 ${layered.length}개만 찾았다`)
  assert.deepEqual(findLayerStepsWithoutEscape(wf.steps), [])
})

test('입력이 없어도 터지지 않는다', () => {
  assert.deepEqual(findLayerStepsWithoutEscape(undefined), [])
  assert.deepEqual(findUnproducedVerdicts(undefined, undefined), [])
})

// ── 설정 뼈대 (ADR-0039) ─────────────────────────────────────────────────
//
// 탐지하지 않는다. package.json을 읽어 라이브러리를 알아내면 하네스가 생태계를 아는
// 것이 되고, ADR-0026이 그은 선을 넘는다. 채울 것을 선언에서 유도해 보여줄 뿐이다.

test('뼈대가 최소 유효 프로파일이다', () => {
  const text = skeleton({ id: 'my-repo', namespace: 'myrepo', commandKeys: ['test.unit'], conventionKeys: ['preflight'] })
  for (const required of ['schemaVersion: 1', 'id: my-repo', 'kind: repository', 'namespace: myrepo']) {
    assert.ok(text.includes(required), `뼈대에 ${required}가 없다`)
  }
})

// 코어가 찾는 키를 여기 적지 않는다. 선언에서 받아 옮길 뿐이다.
test('뼈대가 받은 키를 그대로 보여준다', () => {
  const text = skeleton({ id: 'r', namespace: 'r', commandKeys: ['test.unit', 'test.ui'], conventionKeys: ['preflight'] })
  assert.match(text, /#   test\.unit/)
  assert.match(text, /#   test\.ui/)
  assert.match(text, /#   preflight/)
})

// 실제 저장소가 파일 복사본이었다 — 인덱스는 gitlink인데 .git이 없었다.
test('서브모듈이 파일 복사본이면 짚는다', () => {
  assert.match(submoduleProblem({ gitlink: true, dotGit: false }), /파일 복사본/)
})

test('인덱스에 없는 git 저장소는 중첩이다', () => {
  assert.match(submoduleProblem({ gitlink: false, dotGit: true }), /중첩/)
})

// 제대로 붙은 것은 둘 다 참일 때뿐이다. 처음에 둘 다 거짓인 것을 정상으로 뒀는데,
// 그것도 파일 복사본이다 — 인덱스에도 없고 저장소도 아닌 디렉터리가 거기 있다는
// 뜻이다. 케이스가 그 버그를 고정하고 있었다 (#101 리뷰).
test('제대로 붙었으면 아무 말 안 한다', () => {
  assert.equal(submoduleProblem({ gitlink: true, dotGit: true }), null)
})

test('인덱스에도 없고 .git도 없으면 파일 복사본이다', () => {
  assert.match(submoduleProblem({ gitlink: false, dotGit: false }), /파일 복사본/)
})

test('아직 안 채운 키를 낸다', () => {
  const left = whatIsLeft(
    { commands: { 'test.unit': { command: 'x' } } },
    ['test.unit', 'test.ui'],
    ['preflight'],
  )
  assert.deepEqual(left.missing, ['test.ui'])
  assert.deepEqual(left.conventionsMissing, ['preflight'])
})

test('프로파일이 비어도 터지지 않는다', () => {
  assert.deepEqual(whatIsLeft(undefined, ['test.unit'], []).missing, ['test.unit'])
  assert.deepEqual(whatIsLeft({}, undefined, undefined), { missing: [], conventionsMissing: [] })
})


// ── 소비 저장소 미러 (ADR-0040) ─────────────────────────────────────────

test('지난번에 놓았는데 이번에 안 낸 것만 지운다', () => {
  const stale = findStaleMirrorFiles(
    ['.claude/agents/spec.md'],
    { files: ['.claude/agents/spec.md', '.claude/agents/gone.md'] },
  )
  assert.deepEqual(stale, ['.claude/agents/gone.md'])
})

test('매니페스트가 없으면 아무것도 지우지 않는다', () => {
  // 처음 내는 저장소다. 여기서 present를 지우기 시작하면 남의 것을 지운다.
  assert.deepEqual(findStaleMirrorFiles(['.claude/agents/spec.md'], {}), [])
  assert.deepEqual(findStaleMirrorFiles(['.claude/agents/spec.md'], undefined), [])
})

test('저장소가 자기 것으로 둔 파일은 지우지 않고 말만 한다', () => {
  const unmanaged = findUnmanagedFiles(
    ['.claude/agents/spec.md', '.claude/agents/mine.md'],
    ['.claude/agents/spec.md'],
    {},
  )
  assert.deepEqual(unmanaged, ['.claude/agents/mine.md'])
})

test('지난번 매니페스트에 있으면 관리하지 않는 것이 아니다', () => {
  // 이번에 안 냈어도 우리가 놓은 것이다. stale 쪽이 가져간다 — 양쪽에 걸리면 안 된다.
  const previous = { files: ['.claude/agents/gone.md'] }
  assert.deepEqual(findUnmanagedFiles(['.claude/agents/gone.md'], [], previous), [])
  assert.deepEqual(findStaleMirrorFiles([], previous), ['.claude/agents/gone.md'])
})

test('매니페스트는 어느 판이 냈는지와 정렬된 목록을 담는다', () => {
  const manifest = buildManifest({ version: '0.3.0', files: ['b.md', 'a.md'] })
  assert.equal(manifest.harness, '0.3.0')
  assert.deepEqual(manifest.files, ['a.md', 'b.md'])
  assert.match(manifest.$comment, /직접 고치지 않는다/)
})

test('매니페스트 자리는 프로파일 옆이다', () => {
  // init이 쓰는 .agent-harness/ 와 같은 디렉터리여야 소비 저장소가 한 곳만 본다.
  assert.equal(MANIFEST_PATH, '.agent-harness/generated.json')
})

test('매니페스트 경로는 플랫폼과 무관하게 슬래시다', () => {
  // 매니페스트가 저장소에 커밋되어 플랫폼을 건너다닌다. Windows에서 낸 것을
  // macOS에서 읽으면 겹치는 경로가 없고 지난번 것 **전부**가 지울 대상이 된다.
  assert.equal(toPosix('.claude\\agents\\spec.md'), '.claude/agents/spec.md')
  assert.equal(toPosix('.claude/agents/spec.md'), '.claude/agents/spec.md')
})

test('Windows에서 낸 매니페스트를 POSIX에서 읽어도 지울 것이 없다', () => {
  const previous = { files: ['.claude\\agents\\spec.md'] }
  assert.deepEqual(findStaleMirrorFiles(['.claude/agents/spec.md'], previous), [])
  assert.deepEqual(findUnmanagedFiles(['.claude/agents/spec.md'], [], previous), [])
})

test('매니페스트를 손으로 고쳐 files가 배열이 아니면 없는 것으로 본다', () => {
  // 문자열이면 스프레드가 글자로 쪼개지고 숫자면 터진다. 둘 다 소비 저장소에서 난다.
  for (const broken of ['a.md', 42, null, { a: 1 }]) {
    assert.deepEqual(findStaleMirrorFiles(['x.md'], { files: broken }), [])
    assert.deepEqual(findUnmanagedFiles(['y.md'], [], { files: broken }), ['y.md'])
  }
})

test('매니페스트에 적히는 경로도 슬래시로 고른다', () => {
  assert.deepEqual(buildManifest({ version: '0.3.0', files: ['a\\b.md'] }).files, ['a/b.md'])
})

test('매니페스트가 저장소 밖을 가리키면 지울 대상에서 뺀다', () => {
  // 매니페스트는 소비 저장소 안의 데이터 파일이다. ../ 가 들어가면
  // join(INTO, rel) 이 밖을 가리키고 rmSync 가 남의 파일을 지운다 (#102 리뷰).
  const previous = { files: ['.claude/agents/gone.md', '../victim.txt', '/etc/passwd'] }
  assert.deepEqual(findStaleMirrorFiles([], previous, '/repo'), ['.claude/agents/gone.md'])
})

test('base를 안 주면 거르지 않는다', () => {
  // 하네스 자기 미러에는 소비 저장소 개념이 없다. 인자를 선택으로 두되
  // 안 주면 전과 같이 동작해야 한다.
  assert.deepEqual(findStaleMirrorFiles([], { files: ['../x.md'] }), ['../x.md'])
})

test('담김 판정은 이름이 겹치는 형제 디렉터리에 속지 않는다', () => {
  assert.equal(escapesBase('/repo', '.claude/a.md'), false)
  assert.equal(escapesBase('/repo', '.'), false)
  assert.equal(escapesBase('/repo', '../repo-evil/a.md'), true)
  assert.equal(escapesBase('/repo', '../victim.txt'), true)
  assert.equal(escapesBase('/repo', '/etc/passwd'), true)
  assert.equal(escapesBase('/repo', 'a/../../b.md'), true)
})

test('디렉터리 이름을 스키마가 받는 식별자로 바꾼다', () => {
  // id와 namespace가 같은 패턴을 요구한다 — ^[a-z][a-z0-9-]*$
  assert.equal(slug('myapp'), 'myapp')
  assert.equal(slug('MyApp'), 'myapp')
  assert.equal(slug('my_app'), 'my-app')
  assert.equal(slug('my.app.v2'), 'my-app-v2')
  assert.equal(slug('블로그'), 'repo')
})

test('숫자나 기호로 시작해도 패턴을 지킨다', () => {
  // ^[a-z] 다. 소문자화만으로는 부족하다 — 실제로 첫 검증에서 걸렸다.
  assert.equal(slug('2048'), 'repo-2048')
  assert.equal(slug('-app-'), 'app')
  assert.equal(slug('_hidden'), 'hidden')
  assert.equal(slug(''), 'repo')
  assert.equal(slug(undefined), 'repo')
})

test('슬러그는 스키마 패턴을 실제로 통과한다', () => {
  const pattern = /^[a-z][a-z0-9-]*$/
  for (const name of ['MyApp', 'my_app', '2048', '블로그', '--x--', 'a.b.c', '']) {
    assert.match(slug(name), pattern, `${name} 를 바꾼 값이 패턴을 어긴다`)
  }
})

test('YAML이 문자열로 안 읽는 값은 따옴표로 감싼다', () => {
  // true · false · null 은 슬러그 패턴을 통과하지만 따옴표 없이 적으면
  // 파서가 불리언과 null 로 바꾼다. 그러면 id 가 문자열이 아니게 된다.
  assert.equal(yamlScalar('true'), '"true"')
  assert.equal(yamlScalar('null'), '"null"')
  assert.equal(yamlScalar('False'), '"False"')
  assert.equal(yamlScalar('myapp'), 'myapp')
  assert.equal(yamlScalar('truely'), 'truely')
})

test('저장소 이름이 null이어도 프로파일의 id가 문자열이다', () => {
  const doc = parseYaml(skeleton({ id: slug('null'), namespace: slug('null'), commandKeys: [], conventionKeys: [] }))
  assert.equal(typeof doc.id, 'string')
  assert.equal(typeof doc.namespace, 'string')
  assert.equal(doc.id, 'null')
})

// ── 도구 커맨드의 실행 위치 (#106) ──────────────────────────────────────

test('소비 저장소로 낼 때 하네스 경로를 배치에서 유도한다', () => {
  // 배치를 하드코딩하지 않는다. 안에 넣는 것도 나란히 두는 것도 정당하다 (ADR-0020).
  const rel = (from, to) => require_relative(from, to)
  assert.equal(harnessPathFrom('/repo', '/repo/.agent-harness/harness', rel), '.agent-harness/harness')
  assert.equal(harnessPathFrom('/repo', '/side/agent', rel), '../side/agent')
})

test('하네스 자기 미러에는 경로가 없다', () => {
  const rel = (from, to) => require_relative(from, to)
  assert.equal(harnessPathFrom(null, '/repo', rel), null)
  assert.equal(harnessPathFrom('/repo', '/repo', rel), '.')
})

test('소비 저장소용 도구 커맨드는 어디서 칠지 말한다', () => {
  // npm 스크립트는 하네스의 package.json 에 있다. 소비 저장소에서 그대로 치면
  // Missing script: "step" 이다 — 실제로 그랬다.
  const command = { name: 'step', script: 'npm run step -- <workflow> <step>' }
  const rendered = toolScript(command, '.agent-harness/harness')
  assert.match(rendered, /^cd \.agent-harness\/harness/)
  assert.match(rendered, /npm run step/)
})

test('하네스 자기 미러에는 cd를 붙이지 않는다', () => {
  // 이미 거기 서 있다. 붙이면 자기 자신으로 cd 하라는 말이 된다.
  const command = { name: 'step', script: 'npm run step -- <workflow> <step>' }
  assert.equal(toolScript(command, null), command.script)
  assert.equal(toolScript(command, '.'), command.script)
})

test('붙여 넣어 쓰는 줄은 공백이 든 경로를 한 인자로 남긴다', () => {
  // init 이 찍는 경로에서 처음 났고 도구 커맨드의 cd 줄에서 똑같이 다시 났다.
  // 해법을 한 파일 안에만 두었기 때문이다 (#102 · #106).
  assert.equal(shellArg('/a/b-c.d'), '/a/b-c.d')
  assert.equal(shellArg('../my harness/agent'), "'../my harness/agent'")
  assert.equal(shellArg("it's"), "'it'\\''s'")
  assert.equal(shellArg(''), "''")
})

test('공백이 든 하네스 경로도 cd 한 줄로 남는다', () => {
  const rendered = toolScript({ name: 'step', script: 'npm run step' }, '../my harness/agent')
  assert.match(rendered, /^cd '\.\.\/my harness\/agent'/)
})

test('cd 뒤의 인자는 하네스에서 본 경로로 바뀐다', () => {
  // 도구가 인자를 현재 위치에서 푼다. 읽는 사람이 알던 .agent-harness/profile.yaml 을
  // 그대로 쓰면 하네스 안을 가리킨다 (#106 리뷰).
  const step = { name: 'step', script: 'npm run step -- <workflow> <step> [--profile <경로>] [--run <runId>]' }
  const out = toolScript(step, '.agent-harness/harness')
  assert.match(out, /--profile \.\.\/\.\.\/\.agent-harness\/profile\.yaml/)
  const init = { name: 'init', script: 'npm run init -- <소비저장소 경로>' }
  assert.match(toolScript(init, '.agent-harness/harness'), /npm run init -- \.\.\/\.\./)
})

test('하네스가 저장소 밖이면 되돌아갈 길을 못 만든다', () => {
  // ../side/agent 를 뒤집으려면 소비 저장소의 이름을 알아야 하는데 여기 없다.
  // 지어내지 않고 절대 경로를 쓰라고 남긴다.
  assert.equal(backTo('../side/agent'), '<소비저장소 절대경로>')
  assert.equal(backTo('.agent-harness/harness'), '../..')
  assert.equal(backTo('harness'), '..')
})

test('하네스 경로도 플랫폼과 무관하게 슬래시다', () => {
  // 문서로 나가는 줄이다. 백슬래시는 셸에서 안 먹는다.
  const winRelative = () => '.agent-harness\\harness'
  assert.equal(harnessPathFrom('/r', '/r/.agent-harness/harness', winRelative), '.agent-harness/harness')
})

// ---------------------------------------------------------------- 증거 레코드의 모양 (ADR-0044)
// 필드 이름 하나가 달라 한 달 치 실행 34건의 대조가 0건이었다. 레코드는 118건 남겼는데
// 단계를 step이 아니라 from에 적었다. 건수만 세면 "증거가 없다"와 구분되지 않는다.
const 증거어휘 = {
  'test.unit.result': { statuses: ['passed', 'failed', 'errored'] },
  'changed-files': { statuses: ['recorded'] },
}
const lintRecords = (records) => lintEvidenceRecords(records, { evidenceVocabulary: 증거어휘, stepIds: ['unit-red', 'unit-green'] })

test('모양이 맞는 레코드에는 지적이 없다', () => {
  assert.deepEqual(lintRecords([{ kind: 'test.unit.result', status: 'passed', step: 'unit-green' }]), [])
  assert.deepEqual(lintRecords({ evidence: [{ kind: 'changed-files', status: 'recorded', step: 'unit-red' }] }), [])
})

test('단계를 from에 적은 레코드를 짚는다', () => {
  const found = lintRecords([{ kind: 'test.unit.result', status: 'passed', from: 'unit-green' }])
  assert.deepEqual(found, [{ index: 1, problem: 'from-instead-of-step', detail: 'unit-green' }])
  assert.match(describeEvidenceProblem(found[0]), /step 대신 from/)
})

test('없는 필드 · 없는 단계 · 어휘 밖 kind · 허용되지 않는 status를 가른다', () => {
  const found = lintRecords([
    { status: 'passed', step: 'unit-green' },
    { kind: 'test.unit.result', step: 'unit-green' },
    { kind: 'test.unit.result', status: 'passed' },
    { kind: 'test.unit.result', status: 'passed', step: 'unit-verde' },
    { kind: 'test.unit.outcome', status: 'passed', step: 'unit-green' },
    { kind: 'test.unit.result', status: 'PASS', step: 'unit-green' },
    'passed',
  ])
  assert.deepEqual(
    found.map((p) => [p.index, p.problem]),
    [
      [1, 'missing-kind'],
      [2, 'missing-status'],
      [3, 'missing-step'],
      [4, 'unknown-step'],
      [5, 'unknown-kind'],
      [6, 'status-not-allowed'],
      [7, 'not-a-record'],
    ],
  )
})

test('kind가 문자열이 아니면 어휘 밖 kind로 짚는다', () => {
  const found = lintRecords([{ kind: true, status: 'passed', step: 'unit-green' }])
  assert.deepEqual(found, [{ index: 1, problem: 'unknown-kind', detail: 'true' }])
  // 어휘를 주지 않아도 짚는다.
  assert.deepEqual(
    lintEvidenceRecords([{ kind: 123, status: 'passed', step: 'x' }]).map((p) => p.problem),
    ['unknown-kind'],
  )
})

// 팩이 끼운 단계의 kind는 어휘 밖이다. 그것을 틀렸다고 하면 삽입을 못 쓴다.
test('네임스페이스 kind는 어휘로 보지 않는다', () => {
  assert.deepEqual(lintRecords([{ kind: 'fe:visual-diff', status: 'whatever', step: 'unit-green' }]), [])
})

test('어휘와 단계 목록을 주지 않으면 필드만 본다', () => {
  const found = lintEvidenceRecords([{ kind: 'x', status: 'y', step: 'z' }, { kind: 'x' }])
  assert.deepEqual(
    found.map((p) => p.problem),
    ['missing-status', 'missing-step'],
  )
})

// ---------------------------------------------------------------------------
// 증거 기록 명령 (ADR-0052)
// ---------------------------------------------------------------------------

const {
  buildRecord: recBuild,
  renderRecord: recRender,
  checkRecord: recCheck,
  undeclaredKind: recUndeclared,
  appendRecord: recAppend,
  describeRefusal: recRefusal,
  insertedStepNotice: recNotice,
} = await import('../briefing/record.mjs')
const { knownStepIds: recKnownSteps, insertedStep: recInserted } = await import('../briefing/step.mjs')
const recFs = await import('node:fs')
const recPath = await import('node:path')
const recOs = await import('node:os')
const recUrl = await import('node:url')
const { spawnSync: recSpawn } = await import('node:child_process')

const REC_VOCAB = {
  'test.unit.result': { statuses: ['passed', 'failed', 'errored'] },
  'changed-files': { statuses: ['recorded'] },
}
const REC = { kind: 'test.unit.result', status: 'failed', step: 'unit-red', artifact: 'u.json' }

test('빈 값은 필드를 두지 않는다', () => {
  assert.deepEqual(recBuild({ kind: 'a', status: 'b', step: 'c', summary: '  ', artifact: undefined }), {
    kind: 'a',
    status: 'b',
    step: 'c',
  })
})

test('레코드는 블록 모양으로 적고 요약은 따옴표로 감싼다', () => {
  const text = recRender({ ...REC, summary: '3 failed: "x" 기대\n둘째 줄', producedBy: 'test-execution#unit' })
  assert.match(text, /^- kind: test\.unit\.result\n {2}status: failed\n {2}step: unit-red\n/)
  assert.match(text, /producedBy: test-execution#unit\n$/)
  // 다시 읽으면 같은 값이다. 줄바꿈이 들어도 레코드 하나다.
  const [back] = parseYaml(text)
  assert.equal(back.summary, '3 failed: "x" 기대\n둘째 줄')
  assert.equal(back.producedBy, 'test-execution#unit')
})

test('YAML이 문자열로 읽지 않는 값은 따옴표로 감싼다', () => {
  for (const value of ['true', 'null', '123', 'a: b', 'key:', '- x', '']) {
    const [back] = parseYaml(recRender({ kind: 'k', status: value === '' ? 's' : value, step: 's' }))
    assert.equal(back.status, value === '' ? 's' : value)
  }
  // 경로는 따옴표 없이 남는다.
  assert.match(recRender({ ...REC, artifact: '.harness/runs/r1/unit.json' }), /artifact: \.harness\/runs\/r1\/unit\.json\n/)
})

test('모양은 적은 뒤에 짚는 검사와 같은 것을 거절한다', () => {
  const known = { evidenceVocabulary: REC_VOCAB, stepIds: ['unit-red'] }
  assert.deepEqual(recCheck(REC, known), [])
  assert.deepEqual(
    recCheck({ ...REC, status: 'PASS' }, known).map((p) => p.problem),
    ['status-not-allowed'],
  )
  assert.deepEqual(
    recCheck({ ...REC, step: 'unit-rd' }, known).map((p) => p.problem),
    ['unknown-step'],
  )
  assert.deepEqual(
    recCheck({ ...REC, kind: 'test.unit.verdict' }, known).map((p) => p.problem),
    ['unknown-kind'],
  )
  // 네임스페이스 kind의 값은 보지 않는다.
  assert.deepEqual(recCheck({ kind: 'fe:visual-diff', status: 'anything', step: 'unit-red' }, known), [])
})

test('원본 경로가 필수인 증거는 경로 없이 적지 않는다', () => {
  const declared = [{ kind: 'test.unit.result', artifactRequired: true }, { kind: 'changed-files' }]
  const { artifact: _dropped, ...bare } = REC
  assert.deepEqual(recCheck(bare, { declared }), [{ problem: 'artifact-required', detail: 'test.unit.result' }])
  assert.deepEqual(recCheck(REC, { declared }), [])
  // 필수로 선언하지 않은 것은 경로가 없어도 된다.
  assert.deepEqual(recCheck({ kind: 'changed-files', status: 'recorded', step: 'x' }, { declared }), [])
  assert.match(recRefusal({ problem: 'artifact-required', detail: 'test.unit.result' }), /--artifact/)
})

test('선언하지 않은 kind는 거절하지 않고 알린다', () => {
  const declared = [{ kind: 'test.unit.result' }]
  assert.equal(recUndeclared(REC, declared), null)
  assert.deepEqual(recUndeclared({ ...REC, kind: 'changed-files' }, declared), {
    kind: 'changed-files',
    declared: ['test.unit.result'],
  })
  // 선언을 못 읽었으면 말하지 않는다.
  assert.equal(recUndeclared(REC, []), null)
})

test('없는 파일과 빈 파일에는 목록으로 적는다', () => {
  for (const text of [null, '', '\n', '# 주석만 있다\n']) {
    const result = recAppend(text, REC, parseYaml)
    assert.equal(result.count, 1)
    assert.deepEqual(parseYaml(result.text), [REC])
  }
  // 주석은 남는다.
  assert.match(recAppend('# 주석만 있다\n', REC, parseYaml).text, /^# 주석만 있다\n- kind:/)
})

test('있던 줄은 한 글자도 바꾸지 않고 끝에 덧붙인다', () => {
  // 한 줄 모양 · 주석 · 끝 줄바꿈 없음 — 손으로 적은 파일이 이렇다.
  const before = '- { kind: changed-files, status: recorded, step: logic }   # 손으로 적음\n- kind: x\n  status: y'
  const result = recAppend(before, REC, parseYaml)
  assert.ok(result.text.startsWith(`${before}\n`))
  assert.equal(result.count, 3)
  assert.deepEqual(parseYaml(result.text)[2], REC)
})

test('evidence: 아래에 적힌 파일이면 그 들여쓰기를 따른다', () => {
  const before = 'evidence:\n    - kind: changed-files\n      status: recorded\n      step: logic\n'
  const result = recAppend(before, REC, parseYaml)
  assert.ok(result.text.startsWith(before))
  assert.match(result.text, /\n {4}- kind: test\.unit\.result\n {6}status: failed\n/)
  assert.deepEqual(parseYaml(result.text).evidence[1], REC)
})

test('덧붙일 수 없는 파일은 바꾸지 않고 이유를 말한다', () => {
  // 깨진 파일.
  assert.equal(recAppend('- kind: [\n', REC, parseYaml).error, 'unreadable')
  // 레코드 목록이 아니다.
  assert.equal(recAppend('runId: r1\n', REC, parseYaml).error, 'not-a-record-list')
  assert.equal(recAppend('just text\n', REC, parseYaml).error, 'not-a-record-list')
  // 한 줄 모양의 목록 끝에는 덧붙일 수 없다.
  assert.equal(recAppend('[]\n', REC, parseYaml).error, 'cannot-append')
  assert.equal(recAppend('evidence: []\n', REC, parseYaml).error, 'cannot-append')
  // evidence: 뒤에 다른 키가 있으면 끝에 붙인 것이 그 키 아래로 간다.
  const trailing = 'evidence:\n  - kind: a\n    status: b\n    step: c\nnotes:\n  - 메모\n'
  assert.equal(recAppend(trailing, REC, parseYaml).error, 'cannot-append')
  for (const error of ['unreadable', 'not-a-record-list', 'cannot-append']) {
    assert.ok(recRefusal({ error }).length > 0)
  }
})

test('팩이 끼운 단계도 이 흐름의 단계다', () => {
  const workflow = {
    id: 'change',
    steps: [
      { id: 'specification', capability: 'specification' },
      { id: 'review', capability: 'review' },
    ],
  }
  const profiles = [
    {
      id: 'fe',
      workflowExtensions: [
        {
          workflow: '*',
          insert: [
            {
              id: 'design',
              anchorCapability: 'specification',
              evidence: [{ kind: 'changed-files' }],
              produces: ['fe:design.frozen'],
            },
            // 붙을 단계가 이 흐름에 없으면 이 흐름의 단계가 아니다.
            { id: 'ghost', anchorCapability: 'implementation' },
          ],
        },
        { workflow: 'bugfix', insert: [{ id: 'other', anchorCapability: 'review' }] },
      ],
    },
  ]
  assert.deepEqual(recKnownSteps(workflow, profiles), ['specification', 'review', 'design'])
  assert.deepEqual(recKnownSteps(workflow, []), ['specification', 'review'])
  assert.equal(recInserted(workflow, 'design', profiles).profile, 'fe')
  assert.deepEqual(recInserted(workflow, 'design', profiles).produces, ['fe:design.frozen'])
  assert.equal(recInserted(workflow, 'ghost', profiles), null)
  assert.equal(recInserted(workflow, 'other', profiles), null)
})

// 알림 한 줄 (C3). 문장은 record.mjs가 만들고 CLI는 빈 줄 뒤에 찍기만 한다.
test('팩이 끼운 단계의 알림은 끼운 쪽 id를 괄호에 담는다', () => {
  assert.equal(recNotice('accessibility', { profile: 'frontend' }), 'accessibility 는 팩이 끼운 단계다 (frontend).')
})

test('끼운 단계가 아니면 알림이 없다', () => {
  assert.equal(recNotice('accessibility', null), null)
  assert.equal(recNotice('accessibility', undefined), null)
})

test('끼운 쪽 id가 없으면 알림은 괄호를 뺀다', () => {
  for (const inserted of [{}, { profile: '' }, { profile: 42 }]) {
    const notice = recNotice('accessibility', inserted)
    assert.equal(notice, 'accessibility 는 팩이 끼운 단계다.')
    assert.ok(!notice.includes('undefined'))
    assert.ok(!notice.includes('\n'))
  }
})

test('알림의 id는 insertedStep이 돌려준 profile이다', () => {
  const workflow = { id: 'change', steps: [{ id: 'specification', capability: 'specification' }] }
  const profiles = [
    {
      id: 'fe',
      workflowExtensions: [{ workflow: '*', insert: [{ id: 'design', anchorCapability: 'specification' }] }],
    },
  ]
  assert.equal(recNotice('design', recInserted(workflow, 'design', profiles)), 'design 는 팩이 끼운 단계다 (fe).')
  assert.equal(recNotice('specification', recInserted(workflow, 'specification', profiles)), null)
})

test('브리핑이 허용 status와 적는 명령을 낸다', () => {
  const briefing = buildStepBriefing({
    workflow: { id: 'change', steps: [{ id: 'unit-red', capability: 'test-execution', variant: 'unit' }] },
    stepId: 'unit-red',
    capabilities: new Map([
      [
        'test-execution',
        { variants: { unit: { evidence: [{ kind: 'test.unit.result', required: true }, { kind: 'fe:x' }] } } },
      ],
    ]),
    evidenceVocabulary: REC_VOCAB,
  })
  assert.deepEqual(briefing.evidence[0].statuses, ['passed', 'failed', 'errored'])
  // 어휘에 없는 kind에는 값을 지어내지 않는다.
  assert.equal(briefing.evidence[1].statuses, undefined)
  const text = renderStepBriefing(briefing)
  assert.match(text, /status: passed · failed · errored/)
  assert.match(text, /npm run record -- change unit-red <kind> <status>/)
})

// 명령 전체를 임시 소비 저장소에 돌린다. 인자 처리와 파일 자리는 순수 함수 밖에 있다.
test('record 명령이 소비 저장소의 증거 파일에 적고, 틀린 것은 적지 않는다', () => {
  const repo = recFs.mkdtempSync(recPath.join(recOs.tmpdir(), 'harness-record-'))
  try {
    const profile = recPath.join(repo, '.agent-harness', 'profile.yaml')
    recFs.mkdirSync(recPath.dirname(profile), { recursive: true })
    recFs.writeFileSync(profile, 'schemaVersion: 1\nid: t\nkind: repository\nnamespace: t\n')
    const cli = recUrl.fileURLToPath(new URL('../briefing/record-cli.mjs', import.meta.url))
    const run = (...args) =>
      recSpawn(process.execPath, [cli, ...args, '--profile', profile], { encoding: 'utf8' })
    const file = recPath.join(repo, '.harness', 'runs', 'r1', 'evidence.yaml')

    // 흐름이 없으면 이름을 받아야 한다.
    assert.equal(run('change', 'unit-red', 'test.unit.result', 'failed', '--artifact', 'u.json').status, 2)
    assert.equal(recFs.existsSync(file), false)

    const ok = run('change', 'unit-red', 'test.unit.result', 'failed', '--artifact', 'u.json', '--run', 'r1')
    assert.equal(ok.status, 0, ok.stderr)
    assert.deepEqual(parseYaml(recFs.readFileSync(file, 'utf8')), [
      { kind: 'test.unit.result', status: 'failed', step: 'unit-red', workflow: 'change', artifact: 'u.json', producedBy: 'test-execution#unit' },
    ])

    // 흐름이 하나면 --run 없이 거기에 적는다. --dry-run은 적지 않는다.
    assert.equal(run('change', 'unit-red', 'test.unit.red-proof', 'confirmed', '--artifact', 'r.txt', '--dry-run').status, 0)
    assert.equal(parseYaml(recFs.readFileSync(file, 'utf8')).length, 1)
    assert.equal(run('change', 'unit-red', 'test.unit.red-proof', 'confirmed', '--artifact', 'r.txt').status, 0)
    assert.equal(parseYaml(recFs.readFileSync(file, 'utf8')).length, 2)

    // 틀린 것은 0이 아닌 코드로 끝나고 파일은 그대로다.
    const before = recFs.readFileSync(file, 'utf8')
    assert.equal(run('change', 'unit-red', 'test.unit.result', 'PASS', '--artifact', 'u.json').status, 1)
    assert.equal(run('change', 'unit-red', 'test.unit.result', 'failed').status, 1)
    assert.equal(run('change', 'unit-rd', 'test.unit.result', 'failed', '--artifact', 'u.json').status, 2)
    assert.equal(run('change', 'unit-red', 'test.unit.result', 'failed', '--artifact', 'u.json', '--run', '../x').status, 2)
    assert.equal(run('change', 'unit-red', 'test.unit.result', 'failed', '--summary').status, 2)
    assert.equal(recFs.readFileSync(file, 'utf8'), before)
    assert.equal(recFs.existsSync(recPath.join(repo, '.harness', 'x')), false)
  } finally {
    recFs.rmSync(repo, { recursive: true, force: true })
  }
})

// ---------------------------------------------------------------------------
// 역할 없이 도는 단계 (ADR-0055)
// ---------------------------------------------------------------------------

const {
  runSkills: exRunSkills,
  executorName: exName,
  collectExecutors: exCollect,
  findReaderWriteTools: exReaderWrites,
  withForkFrontmatter: exFork,
} = await import('../generators/executors.mjs')
const exFs = await import('node:fs')

const EX_TIERS = {
  reader: { tools: ['Read', 'Grep'], readonly: true, description: '읽기', file: 'r.md' },
  writer: { tools: ['Read', 'Write'], readonly: false, description: '쓰기', file: 'w.md' },
}
const exProfile = (skills) => ({ id: 'fe', skills })

test('run을 단 스킬만 따로 돈다', () => {
  const profile = exProfile([{ id: 'a', path: 'a' }, { id: 'b', path: 'b', run: { tier: 'reader' } }])
  assert.deepEqual(exRunSkills(profile).map((s) => s.id), ['b'])
  assert.deepEqual(exRunSkills({}), [])
})

test('실행자 이름은 등급과 추가 도구에서 나온다', () => {
  assert.equal(exName({ tier: 'reader' }), 'reader')
  assert.equal(exName({ tier: 'reader', tools: ['mcp__playwright'] }), 'reader-playwright')
  // 순서와 중복이 이름을 바꾸지 않는다.
  assert.equal(
    exName({ tier: 'writer', tools: ['mcp__supabase', 'mcp__playwright', 'mcp__supabase'] }),
    'writer-playwright-supabase',
  )
  // 부른 쪽의 모델을 쓰는 등급은 이름에 들지 않는다.
  assert.equal(exName({ tier: 'reader', modelTier: 'strong' }), 'reader')
  assert.equal(exName({ tier: 'reader', modelTier: 'cheap' }), 'reader-cheap')
})

test('등급과 추가 도구가 같은 스킬은 실행자를 함께 쓴다', () => {
  const { executors, steps, problems } = exCollect(
    [
      exProfile([
        { id: 'audit', path: 'skills/audit', run: { tier: 'reader', tools: ['mcp__playwright'] } },
        { id: 'inspect', path: 'skills/inspect', run: { tier: 'reader', tools: ['mcp__playwright'] } },
        { id: 'fix', path: 'skills/fix', run: { tier: 'writer' } },
        { id: 'plain', path: 'skills/plain' },
      ]),
    ],
    EX_TIERS,
  )
  assert.deepEqual(problems, [])
  assert.deepEqual(executors.map((e) => e.id), ['reader-playwright', 'writer'])
  assert.deepEqual(executors[0].tools, ['Read', 'Grep', 'mcp__playwright'])
  assert.equal(executors[0].readonly, true)
  assert.deepEqual(executors[0].usedBy, ['audit', 'inspect'])
  assert.equal(executors[1].readonly, false)
  assert.deepEqual(
    steps.map((s) => [s.skill, s.executor]),
    [
      ['audit', 'reader-playwright'],
      ['inspect', 'reader-playwright'],
      ['fix', 'writer'],
    ],
  )
})

test('없는 등급과 서버 정의가 다른 공유는 문제로 낸다', () => {
  const server = (command) => [{ playwright: { command } }]
  const { executors, problems } = exCollect(
    [
      exProfile([
        { id: 'a', path: 'a', run: { tier: 'admin' } },
        { id: 'b', path: 'b', run: { tier: 'reader', tools: ['mcp__playwright'], mcpServers: server('npx') } },
        { id: 'c', path: 'c', run: { tier: 'reader', tools: ['mcp__playwright'], mcpServers: server('bunx') } },
      ]),
    ],
    EX_TIERS,
  )
  assert.deepEqual(problems, [
    { problem: 'unknown-tier', skill: 'a', detail: 'admin' },
    { problem: 'server-mismatch', skill: 'c', detail: 'reader-playwright' },
  ])
  assert.equal(executors.length, 1)
})

test('키 순서만 다른 서버 정의는 같다고 본다', () => {
  const run = (server) => ({ tier: 'reader', tools: ['mcp__playwright'], mcpServers: [{ playwright: server }] })
  const { executors, problems } = exCollect(
    [
      exProfile([
        { id: 'a', path: 'a', run: run({ type: 'stdio', command: 'npx' }) },
        { id: 'b', path: 'b', run: run({ command: 'npx', type: 'stdio' }) },
      ]),
    ],
    EX_TIERS,
  )
  assert.deepEqual(problems, [])
  assert.deepEqual(executors[0].usedBy, ['a', 'b'])
})

test('이름 조각만 같고 도구가 다르면 함께 쓰지 않는다', () => {
  const { executors, steps, problems } = exCollect(
    [
      exProfile([
        { id: 'a', path: 'a', run: { tier: 'reader', tools: ['mcp__foo_bar'] } },
        { id: 'b', path: 'b', run: { tier: 'reader', tools: ['mcp__foo-bar'] } },
      ]),
    ],
    EX_TIERS,
  )
  assert.deepEqual(problems, [{ problem: 'name-collision', skill: 'b', detail: 'reader-foo-bar' }])
  assert.deepEqual(executors[0].tools, ['Read', 'Grep', 'mcp__foo_bar'])
  assert.deepEqual(executors[0].usedBy, ['a'])
  assert.deepEqual(steps.map((s) => s.skill), ['a'])
})

test('읽기 전용 등급에 쓰기 도구를 더하면 짚는다', () => {
  const profile = exProfile([
    { id: 'audit', path: 'a', run: { tier: 'reader', tools: ['mcp__playwright', 'Edit'] } },
    { id: 'fix', path: 'f', run: { tier: 'writer', tools: ['Edit'] } },
  ])
  assert.deepEqual(exReaderWrites(profile, EX_TIERS, writesFilesystem), [{ skill: 'audit', tool: 'Edit' }])
})

test('따로 도는 선언은 생성물의 머리에만 넣는다', () => {
  const source = '---\nname: audit\ndescription: 점검한다\n---\n\n## 본문\n\n---\n본문 안의 구분선\n'
  const { text } = exFork(source, 'reader-playwright')
  assert.ok(
    text.startsWith(
      '---\nname: audit\ndescription: 점검한다\ncontext: fork\nagent: reader-playwright\nbackground: false\n---\n',
    ),
  )
  // 본문은 그대로다.
  assert.ok(text.endsWith('\n## 본문\n\n---\n본문 안의 구분선\n'))
  assert.equal(parseYaml(text.split('---\n')[1]).agent, 'reader-playwright')
})

test('머리가 없거나 이미 적혀 있으면 고치지 않는다', () => {
  assert.deepEqual(exFork('## 본문만\n', 'reader'), { error: 'no-frontmatter' })
  assert.deepEqual(exFork('---\nname: a\nagent: other\n---\n본문\n', 'reader'), { error: 'already-declared' })
  assert.deepEqual(exFork('---\nname: a\ncontext: fork\n---\n본문\n', 'reader'), { error: 'already-declared' })
  // 본문에 같은 낱말이 있는 것은 상관없다.
  assert.ok(exFork('---\nname: a\n---\nagent: 본문의 줄\n', 'reader').text)
})

test('머리의 줄바꿈은 원본을 따른다', () => {
  const { text } = exFork('---\r\nname: a\r\n---\r\n본문\r\n', 'reader')
  assert.equal(text, '---\r\nname: a\r\ncontext: fork\r\nagent: reader\r\nbackground: false\r\n---\r\n본문\r\n')
  assert.deepEqual(exFork('---\r\nname: a\r\nagent: other\r\n---\r\n본문\r\n', 'reader'), {
    error: 'already-declared',
  })
})

test('run을 단 스킬의 id는 실행자 이름으로 풀린다', () => {
  const capabilities = new Map([['review', { variants: {} }]])
  const skills = [{ id: 'audit', run: { tier: 'reader' } }, { id: 'plain' }]
  const runners = resolveRunners(capabilities, [{ id: 'design' }], skills)
  assert.ok(runners.has('audit'))
  assert.ok(runners.has('design'))
  // run이 없는 스킬은 실행자가 아니다.
  assert.equal(runners.has('plain'), false)
  assert.deepEqual(
    findUnresolvedRunners({ roster: [{ unit: '점검', runner: 'audit' }], routing: [{ symptom: 's', owner: 'plain' }] }, runners),
    [{ field: 'routing', index: 0, name: 'plain', label: 's' }],
  )
})

// 실제 프로파일과 생성물. 선언에서 역할이 빠졌고 생성물이 그것을 따로 돌리는지 본다.
test('접근성 점검은 역할 없이 읽기 전용으로 따로 돈다', async () => {
  const read = (path) => exFs.readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8')
  // 하네스 자신의 생성물은 팩 목록 전체를 담는다. 브라우저 도구는 웹 팩이 더한다 (ADR-0051).
  const packs = await import('./profile-packs.mjs')
  const catalog = parseYaml(read('packs/packs.yaml'))
  const raw = (await import('./pack-catalog.mjs')).baseProfile(catalog)
  const profile = packs.applyPacks(raw, catalog, 'all')
  // 접근성 점검은 화면 팩에 있다 (ADR-0058). 브라우저 도구 없이 적혀 있다.
  assert.equal(exName(catalog.packs.ui.skills.find((s) => s.id === 'accessibility-audit').run), 'reader')
  assert.equal((profile.agents ?? []).some((agent) => agent.id.startsWith('accessibility')), false)
  const skill = profile.skills.find((s) => s.id === 'accessibility-audit')
  assert.equal(skill.run.tier, 'reader')
  const inserts = profile.workflowExtensions.flatMap((e) => e.insert)
  assert.equal(inserts.find((i) => i.id === 'accessibility').runner, 'accessibility-audit')

  const tiers = JSON.parse(read('tooling/generators/executors.json')).tiers
  assert.deepEqual(exReaderWrites(profile, tiers, writesFilesystem), [])
  const { executors, problems } = exCollect([profile], tiers)
  assert.deepEqual(problems, [])
  const executor = executors.find((e) => e.usedBy.includes('accessibility-audit'))
  assert.equal(executor.tools.some(writesFilesystem), false)
  assert.equal(executor.id, 'reader-playwright')
  // 웹이 아닌 실행 환경을 고른 저장소에서는 브라우저 도구 없이 돈다.
  const lynx = exCollect([packs.applyPacks(raw, catalog, ['lynx'])], tiers)
  assert.equal(lynx.steps.find((s) => s.skill === 'accessibility-audit').executor, 'reader')
  // 아무것도 고르지 않으면 점검 자체가 없다.
  assert.deepEqual(exCollect([packs.applyPacks(raw, catalog, [])], tiers).steps, [])

  // 원본은 플랫폼을 모른다. 생성물만 실행자를 적는다.
  assert.doesNotMatch(read('packs/skills/accessibility-audit/SKILL.md'), /^context:/m)
  const mirrored = read('.claude/skills/accessibility-audit/SKILL.md')
  assert.match(mirrored, /^context: fork$/m)
  assert.match(mirrored, new RegExp(`^agent: ${executor.id}$`, 'm'))
  assert.equal(exFs.existsSync(new URL(`../../.claude/agents/${executor.id}.md`, import.meta.url)), true)
  assert.equal(exFs.existsSync(new URL('../../.claude/agents/accessibility.md', import.meta.url)), false)
  assert.match(read('.codex/agents/accessibility-audit.toml'), /sandbox_mode = "read-only"/)
})

// ---------------------------------------------------------------------------
// moot이면 구현과 재실행을 함께 넘어간다 (ADR-0056)
// ---------------------------------------------------------------------------

const { findMootWithoutPassThrough: mootPassThrough } = await import('./workflow-red-proof.mjs')
const MOOT_VOCAB = {
  'test.integration.red-proof': { statuses: ['confirmed', 'rejected', 'moot'] },
  'test.ui.red-proof': { statuses: ['confirmed', 'rejected'] },
}
const mootSteps = (greenBranches, layer = 'integration') => [
  {
    id: `${layer}-implementation`,
    gate: 'require-red-evidence',
    expectAnyOf: [
      { conditions: [{ evidence: `test.${layer}.red-proof`, status: 'confirmed' }] },
      { conditions: [{ evidence: `test.${layer}.red-proof`, status: 'moot' }] },
    ],
  },
  { id: `${layer}-green`, dependsOn: [`${layer}-implementation`], expectAnyOf: greenBranches },
]

test('구현은 moot으로 넘어가는데 재실행에 분기가 없으면 검출한다', () => {
  const steps = mootSteps([{ conditions: [{ evidence: 'changed-files', status: 'recorded' }] }])
  assert.deepEqual(mootPassThrough(steps, MOOT_VOCAB), [
    { step: 'integration-green', dependsOn: 'integration-implementation', evidence: 'test.integration.red-proof' },
  ])
})

test('재실행에도 moot 분기가 있으면 통과한다', () => {
  const steps = mootSteps([
    { conditions: [{ evidence: 'changed-files', status: 'recorded' }] },
    { conditions: [{ evidence: 'test.integration.red-proof', status: 'moot' }] },
  ])
  assert.deepEqual(mootPassThrough(steps, MOOT_VOCAB), [])
})

test('moot이 없는 계층과 red 문지기가 없는 단계는 대상이 아니다', () => {
  // 어휘가 moot을 허용하지 않는 계층.
  assert.deepEqual(
    mootPassThrough(mootSteps([{ conditions: [{ evidence: 'changed-files', status: 'recorded' }] }], 'ui'), MOOT_VOCAB),
    [],
  )
  // 앞 단계가 구현이 아니면 넘어가는 단계가 아니다.
  const steps = mootSteps([{ conditions: [{ evidence: 'changed-files', status: 'recorded' }] }])
  delete steps[0].gate
  assert.deepEqual(mootPassThrough(steps, MOOT_VOCAB), [])
  assert.deepEqual(mootPassThrough(undefined, MOOT_VOCAB), [])
})

// 실제 워크플로. 넘어간 계층의 결과를 다음 계층이 red 단계에서 받는지 본다.
test('두 흐름 모두 moot이면 구현과 green을 넘어가고 결과는 red 단계에서 받는다', async () => {
  const fs = await import('node:fs')
  const vocabulary = JSON.parse(
    fs.readFileSync(new URL('../../packages/manifest-contracts/vocabulary.json', import.meta.url), 'utf8'),
  ).evidence
  for (const [name, next] of [
    ['change', 'e2e-design'],
    ['bugfix', 'e2e-reproduction'],
  ]) {
    const { steps } = parseYaml(fs.readFileSync(new URL(`../../workflows/${name}.yaml`, import.meta.url), 'utf8'))
    assert.deepEqual(mootPassThrough(steps, vocabulary), [], name)
    for (const layer of ['integration', 'e2e']) {
      const green = steps.find((step) => step.id === `${layer}-green`)
      assert.ok(
        green.expectAnyOf.some((group) =>
          group.conditions.some((c) => c.evidence === `test.${layer}.red-proof` && c.status === 'moot'),
        ),
        `${name}:${layer}-green`,
      )
    }
    const entry = steps.find((step) => step.id === next)
    assert.ok(
      entry.expectAnyOf.some(
        (group) =>
          group.conditions.some((c) => c.evidence === 'test.integration.red-proof' && c.status === 'moot') &&
          group.conditions.some(
            (c) => c.evidence === 'test.integration.result' && c.status === 'passed' && c.from === 'integration-red',
          ),
      ),
      `${name}:${next}`,
    )
  }
})
// ---------------------------------------------------------------- 팩 목록 (ADR-0051)
// 프로파일 하나에 웹 · React Native · Lynx가 함께 있었고 Lynx 저장소의 역할에 웹 브라우저
// 도구가 붙었다. 실행 환경에 묶인 것은 팩 목록에 있고 저장소가 고른 것만 더해져야 한다.
{
  const { applyPacks, findPackProblems, chosenPacks, describePackProblem, detectPacks, packIds, expandPacks } = await import('./profile-packs.mjs')
  const { readPackCatalog, repositoryDependencies, baseProfile } = await import('./pack-catalog.mjs')
  const { packsBlock, packsNotChosen, skeleton } = await import('../setup/init.mjs')
  const { readFileSync, mkdtempSync, mkdirSync, writeFileSync } = await import('node:fs')
  const { fileURLToPath } = await import('node:url')
  const { tmpdir } = await import('node:os')
  const { join } = await import('node:path')

  const 도메인 = {
    id: 'frontend',
    kind: 'domain',
    namespace: 'frontend',
    agents: [{ id: 'design', tools: ['Read'] }, { id: 'state', tools: ['Read'] }],
    skills: [{ id: 'common', path: 'skills/common' }],
    bindings: [{ capability: 'specification', skills: ['frontend:common'] }],
  }
  const 목록 = {
    schemaVersion: 1,
    packs: {
      web: {
        title: '웹',
        detect: { dependencies: ['react-dom', 'next'] },
        skills: [{ id: 'web-pack', path: 'skills/web-pack' }],
        bindings: [{ capability: 'implementation', skills: ['frontend:web-pack'], tools: ['mcp__browser'] }],
        agents: [{ id: 'design', tools: ['mcp__browser'], mcpServers: [{ browser: {} }] }],
        testing: { layers: { unit: { libraries: ['vitest'] }, e2e: { libraries: ['browser-runner'] } } },
      },
      lynx: {
        title: 'Lynx',
        detect: { dependencies: ['@lynx-js/react'] },
        skills: [{ id: 'lynx-pack', path: 'skills/lynx-pack' }],
        bindings: [{ capability: 'implementation', skills: ['frontend:lynx-pack'] }],
        testing: { layers: { unit: { libraries: ['vitest'] }, ui: { libraries: ['vitest', 'lynx-testing'] } } },
      },
    },
  }

  test('고른 팩의 스킬 · 바인딩 · 역할 도구 · 테스트 계층만 받는다', () => {
    const lynx = applyPacks(도메인, 목록, ['lynx'])
    assert.deepEqual(lynx.skills.map((s) => s.id), ['common', 'lynx-pack'])
    assert.deepEqual(lynx.bindings.flatMap((b) => b.skills), ['frontend:common', 'frontend:lynx-pack'])
    assert.deepEqual(lynx.agents.find((a) => a.id === 'design').tools, ['Read'])
    assert.deepEqual(Object.keys(lynx.testing.layers), ['unit', 'ui'])

    const web = applyPacks(도메인, 목록, ['web'])
    const design = web.agents.find((a) => a.id === 'design')
    assert.deepEqual(design.tools, ['Read', 'mcp__browser'])
    assert.deepEqual(design.mcpServers, [{ browser: {} }])
    assert.deepEqual(web.testing.layers.e2e.libraries, ['browser-runner'])
  })

  // 프로파일은 팩을 주입하지 않는다. 고르지 않았으면 실행 환경에 묶인 것이 하나도 없다.
  test('팩을 안 고르면 프로파일 그대로다', () => {
    assert.equal(applyPacks(도메인, 목록, []), 도메인)
    assert.equal(applyPacks(도메인, null, ['lynx']), 도메인)
    const 저장소 = { id: 'r', kind: 'repository', packs: ['lynx'] }
    assert.equal(applyPacks(저장소, 목록, ['lynx']), 저장소)
  })

  // 앱은 Lynx이고 랜딩은 웹인 저장소. 하나만 고르게 하면 맞는 답이 없다.
  test('팩 둘을 고르면 둘 다 받고, 둘이 함께 적은 계층은 제안하지 않는다', () => {
    const both = applyPacks(도메인, 목록, ['lynx', 'web'])
    assert.deepEqual(both.skills.map((s) => s.id), ['common', 'lynx-pack', 'web-pack'])
    assert.deepEqual(both.agents.find((a) => a.id === 'design').tools, ['Read', 'mcp__browser'])
    // unit은 둘 다 적었다 — 러너를 합칠 수 없으므로 저장소가 정한다.
    assert.deepEqual(Object.keys(both.testing.layers).sort(), ['e2e', 'ui'])
  })

  test("'all'은 목록 전체를 더하고 테스트 계층은 더하지 않는다", () => {
    const all = applyPacks(도메인, 목록, 'all')
    assert.deepEqual(all.skills.map((s) => s.id), ['common', 'web-pack', 'lynx-pack'])
    assert.equal(all.testing, undefined)
  })

  // 안 적은 것과 하나도 안 쓰는 것은 다르다.
  test('저장소가 고른 팩을 읽는다', () => {
    assert.deepEqual(chosenPacks([도메인, { kind: 'repository', packs: ['lynx', 'web', 'lynx'] }]), ['lynx', 'web'])
    assert.deepEqual(chosenPacks([{ kind: 'repository', packs: [] }]), [])
    assert.equal(chosenPacks([{ kind: 'repository' }]), null)
    assert.equal(chosenPacks([{ kind: 'domain', packs: ['web'] }]), null)
  })

  // 틀린 이름이 조용히 지나가면 그 팩의 규칙이 빠진 생성물이 정상처럼 나온다.
  test('목록에 없는 팩 · 없는 역할 · 겹치는 스킬을 짚는다', () => {
    const catalogs = [{ profile: 도메인, catalog: 목록 }]
    assert.deepEqual(findPackProblems({ catalogs, profiles: [{ kind: 'repository', packs: ['lynx'] }] }), [])
    const unknown = findPackProblems({ catalogs, profiles: [{ kind: 'repository', packs: ['flutter'] }] })
    assert.deepEqual(unknown, [{ problem: 'unknown-pack', pack: 'flutter', known: ['web', 'lynx'] }])
    assert.match(describePackProblem(unknown[0]), /web · lynx/)

    const 틀린목록 = { packs: { web: { title: '웹', agents: [{ id: 'ghost' }], skills: [{ id: 'common', path: 'x' }] } } }
    assert.deepEqual(findPackProblems({ catalogs: [{ profile: 도메인, catalog: 틀린목록 }] }), [
      { problem: 'unknown-agent', pack: 'web', profile: 'frontend', agent: 'ghost' },
      { problem: 'duplicate-skill', pack: 'web', skill: 'common', other: '프로파일' },
    ])
  })

  // 팩 안에서만 보면 프로파일의 공통 계층과 겹치는 것이 지나간다.
  test('팩의 계층은 프로파일의 공통 계층과 합친 모양으로 본다', async () => {
    const { findPackLayerProblems } = await import('./profile-packs.mjs')
    assert.deepEqual(findPackLayerProblems(도메인, 목록), [])

    const 공통계층 = { ...도메인, testing: { layers: { ui: { libraries: ['rtl'] } } } }
    const 겹침 = { packs: { web: { title: '웹', testing: { layers: { unit: { libraries: ['rtl'] } } } } } }
    assert.deepEqual(findPackLayerProblems(공통계층, 겹침), [
      { pack: 'web', layer: 'unit', problem: 'same-signature', other: 'ui', reason: 'no-file-patterns' },
    ])
    // 팩이 그 계층을 다른 도구로 대체했으면 겹치지 않는다.
    const 대체 = { packs: { web: { title: '웹', testing: { layers: { ui: { libraries: ['lynx-testing'] }, unit: { libraries: ['rtl'] } } } } } }
    assert.deepEqual(findPackLayerProblems(공통계층, 대체), [])

    const 모순 = { packs: { web: { title: '웹', testing: { layers: { e2e: { libraries: ['runner'], manual: { doc: 'x' } } } } } } }
    assert.deepEqual(findPackLayerProblems(도메인, 모순), [{ pack: 'web', layer: 'e2e', problem: 'both-runner-and-manual' }])
    assert.match(describePackProblem({ pack: 'web', layer: 'e2e', problem: 'both-runner-and-manual' }), /manual/)
  })

  // 브리핑은 검증을 거치지 않은 선언도 읽는다.
  test('깨진 항목이 섞인 선언에서 죽지 않는다', () => {
    const 깨진프로파일 = { ...도메인, agents: [null, { tools: [] }, { id: 'design', tools: ['Read'] }], skills: [null] }
    const 깨진목록 = { packs: { broken: null, web: { title: '웹', agents: [null, { id: 'design', tools: ['x'] }], skills: [null, { id: 's', path: 'p' }], bindings: [null] } } }
    const applied = applyPacks(깨진프로파일, 깨진목록, 'all')
    assert.deepEqual(applied.agents[2].tools, ['Read', 'x'])
    assert.deepEqual(applied.bindings.length, 1)
    assert.deepEqual(findPackProblems({ catalogs: [{ profile: 깨진프로파일, catalog: 깨진목록 }] }), [])
    assert.deepEqual(detectPacks([깨진목록], ['next']), [])
  })

  // 초기 설정. 제안은 의존성에서 오고, 찾았으면 적어 준다.
  test('의존성으로 팩을 제안한다', () => {
    assert.deepEqual(detectPacks([목록], ['@lynx-js/react', 'next', 'vitest']), [
      { id: 'web', because: ['next'] },
      { id: 'lynx', because: ['@lynx-js/react'] },
    ])
    assert.deepEqual(detectPacks([목록], ['express']), [])
    assert.deepEqual(packIds(목록), ['web', 'lynx'])
  })

  test('뼈대는 찾은 팩을 적고, 못 찾으면 빈 목록과 있는 팩을 남긴다', () => {
    const found = packsBlock({ detected: [{ id: 'lynx', because: ['@lynx-js/react'] }], available: ['web', 'lynx'] })
    assert.deepEqual(parseYaml(found), { packs: ['lynx'] })
    const none = packsBlock({ detected: [], available: ['web', 'lynx'] })
    assert.deepEqual(parseYaml(none), { packs: [] })
    assert.match(none, /web · lynx/)

    const doc = parseYaml(skeleton({ id: 'c', namespace: 'c', commandKeys: [], conventionKeys: [], detected: [{ id: 'web', because: ['next'] }], available: ['web'] }))
    assert.deepEqual(doc.packs, ['web'])
  })

  test('이미 있는 프로파일에는 의존성에 있는데 안 적은 팩만 알린다', () => {
    const detected = [{ id: 'web', because: ['next'] }, { id: 'lynx', because: ['@lynx-js/react'] }]
    assert.deepEqual(packsNotChosen({ packs: ['lynx'] }, detected).map((d) => d.id), ['web'])
    assert.deepEqual(packsNotChosen({}, detected).length, 2)
  })

  test('저장소의 package.json들을 얕게 훑어 의존성을 모은다', () => {
    const repo = mkdtempSync(join(tmpdir(), 'packs-'))
    mkdirSync(join(repo, 'apps', 'mobile'), { recursive: true })
    mkdirSync(join(repo, 'node_modules', 'ghost'), { recursive: true })
    writeFileSync(join(repo, 'package.json'), JSON.stringify({ devDependencies: { vitest: '1' } }))
    writeFileSync(join(repo, 'apps', 'mobile', 'package.json'), JSON.stringify({ dependencies: { '@lynx-js/react': '1' } }))
    writeFileSync(join(repo, 'node_modules', 'ghost', 'package.json'), JSON.stringify({ dependencies: { next: '1' } }))
    assert.deepEqual([...repositoryDependencies(repo)].sort(), ['@lynx-js/react', 'vitest'])
  })

  test('팩은 따로 도는 스킬에도 도구를 더한다', () => {
    const profile = {
      id: 'fe',
      kind: 'domain',
      skills: [{ id: 'audit', path: 'a', run: { tier: 'reader' } }, { id: 'plain', path: 'p' }],
    }
    const server = [{ playwright: { type: 'stdio', command: 'npx' } }]
    const catalog = { packs: { web: { agents: [{ id: 'audit', tools: ['mcp__playwright'], mcpServers: server }] } } }
    const applied = applyPacks(profile, catalog, ['web'])
    assert.deepEqual(applied.skills[0].run, { tier: 'reader', tools: ['mcp__playwright'], mcpServers: server })
    assert.deepEqual(applied.skills[1], { id: 'plain', path: 'p' })
    // 원본은 그대로다.
    assert.deepEqual(profile.skills[0].run, { tier: 'reader' })
    assert.deepEqual(applyPacks(profile, catalog, []).skills[0].run, { tier: 'reader' })
    assert.deepEqual(findPackProblems({ catalogs: [{ profile, catalog }] }), [])
    // run이 없는 스킬은 도구를 받지 못한다.
    const wrong = { packs: { web: { agents: [{ id: 'plain', tools: ['mcp__playwright'] }] } } }
    assert.deepEqual(
      findPackProblems({ catalogs: [{ profile, catalog: wrong }] }).map((p) => p.problem),
      ['unknown-agent'],
    )
  })

  // ------------------------------------------------ 팩이 프로파일의 내용을 담는다 (ADR-0058)
  const base = { id: 'fe', kind: 'domain', roster: [{ unit: '계약', runner: 'specification' }], knowledge: { a: './a.md' } }
  const layered = {
    packs: {
      ui: {
        skills: [{ id: 'audit', path: 's/audit', run: { tier: 'reader' } }],
        roster: [{ unit: '점검', runner: 'audit' }],
        routing: [{ symptom: '포커스', owner: 'implementation' }],
        workflowExtensions: [{ workflow: '*', insert: [{ id: 'a11y', runner: 'audit' }] }],
        knowledge: { design: './DESIGN.md' },
      },
      web: { requires: ['ui'], agents: [{ id: 'audit', tools: ['mcp__playwright'] }] },
      lynx: { requires: ['ui'] },
      solo: { routing: [{ symptom: '상수', owner: 'specification' }] },
    },
  }

  test('팩이 기대는 팩은 적지 않아도 함께 오고 먼저 놓인다', () => {
    assert.deepEqual(expandPacks(layered, ['web']), ['ui', 'web'])
    assert.deepEqual(expandPacks(layered, ['web', 'lynx', 'ui']), ['ui', 'web', 'lynx'])
    assert.deepEqual(expandPacks(layered, ['solo', 'ghost']), ['solo'])
    assert.deepEqual(expandPacks(layered, []), [])
    // 순환에서 멈춘다. 알리는 일은 findPackProblems가 한다.
    const loop = { packs: { a: { requires: ['b'] }, b: { requires: ['a'] } } }
    assert.deepEqual(expandPacks(loop, ['a']).sort(), ['a', 'b'])
  })

  test('팩의 배정표 · 연결표 · 끼워 넣는 단계 · 지식 문서가 프로파일에 더해진다', () => {
    const applied = applyPacks(base, layered, ['web'])
    assert.deepEqual(applied.roster.map((r) => r.runner), ['specification', 'audit'])
    assert.deepEqual(applied.routing, [{ symptom: '포커스', owner: 'implementation' }])
    assert.deepEqual(applied.workflowExtensions[0].insert[0].runner, 'audit')
    assert.deepEqual(applied.knowledge, { a: './a.md', design: './DESIGN.md' })
    // 뒤에 오는 팩이 앞 팩의 스킬에 도구를 더한다.
    assert.deepEqual(applied.skills[0].run.tools, ['mcp__playwright'])
    assert.equal(applyPacks(base, layered, ['lynx']).skills[0].run.tools, undefined)
    // 고르지 않으면 아무것도 오지 않는다. 원본도 그대로다.
    const bare = applyPacks(base, layered, ['solo'])
    assert.equal(bare.workflowExtensions, undefined)
    assert.deepEqual(bare.skills, [])
    assert.deepEqual(bare.knowledge, { a: './a.md' })
    assert.equal(base.routing, undefined)
    assert.deepEqual(layered.packs.ui.skills[0].run, { tier: 'reader' })
  })

  test('모양이 틀린 팩 선언에서 죽거나 섞이지 않는다', () => {
    const odd = {
      packs: {
        a: { requires: 'ui', knowledge: 'DESIGN.md', skills: 'audit', roster: 'x' },
        ui: layered.packs.ui,
      },
    }
    // 문자열 requires를 글자 단위로 따라가지 않는다.
    assert.deepEqual(expandPacks(odd, ['a']), ['a'])
    const applied = applyPacks(base, odd, ['a'])
    assert.deepEqual(applied.knowledge, { a: './a.md' })
    assert.deepEqual(applied.roster, base.roster)
    assert.deepEqual(findPackProblems({ catalogs: [{ profile: base, catalog: odd }] }), [])
  })

  test('없는 팩에 기대거나 돌아오는 requires를 짚는다', () => {
    assert.deepEqual(findPackProblems({ catalogs: [{ profile: base, catalog: layered }] }), [])
    const broken = {
      packs: {
        a: { requires: ['b', 'ghost'] },
        b: { requires: ['a'] },
        // 기대지 않는 팩의 스킬에는 도구를 더할 수 없다.
        c: { agents: [{ id: 'audit', tools: ['mcp__playwright'] }] },
        ui: layered.packs.ui,
      },
    }
    assert.deepEqual(
      findPackProblems({ catalogs: [{ profile: base, catalog: broken }] }).map((p) => [p.problem, p.pack]),
      [
        ['unknown-requirement', 'a'],
        ['requirement-cycle', 'a'],
        ['requirement-cycle', 'b'],
        ['unknown-agent', 'c'],
      ],
    )
  })

  // 실제 선언. 프로파일에는 실행 환경에 묶인 것이 없고, 브라우저 도구는 웹 팩에만 있다.
  test('팩 목록의 base는 어느 저장소에나 붙는 넷만 받고, 프로파일 파일의 kind는 repository 하나다', async () => {
    const { default: Ajv } = await import('ajv/dist/2020.js')
    const ajv = new Ajv({ allErrors: true, strict: false })
    const contract = (name) =>
      JSON.parse(readFileSync(fileURLToPath(new URL(`../../packages/manifest-contracts/${name}`, import.meta.url)), 'utf8'))
    const profileSchema = contract('profile.schema.json')
    const validateProfile = ajv.compile(profileSchema)
    const validatePacks = ajv.compile(contract('packs.schema.json'))
    const ok = { schemaVersion: 1, namespace: 'x', packs: { web: { title: '웹' } } }
    assert.equal(validatePacks(ok), true)
    assert.equal(validatePacks({ ...ok, base: { roster: [], routing: [], knowledge: {}, git: {} } }), true)
    // 스킬 · 바인딩 · 끼워 넣는 단계가 base로 다시 올라오지 못한다 (ADR-0059 결정 2).
    for (const key of ['skills', 'bindings', 'workflowExtensions', 'testing', 'agents']) {
      assert.equal(validatePacks({ ...ok, base: { [key]: [] } }), false, key)
    }
    // 네임스페이스가 없으면 스킬 참조와 확장 토큰의 접두사를 정할 수 없다.
    assert.equal(validatePacks({ schemaVersion: 1, packs: ok.packs }), false)
    const profile = { schemaVersion: 1, id: 'x', kind: 'repository', namespace: 'x' }
    assert.equal(validateProfile(profile), true)
    assert.equal(validateProfile({ ...profile, kind: 'domain' }), false)
  })
  test('base가 없거나 모양이 틀려도 죽지 않고, 네임스페이스가 없으면 문서를 내지 않는다', () => {
    assert.equal(baseProfile(null), null)
    assert.equal(baseProfile({ packs: {} }), null)
    assert.deepEqual(Object.keys(baseProfile({ namespace: 'x', base: [] })).sort(), ['id', 'kind', 'namespace', 'schemaVersion', 'title'])
    const doc = baseProfile({ namespace: 'x', base: { roster: [{ unit: 'a', runner: 'b' }] } })
    assert.equal(doc.id, 'x')
    assert.deepEqual(doc.roster, [{ unit: 'a', runner: 'b' }])
  })
  test('프론트엔드 프로파일은 팩을 주입하지 않고 브라우저 자동화 도구는 웹 팩에만 있다', () => {
    // 도메인 프로파일 파일은 없다. 팩을 고르지 않아도 놓이는 것은 목록의 base다 (ADR-0059).
    const root = fileURLToPath(new URL('../../', import.meta.url))
    assert.equal(exFs.existsSync(join(root, 'profiles')), false)
    const catalog = readPackCatalog(root)
    const profile = baseProfile(catalog)
    assert.deepEqual(Object.keys(catalog.base).sort(), ['git', 'knowledge', 'roster', 'routing'])
    assert.equal(profile.kind, 'domain')
    assert.equal(profile.namespace, catalog.namespace)
    const text = (value) => JSON.stringify(value ?? null)

    assert.ok(!text(profile).includes('playwright'), '프로파일')
    assert.equal(profile.testing, undefined, '프로파일은 러너를 기본값으로 두지 않는다')
    // 프로파일에는 저장소가 고를 것이 없다 (ADR-0058).
    for (const field of ['agents', 'skills', 'bindings', 'workflowExtensions']) {
      assert.equal(profile[field], undefined, field)
    }
    assert.deepEqual(packIds(catalog), ['ui', 'project-design', 'supabase', 'posthog', 'web', 'react-native', 'lynx'])
    const environments = ['web', 'react-native', 'lynx']
    for (const [id, pack] of Object.entries(catalog.packs)) {
      assert.equal(text(pack).includes('playwright'), id === 'web', id)
      // 실행 환경과 서비스 팩은 의존성으로 제안된다. 나머지 둘은 저장소의 성격으로 고른다.
      assert.equal(pack.detect?.dependencies?.length > 0, !['ui', 'project-design'].includes(id), id)
      assert.deepEqual(pack.requires ?? [], environments.includes(id) ? ['ui'] : [], id)
    }
    // 팩은 모르는 계층을 적지 않는다.
    assert.equal(applyPacks(profile, catalog, ['lynx']).testing.layers.e2e, undefined)
    assert.deepEqual(findPackProblems({ catalogs: [{ profile, catalog }] }), [])
  })
}

// ---------------------------------------------------------------------------
// 사람이 부를 때만 도는 스킬 (ADR-0057)
// ---------------------------------------------------------------------------

const { findManualInserts: exManualInserts } = await import('../generators/executors.mjs')

test('manual이면 모델이 스스로 고르지 못하게 머리에 적는다', () => {
  const source = '---\nname: a\n---\n본문\n'
  assert.match(exFork(source, 'writer', { manual: true }).text, /\nbackground: false\ndisable-model-invocation: true\n---\n/)
  assert.doesNotMatch(exFork(source, 'writer').text, /disable-model-invocation/)
  // 원본이 직접 적으면 run과 어긋날 수 있다.
  assert.deepEqual(exFork('---\nname: a\ndisable-model-invocation: false\n---\n본문\n', 'writer'), {
    error: 'already-declared',
  })
})

test('manual 스킬을 흐름에 끼우면 짚는다', () => {
  const profile = {
    skills: [
      { id: 'inspect', run: { tier: 'reader', manual: true } },
      { id: 'audit', run: { tier: 'reader' } },
    ],
    workflowExtensions: [
      { workflow: '*', insert: [{ id: 'a11y', runner: 'audit' }, { id: 'peek', runner: 'inspect' }] },
    ],
  }
  assert.deepEqual(exManualInserts(profile), [{ skill: 'inspect', workflow: '*', insert: 'peek' }])
  assert.deepEqual(exManualInserts({}), [])
  // 깨진 선언에서 죽지 않는다. id 없는 스킬이 runner 없는 삽입과 짝지어지지도 않는다.
  const broken = {
    skills: [{ run: { tier: 'reader', manual: true } }],
    workflowExtensions: [null, { workflow: '*', insert: [null, { id: 'x' }] }],
  }
  assert.deepEqual(exManualInserts(broken), [])
})

test('프론트엔드 프로파일에는 역할이 없고 수동 넷은 manual 스킬이다', async () => {
  const read = (path) => exFs.readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8')
  // 넷은 팩에 있다 — design은 화면 팩, 셋은 프로젝트 설계 팩 (ADR-0058).
  const catalog = parseYaml(read('packs/packs.yaml'))
  const raw = (await import('./pack-catalog.mjs')).baseProfile(catalog)
  assert.equal(raw.agents, undefined)
  assert.deepEqual(catalog.packs['project-design'].skills.map((s) => s.id), [
    'project-design-inspect',
    'project-design-decide',
    'project-design-scaffold',
  ])
  const profile = (await import('./profile-packs.mjs')).applyPacks(raw, catalog, 'all')
  const tiers = { design: 'writer', 'project-design-inspect': 'reader', 'project-design-decide': 'writer', 'project-design-scaffold': 'writer' }
  for (const [id, tier] of Object.entries(tiers)) {
    const skill = profile.skills.find((s) => s.id === id)
    assert.equal(skill.run.tier, tier, id)
    assert.equal(skill.run.manual, true, id)
    assert.match(read(`.claude/skills/${id}/SKILL.md`), /^disable-model-invocation: true$/m, id)
    assert.doesNotMatch(read(`packs/skills/${id}/SKILL.md`), /^(context|disable-model-invocation):/m, id)
    assert.equal(exFs.existsSync(new URL(`../../.claude/agents/${id}.md`, import.meta.url)), false, id)
  }
  assert.deepEqual(exManualInserts(profile), [])
  // 조사는 쓰기 도구를 들지 않는다 (ADR-0010).
  assert.match(read('.claude/skills/project-design-inspect/SKILL.md'), /^agent: reader$/m)
  // 흐름에 끼는 접근성 점검은 manual이 아니다.
  assert.notEqual(profile.skills.find((s) => s.id === 'accessibility-audit').run.manual, true)
  // 역할이 사라졌으면 그 커맨드도 남지 않는다.
  for (const name of ['design', 'project-inspect', 'project-decide', 'project-scaffold']) {
    assert.equal(exFs.existsSync(new URL(`../../.claude/commands/${name}.md`, import.meta.url)), false, name)
  }
})

// ---------------------------------------------------------------- 앞 계층이 해당 없을 때 들어오는 길 (ADR-0060)
// 첫 실제 실행이 통합 설계 앞에서 섰다. 화면은 해당 없음이고 통합은 해당인 변경이었는데,
// 통합 설계는 화면 결과만 기다렸다.
{
  const 결과 = (layer, from) => ({ conditions: [{ evidence: `test.${layer}.result`, status: 'passed', from }] })
  const 해당없음 = (layer) => ({ conditions: [{ evidence: `test.${layer}.applicability`, status: 'not-applicable', from: 'specification' }] })

  test('앞 계층의 결과만 기다리는 계층 단계를 짚는다', () => {
    assert.deepEqual(
      findLayerEntriesBlockedByPreviousLayer([
        { id: 'integration-design', expectAnyOf: [결과('ui', 'ui-green'), 해당없음('integration')] },
      ]),
      [{ step: 'integration-design', layer: 'integration', previous: 'ui' }],
    )
  })
  test('앞 계층의 수동 검증 결과만 기다려도 짚는다', () => {
    const 수동 = { conditions: [{ evidence: 'test.integration.manual-result', status: 'passed', from: 'integration-green' }] }
    assert.deepEqual(
      findLayerEntriesBlockedByPreviousLayer([{ id: 'e2e-design', expectAnyOf: [수동, 해당없음('e2e')] }]),
      [{ step: 'e2e-design', layer: 'e2e', previous: 'integration' }],
    )
    assert.deepEqual(
      findLayerEntriesBlockedByPreviousLayer([{ id: 'e2e-design', expectAnyOf: [수동, 해당없음('integration'), 해당없음('e2e')] }]),
      [],
    )
  })
  test('해당 없음과 그 계층의 결과를 함께 요구하는 묶음은 길로 치지 않는다', () => {
    const 섞임 = { conditions: [...해당없음('ui').conditions, ...결과('ui', 'ui-green').conditions] }
    assert.deepEqual(
      findLayerEntriesBlockedByPreviousLayer([
        { id: 'integration-design', expectAnyOf: [결과('ui', 'ui-green'), 섞임, 해당없음('integration')] },
      ]),
      [{ step: 'integration-design', layer: 'integration', previous: 'ui' }],
    )
  })
  test('expect에서 앞 계층의 결과를 기다리면 묶음에 해당 없음이 있어도 짚는다', () => {
    const expect = 결과('ui', 'ui-green').conditions
    assert.deepEqual(
      findLayerEntriesBlockedByPreviousLayer([
        { id: 'integration-design', expect, expectAnyOf: [해당없음('integration')] },
        { id: 'integration-red', expect, expectAnyOf: [해당없음('ui'), 해당없음('integration')] },
      ]),
      [
        { step: 'integration-design', layer: 'integration', previous: 'ui' },
        { step: 'integration-red', layer: 'integration', previous: 'ui' },
      ],
    )
  })
  test('앞 계층의 해당 없음 묶음이 있으면 통과한다', () => {
    assert.deepEqual(
      findLayerEntriesBlockedByPreviousLayer([
        { id: 'integration-design', expectAnyOf: [결과('ui', 'ui-green'), 해당없음('ui'), 해당없음('integration')] },
      ]),
      [],
    )
  })
  test('unit 결과와 자기 계층의 결과는 대상이 아니다', () => {
    // 자기 계층의 결과는 들어오는 길이 아니다.
    assert.deepEqual(
      findLayerEntriesBlockedByPreviousLayer([
        { id: 'ui-scaffold', expectAnyOf: [결과('unit', 'unit-green'), 해당없음('ui')] },
        { id: 'e2e-design', expectAnyOf: [결과('e2e', 'e2e-red'), 해당없음('e2e')] },
        { id: 'review', expectAnyOf: [결과('ui', 'ui-green')] },
      ]),
      [],
    )
  })
  test('모양이 틀린 선언에서 죽지 않는다', () => {
    assert.deepEqual(findLayerEntriesBlockedByPreviousLayer(undefined), [])
    assert.deepEqual(
      findLayerEntriesBlockedByPreviousLayer([null, { id: 'ui-red', expectAnyOf: 'x' }, { id: 'e2e-red', expectAnyOf: [null, { conditions: 'x' }] }]),
      [],
    )
  })
  test('세 흐름 모두 앞 계층이 해당 없어도 다음 계층에 들어간다', () => {
    for (const name of ['change', 'bugfix', 'review']) {
      const { steps } = parseYaml(exFs.readFileSync(new URL(`../../workflows/${name}.yaml`, import.meta.url), 'utf8'))
      assert.deepEqual(findLayerEntriesBlockedByPreviousLayer(steps), [], name)
    }
  })
}
// ---------------------------------------------------------------- 끼운 단계 안내
// 흐름 명령이 워크플로 파일에 없는 단계를 알린다. 그 단계는 팩이 끼운다 (ADR-0059).
test('끼운 단계가 없으면 안내를 내지 않는다', () => {
  for (const none of [[], undefined, null]) assert.equal(renderInsertionNotice(none, 'packs/packs.yaml'), '')
})
test('모양이 틀린 원소는 세지 않고 죽지 않는다', () => {
  assert.equal(renderInsertionNotice([null, {}, { id: '' }, { id: 3 }], 'packs/packs.yaml'), '')
  const text = renderInsertionNotice([null, { profile: 'frontend', id: 'accessibility' }, {}], 'packs/packs.yaml')
  assert.ok(text.startsWith('**워크플로 파일에 없는 단계가 1개 더 있다.**'))
  assert.doesNotMatch(text, /undefined/)
})
test('끼운 단계의 개수 · 팩 목록 경로 · id를 입력 순서대로 적는다', () => {
  const text = renderInsertionNotice(
    [{ profile: 'frontend', id: 'accessibility' }, { profile: 'frontend', id: 'visual' }],
    'packs/packs.yaml',
  )
  assert.ok(text.startsWith('**워크플로 파일에 없는 단계가 2개 더 있다.**\n\n'))
  assert.ok(text.includes('- `packs/packs.yaml`의 팩이 `workflowExtensions`로 끼운다 — `accessibility` · `visual`\n\n'))
  assert.ok(text.endsWith('\n\n'))
})
test('끼운 단계 안내는 팩이 소유한다고 적고 프로파일 · 도메인이라는 말을 쓰지 않는다', () => {
  const text = renderInsertionNotice([{ profile: 'frontend', id: 'accessibility' }], 'packs/packs.yaml')
  assert.match(text, /삽입 지점은 팩이 소유하므로 그 파일에서 읽는다/)
  assert.match(text, /팩이 끼운 단계가 통째로 빠지고/)
  assert.doesNotMatch(text, /프로파일|도메인/)
})

// ---------------------------------------------------------------- 끼운 단계의 안내
// 첫 실제 실행에서 `npm run step -- change accessibility`가 "그런 단계가 없다"고 답했다.
// 기록은 됐는데 안내가 없어 그 단계만 선언을 직접 열어 봐야 했다.
{
  const { insertedStep } = await import('../briefing/step.mjs')
  const 흐름 = {
    id: 'change',
    steps: [
      { id: 'build', capability: 'implementation' },
      {
        id: 'documentation',
        capability: 'documentation',
        gate: 'require-x',
        dependsOn: ['build'],
        expectAnyOf: [{ conditions: [{ evidence: 'documentation-impact', status: 'required', from: 'build' }] }],
      },
    ],
  }
  const 끼움 = (mode) => [{
    id: 'frontend',
    workflowExtensions: [{
      workflow: '*',
      insert: [{
        id: 'accessibility',
        runner: 'accessibility-audit',
        mode,
        anchorCapability: 'documentation',
        produces: ['frontend:a11y.audited'],
        evidence: [{ kind: 'review-findings', required: true, artifactRequired: true }],
        completion: { requiresEvidence: ['review-findings'] },
        note: '지적만 낸다.\n둘째 줄.',
      }],
    }],
  }]
  const 안내 = (mode, evidence) => buildStepBriefing({
    workflow: 흐름,
    stepId: 'accessibility',
    capabilities: new Map(),
    profiles: 끼움(mode),
    gates: new Map(),
    evidence,
    evidenceVocabulary: { 'review-findings': { statuses: ['recorded'] } },
  })

  test('앞에 끼운 단계는 앵커 단계의 선행 · 게이트 · 전이 조건을 그대로 받는다', () => {
    const b = 안내('before')
    assert.deepEqual(b.inserted, { by: 'frontend', mode: 'before', anchor: 'documentation', runner: 'accessibility-audit', note: '지적만 낸다.\n둘째 줄.' })
    assert.deepEqual(b.dependsOn, ['build'])
    assert.deepEqual(b.gates.map((g) => g.name), ['require-x'])
    assert.equal(b.expectAnyOf.length, 1)
    assert.deepEqual(b.evidence, [{ kind: 'review-findings', required: true, artifactRequired: true, statuses: ['recorded'] }])
    assert.deepEqual(b.completion, { requiresEvidence: ['review-findings'] })
    assert.deepEqual(b.produces, ['frontend:a11y.audited'])
    assert.equal(b.matches, null)
  })
  test('뒤에 끼운 단계는 앵커 단계가 끝나기를 기다릴 뿐이다', () => {
    const b = 안내('after')
    assert.deepEqual(b.dependsOn, ['documentation'])
    assert.deepEqual(b.gates, [])
    assert.deepEqual(b.expectAnyOf, [])
  })
  test('끼운 단계의 전이 조건도 증거와 대조한다', () => {
    const b = 안내('before', [{ kind: 'documentation-impact', status: 'required', step: 'build' }])
    assert.equal(b.anyOfMatches.length, 1)
    assert.ok(b.anyOfMatches[0][0].found)
  })
  test('끼운 단계의 안내는 어디에 누가 끼웠는지와 적는 법을 보여 준다', () => {
    const text = renderStepBriefing(안내('before'))
    // 끼운 단계도 진행 순서에 들어가 자기 번호를 받는다: build, accessibility, documentation.
    assert.match(text, /^단계 {2}accessibility {3}\(change 2\/3 · 팩이 끼운 단계 — documentation 앞\)/)
    assert.match(text, /실행자 {2}accessibility-audit {3}\(팩 목록 frontend\)/)
    assert.match(text, /지적만 낸다\./)
    assert.doesNotMatch(text, /둘째 줄/)
    assert.match(text, /먼저 있어야 하는 것 {2}\(documentation 단계와 같다\)/)
    assert.match(text, /npm run record -- change accessibility review-findings recorded --summary/)
    assert.match(renderStepBriefing(안내('after')), /documentation 뒤\)/)
    // 공백뿐인 메모는 줄을 만들지 않는다.
    const blank = 안내('before')
    blank.inserted.note = '   '
    assert.match(renderStepBriefing(blank), /팩 목록 frontend\)\n\n먼저 있어야 하는 것/)
  })
  test('끼운 단계의 증거는 안 적으면 필수이고, 선택이라고 적은 것은 그대로다', () => {
    const profiles = 끼움('before')
    profiles[0].workflowExtensions[0].insert[0].evidence = [{ kind: 'a' }, { kind: 'b', required: false }, null]
    const b = buildStepBriefing({ workflow: 흐름, stepId: 'accessibility', capabilities: new Map(), profiles })
    assert.deepEqual(b.evidence, [{ kind: 'a', required: true }, { kind: 'b', required: false }])
    const text = renderStepBriefing(b)
    assert.match(text, /a {25}필수/)
    assert.match(text, /b {25}선택/)
  })
  test('워크플로에도 팩에도 없는 단계는 안내가 없다', () => {
    assert.equal(buildStepBriefing({ workflow: 흐름, stepId: 'nope', capabilities: new Map(), profiles: 끼움('before') }), null)
    // 앵커가 이 흐름에 없으면 끼워지지 않는다.
    const 판정만 = { id: 'review', steps: [{ id: 'unit', capability: 'test-execution' }] }
    assert.equal(buildStepBriefing({ workflow: 판정만, stepId: 'accessibility', capabilities: new Map(), profiles: 끼움('before') }), null)
  })
  test('끼운 단계의 선언이 모양이 틀려도 죽지 않는다', () => {
    const profiles = [{ id: 'x', workflowExtensions: [{ workflow: '*', insert: [{ id: 'a', anchorCapability: 'documentation', evidence: 'x', produces: 3, note: 7 }] }] }]
    const found = insertedStep(흐름, 'a', profiles)
    assert.deepEqual([found.evidence, found.produces, found.note, found.anchor.id], [[], [], undefined, 'documentation'])
    assert.doesNotThrow(() => renderStepBriefing(buildStepBriefing({ workflow: 흐름, stepId: 'a', capabilities: new Map(), profiles })))
  })
}

// ---------------------------------------------------------------- 안내의 머리줄은 Git 단계를 빼고 센다
// Git 단계는 수동이고 서로 연쇄하지 않아 진행 순서에 속하지 않는다. 팩이 끼운 단계는 속한다.
// 계약: docs/specs/briefing-step-count.md (C1 · C2 · C3 · C4 · C5)
{
  const { readFileSync } = await import('node:fs')
  const impl = (id) => ({ id, capability: 'implementation' })
  const doc = (id = 'documentation') => ({ id, capability: 'documentation' })
  const git = (id) => ({ id, capability: 'git-operations' })
  const flow = (...steps) => ({ id: 'change', steps })
  const insertion = (over = {}) => ({
    id: 'accessibility',
    runner: 'accessibility-audit',
    mode: 'before',
    anchorCapability: 'documentation',
    ...over,
  })
  const pack = (inserts, workflow = '*') => [{ id: 'frontend', workflowExtensions: [{ workflow, insert: inserts }] }]
  const at = (workflow, id, profiles) => stepPosition(workflow, id, profiles)

  // U1
  test('stepPosition: Git 단계가 없는 흐름은 선언 순서의 자리와 개수를 낸다', () => {
    assert.deepEqual(at(워크플로, 'logic'), { index: 2, total: 2 })
    assert.deepEqual(at(워크플로, 'spec'), { index: 1, total: 2 })
  })

  // U2
  test('stepPosition: Git 단계는 순서에서 빠지고 그 뒤의 단계는 Git을 뺀 자리를 받는다', () => {
    const f = flow(impl('a'), git('g1'), impl('b'), git('g2'), impl('c'))
    assert.deepEqual(at(f, 'a'), { index: 1, total: 3 })
    assert.deepEqual(at(f, 'b'), { index: 2, total: 3 })
    assert.deepEqual(at(f, 'c'), { index: 3, total: 3 })
    assert.equal(at(f, 'g1'), null)
    assert.equal(at(f, 'g2'), null)
  })

  // U3
  test('stepPosition: 앞에 끼운 단계는 앵커의 자리를 받고 앵커는 하나 밀린다', () => {
    const f = flow(impl('build'), doc(), git('commit'))
    const profiles = pack([insertion()])
    assert.deepEqual(at(f, 'build', profiles), { index: 1, total: 3 })
    assert.deepEqual(at(f, 'accessibility', profiles), { index: 2, total: 3 })
    assert.deepEqual(at(f, 'documentation', profiles), { index: 3, total: 3 })
    // 팩이 없으면 개수에 들지 않는다.
    assert.deepEqual(at(f, 'documentation', []), { index: 2, total: 2 })
    assert.equal(at(f, 'accessibility', []), null)
  })

  test('stepPosition: 한 자리에 여럿이 끼면 프로파일 → 확장 → insert 선언 순서다', () => {
    const f = flow(impl('build'), doc())
    const profiles = [
      { id: 'p1', workflowExtensions: [{ workflow: '*', insert: [insertion({ id: 'one' }), insertion({ id: 'two' })] }, { workflow: 'change', insert: [insertion({ id: 'three' })] }] },
      { id: 'p2', workflowExtensions: [{ workflow: '*', insert: [insertion({ id: 'four' })] }] },
    ]
    const order = ['one', 'two', 'three', 'four'].map((id) => at(f, id, profiles).index)
    assert.deepEqual(order, [2, 3, 4, 5])
    assert.deepEqual(at(f, 'documentation', profiles), { index: 6, total: 6 })
  })

  // U4
  test('stepPosition: after · parallel-with로 끼운 단계는 앵커 바로 다음 자리다', () => {
    for (const mode of ['after', 'parallel-with']) {
      const f = flow(impl('build'), doc(), impl('final'))
      const profiles = pack([insertion({ mode })])
      assert.deepEqual(at(f, 'documentation', profiles), { index: 2, total: 4 }, mode)
      assert.deepEqual(at(f, 'accessibility', profiles), { index: 3, total: 4 }, mode)
      assert.deepEqual(at(f, 'final', profiles), { index: 4, total: 4 }, mode)
    }
  })

  test('stepPosition: mode가 없거나 모르는 값이면 뒤에 놓는다', () => {
    const f = flow(impl('build'), doc())
    for (const mode of [undefined, 'sideways']) {
      const profiles = pack([insertion({ mode })])
      assert.deepEqual(at(f, 'accessibility', profiles), { index: 3, total: 3 }, String(mode))
    }
  })

  // U5
  test('stepPosition: workflow "*" 삽입은 센다. 다른 흐름에만 걸리는 삽입은 세지 않는다', () => {
    const f = flow(impl('build'), doc())
    assert.deepEqual(at(f, 'documentation', pack([insertion()], '*')), { index: 3, total: 3 })
    assert.deepEqual(at(f, 'documentation', pack([insertion()], 'change')), { index: 3, total: 3 })
    const other = pack([insertion()], 'bugfix')
    assert.deepEqual(at(f, 'documentation', other), { index: 2, total: 2 })
    assert.equal(at(f, 'accessibility', other), null)
  })

  // U6
  test('stepPosition: 앵커 조건에 단계 둘이 맞아도 한 번만 세고 첫 앵커 앞에 놓는다', () => {
    const f = flow(impl('s1'), impl('s2'))
    const profiles = pack([insertion({ id: 'x', anchorCapability: 'implementation' })])
    assert.deepEqual(at(f, 'x', profiles), { index: 1, total: 3 })
    assert.deepEqual(at(f, 's1', profiles), { index: 2, total: 3 })
    assert.deepEqual(at(f, 's2', profiles), { index: 3, total: 3 })
    // anchorStep이 있으면 그 단계에만 붙는다.
    const pinned = pack([insertion({ id: 'x', anchorCapability: 'implementation', anchorStep: 's2' })])
    assert.deepEqual(at(f, 's1', pinned), { index: 1, total: 3 })
    assert.deepEqual(at(f, 'x', pinned), { index: 2, total: 3 })
    assert.deepEqual(at(f, 's2', pinned), { index: 3, total: 3 })
  })

  test('stepPosition: 같은 id의 삽입은 먼저 나온 것만 세고, id 없는 삽입은 세지 않는다', () => {
    const f = flow(impl('build'), doc())
    const profiles = pack([insertion({ id: 'x' }), insertion({ id: 'x', mode: 'after' }), insertion({ id: undefined })])
    assert.deepEqual(at(f, 'x', profiles), { index: 2, total: 3 })
    assert.deepEqual(at(f, 'documentation', profiles), { index: 3, total: 3 })
  })

  // U7
  test('stepPosition: Git 단계를 앵커로 끼운 단계는 번호를 받고 개수에 들어간다', () => {
    const f = flow(impl('build'), git('commit'))
    const profiles = pack([insertion({ id: 'x', anchorCapability: 'git-operations' })])
    assert.deepEqual(at(f, 'x', profiles), { index: 2, total: 2 })
    assert.deepEqual(at(f, 'build', profiles), { index: 1, total: 2 })
    assert.equal(at(f, 'commit', profiles), null)
    const afterGit = pack([insertion({ id: 'y', mode: 'after', anchorCapability: 'git-operations' })])
    assert.deepEqual(at(f, 'y', afterGit), { index: 2, total: 2 })
  })

  // U8
  test('stepPosition: 없는 id는 null이고, 입력이 비어도 던지지 않는다', () => {
    const f = flow(impl('build'), doc())
    assert.equal(at(f, '없다'), null)
    assert.equal(at(f, '없다', pack([insertion()])), null)
    assert.deepEqual(at(f, 'build', null), at(f, 'build', undefined))
    assert.doesNotThrow(() => at(undefined, 'build'))
    assert.doesNotThrow(() => at(null, 'build', null))
    assert.doesNotThrow(() => at({ id: 'change' }, 'build', null))
    assert.doesNotThrow(() => at({ id: 'change', steps: null }, 'build', [null, {}]))
    assert.equal(at(undefined, 'build'), null)
    assert.equal(at({ id: 'change' }, 'build'), null)
  })

  // U9
  test('stepPosition: 실제 워크플로의 개수는 팩 없이 Git 단계를 뺀 수다', async () => {
    const load = (name) => parseYaml(readFileSync(new URL(`../../workflows/${name}.yaml`, import.meta.url), 'utf8'))
    const expected = { 'change-light': 15, change: 24, bugfix: 24, 'bugfix-light': 7, review: 5 }
    const { existsSync: present } = await import('node:fs')
    for (const name of Object.keys(expected)) {
      assert.equal(present(new URL(`../../workflows/${name}.yaml`, import.meta.url)), true, `workflows/${name}.yaml이 있다`)
    }
    for (const [name, total] of Object.entries(expected)) {
      const wf = load(name)
      const rest = wf.steps.filter((s) => s.capability !== 'git-operations')
      assert.equal(rest.length, total, `${name}의 Git 아닌 단계 수`)
      rest.forEach((s, i) => assert.deepEqual(at(wf, s.id, []), { index: i + 1, total }, `${name}/${s.id}`))
      for (const s of wf.steps.filter((x) => x.capability === 'git-operations')) {
        assert.equal(at(wf, s.id, []), null, `${name}/${s.id}는 Git 단계다`)
      }
    }
    assert.deepEqual(at(load('change-light'), 'logic-scaffold', []), { index: 3, total: 15 })
    assert.deepEqual(at(load('change-light'), 'review', []), { index: 15, total: 15 })
    assert.deepEqual(at(load('change'), 'review', []), { index: 24, total: 24 })
  })

  // 브리핑과 머리줄 공통 픽스처 — build, documentation, commit(Git)
  const 흐름셋 = flow(impl('build'), doc(), git('commit'))
  const 브리핑 = (stepId, profiles) => buildStepBriefing({ workflow: 흐름셋, stepId, capabilities: new Map(), profiles })

  // U11
  test('buildStepBriefing: Git 단계의 position은 null이고 나머지 안내는 그대로 채운다', () => {
    const b = 브리핑('commit')
    assert.equal(b.position, null)
    assert.equal(b.capability, 'git-operations')
    assert.equal(b.workflow, 'change')
    assert.equal(b.step, 'commit')
    assert.ok(Array.isArray(b.agents) && Array.isArray(b.evidence) && Array.isArray(b.insertions))
    assert.equal('inserted' in b, false)
  })

  test('buildStepBriefing: Git 단계가 아닌 워크플로 단계는 Git을 뺀 자리를 받는다', () => {
    assert.deepEqual(브리핑('documentation').position, { index: 2, total: 2 })
    assert.deepEqual(브리핑('documentation', pack([insertion()])).position, { index: 3, total: 3 })
  })

  // U12
  test('buildStepBriefing: 끼운 단계의 position은 { index, total } 둘뿐이다', () => {
    const b = 브리핑('accessibility', pack([insertion()]))
    assert.deepEqual(b.position, { index: 2, total: 3 })
    assert.deepEqual(Object.keys(b.position).sort(), ['index', 'total'])
    assert.equal(b.inserted.anchor, 'documentation')
    assert.equal(b.capability, null)
  })

  // U13
  test('renderStepBriefing: Git 단계가 아닌 단계의 첫 줄은 「흐름 index/total」이다', () => {
    const b = buildStepBriefing({ workflow: 워크플로, stepId: 'logic', capabilities: 역량 })
    assert.match(renderStepBriefing(b), /^단계 {2}logic {3}\(change 2\/2\)$/m)
  })

  // U14
  test('renderStepBriefing: Git 단계의 첫 줄은 번호 없이 「흐름 · Git 단계」다', () => {
    const text = renderStepBriefing(브리핑('commit'))
    assert.equal(text.split('\n')[0], '단계  commit   (change · Git 단계)')
    const headers = text.split('\n').filter((l) => l.startsWith('단계 '))
    assert.equal(headers.length, 1)
    assert.doesNotMatch(headers[0], /\d+\/\d+\)/)
  })

  test('renderStepBriefing: 렌더는 position이 null인지만 본다', () => {
    const b = { ...브리핑('build'), position: null }
    assert.equal(renderStepBriefing(b).split('\n')[0], '단계  build   (change · Git 단계)')
  })

  // U15 (기존 「끼운 단계의 안내는 …」의 단언은 번호를 넣은 모양으로 고쳤다)
  test('renderStepBriefing: 끼운 단계의 첫 줄은 번호와 「팩이 끼운 단계」를 함께 보인다', () => {
    const profiles = pack([insertion()])
    assert.equal(
      renderStepBriefing(브리핑('accessibility', profiles)).split('\n')[0],
      '단계  accessibility   (change 2/3 · 팩이 끼운 단계 — documentation 앞)',
    )
    const after = pack([insertion({ mode: 'after' })])
    assert.equal(
      renderStepBriefing(브리핑('accessibility', after)).split('\n')[0],
      '단계  accessibility   (change 3/3 · 팩이 끼운 단계 — documentation 뒤)',
    )
    const parallel = pack([insertion({ mode: 'parallel-with' })])
    assert.equal(
      renderStepBriefing(브리핑('accessibility', parallel)).split('\n')[0],
      '단계  accessibility   (change 3/3 · 팩이 끼운 단계 — documentation 와 함께)',
    )
  })

  // U16
  test('renderStepBriefing: position이 null인 끼운 단계 객체도 던지지 않고 번호 없이 낸다', () => {
    const b = { ...브리핑('accessibility', pack([insertion()])), position: null }
    let text
    assert.doesNotThrow(() => { text = renderStepBriefing(b) })
    assert.equal(text.split('\n')[0], '단계  accessibility   (change · 팩이 끼운 단계 — documentation 앞)')
  })
}

// ---------------------------------------------------------------- 계층은 도구나 파일로 갈린다 (ADR-0061)
// 러너 하나로 모든 계층을 도는 저장소는 계층을 적을 수 없었다. 하네스 자신이 그랬고,
// 첫 실제 실행에서 쓰지 않는 라이브러리 이름을 덧붙여 우회했다.
{
  const 계층 = (libraries, filePatterns) => ({ libraries, ...(filePatterns ? { filePatterns } : {}) })

  test('라이브러리가 다르면 파일 패턴 없이도 갈린다', () => {
    assert.deepEqual(findIndistinctLayers({ unit: 계층(['vitest']), e2e: 계층(['@playwright/test']) }), [])
  })
  test('라이브러리가 같아도 두 계층의 파일 패턴이 다르면 갈린다', () => {
    assert.deepEqual(
      findIndistinctLayers({
        unit: 계층(['node:test'], ['test/unit/**']),
        integration: 계층(['node:test'], ['test/integration/**']),
        e2e: 계층(['node:test'], ['test/e2e/**']),
      }),
      [],
    )
  })
  test('라이브러리가 같은데 한쪽이라도 파일 패턴이 없으면 짚는다', () => {
    assert.deepEqual(
      findIndistinctLayers({ unit: 계층(['node:test'], ['a/**']), integration: 계층(['node:test']) }),
      [{ layer: 'integration', other: 'unit', reason: 'no-file-patterns' }],
    )
    assert.deepEqual(
      findIndistinctLayers({ unit: 계층(['node:test'], []), integration: 계층(['node:test'], ['b/**']) }),
      [{ layer: 'integration', other: 'unit', reason: 'no-file-patterns' }],
    )
  })
  test('라이브러리가 같고 같은 패턴을 함께 적으면 짚는다', () => {
    assert.deepEqual(
      findIndistinctLayers({ unit: 계층(['node:test'], ['t/**', 'a/**']), integration: 계층(['node:test'], ['b/**', 't/**']) }),
      [{ layer: 'integration', other: 'unit', reason: 'shared-file-pattern', pattern: 't/**' }],
    )
  })
  test('셋째 계층은 앞의 둘 모두와 견준다', () => {
    assert.deepEqual(
      findIndistinctLayers({
        unit: 계층(['node:test'], ['a/**']),
        integration: 계층(['node:test'], ['b/**']),
        e2e: 계층(['node:test'], ['b/**']),
      }),
      [{ layer: 'e2e', other: 'integration', reason: 'shared-file-pattern', pattern: 'b/**' }],
    )
  })
  test('수동 계층과 모양이 틀린 선언은 대상이 아니고 죽지 않는다', () => {
    assert.deepEqual(findIndistinctLayers({ integration: { manual: {} }, e2e: { manual: {} } }), [])
    assert.deepEqual(findIndistinctLayers(undefined), [])
    assert.deepEqual(findIndistinctLayers([]), [])
    assert.deepEqual(findIndistinctLayers({ unit: null, ui: 'x', e2e: { libraries: ['a'], filePatterns: 'x' } }), [])
  })
  test('구분되지 않는 이유를 고칠 방법과 함께 말한다', () => {
    assert.match(describeIndistinctLayers({ other: 'unit', reason: 'no-file-patterns' }), /unit와 같은 라이브러리 집합이다.*filePatterns를 적어/)
    assert.match(describeIndistinctLayers({ other: 'unit', reason: 'shared-file-pattern', pattern: 't/**' }), /"t\/\*\*"도 같다/)
  })
}

// ---------------------------------------------------------------- 하네스 자신의 프로파일 (ADR-0062)
// 하네스가 자기 흐름을 이 저장소에서 돌린다. 첫 실제 실행은 임시 프로파일로 했다.
{
  const own = parseYaml(exFs.readFileSync(new URL(`../../${OWN_PROFILE}`, import.meta.url), 'utf8'))

  test('하네스 자신의 명령은 자기 프로파일을 가리킨다', () => {
    const script = 'npm run step -- <workflow> <step> [--profile <경로>] [--run <runId>]'
    for (const harnessPath of [null, '.']) {
      assert.equal(
        toolScript({ name: 'step', script }, harnessPath),
        'npm run step -- <workflow> <step> --profile .agent-harness/profile.yaml [--run <runId>]',
      )
    }
    // 소비 저장소로 낼 때는 그 저장소의 프로파일이다.
    assert.match(toolScript({ name: 'step', script }, '.agent-harness/harness'), /--profile '?\.\.\/\.\.\/\.agent-harness\/profile\.yaml/)
  })
  test('자기 프로파일의 명령이 가리키는 테스트 파일이 있다', () => {
    for (const layer of ['unit', 'integration', 'e2e']) {
      const command = own.commands[`test.${layer}`].command
      // 마지막 인자가 아니라 테스트 파일을 찾는다. 뒤에 옵션이 붙어도 본다 (#149 리뷰).
      const file = command.split(' ').find((arg) => arg.endsWith('.mjs'))
      assert.ok(file, command)
      assert.ok(exFs.existsSync(new URL(`../../${file}`, import.meta.url)), command)
    }
  })
  test('자기 프로파일은 러너 하나를 파일로 가르고 화면 계층을 적지 않는다', () => {
    assert.equal(own.kind, 'repository')
    assert.deepEqual(own.packs, [])
    assert.deepEqual(Object.keys(own.testing.layers), ['unit', 'integration', 'e2e'])
    assert.deepEqual(findIndistinctLayers(own.testing.layers), [])
    assert.equal(own.commands['test.ui'], undefined)
  })
}
// ---------------------------------------------------------------- 역할의 반환 (ADR-0047)
// 역할을 나눠 불러도 부른 쪽 컨텍스트는 줄지 않았다. 스무 개의 반환이 전부 쌓였고,
// 역할 문서는 무엇을 넣지 않는지 말하지 않았다. 새 역할을 추가하면서 이 절을 빠뜨리면
// 그 역할의 반환만 다시 길어진다.
test('모든 역할 문서에 반환 규칙이 있다', async () => {
  const { readFileSync, readdirSync, existsSync } = await import('node:fs')
  const root = new URL('../../capabilities/', import.meta.url)
  // 사용자와 대화하는 역할이고 반환하는 스펙 문서가 산출 전체다 (ADR-0047 결정 2).
  const exempt = new Set(['requirements/agents/discussion.md'])
  const missing = []
  let seen = 0
  for (const capability of readdirSync(root)) {
    const dir = new URL(`${capability}/agents/`, root)
    if (!existsSync(dir)) continue
    for (const name of readdirSync(dir).filter((n) => n.endsWith('.md'))) {
      const key = `${capability}/agents/${name}`
      if (exempt.has(key)) continue
      seen += 1
      const text = readFileSync(new URL(name, dir), 'utf8')
      if (!/^## 반환 — .*\(ADR-0047\)\r?$/m.test(text) || !text.includes('넣지 않는 것:')) missing.push(key)
    }
  }
  assert.ok(seen >= 7, `역할 문서를 ${seen}개만 찾았다`)
  assert.deepEqual(missing, [])
})
// ---------------------------------------------------------------- 추론 확인 (ADR-0048)
// 완결성 검사는 89번 통과하고 한 번도 실패하지 않았다. 미확인 추론을 비고에 적으면
// 통과하는 절이 있었다. 그 절이 돌아오거나, 미확인을 뜻하는 값이 생기면 문이 다시 열린다.
{
  const { readFileSync } = await import('node:fs')
  const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8')

  test('미확인 추론을 뜻하는 status가 없다', () => {
    const { evidence } = JSON.parse(read('packages/manifest-contracts/vocabulary.json'))
    assert.deepEqual(evidence['inference-confirmation'].statuses, ['none', 'confirmed'])
  })

  test('요구사항 단계는 추론 확인 증거 없이 끝나지 않는다', () => {
    const capability = parseYaml(read('capabilities/requirements/capability.yaml'))
    assert.ok(capability.completion.requiresEvidence.includes('inference-confirmation'))
    assert.ok(capability.evidence.some((e) => e.kind === 'inference-confirmation' && e.required))
  })

  test('change · bugfix의 specification은 추론 확인을 전이 조건으로 본다', () => {
    for (const name of ['change', 'bugfix']) {
      const step = parseYaml(read(`workflows/${name}.yaml`)).steps.find((s) => s.id === 'specification')
      assert.equal(step.expect, undefined, `${name}: expect만으로는 추론 확인을 못 본다`)
      const statuses = []
      for (const { conditions } of step.expectAnyOf) {
        assert.ok(
          conditions.some((c) => c.evidence === 'completeness-check' && c.status === 'passed'),
          `${name}: 완결성 검사를 보지 않는 분기가 있다`,
        )
        const confirmation = conditions.find((c) => c.evidence === 'inference-confirmation')
        assert.ok(confirmation, `${name}: 추론 확인을 보지 않는 분기가 있다`)
        assert.equal(confirmation.from, 'requirements')
        statuses.push(confirmation.status)
      }
      assert.deepEqual(statuses.sort(), ['confirmed', 'none'])
    }
  })

  // 단일 출처와 그것을 요약하는 문서가 갈라져 있었다. 실행은 문구를 따랐다.
  test('비고에 적으면 통과한다는 절이 어디에도 없다', () => {
    for (const path of [
      'packages/boundary-contracts/requirements-spec/SKILL.md',
      'capabilities/requirements/hooks/completeness-gate.md',
      'capabilities/requirements/agents/discussion.md',
    ]) {
      const text = read(path)
      assert.doesNotMatch(text, /확인을 받았거나/, path)
      assert.doesNotMatch(text, /확인됐거나/, path)
    }
  })
}
// ---------------------------------------------------------------- 계약을 두는 곳 (ADR-0046)
// 계약 123개가 무시되는 실행 폴더에 쌓였다. 역할 문서의 "기존 폴더 구조에 맞춘다"가
// 그렇게 풀렸다. 자리를 선언하게 하고, 커밋되지 않는 자리는 선언에서 막는다.
test('커밋되지 않는 자리를 계약 폴더로 선언하면 검출한다', () => {
  for (const dir of [
    '.harness/runs',
    '.agent-harness/work',
    './.agent-harness/work/x',
    '.git/specs',
    'docs/.harness',
    'apps/web/.agent-harness/work',
  ]) {
    assert.equal(findSpecificationDirectoryProblem(dir), 'untracked-root', dir)
  }
  assert.equal(findSpecificationDirectoryProblem('/tmp/specs'), 'absolute')
  assert.equal(findSpecificationDirectoryProblem('~/specs'), 'absolute')
  assert.equal(findSpecificationDirectoryProblem('docs/../../specs'), 'escapes-repository')
})

test('추적될 수 있는 자리는 지적하지 않는다', () => {
  for (const dir of ['docs/specs', './docs/specs/', 'apps/web/docs/specs', DEFAULT_SPECIFICATION_DIRECTORY]) {
    assert.equal(findSpecificationDirectoryProblem(dir), null, dir)
  }
  // 없으면 기본값을 쓴다. 지적할 것이 없다.
  assert.equal(findSpecificationDirectoryProblem(undefined), null)
})

test('브리핑은 계약을 쓰는 단계와 읽는 단계에 자리를 낸다', () => {
  const wf = {
    id: 'w',
    steps: [
      { id: 'spec', capability: 'specification' },
      { id: 'impl', capability: 'implementation', dependsOn: ['spec'] },
      { id: 'git', capability: 'git-operations' },
    ],
  }
  const caps = new Map([
    ['specification', { produces: ['specification.contract'] }],
    ['implementation', { requires: ['specification.contract'] }],
    ['git-operations', {}],
  ])
  const brief = (stepId, profiles) =>
    renderStepBriefing(buildStepBriefing({ workflow: wf, stepId, capabilities: caps, profiles }))

  assert.match(brief('spec', []), /계약을 둘 곳\n\s+docs\/specs\/\s+←\s+기본값/)
  assert.match(brief('impl', []), /계약이 있는 곳/)
  assert.doesNotMatch(brief('git', []), /계약/)

  // 저장소 프로파일이 도메인보다 먼저다.
  const profiles = [
    { id: 'frontend', kind: 'domain', specification: { directory: 'specs' } },
    { id: 'app', kind: 'repository', specification: { directory: 'apps/web/docs/specs' } },
  ]
  assert.match(brief('spec', profiles), /apps\/web\/docs\/specs\/\s+←\s+app/)

  // 끝에 슬래시를 붙여 적어도 두 번 찍지 않는다.
  const trailing = [{ id: 'app', kind: 'repository', specification: { directory: 'docs/specs/' } }]
  assert.doesNotMatch(brief('spec', trailing), /specs\/\//)

  // 검증을 거치지 않은 선언도 읽는다. 커밋되지 않는 자리는 권하지 않고 틀렸다고 말한다.
  const bad = [{ id: 'app', kind: 'repository', specification: { directory: '.harness/specs' } }]
  assert.match(brief('spec', bad), /정할 수 없다 — app의 specification\.directory "\.harness\/specs"는 쓸 수 없는 자리다 \(untracked-root\)/)
  assert.doesNotMatch(brief('spec', bad), /커밋되는 자리다/)
  assert.match(brief('impl', bad), /계약이 있는 곳\n\s+정할 수 없다/)
})

// ---------------------------------------------------------------- 최종 검증과 판정 (ADR-0043)
// 실패 판정인 채 PR이 나간 것은 선언에 그 조건이 없었기 때문이다. 조건을 지우면
// 워크플로는 여전히 유효하고 아무도 모른다 — 그래서 선언 자체를 고정한다.
test('change · bugfix는 최종 검증을 거쳐 판정하고, 통과 판정이 있어야 PR 단계로 간다', async () => {
  const { readFileSync } = await import('node:fs')
  for (const name of ['change', 'bugfix']) {
    const wf = parseYaml(readFileSync(new URL(`../../workflows/${name}.yaml`, import.meta.url), 'utf8'))
    const step = (id) => wf.steps.find((s) => s.id === id)

    assert.equal(step('final-verification')?.variant, 'final', `${name}: final-verification`)
    assert.deepEqual(step('review').dependsOn, ['final-verification'], `${name}: review.dependsOn`)
    assert.ok(
      (step('review').expectAnyOf ?? []).some((g) =>
        g.conditions.some((c) => c.evidence === 'test.final.result' && c.status === 'passed' && c.from === 'final-verification'),
      ),
      `${name}: review가 test.final.result를 보지 않는다`,
    )
    for (const id of ['pr-create', 'pr-update']) {
      assert.deepEqual(
        step(id).expect,
        [{ evidence: 'review-verdict', status: 'passed', from: 'review' }],
        `${name}: ${id}가 판정을 보지 않는다`,
      )
    }
  }
})

test('판정 값은 passed · failed 둘뿐이다', async () => {
  const { readFileSync } = await import('node:fs')
  const vocabulary = JSON.parse(
    readFileSync(new URL('../../packages/manifest-contracts/vocabulary.json', import.meta.url), 'utf8'),
  )
  assert.deepEqual(vocabulary.evidence['review-verdict'].statuses, ['passed', 'failed'])
})

// ---------------------------------------------------------------- 역할은 한 작업 폴더에서 (ADR-0063)
// 코어 역할을 따로 돌려 본 두 번 모두 흐름이 4번째 단계를 넘지 못했다. 테스트를 쓰는
// 역할은 격리 폴더에 쓰고, 다음 단계의 러너는 주 작업 폴더에서 돌았다.
test('격리된 역할의 단계에 다음 단계가 기대면 검출한다', () => {
  const caps = new Map([
    ['test-design', { entrypoints: { agents: [{ id: 'tester', isolation: 'worktree' }] } }],
    ['test-execution', { entrypoints: { agents: [{ id: 'test-runner' }] } }],
  ])
  const flow = (steps) => new Map([['change', { steps }]])
  const chained = [
    { id: 'unit-design', capability: 'test-design' },
    { id: 'unit-red', capability: 'test-execution', dependsOn: ['unit-design'] },
  ]
  assert.deepEqual(findIsolatedRolesFeedingLaterSteps(flow(chained), caps), [
    { workflow: 'change', step: 'unit-design', agent: 'tester', next: 'unit-red' },
  ])
  // 아무도 기대지 않는 끝 단계는 대상이 아니다.
  assert.deepEqual(findIsolatedRolesFeedingLaterSteps(flow([chained[0]]), caps), [])
  // 격리하지 않았으면 통과한다. none이라고 적어도 같다.
  for (const isolation of [undefined, 'none']) {
    const open = new Map([...caps, ['test-design', { entrypoints: { agents: [{ id: 'tester', isolation }] } }]])
    assert.deepEqual(findIsolatedRolesFeedingLaterSteps(flow(chained), open), [])
  }
  // 변형이 따로 가진 역할도 본다.
  const byVariant = new Map([
    ...caps,
    ['test-design', { variants: { unit: { entrypoints: { agents: [{ id: 'unit-tester', isolation: 'worktree' }] } } } }],
  ])
  assert.deepEqual(
    findIsolatedRolesFeedingLaterSteps(flow([{ ...chained[0], variant: 'unit' }, chained[1]]), byVariant),
    [{ workflow: 'change', step: 'unit-design', agent: 'unit-tester', next: 'unit-red' }],
  )
  assert.deepEqual(findIsolatedRolesFeedingLaterSteps(flow([{ ...chained[0], variant: 'ui' }, chained[1]]), byVariant), [])
  // 깨진 선언에서 던지지 않는다.
  assert.deepEqual(findIsolatedRolesFeedingLaterSteps(flow([null, { id: 3 }, { id: 'x' }]), caps), [])
  assert.deepEqual(findIsolatedRolesFeedingLaterSteps(undefined, undefined), [])
})

test('코어 역할은 백그라운드도 격리도 선언하지 않는다', async () => {
  const { readFileSync, readdirSync } = await import('node:fs')
  const root = new URL('../../capabilities/', import.meta.url)
  for (const name of readdirSync(root)) {
    let doc
    try {
      doc = parseYaml(readFileSync(new URL(`${name}/capability.yaml`, root), 'utf8'))
    } catch {
      continue
    }
    for (const agent of doc?.entrypoints?.agents ?? []) {
      assert.equal(agent.background ?? false, false, `${name}/${agent.id}: background`)
      assert.equal(agent.isolation ?? 'none', 'none', `${name}/${agent.id}: isolation`)
    }
  }
})

// ---------------------------------------------------------------- 트리는 도구가 적고 견준다 (ADR-0064)
// 역할마다 따로 돌린 첫 완주에서 최종 검증과 판정이 둘 다 tree 없이 나갔다. 값을 구하는
// 셸 한 줄이 권한에 막혔고, 기록 명령에는 적을 자리가 없었다.
const { TREE_KINDS, workingTreeSha, compareTree } = await import('../briefing/tree.mjs')

const treeRepo = (prepare) => {
  const repo = recFs.mkdtempSync(recPath.join(recOs.tmpdir(), 'harness-tree-test-'))
  const git = (...args) =>
    recSpawn('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', '-c', 'commit.gpgsign=false', ...args], {
      cwd: repo,
      encoding: 'utf8',
    })
  git('init', '-q')
  recFs.writeFileSync(recPath.join(repo, '.gitignore'), '.harness/\n')
  recFs.writeFileSync(recPath.join(repo, 'a.txt'), 'a\n')
  git('add', '-A')
  git('commit', '-q', '-m', 'init')
  prepare?.(repo, git)
  return { repo, git }
}

test('작업 트리의 트리 SHA를 인덱스를 건드리지 않고 낸다', () => {
  const { repo, git } = treeRepo()
  try {
    const clean = workingTreeSha(repo)
    assert.equal(clean.tree, git('rev-parse', 'HEAD^{tree}').stdout.trim())

    // 추적 안 된 파일도 들어간다. 그런데 인덱스에는 올리지 않는다.
    recFs.writeFileSync(recPath.join(repo, 'new.txt'), 'n\n')
    const dirty = workingTreeSha(repo)
    assert.match(dirty.tree, /^[0-9a-f]{40,64}$/)
    assert.notEqual(dirty.tree, clean.tree)
    assert.equal(git('status', '--porcelain').stdout.trim(), '?? new.txt')

    // 무시되는 파일은 빠진다. 증거를 적어도 값이 바뀌지 않는다.
    recFs.mkdirSync(recPath.join(repo, '.harness'))
    recFs.writeFileSync(recPath.join(repo, '.harness', 'evidence.yaml'), 'x\n')
    assert.equal(workingTreeSha(repo).tree, dirty.tree)

    // 같은 내용이면 같은 값이다.
    recFs.rmSync(recPath.join(repo, 'new.txt'))
    assert.equal(workingTreeSha(repo).tree, clean.tree)
  } finally {
    recFs.rmSync(repo, { recursive: true, force: true })
  }
})

test('git 저장소가 아니면 던지지 않고 이유를 돌려준다', () => {
  const dir = recFs.mkdtempSync(recPath.join(recOs.tmpdir(), 'harness-tree-none-'))
  try {
    // 위쪽 폴더의 저장소를 잡지 않게 막는다.
    const before = process.env.GIT_CEILING_DIRECTORIES
    process.env.GIT_CEILING_DIRECTORIES = recPath.dirname(dir)
    try {
      const result = workingTreeSha(dir)
      assert.equal(result.tree, undefined)
      assert.equal(typeof result.error, 'string')
    } finally {
      if (before === undefined) delete process.env.GIT_CEILING_DIRECTORIES
      else process.env.GIT_CEILING_DIRECTORIES = before
    }
  } finally {
    recFs.rmSync(dir, { recursive: true, force: true })
  }
})

test('적힌 트리와 지금 트리를 견준다 — 대상 증거만', () => {
  assert.deepEqual(TREE_KINDS, ['test.final.result', 'review-verdict'])
  const record = { kind: 'test.final.result', tree: 'abc' }
  assert.equal(compareTree(record, 'abc'), 'same')
  assert.equal(compareTree(record, 'def'), 'different')
  assert.equal(compareTree({ kind: 'test.final.result' }, 'abc'), 'missing')
  assert.equal(compareTree({ kind: 'review-verdict', tree: '' }, 'abc'), 'missing')
  // 지금 트리를 못 구했으면 말하지 않는다.
  assert.equal(compareTree(record, null), null)
  // 다른 증거는 tree가 없어도 지적하지 않는다.
  assert.equal(compareTree({ kind: 'test.unit.result' }, 'abc'), null)
  assert.equal(compareTree(null, 'abc'), null)
})

test('record 명령이 최종 검증과 판정에 트리를 적는다', () => {
  const { repo, git } = treeRepo((dir) => {
    recFs.mkdirSync(recPath.join(dir, '.agent-harness'))
    recFs.writeFileSync(recPath.join(dir, '.agent-harness', 'profile.yaml'), 'schemaVersion: 1\nid: t\nkind: repository\nnamespace: t\n')
  })
  try {
    const cli = recUrl.fileURLToPath(new URL('../briefing/record-cli.mjs', import.meta.url))
    const profile = recPath.join(repo, '.agent-harness', 'profile.yaml')
    const run = (...args) =>
      recSpawn(process.execPath, [cli, ...args, '--profile', profile, '--run', 'r1'], { encoding: 'utf8' })
    const file = recPath.join(repo, '.harness', 'runs', 'r1', 'evidence.yaml')
    const expected = workingTreeSha(repo).tree

    const final = run('change', 'final-verification', 'test.final.result', 'passed', '--artifact', 'f.txt')
    assert.equal(final.status, 0, final.stderr)
    const verdict = run('change', 'review', 'review-verdict', 'passed', '--artifact', 'v.md')
    assert.equal(verdict.status, 0, verdict.stderr)
    const unit = run('change', 'unit-green', 'test.unit.result', 'passed', '--artifact', 'u.txt')
    assert.equal(unit.status, 0, unit.stderr)

    const records = parseYaml(recFs.readFileSync(file, 'utf8'))
    assert.equal(records[0].tree, expected)
    // 증거를 적은 것으로는 트리가 바뀌지 않는다 — 판정의 트리가 최종 검증과 같다.
    assert.equal(records[1].tree, expected)
    assert.equal('tree' in records[2], false)
    assert.equal(git('status', '--porcelain').stdout.trim(), '?? .agent-harness/')
  } finally {
    recFs.rmSync(repo, { recursive: true, force: true })
  }
})

test('단계 안내가 최종 검증에 다시 돌릴 명령을 내고, 판정 단계에서 트리를 견준다', () => {
  const caps = new Map([
    ['test-execution', {
      variants: {
        unit: { commandKey: 'test.unit' },
        ui: { commandKey: 'test.ui' },
        e2e: { commandKey: 'test.e2e' },
        final: { rerunsLayerCommands: true },
      },
    }],
    ['review', {}],
  ])
  const wf = {
    id: 'change',
    steps: [
      { id: 'final-verification', capability: 'test-execution', variant: 'final' },
      {
        id: 'review',
        capability: 'review',
        dependsOn: ['final-verification'],
        expect: [{ evidence: 'test.final.result', status: 'passed', from: 'final-verification' }],
      },
    ],
  }
  const profiles = [{ id: 'app', kind: 'repository', commands: { 'test.unit': { command: 'pnpm test' }, 'test.ui': { command: 'pnpm test:ui' } } }]
  const evidence = [
    { kind: 'test.ui.applicability', status: 'not-applicable', step: 'specification' },
    { kind: 'test.final.result', status: 'passed', step: 'final-verification', tree: 'abc' },
  ]
  const build = (stepId, extra = {}) => {
    const b = buildStepBriefing({ workflow: wf, stepId, capabilities: caps, profiles, evidence })
    return renderStepBriefing(Object.assign(b, extra))
  }

  const final = build('final-verification')
  assert.match(final, /다시 돌릴 명령/)
  assert.match(final, /unit\s+pnpm test\s+←\s+app/)
  assert.match(final, /ui\s+해당 없음으로 판정됐다 — 돌리지 않는다/)
  assert.doesNotMatch(final, /pnpm test:ui/)
  assert.match(final, /e2e\s+— test\.e2e 명령이 없다/)
  // 다른 단계에는 그 절이 없다.
  assert.doesNotMatch(build('review'), /다시 돌릴 명령/)

  assert.match(build('review', { currentTree: 'abc' }), /✓ 지금 작업 트리에서 나온 것이다/)
  assert.match(build('review', { currentTree: 'def' }), /⚠ 지금 작업 트리와 다른 트리에서 나왔다/)
  // 지금 트리를 모르면 말하지 않는다.
  assert.doesNotMatch(build('review'), /지금 작업 트리/)
  // 구하려다 못 구했으면 이유를 말한다.
  assert.match(
    build('review', { currentTree: null, currentTreeError: 'not a git repository' }),
    /⚠ 지금 작업 트리를 구하지 못해 대조하지 않았다 — not a git repository/,
  )
  // tree 없이 적힌 옛 기록은 대조할 수 없다고 말한다.
  const old = buildStepBriefing({
    workflow: wf, stepId: 'review', capabilities: caps, profiles,
    evidence: [{ kind: 'test.final.result', status: 'passed', step: 'final-verification' }],
  })
  assert.match(renderStepBriefing(old), /⚠ tree가 없다/)
})

test('최종 검증 변형이 계층 명령을 다시 돌린다고 선언한다', async () => {
  const { readFileSync } = await import('node:fs')
  const doc = parseYaml(readFileSync(new URL('../../capabilities/test-execution/capability.yaml', import.meta.url), 'utf8'))
  assert.equal(doc.variants.final.rerunsLayerCommands, true)
  assert.equal(doc.variants.final.commandKey, undefined)
})

// ---------------------------------------------------------------- 넘어가는 단계 (ADR-0065)
// 역할마다 따로 돌린 완주에서 화면 계층 다섯 단계의 안내가 「남겨야 하는 증거: 필수」와
// 돌릴 명령을 그대로 냈다. 넘어가는 단계인지는 전이 조건을 읽어 추론해야 했다.
const { passThroughOf } = await import('../briefing/step.mjs')

test('자기 계층이 해당 없음이면 넘어가는 단계다', () => {
  const found = (evidence, status) => ({ expectation: { evidence, status }, found: { kind: evidence, status } })
  const missing = (evidence, status) => ({ expectation: { evidence, status }, found: null })
  const na = [[missing('changed-files', 'recorded')], [found('test.ui.applicability', 'not-applicable')]]
  assert.deepEqual(passThroughOf({ id: 'ui-design' }, na), { reason: 'not-applicable', layer: 'ui' })
  assert.deepEqual(passThroughOf({ id: 'ui' }, na), { reason: 'not-applicable', layer: 'ui' })

  // 앞 계층이 해당 없어서 넘어온 것은 넘어가는 것이 아니다 (ADR-0060).
  assert.equal(passThroughOf({ id: 'integration-design' }, na), null)
  // 판정이 아직 없거나 applicable이면 할 일이 있다.
  assert.equal(passThroughOf({ id: 'ui-design' }, [[found('changed-files', 'recorded')], [missing('test.ui.applicability', 'not-applicable')]]), null)
  // 계층에 속하지 않는 단계는 대상이 아니다.
  assert.equal(passThroughOf({ id: 'documentation' }, na), null)
  // 증거를 대조하지 않았으면 말하지 않는다.
  assert.equal(passThroughOf({ id: 'ui-design' }, null), null)
  assert.equal(passThroughOf(null, na), null)
})

test('자기 계층이 처음부터 통과했으면 구현과 통과 확인은 넘어간다', () => {
  const found = (evidence, status) => ({ expectation: { evidence, status }, found: { kind: evidence, status } })
  const missing = (evidence, status) => ({ expectation: { evidence, status }, found: null })
  const moot = [[missing('test.e2e.red-proof', 'confirmed')], [found('test.e2e.red-proof', 'moot')]]
  assert.deepEqual(passThroughOf({ id: 'e2e-implementation' }, moot), { reason: 'moot', layer: 'e2e' })
  // 묶음에 조건이 여럿이어도 전부 성립하면 본다. 하나라도 없으면 아니다.
  const both = [[found('test.e2e.result', 'passed'), found('test.e2e.red-proof', 'moot')]]
  assert.deepEqual(passThroughOf({ id: 'e2e-green' }, both), { reason: 'moot', layer: 'e2e' })
  const half = [[missing('test.e2e.result', 'passed'), found('test.e2e.red-proof', 'moot')]]
  assert.equal(passThroughOf({ id: 'e2e-green' }, half), null)
})

test('넘어가는 단계의 안내는 돌릴 명령과 남길 증거를 내지 않는다', () => {
  const caps = new Map([
    ['test-execution', {
      variants: { ui: { commandKey: 'test.ui', evidence: [{ kind: 'test.ui.result', required: true, artifactRequired: true }] } },
    }],
  ])
  const wf = {
    id: 'change',
    steps: [{
      id: 'ui-green',
      capability: 'test-execution',
      variant: 'ui',
      expectAnyOf: [
        { conditions: [{ evidence: 'changed-files', status: 'recorded', from: 'ui-implementation' }] },
        { conditions: [{ evidence: 'test.ui.applicability', status: 'not-applicable', from: 'specification' }] },
      ],
    }],
  }
  const profiles = [{ id: 'app', kind: 'repository', commands: { 'test.unit': { command: 'x' } } }]
  const brief = (evidence) =>
    renderStepBriefing(buildStepBriefing({ workflow: wf, stepId: 'ui-green', capabilities: caps, profiles, evidence }))

  const skipped = brief([{ kind: 'test.ui.applicability', status: 'not-applicable', step: 'specification' }])
  assert.match(skipped, /넘어간다 — 이 단계는 하지 않는다\n\s+ui 계층이 이 변경에 해당 없다고 판정됐다/)
  assert.doesNotMatch(skipped, /돌릴 명령|남겨야 하는 증거|채워지지 않았다/)

  // 할 일이 있는 단계는 그대로다.
  const active = brief([{ kind: 'changed-files', status: 'recorded', step: 'ui-implementation' }])
  assert.doesNotMatch(active, /넘어간다/)
  assert.match(active, /돌릴 명령/)
  assert.match(active, /남겨야 하는 증거/)
  // 증거를 대조하지 않았을 때도 그대로다.
  assert.match(brief(undefined), /남겨야 하는 증거/)
})

test('실제 change 흐름에서 화면 계층이 해당 없으면 다섯 단계가 모두 넘어간다', async () => {
  const { readFileSync } = await import('node:fs')
  const wf = parseYaml(readFileSync(new URL('../../workflows/change.yaml', import.meta.url), 'utf8'))
  const evidence = [
    { kind: 'test.ui.applicability', status: 'not-applicable', step: 'specification' },
    { kind: 'test.unit.result', status: 'passed', step: 'unit-green' },
  ]
  const through = wf.steps
    .filter((step) => buildStepBriefing({ workflow: wf, stepId: step.id, capabilities: new Map(), evidence }).passThrough)
    .map((step) => step.id)
  assert.deepEqual(through, ['ui-scaffold', 'ui-design', 'ui-red', 'ui-implementation', 'ui-green'])
})

// ── 벤더 상표명 (#108) ──────────────────────────────────────────────────
//
// **이 케이스들은 이름을 적지 않는다.** 목록에서 조립한다 — 검사가 자기 회귀
// 케이스에 걸리는 것을 예외로 풀면, 그 예외가 곧 빠져나갈 구멍이 된다.

const 상표 = VENDOR_NAMES[0]

test('리뷰 봇의 상표명을 잡는다', () => {
  const found = findVendorNames([{ path: 'a.mjs', text: `x\n// ${상표} 이 말했다\n` }])
  assert.equal(found.length, 1)
  assert.equal(found[0].line, 2)
})

test('대소문자를 가리지 않는다', () => {
  const 대문자 = 상표.toUpperCase()
  assert.equal(findVendorNames([{ path: 'a.md', text: 대문자 }]).length, 1)
})

test('목록을 가진 파일 자신은 세지 않는다', () => {
  // 자기가 자기를 걸면 늘 실패한다.
  assert.deepEqual(findVendorNames([{ path: 'tooling/validators/vendor-names.mjs', text: 상표 }]), [])
})

test('목록의 모든 이름이 실제로 잡힌다', () => {
  // 목록에 넣었는데 안 잡히는 것이 없어야 한다.
  for (const name of VENDOR_NAMES) {
    assert.ok(findVendorNames([{ path: 'a.md', text: name }]).length >= 1, `${name} 이 안 잡힌다`)
  }
})

test('상표명이 없으면 통과한다', () => {
  assert.deepEqual(findVendorNames([{ path: 'a.mjs', text: '리뷰 봇이 말했다' }]), [])
  assert.deepEqual(findVendorNames(undefined), [])
})

test('이름 하나가 다른 이름을 품어도 한 줄에 한 건이고 긴 이름으로 낸다', () => {
  // 이름을 적지 않고 목록에서 고른다.
  const longer = VENDOR_NAMES.find((name) => VENDOR_NAMES.some((other) => other !== name && name.includes(other)))
  assert.ok(longer, '목록에 서로 품는 이름이 있어야 이 케이스가 뜻이 있다')
  assert.deepEqual(findVendorNames([{ path: 'a.md', text: `x ${longer} y` }]), [{ path: 'a.md', name: longer, line: 1 }])
  // 경로가 없는 항목에서 던지지 않는다.
  assert.deepEqual(findVendorNames([{ text: longer }, null].filter(Boolean)), [])
})

// ---------------------------------------------------------------- 완주가 짚은 나머지 셋
// 역할마다 따로 돌린 완주에서 걸린 것들이다.
const { findUnknownGateEvidence } = await import('./gate-evidence.mjs')
const { MEMORY_PATHS } = await import('../briefing/tree.mjs')

// `m` 플래그 아래 `$`가 첫 줄 끝에서 맞아, 판정 단계의 안내에 test.final.result가 빠졌다.
test('게이트의 소비 증거를 여러 줄에 걸쳐 읽는다', () => {
  const header = parseGateHeader('# g\n\n- blocking: 예.\n- 소비 증거: `a` · `b` ·\n  `c` ·\n  `d`\n\n본문의 `e`는 아니다.\n\n## 검사\n`f`\n')
  assert.deepEqual(header.consumes, ['a', 'b', 'c', 'd'])
  // 목록의 다음 항목에서 끊는다. 글의 끝에서도 끊는다.
  assert.deepEqual(parseGateHeader('- 소비 증거: `a`\n- 다른 것: `b`\n').consumes, ['a'])
  assert.deepEqual(parseGateHeader('- 소비 증거: `a` ·\n  `b`').consumes, ['a', 'b'])
})

test('게이트가 어휘에 없는 이름을 소비 증거로 적으면 검출한다', () => {
  const vocabulary = { 'changed-files': {}, 'test.unit.red-proof': {}, 'test.ui.red-proof': {} }
  const gates = [
    ['ok', { consumes: ['changed-files', 'test.<layer>.red-proof'] }],
    ['artifact', { consumes: ['documentation.changeset'] }],
    ['layer', { consumes: ['test.<layer>.nothing'] }],
    ['empty', {}],
  ]
  assert.deepEqual(findUnknownGateEvidence(gates, vocabulary), [
    { gate: 'artifact', name: 'documentation.changeset' },
    { gate: 'layer', name: 'test.<layer>.nothing' },
  ])
  assert.deepEqual(findUnknownGateEvidence(undefined, undefined), [])
})

test('실제 게이트의 소비 증거는 모두 어휘에 있다', async () => {
  const { readFileSync, readdirSync } = await import('node:fs')
  const dir = new URL('../../workflows/gates/', import.meta.url)
  const gates = readdirSync(dir)
    .filter((name) => name.endsWith('.md'))
    .map((name) => [name, parseGateHeader(readFileSync(new URL(name, dir), 'utf8'))])
  const vocabulary = JSON.parse(readFileSync(new URL('../../packages/manifest-contracts/vocabulary.json', import.meta.url), 'utf8'))
  assert.deepEqual(findUnknownGateEvidence(gates, vocabulary.evidence), [])
  // 여러 줄 목록의 마지막 줄까지 읽혔는지 — 판정이 기대는 증거가 들어 있어야 한다.
  const test = gates.find(([name]) => name === 'require-test-evidence.md')[1]
  assert.ok(test.consumes.includes('test.final.result'))
})

// 판정 역할이 메모리에 적는 것만으로 "최종 검증 뒤에 무엇인가 바뀌었다"가 되면 안 된다.
test('역할의 메모리 폴더는 트리에 넣지 않는다 — 추적되는 저장소에서도', () => {
  const { repo, git } = treeRepo((dir, run) => {
    for (const path of MEMORY_PATHS) {
      recFs.mkdirSync(recPath.join(dir, path, 'review'), { recursive: true })
      recFs.writeFileSync(recPath.join(dir, path, 'review', 'MEMORY.md'), 'v1\n')
    }
    run('add', '-A')
    run('commit', '-q', '-m', 'memory')
  })
  try {
    const before = workingTreeSha(repo)
    assert.equal(before.tree, git('rev-parse', 'HEAD^{tree}').stdout.trim())
    for (const path of MEMORY_PATHS) {
      recFs.writeFileSync(recPath.join(repo, path, 'review', 'MEMORY.md'), 'v2\n')
      recFs.writeFileSync(recPath.join(repo, path, 'review', 'new.md'), 'n\n')
    }
    assert.equal(workingTreeSha(repo).tree, before.tree)
    // 안쪽 폴더의 메모리도 같다 (모노레포).
    recFs.mkdirSync(recPath.join(repo, 'apps', 'web', MEMORY_PATHS[0]), { recursive: true })
    recFs.writeFileSync(recPath.join(repo, 'apps', 'web', MEMORY_PATHS[0], 'x.md'), 'x\n')
    assert.equal(workingTreeSha(repo).tree, before.tree)
    // 다른 파일은 여전히 잡는다.
    recFs.writeFileSync(recPath.join(repo, 'a.txt'), 'changed\n')
    assert.notEqual(workingTreeSha(repo).tree, before.tree)
  } finally {
    recFs.rmSync(repo, { recursive: true, force: true })
  }
})

test('도구 없는 역할의 단계는 원본 파일을 누가 쓰는지 안내가 말한다', () => {
  const caps = (tools) => new Map([['requirements', {
    evidence: [{ kind: 'completeness-check', required: true, artifactRequired: true }],
    entrypoints: { agents: [{ id: 'discussion', ...(tools ? { tools } : {}) }] },
  }]])
  const wf = { id: 'change', steps: [{ id: 'requirements', capability: 'requirements' }] }
  const brief = (tools) => renderStepBriefing(buildStepBriefing({ workflow: wf, stepId: 'requirements', capabilities: caps(tools) }))
  assert.match(brief([]), /도구가 없다 — 글로 반환한다\. 증거 원본 파일은 부른 쪽이/)
  // 도구가 있거나 선언하지 않았으면 말하지 않는다.
  assert.doesNotMatch(brief(['Read', 'Write']), /도구가 없다/)
  assert.doesNotMatch(brief(undefined), /도구가 없다/)
})

// ---------------------------------------------------------------- 승인 요구를 일찍 알린다 (ADR-0066)
// e2e를 해당 없음으로 판정한 흐름이 스무 단계를 지나 판정에 가서야 승인 기록이 없다고
// 멈췄다. 그 요구는 게이트 본문에만 있었다.
const { approvalOf, APPROVAL_LAYERS } = await import('../briefing/step.mjs')

test('통합 · E2E의 해당 없음에는 승인이 필요하고, 있는지 없는지를 가린다', () => {
  assert.deepEqual(APPROVAL_LAYERS, ['unit', 'integration', 'e2e'])
  const na = (layer) => ({ reason: 'not-applicable', layer })
  assert.equal(approvalOf(na('e2e'), []), 'missing')
  assert.equal(approvalOf(na('integration'), [{ kind: 'approval-record', status: 'granted' }]), 'granted')
  // 마지막 기록을 본다. 거절로 바뀌었으면 없는 것이다.
  assert.equal(
    approvalOf(na('e2e'), [{ kind: 'approval-record', status: 'granted' }, { kind: 'approval-record', status: 'refused' }]),
    'missing',
  )
  // 화면 계층과 「처음부터 통과」는 승인 대상이 아니다.
  assert.equal(approvalOf(na('ui'), []), null)
  assert.equal(approvalOf({ reason: 'moot', layer: 'e2e' }, []), null)
  assert.equal(approvalOf(null, []), null)
})

test('넘어가는 단계의 안내가 승인이 없으면 없다고, 있으면 있다고 말한다', () => {
  const wf = {
    id: 'change',
    steps: [
      { id: 'specification', capability: 'specification' },
      {
        id: 'e2e-design',
        capability: 'test-design',
        expectAnyOf: [{ conditions: [{ evidence: 'test.e2e.applicability', status: 'not-applicable', from: 'specification' }] }],
      },
    ],
  }
  const capabilities = new Map([['specification', { evidence: [{ kind: 'test.e2e.applicability', required: true, artifactRequired: true }] }]])
  const na = { kind: 'test.e2e.applicability', status: 'not-applicable', step: 'specification' }
  const brief = (evidence) => renderStepBriefing(buildStepBriefing({ workflow: wf, stepId: 'e2e-design', capabilities, evidence }))
  const missing = brief([na])
  assert.match(missing, /⚠ 사람의 승인 기록이 없다/)
  assert.match(missing, /npm run record -- change specification approval-record granted/)
  const granted = brief([na, { kind: 'approval-record', status: 'granted', step: 'specification' }])
  assert.match(granted, /✓ 사람의 승인 기록이 있다/)
  assert.doesNotMatch(granted, /승인 기록이 없다/)
})

test('넘어가는 계층 단계의 안내에는 판정 승인 묶음의 제목이 없다', () => {
  const wf = {
    id: 'change',
    steps: [
      { id: 'specification', capability: 'specification' },
      {
        id: 'e2e-design',
        capability: 'test-design',
        expectAnyOf: [{ conditions: [{ evidence: 'test.e2e.applicability', status: 'not-applicable', from: 'specification' }] }],
      },
    ],
  }
  const capabilities = new Map([['specification', { evidence: [{ kind: 'test.e2e.applicability', required: true, artifactRequired: true }] }]])
  const evidence = [{ kind: 'test.e2e.applicability', status: 'not-applicable', step: 'specification' }]
  const text = renderStepBriefing(buildStepBriefing({ workflow: wf, stepId: 'e2e-design', capabilities, evidence }))
  assert.match(text, /넘어간다 — 이 단계는 하지 않는다/)
  assert.doesNotMatch(text, /해당 없음 판정의 승인/)
})

test('뒤 단계가 전이 조건으로 보는 증거는 선택이어도 그렇다고 표시한다', () => {
  const caps = new Map([['test-execution', {
    evidence: [
      { kind: 'test.unit.result', required: true, artifactRequired: true },
      { kind: 'test.unit.red-proof', required: false, artifactRequired: true },
    ],
  }]])
  const wf = {
    id: 'change',
    steps: [
      { id: 'unit-red', capability: 'test-execution' },
      { id: 'logic', capability: 'implementation', expect: [{ evidence: 'test.unit.red-proof', status: 'confirmed', from: 'unit-red' }] },
      { id: 'other', capability: 'x', expectAnyOf: [{ conditions: [{ evidence: 'test.unit.red-proof', status: 'moot', from: 'unit-red' }] }] },
    ],
  }
  const text = renderStepBriefing(buildStepBriefing({ workflow: wf, stepId: 'unit-red', capabilities: caps }))
  // 다른 길이 없는 조건(expect)으로 보는 단계가 있으면 그것을 말한다 — 선언은 선택이어도
  // 그 단계는 이것 없이 열리지 않는다.
  assert.match(text, /test\.unit\.red-proof\s+선택 · artifact 필수 · logic 단계는 이것이 있어야 열린다/)
  // 묶음 조건으로만 보면 「본다」다.
  const soft = { id: 'change', steps: [wf.steps[0], wf.steps[2]] }
  assert.match(
    renderStepBriefing(buildStepBriefing({ workflow: soft, stepId: 'unit-red', capabilities: caps })),
    /test\.unit\.red-proof\s+선택 · artifact 필수 · other 단계가 본다/,
  )
  assert.match(text, /test\.unit\.result\s+필수 · artifact 필수$/m)
  // 뒤 단계의 선언이 깨져 있어도 던지지 않는다.
  const broken = { id: 'change', steps: [wf.steps[0], null, { id: 'a', expect: 'x', expectAnyOf: { conditions: 1 } }, { id: 'b', expectAnyOf: [{ conditions: 'y' }, null] }] }
  assert.doesNotThrow(() => buildStepBriefing({ workflow: broken, stepId: 'unit-red', capabilities: caps }))
  // 원본이 전부 필수면 선택처럼 적지 않는다. 흐름과 프로파일 인자도 낸다.
  assert.match(text, /--summary "<한 줄>" --artifact <경로> \[--profile <경로>\] \[--run <runId>\]/)
})

test('계약 고정 단계가 승인 기록을 남길 수 있다고 선언하고, 게이트가 그것을 본다고 적는다', async () => {
  const { readFileSync } = await import('node:fs')
  const doc = parseYaml(readFileSync(new URL('../../capabilities/specification/capability.yaml', import.meta.url), 'utf8'))
  const approval = doc.evidence.find((e) => e.kind === 'approval-record')
  assert.deepEqual(approval, { kind: 'approval-record', required: false, artifactRequired: true })
  const gate = parseGateHeader(readFileSync(new URL('../../workflows/gates/require-test-evidence.md', import.meta.url), 'utf8'))
  assert.ok(gate.consumes.includes('approval-record'))
})

// ---------------------------------------------------------------- 작은 변경용 흐름 (ADR-0045)
// change-light는 change의 축소판이지 예외가 아니다. 가볍게 만들다가 red나 스캐폴드가
// 빠지면 그것이 흐름 밖에서 고치던 것과 같아진다.
{
  const { readFileSync } = await import('node:fs')
  const load = (name) =>
    parseYaml(readFileSync(new URL(`../../workflows/${name}.yaml`, import.meta.url), 'utf8'))
  const light = load('change-light')
  const full = load('change')
  const lightStep = (id) => light.steps.find((s) => s.id === id)
  const isGit = (s) => s.capability === 'git-operations'

  test('change-light의 unit · ui 단계는 change와 선언이 같다', () => {
    const layered = light.steps.filter(
      (s) => !isGit(s) && !['specification', 'documentation', 'final-verification', 'review'].includes(s.id),
    )
    assert.equal(layered.length, 11)
    for (const step of layered) {
      assert.deepEqual(step, full.steps.find((s) => s.id === step.id), `${step.id}가 change와 다르다`)
    }
  })

  test('change-light에는 요구사항 · integration · e2e 단계가 없다', () => {
    const ids = light.steps.map((s) => s.id)
    assert.equal(ids.includes('requirements'), false)
    assert.deepEqual(
      light.steps.filter((s) => ['integration', 'e2e'].includes(s.variant)),
      [],
    )
    assert.deepEqual(light.assumes, ['requirements.spec', 'requirements.completed'])
    assert.equal(lightStep('specification').trigger, 'manual')
  })

  // 자격 조건이다. 이것이 빠지면 통합 경계를 건드리는 변경이 이 흐름으로 판정까지 간다.
  test('change-light의 review는 integration · e2e의 해당 없음 판정과 그 승인을 요구한다', () => {
    const conditions = lightStep('review').expect
    const has = (evidence, status, from) =>
      conditions.some((c) => c.evidence === evidence && c.status === status && c.from === from)
    for (const layer of ['integration', 'e2e']) {
      assert.ok(has(`test.${layer}.applicability`, 'not-applicable', 'specification'), `${layer} 해당 없음을 보지 않는다`)
    }
    const groups = lightStep('review').expectAnyOf ?? []
    assert.equal(groups.length, 6)
    assert.ok(groups.some((g) => g.conditions.some((c) => c.evidence === 'test.unit.result' && c.status === 'passed' && c.from === 'unit-green')))
    // 두 계층을 언제나 건너뛰는 흐름이다. 승인이 전이 조건에 있어야 판정 전에 드러난다.
    assert.ok(has('approval-record', 'granted', 'specification'))
    // 조건이 하나라도 빠져도 되는 갈래가 없어야 한다 — 앞 네 묶음은 unit · final 둘을 담고,
    // 뒤 두 묶음은 unit 결과 대신 승인된 해당 없음과 final을 담는다 (ADR-0087).
    for (const g of groups.slice(0, 4)) assert.equal(g.conditions.length, 2)
    assert.deepEqual(
      groups.slice(4).map((g) => g.conditions),
      ['passed', 'baseline-only'].map((status) => [
        { evidence: 'test.unit.applicability', status: 'not-applicable', from: 'specification' },
        { evidence: 'approval-record', status: 'granted', from: 'specification' },
        { evidence: 'test.final.result', status, from: 'final-verification' },
      ]),
    )
  })

  // 최종 검증과 판정 증거는 change와 같다 (ADR-0043). 가벼운 흐름이라고 빼지 않는다.
  test('change-light도 최종 검증을 거쳐 판정하고, 통과 판정이 있어야 PR 단계로 간다', () => {
    for (const id of ['final-verification', 'pr-create', 'pr-update']) {
      assert.deepEqual(lightStep(id), full.steps.find((s) => s.id === id), `${id}가 change와 다르다`)
    }
    assert.deepEqual(lightStep('review').dependsOn, ['final-verification'])
    assert.ok(
      (lightStep('review').expectAnyOf ?? []).some((g) =>
        g.conditions.some((c) => c.evidence === 'test.final.result' && c.status === 'passed' && c.from === 'final-verification'),
      ),
    )
  })
}

// ---------------------------------------------------------------- 판정이 흐름과 어긋나면 난 자리에서 알린다 (ADR-0067)
// 가벼운 흐름에서 통합 계층이 「해당 있음」으로 판정됐는데, 다음 단계의 안내는 정상처럼
// 보였고 열네 번째 단계에 가서야 조건이 안 맞는다고 나왔다.
const { blockedByJudgement } = await import('../briefing/step.mjs')

test('해당 여부 판정이 뒤 단계의 조건과 어긋나면 검출한다', () => {
  const steps = [
    { id: 'specification' },
    { id: 'logic', expect: [{ evidence: 'contract-diff', status: 'recorded', from: 'specification' }] },
    {
      id: 'review',
      expect: [
        { evidence: 'test.integration.applicability', status: 'not-applicable', from: 'specification' },
        { evidence: 'test.e2e.applicability', status: 'not-applicable', from: 'specification' },
        { evidence: 'test.unit.result', status: 'passed', from: 'unit-green' },
      ],
      // 묶음 조건은 보지 않는다. 다른 길이 있다.
      expectAnyOf: [{ conditions: [{ evidence: 'test.ui.applicability', status: 'not-applicable', from: 'specification' }] }],
    },
    null,
  ]
  const evidence = [
    { kind: 'test.integration.applicability', status: 'applicable', step: 'specification' },
    { kind: 'test.e2e.applicability', status: 'not-applicable', step: 'specification' },
    { kind: 'test.ui.applicability', status: 'applicable', step: 'specification' },
    // 다시 돌려 바뀌는 증거는 대상이 아니다.
    { kind: 'test.unit.result', status: 'failed', step: 'unit-green' },
  ]
  assert.deepEqual(blockedByJudgement(steps, evidence), [
    { step: 'review', evidence: 'test.integration.applicability', wanted: 'not-applicable', actual: 'applicable', from: 'specification' },
  ])
  // 판정을 정정하면 마지막 기록을 본다.
  assert.deepEqual(
    blockedByJudgement(steps, [...evidence, { kind: 'test.integration.applicability', status: 'not-applicable', step: 'specification' }]),
    [],
  )
  // 아직 판정이 없으면 말하지 않는다. 증거를 대조하지 않았을 때도.
  assert.deepEqual(blockedByJudgement(steps, []), [])
  assert.deepEqual(blockedByJudgement(steps, undefined), [])
  assert.deepEqual(blockedByJudgement(undefined, evidence), [])
})

test('실제 change-light에서 통합이 해당 있음이면 모든 단계의 안내가 맨 위에 알린다', async () => {
  const { readFileSync } = await import('node:fs')
  const wf = parseYaml(readFileSync(new URL('../../workflows/change-light.yaml', import.meta.url), 'utf8'))
  const evidence = [{ kind: 'test.integration.applicability', status: 'applicable', step: 'specification' }]
  const brief = (stepId, records) =>
    renderStepBriefing(buildStepBriefing({ workflow: wf, stepId, capabilities: new Map(), evidence: records }))
  for (const stepId of ['specification', 'logic-scaffold', 'ui-green', 'review']) {
    const text = brief(stepId, evidence)
    assert.match(text, /⚠ 이 흐름으로는 끝까지 갈 수 없다\n\s+test\.integration\.applicability 가 applicable 로 판정됐는데 review 단계는 not-applicable 여야 열린다/, stepId)
  }
  // 판정 단계의 조건 줄은 기록 실수가 아니라 판정 값이라고 말한다.
  assert.match(brief('review', evidence), /⚠ applicable 로 판정됐다 — 이 조건은 성립하지 않는다/)
  // 해당 없음이면 알림이 없다.
  const ok = [{ kind: 'test.integration.applicability', status: 'not-applicable', step: 'specification' }]
  assert.doesNotMatch(brief('logic-scaffold', ok), /끝까지 갈 수 없다/)
  // change는 통합 단계가 있다. 해당 있음이 막힘이 아니다.
  const full = parseYaml(readFileSync(new URL('../../workflows/change.yaml', import.meta.url), 'utf8'))
  assert.deepEqual(buildStepBriefing({ workflow: full, stepId: 'logic', capabilities: new Map(), evidence }).blocked, [])
})

test('뒤 단계가 보는 증거는 보는 단계와 다른 길 없이 보는 단계를 따로 싣는다', () => {
  const wf = {
    id: 'w',
    steps: [
      { id: 'a' },
      // 같은 조건을 두 번 적어도 단계는 한 번만 실린다.
      { id: 'b', expect: [{ evidence: 'k', status: 'x', from: 'a' }, { evidence: 'k', status: 'y', from: 'a' }] },
      { id: 'c', expectAnyOf: [{ conditions: [{ evidence: 'k', status: 'x', from: 'a' }] }] },
    ],
  }
  const briefing = buildStepBriefing({ workflow: wf, stepId: 'a', capabilities: new Map() })
  assert.deepEqual(briefing.neededBy, { k: { steps: ['b', 'c'], hard: ['b'] } })
  // 직렬화해도 잃지 않는다.
  assert.deepEqual(JSON.parse(JSON.stringify(briefing.neededBy)), briefing.neededBy)
})

test('흐름 밖에서 충족된 전제 토큰은 그렇다고 표시한다', () => {
  const caps = new Map([['specification', { requires: ['requirements.spec', 'other.token'] }]])
  const wf = { id: 'change-light', assumes: ['requirements.spec'], steps: [{ id: 'specification', capability: 'specification' }] }
  const text = renderStepBriefing(buildStepBriefing({ workflow: wf, stepId: 'specification', capabilities: caps }))
  assert.match(text, /requirements\.spec\s+\(흐름 밖에서 충족된 전제 — assumes\)/)
  assert.match(text, /^\s+other\.token$/m)
})

// 끼운 단계의 id가 흐름의 단계 id와 겹치면 흐름의 단계가 이긴다 (#159 리뷰).
test('끼운 단계의 id가 흐름의 단계 id와 겹쳐도 Git 단계는 번호를 받지 않고 순서가 바뀌지 않는다', async () => {
  const { stepPosition } = await import('../briefing/step.mjs')
  const wf = {
    id: 'w',
    steps: [
      { id: 'a', capability: 'x' },
      { id: 'b', capability: 'x' },
      { id: 'commit', capability: 'git-operations' },
    ],
  }
  const profiles = [
    {
      workflowExtensions: [
        {
          workflow: 'w',
          insert: [
            { id: 'commit', mode: 'before', anchorCapability: 'x', anchorStep: 'a' },
            { id: 'b', mode: 'before', anchorCapability: 'x', anchorStep: 'a' },
            { id: 'extra', mode: 'after', anchorCapability: 'git-operations', anchorStep: 'commit' },
          ],
        },
      ],
    },
  ]
  const at = (id) => stepPosition(wf, id, profiles)
  // 삽입이 실제로 걸리는 선언인지 먼저 본다 — 걸리지 않으면 아래 단언이 공허하다.
  assert.deepEqual(at('extra'), { index: 3, total: 3 })
  assert.equal(at('commit'), null)
  assert.deepEqual(at('a'), { index: 1, total: 3 })
  assert.deepEqual(at('b'), { index: 2, total: 3 })
})

// ---------------------------------------------------------------- 사람 없는 실행이 헛도는 안내 넷 (ADR-0069)
{
  const { hasNoUiLayer } = await import('../briefing/step.mjs')
  const { matchExpectations } = await import('../briefing/evidence.mjs')

  test('프로파일이 명령을 선언했는데 test.ui가 없으면 화면 없는 저장소로 본다', () => {
    assert.equal(hasNoUiLayer([{ commands: { 'test.unit': { command: 'x' } } }]), true)
    assert.equal(hasNoUiLayer([{ commands: { 'test.unit': { command: 'x' } } }, { commands: { 'test.ui': { command: 'y' } } }]), false)
    // 명령을 하나도 선언하지 않았으면 말하지 않는다 — 「아직 안 채웠다」와 가를 수 없다.
    assert.equal(hasNoUiLayer([{ commands: {} }, {}, null]), false)
    assert.equal(hasNoUiLayer(undefined), false)
  })

  test('요구사항 단계의 안내만 프로파일의 화면 없음을 말한다', () => {
    const wf = { id: 'change', steps: [{ id: 'requirements', capability: 'requirements' }, { id: 'specification', capability: 'specification' }] }
    const profiles = [{ kind: 'repository', commands: { 'test.unit': { command: 'x' } } }]
    const brief = (stepId, p) => renderStepBriefing(buildStepBriefing({ workflow: wf, stepId, capabilities: new Map(), profiles: p }))
    assert.match(brief('requirements', profiles), /프로파일이 말하는 것 {2}\(역할에게 그대로 넘긴다\)\n\s+화면 계층 명령\(test\.ui\)이 없다[^\n]*\n\s+target 슬롯은 「화면 없음」으로 채운다\. 프로파일이 선언한 사실이라 추론으로 세지 않는다/)
    assert.doesNotMatch(brief('specification', profiles), /프로파일이 말하는 것/)
    assert.doesNotMatch(brief('requirements', [{ kind: 'repository', commands: { 'test.ui': { command: 'y' } } }]), /프로파일이 말하는 것/)
    assert.doesNotMatch(brief('requirements', undefined), /프로파일이 말하는 것/)
  })

  test('요구사항 슬롯 문서가 화면 없는 변경과 프로파일의 사실을 다룬다', async () => {
    const { readFileSync } = await import('node:fs')
    const skill = readFileSync(new URL('../../packages/boundary-contracts/requirements-spec/SKILL.md', import.meta.url), 'utf8')
    assert.match(skill, /화면이 없는 변경이면 「화면 없음」과 실행되는 곳/)
    assert.match(skill, /저장소 프로파일이 선언한 사실은 추론이 아니다/)
  })

  test('증거 대조가 그 kind로 마지막에 적힌 값을 싣는다', () => {
    const records = [
      { kind: 'k', status: 'failed', step: 'a' },
      { kind: 'k', status: 'passed', step: 'b' },
      { kind: 'k', status: 'failed', step: 'a' },
    ]
    const [fromA] = matchExpectations(records, [{ evidence: 'k', status: 'passed', from: 'a' }])
    assert.equal(fromA.found, null)
    // 조건이 가리키는 단계의 기록을 먼저 본다.
    assert.deepEqual(fromA.actual, { status: 'failed', step: 'a' })
    const [fromC] = matchExpectations(records, [{ evidence: 'k', status: 'passed', from: 'c' }])
    assert.deepEqual(fromC.actual, { status: 'failed', step: 'a' })
    const [none] = matchExpectations(records, [{ evidence: 'other', status: 'passed' }])
    assert.equal('actual' in none, false)
  })

  test('실패로 적힌 증거는 「아직 없다」가 아니라 그 값을 말한다', () => {
    const wf = {
      id: 'change',
      steps: [
        { id: 'requirements' },
        {
          id: 'specification',
          expect: [
            { evidence: 'single', status: 'passed', from: 'requirements' },
            { evidence: 'double', status: 'passed', from: 'requirements' },
          ],
          expectAnyOf: [
            { conditions: [{ evidence: 'completeness-check', status: 'passed', from: 'requirements' }, { evidence: 'inference-confirmation', status: 'none', from: 'requirements' }] },
          ],
        },
      ],
    }
    const evidence = [
      { kind: 'completeness-check', status: 'failed', step: 'requirements' },
      { kind: 'single', status: 'passed', step: 'elsewhere' },
      { kind: 'double', status: 'failed', step: 'elsewhere' },
    ]
    const text = renderStepBriefing(buildStepBriefing({ workflow: wf, stepId: 'specification', capabilities: new Map(), evidence }))
    assert.match(text, /completeness-check — failed 로 기록돼 있다 \(requirements\) — passed 여야 성립한다/)
    // 아예 없는 증거에는 붙지 않는다.
    assert.doesNotMatch(text, /inference-confirmation — /)
    // 값은 맞는데 단계가 다른 경우.
    assert.match(text, /⚠ passed 로 기록돼 있지만 단계가 다르다 \(elsewhere\)/)
    // 값도 단계도 다르면 둘 다 말한다.
    assert.match(text, /⚠ failed 로 기록돼 있고 단계도 다르다 \(elsewhere\) — requirements 단계의 passed 여야 성립한다/)
  })

  test('쓰는 도구가 없는 역할에는 읽기 전용이라고 말한다', () => {
    const cap = (tools) => new Map([['review', { entrypoints: { agents: [{ id: 'review', tools }] }, evidence: [{ kind: 'review-verdict', required: true, artifactRequired: true }] }]])
    const wf = { id: 'change', steps: [{ id: 'review', capability: 'review' }] }
    const brief = (tools) => renderStepBriefing(buildStepBriefing({ workflow: wf, stepId: 'review', capabilities: cap(tools) }))
    const readOnlyLine = `${' '.repeat(13)}Write · Edit 도구가 없다 — 역할이 증거 원본 파일을 남기지 않았으면 부른 쪽이 반환을 그대로 옮겨 적는다`
    const readOnly = brief(['Read', 'Grep', 'Bash'])
    assert.ok(readOnly.split('\n').includes(readOnlyLine), 'readOnly 줄이 글자 그대로 있다')
    assert.doesNotMatch(readOnly, /파일을 쓰는 도구|남기지 못하면/)
    assert.doesNotMatch(brief(['Read', 'Write']), /Write · Edit 도구가 없다/)
    // 도구가 아예 없는 역할은 전부터 있던 줄만 나온다.
    assert.doesNotMatch(brief([]), /Write · Edit 도구가 없다/)
    assert.match(brief([]), /도구가 없다/)
    // 도구를 선언하지 않은 역할로는 말하지 않는다.
    assert.doesNotMatch(brief(undefined), /Write · Edit 도구가 없다|도구가 없다/)
  })

  test('실제 판정 역할이 읽기 전용으로 나오고 본문도 그렇게 말한다', async () => {
    const { readFileSync } = await import('node:fs')
    const doc = parseYaml(readFileSync(new URL('../../capabilities/review/capability.yaml', import.meta.url), 'utf8'))
    const wf = { id: 'change', steps: [{ id: 'review', capability: 'review' }] }
    const briefing = buildStepBriefing({ workflow: wf, stepId: 'review', capabilities: new Map([['review', doc]]) })
    assert.equal(briefing.agents[0].readOnly, true)
    assert.match(readFileSync(new URL('../../capabilities/review/agents/review.md', import.meta.url), 'utf8'), /증거 원본 파일\(지적 목록 · 판정\)은 호출한 쪽이 이 반환을 그대로 옮겨 적고 기록합니다/)
  })

  test('판정이 흐름과 어긋난 뒤의 안내는 참고라고 말한다 — 판정을 낸 단계는 빼고', () => {
    const wf = {
      id: 'change-light',
      steps: [
        { id: 'specification', capability: 'c' },
        { id: 'logic', capability: 'c' },
        { id: 'review', expect: [{ evidence: 'test.integration.applicability', status: 'not-applicable', from: 'specification' }] },
      ],
    }
    const caps = new Map([['c', { evidence: [{ kind: 'changed-files', required: true }] }]])
    const evidence = [{ kind: 'test.integration.applicability', status: 'applicable', step: 'specification' }]
    const brief = (stepId, records) => renderStepBriefing(buildStepBriefing({ workflow: wf, stepId, capabilities: caps, evidence: records }))
    const later = brief('logic', evidence)
    assert.match(later, /아래는 참고다\. 이 단계를 수행하지 않고 증거도 남기지 않는다\./)
    assert.match(later, /남겨야 하는 증거 {2}\(이 흐름에서는 남기지 않는다 — 위 경고\)/)
    // 판정을 낸 단계에서는 정정할 수 있어야 한다.
    const judged = brief('specification', evidence)
    assert.match(judged, /이 흐름으로는 끝까지 갈 수 없다/)
    assert.doesNotMatch(judged, /아래는 참고다|이 흐름에서는 남기지 않는다/)
    // 어긋나지 않으면 평소와 같다.
    assert.doesNotMatch(brief('logic', []), /아래는 참고다|이 흐름에서는 남기지 않는다/)
  })
}

// ---------------------------------------------------------------- 게이트의 뜻 둘과 명령 본문 (ADR-0070)
{
  const { readFileSync } = await import('node:fs')
  const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8')

  test('화면 계층의 해당 없음에는 승인을 요구하지 않는다고 게이트 문서 둘이 같이 말한다', () => {
    assert.match(read('workflows/gates/require-test-evidence.md'), /`ui`의 `not-applicable`에는 승인을 요구하지 않는다/)
    const red = read('workflows/gates/require-red-evidence.md')
    assert.match(red, /통합 · E2E 계층이면 사람의 승인이 필요하다\(화면 계층은 필요 없다/)
    // 계층 구분 없이 승인이 필요하다고 말하던 문장이 남아 있지 않다.
    assert.doesNotMatch(red, /않은 것이고 승인이 필요하다/)
  })

  test('단언 전에 던진 예외는 red가 아니라고 실행 역할과 테스트 설계 역할이 같이 말한다', () => {
    const runner = read('capabilities/test-execution/agents/test-runner.md')
    assert.match(runner, /단언에 닿기 전에 던진 예외/)
    assert.match(runner, /하나라도\*\* 3에 걸리면 `rejected`다/)
    assert.match(read('capabilities/test-design/agents/tester.md'), /단언에 닿기 전에 터지는 테스트도 같습니다/)
  })

  test('명령 본문의 단계 수는 Git 단계를 뺀 수다', async () => {
    // 생성기 스크립트(generate.mjs)를 불러오면 생성이 통째로 돈다. 부작용 없는 쪽에서 가져온다.
    const { stepCountLine } = await import('../generators/commands.mjs')
    assert.equal(stepCountLine({ stepCount: 29, gitStepCount: 6 }), '단계 23개다. 수동인 Git 단계 6개는 순서에 들지 않는다.')
    assert.equal(stepCountLine({ stepCount: 3, gitStepCount: 0 }), '단계 3개다.')
    // 모양이 틀려도 던지지 않는다.
    assert.equal(stepCountLine({ stepCount: 3 }), '단계 3개다.')
    assert.equal(stepCountLine({ stepCount: 2, gitStepCount: 5 }), '단계 2개다.')
    assert.equal(stepCountLine(undefined), '단계 0개다.')
  })

  test('끼운 단계의 알림이 팩을 켰을 때만 붙는다고 말한다', async () => {
    const { renderInsertionNotice } = await import('../generators/commands.mjs')
    assert.match(renderInsertionNotice([{ profile: 'p', id: 'accessibility' }], 'packs/packs.yaml'), /저장소가 그 팩을 켰을 때만 붙는다\. 붙는지는 `npm run step`이 말한다\./)
    assert.equal(renderInsertionNotice([], 'packs/packs.yaml'), '')
  })
}
// ---------------------------------------------------------------- 실환경 적용 (ADR-0049)
// 사고는 변경 흐름 밖에서 났다. 값 없이 나간 빌드, 적용되지 않고 남은 마이그레이션.
// 이 흐름에서 승인이나 적용 뒤 확인이 빠지면 "적용했다"는 자기신고만 남는다.
{
  const { readFileSync } = await import('node:fs')
  const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8')
  const workflow = parseYaml(read('workflows/rollout.yaml'))
  const capability = parseYaml(read('capabilities/rollout/capability.yaml'))
  const step = (id) => workflow.steps.find((s) => s.id === id)

  test('rollout의 순서는 확인 → 계획 → 적용 → 실측 → 기록이다', () => {
    assert.deepEqual(
      workflow.steps.map((s) => s.id),
      ['inspect', 'plan', 'apply', 'verify', 'record'],
    )
    assert.deepEqual(step('plan').dependsOn, ['inspect'])
    assert.deepEqual(step('apply').dependsOn, ['plan'])
    assert.deepEqual(step('verify').dependsOn, ['apply'])
    assert.deepEqual(step('record').dependsOn, ['verify'])
  })

  test('적용은 사람이 시작하고 승인과 계획을 전이 조건으로 본다', () => {
    const apply = step('apply')
    assert.equal(apply.trigger, 'manual')
    assert.equal(apply.gate, 'require-rollout-approval')
    assert.ok(apply.expect.some((c) => c.evidence === 'approval-record' && c.status === 'granted'))
    assert.ok(apply.expect.some((c) => c.evidence === 'rollout-plan' && c.from === 'plan'))
    const variant = capability.variants.apply
    assert.equal(variant.requiresApproval, true)
    assert.equal(variant.permissions.destructive, true)
    assert.equal(variant.completion.expectedStatus['approval-record'], 'granted')
  })

  // 읽기만 하는 변형이 무엇인가를 바꿀 수 있으면 "확인"이 적용이 된다.
  test('확인하는 변형은 읽기 전용이다', () => {
    for (const name of ['inspect', 'plan', 'verify']) {
      const { permissions } = capability.variants[name]
      assert.equal(permissions.filesystem, 'read', name)
      assert.equal(permissions.destructive, false, name)
    }
  })

  // 적용이 실패했거나 되돌렸어도 확인은 한다.
  test('적용 결과가 무엇이든 실측으로 간다', () => {
    const statuses = step('verify').expectAnyOf.flatMap((g) => g.conditions.map((c) => c.status))
    assert.deepEqual(statuses.sort(), ['applied', 'failed', 'rolled-back'])
    assert.equal(step('record').gate, 'require-rollout-verification')
  })
}

test('명령을 미리 알 수 없는 승인 변형은 사유가 있어야 인정된다', () => {
  const capabilities = new Map([['rollout', { variants: { apply: { requiresApproval: true } } }]])
  const mismatches = (table) => findPermissionMismatches(capabilities, table, 'claude')
  assert.deepEqual(mismatches({}), [{ key: 'rollout#apply', problem: 'unprojected' }])
  assert.deepEqual(mismatches({ approvalUnprojectable: { 'rollout#apply': '  ' } }), [
    { key: 'rollout#apply', problem: 'unprojected' },
  ])
  assert.deepEqual(mismatches({ approvalUnprojectable: { 'rollout#apply': '명령이 저장소마다 다르다' } }), [])
  // 없는 변형의 사유는 고아다.
  assert.deepEqual(mismatches({ approvalUnprojectable: { 'rollout#apply': 'x', 'rollout#gone': 'y' } }), [
    { key: 'rollout#gone', problem: 'orphan' },
  ])
  // 없는 변형이 패턴과 사유 둘 다에 있어도 한 번만 보고한다.
  assert.deepEqual(
    mismatches({
      approvalRequired: { 'rollout#gone': { claude: ['Bash(x:*)'] } },
      approvalUnprojectable: { 'rollout#apply': 'x', 'rollout#gone': 'y' },
    }),
    [{ key: 'rollout#gone', problem: 'orphan' }],
  )
  // 패턴과 사유가 함께 있으면 어느 쪽이 맞는지 알 수 없다.
  assert.deepEqual(
    mismatches({
      approvalRequired: { 'rollout#apply': { claude: ['Bash(x:*)'] } },
      approvalUnprojectable: { 'rollout#apply': 'y' },
    }),
    [{ key: 'rollout#apply', problem: 'both' }],
  )
})

// 승인은 사람이 준다. 역할에게 넘기는 증거 목록에 섞여 나와도 그렇게 읽혀야 한다 (ADR-0066).
test('승인 기록에는 사람이 준다고 표시한다 — 실제 rollout의 적용 단계에서도', async () => {
  const { readFileSync } = await import('node:fs')
  const read = (path) => parseYaml(readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8'))
  const text = renderStepBriefing(
    buildStepBriefing({
      workflow: read('workflows/rollout.yaml'),
      stepId: 'apply',
      capabilities: new Map([['rollout', read('capabilities/rollout/capability.yaml')]]),
    }),
  )
  assert.match(text, /approval-record\s+필수 · artifact 필수 · 사람이 준다 — 역할이 만들지 않는다/)
  assert.doesNotMatch(text, /rollout-result[^\n]*사람이 준다/)
  // 실제 환경을 바꾸는 단계에 「읽기 전용」이라는 말이 나오지 않는다.
  assert.doesNotMatch(text, /읽기 전용이다/)
  assert.match(text, /\(rollout 3\/5\)/)
})
// ---------------------------------------------------------------- 남은 흐름 (ADR-0050)
// 넷 다 코드를 고치지 않고 환경을 바꾸지 않는다. 그리고 실패가 아닌 끝이 값으로 있어야
// 그 자리에 가장 그럴듯한 성공이 적히지 않는다.
{
  const { readFileSync } = await import('node:fs')
  const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8')
  const flow = (id) => parseYaml(read(`workflows/${id}.yaml`))
  const cap = (id) => parseYaml(read(`capabilities/${id}/capability.yaml`))
  const vocab = JSON.parse(read('packages/manifest-contracts/vocabulary.json'))
  const 흐름 = { investigate: 'investigation', decide: 'decision', incident: 'incident', performance: 'performance' }

  test('남은 흐름의 어느 변형도 파괴적이지 않고 승인을 요구하지 않는다', () => {
    for (const id of Object.values(흐름)) {
      for (const [name, variant] of Object.entries(cap(id).variants)) {
        assert.equal(variant.permissions.destructive, false, `${id}#${name}`)
        assert.notEqual(variant.requiresApproval, true, `${id}#${name}`)
      }
    }
  })

  test('남은 흐름은 게이트가 하나씩이다', () => {
    const gates = (id) => flow(id).steps.filter((s) => s.gate).map((s) => `${s.id}:${s.gate}`)
    assert.deepEqual(gates('investigate'), ['findings:require-reproducible-basis'])
    assert.deepEqual(gates('decide'), ['record:require-user-decision'])
    assert.deepEqual(gates('incident'), ['cause:require-mitigation-first'])
    assert.deepEqual(gates('performance'), ['remeasure:require-same-measurement'])
  })

  test('실패가 아닌 끝이 어휘에 있다', () => {
    const has = (kind, status) => assert.ok(vocab.evidence[kind].statuses.includes(status), `${kind}: ${status}`)
    has('investigation-findings', 'inconclusive')
    has('incident-mitigation', 'not-possible')
    has('incident-cause', 'unknown')
    has('performance-verdict', 'discarded')
  })

  // 에이전트가 만들 수 있으면 추천이 결정이 된다.
  test('사용자의 선택은 어느 변형의 산출도 아니고 기록의 전이 조건이다', () => {
    assert.deepEqual(vocab.evidence['decision-choice'].statuses, ['chosen'])
    for (const variant of Object.values(cap('decision').variants)) {
      assert.ok(!variant.evidence.some((e) => e.kind === 'decision-choice'))
    }
    const record = flow('decide').steps.find((s) => s.id === 'record')
    assert.equal(record.trigger, 'manual')
    const choice = record.expect.find((c) => c.evidence === 'decision-choice')
    assert.equal(choice.status, 'chosen')
    assert.equal(choice.from, undefined)
  })

  // 수단을 정한 것은 완화가 아니다. 자동으로 넘어가면 정한 순간에 원인 단계가 시작된다.
  test('장애의 원인 단계는 사람이 시작하고, 정한 완화는 적용 뒤 확인과 함께여야 지난다', () => {
    const steps = flow('incident').steps
    assert.deepEqual(steps.map((s) => s.id), ['impact', 'mitigation', 'cause', 'prevention'])
    const cause = steps.find((s) => s.id === 'cause')
    assert.deepEqual(cause.dependsOn, ['mitigation'])
    assert.equal(cause.trigger, 'manual')
    const groups = cause.expectAnyOf.map((g) => g.conditions.map((c) => `${c.evidence}=${c.status}`))
    assert.deepEqual(groups, [
      ['incident-mitigation=planned', 'rollout-verification=passed'],
      ['incident-mitigation=not-needed'],
      ['incident-mitigation=not-possible'],
    ])
    assert.ok(!vocab.evidence['incident-mitigation'].statuses.includes('mitigated'))
  })

  test('성능 판정은 가설과 재측정을 함께 받는다', () => {
    assert.deepEqual(cap('performance').variants.verdict.requires, [
      'performance.hypothesis',
      'performance.remeasurement',
    ])
  })

  // 재측정 앞에서 변경이 흐름 밖에서 일어난다. 자동으로 넘어가면 바꾸기 전 값을 다시 잰다.
  test('성능의 재측정은 사람이 시작한다', () => {
    const steps = flow('performance').steps
    assert.equal(steps.find((s) => s.id === 'baseline').trigger, 'manual')
    assert.equal(steps.find((s) => s.id === 'remeasure').trigger, 'manual')
  })
}

// ---------------------------------------------------------------- 흐름 밖에서 오는 증거 (ADR-0050)
// 사용자의 선택과 다른 흐름의 확인은 어느 단계의 산출도 아니다. 안내가 적는 법을 말하지
// 않았고, 적으면 그 단계의 역할이 만든 것으로 찍혔다.
{
  const { externalConditions } = await import('../briefing/step.mjs')
  const { readFileSync } = await import('node:fs')
  const read = (path) => parseYaml(readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8'))

  test('from이 없고 이 단계가 선언하지도 않은 조건을 흐름 밖 증거로 본다', () => {
    const step = {
      expect: [
        { evidence: 'a', status: 'x', from: 'earlier' },
        { evidence: 'choice', status: 'chosen' },
        { evidence: 'own', status: 'granted' },
        null,
      ],
      expectAnyOf: [
        { conditions: [{ evidence: 'other-flow', status: 'passed' }, { evidence: 'choice', status: 'chosen' }] },
        { conditions: 'broken' },
      ],
    }
    assert.deepEqual(externalConditions(step, ['own']), [
      { evidence: 'choice', status: 'chosen' },
      { evidence: 'other-flow', status: 'passed' },
    ])
    assert.deepEqual(externalConditions(undefined, undefined), [])
  })

  test('실제 흐름에서 사용자의 선택과 다른 흐름의 확인이 흐름 밖 증거로 나온다', () => {
    const brief = (flow, stepId, capability) =>
      renderStepBriefing(
        buildStepBriefing({
          workflow: read(`workflows/${flow}.yaml`),
          stepId,
          capabilities: new Map([[capability, read(`capabilities/${capability}/capability.yaml`)]]),
        }),
      )
    const decide = brief('decide', 'record', 'decision')
    assert.match(decide, /흐름 밖에서 오는 증거 {2}\(역할이 만들지 않는다 — 사람이 주거나 다른 흐름이 남긴다\)\n\s+decision-choice = chosen\n\s+적는 법 {2}npm run record -- decide record decision-choice chosen [^\n]*--produced-by <남긴 쪽>/)
    assert.match(brief('incident', 'cause', 'incident'), /흐름 밖에서 오는 증거[^\n]*\n\s+rollout-verification = passed/)
    // 그 단계가 스스로 선언한 증거는 흐름 밖이 아니다 — rollout의 승인 기록.
    assert.doesNotMatch(brief('rollout', 'apply', 'rollout'), /흐름 밖에서 오는 증거/)
    assert.doesNotMatch(brief('decide', 'options', 'decision'), /흐름 밖에서 오는 증거/)
  })

  test('사용자의 선택은 어느 역할의 산출로도 선언되지 않는다', () => {
    const decision = read('capabilities/decision/capability.yaml')
    const kinds = Object.values(decision.variants ?? {}).flatMap((v) => (v.evidence ?? []).map((e) => e.kind))
    assert.equal(kinds.includes('decision-choice'), false)
  })
}

// ---------------------------------------------------------------- 조사 흐름의 첫 실행이 드러낸 틈 (ADR-0071)
{
  const { readFileSync, readdirSync } = await import('node:fs')
  const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8')
  const { readsApplicability, transitionParagraph, commandsFromWorkflows } = await import('../generators/commands.mjs')
  const { consumedLine, missingEvidenceLine } = await import('../briefing/step.mjs')
  const { buildRecord, renderRecord } = await import('../briefing/record.mjs')

  test('계층 해당 여부를 전이 조건으로 보는 흐름만 계층 문단을 받는다', () => {
    const applies = { steps: [{ id: 'a', expect: [{ evidence: 'test.e2e.applicability', status: 'applicable' }] }] }
    const anyOf = { steps: [{ id: 'a', expectAnyOf: [{ conditions: [{ evidence: 'test.ui.applicability', status: 'not-applicable' }] }] }] }
    const none = { steps: [{ id: 'a', expect: [{ evidence: 'investigation-question', status: 'recorded' }] }] }
    assert.equal(readsApplicability(applies), true)
    assert.equal(readsApplicability(anyOf), true)
    assert.equal(readsApplicability(none), false)
    // 모양이 틀려도 던지지 않는다.
    assert.equal(readsApplicability(undefined), false)
    assert.equal(readsApplicability({ steps: [null, { expect: 'x', expectAnyOf: [null] }] }), false)

    assert.match(transitionParagraph({ readsApplicability: true }), /계층은 전부 필수다/)
    assert.doesNotMatch(transitionParagraph({ readsApplicability: false }), /계층|applicability/)
    assert.doesNotMatch(transitionParagraph(undefined), /계층/)
    assert.match(transitionParagraph(undefined), /전이 조건이고/)
  })

  test('게이트의 소비 증거 가운데 이 단계가 남기는 것은 그렇다고 적는다', () => {
    assert.equal(
      consumedLine(['investigation-question', 'investigation-findings'], [{ kind: 'investigation-findings' }]),
      'investigation-question · investigation-findings (이 단계가 남긴다)',
    )
    assert.equal(consumedLine(['a', 'b'], undefined), 'a · b')
    assert.equal(consumedLine(undefined, [{ kind: 'a' }]), '')
    assert.equal(consumedLine(['a', null, ''], [null, {}]), 'a')
    // 승인은 선언에 있어도 이 단계가 만드는 것이 아니다 (#162 리뷰).
    assert.equal(
      consumedLine(['rollout-plan', 'approval-record'], [{ kind: 'approval-record' }, { kind: 'rollout-result' }]),
      'rollout-plan · approval-record (사람이 준다)',
    )
    assert.equal(consumedLine(['approval-record'], undefined), 'approval-record (사람이 준다)')

    const wf = parseYaml(read('workflows/investigate.yaml'))
    const capability = parseYaml(read('capabilities/investigation/capability.yaml'))
    const gates = new Map([['require-reproducible-basis', read('workflows/gates/require-reproducible-basis.md')]])
    const text = renderStepBriefing(
      buildStepBriefing({ workflow: wf, stepId: 'findings', capabilities: new Map([['investigation', capability]]), gates }),
    )
    assert.match(text, /소비 증거 {2}investigation-question · investigation-findings \(이 단계가 남긴다\)/)
  })

  test('앞 단계에 기대지 않는 단계에서 증거 파일이 없는 것은 빠진 것으로 말하지 않는다', () => {
    const first = missingEvidenceLine({ dependsOn: [], expects: [], expectAnyOf: [] }, '.harness/runs/r/evidence.yaml')
    assert.match(first, /^아직 적힌 증거가 없다/)
    assert.match(first, /\.harness\/runs\/r\/evidence\.yaml은 첫 기록 때 생긴다/)
    assert.doesNotMatch(first, /대조하지 않았다/)
    for (const leaning of [{ dependsOn: ['question'] }, { expects: [{}] }, { expectAnyOf: [{}] }]) {
      assert.equal(missingEvidenceLine(leaning, 'p'), '증거를 대조하지 않았다 — p이 없다.')
    }
    assert.match(missingEvidenceLine(undefined, 'p'), /^아직 적힌 증거가 없다/)
  })

  test('레코드에 흐름을 적는다 — 단계 바로 뒤에', () => {
    const record = buildRecord({ kind: 'k', status: 's', step: 'specification', workflow: 'change-light', summary: 'x' })
    assert.equal(record.workflow, 'change-light')
    assert.equal(renderRecord(record), '- kind: k\n  status: s\n  step: specification\n  workflow: change-light\n  summary: x\n')
    // 없으면 필드를 두지 않는다. 전에 적힌 레코드와 같은 모양이다.
    assert.equal('workflow' in buildRecord({ kind: 'k', status: 's', step: 'a' }), false)
    // 흐름이 적힌 레코드를 적은 뒤의 검사가 짚지 않는다.
    assert.deepEqual(lintEvidenceRecords([{ kind: 'k', status: 's', step: 'a', workflow: 'change' }], {}), [])
  })

  test('조사의 concluded 조건은 게이트가 정한다고 게이트와 역할이 같이 말한다', () => {
    assert.match(read('workflows/gates/require-reproducible-basis.md'), /느슨하게 적었어도 이 표가 우선한다/)
    const role = read('capabilities/investigation/agents/investigator.md')
    assert.match(role, /`concluded`의 조건은 여기서 정하지 않습니다/)
    assert.match(role, /하나라도 「추정」이나 「확인 못\s+함」이면 `inconclusive`입니다/)
    assert.match(role, /\.harness\/runs\/<runId>\//)
    assert.match(role, /파일 쓰기가 거부되면/)
    assert.match(role, /앞 문서를 덮어쓰지 않습니다/)
  })

  test('change-light의 설명이 어느 두 계층인지 이름으로 말한다', () => {
    const { description } = parseYaml(read('workflows/change-light.yaml'))
    assert.match(description, /integration ·\s+e2e가 둘 다 해당 없음/)
    assert.doesNotMatch(description, /두 계층이\s+해당 없음/)
  })
}

// ---------------------------------------------------------------- 통합 계층의 해당 여부 조건과 change-light의 시작 조건 (ADR-0072)
{
  const { readFileSync } = await import('node:fs')
  const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8')
  // 줄바꿈 위치는 계약이 고정하지 않는다 — 공백을 한 칸으로 접어 글자만 본다.
  const fold = (text) => text.replace(/\s+/g, ' ')

  const HEAD = '**통합 계층은 아래 가운데 하나라도 참이면 해당 있음입니다** (ADR-0072).'
  const Q1 = '수용 기준의 관찰 지점이 둘 이상의 실제 모듈 또는 프로세스 경계를 지난 뒤에 있고, unit · ui 테스트가 그 경로를 보지 못하는가.'
  const Q2 = '프로파일이 통합 계층에 배정한 파일(`testing.layers.integration.filePatterns`)이나 수동 절차(`testing.layers.integration.manual.procedure`)가 이 변경이 바꾸는 값 · 동작을 이미 단언 · 확인하는가.'
  const TAIL = '둘 다 거짓이면 해당 없음입니다. 질문마다 어떻게 확인했는지(읽은 파일 · 돌린 검색)를 사유에 적습니다.'
  const APPROVAL = '**통합 · E2E를 해당 없음으로 판정하면 사람의 승인이 있어야 판정 단계를 통과합니다** (ADR-0066).'
  const LAYER_PARAGRAPH = '테스트 계층의 해당 여부도 여기서 판정합니다'

  const START_COND = '프로파일이 사람이 보는 출력을 통합 · E2E 계층에 배정한 저장소에서는 그 출력을 바꾸는 변경을 이 흐름으로 시작하지 않는다.'
  const START_REF = '시작 전에 계약 고정 역할 문서의 통합 계층 두 질문에 답해 본다 (ADR-0072).'
  const OPS_REF = '시작 전에 통합 계층의 두 질문(`capabilities/specification/agents/spec.md`의 해당 여부 판정 · ADR-0072)에 답해 본다. 하나라도 참이면 `change`로 시작한다.'

  test('계약 고정 역할 문서가 통합 계층의 두 질문과 판정 규칙을 적는다', () => {
    const spec = fold(read('capabilities/specification/agents/spec.md'))
    assert.equal(spec.includes(HEAD), true, '머리 문장')
    assert.equal(spec.includes(Q1), true, '첫째 질문')
    assert.equal(spec.includes(Q2), true, '둘째 질문')
    assert.equal(spec.includes(TAIL), true, '맺음 문장')
    assert.equal(spec.includes('testing.layers.integration.filePatterns'), true)
    // 번호가 붙은 목록이고 이 순서다.
    assert.equal(spec.includes(`1. ${Q1}`), true, '1번 질문')
    assert.equal(spec.includes(`2. ${Q2}`), true, '2번 질문')
    const at = [HEAD, Q1, Q2, TAIL].map((sentence) => spec.indexOf(sentence))
    assert.equal(at.every((index) => index >= 0) && at[0] < at[1] && at[1] < at[2] && at[2] < at[3], true, '머리 · 질문 둘 · 맺음의 순서')
  })

  test('통합 계층의 두 질문은 해당 여부 문단 뒤, 승인 문단 앞에 있고 승인 문장은 그대로다', () => {
    const spec = fold(read('capabilities/specification/agents/spec.md'))
    const layer = spec.indexOf(LAYER_PARAGRAPH)
    const head = spec.indexOf(HEAD)
    const tail = spec.indexOf(TAIL)
    const approval = spec.indexOf(APPROVAL)
    assert.equal(approval >= 0, true, '승인 문단의 첫 문장이 그대로 있다')
    assert.equal(layer >= 0, true)
    assert.equal(head >= 0 && tail >= 0, true, 'C1 문단이 있다')
    assert.equal(layer < head && tail < approval, true, '자리의 순서')
  })

  test('통합 계층의 질문은 둘뿐이고 셋째 질문의 말이 없다', () => {
    const spec = read('capabilities/specification/agents/spec.md')
    assert.doesNotMatch(spec, /모듈 사이의\s+계약/)
  })

  test('게이트 표에 통합 해당 없음 사유를 질문에 대조하는 행이 하나 더해진다', () => {
    const gate = read('workflows/gates/require-test-evidence.md')
    const section = gate.split(/^## 검사\s*$/m)[1] ?? ''
    const body = section.split(/^## /m)[0]
    const rows = body.split('\n').filter((line) => line.startsWith('|'))
    // 머리 행 · 구분 행을 뺀 자료 행.
    const data = rows.slice(2)
    assert.equal(data.length, 7)
    assert.equal(
      data[0],
      '| unit | `test.unit.result`가 존재한다. 없으면 계약 고정 단계가 `test.unit.applicability`를 `not-applicable`로 판정했고 **`approval-record: granted`가 있으며** 아래 「unit을 넘어간 변경」의 조건을 모두 채워야 한다 |',
    )
    assert.equal(data[1], '| ui | `test.ui.result`가 있거나, 계약 고정 단계가 `test.ui.applicability`를 `not-applicable`로 판정함 |')
    assert.equal(
      data[2],
      '| integration | `test.integration.result` 또는 `test.integration.manual-result`가 있거나, 계약 고정 단계가 `test.integration.applicability`를 `not-applicable`로 판정했고 **`approval-record: granted`가 있음** |',
    )
    assert.equal(
      data[3],
      '| e2e | `test.e2e.result` 또는 `test.e2e.manual-result`가 있거나, 계약 고정 단계가 `test.e2e.applicability`를 `not-applicable`로 판정했고 **`approval-record: granted`가 있거나 승인이 면제됨** (아래 「e2e의 승인 면제」 행) |',
    )
    const added = data[4] ?? ''
    assert.match(added, /^\| integration의 해당 없음 사유 \|/)
    assert.match(added, /ADR-0072/)
    assert.match(added, /\*\*차단\*\*/)
    assert.match(added, /두 답이 모두 거짓/)
    assert.match(added, /답이 하나라도 참이면/)
    assert.match(added, /도구는 보지 않는다/)
    assert.equal(
      data[5],
      '| e2e의 해당 없음 사유 | 사유가 E2E 계층의 두 질문(계약 고정 역할 문서의 해당 여부 판정 · ADR-0081)에 각각 답하고, 질문마다 어떻게 확인했는지(읽은 파일 · 돌린 검색)를 적었고, **두 답이 모두 거짓**임. 하나라도 빠지거나 답이 하나라도 참이면 **차단** — 참이면 해당 있음이다. 승인이 면제된 판정에도 같다. 사람이 읽어 본다 — 도구는 보지 않는다 |',
    )
    assert.equal(
      data[6],
      '| e2e의 승인 면제 | 판정 단계의 안내가 「해당 없음 승인 면제」 묶음을 냈고, base 대비 변경 파일이 전부 프로파일의 `e2eExemptPaths` 안이며 프로파일 파일이 그 변경에 없고, 선언한 경로가 E2E 계층이 읽는 것을 담지 않음 (ADR-0081). 셋 다 참이어야 면제다. 하나라도 아니면 **`approval-record: granted`가 있어야 한다** |',
    )
  })

  test('change-light의 설명이 시작 조건과 두 질문이 있는 곳을 앞 200자 안에서 말한다', () => {
    const { description } = parseYaml(read('workflows/change-light.yaml'))
    const folded = fold(String(description)).trim()
    const second = folded.indexOf(START_COND)
    const third = folded.indexOf(START_REF)
    assert.equal(second >= 0, true, '둘째 문장')
    assert.equal(third >= 0, true, '셋째 문장')
    assert.equal(second < third, true)
    // 생성기는 접은 설명의 앞 200자만 싣는다 — 두 문장이 마침표까지 그 안에 있다.
    const head = folded.slice(0, 200)
    assert.equal(head.includes(START_COND), true, '앞 200자 안의 둘째 문장')
    assert.equal(head.includes(START_REF), true, '앞 200자 안의 셋째 문장')
    // 질문의 글자를 옮겨 적지 않고 가리키기만 한다.
    assert.equal(folded.includes(Q1) || folded.includes(Q2), false)
  })

  test('운영 문서 1.1절이 시작 조건을 설명과 같은 글자로 말한다', () => {
    const ops = fold(read('docs/operations.md'))
    assert.equal(ops.includes(START_COND), true, '첫 문장')
    assert.equal(ops.includes(OPS_REF), true, '둘째 문장')
    const { description } = parseYaml(read('workflows/change-light.yaml'))
    assert.equal(fold(String(description)).includes(START_COND), true, '설명의 둘째 문장과 같은 글자')
    assert.equal(ops.includes(Q1) || ops.includes(Q2), false, '질문을 옮겨 적지 않는다')
  })

  test('ADR-0045의 다시 볼 조건 첫째가 ADR-0072가 답한 곳을 가리킨다', () => {
    const adr = fold(read('docs/adr/0045-light-change-workflow.md'))
    const section = adr.split('## 다시 볼 조건')[1] ?? ''
    const pointer = 'ADR-0072가 이 조건에 답한다 — 통합 계층의 해당 여부를 가르는 질문과 시작 조건을 적었다.'
    const first = section.indexOf('자격 조건이 틀린 것이다.')
    const at = section.indexOf(pointer)
    const second = section.indexOf('이 흐름을 지난 변경에서 통합 결함이 나오면.')
    assert.equal(at >= 0, true, '가리키는 줄')
    assert.equal(first >= 0 && first < at && at < second, true, '첫째 항목 바로 아래')
  })
}

// ---------------------------------------------------------------- 통합 계층 판정과 변경의 대조
const { matchesFilePattern, crossCheckTarget, findCrossCheck, renderCrossCheck } = await import('../briefing/cross-check.mjs')
const { workingTreeChanges } = await import('../briefing/tree.mjs')

test('matchesFilePattern: 글자 그대로인 패턴은 같은 경로에만 맞는다', () => {
  const p = 'tooling/validators/generation-failure.test.mjs'
  assert.equal(matchesFilePattern(p, p), true)
  assert.equal(matchesFilePattern(`x/${p}`, p), false)
  assert.equal(matchesFilePattern(`${p}.bak`, p), false)
  assert.equal(matchesFilePattern('a.txt', 'a.txt'), true)
  assert.equal(matchesFilePattern('src/a.txt', 'a.txt'), false)
})

test('matchesFilePattern: *는 /를 넘지 않고 .은 글자 그대로다', () => {
  const p = 'tooling/validators/*.e2e.test.mjs'
  assert.equal(matchesFilePattern('tooling/validators/mirror.e2e.test.mjs', p), true)
  assert.equal(matchesFilePattern('tooling/validators/sub/a.e2e.test.mjs', p), false)
  assert.equal(matchesFilePattern('tooling/validators/aXe2e.test.mjs', p), false)
  assert.equal(matchesFilePattern('tooling/validators/.e2e.test.mjs', p), true)
  assert.equal(matchesFilePattern('aXXb', 'a**b'), true)
  assert.equal(matchesFilePattern('a/b', 'a**b'), false)
})

test('matchesFilePattern: **는 디렉터리 0개 이상이다', () => {
  assert.equal(matchesFilePattern('a.integration.test.ts', '**/*.integration.test.ts'), true)
  assert.equal(matchesFilePattern('src/x/y.integration.test.ts', '**/*.integration.test.ts'), true)
  assert.equal(matchesFilePattern('src/x/y.integration.test.tsx', '**/*.integration.test.ts'), false)
  assert.equal(matchesFilePattern('e2e/a.spec.ts', 'e2e/**/*.spec.ts'), true)
  assert.equal(matchesFilePattern('e2e/x/y/a.spec.ts', 'e2e/**/*.spec.ts'), true)
  assert.equal(matchesFilePattern('src/e2e/a.spec.ts', 'e2e/**/*.spec.ts'), false)
  assert.equal(matchesFilePattern('a/b/c.txt', 'a/**'), true)
  assert.equal(matchesFilePattern('b/c.txt', 'a/**'), false)
  assert.equal(matchesFilePattern('x/y/z.txt', '**'), true)
})

test('matchesFilePattern: ?는 /가 아닌 한 글자이고 괄호 · 대괄호 · 중괄호는 글자 그대로다', () => {
  assert.equal(matchesFilePattern('ab.mjs', 'a?.mjs'), true)
  assert.equal(matchesFilePattern('a.mjs', 'a?.mjs'), false)
  assert.equal(matchesFilePattern('a/.mjs', 'a?.mjs'), false)
  assert.equal(matchesFilePattern('app/(group)/[id].test.ts', 'app/(group)/[id].test.ts'), true)
  assert.equal(matchesFilePattern('app/group/i.test.ts', 'app/(group)/[id].test.ts'), false)
  assert.equal(matchesFilePattern('{a,b}.ts', '{a,b}.ts'), true)
  assert.equal(matchesFilePattern('a.ts', '{a,b}.ts'), false)
  assert.equal(matchesFilePattern('a+b.ts', 'a+b.ts'), true)
  assert.equal(matchesFilePattern('aab.ts', 'a+b.ts'), false)
})

test('matchesFilePattern: 문자열이 아니거나 빈 값이면 false이고 던지지 않는다', () => {
  for (const bad of [undefined, null, 1, {}, [], '']) {
    assert.equal(matchesFilePattern(bad, 'a.txt'), false)
    assert.equal(matchesFilePattern('a.txt', bad), false)
  }
  assert.equal(matchesFilePattern(), false)
})

const NOT_APPLICABLE = { kind: 'test.integration.applicability', status: 'not-applicable', step: 'specification' }
const APPLICABLE = { kind: 'test.integration.applicability', status: 'applicable', step: 'specification' }

test('crossCheckTarget: 판정 단계 · 마지막 값 not-applicable · 패턴이 있으면 대상이다', () => {
  assert.deepEqual(
    crossCheckTarget({ capability: 'review', evidence: [NOT_APPLICABLE], filePatterns: ['a/**'] }),
    { patterns: ['a/**'] },
  )
})

test('crossCheckTarget: 같은 kind의 마지막 레코드가 이긴다', () => {
  const pattern = ['a/**']
  assert.equal(crossCheckTarget({ capability: 'review', evidence: [NOT_APPLICABLE, APPLICABLE], filePatterns: pattern }), null)
  assert.deepEqual(
    crossCheckTarget({ capability: 'review', evidence: [APPLICABLE, NOT_APPLICABLE], filePatterns: pattern }),
    { patterns: pattern },
  )
  assert.deepEqual(
    crossCheckTarget({
      capability: 'review',
      evidence: [APPLICABLE, { ...NOT_APPLICABLE, step: 'other', workflow: 'x' }],
      filePatterns: pattern,
    }),
    { patterns: pattern },
  )
})

test('crossCheckTarget: 조건 하나라도 아니면 null이고 던지지 않는다', () => {
  const ok = { capability: 'review', evidence: [NOT_APPLICABLE], filePatterns: ['a/**'] }
  assert.equal(crossCheckTarget({ ...ok, capability: 'documentation' }), null)
  assert.equal(crossCheckTarget({ ...ok, capability: null }), null)
  assert.equal(crossCheckTarget({ ...ok, evidence: undefined }), null)
  assert.equal(crossCheckTarget({ ...ok, evidence: null }), null)
  assert.equal(crossCheckTarget({ ...ok, evidence: [] }), null)
  assert.equal(crossCheckTarget({ ...ok, evidence: [{ kind: 'test.ui.applicability', status: 'not-applicable' }] }), null)
  assert.equal(crossCheckTarget({ ...ok, filePatterns: undefined }), null)
  assert.equal(crossCheckTarget({ ...ok, filePatterns: [] }), null)
  assert.equal(crossCheckTarget({ ...ok, filePatterns: ['', 3, null] }), null)
  assert.equal(crossCheckTarget(), null)
  assert.equal(crossCheckTarget({}), null)
})

test('crossCheckTarget: 패턴에서 빈 값과 문자열이 아닌 것을 빼고 같은 값은 처음 것만 순서대로 남긴다', () => {
  assert.deepEqual(
    crossCheckTarget({
      capability: 'review',
      evidence: [NOT_APPLICABLE],
      filePatterns: ['b/**', '', 5, 'a/**', null, 'b/**', 'a/**', 'c'],
    }),
    { patterns: ['b/**', 'a/**', 'c'] },
  )
})

test('findCrossCheck: 맞는 파일만 중복 없이 정렬해 낸다', () => {
  assert.deepEqual(
    findCrossCheck({
      patterns: ['src/**/*.test.mjs', 'e2e/*.spec.ts'],
      changes: { files: ['src/b.test.mjs', 'README.md', 'e2e/a.spec.ts', 'src/a.test.mjs', 'src/b.test.mjs'] },
    }),
    { files: ['e2e/a.spec.ts', 'src/a.test.mjs', 'src/b.test.mjs'] },
  )
})

test('findCrossCheck: 대조할 것이 없거나 걸린 것이 없으면 null이다', () => {
  const patterns = ['src/**/*.test.mjs']
  assert.equal(findCrossCheck(), null)
  assert.equal(findCrossCheck(null), null)
  assert.equal(findCrossCheck({ patterns }), null)
  assert.equal(findCrossCheck({ patterns, changes: { files: ['README.md'] } }), null)
  assert.equal(findCrossCheck({ patterns, changes: { files: [] } }), null)
})

test('findCrossCheck: changes.error가 있으면 files가 함께 있어도 error다', () => {
  assert.deepEqual(findCrossCheck({ patterns: ['*.mjs'], changes: { error: 'boom' } }), { error: 'boom' })
  assert.deepEqual(
    findCrossCheck({ patterns: ['*.mjs'], changes: { error: 'boom', files: ['a.mjs'] } }),
    { error: 'boom' },
  )
})

test('renderCrossCheck: files는 글자 그대로의 줄을 파일마다 하나씩 낸다', () => {
  const head = ['', '⚠ 통합 계층을 해당 없음으로 판정했는데 통합 계층 파일이 바뀌었다']
  const tail = ['  계약 고정 단계의 판정을 다시 본다 — 통합 계층의 둘째 질문 (ADR-0072 · ADR-0073)']
  assert.deepEqual(renderCrossCheck({ files: ['a/x.test.mjs'] }), [...head, '    a/x.test.mjs', ...tail])
  assert.deepEqual(
    renderCrossCheck({ files: ['a/x.test.mjs', 'b/y.test.mjs', 'c z/한글.test.mjs'] }),
    [...head, '    a/x.test.mjs', '    b/y.test.mjs', '    c z/한글.test.mjs', ...tail],
  )
})

test('renderCrossCheck: error는 빈 줄과 한 줄이고 여러 줄이면 첫 줄만 쓴다', () => {
  const line = (why) => ['', `⚠ 통합 계층 판정과 변경을 대조하지 못했다 — 작업 트리의 변경을 구하지 못했다: ${why}`]
  assert.deepEqual(renderCrossCheck({ error: 'git이 없다' }), line('git이 없다'))
  assert.deepEqual(renderCrossCheck({ error: '첫 줄\n둘째 줄\n셋째 줄' }), line('첫 줄'))
})

test('renderCrossCheck: null이면 빈 배열이다', () => {
  assert.deepEqual(renderCrossCheck(null), [])
})

const removeRepo = (repo) => recFs.rmSync(repo, { recursive: true, force: true })

test('workingTreeChanges: 깨끗한 작업 트리는 files가 비어 있다', () => {
  const { repo } = treeRepo()
  try {
    assert.deepEqual(workingTreeChanges(repo), { files: [] })
  } finally {
    removeRepo(repo)
  }
})

test('workingTreeChanges: 추적 변경 · 인덱스 변경 · 삭제 · 새 파일을 파일 경로로 정렬해 내고 무시 파일은 뺀다', () => {
  const { repo, git } = treeRepo((dir, run) => {
    for (const name of ['d.txt', 'e.txt', 'f.txt']) recFs.writeFileSync(recPath.join(dir, name), `${name}\n`)
    run('add', '-A')
    run('commit', '-q', '-m', 'more')
  })
  try {
    recFs.writeFileSync(recPath.join(repo, 'a.txt'), 'changed\n')
    recFs.writeFileSync(recPath.join(repo, 'd.txt'), 'staged\n')
    git('add', 'd.txt')
    recFs.rmSync(recPath.join(repo, 'e.txt'))
    recFs.mkdirSync(recPath.join(repo, 'newdir', 'x'), { recursive: true })
    recFs.writeFileSync(recPath.join(repo, 'newdir', 'x', 'y.txt'), 'y\n')
    recFs.writeFileSync(recPath.join(repo, 'newdir', 'z.txt'), 'z\n')
    recFs.mkdirSync(recPath.join(repo, '.harness'))
    recFs.writeFileSync(recPath.join(repo, '.harness', 'ignored.txt'), 'i\n')
    assert.deepEqual(workingTreeChanges(repo), {
      files: ['a.txt', 'd.txt', 'e.txt', 'newdir/x/y.txt', 'newdir/z.txt'],
    })
  } finally {
    removeRepo(repo)
  }
})

test('workingTreeChanges: 부르기 전후의 git status가 같다', () => {
  const { repo, git } = treeRepo()
  try {
    recFs.writeFileSync(recPath.join(repo, 'a.txt'), 'changed\n')
    recFs.writeFileSync(recPath.join(repo, 'new.txt'), 'n\n')
    recFs.writeFileSync(recPath.join(repo, 'staged.txt'), 's\n')
    git('add', 'staged.txt')
    const before = git('status', '--porcelain').stdout
    const result = workingTreeChanges(repo)
    assert.deepEqual(Object.keys(result), ['files'])
    assert.equal(git('status', '--porcelain').stdout, before)
  } finally {
    removeRepo(repo)
  }
})

test('workingTreeChanges: 이름을 바꾼 파일은 옛 경로와 새 경로가 둘 다 있다', () => {
  const { repo, git } = treeRepo()
  try {
    git('mv', 'a.txt', 'renamed.txt')
    assert.deepEqual(workingTreeChanges(repo), { files: ['a.txt', 'renamed.txt'] })
  } finally {
    removeRepo(repo)
  }
})

test('workingTreeChanges: 공백과 한글이 든 경로를 그대로 낸다', () => {
  const { repo } = treeRepo()
  try {
    recFs.mkdirSync(recPath.join(repo, 'dir with space'))
    recFs.writeFileSync(recPath.join(repo, 'dir with space', '한글 파일.txt'), 'k\n')
    assert.deepEqual(workingTreeChanges(repo), { files: ['dir with space/한글 파일.txt'] })
  } finally {
    removeRepo(repo)
  }
})

test('workingTreeChanges: git 저장소가 아니면 던지지 않고 한 줄 이유를 낸다', () => {
  const dir = recFs.mkdtempSync(recPath.join(recOs.tmpdir(), 'harness-changes-none-'))
  try {
    const before = process.env.GIT_CEILING_DIRECTORIES
    process.env.GIT_CEILING_DIRECTORIES = recPath.dirname(dir)
    try {
      const result = workingTreeChanges(dir)
      assert.deepEqual(Object.keys(result), ['error'])
      assert.equal(typeof result.error, 'string')
      assert.notEqual(result.error, '')
      assert.equal(/[\r\n]/.test(result.error), false)
    } finally {
      if (before === undefined) delete process.env.GIT_CEILING_DIRECTORIES
      else process.env.GIT_CEILING_DIRECTORIES = before
    }
  } finally {
    removeRepo(dir)
  }
})

test('workingTreeChanges: 첫 커밋 전이면 무시되지 않는 파일이 전부 들어간다', () => {
  const repo = recFs.mkdtempSync(recPath.join(recOs.tmpdir(), 'harness-changes-fresh-'))
  try {
    const git = (...args) => recSpawn('git', ['-c', 'commit.gpgsign=false', ...args], { cwd: repo, encoding: 'utf8' })
    git('init', '-q')
    recFs.writeFileSync(recPath.join(repo, '.gitignore'), '.harness/\n')
    recFs.writeFileSync(recPath.join(repo, 'a.txt'), 'a\n')
    recFs.writeFileSync(recPath.join(repo, 'staged.txt'), 's\n')
    git('add', 'staged.txt')
    recFs.mkdirSync(recPath.join(repo, 'b'))
    recFs.writeFileSync(recPath.join(repo, 'b', 'c.txt'), 'c\n')
    recFs.mkdirSync(recPath.join(repo, '.harness'))
    recFs.writeFileSync(recPath.join(repo, '.harness', 'x.txt'), 'x\n')
    assert.deepEqual(workingTreeChanges(repo), { files: ['.gitignore', 'a.txt', 'b/c.txt', 'staged.txt'] })
  } finally {
    removeRepo(repo)
  }
})

test('workingTreeChanges: root가 하위 폴더면 그 폴더 기준 경로이고 밖의 변경은 없다', () => {
  const { repo } = treeRepo((dir, run) => {
    recFs.mkdirSync(recPath.join(dir, 'sub'))
    recFs.writeFileSync(recPath.join(dir, 'sub', 's.txt'), 's\n')
    run('add', '-A')
    run('commit', '-q', '-m', 'sub')
  })
  try {
    recFs.writeFileSync(recPath.join(repo, 'a.txt'), 'outside\n')
    recFs.writeFileSync(recPath.join(repo, 'sub', 's.txt'), 'inside\n')
    recFs.mkdirSync(recPath.join(repo, 'sub', 'n'))
    recFs.writeFileSync(recPath.join(repo, 'sub', 'n', 'new.txt'), 'n\n')
    recFs.writeFileSync(recPath.join(repo, 'outside-new.txt'), 'o\n')
    assert.deepEqual(workingTreeChanges(recPath.join(repo, 'sub')), { files: ['n/new.txt', 's.txt'] })
  } finally {
    removeRepo(repo)
  }
})

const XC_PATTERNS = ['tooling/validators/generation-failure.test.mjs', 'src/**/*.integration.test.ts']
const xcProfile = (integration, kind = 'repository', id = 'repo') => ({
  id,
  kind,
  testing: { layers: { integration } },
})
const xcRepoProfiles = [xcProfile({ libraries: ['node:test'], filePatterns: XC_PATTERNS })]
const xcFlow = {
  id: 'change',
  steps: [
    { id: 'specification', capability: 'specification' },
    {
      id: 'integration',
      capability: 'test-execution',
      variant: 'integration',
      expect: [{ evidence: 'test.integration.applicability', status: 'applicable', from: 'specification' }],
    },
    { id: 'review', capability: 'review', dependsOn: ['integration'] },
  ],
}
const xcBriefing = (stepId, extra = {}) =>
  buildStepBriefing({
    workflow: xcFlow,
    stepId,
    capabilities: new Map(),
    profiles: xcRepoProfiles,
    evidence: [NOT_APPLICABLE],
    ...extra,
  })
const xcWithout = (b) => {
  const { crossCheck, ...rest } = b
  return rest
}
const xcLines = (b) => renderStepBriefing(b).split('\n')
const XC_TITLE = '⚠ 통합 계층을 해당 없음으로 판정했는데 통합 계층 파일이 바뀌었다'

test('buildStepBriefing: 판정 단계에서 not-applicable이고 통합 계층 패턴이 있으면 crossCheck가 있다', () => {
  assert.deepEqual(xcBriefing('review').crossCheck, { patterns: XC_PATTERNS })
})

test('buildStepBriefing: 조건이 하나라도 아니면 crossCheck 키가 없다', () => {
  const has = (b) => 'crossCheck' in b
  assert.equal(has(xcBriefing('integration')), false, '다른 단계')
  assert.equal(has(xcBriefing('specification')), false, '다른 단계')
  assert.equal(has(xcBriefing('review', { evidence: [APPLICABLE] })), false, 'applicable')
  assert.equal(has(xcBriefing('review', { evidence: [NOT_APPLICABLE, APPLICABLE] })), false, '마지막이 applicable')
  assert.equal(has(xcBriefing('review', { evidence: undefined })), false, '증거 없음')
  assert.equal(has(xcBriefing('review', { evidence: [] })), false, '레코드 없음')
  assert.equal(has(xcBriefing('review', { profiles: [xcProfile({ manual: true })] })), false, '수동 절차뿐')
  assert.equal(has(xcBriefing('review', { profiles: [xcProfile({ libraries: ['node:test'] })] })), false, '패턴 없음')
  assert.equal(has(xcBriefing('review', { profiles: undefined })), false, '프로파일 없음')
})

test('buildStepBriefing: 저장소 프로파일이 통합 계층을 선언하지 않으면 팩의 패턴을 쓰고 선언했으면 그것만 쓴다', () => {
  const pack = xcProfile({ libraries: ['node:test'], filePatterns: ['pack/**/*.it.ts'] }, 'domain', 'pack')
  const repoWithoutIntegration = { id: 'repo', kind: 'repository', testing: { layers: { unit: { libraries: ['node:test'] } } } }
  assert.deepEqual(
    xcBriefing('review', { profiles: [repoWithoutIntegration, pack] }).crossCheck,
    { patterns: ['pack/**/*.it.ts'] },
  )
  assert.deepEqual(xcBriefing('review', { profiles: [pack] }).crossCheck, { patterns: ['pack/**/*.it.ts'] })
  assert.equal('crossCheck' in xcBriefing('review', { profiles: [pack, xcProfile({ manual: true })] }), false)
  assert.deepEqual(
    xcBriefing('review', { profiles: [pack, xcRepoProfiles[0]] }).crossCheck,
    { patterns: XC_PATTERNS },
  )
})

test('renderStepBriefing: 걸린 파일이 있으면 경고 묶음이 blocked 뒤 · 먼저 있어야 하는 것 앞에 있고 묶음만 빼면 그대로다', () => {
  const base = xcBriefing('review')
  const files = ['src/a.integration.test.ts', 'tooling/validators/generation-failure.test.mjs']
  const block = [
    '',
    XC_TITLE,
    `    ${files[0]}`,
    `    ${files[1]}`,
    '  계약 고정 단계의 판정을 다시 본다 — 통합 계층의 둘째 질문 (ADR-0072 · ADR-0073)',
  ]
  const lines = xcLines({ ...base, crossCheck: { patterns: XC_PATTERNS, changes: { files: [...files, 'README.md'] } } })
  const at = lines.indexOf(XC_TITLE)
  assert.equal(at > 1, true, '머리줄 뒤의 제목 줄')
  assert.deepEqual(lines.slice(at - 1, at - 1 + block.length), block)
  assert.equal(lines.filter((l) => l === XC_TITLE).length, 1)
  const blockedAt = lines.indexOf('⚠ 이 흐름으로는 끝까지 갈 수 없다')
  const afterBlocked = lines.findIndex((l) => l.includes('이 단계를 수행하지 않고'))
  assert.equal(blockedAt >= 0 && afterBlocked > blockedAt && at > afterBlocked, true, 'blocked 묶음 뒤')
  assert.equal(lines.indexOf('먼저 있어야 하는 것') > at, true, '먼저 있어야 하는 것 앞')
  const rest = [...lines.slice(0, at - 1), ...lines.slice(at - 1 + block.length)]
  assert.deepEqual(rest, xcLines({ ...base, crossCheck: { patterns: XC_PATTERNS } }))
})

test('renderStepBriefing: 걸린 것이 없으면 crossCheck를 지운 출력과 같은 문자열이고 문제 없음이 없다', () => {
  const base = xcBriefing('review')
  const reference = renderStepBriefing(xcWithout(base))
  for (const changes of [undefined, { files: [] }, { files: ['README.md', 'docs/a.md'] }]) {
    const text = renderStepBriefing({ ...base, crossCheck: { patterns: XC_PATTERNS, ...(changes ? { changes } : {}) } })
    assert.equal(text, reference)
    assert.doesNotMatch(text, /문제 없음/)
  }
})

test('renderStepBriefing: changes.error가 있으면 대조하지 못했다 줄이 정확히 하나다', () => {
  const base = xcBriefing('review')
  const lines = xcLines({ ...base, crossCheck: { patterns: XC_PATTERNS, changes: { error: 'git이 없다\n둘째 줄' } } })
  assert.deepEqual(
    lines.filter((l) => l.includes('대조하지 못했다')),
    ['⚠ 통합 계층 판정과 변경을 대조하지 못했다 — 작업 트리의 변경을 구하지 못했다: git이 없다'],
  )
})

test('buildStepBriefing: 실제 워크플로는 review capability 단계에만 crossCheck를 싣는다', () => {
  const dir = new URL('../../workflows/', import.meta.url)
  const flows = recFs
    .readdirSync(dir)
    .filter((name) => name.endsWith('.yaml'))
    .map((name) => parseYaml(recFs.readFileSync(new URL(name, dir), 'utf8')))
    .filter((wf) => (wf?.steps ?? []).some((s) => s?.capability === 'review'))
  assert.deepEqual(flows.map((wf) => wf.id).sort(), ['bugfix', 'bugfix-light', 'change', 'change-light', 'review'])
  for (const wf of flows) {
    for (const step of wf.steps) {
      const b = buildStepBriefing({
        workflow: wf,
        stepId: step.id,
        capabilities: new Map(),
        profiles: xcRepoProfiles,
        evidence: [NOT_APPLICABLE],
      })
      assert.ok(b, `${wf.id}/${step.id}`)
      if (step.capability === 'review') assert.deepEqual(b.crossCheck, { patterns: XC_PATTERNS }, `${wf.id}/${step.id}`)
      else assert.equal('crossCheck' in b, false, `${wf.id}/${step.id}`)
    }
  }
})
// 흐름 고르기 (flow-entry · flow-when)
{
  const fe = await import('../generators/flow-entry.mjs')
  const { guideSituations, findWhenDrift } = await import('./flow-when.mjs')
  const feFs = await import('node:fs')
  const { fileURLToPath: feToPath } = await import('node:url')
  const { default: FeAjv } = await import('ajv/dist/2020.js')
  const feRoot = (p) => feToPath(new URL(`../../${p}`, import.meta.url))
  const feRead = (p) => feFs.readFileSync(feRoot(p), 'utf8')
  const feWorkflows = () =>
    feFs.readdirSync(feRoot('workflows')).filter((f) => f.endsWith('.yaml')).sort()
      .map((f) => ({ file: f, ...parseYaml(feRead(`workflows/${f}`)) }))
  const feSchema = () => JSON.parse(feRead('packages/manifest-contracts/workflow.schema.json'))
  const feValidator = () => new FeAjv({ allErrors: true, strict: false }).compile(feSchema())

  const LEAD = '**일을 받으면 먼저 흐름을 고른다.** 받은 일을 아래 표에 대어 흐름 하나를 고른다.'
  const RULES = [
    '고른 흐름과 이유를 한 줄로 말하고 그 흐름의 명령(`/change` 등)으로 넘어간다. 매번 확인을 구하지 않는다.',
    '둘 이상에 걸치거나 어느 것에도 맞지 않으면 고르지 않고 사용자에게 묻는다. 후보와 갈리는 점을 함께 말한다.',
    '코드를 바꾸기 전에 사용자가 정해야 하는 것이 있으면 `decide`가 먼저다. 원인을 모르면 `investigate`가 먼저다 — 다만 출시된 것에서 지금 나고 있는 문제는 `incident`가 먼저다.',
    '`change-light`는 그 흐름의 설명에 적힌 시작 조건에 답한 뒤에만 고른다. 망설여지면 `change`다.',
    '`bugfix-light`는 그 흐름의 설명에 적힌 자격 네 질문에 답한 뒤에만 고른다. 망설여지면 `bugfix`다.',
    '고른 뒤의 순서는 여기 옮겨 적지 않는다. 그 흐름의 명령과 워크플로 파일이 단일 출처다.',
  ]
  const SYNTH = [
    { id: 'alpha', when: '알파 상황' },
    { id: 'beta', when: '베타 · 상황 (예)' },
  ]
  const REAL_IDS = feWorkflows().map((w) => w.id)

  test('U1 flowChoices: 순서를 지키고 id와 when만 남긴다', () => {
    const input = [
      { id: 'beta', when: 'B', title: 't', steps: [] },
      { id: 'alpha', when: 'A', description: 'd' },
    ]
    assert.deepEqual(fe.flowChoices(input), [{ id: 'beta', when: 'B' }, { id: 'alpha', when: 'A' }])
  })

  test('U1 flowChoices: 모양이 틀린 원소를 뺀다', () => {
    const input = [
      { id: 'a', when: 'A' },
      { id: 'no-when' },
      { id: 'empty', when: '' },
      { id: 'num', when: 3 },
      { when: 'orphan' },
      { id: '', when: 'X' },
      null,
      { id: 'z', when: 'Z' },
    ]
    assert.deepEqual(fe.flowChoices(input), [{ id: 'a', when: 'A' }, { id: 'z', when: 'Z' }])
  })

  test('U1 flowChoices: 배열이 아니면 던지지 않고 빈 배열이다', () => {
    assert.equal(fe.flowChoices([{ id: 'a', when: 'A' }]).length, 1, '무동작이 아니다')
    assert.deepEqual(fe.flowChoices(undefined), [])
    assert.deepEqual(fe.flowChoices({ id: 'a', when: 'A' }), [])
  })

  test('U2 renderFlowTable: 선택지 둘의 표가 통째로 기대 문자열과 같다', () => {
    assert.equal(
      fe.renderFlowTable(SYNTH),
      '| 흐름 | 언제 고르나 |\n|---|---|\n| `alpha` | 알파 상황 |\n| `beta` | 베타 · 상황 (예) |\n',
    )
  })

  test('U2 renderFlowTable: 줄이 인자에서만 나온다', () => {
    const out = fe.renderFlowTable(SYNTH)
    assert.equal(out.length > 0, true)
    for (const id of REAL_IDS) assert.equal(out.includes(`\`${id}\``), false, id)
    assert.equal(fe.renderFlowTable([{ id: 'gamma', when: 'G' }]).includes('| `gamma` | G |\n'), true)
  })

  test('U2 renderFlowTable: 비면 빈 문자열이다', () => {
    assert.equal(fe.renderFlowTable([]), '')
    assert.equal(fe.renderFlowTable(SYNTH).length > 0, true, '무동작이 아니다')
  })

  test('U3 renderFlowEntry: 머리 · 표 · 규칙이 C5의 모양이다', () => {
    const table = fe.renderFlowTable(SYNTH)
    const expected = `${LEAD}\n\n${table}\n${RULES.map((r) => `- ${r}`).join('\n')}\n`
    assert.equal(fe.renderFlowEntry(SYNTH), expected)
  })

  test('U3 renderFlowEntry: 입력을 바꾸면 표 부분만 바뀐다', () => {
    const other = [{ id: 'gamma', when: 'G' }]
    const a = fe.renderFlowEntry(SYNTH)
    const b = fe.renderFlowEntry(other)
    assert.equal(a.length > 0 && b.length > 0, true)
    assert.equal(a === b, false)
    assert.equal(a.replace(fe.renderFlowTable(SYNTH), '').length > 0, true)
    assert.equal(a.replace(fe.renderFlowTable(SYNTH), ''), b.replace(fe.renderFlowTable(other), ''))
  })

  test('U3 renderFlowEntry: 표와 목록 앞뒤에 빈 줄이 있고 끝은 줄바꿈 하나다', () => {
    const out = fe.renderFlowEntry(SYNTH)
    assert.equal(out.length > 0, true)
    assert.equal(out.includes(`${LEAD}\n\n| 흐름 |`), true, '머리와 표 사이')
    assert.equal(out.includes('|\n\n- '), true, '표와 목록 사이')
    assert.equal(out.endsWith('\n') && !out.endsWith('\n\n'), true)
  })

  test('U3 renderFlowEntry: 비면 빈 문자열이다', () => {
    assert.equal(fe.renderFlowEntry([]), '')
    assert.equal(fe.renderFlowEntry(SYNTH).length > 0, true, '무동작이 아니다')
  })

  test('U4 FLOW_ENTRY_LEAD와 FLOW_ENTRY_RULES가 C5의 글자와 같다', () => {
    assert.equal(fe.FLOW_ENTRY_LEAD, LEAD)
    assert.deepEqual(fe.FLOW_ENTRY_RULES, RULES)
  })

  test('U5 FLOW_ENTRY_DESCRIPTION: 한 줄 설명의 성질', () => {
    const d = fe.FLOW_ENTRY_DESCRIPTION
    assert.equal(typeof d === 'string' && d.length > 0, true, '비어 있지 않다')
    assert.equal(d.length <= 200, true, '200자 이하')
    assert.equal(d.endsWith('.'), true, '마침표로 끝남')
    assert.equal(d.startsWith('일을 받았는데 어느 흐름인지 정해지지 않았으면 먼저 이것을 부른다.'), true, '첫 문장')
    assert.equal(d.replace(/\s+/g, ' ').slice(0, 200), d, '생성기의 다듬기를 거쳐도 같다')
  })

  test('U5 FLOW_ENTRY_COMMAND는 work다', () => {
    assert.equal(fe.FLOW_ENTRY_COMMAND, 'work')
  })

  test('U6 commandsFromFlowEntry: 명령 하나를 낸다', () => {
    assert.deepEqual(fe.commandsFromFlowEntry([...SYNTH, { id: 'bad' }]), [
      {
        name: 'work',
        kind: 'entry',
        title: '흐름 고르기',
        description: fe.FLOW_ENTRY_DESCRIPTION,
        choices: SYNTH,
      },
    ])
    assert.equal(fe.FLOW_ENTRY_DESCRIPTION.length > 0, true)
  })

  test('U6 commandsFromFlowEntry: 쓸 수 있는 흐름이 없으면 빈 배열이다', () => {
    assert.equal(fe.commandsFromFlowEntry(SYNTH).length, 1, '무동작이 아니다')
    assert.deepEqual(fe.commandsFromFlowEntry([{ id: 'x' }]), [])
    assert.deepEqual(fe.commandsFromFlowEntry(undefined), [])
  })

  test('U6 id가 work인 워크플로와 겹치면 출처 둘을 댄다', () => {
    const dupes = findDuplicateCommands([
      { name: 'work', kind: 'workflow', workflow: 'work' },
      { name: 'work', kind: 'entry', title: 't', description: 'd', choices: [] },
    ])
    assert.deepEqual(dupes, [
      { name: 'work', sources: ['workflows/work.yaml', 'tooling/generators/flow-entry.mjs'] },
    ])
  })

  test('U7 renderCodexFlowSection: 절의 모양', () => {
    const out = fe.renderCodexFlowSection(SYNTH)
    const entry = fe.renderFlowEntry(SYNTH)
    assert.equal(out.startsWith('## 흐름 고르기\n\n'), true)
    assert.equal(entry.length > 0 && out.includes(entry), true, '고르기 본문을 글자 그대로 품는다')
    assert.equal(out.includes(`${entry}\n${fe.CODEX_FLOW_NOTE}`), true, '본문 뒤 빈 줄 하나 다음에 한 줄')
  })

  test('U7 CODEX_FLOW_NOTE의 글자', () => {
    assert.equal(
      fe.CODEX_FLOW_NOTE,
      'Codex에는 슬래시 명령이 없다. 「그 흐름의 명령」 자리에서는 그 흐름의 첫 단계부터 `npm run step -- <흐름 id> <단계 id>`로 단계 안내를 열어 진행한다. 순서의 단일 출처는 `workflows/<흐름 id>.yaml`이지만 전이 조건은 안내가 모아 보이므로 그 파일은 따로 읽지 않는다. 게이트 문서는 안내에 `gate` 줄이 있는 단계에서 그 게이트의 것만 연다. 증거를 적을 때 `--next`를 붙이면 다음 단계 안내가 이어서 나온다.',
    )
  })

  test('U7 codexFlowNote: 소비 저장소로 낼 때는 하네스 안의 워크플로 파일을 가리킨다', () => {
    assert.equal(fe.codexFlowNote(null), fe.CODEX_FLOW_NOTE)
    assert.equal(fe.codexFlowNote('.'), fe.CODEX_FLOW_NOTE)
    assert.equal(fe.codexFlowNote('   '), fe.CODEX_FLOW_NOTE)
    const out = fe.codexFlowNote('.agent-harness/harness')
    assert.equal(out.includes('`.agent-harness/harness/workflows/<흐름 id>.yaml`'), true)
    assert.equal(fe.renderCodexFlowSection(SYNTH, '.agent-harness/harness').includes(out), true)
  })

  test('U7 renderCodexFlowSection: 비면 빈 문자열이다', () => {
    assert.equal(fe.renderCodexFlowSection([]), '')
    assert.equal(fe.renderCodexFlowSection(SYNTH).length > 0, true, '무동작이 아니다')
  })

  const miniWorkflow = (over = {}) => ({
    id: 'alpha',
    title: '알파',
    when: '알파 상황',
    steps: [{ id: 's', capability: 'c', trigger: 'manual' }],
    ...over,
  })

  test('U8 스키마: when을 가진 최소 워크플로는 통과한다', () => {
    const validate = feValidator()
    assert.equal(validate(miniWorkflow()), true, JSON.stringify(validate.errors))
  })

  test('U8 스키마: when이 없으면 required 오류로 실패한다', () => {
    const validate = feValidator()
    const without = miniWorkflow()
    delete without.when
    assert.equal(validate(without), false)
    assert.equal(
      (validate.errors ?? []).some((e) => e.keyword === 'required' && e.params.missingProperty === 'when'),
      true,
    )
    assert.deepEqual(feSchema().required, ['id', 'title', 'when', 'steps'])
  })

  test('U8 스키마: 잘못된 when은 실패한다', () => {
    const validate = feValidator()
    assert.equal(validate(miniWorkflow()), true, '기준선')
    for (const bad of ['', 'a\nb', 'a|b', ' a', 'a ', 3, null, ['a']]) {
      assert.equal(validate(miniWorkflow({ when: bad })), false, JSON.stringify(bad))
    }
  })

  test('U9 실제 선언: 모든 워크플로의 when이 한 줄 문자열이다', () => {
    const whenSchema = feSchema().properties?.when
    assert.equal(typeof whenSchema, 'object', '스키마에 when이 있다')
    const validateWhen = new FeAjv({ allErrors: true, strict: false }).compile(whenSchema)
    const all = feWorkflows()
    assert.equal(all.length > 0, true)
    for (const w of all) {
      assert.equal(typeof w.when, 'string', `${w.file}의 when`)
      assert.equal(validateWhen(w.when), true, w.file)
    }
  })

  const GUIDE = [
    '## 1. 앞',
    '',
    '### 1.0 앞 절',
    '',
    '| 상황 | 워크플로 |',
    '|---|---|',
    '| 다른 절 상황 | `ghost` |',
    '',
    '### 1.1 워크플로 고르기',
    '',
    '| 상황 | 워크플로 |',
    '|---|---|',
    '| 알파 상황 | `alpha` |',
    '|  베타 · 상황 (예)  | `beta` |',
    '',
    '| 흐름 | 묻는 것 | 비고 |',
    '|---|---|---|',
    '| `gamma` | 질문 | x |',
    '',
    '### 1.2 다음',
    '',
    '| 상황 | 워크플로 |',
    '|---|---|',
    '| 뒤 절 상황 | `delta` |',
    '',
  ].join('\n')

  test('U10 guideSituations: 1.1절의 상황 표만 읽는다', () => {
    assert.deepEqual(guideSituations(GUIDE), [
      { id: 'alpha', situation: '알파 상황' },
      { id: 'beta', situation: '베타 · 상황 (예)' },
    ])
  })

  test('U10 guideSituations: 절이나 표가 없으면 빈 배열이다', () => {
    assert.equal(guideSituations(GUIDE).length, 2, '무동작이 아니다')
    assert.deepEqual(guideSituations('# 제목\n\n### 1.2 다음\n\n| 상황 | 워크플로 |\n|---|---|\n| a | `b` |\n'), [])
    assert.deepEqual(guideSituations('### 1.1 비어 있음\n\n문단뿐\n'), [])
  })

  test('U10 findWhenDrift: 글자가 다르면 differs, 표에 없으면 not-in-guide, id 순이다', () => {
    const workflows = [
      { id: 'beta', when: '베타 · 상황 (예)' },
      { id: 'alpha', when: '알파  상황' },
      { id: 'omega', when: '오메가' },
    ]
    assert.deepEqual(findWhenDrift(workflows, GUIDE), [
      { id: 'alpha', problem: 'differs', when: '알파  상황', situation: '알파 상황' },
      { id: 'omega', problem: 'not-in-guide', when: '오메가' },
    ])
  })

  test('U10 findWhenDrift: 표에는 있고 워크플로가 없으면 not-in-workflows다', () => {
    assert.deepEqual(findWhenDrift([{ id: 'alpha', when: '알파 상황' }], GUIDE), [
      { id: 'beta', problem: 'not-in-workflows', situation: '베타 · 상황 (예)' },
    ])
  })

  test('U10 findWhenDrift: 공백 하나 차이도 differs이고 같으면 빈 배열이다', () => {
    const same = [{ id: 'alpha', when: '알파 상황' }, { id: 'beta', when: '베타 · 상황 (예)' }]
    assert.equal(guideSituations(GUIDE).length, 2, '무동작이 아니다')
    assert.deepEqual(findWhenDrift(same, GUIDE), [])
    assert.deepEqual(findWhenDrift([{ id: 'alpha', when: '알파 상황 ' }, same[1]], GUIDE), [
      { id: 'alpha', problem: 'differs', when: '알파 상황 ', situation: '알파 상황' },
    ])
  })

  test('U11 실제 대조: 선언과 운영 문서 1.1절 표가 같다', () => {
    const all = feWorkflows()
    const ops = feRead('docs/operations.md')
    assert.deepEqual(findWhenDrift(all, ops), [])
    assert.equal(guideSituations(ops).length, all.length)
  })

  test('U12 규칙이 부르는 흐름이 실제로 있다', () => {
    const called = fe.FLOW_ENTRY_RULES
      .flatMap((r) => [...r.matchAll(/`([^`]+)`/g)].map((m) => m[1]))
      .filter((t) => t.startsWith('/'))
      .map((t) => t.slice(1))
    assert.equal(fe.FLOW_ENTRY_RULES.length, 6)
    assert.equal(called.length > 0, true, '부르는 흐름이 있다')
    for (const id of called) assert.equal(REAL_IDS.includes(id), true, id)
  })
}

// ---------------------------------------------------------------- 단계 안내의 승인 묶음 · 적는 법의 단계 · 도구 줄 · 증거 위치 줄
{
  const { approvalNoticeOf, applicabilityJudgeStep, renderApprovalNotice, evidenceLocationLine } = await import('../briefing/step.mjs')
  const { shownEvidenceRoot, evidenceRoot, loadCapabilities, ROOT: harnessRoot } = await import('../briefing/load.mjs')
  const { readFileSync, readdirSync } = await import('node:fs')
  const { tmpdir } = await import('node:os')
  const { join } = await import('node:path')

  const record = (kind, status, step = 'specification') => ({ kind, status, step })
  const notApplicable = (layer, step) => record(`test.${layer}.applicability`, 'not-applicable', step)
  const applicable = (layer, step) => record(`test.${layer}.applicability`, 'applicable', step)
  const approved = (step) => record('approval-record', 'granted', step)

  const TITLE = (layers) => `해당 없음 판정의 승인  (${layers.join(' · ')} 계층)`
  const GRANTED_LINE = '  ✓ 사람의 승인 기록이 있다 (approval-record = granted)'
  const WARN = (layers) => `  ⚠ 사람의 승인 기록이 없다 — ${layers.join(' · ')} 계층의 해당 없음은 approval-record = granted가 있어야 판정을 통과한다`
  const HOWTO = (workflow, step) => `    적는 법  npm run record -- ${workflow} ${step} approval-record granted --summary "<누가 언제 승인했나>" --artifact <경로>`
  const PASS_WARN = '  ⚠ 사람의 승인 기록이 없다 — 이 계층의 해당 없음은 approval-record = granted가 있어야 판정을 통과한다'
  const LOCATION = (shown) => `증거는 ${shown}/.harness/runs/ 아래에 쓴다 — 프로파일이 있는 저장소다. 격리(worktree)로 돈 역할의 작업 트리에는 쓰지 않는다 (ADR-0018 · operations.md §1.4.2).`
  const LOCATION_NONE = '증거는 프로파일이 있는 저장소의 .harness/runs/ 아래에 쓴다 — 격리(worktree)로 돈 역할의 작업 트리에는 쓰지 않는다 (ADR-0018 · operations.md §1.4.2).'
  const INDENT = ' '.repeat(13)
  const READ_ONLY_LINE = `${INDENT}Write · Edit 도구가 없다 — 역할이 증거 원본 파일을 남기지 않았으면 부른 쪽이 반환을 그대로 옮겨 적는다`
  const TOOLLESS_FIRST = `${INDENT}도구가 없다 — 글로 반환한다. 증거 원본 파일은 부른 쪽이 반환을 그대로 옮겨 적는다`
  const TOOLLESS_SECOND = `${INDENT}읽을 것도 파일 경로가 아니라 글로 넘긴다`

  const flow = (id, steps) => ({ id, steps })
  const lastLine = (text) => text.split('\n').at(-1)
  const specCapability = {
    evidence: ['ui', 'integration', 'e2e'].map((layer) => ({ kind: `test.${layer}.applicability`, required: true, artifactRequired: true })),
  }
  const caps = new Map([
    ['spec', specCapability],
    ['review', { evidence: [{ kind: 'review-verdict', required: true, artifactRequired: true }] }],
    ['plain', { evidence: [] }],
  ])
  const layerStep = (id, variant, evidenceKind, from) => ({
    id,
    capability: 'test-design',
    variant,
    expectAnyOf: [{ conditions: [{ evidence: evidenceKind, status: 'not-applicable', ...(from ? { from } : {}) }] }],
  })
  const contractFlow = flow('flow-x', [
    { id: 'contract', capability: 'spec' },
    layerStep('e2e-design', 'e2e', 'test.e2e.applicability', 'contract'),
    { id: 'review', capability: 'review', expect: [{ evidence: 'test.unit.result', status: 'passed', from: 'unit' }] },
    { id: 'docs', capability: 'plain' },
  ])
  const reviewShapedFlow = flow('review', [
    { id: 'integration', capability: 'test-execution', variant: 'integration', expectAnyOf: [{ conditions: [{ evidence: 'test.integration.applicability', status: 'not-applicable' }] }] },
    { id: 'e2e', capability: 'test-execution', variant: 'e2e', expectAnyOf: [{ conditions: [{ evidence: 'test.e2e.applicability', status: 'not-applicable' }] }] },
    { id: 'review', capability: 'review' },
  ])
  const executionCaps = new Map([...caps, ['test-execution', { evidence: [{ kind: 'test.unit.result', required: true }] }]])
  const brief = (workflow, stepId, evidence, capabilities = caps, extra = {}) =>
    buildStepBriefing({ workflow, stepId, capabilities, evidence, ...extra })
  const show = (...args) => renderStepBriefing(brief(...args))

  const realFlows = readdirSync(new URL('../../workflows/', import.meta.url))
    .filter((name) => name.endsWith('.yaml'))
    .map((name) => parseYaml(readFileSync(new URL(`../../workflows/${name}`, import.meta.url), 'utf8')))
  const realFlow = (id) => realFlows.find((wf) => wf.id === id)
  const realCapabilities = loadCapabilities()

  test('approvalNoticeOf: 판정 역할이고 마지막 값이 not-applicable인 계층을 낸다', () => {
    assert.deepEqual(
      approvalNoticeOf({ capability: 'review', declaredKinds: [], evidence: [notApplicable('e2e')] }),
      { layers: ['e2e'], approval: 'missing' },
    )
    assert.deepEqual(
      approvalNoticeOf({ capability: 'review', evidence: [notApplicable('integration')] }),
      { layers: ['integration'], approval: 'missing' },
    )
  })

  test('approvalNoticeOf: 해당 여부를 선언한 단계도 같은 결과를 내고 화면 선언만으로는 내지 않는다', () => {
    assert.deepEqual(
      approvalNoticeOf({ capability: 'specification', declaredKinds: ['test.e2e.applicability'], evidence: [notApplicable('e2e')] }),
      { layers: ['e2e'], approval: 'missing' },
    )
    assert.deepEqual(
      approvalNoticeOf({ capability: 'specification', declaredKinds: ['changed-files', 'test.integration.applicability'], evidence: [notApplicable('integration')] }),
      { layers: ['integration'], approval: 'missing' },
    )
    assert.equal(approvalNoticeOf({ capability: 'specification', declaredKinds: ['test.ui.applicability'], evidence: [notApplicable('e2e')] }), null)
    assert.equal(approvalNoticeOf({ capability: 'specification', evidence: [notApplicable('e2e')] }), null)
    assert.equal(approvalNoticeOf({ capability: 'specification', declaredKinds: null, evidence: [notApplicable('e2e')] }), null)
  })

  test('approvalNoticeOf: 두 계층이면 선언 순서대로 낸다 — 레코드를 적은 순서가 아니다', () => {
    const expected = { layers: ['integration', 'e2e'], approval: 'missing' }
    assert.deepEqual(approvalNoticeOf({ capability: 'review', evidence: [notApplicable('integration'), notApplicable('e2e')] }), expected)
    assert.deepEqual(approvalNoticeOf({ capability: 'review', evidence: [notApplicable('e2e'), notApplicable('integration')] }), expected)
  })

  test('approvalNoticeOf: 같은 계층은 마지막 레코드가 이기고 레코드의 단계는 보지 않는다', () => {
    assert.deepEqual(
      approvalNoticeOf({ capability: 'review', evidence: [notApplicable('integration'), applicable('integration'), notApplicable('e2e')] }),
      { layers: ['e2e'], approval: 'missing' },
    )
    assert.deepEqual(
      approvalNoticeOf({ capability: 'review', evidence: [applicable('e2e'), notApplicable('e2e')] }),
      { layers: ['e2e'], approval: 'missing' },
    )
    assert.deepEqual(
      approvalNoticeOf({ capability: 'review', evidence: [notApplicable('e2e', 'specification'), applicable('e2e', 'elsewhere')] }),
      null,
    )
    assert.deepEqual(
      approvalNoticeOf({ capability: 'review', evidence: [applicable('e2e', 'specification'), notApplicable('e2e', 'elsewhere')] }),
      { layers: ['e2e'], approval: 'missing' },
    )
  })

  test('approvalNoticeOf: 말할 것이 없으면 null이고 던지지 않는다', () => {
    const base = { capability: 'review', declaredKinds: [] }
    assert.equal(approvalNoticeOf({ ...base, evidence: [notApplicable('ui')] }), null)
    assert.equal(approvalNoticeOf({ ...base, evidence: [record('changed-files', 'recorded')] }), null)
    assert.equal(approvalNoticeOf({ ...base, evidence: [applicable('integration'), applicable('e2e')] }), null)
    assert.equal(approvalNoticeOf({ ...base, evidence: [] }), null)
    assert.equal(approvalNoticeOf({ ...base, evidence: null }), null)
    assert.equal(approvalNoticeOf({ ...base }), null)
    assert.equal(approvalNoticeOf({ capability: 'review', evidence: 'x' }), null)
    assert.equal(approvalNoticeOf({}), null)
    assert.equal(approvalNoticeOf(), null)
  })

  test('approvalNoticeOf: 승인은 마지막 approval-record가 granted일 때만 있다 — approvalOf와 같다', () => {
    const base = { capability: 'review', declaredKinds: [] }
    const na = notApplicable('e2e')
    const cases = [
      [[na, approved('specification')], 'granted'],
      [[na, approved('git')], 'granted'],
      [[na, approved('specification'), record('approval-record', 'refused')], 'missing'],
      [[na, record('approval-record', 'refused'), approved('specification')], 'granted'],
      [[na], 'missing'],
    ]
    for (const [evidence, approval] of cases) {
      assert.deepEqual(approvalNoticeOf({ ...base, evidence }), { layers: ['e2e'], approval })
      assert.equal(approvalOf({ reason: 'not-applicable', layer: 'e2e' }, evidence), approval)
    }
  })

  test('applicabilityJudgeStep: 통합 · E2E 해당 여부를 선언한 첫 단계의 id다', () => {
    const capabilities = new Map([
      ['viewer', { evidence: [{ kind: 'test.ui.applicability' }] }],
      ['judge', { evidence: [{ kind: 'test.e2e.applicability' }] }],
      ['late', { evidence: [{ kind: 'test.integration.applicability' }] }],
      [
        'varied',
        {
          evidence: [{ kind: 'test.e2e.applicability' }],
          variants: { quiet: { evidence: [{ kind: 'changed-files' }] }, loud: { evidence: [{ kind: 'test.integration.applicability' }] } },
        },
      ],
    ])
    assert.equal(applicabilityJudgeStep([{ id: 'a', capability: 'viewer' }, { id: 'b', capability: 'judge' }, { id: 'c', capability: 'late' }], capabilities), 'b')
    assert.equal(applicabilityJudgeStep([{ id: 'a', capability: 'viewer' }, { id: 'c', capability: 'late' }], capabilities), 'c')
    assert.equal(applicabilityJudgeStep([{ id: 7, capability: 'judge' }, { id: 'b', capability: 'late' }], capabilities), 'b')
    // variant의 선언이 capability의 선언보다 먼저다.
    assert.equal(applicabilityJudgeStep([{ id: 'q', capability: 'varied', variant: 'quiet' }, { id: 'l', capability: 'varied', variant: 'loud' }], capabilities), 'l')
  })

  test('applicabilityJudgeStep: 그런 단계가 없거나 인자가 없으면 null이고 던지지 않는다', () => {
    const capabilities = new Map([['viewer', { evidence: [{ kind: 'test.ui.applicability' }] }]])
    assert.equal(applicabilityJudgeStep([{ id: 'a', capability: 'viewer' }, { id: 'b', capability: 'missing' }], capabilities), null)
    assert.equal(applicabilityJudgeStep([], capabilities), null)
    assert.equal(applicabilityJudgeStep(undefined, capabilities), null)
    assert.equal(applicabilityJudgeStep([{ id: 'a', capability: 'viewer' }], undefined), null)
    assert.equal(applicabilityJudgeStep(), null)
  })

  test('applicabilityJudgeStep: 실제 흐름과 capability로 change · change-light · bugfix는 specification, review는 null이다', () => {
    const found = Object.fromEntries(
      ['change', 'change-light', 'bugfix', 'review'].map((id) => [id, applicabilityJudgeStep(realFlow(id).steps, realCapabilities)]),
    )
    assert.deepEqual(found, { change: 'specification', 'change-light': 'specification', bugfix: 'specification', review: null })
  })

  test('renderApprovalNotice: 승인이 있으면 세 줄이다', () => {
    assert.deepEqual(
      renderApprovalNotice({ layers: ['e2e'], approval: 'granted', recordStep: 'contract' }, 'flow-x'),
      ['', TITLE(['e2e']), GRANTED_LINE],
    )
  })

  test('renderApprovalNotice: 승인이 없으면 경고와 적는 법 네 줄이고 흐름과 단계가 들어 있다', () => {
    assert.deepEqual(
      renderApprovalNotice({ layers: ['e2e'], approval: 'missing', recordStep: 'contract' }, 'flow-x'),
      ['', TITLE(['e2e']), WARN(['e2e']), HOWTO('flow-x', 'contract')],
    )
  })

  test('renderApprovalNotice: 계층이 둘이면 제목과 경고 둘 다 두 계층을 말한다', () => {
    const lines = renderApprovalNotice({ layers: ['integration', 'e2e'], approval: 'missing', recordStep: 'specification' }, 'change')
    assert.deepEqual(lines, ['', TITLE(['integration', 'e2e']), WARN(['integration', 'e2e']), HOWTO('change', 'specification')])
  })

  test('renderApprovalNotice: 묶음이 없으면 빈 배열이다', () => {
    assert.deepEqual(renderApprovalNotice(null, 'change'), [])
    assert.deepEqual(renderApprovalNotice(undefined, 'change'), [])
    assert.deepEqual(renderApprovalNotice(), [])
  })

  test('buildStepBriefing: 해당 여부를 선언한 단계의 브리핑이 승인 묶음을 싣는다', () => {
    const missing = brief(contractFlow, 'contract', [notApplicable('e2e', 'contract')])
    assert.deepEqual(missing.approvalNotice, { layers: ['e2e'], approval: 'missing', recordStep: 'contract' })
    const both = brief(contractFlow, 'contract', [notApplicable('e2e', 'contract'), notApplicable('integration', 'contract'), approved('contract')])
    assert.deepEqual(both.approvalNotice, { layers: ['integration', 'e2e'], approval: 'granted', recordStep: 'contract' })
  })

  test('buildStepBriefing: 판정 역할의 recordStep은 판정을 남기는 단계이고, 그 단계가 없는 흐름에서는 자기 자신이다', () => {
    const evidence = [notApplicable('e2e', 'contract')]
    assert.deepEqual(brief(contractFlow, 'review', evidence).approvalNotice, { layers: ['e2e'], approval: 'missing', recordStep: 'contract' })
    assert.deepEqual(
      brief(reviewShapedFlow, 'review', [notApplicable('e2e')], executionCaps).approvalNotice,
      { layers: ['e2e'], approval: 'missing', recordStep: 'review' },
    )
  })

  test('buildStepBriefing: 말할 자리가 아니거나 조건이 안 서면 approvalNotice 키가 없다', () => {
    const inserted = brief(contractFlow, 'ins', [notApplicable('e2e')], caps, {
      profiles: [{ id: 'p', workflowExtensions: [{ workflow: '*', insert: [{ id: 'ins', anchorCapability: 'spec', runner: 'x' }] }] }],
    })
    assert.equal(inserted.inserted.by, 'p')
    const absent = [
      ['같은 증거의 다른 단계', brief(contractFlow, 'docs', [notApplicable('e2e')])],
      ['증거를 넘기지 않음', brief(contractFlow, 'contract')],
      ['판정 단계에 화면만 해당 없음', brief(contractFlow, 'contract', [notApplicable('ui')])],
      ['판정 역할에 화면만 해당 없음', brief(contractFlow, 'review', [notApplicable('ui')])],
      ['마지막 값이 applicable', brief(contractFlow, 'contract', [notApplicable('e2e'), applicable('e2e')])],
      ['팩이 끼운 단계', inserted],
    ]
    for (const [label, briefing] of absent) assert.equal('approvalNotice' in briefing, false, label)
  })

  test('renderStepBriefing: 승인 묶음은 머리줄 뒤 · 먼저 있어야 하는 것 앞에 있고, 묶음을 빼면 나머지는 그대로다', () => {
    const briefing = brief(contractFlow, 'review', [notApplicable('e2e', 'contract')])
    assert.deepEqual(briefing.approvalNotice, { layers: ['e2e'], approval: 'missing', recordStep: 'contract' })
    const text = renderStepBriefing(briefing)
    const block = renderApprovalNotice(briefing.approvalNotice, briefing.workflow).join('\n')
    assert.ok(text.includes(block), '묶음이 출력에 있다')
    assert.ok(text.indexOf(TITLE(['e2e'])) > text.indexOf('단계  review'))
    assert.ok(text.indexOf(TITLE(['e2e'])) < text.indexOf('먼저 있어야 하는 것'))
    const { approvalNotice, ...without } = briefing
    // 묶음의 첫 원소 ''는 앞 줄과 잇는 줄바꿈 하나를 더 만든다.
    assert.equal(text.replace(`\n${block}`, ''), renderStepBriefing(without))
  })

  test('renderStepBriefing: 대조 경고가 함께 나오면 승인 묶음은 그 뒤다', () => {
    const briefing = brief(contractFlow, 'review', [notApplicable('integration', 'contract')])
    assert.deepEqual(briefing.approvalNotice, { layers: ['integration'], approval: 'missing', recordStep: 'contract' })
    const text = renderStepBriefing({ ...briefing, crossCheck: { patterns: ['a/**'], changes: { files: ['a/x.js'] } } })
    const warning = text.indexOf('⚠ 통합 계층을 해당 없음으로 판정했는데')
    assert.ok(warning >= 0, '대조 경고가 있다')
    assert.ok(text.indexOf(TITLE(['integration'])) > warning)
    assert.ok(text.indexOf(TITLE(['integration'])) < text.indexOf('먼저 있어야 하는 것'))
  })

  test('renderStepBriefing: 이 흐름으로는 끝까지 갈 수 없다는 경고와 함께여도 승인 묶음이 나온다', () => {
    const blocked = flow('flow-x', [
      { id: 'contract', capability: 'spec' },
      { id: 'late', capability: 'plain', expect: [{ evidence: 'test.e2e.applicability', status: 'applicable', from: 'contract' }] },
    ])
    const briefing = brief(blocked, 'contract', [notApplicable('e2e', 'contract')])
    assert.deepEqual(briefing.approvalNotice, { layers: ['e2e'], approval: 'missing', recordStep: 'contract' })
    const text = renderStepBriefing(briefing)
    assert.match(text, /이 흐름으로는 끝까지 갈 수 없다/)
    assert.ok(text.includes(TITLE(['e2e'])))
  })

  test('승인 묶음은 실제 흐름마다 판정을 남기는 단계와 판정 역할의 안내에만 실린다', () => {
    const evidence = [notApplicable('integration', 'specification'), notApplicable('e2e', 'specification')]
    for (const wf of realFlows) {
      const judge = applicabilityJudgeStep(wf.steps, realCapabilities)
      const expected = wf.steps.filter((s) => s.id === judge || s.capability === 'review').map((s) => s.id)
      const carrying = wf.steps.map((s) => s.id).filter((id) => 'approvalNotice' in brief(wf, id, evidence, realCapabilities))
      assert.deepEqual(carrying, expected, wf.id)
      for (const id of carrying) {
        assert.deepEqual(
          brief(wf, id, evidence, realCapabilities).approvalNotice,
          { layers: ['integration', 'e2e'], approval: 'missing', recordStep: judge ?? id },
          `${wf.id}/${id}`,
        )
      }
    }
  })

  test('넘어간다 묶음의 적는 법 줄은 판정을 남기는 단계의 id를 적고 나머지 줄은 그대로다', () => {
    const briefing = brief(contractFlow, 'e2e-design', [notApplicable('e2e', 'contract')])
    assert.equal(briefing.approvalRecordStep, 'contract')
    assert.deepEqual(briefing.passThrough, { reason: 'not-applicable', layer: 'e2e' })
    assert.equal(briefing.approval, 'missing')
    const text = renderStepBriefing(briefing)
    const lines = text.split('\n')
    assert.ok(lines.includes(HOWTO('flow-x', 'contract')), '적는 법 줄')
    assert.doesNotMatch(text, /specification approval-record/)
    for (const line of [
      '넘어간다 — 이 단계는 하지 않는다',
      '  e2e 계층이 이 변경에 해당 없다고 판정됐다 (ADR-0038)',
      '  역할을 부르지 않고 증거도 남기지 않는다. 다음 단계로 간다.',
      PASS_WARN,
    ]) {
      assert.ok(lines.includes(line), line)
    }
  })

  test('넘어간다 묶음의 적는 법 줄은 판정을 남기는 단계가 없는 흐름에서 안내를 낸 단계 자신을 적는다', () => {
    const evidence = [notApplicable('integration'), notApplicable('e2e')]
    for (const layer of ['integration', 'e2e']) {
      const briefing = brief(reviewShapedFlow, layer, evidence, executionCaps)
      assert.equal(briefing.approvalRecordStep, layer)
      assert.deepEqual(briefing.passThrough, { reason: 'not-applicable', layer })
      assert.equal(briefing.approval, 'missing')
      const text = renderStepBriefing(briefing)
      assert.ok(text.split('\n').includes(HOWTO('review', layer)), layer)
      assert.doesNotMatch(text, /specification/)
    }
  })

  test('approvalRecordStep 키는 승인이 있는지 가릴 넘어간다 묶음에만 실린다', () => {
    const uiFlow = flow('flow-x', [{ id: 'contract', capability: 'spec' }, layerStep('ui-design', 'ui', 'test.ui.applicability', 'contract')])
    const ui = brief(uiFlow, 'ui-design', [notApplicable('ui', 'contract')])
    assert.deepEqual(ui.passThrough, { reason: 'not-applicable', layer: 'ui' })
    const mootFlow = flow('flow-x', [
      { id: 'contract', capability: 'spec' },
      { id: 'integration-implementation', capability: 'plain', expectAnyOf: [{ conditions: [{ evidence: 'test.integration.red-proof', status: 'moot', from: 'integration-red' }] }] },
    ])
    const moot = brief(mootFlow, 'integration-implementation', [record('test.integration.red-proof', 'moot', 'integration-red')])
    assert.deepEqual(moot.passThrough, { reason: 'moot', layer: 'integration' })
    const inserted = brief(contractFlow, 'ins', [notApplicable('e2e')], caps, {
      profiles: [{ id: 'p', workflowExtensions: [{ workflow: '*', insert: [{ id: 'ins', anchorCapability: 'spec', runner: 'x' }] }] }],
    })
    const absent = [
      ['화면 계층 해당 없음', ui],
      ['처음부터 통과', moot],
      ['넘어가지 않는 단계', brief(contractFlow, 'e2e-design', [applicable('e2e', 'contract')])],
      ['증거를 넘기지 않음', brief(contractFlow, 'e2e-design')],
      ['팩이 끼운 단계', inserted],
    ]
    for (const [label, briefing] of absent) assert.equal('approvalRecordStep' in briefing, false, label)
  })

  test('실제 선언으로 승인이 없는 넘어간다 단계의 적는 법은 그 흐름의 단계 id를 적는다', () => {
    const evidence = [notApplicable('integration', 'specification'), notApplicable('e2e', 'specification')]
    let missing = 0
    for (const wf of realFlows) {
      const ids = wf.steps.map((s) => s.id)
      for (const id of ids) {
        const briefing = brief(wf, id, evidence, realCapabilities)
        if (briefing?.approval !== 'missing') continue
        missing += 1
        assert.ok(ids.includes(briefing.approvalRecordStep), `${wf.id}/${id}`)
      }
    }
    assert.ok(missing > 0, '승인이 없는 넘어간다 단계가 있다')
    const change = brief(realFlow('change'), 'e2e-design', evidence, realCapabilities)
    assert.equal(change.approvalRecordStep, 'specification')
    assert.ok(renderStepBriefing(change).split('\n').includes(HOWTO('change', 'specification')))
    for (const layer of ['integration', 'e2e']) {
      assert.equal(brief(realFlow('review'), layer, evidence, realCapabilities).approvalRecordStep, layer)
    }
  })

  test('손으로 만든 브리핑은 approvalRecordStep이 없거나 비면 b.step을 적는다', () => {
    const base = brief(contractFlow, 'e2e-design', [notApplicable('e2e', 'contract')])
    assert.equal(base.approval, 'missing')
    const text = (extra) => {
      const { approvalRecordStep, ...rest } = base
      return renderStepBriefing({ ...rest, ...extra })
    }
    assert.ok(text({}).split('\n').includes(HOWTO('flow-x', 'e2e-design')))
    assert.ok(text({ approvalRecordStep: '' }).split('\n').includes(HOWTO('flow-x', 'e2e-design')))
    assert.ok(text({ approvalRecordStep: 'contract' }).split('\n').includes(HOWTO('flow-x', 'contract')))
    assert.doesNotMatch(text({}), /specification approval-record/)
  })

  test('승인이 있는 넘어간다 단계에도 approvalRecordStep이 실리고 적는 법 줄은 없다', () => {
    const briefing = brief(contractFlow, 'e2e-design', [notApplicable('e2e', 'contract'), approved('contract')])
    assert.equal(briefing.approval, 'granted')
    assert.equal(briefing.approvalRecordStep, 'contract')
    const text = renderStepBriefing(briefing)
    assert.match(text, /✓ 사람의 승인 기록이 있다/)
    assert.doesNotMatch(text, /적는 법 {2}npm run record/)
  })

  const toolCapabilities = (tools, artifactRequired = true) =>
    new Map([['requirements', {
      evidence: [{ kind: 'completeness-check', required: true, ...(artifactRequired ? { artifactRequired: true } : {}) }],
      entrypoints: { agents: [{ id: 'discussion', ...(tools ? { tools } : {}) }] },
    }]])
  const toolFlow = flow('change', [{ id: 'requirements', capability: 'requirements' }])
  const toolLines = (tools, artifactRequired) => show(toolFlow, 'requirements', undefined, toolCapabilities(tools, artifactRequired)).split('\n')

  test('도구가 없는 역할의 안내는 기존 줄 바로 뒤에 읽을 것도 글로 넘긴다고 말한다', () => {
    const lines = toolLines([])
    const at = lines.indexOf(TOOLLESS_FIRST)
    assert.ok(at >= 0, '기존 첫 줄')
    assert.equal(lines[at + 1], TOOLLESS_SECOND)
    assert.equal(
      lines[at + 2].trim(),
      '넘기는 글은 요청 원문과 그 뒤 사용자가 준 답 · 확인, 프로파일이 선언한 사실뿐이다 — 그 글을 만들려고 제품 코드 · 테스트를 읽지 않고, 원인이나 코드 위치를 묻지 않는다. 코드 조사는 뒤 단계의 역할이 한다 (ADR-0090)',
    )
  })

  test('contract-diff를 남기는 단계의 안내만 사람의 승인을 대신하지 말라고 말한다', () => {
    const text = (kind) =>
      show(
        flow('change', [{ id: 'specification', capability: 'specification' }]),
        'specification',
        undefined,
        new Map([['specification', { evidence: [{ kind, required: true }], entrypoints: { agents: [{ id: 'spec' }] } }]]),
      )
    const lines = text('contract-diff').split('\n')
    const at = lines.findIndex((line) => line.trim().startsWith('agent: spec'))
    assert.ok(at >= 0, '역할 줄')
    assert.match(lines[at + 1], /「사람의 승인 필요」.*사용자에게 그것만 따로 묻는다.*승인이 아니다.*흐름을 멈춘다.*contract-diff를 적지 않고.*ADR-0094/)
    assert.doesNotMatch(text('changed-files'), /사람의 승인 필요/)
  })

  test('역할 줄은 도구가 있든 없든 모델을 지정하지 않고 부르라고 말한다', () => {
    for (const tools of [undefined, [], ['Read', 'Bash']]) {
      const lines = toolLines(tools).filter((line) => line.trim().startsWith('agent: '))
      assert.deepEqual(lines, ['      agent: discussion  (isolation: none · 사용자가 정하지 않았으면 모델을 지정하지 않고 부른다)'])
    }
  })

  test('읽을 것도 줄은 도구가 없는 역할의 원본 파일이 필수인 단계에만 나온다', () => {
    assert.doesNotMatch(toolLines(['Read', 'Grep', 'Bash']).join('\n'), /읽을 것도/)
    assert.doesNotMatch(toolLines(['Read', 'Write']).join('\n'), /읽을 것도/)
    assert.ok(toolLines([]).includes(TOOLLESS_SECOND))
    for (const tools of [[], ['Read', 'Grep']]) {
      const lines = toolLines(tools, false)
      assert.deepEqual(lines.filter((line) => [TOOLLESS_FIRST, TOOLLESS_SECOND, READ_ONLY_LINE].includes(line)), [])
    }
    assert.ok(toolLines(['Read', 'Grep']).includes(READ_ONLY_LINE))
  })

  test('실제 판정 역할은 읽기 전용 줄을, 요구사항 역할은 도구 없음 두 줄을 받는다', () => {
    const reviewLines = show(flow('change', [{ id: 'review', capability: 'review' }]), 'review', undefined, realCapabilities).split('\n')
    assert.ok(reviewLines.includes(READ_ONLY_LINE))
    assert.equal(reviewLines.some((line) => /파일을 쓰는 도구/.test(line)), false)
    const requirementsLines = show(toolFlow, 'requirements', undefined, realCapabilities).split('\n')
    const at = requirementsLines.indexOf(TOOLLESS_FIRST)
    assert.ok(at >= 0, '요구사항 역할의 첫 줄')
    assert.equal(requirementsLines[at + 1], TOOLLESS_SECOND)
  })

  test('evidenceLocationLine: 경로가 있으면 그대로 넣는다', () => {
    assert.equal(evidenceLocationLine('.'), LOCATION('.'))
    assert.equal(evidenceLocationLine('../..'), LOCATION('../..'))
    assert.equal(evidenceLocationLine('../x/y'), LOCATION('../x/y'))
  })

  test('evidenceLocationLine: 경로가 없거나 문자열이 아니면 경로 없는 형태이고 던지지 않는다', () => {
    for (const shown of [undefined, '', null, 42, {}]) assert.equal(evidenceLocationLine(shown), LOCATION_NONE)
    assert.equal(evidenceLocationLine(), LOCATION_NONE)
  })

  test('renderStepBriefing: 마지막 줄은 증거 위치 줄이고 옛 글자는 없다', () => {
    const plain = brief(contractFlow, 'docs')
    const text = renderStepBriefing(plain)
    assert.equal(lastLine(text), LOCATION_NONE)
    assert.equal(lastLine(renderStepBriefing({ ...plain, evidenceAt: '../..' })), LOCATION('../..'))
    const inserted = brief(contractFlow, 'ins', undefined, caps, {
      profiles: [{ id: 'p', workflowExtensions: [{ workflow: '*', insert: [{ id: 'ins', anchorCapability: 'spec', runner: 'x' }] }] }],
    })
    assert.equal(inserted.inserted.by, 'p')
    assert.equal(lastLine(renderStepBriefing(inserted)), LOCATION_NONE)
    assert.equal(lastLine(renderStepBriefing({ ...inserted, evidenceAt: '.' })), LOCATION('.'))
    for (const output of [text, renderStepBriefing({ ...plain, evidenceAt: '.' }), renderStepBriefing(inserted)]) {
      assert.doesNotMatch(output, /주 체크아웃에 쓴다/)
    }
  })

  test('shownEvidenceRoot: 증거 저장소를 부른 자리 기준의 상대 경로로 보인다', () => {
    assert.equal(shownEvidenceRoot('/a/b', '/a/b'), '.')
    assert.equal(shownEvidenceRoot('/a', '/a/b/c'), '../..')
    assert.equal(shownEvidenceRoot('/a/b/c', '/a'), 'b/c')
    assert.equal(shownEvidenceRoot('/a/x', '/a/b'), '../x')
  })

  test('shownEvidenceRoot: 문자열이 아니거나 빈 값이면 빈 문자열이고 던지지 않는다', () => {
    for (const bad of [undefined, null, '', 42, {}]) {
      assert.equal(shownEvidenceRoot(bad, '/a/b'), '')
      assert.equal(shownEvidenceRoot('/a/b', bad), '')
    }
    assert.equal(shownEvidenceRoot(), '')
    assert.equal(shownEvidenceRoot('/a/b', '/a/b'), '.')
  })

  test('evidenceRoot: 프로파일 경로에서 저장소를 구하고 없으면 하네스 폴더이며, 그 값은 보일 경로에서 .이다', () => {
    const repo = join(tmpdir(), 'step-briefing-gaps-repo')
    const found = evidenceRoot([join(repo, '.agent-harness', 'profile.yaml')])
    assert.equal(found, repo)
    assert.equal(evidenceRoot([]), harnessRoot)
    assert.equal(shownEvidenceRoot(found, found), '.')
    assert.equal(shownEvidenceRoot(harnessRoot, harnessRoot), '.')
  })
}

test('증거 위치의 상대 경로는 심볼릭 링크를 지난 경로와 실제 경로를 같은 곳으로 본다', async () => {
  const { mkdtempSync, mkdirSync, symlinkSync, rmSync, realpathSync } = await import('node:fs')
  const { tmpdir } = await import('node:os')
  const { join } = await import('node:path')
  const { shownEvidenceRoot } = await import('../briefing/load.mjs')
  const dir = mkdtempSync(join(tmpdir(), 'harness-evidence-root-'))
  try {
    mkdirSync(join(dir, 'repo'))
    symlinkSync(join(dir, 'repo'), join(dir, 'link'))
    assert.equal(shownEvidenceRoot(join(dir, 'link'), realpathSync(join(dir, 'repo'))), '.')
    assert.equal(shownEvidenceRoot(join(dir, 'missing'), dir), 'missing')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

// ---------------------------------------------------------------- readonly 역할과 메모리
{
  const { readFileSync } = await import('node:fs')
  const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8')
  const INDENT = ' '.repeat(13)
  const READ_ONLY = `${INDENT}Write · Edit 도구가 없다 — 역할이 증거 원본 파일을 남기지 않았으면 부른 쪽이 반환을 그대로 옮겨 적는다`
  const MEMORY_WRITES = `${INDENT}Write · Edit를 선언하지 않았지만 메모리 설정 때문에 Claude Code 실행 환경이 쓰기 도구를 준다 — 역할이 증거 원본 파일을 남기지 않았으면 부른 쪽이 반환을 그대로 옮겨 적는다`
  const TOOLLESS = [
    `${INDENT}도구가 없다 — 글로 반환한다. 증거 원본 파일은 부른 쪽이 반환을 그대로 옮겨 적는다`,
    `${INDENT}읽을 것도 파일 경로가 아니라 글로 넘긴다`,
    `${INDENT}넘기는 글은 요청 원문과 그 뒤 사용자가 준 답 · 확인, 프로파일이 선언한 사실뿐이다 — 그 글을 만들려고 제품 코드 · 테스트를 읽지 않고, 원인이나 코드 위치를 묻지 않는다. 코드 조사는 뒤 단계의 역할이 한다 (ADR-0090)`,
  ]
  const KINDS = [READ_ONLY, MEMORY_WRITES, ...TOOLLESS]

  const briefOf = (agent, { artifact = true } = {}) => {
    const caps = new Map([['role', { entrypoints: { agents: [{ id: 'role', ...agent }] }, evidence: [{ kind: 'k', required: true, ...(artifact ? { artifactRequired: true } : {}) }] }]])
    const wf = { id: 'change', steps: [{ id: 's', capability: 'role' }] }
    const briefing = buildStepBriefing({ workflow: wf, stepId: 's', capabilities: caps })
    return { briefing, lines: renderStepBriefing(briefing).split('\n') }
  }
  const countOf = (lines, line) => lines.filter((l) => l === line).length
  const kindLines = (lines) => lines.filter((l) => KINDS.includes(l))

  test('U1 findReadonlyMemory: readonly 역할의 memory 선언을 낸다', () => {
    assert.deepEqual(
      findReadonlyMemory([{ id: 'review', readonly: true, memory: 'project', tools: ['Read'] }]),
      [{ agent: 'review', memory: 'project' }],
    )
  })

  test('U2 findReadonlyMemory: readonly여도 memory가 없으면 대상이 아니다', () => {
    assert.deepEqual(findReadonlyMemory([{ id: 'review', readonly: true, tools: ['Read'] }]), [])
  })

  test('U3 findReadonlyMemory: readonly가 없거나 false면 memory가 있어도 대상이 아니다', () => {
    assert.deepEqual(findReadonlyMemory([{ id: 'a', memory: 'project' }, { id: 'b', readonly: false, memory: 'project' }]), [])
  })

  test('U4 findReadonlyMemory: memory 값을 가르지 않고 입력 순서대로 낸다', () => {
    assert.deepEqual(
      findReadonlyMemory([
        { id: 'a', readonly: true, memory: 'user' },
        { id: 'skip', readonly: true },
        { id: 'b', readonly: true, memory: 'local' },
        { id: 'c', readonly: true, memory: 'project' },
      ]),
      [{ agent: 'a', memory: 'user' }, { agent: 'b', memory: 'local' }, { agent: 'c', memory: 'project' }],
    )
  })

  test('U5 findReadonlyMemory: 없는 입력과 빈 memory는 빈 배열이고 던지지 않는다', () => {
    assert.deepEqual(findReadonlyMemory(undefined), [])
    assert.deepEqual(findReadonlyMemory(null), [])
    assert.deepEqual(findReadonlyMemory([]), [])
    assert.deepEqual(findReadonlyMemory([{ id: 'a', readonly: true, memory: '' }]), [])
  })

  test('U6 findReadonlyMemory와 findReadonlyWriteTools는 서로 독립이라 각자 하나씩 낸다', () => {
    const agents = [{ id: 'r', readonly: true, memory: 'project', tools: ['Read', 'Write'] }]
    const before = JSON.stringify(agents)
    assert.deepEqual(findReadonlyMemory(agents), [{ agent: 'r', memory: 'project' }])
    assert.deepEqual(findReadonlyWriteTools(agents), [{ agent: 'r', tool: 'Write' }])
    assert.equal(JSON.stringify(agents), before)
  })

  test('U7 실제 선언: 판정 역할 둘은 memory가 없고 readonly이며, 어느 선언도 readonly와 memory를 함께 갖지 않는다', () => {
    const byId = (path, id) => parseYaml(read(path)).entrypoints.agents.find((a) => a.id === id)
    const runner = byId('capabilities/test-execution/capability.yaml', 'test-runner')
    const review = byId('capabilities/review/capability.yaml', 'review')
    assert.equal(runner?.readonly, true)
    assert.equal(review?.readonly, true)
    assert.equal('memory' in runner, false, 'test-runner에 memory 키가 없다')
    assert.equal('memory' in review, false, 'review에 memory 키가 없다')
    assert.equal(byId('capabilities/git-operations/capability.yaml', 'git-operator')?.memory, 'project')
    assert.equal(byId('capabilities/rollout/capability.yaml', 'rollout-operator')?.memory, 'project')

    const found = []
    for (const file of walk(new URL('../../capabilities', import.meta.url).pathname, (p) => p.endsWith('capability.yaml'))) {
      const doc = parseYaml(readFileSync(file, 'utf8'))
      found.push(...findReadonlyMemory(doc.entrypoints?.agents))
      for (const variant of Object.values(doc.variants ?? {})) found.push(...findReadonlyMemory(variant.entrypoints?.agents))
    }
    assert.deepEqual(found, [])
  })

  test('U8 memory 없이 쓰기 도구가 없으면 readOnly 줄이 한 번 나오고 memoryWrites는 없다', () => {
    const { briefing, lines } = briefOf({ tools: ['Read', 'Grep', 'Bash'] })
    assert.equal(briefing.agents[0].readOnly, true)
    assert.equal('memoryWrites' in briefing.agents[0], false)
    assert.equal(countOf(lines, READ_ONLY), 1)
    assert.equal(countOf(lines, MEMORY_WRITES), 0)
  })

  test('U9 memory를 선언하고 쓰기 도구가 없으면 memoryWrites 줄이 한 번 나오고 기존 줄은 없다', () => {
    const { briefing, lines } = briefOf({ tools: ['Read', 'Grep', 'Bash'], memory: 'project' })
    assert.equal(briefing.agents[0].memoryWrites, true)
    assert.equal('readOnly' in briefing.agents[0], false)
    assert.equal(countOf(lines, MEMORY_WRITES), 1)
    assert.equal(lines.some((l) => /Write · Edit 도구가 없다|파일을 쓰는 도구|남기지 못하면/.test(l)), false)
  })

  test('U10 memoryWrites 줄은 그 역할의 agent 줄 바로 다음 줄이다', () => {
    const { lines } = briefOf({ tools: ['Read', 'Bash'], memory: 'project' })
    const at = lines.findIndex((l) => l.includes('agent: role'))
    assert.ok(at >= 0, 'agent 줄이 있다')
    assert.equal(lines[at + 1], MEMORY_WRITES)
  })

  test('U11 tools가 빈 목록이면 memory와 무관하게 toolless 두 줄만 나온다', () => {
    for (const agent of [{ tools: [] }, { tools: [], memory: 'project' }]) {
      const { briefing, lines } = briefOf(agent)
      assert.equal(briefing.agents[0].toolless, true)
      assert.deepEqual(kindLines(lines), TOOLLESS)
    }
  })

  test('U12 쓰기 도구를 선언했거나 tools를 선언하지 않았으면 세 종류의 줄도 플래그도 없다', () => {
    for (const agent of [{ tools: ['Read', 'Write'], memory: 'project' }, { memory: 'project' }]) {
      const { briefing, lines } = briefOf(agent)
      assert.deepEqual(kindLines(lines), [])
      for (const flag of ['toolless', 'readOnly', 'memoryWrites']) assert.equal(flag in briefing.agents[0], false, flag)
    }
  })

  test('U13 증거 원본이 필수가 아닌 단계에는 memoryWrites 줄이 없고 플래그는 있다', () => {
    const { briefing, lines } = briefOf({ tools: ['Read', 'Bash'], memory: 'project' }, { artifact: false })
    assert.equal(briefing.agents[0].memoryWrites, true)
    assert.deepEqual(kindLines(lines), [])
  })

  test('U14 실제 선언과 흐름: 커밋 · 적용 단계는 memoryWrites 줄을, 판정 단계는 readOnly 줄을 받는다', async () => {
    const { loadCapabilities } = await import('../briefing/load.mjs')
    const capabilities = loadCapabilities()
    const linesOf = (workflowId, stepId) => {
      const workflow = parseYaml(read(`workflows/${workflowId}.yaml`))
      const briefing = buildStepBriefing({ workflow, stepId, capabilities })
      assert.ok(briefing, `${workflowId} ${stepId}`)
      return renderStepBriefing(briefing).split('\n')
    }
    for (const [workflowId, stepId] of [['change', 'commit'], ['rollout', 'apply']]) {
      const lines = linesOf(workflowId, stepId)
      assert.equal(countOf(lines, MEMORY_WRITES), 1, `${workflowId} ${stepId} 새 줄`)
      assert.equal(countOf(lines, READ_ONLY), 0, `${workflowId} ${stepId} 기존 줄`)
    }
    for (const stepId of ['final-verification', 'review']) {
      const lines = linesOf('change', stepId)
      assert.equal(countOf(lines, READ_ONLY), 1, `change ${stepId} 기존 줄`)
      assert.equal(countOf(lines, MEMORY_WRITES), 0, `change ${stepId} 새 줄`)
    }
  })
}

const execMod = await import('../briefing/exec.mjs')
const stepMod = await import('../briefing/step.mjs')

const EXEC_USAGE_TEXT =
  '사용법: npm run exec -- <명령 키> [--target <대상>] [--name <이름>] [--profile <경로>] [--run <runId>]'
const EXEC_NO_KEYS_LINE = '읽은 프로파일에 명령이 없다 — --profile <경로>로 프로파일을 준다'
const EXEC_STARTED = '2026-12-10T00:00:00.000Z'

test('exec U1 parseExecArgs: 키 하나면 {key}만 낸다', () => {
  assert.deepEqual(execMod.parseExecArgs(['test.unit']), { key: 'test.unit' })
})

test('exec U2 parseExecArgs: 값 옵션을 읽고 같은 옵션은 뒤의 값이 남는다', () => {
  assert.deepEqual(
    execMod.parseExecArgs(['--target', 'ios', 'test.e2e', '--name', 'e2e-red', '--run', 'r1']),
    { key: 'test.e2e', target: 'ios', name: 'e2e-red', run: 'r1' },
  )
  assert.deepEqual(execMod.parseExecArgs(['k', '--run', 'a', '--run', 'b']), { key: 'k', run: 'b' })
})

test('exec U3 parseExecArgs: used 자리는 건너뛴다', () => {
  assert.deepEqual(execMod.parseExecArgs(['test.unit', '--profile', 'p.yaml'], new Set([1, 2])), { key: 'test.unit' })
})

test('exec U4 parseExecArgs: 오류와 그 순서, 던지지 않는다', () => {
  assert.deepEqual(execMod.parseExecArgs([]), { error: 'missing-key' })
  assert.deepEqual(execMod.parseExecArgs(['a', 'b']), { error: 'extra-argument', detail: 'b' })
  assert.deepEqual(execMod.parseExecArgs(['a', '--target']), { error: 'missing-value', detail: '--target' })
  assert.deepEqual(execMod.parseExecArgs(['a', '--name', '--run', 'r']), { error: 'missing-value', detail: '--name' })
  assert.deepEqual(execMod.parseExecArgs(['a', '--bogus']), { error: 'unknown-option', detail: '--bogus' })
  assert.deepEqual(execMod.parseExecArgs(['a', 'b', '--bogus']), { error: 'unknown-option', detail: '--bogus' })
  assert.deepEqual(execMod.parseExecArgs(['--bogus', '--target']), { error: 'missing-value', detail: '--target' })
  for (const bad of [undefined, null, 'k', {}]) assert.deepEqual(execMod.parseExecArgs(bad), { error: 'missing-key' })
})

test('exec U5 commandKeys: 정렬 · 중복 없음 · 빈 명령과 kind 없는 프로파일 제외', () => {
  const profiles = [
    {
      kind: 'repository',
      commands: {
        'test.unit': { command: 'x' },
        'test.e2e': { targets: { ios: { command: 'y' } } },
        'empty.command': { command: '' },
        'no.command': {},
        'empty.targets': { targets: {} },
      },
    },
    { kind: 'domain', commands: { 'test.unit': { command: 'q' }, 'a.k': { command: 'r' } } },
    { commands: { nokind: { command: 'x' } } },
  ]
  assert.deepEqual(execMod.commandKeys(profiles), ['a.k', 'test.e2e', 'test.unit'])
  for (const bad of [undefined, null, []]) assert.deepEqual(execMod.commandKeys(bad), [])
})

const execFound = {
  key: 'k',
  command: null,
  cwd: 'kw',
  from: 'p',
  targets: [
    { name: 'ios', command: 'a', cwd: 'i' },
    { name: 'android', command: 'b', cwd: undefined },
    { name: 'web', command: null, cwd: undefined },
  ],
}

test('exec U6 selectCommand: 기본 명령을 그대로 낸다, 없는 cwd는 키를 두지 않는다', () => {
  assert.deepEqual(execMod.selectCommand({ key: 'k', command: 'c', cwd: 'w', from: 'p' }), {
    key: 'k',
    command: 'c',
    cwd: 'w',
    from: 'p',
  })
  assert.deepEqual(execMod.selectCommand({ key: 'k', command: 'c', cwd: undefined, from: 'p' }), {
    key: 'k',
    command: 'c',
    from: 'p',
  })
})

test('exec U7 selectCommand: 대상만 있는 키에 대상이 없으면 target-required (선언 순서)', () => {
  assert.deepEqual(execMod.selectCommand({ ...execFound, cwd: undefined }), {
    error: 'target-required',
    key: 'k',
    targets: ['ios', 'android', 'web'],
  })
})

test('exec U8 selectCommand: 대상을 고르면 그 대상의 command · cwd다, 키의 cwd는 물려받지 않는다', () => {
  assert.deepEqual(execMod.selectCommand(execFound, 'ios'), {
    key: 'k',
    command: 'a',
    cwd: 'i',
    target: 'ios',
    from: 'p',
  })
  assert.deepEqual(execMod.selectCommand(execFound, 'android'), {
    key: 'k',
    command: 'b',
    target: 'android',
    from: 'p',
  })
})

test('exec U9 selectCommand: 없는 대상은 unknown-target, 대상 없는 키는 targets가 빈 배열', () => {
  assert.deepEqual(execMod.selectCommand(execFound, 'nope'), {
    error: 'unknown-target',
    key: 'k',
    target: 'nope',
    targets: ['ios', 'android', 'web'],
  })
  assert.deepEqual(execMod.selectCommand({ key: 'k', command: 'c', from: 'p' }, 'ios'), {
    error: 'unknown-target',
    key: 'k',
    target: 'ios',
    targets: [],
  })
})

test('exec U10 selectCommand: 고른 대상의 command가 null이면 empty-target', () => {
  assert.deepEqual(execMod.selectCommand(execFound, 'web'), { error: 'empty-target', key: 'k', target: 'web' })
})

test('exec U11 selectCommand: 명령도 대상도 없으면 unknown-key', () => {
  assert.deepEqual(execMod.selectCommand({ key: 'k', command: null, sawCommands: true }), {
    error: 'unknown-key',
    key: 'k',
  })
  assert.deepEqual(execMod.selectCommand(null), { error: 'unknown-key' })
  assert.deepEqual(execMod.selectCommand(undefined), { error: 'unknown-key' })
})

test('exec U12 selectCommand: 기본 명령과 대상이 함께 있고 대상을 안 골랐으면 기본 명령', () => {
  const found = { key: 'k', command: 'base', cwd: undefined, from: 'p', targets: [{ name: 'ios', command: 'a' }] }
  assert.deepEqual(execMod.selectCommand(found), { key: 'k', command: 'base', from: 'p' })
})

test('exec U13 artifactStem: 기본 줄기와 이름', () => {
  assert.deepEqual(execMod.artifactStem({ key: 'test.unit' }), { stem: 'test.unit' })
  assert.deepEqual(execMod.artifactStem({ key: 'test.e2e', target: 'ios' }), { stem: 'test.e2e.ios' })
  assert.deepEqual(execMod.artifactStem({ key: 'a:b/c' }), { stem: 'a-b-c' })
  assert.deepEqual(execMod.artifactStem({ key: '.x' }), { stem: 'run-.x' })
  assert.deepEqual(execMod.artifactStem({ key: 'k', name: 'unit-red' }), { stem: 'unit-red' })
  assert.deepEqual(execMod.artifactStem({ key: 'k', name: 'unit-red.txt' }), { stem: 'unit-red' })
})

test('exec U14 artifactStem: 쓸 수 없는 name은 bad-name이고 detail이 준 값이다', () => {
  for (const name of ['a/b', '../x', '.hidden', '-x', '', '.txt']) {
    assert.deepEqual(execMod.artifactStem({ key: 'k', name }), { error: 'bad-name', detail: name }, JSON.stringify(name))
  }
})

test('exec U15 artifactFileName: 1 이하는 번호가 없다', () => {
  assert.equal(execMod.artifactFileName('s', 1), 's.txt')
  assert.equal(execMod.artifactFileName('s', 2), 's-2.txt')
  assert.equal(execMod.artifactFileName('s', 11), 's-11.txt')
  assert.equal(execMod.artifactFileName('s', 0), 's.txt')
})

test('exec U16 renderArtifactHead: 줄 순서 · 빈 줄 · 명령의 줄바꿈', () => {
  assert.equal(
    execMod.renderArtifactHead({ command: 'c', key: 'k', startedAt: EXEC_STARTED }),
    `# 명령: c\n# 키: k\n# 시작: ${EXEC_STARTED}\n\n`,
  )
  assert.equal(
    execMod.renderArtifactHead({ command: 'a\nb', key: 'k', target: 'ios', cwd: 'w', startedAt: EXEC_STARTED }),
    `# 명령: a b\n# 키: k\n# 대상: ios\n# 작업 폴더: w\n# 시작: ${EXEC_STARTED}\n\n`,
  )
})

test('exec U17 renderArtifactTail: 세 모양, 기동 실패는 첫 줄만', () => {
  assert.equal(execMod.renderArtifactTail({ code: 3 }), '\n# 종료 코드: 3\n')
  assert.equal(execMod.renderArtifactTail({ signal: 'SIGKILL' }), '\n# 종료 코드: 없음 (신호 SIGKILL)\n')
  assert.equal(execMod.renderArtifactTail({ spawnError: 'spawn x ENOENT' }), '\n# 기동 실패: spawn x ENOENT\n')
  assert.equal(execMod.renderArtifactTail({ spawnError: 'first\nsecond' }), '\n# 기동 실패: first\n')
})

test('exec U18 formatElapsed: 소수 한 자리, 잘못된 값은 0.0초', () => {
  assert.equal(execMod.formatElapsed(3210), '3.2초')
  assert.equal(execMod.formatElapsed(0), '0.0초')
  assert.equal(execMod.formatElapsed(59999), '60.0초')
  for (const bad of [-5, NaN, undefined]) assert.equal(execMod.formatElapsed(bad), '0.0초')
})

const EXEC_ARTIFACT = '.harness/runs/2026-12-10-test-run-tool/test.unit.txt'
const EXEC_COMMAND = 'node --test tooling/validators/contracts.test.mjs'

test('exec U19 renderExecReport: 다섯 줄이 글자 그대로다, 종료 코드 0도 숫자다', () => {
  const input = { key: 'test.unit', command: EXEC_COMMAND, outcome: { code: 1 }, artifact: EXEC_ARTIFACT, elapsedMs: 3210 }
  assert.equal(
    execMod.renderExecReport(input),
    [
      '실행했다 — test.unit',
      `  돌린 명령: ${EXEC_COMMAND}`,
      '  종료 코드: 1',
      `  원본: ${EXEC_ARTIFACT}`,
      '  걸린 시간: 3.2초',
    ].join('\n'),
  )
  assert.match(execMod.renderExecReport({ ...input, outcome: { code: 0 } }), /^ {2}종료 코드: 0$/m)
})

test('exec U20 renderExecReport: 대상 · cwd · 신호', () => {
  const text = execMod.renderExecReport({
    key: 'k',
    target: 'ios',
    command: 'c',
    cwd: 'w',
    outcome: { signal: 'SIGKILL' },
    artifact: '.harness/runs/r/k.ios.txt',
    elapsedMs: 500,
  })
  assert.equal(
    text,
    [
      '실행했다 — k (대상 ios)',
      '  돌린 명령: c',
      '  작업 폴더: w',
      '  종료 코드: 없음 (신호 SIGKILL)',
      '  원본: .harness/runs/r/k.ios.txt',
      '  걸린 시간: 0.5초',
    ].join('\n'),
  )
  assert.match(text, /^ {2}종료 코드: (\d+|없음 \(신호 [A-Z0-9]+\))$/m)
  assert.match(text, /^ {2}원본: (\.harness\/runs\/[^/]+\/[^/]+\.txt)$/m)
  assert.match(text, /^ {2}걸린 시간: \d+\.\d초$/m)
})

test('exec U21 execInvocation: 키 · 대상 · 고름 문자열', () => {
  assert.equal(execMod.execInvocation({ key: 'test.unit' }), 'npm run exec -- test.unit')
  assert.equal(
    execMod.execInvocation({ key: 'test.e2e', target: 'ios', selectors: ' --profile p --run r' }),
    'npm run exec -- test.e2e --target ios --profile p --run r',
  )
})

test('exec U22 describeExecRefusal: 열 줄이 표의 글자 그대로다, 키 줄 두 모양, EXEC_USAGE', () => {
  assert.equal(execMod.EXEC_USAGE, EXEC_USAGE_TEXT)
  const keys = { keys: ['a', 'b'] }
  const keyLine = '프로파일에 있는 키: a · b'
  const cases = [
    [{ error: 'missing-key' }, keys, [EXEC_USAGE_TEXT, keyLine]],
    [{ error: 'missing-key' }, undefined, [EXEC_USAGE_TEXT, EXEC_NO_KEYS_LINE]],
    [{ error: 'missing-key' }, { keys: [] }, [EXEC_USAGE_TEXT, EXEC_NO_KEYS_LINE]],
    [{ error: 'extra-argument', detail: 'b' }, keys, ['인자가 너무 많다: b', EXEC_USAGE_TEXT]],
    [{ error: 'missing-value', detail: '--target' }, keys, ['--target 뒤에 값이 없다.']],
    [{ error: 'unknown-option', detail: '--bogus' }, keys, ['모르는 옵션: --bogus', EXEC_USAGE_TEXT]],
    [{ error: 'unknown-key', key: 'x' }, keys, ["명령 키 'x'가 프로파일에 없다.", keyLine]],
    [{ error: 'unknown-key', key: 'x' }, undefined, ["명령 키 'x'가 프로파일에 없다.", EXEC_NO_KEYS_LINE]],
    [
      { error: 'target-required', key: 'k', targets: ['ios', 'android'] },
      keys,
      ["'k'는 대상별 명령이다. --target으로 고른다:", '  ios', '  android'],
    ],
    [
      { error: 'unknown-target', key: 'k', target: 't', targets: ['a', 'b'] },
      keys,
      ["'k'에 대상 't'이 없다. 있는 것: a · b"],
    ],
    [
      { error: 'unknown-target', key: 'k', target: 't', targets: [] },
      keys,
      ["'k'는 대상별 명령이 아니다 — --target 없이 부른다."],
    ],
    [{ error: 'empty-target', key: 'k', target: 't' }, keys, ["'k'의 대상 't'에 명령이 채워지지 않았다."]],
    [
      { error: 'bad-name', detail: 'a/b' },
      keys,
      ["--name 'a/b'은 쓸 수 없다 — 영문 · 숫자 · . _ - 만 쓰고 경로를 적지 않는다."],
    ],
  ]
  for (const [problem, known, expected] of cases) {
    assert.deepEqual(execMod.describeExecRefusal(problem, known), expected, JSON.stringify(problem))
  }
})

test('exec U23 commandFor: step.mjs에서 불러와지고 대상을 가진 키의 모양을 낸다 (기존 동작)', () => {
  assert.equal(typeof stepMod.commandFor, 'function')
  const profiles = [
    {
      id: 'app',
      kind: 'repository',
      commands: { 'test.e2e': { targets: { ios: { command: 'a' }, android: { command: 'b' } } } },
    },
  ]
  const found = stepMod.commandFor({ commandKey: 'test.e2e' }, profiles)
  assert.equal(found.key, 'test.e2e')
  assert.deepEqual(found.targets.map((t) => [t.name, t.command]), [['ios', 'a'], ['android', 'b']])
})

test('exec U24 execInvocations: 기본 줄 뒤에 대상 줄, 채워지지 않은 대상은 건너뛴다', () => {
  const b = { profilePaths: ['p.yaml'], runId: 'r1' }
  const sel = ' --profile p.yaml --run r1'
  assert.deepEqual(stepMod.execInvocations({ key: 'test.unit', command: 'x' }, b), [`npm run exec -- test.unit${sel}`])
  assert.deepEqual(
    stepMod.execInvocations({ key: 'k', command: null, targets: [{ name: 'ios', command: 'a' }, { name: 'android', command: 'b' }] }, b),
    [`npm run exec -- k --target ios${sel}`, `npm run exec -- k --target android${sel}`],
  )
  assert.deepEqual(
    stepMod.execInvocations({ key: 'k', command: 'x', targets: [{ name: 'ios', command: 'a' }] }, b),
    [`npm run exec -- k${sel}`, `npm run exec -- k --target ios${sel}`],
  )
  assert.deepEqual(
    stepMod.execInvocations({ key: 'k', command: 'x', targets: [{ name: 'ios', command: null }, { name: 'web', command: 'w' }] }, b),
    [`npm run exec -- k${sel}`, `npm run exec -- k --target web${sel}`],
  )
  assert.deepEqual(stepMod.execInvocations(null, b), [])
  assert.deepEqual(stepMod.execInvocations({ key: 'k', command: null, sawCommands: true }, b), [])
})

test('exec U25 execInvocations: 줄 끝은 recordSelectors이고 runId가 없으면 자리표를 붙인다', () => {
  const command = { key: 'test.unit', command: 'x' }
  const b = { profilePaths: ['p.yaml'], runId: 'r1' }
  assert.deepEqual(stepMod.execInvocations(command, b), [`npm run exec -- test.unit${stepMod.recordSelectors(b)}`])
  assert.deepEqual(stepMod.execInvocations(command, { profilePaths: ['p.yaml'] }), [
    'npm run exec -- test.unit --profile p.yaml --run <runId>',
  ])
  assert.deepEqual(stepMod.execInvocations(command, {}), ['npm run exec -- test.unit --run <runId>'])
  assert.deepEqual(stepMod.execInvocations(command, { ...b, step: 'unit-red' }), ['npm run exec -- test.unit --name unit-red --profile p.yaml --run r1'])
  assert.deepEqual(stepMod.execInvocations(command, { ...b, step: 'final-verification' }, 'unit'), [
    'npm run exec -- test.unit --name final-verification-unit --profile p.yaml --run r1',
  ])
})

const EXEC_RUN = '2026-12-10-test-run-tool'
const EXEC_SELECT = { profilePaths: ['.agent-harness/profile.yaml'], runId: EXEC_RUN }
const EXEC_NOTE = ' '.repeat(13) + '원본 파일과 종료 코드는 이 명령이 남기고 알린다 — 종료 코드는 「종료 코드:」 줄에서 읽는다 (ADR-0077)'

function execBrief(stepId, profiles, { evidence = [], extra = {} } = {}) {
  const caps = new Map([
    [
      'test-execution',
      {
        variants: {
          unit: { commandKey: 'test.unit' },
          ui: { commandKey: 'test.ui' },
          e2e: { commandKey: 'test.e2e' },
          final: { rerunsLayerCommands: true },
        },
      },
    ],
  ])
  const wf = {
    id: 'change',
    steps: [
      { id: 'unit-run', capability: 'test-execution', variant: 'unit' },
      { id: 'final-verification', capability: 'test-execution', variant: 'final' },
    ],
  }
  const b = buildStepBriefing({ workflow: wf, stepId, capabilities: caps, profiles, evidence })
  return renderStepBriefing(Object.assign(b, EXEC_SELECT, extra)).split('\n')
}

const execProfile = (commands) => [{ id: 'agent-harness', kind: 'repository', commands }]

test('exec U26 renderStepBriefing: commandKey 줄 바로 아래에 돌리는 법 줄, 그다음 설명 줄 한 번', () => {
  const lines = execBrief('unit-run', execProfile({ 'test.unit': { command: EXEC_COMMAND } }))
  const at = lines.indexOf('  commandKey: test.unit  ←  agent-harness')
  assert.notEqual(at, -1)
  assert.ok(lines.includes(`  ${EXEC_COMMAND}`))
  assert.equal(
    lines[at + 1],
    `  돌리는 법  npm run exec -- test.unit --name unit-run --profile .agent-harness/profile.yaml --run ${EXEC_RUN}`,
  )
  assert.equal(lines[at + 2], EXEC_NOTE)

  const multi = execBrief(
    'unit-run',
    execProfile({ 'test.unit': { command: EXEC_COMMAND, targets: { ios: { command: 'a' }, android: { command: 'b' } } } }),
  )
  const from = multi.findIndex((l) => l.startsWith('  돌리는 법  '))
  assert.deepEqual(multi.slice(from, from + 3).map((l) => l.replace(/ --profile \S+ --run \S+$/, '')), [
    '  돌리는 법  npm run exec -- test.unit --name unit-run',
    '  돌리는 법  npm run exec -- test.unit --target ios --name unit-run-ios',
    '  돌리는 법  npm run exec -- test.unit --target android --name unit-run-android',
  ])
  assert.equal(multi[from + 3], EXEC_NOTE)
  assert.equal(multi.filter((l) => l === EXEC_NOTE).length, 1)
})

test('exec U27a renderStepBriefing: 채워지지 않은 단계와 넘어가는 단계에는 돌리는 법이 없다', () => {
  const unfilled = execBrief('unit-run', execProfile({}))
  assert.ok(unfilled.some((l) => l.includes('commandKey: test.unit  —  채워지지 않았다')))
  assert.equal(unfilled.some((l) => l.includes('돌리는 법')), false)

  const passed = execBrief('unit-run', execProfile({ 'test.unit': { command: EXEC_COMMAND } }), { extra: { passThrough: true } })
  assert.equal(passed.some((l) => l.includes('돌리는 법')), false)
})

test('exec U27b renderStepBriefing: 다시 돌릴 명령에서 돌릴 계층 줄 아래에만 돌리는 법이 붙고 맺음 줄이 마지막이다', () => {
  const lines = execBrief(
    'final-verification',
    execProfile({ 'test.unit': { command: EXEC_COMMAND }, 'test.ui': { command: 'ui-cmd' } }),
    { evidence: [{ kind: 'test.ui.applicability', status: 'not-applicable', step: 'specification' }] },
  )
  const at = lines.findIndex((l) => /^ {2}unit\s+node --test .*←\s+agent-harness$/.test(l))
  assert.notEqual(at, -1)
  assert.equal(
    lines[at + 1],
    `${' '.repeat(15)}돌리는 법  npm run exec -- test.unit --name final-verification-unit --profile .agent-harness/profile.yaml --run ${EXEC_RUN}`,
  )
  assert.equal(lines.filter((l) => l.includes('돌리는 법')).length, 1)
  assert.equal(lines.some((l) => l.includes('ui-cmd')), false)
  assert.equal(lines.some((l) => l === EXEC_NOTE), false)
  const tail = lines.findIndex((l) => l === '  어느 트리에서 돌렸는지는 npm run record가 적는다 (ADR-0064).')
  assert.notEqual(tail, -1)
  assert.equal(lines.findIndex((l) => l.includes('돌리는 법')) < tail, true)
})

const execRunnerDoc = (await import('node:fs')).readFileSync(
  new URL('../../capabilities/test-execution/agents/test-runner.md', import.meta.url),
  'utf8',
)
const execPhrase = (text) =>
  new RegExp(text.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+'))

test('exec U28 역할 문서: R1 – R5가 있고 옛 문장은 없고 지킬 문장은 남는다', () => {
  for (const sentence of [
    '단계 안내의 「돌리는 법」 줄(`npm run exec`)을 그대로 돌린다.',
    '명령 문자열을 직접 치지 않고, 출력을 리다이렉트나 이어 붙인 명령으로 받지 않는다.',
    '종료 코드는 도구가 알린 「종료 코드:」 줄에서 읽는다. 러너의 요약 글에서 추론하지 않는다.',
    '도구가 알린 「원본:」 줄의 경로를 그대로 적는다.',
    '도구를 쓸 수 없으면 그 사실과 대신 한 것을 반환에 적는다.',
    '실행 출력은 도구가 남긴 파일이 원본입니다.',
    '실패했다고 명령을 바꿔 다시 돌리지 않는다',
    '명령이나 러너 설정을 이 문서에 적지 않는다',
  ]) {
    assert.match(execRunnerDoc, execPhrase(sentence), sentence)
  }
  assert.doesNotMatch(execRunnerDoc, execPhrase('러너가 남긴 파일이 원본'))
})

test('recordSelectors: 셸이 풀 글자가 든 경로는 작은따옴표로 글자 그대로 넘긴다', async () => {
  const { recordSelectors } = await import('../briefing/step.mjs')
  assert.equal(recordSelectors({ profilePaths: ['a b/$X.yaml'], runId: 'r1' }), ` --profile 'a b/$X.yaml' --run r1`)
  assert.equal(recordSelectors({ profilePaths: ["it's.yaml"] }), ` --profile 'it'\\''s.yaml'`)
  assert.equal(recordSelectors({ profilePaths: ['p.yaml'] }), ' --profile p.yaml')
})

// ---------------------------------------------------------------- 계약 이탈 묶음 · 거절 아래의 증거 목록 · 역할 문서 문장
{
  const { deviationNoticeOf, renderDeviationNotice, renderApprovalNotice } = await import('../briefing/step.mjs')
  const { declaredOnRefusal } = await import('../briefing/record.mjs')
  const { loadCapabilities } = await import('../briefing/load.mjs')
  const { readFileSync, readdirSync } = await import('node:fs')

  const rec = (kind, status, step = 'specification') => ({ kind, status, step })
  const deviation = (step, summary, artifact) => ({ kind: 'contract-deviation', status: 'recorded', step, summary, artifact })
  const naRecord = (layer, step = 'contract') => rec(`test.${layer}.applicability`, 'not-applicable', step)
  const granted = (step) => rec('approval-record', 'granted', step)

  const ORDER = ['contract', 'build', 'tests', 'review', 'ship']
  const BUILD = deviation('build', '반환 모양을 배열로 택함', '.harness/runs/r1/deviation.md')
  const BUILD_VISIBLE = { step: 'build', summary: '반환 모양을 배열로 택함', artifact: '.harness/runs/r1/deviation.md' }
  const notice = (stepId, evidence, capability = 'plain', order = ORDER) => deviationNoticeOf({ order, stepId, capability, evidence })

  const RULE = '  기록만으로는 진행할 수 없다 — 사람의 승인(approval-record = granted)을 받거나 계약 고정 단계로 되돌린다 (ADR-0014)'
  const GRANTED_LINE = '  ✓ 사람의 승인 기록이 있다 (approval-record = granted)'
  const MISSING_LINE = '  ⚠ 사람의 승인 기록이 없다 — 계약 이탈은 approval-record = granted가 있어야 진행한다'
  const HOWTO = (workflow, step, selectors = '') => `    적는 법  npm run record -- ${workflow} ${step} approval-record granted --summary "<누가 언제 승인했나>" --artifact <경로>${selectors}`
  const JUDGE_LINE = '  판정 단계다 — 이 묶음을 판정 역할에게 그대로 넘긴다'
  const TITLE = (n) => `계약 이탈 기록  (${n}건)`
  const ITEM = 'build — 반환 모양을 배열로 택함  (원본 .harness/runs/r1/deviation.md)'
  const view = (overrides) => ({ records: [BUILD_VISIBLE], approval: 'missing', judge: false, recordStep: 'contract', ...overrides })

  test('deviationNoticeOf: 기록이 적힌 단계의 안내는 그 기록 하나와 승인 없음 · 판정 아님을 낸다', () => {
    assert.deepEqual(notice('build', [BUILD]), { records: [BUILD_VISIBLE], approval: 'missing', judge: false })
  })

  test('deviationNoticeOf: 기록이 적힌 단계의 뒤 단계도 같은 기록을 낸다', () => {
    const expected = { records: [BUILD_VISIBLE], approval: 'missing', judge: false }
    for (const stepId of ['tests', 'ship']) assert.deepEqual(notice(stepId, [BUILD]), expected, stepId)
  })

  test('deviationNoticeOf: 기록이 적힌 단계보다 앞 단계의 안내는 null이다', () => {
    assert.equal(notice('contract', [BUILD]), null)
  })

  test('deviationNoticeOf: capability가 review일 때만 judge가 참이다', () => {
    assert.deepEqual(notice('review', [BUILD], 'review'), { records: [BUILD_VISIBLE], approval: 'missing', judge: true })
    assert.deepEqual(notice('review', [BUILD], 'plain'), { records: [BUILD_VISIBLE], approval: 'missing', judge: false })
    assert.deepEqual(notice('review', [BUILD], undefined), { records: [BUILD_VISIBLE], approval: 'missing', judge: false })
    assert.deepEqual(deviationNoticeOf({ order: ORDER, stepId: 'review', evidence: [BUILD] }), { records: [BUILD_VISIBLE], approval: 'missing', judge: false })
  })

  test('deviationNoticeOf: 단계마다 보이는 기록만 적힌 순서로 내고 같은 단계에 두 번 적힌 기록도 둘 다 낸다', () => {
    const tests = deviation('tests', '시험 준비를 바꿈', '.harness/runs/r1/tests.md')
    const testsVisible = { step: 'tests', summary: '시험 준비를 바꿈', artifact: '.harness/runs/r1/tests.md' }
    assert.deepEqual(notice('build', [BUILD, tests]), { records: [BUILD_VISIBLE], approval: 'missing', judge: false })
    assert.deepEqual(notice('tests', [BUILD, tests]), { records: [BUILD_VISIBLE, testsVisible], approval: 'missing', judge: false })
    assert.deepEqual(notice('tests', [tests, BUILD]), { records: [testsVisible, BUILD_VISIBLE], approval: 'missing', judge: false })
    const again = deviation('build', '다시 적음', '.harness/runs/r1/again.md')
    assert.deepEqual(
      notice('ship', [BUILD, again]),
      { records: [BUILD_VISIBLE, { step: 'build', summary: '다시 적음', artifact: '.harness/runs/r1/again.md' }], approval: 'missing', judge: false },
    )
  })

  test('deviationNoticeOf: step이 없거나 order에 없는 단계의 기록은 어느 단계에서도 보인다', () => {
    const noStep = { kind: 'contract-deviation', status: 'recorded', summary: 's1', artifact: 'a1.md' }
    const ghost = deviation('ghost', 's2', 'a2.md')
    const numeric = deviation(5, 's3', 'a3.md')
    const empty = deviation('', 's4', 'a4.md')
    for (const stepId of ORDER) {
      assert.deepEqual(
        notice(stepId, [noStep, ghost, numeric, empty]),
        {
          records: [
            { step: null, summary: 's1', artifact: 'a1.md' },
            { step: 'ghost', summary: 's2', artifact: 'a2.md' },
            { step: null, summary: 's3', artifact: 'a3.md' },
            { step: null, summary: 's4', artifact: 'a4.md' },
          ],
          approval: 'missing',
          judge: false,
        },
        stepId,
      )
    }
  })

  test('deviationNoticeOf: summary는 첫 줄을 다듬고 빈 값 · 문자열 아님은 null이며 artifact는 다듬거나 null이다', () => {
    const only = (patch) => notice('build', [{ ...BUILD, ...patch }])
    const shape = (summary, artifact) => ({ records: [{ step: 'build', summary, artifact }], approval: 'missing', judge: false })
    assert.deepEqual(only({ summary: '  첫 줄  \n둘째 줄\n셋째 줄' }), shape('첫 줄', '.harness/runs/r1/deviation.md'))
    assert.deepEqual(only({ summary: '' }), shape(null, '.harness/runs/r1/deviation.md'))
    assert.deepEqual(only({ summary: '   ' }), shape(null, '.harness/runs/r1/deviation.md'))
    assert.deepEqual(only({ summary: 7 }), shape(null, '.harness/runs/r1/deviation.md'))
    assert.deepEqual(only({ summary: undefined }), shape(null, '.harness/runs/r1/deviation.md'))
    assert.deepEqual(only({ artifact: undefined }), shape('반환 모양을 배열로 택함', null))
    assert.deepEqual(only({ artifact: '   ' }), shape('반환 모양을 배열로 택함', null))
    assert.deepEqual(only({ artifact: '  x.md  ' }), shape('반환 모양을 배열로 택함', 'x.md'))
  })

  test('deviationNoticeOf: 승인은 증거 전체의 마지막 approval-record가 granted일 때만 있고 그 단계는 보지 않는다', () => {
    const cases = [
      [[BUILD], 'missing'],
      [[BUILD, granted('contract')], 'granted'],
      [[BUILD, granted('git')], 'granted'],
      [[granted('contract'), BUILD], 'granted'],
      [[BUILD, granted('contract'), rec('approval-record', 'refused')], 'missing'],
      [[BUILD, rec('approval-record', 'refused'), granted('contract')], 'granted'],
    ]
    for (const [evidence, approval] of cases) {
      assert.deepEqual(notice('build', evidence), { records: [BUILD_VISIBLE], approval, judge: false })
    }
  })

  test('deviationNoticeOf: 증거를 대조하지 않았거나 이탈 기록이 없으면 null이다', () => {
    assert.equal(notice('build', null), null)
    assert.equal(notice('build', undefined), null)
    assert.equal(notice('build', 'contract-deviation'), null)
    assert.equal(notice('build', []), null)
    assert.equal(notice('build', [rec('changed-files', 'recorded', 'build')]), null)
    assert.equal(notice('build', [rec('contract-diff', 'recorded', 'build'), granted('build')]), null)
  })

  test('deviationNoticeOf: order가 배열이 아니거나 stepId가 order에 없으면 null이고 인자가 없어도 던지지 않는다', () => {
    assert.equal(deviationNoticeOf({ order: null, stepId: 'build', evidence: [BUILD] }), null)
    assert.equal(deviationNoticeOf({ order: 'build', stepId: 'build', evidence: [BUILD] }), null)
    assert.equal(deviationNoticeOf({ stepId: 'build', evidence: [BUILD] }), null)
    assert.equal(notice('elsewhere', [BUILD]), null)
    assert.equal(deviationNoticeOf({ order: ORDER, evidence: [BUILD] }), null)
    assert.equal(deviationNoticeOf({}), null)
    assert.equal(deviationNoticeOf(), null)
  })

  test('deviationNoticeOf: status가 recorded가 아니거나 다른 흐름 · 생산자의 기록도 센다', () => {
    const violated = { ...BUILD, status: 'violated' }
    const other = { ...BUILD, workflow: 'other-flow', producedBy: 'someone' }
    assert.deepEqual(notice('tests', [violated, other]), { records: [BUILD_VISIBLE, BUILD_VISIBLE], approval: 'missing', judge: false })
  })

  test('renderDeviationNotice: 승인이 없으면 빈 줄 · 제목 · 기록 · 규칙 · 경고 · 적는 법 여섯 줄이다', () => {
    assert.deepEqual(
      renderDeviationNotice(view(), 'flow-x'),
      ['', TITLE(1), `  ${ITEM}`, RULE, MISSING_LINE, HOWTO('flow-x', 'contract')],
    )
  })

  test('renderDeviationNotice: 승인이 있으면 적는 법 없이 다섯 줄이다', () => {
    assert.deepEqual(
      renderDeviationNotice(view({ approval: 'granted' }), 'flow-x'),
      ['', TITLE(1), `  ${ITEM}`, RULE, GRANTED_LINE],
    )
  })

  test('renderDeviationNotice: 판정 단계면 승인이 있든 없든 맨 끝에 판정 줄이 하나 더 있다', () => {
    assert.deepEqual(
      renderDeviationNotice(view({ judge: true }), 'flow-x'),
      ['', TITLE(1), `  ${ITEM}`, RULE, MISSING_LINE, HOWTO('flow-x', 'contract'), JUDGE_LINE],
    )
    assert.deepEqual(
      renderDeviationNotice(view({ judge: true, approval: 'granted' }), 'flow-x'),
      ['', TITLE(1), `  ${ITEM}`, RULE, GRANTED_LINE, JUDGE_LINE],
    )
  })

  test('renderDeviationNotice: 기록이 둘이면 제목이 2건이고 값이 없는 칸은 대신 글자로 채운다', () => {
    const lines = renderDeviationNotice(
      view({
        records: [
          { step: 'logic', summary: '계약 C2의 반환 모양이 모순이라 배열을 택함', artifact: '.harness/runs/r1/deviation-logic.md' },
          { step: null, summary: null, artifact: null },
        ],
        judge: true,
        recordStep: 'specification',
      }),
      'change',
      ' --run r1',
    )
    assert.deepEqual(lines, [
      '',
      TITLE(2),
      '  logic — 계약 C2의 반환 모양이 모순이라 배열을 택함  (원본 .harness/runs/r1/deviation-logic.md)',
      '  ? — 요약 없음  (원본 경로 없음)',
      RULE,
      MISSING_LINE,
      HOWTO('change', 'specification', ' --run r1'),
      JUDGE_LINE,
    ])
  })

  test('renderDeviationNotice: selectors는 적는 법 줄 끝에 붙고 승인 묶음의 적는 법 줄과 글자가 같다', () => {
    const selectors = ' --profile p.yaml --run r1'
    const rendered = renderDeviationNotice(view(), 'flow-x', selectors)
    assert.equal(rendered.at(-1), HOWTO('flow-x', 'contract', selectors))
    const approvalLines = renderApprovalNotice({ layers: ['e2e'], approval: 'missing', recordStep: 'contract' }, 'flow-x', selectors)
    assert.equal(rendered.at(-1), approvalLines.at(-1))
  })

  test('renderDeviationNotice: 묶음이 없으면 빈 배열이다', () => {
    assert.deepEqual(renderDeviationNotice(null, 'change'), [])
    assert.deepEqual(renderDeviationNotice(undefined, 'change'), [])
    assert.deepEqual(renderDeviationNotice(), [])
  })

  const flowOf = (id, steps) => ({ id, steps })
  const layerStep = (id, variant, evidenceKind, from) => ({
    id,
    capability: 'test-design',
    variant,
    expectAnyOf: [{ conditions: [{ evidence: evidenceKind, status: 'not-applicable', from }] }],
  })
  const specCapability = {
    evidence: ['ui', 'integration', 'e2e'].map((layer) => ({ kind: `test.${layer}.applicability`, required: true, artifactRequired: true })),
  }
  const caps = new Map([
    ['spec', specCapability],
    ['review', { evidence: [{ kind: 'review-verdict', required: true, artifactRequired: true }] }],
    ['plain', { evidence: [] }],
  ])
  const devFlow = flowOf('flow-x', [
    { id: 'contract', capability: 'spec' },
    { id: 'build', capability: 'plain' },
    { id: 'tests', capability: 'plain' },
    { id: 'review', capability: 'review' },
    { id: 'ship', capability: 'plain' },
  ])
  const layerFlow = flowOf('flow-x', [
    { id: 'contract', capability: 'spec' },
    layerStep('e2e-design', 'e2e', 'test.e2e.applicability', 'contract'),
    { id: 'review', capability: 'review' },
    { id: 'docs', capability: 'plain' },
  ])
  const brief = (workflow, stepId, evidence, capabilities = caps) => buildStepBriefing({ workflow, stepId, capabilities, evidence })
  const show = (...args) => renderStepBriefing(brief(...args))
  const realFlows = readdirSync(new URL('../../workflows/', import.meta.url))
    .filter((name) => name.endsWith('.yaml'))
    .map((name) => parseYaml(readFileSync(new URL(`../../workflows/${name}`, import.meta.url), 'utf8')))
  const realFlow = (id) => realFlows.find((wf) => wf.id === id)
  const realCapabilities = loadCapabilities()

  test('buildStepBriefing: 이탈 기록이 적힌 단계와 뒤 단계의 브리핑이 묶음을 싣고 판정 단계만 judge가 참이다', () => {
    for (const id of ['build', 'tests', 'review', 'ship']) {
      assert.deepEqual(
        brief(devFlow, id, [BUILD]).deviationNotice,
        { records: [BUILD_VISIBLE], approval: 'missing', judge: id === 'review', recordStep: 'contract' },
        id,
      )
    }
  })

  test('buildStepBriefing: 앞 단계 · 증거 없음 · 이탈 기록 없는 증거의 브리핑에는 deviationNotice 키가 없다', () => {
    assert.equal('deviationNotice' in brief(devFlow, 'contract', [BUILD]), false)
    for (const id of ORDER) {
      assert.equal('deviationNotice' in brief(devFlow, id), false, `증거 없음 ${id}`)
      assert.equal('deviationNotice' in brief(devFlow, id, [rec('changed-files', 'recorded', 'build')]), false, `이탈 기록 없음 ${id}`)
    }
  })

  test('renderStepBriefing: 앞 단계의 출력은 이탈 기록을 뺀 증거의 출력과 바이트로 같다', () => {
    const withRecord = show(devFlow, 'contract', [BUILD])
    assert.equal(typeof withRecord, 'string')
    assert.equal(withRecord, show(devFlow, 'contract', []))
    assert.doesNotMatch(withRecord, /계약 이탈/)
  })

  test('renderStepBriefing: 묶음 줄을 한 번 지우면 deviationNotice 키를 뺀 출력과 같다', () => {
    const briefing = brief(devFlow, 'build', [BUILD])
    assert.deepEqual(briefing.deviationNotice, view())
    const text = renderStepBriefing(briefing)
    const block = renderDeviationNotice(briefing.deviationNotice, briefing.workflow, '').join('\n')
    assert.ok(text.includes(block), '묶음이 출력에 있다')
    const { deviationNotice, ...without } = briefing
    assert.equal(text.replace(`\n${block}`, ''), renderStepBriefing(without))
  })

  test('renderStepBriefing: 해당 없음 판정의 승인 묶음과 별개 블록으로 나오고 적는 법 줄이 같다', () => {
    const evidence = [naRecord('integration'), naRecord('e2e'), deviation('contract', '바꿈', 'x.md')]
    const approvalTitle = '해당 없음 판정의 승인  (integration · e2e 계층)'
    const lines = show(layerFlow, 'review', evidence).split('\n')
    const titleAt = lines.findIndex((line) => line.startsWith('계약 이탈 기록  ('))
    assert.ok(titleAt >= 0, '이탈 묶음이 있다')
    assert.equal(lines.filter((line) => line.startsWith('계약 이탈 기록  (')).length, 1)
    assert.equal(lines.filter((line) => line === approvalTitle).length, 1)
    assert.ok(titleAt > lines.indexOf(approvalTitle), '승인 묶음이 먼저')
    assert.equal(lines[titleAt - 1], '')
    const howto = lines.filter((line) => line.startsWith('    적는 법  npm run record -- flow-x contract approval-record granted'))
    assert.equal(howto.length, 2)
    assert.equal(howto[0], howto[1])
    const approved = show(layerFlow, 'review', [...evidence, granted('contract')]).split('\n')
    assert.equal(approved.filter((line) => line === GRANTED_LINE).length, 2)
    assert.equal(approved.some((line) => line.includes('사람의 승인 기록이 없다')), false)
  })

  test('renderStepBriefing: 넘어간다 묶음이 나오는 단계에서는 이탈 묶음이 넘어간다 줄보다 앞에 있다', () => {
    const evidence = [naRecord('e2e'), deviation('contract', '바꿈', 'x.md')]
    const lines = show(layerFlow, 'e2e-design', evidence).split('\n')
    const passAt = lines.indexOf('넘어간다 — 이 단계는 하지 않는다')
    assert.ok(passAt >= 0, '넘어간다 묶음이 있다')
    const titleAt = lines.indexOf(TITLE(1))
    assert.ok(titleAt >= 0, '이탈 묶음이 있다')
    assert.ok(titleAt < passAt)
  })

  test('renderStepBriefing: 이 흐름으로는 끝까지 갈 수 없다는 경고와 함께여도 이탈 묶음이 나온다', () => {
    const blocked = flowOf('flow-x', [
      { id: 'contract', capability: 'spec' },
      { id: 'late', capability: 'plain', expect: [{ evidence: 'test.e2e.applicability', status: 'applicable', from: 'contract' }] },
    ])
    const text = show(blocked, 'contract', [naRecord('e2e'), deviation('contract', '바꿈', 'x.md')])
    assert.match(text, /이 흐름으로는 끝까지 갈 수 없다/)
    assert.ok(text.split('\n').includes(TITLE(1)))
  })

  test('buildStepBriefing: 판정을 남기는 단계가 없는 흐름에서는 recordStep이 안내를 낸 단계 자신이다', () => {
    const plainFlow = flowOf('flow-y', [
      { id: 'first', capability: 'plain' },
      { id: 'second', capability: 'plain' },
      { id: 'review', capability: 'review' },
    ])
    const evidence = [deviation('first', 's', 'a.md')]
    for (const id of ['first', 'second', 'review']) {
      assert.deepEqual(
        brief(plainFlow, id, evidence).deviationNotice,
        { records: [{ step: 'first', summary: 's', artifact: 'a.md' }], approval: 'missing', judge: id === 'review', recordStep: id },
        id,
      )
    }
  })

  test('buildStepBriefing: 실제 change 흐름에서 logic의 기록은 logic 이후 단계에만 실리고 recordStep은 specification이다', () => {
    const change = realFlow('change')
    const evidence = [deviation('logic', '반환 모양을 배열로 택함', '.harness/runs/r1/deviation-logic.md')]
    for (const id of ['logic', 'unit-green', 'review', 'commit']) {
      const briefing = brief(change, id, evidence, realCapabilities)
      assert.equal(briefing?.deviationNotice?.recordStep, 'specification', id)
      assert.equal(briefing.deviationNotice.records.length, 1, id)
    }
    for (const id of ['requirements', 'specification', 'logic-scaffold', 'unit-design', 'unit-red']) {
      assert.equal('deviationNotice' in brief(change, id, evidence, realCapabilities), false, id)
    }
  })

  const VOCABULARY = JSON.parse(readFileSync(new URL('../../packages/manifest-contracts/vocabulary.json', import.meta.url), 'utf8')).evidence
  const KIND_HEADER = (stepId) => `${stepId} 단계가 남기는 증거  (kind = status 후보)`
  const UNKNOWN = { problem: 'unknown-kind' }
  const NOT_ALLOWED = { problem: 'status-not-allowed' }
  const refuse = (problems, declared, evidenceVocabulary = VOCABULARY, stepId = 'specification') =>
    declaredOnRefusal({ problems, stepId, declared, evidenceVocabulary })

  test('declaredOnRefusal: 어휘에 없는 kind 거절이면 빈 줄 · 제목 · 선언 순서의 줄을 낸다', () => {
    assert.deepEqual(
      refuse([UNKNOWN], [{ kind: 'changed-files' }, { kind: 'contract-diff' }, { kind: 'documentation-impact' }]),
      ['', KIND_HEADER('specification'), '  changed-files = recorded', '  contract-diff = recorded · violated', '  documentation-impact = required · not-applicable'],
    )
  })

  test('declaredOnRefusal: status 거절도 다른 문제와 섞여도 낸다', () => {
    const expected = ['', KIND_HEADER('specification'), '  contract-diff = recorded · violated']
    assert.deepEqual(refuse([NOT_ALLOWED], [{ kind: 'contract-diff' }]), expected)
    assert.deepEqual(refuse([{ problem: 'artifact-required' }, NOT_ALLOWED], [{ kind: 'contract-diff' }]), expected)
  })

  test('declaredOnRefusal: kind · status가 틀린 거절이 아니면 빈 배열이다', () => {
    const declared = [{ kind: 'contract-diff' }]
    assert.deepEqual(refuse([{ problem: 'artifact-required' }], declared), [])
    assert.deepEqual(refuse([{ problem: 'missing-kind' }], declared), [])
    assert.deepEqual(refuse([{ problem: 'unknown-step' }], declared), [])
    assert.deepEqual(refuse([], declared), [])
    assert.deepEqual(refuse(null, declared), [])
  })

  test('declaredOnRefusal: approval-record 줄 끝에 사람이 준다는 꼬리가 붙는다', () => {
    assert.deepEqual(
      refuse([UNKNOWN], [{ kind: 'approval-record' }]),
      ['', KIND_HEADER('specification'), '  approval-record = granted · refused  (사람이 준다 — 역할이 만들지 않는다)'],
    )
  })

  test('declaredOnRefusal: 어휘가 status를 정하지 않는 kind는 그렇게 말한다', () => {
    const NONE = '(어휘가 status를 정하지 않는다)'
    assert.deepEqual(
      refuse([UNKNOWN], [{ kind: 'a11y:audit' }, { kind: 'empty-kind' }, { kind: 'changed-files' }], { ...VOCABULARY, 'empty-kind': { statuses: [] } }),
      ['', KIND_HEADER('specification'), `  a11y:audit = ${NONE}`, `  empty-kind = ${NONE}`, '  changed-files = recorded'],
    )
    assert.deepEqual(refuse([UNKNOWN], [{ kind: 'changed-files' }], null), ['', KIND_HEADER('specification'), `  changed-files = ${NONE}`])
  })

  test('declaredOnRefusal: 같은 kind는 한 줄이고 kind가 없는 항목은 건너뛴다', () => {
    assert.deepEqual(
      refuse([UNKNOWN], [{ kind: 'contract-diff' }, null, {}, { kind: '' }, { kind: 7 }, { kind: 'contract-diff' }]),
      ['', KIND_HEADER('specification'), '  contract-diff = recorded · violated'],
    )
    assert.deepEqual(refuse([UNKNOWN], [null, {}]), [])
  })

  test('declaredOnRefusal: 선언이 없거나 인자가 없으면 빈 배열이고 던지지 않는다', () => {
    assert.deepEqual(refuse([UNKNOWN], []), [])
    assert.deepEqual(refuse([UNKNOWN], null), [])
    assert.deepEqual(refuse([UNKNOWN], undefined), [])
    assert.deepEqual(declaredOnRefusal({}), [])
    assert.deepEqual(declaredOnRefusal(), [])
  })

  test('declaredOnRefusal: 실제 어휘와 실제 specification 선언으로 낸 줄은 계약의 보기와 같다', () => {
    const specification = realCapabilities.get('specification')
    assert.ok(Array.isArray(specification?.evidence), 'specification 선언이 있다')
    assert.deepEqual(
      declaredOnRefusal({ problems: [UNKNOWN], stepId: 'specification', declared: specification.evidence, evidenceVocabulary: VOCABULARY }),
      [
        '',
        KIND_HEADER('specification'),
        '  changed-files = recorded',
        '  contract-diff = recorded · violated',
        '  documentation-impact = required · not-applicable',
        '  test.unit.applicability = applicable · not-applicable',
        '  test.ui.applicability = applicable · not-applicable',
        '  test.integration.applicability = applicable · not-applicable',
        '  test.e2e.applicability = applicable · not-applicable',
        '  approval-record = granted · refused  (사람이 준다 — 역할이 만들지 않는다)',
      ],
    )
  })

  const roleSentence = '- 계약과 어긋나는 것을 발견하면 스스로 맞추지 않습니다. 그 사실을 반환해 계약 고정 단계로 되돌리게 합니다.'
  test('역할 문서 소스: 구현 역할과 테스트 작성 역할에 계약 어긋남을 되돌리는 문장이 정확히 한 번 있다', () => {
    for (const path of ['../../capabilities/implementation/agents/implementation.md', '../../capabilities/test-design/agents/tester.md']) {
      const text = readFileSync(new URL(path, import.meta.url), 'utf8')
      const found = text.match(new RegExp(execPhrase(roleSentence).source, 'g')) ?? []
      assert.equal(found.length, 1, path)
      assert.doesNotMatch(text, /`specification`/, path)
    }
  })
}

test('commandDescription: 200자를 넘으면 문장 끝에서 끊고, 문장 끝이 없으면 낱말 사이에서 끊는다', async () => {
  const { commandDescription } = await import('../generators/commands.mjs')
  const { readFileSync } = await import('node:fs')
  assert.equal(commandDescription('짧다.\n  두 줄.'), '짧다. 두 줄.')
  const long = `${'가'.repeat(120)}다. ${'나'.repeat(60)}다. ${'다 '.repeat(40)}`
  assert.equal(commandDescription(long), `${'가'.repeat(120)}다. ${'나'.repeat(60)}다.`)
  const noSentence = '낱말 '.repeat(80)
  const cut = commandDescription(noSentence)
  assert.ok(cut.length <= 200 && cut.endsWith('낱말…'), cut)
  const edge = `${'가'.repeat(198)}다. 뒤`
  assert.equal(commandDescription(edge), `${'가'.repeat(198)}다.`)
  assert.equal(commandDescription(`${'가'.repeat(199)} ${'나'.repeat(20)}`), `${'가'.repeat(199)}…`)
  for (const file of ['change-light', 'change', 'work']) {
    const text = readFileSync(new URL(`../../.claude/commands/${file}.md`, import.meta.url), 'utf8')
    const d = /^description: (.*)$/m.exec(text)[1].replace(/^"|"$/g, '')
    assert.match(d, /[.다)…]$/, `${file}: ${d.slice(-20)}`)
  }
})

// ---------------------------------------------------------------- 증거 한 건이 원본 여럿을 가리킨다
{
  const evidenceMod = await import('../briefing/evidence.mjs')
  const recordMod = await import('../briefing/record.mjs')
  const stepMod = await import('../briefing/step.mjs')
  const treeMod = await import('../briefing/tree.mjs')
  const crossMod = await import('../briefing/cross-check.mjs')
  const { readFileSync } = await import('node:fs')
  const { normalizeArtifacts, artifactsOf } = evidenceMod
  const { buildRecord, renderRecord, appendRecord, checkArtifactValues, checkRecord, describeRefusal } = recordMod

  const doc = (path) => readFileSync(new URL(path, import.meta.url), 'utf8')
  const withoutArtifacts = ({ artifacts, ...rest }) => rest

  test('multi-artifact U1 normalizeArtifacts: 다듬고 거르고 먼저 나온 것만 순서대로 남긴다', () => {
    for (const bad of [undefined, null, 'a', 1, {}]) assert.deepEqual(normalizeArtifacts(bad), [], String(bad))
    assert.deepEqual(normalizeArtifacts([' a ', 'b']), ['a', 'b'])
    assert.deepEqual(normalizeArtifacts(['a', '', '  ', 1, null, undefined, ['x'], {}, 'b']), ['a', 'b'])
    assert.deepEqual(normalizeArtifacts(['b', 'a', ' b', 'a ', 'c']), ['b', 'a', 'c'])
    assert.deepEqual(normalizeArtifacts(['./a', 'a', './a']), ['./a', 'a'])
    assert.deepEqual(normalizeArtifacts([]), [])
  })

  test('multi-artifact U2 artifactsOf: 레코드가 가리키는 원본 전부를 첫째가 artifact인 배열로 읽는다', () => {
    for (const bad of [null, undefined, 'a', 7]) assert.deepEqual(artifactsOf(bad), [], String(bad))
    assert.deepEqual(artifactsOf({ artifact: 'a' }), ['a'])
    assert.deepEqual(artifactsOf({}), [])
    assert.deepEqual(artifactsOf({ artifact: 3 }), [])
    assert.deepEqual(artifactsOf({ artifact: ['a', 'b'] }), [])
    assert.deepEqual(artifactsOf({ artifact: 'a', artifacts: ['a', 'b'] }), ['a', 'b'])
    assert.deepEqual(artifactsOf({ artifact: 'a', artifacts: ['b'] }), ['a', 'b'])
    assert.deepEqual(artifactsOf({ artifacts: ['b', 'c'] }), ['b', 'c'])
    assert.deepEqual(artifactsOf({ artifact: 'a', artifacts: 'b' }), ['a'])
    assert.deepEqual(artifactsOf({ artifact: ' a ', artifacts: ['a', 7, 'b'] }), ['a', 'b'])
  })

  const FULL = {
    kind: 'test.final.result',
    status: 'passed',
    step: 'final-verification',
    workflow: 'change',
    summary: 'unit 142 · integration 23 · e2e 11 passed',
    tree: '4b825dc642cb6eb9a060e54bf8d69288fbee4904',
    producedBy: 'test-execution#final',
  }

  test('multi-artifact U3 buildRecord: 문자열 artifact는 지금과 같고 artifacts 키가 없다', () => {
    const record = buildRecord({ ...FULL, artifact: ' a ' })
    assert.deepEqual(record, { ...FULL, artifact: 'a' })
    assert.deepEqual(Object.keys(record), ['kind', 'status', 'step', 'workflow', 'summary', 'tree', 'artifact', 'producedBy'])
  })

  test('multi-artifact U4 buildRecord: 배열 artifact는 다듬어 0 · 1 · 2개 이상으로 가른다', () => {
    assert.deepEqual(buildRecord({ kind: 'k', artifact: [] }), { kind: 'k' })
    assert.deepEqual(buildRecord({ kind: 'k', artifact: ['', '  '] }), { kind: 'k' })
    assert.deepEqual(buildRecord({ kind: 'k', artifact: ['a'] }), { kind: 'k', artifact: 'a' })
    assert.deepEqual(buildRecord({ kind: 'k', artifact: ['a', 'a'] }), { kind: 'k', artifact: 'a' })
    assert.deepEqual(buildRecord({ kind: 'k', artifact: ['a', 'b'] }), { kind: 'k', artifact: 'a', artifacts: ['a', 'b'] })
    assert.deepEqual(buildRecord({ kind: 'k', artifact: [' a ', 'b', 'a'] }), { kind: 'k', artifact: 'a', artifacts: ['a', 'b'] })
    const full = buildRecord({ ...FULL, artifact: ['x.txt', 'y.txt'] })
    assert.deepEqual(full, { ...FULL, artifact: 'x.txt', artifacts: ['x.txt', 'y.txt'] })
    assert.deepEqual(Object.keys(full), ['kind', 'status', 'step', 'workflow', 'summary', 'tree', 'artifact', 'artifacts', 'producedBy'])
  })

  const BLOCK = [
    '- kind: test.final.result',
    '  status: passed',
    '  step: final-verification',
    '  workflow: change',
    '  summary: "unit 142 · integration 23 · e2e 11 passed"',
    '  tree: "4b825dc642cb6eb9a060e54bf8d69288fbee4904"',
    '  artifact: .harness/runs/r1/final-verification-unit.txt',
    '  artifacts:',
    '    - .harness/runs/r1/final-verification-unit.txt',
    '    - .harness/runs/r1/final-verification-integration.txt',
    '    - .harness/runs/r1/final-verification-e2e.txt',
    '  producedBy: test-execution#final',
    '',
  ].join('\n')
  const MULTI = buildRecord({
    ...FULL,
    artifact: [
      '.harness/runs/r1/final-verification-unit.txt',
      '.harness/runs/r1/final-verification-integration.txt',
      '.harness/runs/r1/final-verification-e2e.txt',
    ],
  })

  test('multi-artifact U5 renderRecord: artifacts 없는 레코드는 그대로, 있으면 블록 목록으로 적는다', () => {
    assert.equal(
      renderRecord({ kind: 'k', status: 's', artifact: 'a.txt', producedBy: 'p' }),
      '- kind: k\n  status: s\n  artifact: a.txt\n  producedBy: p\n',
    )
    assert.equal(renderRecord(MULTI), BLOCK)
    assert.equal(
      renderRecord({ kind: 'k', artifact: 'a', artifacts: ['a', 'b'] }, '  '),
      '  - kind: k\n    artifact: a\n    artifacts:\n      - a\n      - b\n',
    )
    assert.equal(
      renderRecord({ kind: 'k', artifact: 'a b.txt', artifacts: ['a b.txt', 'c.txt'] }),
      '- kind: k\n  artifact: "a b.txt"\n  artifacts:\n    - "a b.txt"\n    - c.txt\n',
    )
  })

  test('multi-artifact U6 renderRecord: 낸 글자를 YAML로 다시 읽으면 레코드와 같다', () => {
    assert.deepEqual(parseYaml(renderRecord(MULTI)), [MULTI])
    const odd = { kind: 'k', artifact: 'a b.txt', artifacts: ['a b.txt', 'true', 'x: y', 'c.txt'] }
    assert.deepEqual(parseYaml(renderRecord(odd)), [odd])
    assert.deepEqual(parseYaml(`evidence:\n${renderRecord(odd, '  ')}`), { evidence: [odd] })
  })

  test('multi-artifact U7 appendRecord: 여럿인 레코드를 어느 본문에도 덧붙이고 하나인 레코드의 글자는 그대로다', () => {
    const two = { kind: 'k', status: 's', artifact: 'a', artifacts: ['a', 'b'] }
    const block = '- kind: k\n  status: s\n  artifact: a\n  artifacts:\n    - a\n    - b\n'
    assert.deepEqual(appendRecord(null, two, parseYaml), { text: block, count: 1 })
    assert.deepEqual(appendRecord('', two, parseYaml), { text: block, count: 1 })
    const list = '- kind: x\n  status: y\n  step: z\n'
    assert.deepEqual(appendRecord(list, two, parseYaml), { text: `${list}${block}`, count: 2 })
    const wrapped = 'evidence:\n  - kind: x\n    status: y\n    step: z\n'
    const indented = '  - kind: k\n    status: s\n    artifact: a\n    artifacts:\n      - a\n      - b\n'
    assert.deepEqual(appendRecord(wrapped, two, parseYaml), { text: `${wrapped}${indented}`, count: 2 })
    const one = { kind: 'k', status: 's', artifact: 'a' }
    assert.deepEqual(appendRecord(list, one, parseYaml), { text: `${list}- kind: k\n  status: s\n  artifact: a\n`, count: 2 })
  })

  test('multi-artifact U8 checkArtifactValues: 둘 이상 주면서 빈 값을 섞은 것만 한 건으로 거절한다', () => {
    const empty = [{ problem: 'artifact-empty' }]
    for (const ok of [[], ['a'], [''], ['  '], ['a', 'b'], 'a', undefined, null]) {
      assert.deepEqual(checkArtifactValues(ok), [], JSON.stringify(ok))
    }
    assert.deepEqual(checkArtifactValues(['a', '']), empty)
    assert.deepEqual(checkArtifactValues(['  ', 'b']), empty)
    assert.deepEqual(checkArtifactValues(['', '']), empty)
    assert.deepEqual(checkArtifactValues(['a', '', ' ', 'b']), empty)
    assert.deepEqual(checkArtifactValues(['a', 3]), empty)
  })

  test('multi-artifact U9 describeRefusal: artifact-empty 문장이 있고 artifact-required 문장은 그대로다', () => {
    assert.equal(describeRefusal({ problem: 'artifact-empty' }), '--artifact 값이 비어 있다 — 여럿을 줄 때 빈 값을 섞지 않는다')
    assert.equal(describeRefusal({ problem: 'artifact-required', detail: 'k' }), 'k 는 원본 경로가 필수다 — --artifact <경로>')
  })

  test('multi-artifact U10 checkRecord: 첫째 artifact가 있으면 필수 원본을 채운 것이다', () => {
    const declared = [{ kind: 'test.final.result', artifactRequired: true }]
    const base = { kind: 'test.final.result', status: 'passed', step: 'final-verification' }
    assert.deepEqual(checkRecord({ ...base, artifact: 'a', artifacts: ['a', 'b'] }, { declared }), [])
    assert.deepEqual(checkRecord(base, { declared }), [{ problem: 'artifact-required', detail: 'test.final.result' }])
  })

  const dev = (artifact, extra = {}) => ({ kind: 'contract-deviation', status: 'recorded', step: 'build', summary: '요약', artifact, ...extra })
  const noticeOf = (evidence) => stepMod.deviationNoticeOf({ order: ['contract', 'build', 'tests'], stepId: 'tests', capability: 'plain', evidence })
  const noticeFor = (records) => ({ records, approval: 'missing', judge: false })

  test('multi-artifact U11 deviationNoticeOf: 원본이 하나이거나 없으면 others 키가 없고 여럿이면 첫째와 개수다', () => {
    assert.deepEqual(noticeOf([dev('a.md')]), noticeFor([{ step: 'build', summary: '요약', artifact: 'a.md' }]))
    assert.deepEqual(noticeOf([dev(undefined)]), noticeFor([{ step: 'build', summary: '요약', artifact: null }]))
    assert.deepEqual(
      noticeOf([dev('a.md', { artifacts: ['a.md', 'b.md', 'c.md'] })]),
      noticeFor([{ step: 'build', summary: '요약', artifact: 'a.md', others: 2 }]),
    )
    assert.deepEqual(
      noticeOf([dev(undefined, { artifacts: ['x.md', 'y.md'] })]),
      noticeFor([{ step: 'build', summary: '요약', artifact: 'x.md', others: 1 }]),
    )
  })

  test('multi-artifact U12 renderDeviationNotice: others가 1 이상이면 첫째 외 N개, 아니면 기존 줄이다', () => {
    const lineOf = (record) => stepMod.renderDeviationNotice({ ...noticeFor([record]), recordStep: 'contract' }, 'change').slice(0, 3)
    const head = ['', '계약 이탈 기록  (1건)']
    assert.deepEqual(lineOf({ step: 'build', summary: '요약', artifact: 'a.md', others: 2 }), [...head, '  build — 요약  (원본 a.md 외 2개)'])
    assert.deepEqual(lineOf({ step: 'build', summary: '요약', artifact: 'a.md', others: 1 }), [...head, '  build — 요약  (원본 a.md 외 1개)'])
    assert.deepEqual(lineOf({ step: 'build', summary: '요약', artifact: 'a.md' }), [...head, '  build — 요약  (원본 a.md)'])
    assert.deepEqual(lineOf({ step: 'build', summary: '요약', artifact: 'a.md', others: 0 }), [...head, '  build — 요약  (원본 a.md)'])
    assert.deepEqual(lineOf({ step: 'build', summary: '요약', artifact: null }), [...head, '  build — 요약  (원본 경로 없음)'])
  })

  const rl = (id, extra = {}) => ({ layer: id, notApplicable: false, key: `test.${id}`, command: `run ${id}`, from: 'p', ...extra })
  const RUN = (name) => `.harness/runs/r1/final-verification-${name}.txt`
  const FINAL = { step: 'final-verification', runId: 'r1' }

  test('multi-artifact U13 rerunArtifacts: 돌릴 계층이 둘 이상일 때만 계층별 경로를 낸다', () => {
    assert.equal(stepMod.rerunArtifacts({ ...FINAL }), null)
    assert.equal(stepMod.rerunArtifacts({ ...FINAL, rerun: null }), null)
    assert.equal(stepMod.rerunArtifacts({ ...FINAL, rerun: {} }), null)
    assert.equal(stepMod.rerunArtifacts({ ...FINAL, rerun: [rl('unit')] }), null)
    assert.equal(
      stepMod.rerunArtifacts({ ...FINAL, rerun: [rl('unit'), rl('ui', { notApplicable: true }), rl('integration', { command: null })] }),
      null,
    )
    assert.deepEqual(stepMod.rerunArtifacts({ ...FINAL, rerun: [rl('unit'), rl('integration')] }), [
      { layer: 'unit', path: RUN('unit') },
      { layer: 'integration', path: RUN('integration') },
    ])
    assert.deepEqual(
      stepMod.rerunArtifacts({
        ...FINAL,
        rerun: [rl('e2e'), rl('ui', { notApplicable: true }), rl('integration', { command: null }), rl('unit')],
      }),
      [
        { layer: 'e2e', path: RUN('e2e') },
        { layer: 'unit', path: RUN('unit') },
      ],
    )
  })

  test('multi-artifact U13 rerunArtifacts: runId가 없거나 경로 글자를 담으면 path가 null이고, 대상별 명령은 대상마다 한 건이다', () => {
    const two = [rl('unit'), rl('e2e')]
    const nulls = [
      { layer: 'unit', path: null },
      { layer: 'e2e', path: null },
    ]
    for (const runId of [undefined, '', 'a b', '../x', 'r/1', '-r', 7]) {
      assert.deepEqual(stepMod.rerunArtifacts({ step: 'final-verification', runId, rerun: two }), nulls, String(runId))
    }
    assert.deepEqual(stepMod.rerunArtifacts({ runId: 'r1', rerun: two }), nulls)
    const targeted = { layer: 'e2e', notApplicable: false, key: 'test.e2e', command: null, targets: [{ name: 'ios', command: 'a' }] }
    assert.deepEqual(stepMod.rerunArtifacts({ ...FINAL, rerun: [rl('unit'), targeted] }), [
      { layer: 'unit', path: RUN('unit') },
      { layer: 'e2e', target: 'ios', path: RUN('e2e-ios') },
    ])
    const both = rl('e2e', { targets: [{ name: 'ios', command: 'a' }, { name: 'android', command: 'b' }] })
    assert.deepEqual(stepMod.rerunArtifacts({ ...FINAL, rerun: [rl('unit'), both] }).map((r) => r.path), [
      RUN('unit'), RUN('e2e'), RUN('e2e-ios'), RUN('e2e-android'),
    ])
  })

  const RECORD_LINE = (artifacts, run = '--run r1') =>
    `  적는 법    npm run record -- change final-verification <kind> <status> --summary "<한 줄>" ${artifacts} [--profile <경로>] ${run}`
  const ARTIFACT_NOTE =
    `${' '.repeat(13)}--artifact는 돌린 명령마다 한 번씩 준다 — 경로는 도구가 알린 「원본:」 줄에서 읽는다. 같은 이름이 이미 있으면 번호가 붙어 달라진다`
  const REQUIRED = { kind: 'test.final.result', required: true, artifactRequired: true }
  const OPTIONAL = { kind: 'test.final.note', required: false }

  function finalBrief({ commands, evidence = [], declared = [REQUIRED], select = { runId: 'r1' }, stepId = 'final-verification' }) {
    const caps = new Map([
      [
        'test-execution',
        {
          variants: {
            unit: { commandKey: 'test.unit' },
            ui: { commandKey: 'test.ui' },
            integration: { commandKey: 'test.integration' },
            e2e: { commandKey: 'test.e2e' },
            final: { rerunsLayerCommands: true, evidence: declared },
            plain: { evidence: declared },
          },
        },
      ],
    ])
    const wf = {
      id: 'change',
      steps: [
        { id: 'final-verification', capability: 'test-execution', variant: 'final' },
        { id: 'plain-step', capability: 'test-execution', variant: 'plain' },
      ],
    }
    const profiles = [{ id: 'agent-harness', kind: 'repository', commands }]
    const b = buildStepBriefing({ workflow: wf, stepId, capabilities: caps, profiles, evidence })
    return stepMod.renderStepBriefing(Object.assign(b, select)).split('\n')
  }
  const THREE = { 'test.unit': { command: 'u' }, 'test.integration': { command: 'i' }, 'test.e2e': { command: 'e' } }
  const recordLineAt = (lines) => lines.findIndex((l) => l.startsWith('  적는 법    npm run record'))

  test('multi-artifact U14 renderStepBriefing: 계층이 하나이거나 rerun이 없으면 적는 법 줄이 그대로이고 더한 줄이 없다', () => {
    const one = finalBrief({ commands: { 'test.unit': { command: 'u' } } })
    assert.equal(one[recordLineAt(one)], RECORD_LINE('--artifact <경로>'))
    assert.equal(one.some((l) => l.includes('돌린 명령마다')), false)

    const oneLeft = finalBrief({
      commands: { 'test.unit': { command: 'u' }, 'test.ui': { command: 'v' }, 'test.e2e': { command: 'e' } },
      evidence: [
        { kind: 'test.ui.applicability', status: 'not-applicable', step: 'specification' },
        { kind: 'test.e2e.applicability', status: 'not-applicable', step: 'specification' },
      ],
    })
    assert.equal(oneLeft[recordLineAt(oneLeft)], RECORD_LINE('--artifact <경로>'))
    assert.equal(oneLeft.some((l) => l.includes('돌린 명령마다')), false)

    const plain = finalBrief({ commands: THREE, stepId: 'plain-step' })
    assert.equal(plain[recordLineAt(plain)], RECORD_LINE('--artifact <경로>').replace('final-verification', 'plain-step'))
    assert.equal(plain.some((l) => l.includes('돌린 명령마다')), false)
  })

  test('multi-artifact U14 renderStepBriefing: 둘 이상이면 계층마다 --artifact를 찍고 한 줄을 더한다', () => {
    const lines = finalBrief({ commands: THREE })
    const at = recordLineAt(lines)
    assert.notEqual(at, -1)
    assert.equal(lines[at], RECORD_LINE(`--artifact ${RUN('unit')} --artifact ${RUN('integration')} --artifact ${RUN('e2e')}`))
    assert.equal(lines[at + 1], ARTIFACT_NOTE)

    const skipped = finalBrief({
      commands: THREE,
      evidence: [{ kind: 'test.e2e.applicability', status: 'not-applicable', step: 'specification' }],
    })
    const s = recordLineAt(skipped)
    assert.equal(skipped[s], RECORD_LINE(`--artifact ${RUN('unit')} --artifact ${RUN('integration')}`))
    assert.equal(skipped[s + 1], ARTIFACT_NOTE)

    const regression = finalBrief({
      commands: THREE,
      evidence: [{ kind: 'test.integration.applicability', status: 'not-applicable', step: 'specification' }],
    })
    assert.equal(
      regression[recordLineAt(regression)],
      RECORD_LINE(`--artifact ${RUN('unit')} --artifact ${RUN('integration')} --artifact ${RUN('e2e')}`),
    )
  })

  test('multi-artifact U14 renderStepBriefing: runId가 없으면 자리표를 계층 수만큼 찍고, 원본이 필수가 아닌 증거가 섞이면 전체를 대괄호로 감싼다', () => {
    const placeholder = finalBrief({ commands: THREE, select: {} })
    const at = recordLineAt(placeholder)
    assert.equal(
      placeholder[at],
      RECORD_LINE('--artifact <unit 원본 경로> --artifact <integration 원본 경로> --artifact <e2e 원본 경로>', '[--run <runId>]'),
    )
    assert.equal(placeholder[at + 1], ARTIFACT_NOTE)

    const mixed = finalBrief({ commands: THREE, declared: [REQUIRED, OPTIONAL] })
    const m = recordLineAt(mixed)
    assert.equal(mixed[m], RECORD_LINE(`[--artifact ${RUN('unit')} --artifact ${RUN('integration')} --artifact ${RUN('e2e')}]`))
    assert.equal(mixed[m + 1], ARTIFACT_NOTE)

    const mixedOne = finalBrief({ commands: { 'test.unit': { command: 'u' } }, declared: [REQUIRED, OPTIONAL] })
    assert.equal(mixedOne[recordLineAt(mixedOne)], RECORD_LINE('[--artifact <경로>]'))
  })

  test('multi-artifact U15 읽지 않는 자리: 여럿인 기록은 artifacts를 뺀 기록과 같은 결과를 낸다', () => {
    const multi = {
      kind: 'test.final.result',
      status: 'passed',
      step: 'final-verification',
      summary: '통과',
      tree: 'abc',
      artifact: 'a.txt',
      artifacts: ['a.txt', 'b.txt'],
    }
    const plainRecord = withoutArtifacts(multi)
    const expectations = [{ evidence: 'test.final.result', status: 'passed', from: 'final-verification' }]
    const shape = (matches) =>
      matches.map((m) => ({ ...m, found: m.found && withoutArtifacts(m.found), superseded: m.superseded && withoutArtifacts(m.superseded) }))
    assert.deepEqual(shape(evidenceMod.matchExpectations([multi], expectations)), shape(evidenceMod.matchExpectations([plainRecord], expectations)))
    assert.equal(evidenceMod.matchExpectations([multi], expectations)[0].found, multi)

    const read = evidenceMod.readEvidenceRecords([multi, { kind: 'x' }])
    assert.deepEqual(read.records.map(withoutArtifacts), evidenceMod.readEvidenceRecords([plainRecord, { kind: 'x' }]).records)
    assert.equal(read.malformed, 1)

    const known = { stepIds: ['final-verification'], evidenceVocabulary: { 'test.final.result': { statuses: ['passed'] } } }
    assert.deepEqual(evidenceMod.lintEvidenceRecords([multi], known), evidenceMod.lintEvidenceRecords([plainRecord], known))
    assert.deepEqual(evidenceMod.lintEvidenceRecords([multi], known), [])

    for (const current of ['abc', 'zzz', undefined]) {
      assert.equal(treeMod.compareTree(multi, current), treeMod.compareTree(plainRecord, current), String(current))
    }
    const review = { kind: 'review-verdict', status: 'pass', tree: 'abc', artifact: 'a', artifacts: ['a', 'b'] }
    assert.equal(treeMod.compareTree(review, 'abc'), 'same')

    const cross = (records) => crossMod.crossCheckTarget({ capability: 'review', evidence: records, filePatterns: ['*.test.mjs'] })
    const na = { kind: 'test.integration.applicability', status: 'not-applicable', step: 'specification', artifact: 'a', artifacts: ['a', 'b'] }
    assert.deepEqual(cross([na]), cross([withoutArtifacts(na)]))
    assert.deepEqual(cross([na]), { patterns: ['*.test.mjs'] })

    const brief = (records) => {
      const wf = {
        id: 'change',
        steps: [
          { id: 'final-verification', capability: 'plain' },
          { id: 'ship', capability: 'plain', expect: [{ evidence: 'test.final.result', status: 'passed', from: 'final-verification' }] },
        ],
      }
      const b = buildStepBriefing({ workflow: wf, stepId: 'ship', capabilities: new Map([['plain', {}]]), profiles: [], evidence: records })
      return stepMod.renderStepBriefing({ ...b, currentTree: 'abc' })
    }
    const shown = brief([multi])
    assert.equal(shown, brief([plainRecord]))
    assert.match(shown, /✓ 있다 — 통과/)
  })

  test('multi-artifact U16 역할 문서 원본: 테스트 실행 역할에 R1 – R4, 구현 역할에 R5 · R6이 있다', () => {
    const runner = doc('../../capabilities/test-execution/agents/test-runner.md')
    const impl = doc('../../capabilities/implementation/agents/implementation.md')
    for (const sentence of [
      '원본은 돌린 명령마다 따로 나옵니다(계층마다, 대상별 명령이면 대상마다). 증거 한 건에 그 원본을 모두 적습니다 — 기록 명령의 `--artifact`를 돌린 명령마다 한 번씩 줍니다.',
      '원본들을 가리키는 색인 파일을 따로 만들지 않습니다.',
      '증거 레코드의 `summary`에는 통과 · 실패 건수를 반드시 담습니다.',
      '건수는 원본 파일에 남은 러너의 요약에서 읽고, 읽지 못했으면 읽지 못했다고 적습니다.',
    ]) {
      assert.match(runner, execPhrase(sentence), sentence)
    }
    for (const sentence of ['증거 원본 파일의 이름은 호출된 단계의 id로 시작합니다.', '다른 단계가 쓰는 이름으로 짓지 않습니다.']) {
      assert.match(impl, execPhrase(sentence), sentence)
    }
    assert.doesNotMatch(impl, /\b(unit|ui|integration|e2e)-(red|green)\b/)
  })

  test('multi-artifact U17 TOOL_COMMANDS: record 명령의 사용법이 --artifact를 여럿 받는다고 적는다', () => {
    const record = TOOL_COMMANDS.find((c) => c.name === 'record')
    assert.match(String(record?.script), /\[--artifact <경로>\]\.\.\./)
  })
}

test('rerunArtifacts: 대상별 명령은 대상마다 한 건이고, 한 계층이어도 돌릴 명령이 둘이면 낸다', async () => {
  const { rerunArtifacts } = await import('../briefing/step.mjs')
  const targets = { layer: 'e2e', key: 'test.e2e', command: null, targets: [{ name: 'ios', command: 'a' }, { name: 'android', command: 'b' }] }
  assert.deepEqual(rerunArtifacts({ step: 'final-verification', runId: 'r1', rerun: [targets] }), [
    { layer: 'e2e', target: 'ios', path: '.harness/runs/r1/final-verification-e2e-ios.txt' },
    { layer: 'e2e', target: 'android', path: '.harness/runs/r1/final-verification-e2e-android.txt' },
  ])
  const unit = { layer: 'unit', key: 'test.unit', command: 'u' }
  assert.equal(rerunArtifacts({ step: 'final-verification', runId: 'r1', rerun: [unit] }), null)
  assert.deepEqual(
    rerunArtifacts({ step: 'final-verification', runId: 'r1', rerun: [unit, targets], existingArtifacts: ['final-verification-unit.txt'] }).map((r) => r.path),
    [null, '.harness/runs/r1/final-verification-e2e-ios.txt', '.harness/runs/r1/final-verification-e2e-android.txt'],
  )
})

// ---------------------------------------------------------------- 앞 단계를 다시 한 뒤의 낡은 증거 알림
{
  const { staleMarkOf, declaredKindsByStep, staleNoticeOf, renderStaleMark, renderStaleNotice, renderDeviationNotice } = await import('../briefing/step.mjs')
  const { loadCapabilities } = await import('../briefing/load.mjs')
  const { readFileSync } = await import('node:fs')

  const rec = (kind, status, step) => ({ kind, status, step })
  const ORDER = ['contract', 'build', 'tests', 'review', 'ship']
  const DECLARED = {
    contract: ['contract-diff', 'test.e2e.applicability', 'approval-record'],
    build: ['changed-files', 'contract-deviation'],
    tests: ['test.unit.result'],
    review: ['review-verdict'],
    ship: [],
  }
  const contractDiff = () => rec('contract-diff', 'recorded', 'contract')
  const changed = () => rec('changed-files', 'recorded', 'build')
  const unit = () => rec('test.unit.result', 'passed', 'tests')
  const verdict = () => rec('review-verdict', 'passed', 'review')
  const approval = () => rec('approval-record', 'granted', 'contract')
  const mark = (evidence, found, extra = {}) => staleMarkOf({ order: ORDER, declared: DECLARED, evidence, found, ...extra })
  const BUILD_MARK = { step: 'tests', redone: ['build'] }

  const MARK_LINE = (redone, step) =>
    `⚠ 이 증거 뒤에 앞 단계가 다시 기록됐다 (${redone}) — 그 다시 하기 전의 것이라 무효일 수 있다. ${step} 단계를 다시 돌려 새로 적으면 이 줄이 사라진다 (ADR-0080)`
  const RULE_LINE = '  다시 실행한 단계의 산출에 의존하는 하류 증거는 무효다 — 의존하지 않는 계층까지 다시 돌리지 않는다 (operations.md §1.4.1)'
  const JUDGE_LINE = '  판정 단계다 — 이 묶음을 판정 역할에게 그대로 넘긴다'
  const STALE_TITLE = '다시 돌려야 할 수 있는 단계'
  const occurrences = (text, part) => text.split(part).length - 1

  test('staleMarkOf: 조건을 채운 기록 뒤에 앞 단계가 자기 증거를 다시 적었으면 그 단계를 낸다 (U1)', () => {
    const found = unit()
    assert.deepEqual(mark([changed(), found, changed()], found), BUILD_MARK)
  })

  test('staleMarkOf: 다시 기록된 단계는 파일 순서가 아니라 흐름 순서로 한 번씩만 든다 (U2)', () => {
    const found = unit()
    assert.deepEqual(mark([contractDiff(), changed(), found, changed(), contractDiff()], found), { step: 'tests', redone: ['contract', 'build'] })
    assert.deepEqual(mark([changed(), found, changed(), changed(), changed()], found), BUILD_MARK)
  })

  test('staleMarkOf: 같은 단계가 다시 적은 것은 낡음이 아니다 (U3)', () => {
    const first = unit()
    const second = unit()
    assert.equal(mark([first, second], second), null)
    assert.equal(mark([first, second], first), null)
  })

  test('staleMarkOf: 조건을 채운 기록이 다시 하기보다 뒤면 낡음이 아니고 넘긴 기록을 본다 (U4)', () => {
    const found = unit()
    assert.equal(mark([changed(), changed(), found], found), null)
    const old = unit()
    const fresh = unit()
    const evidence = [changed(), old, changed(), fresh]
    assert.equal(mark(evidence, fresh), null)
    assert.deepEqual(mark(evidence, old), BUILD_MARK)
  })

  test('staleMarkOf: 다시 적은 것이 approval-record뿐이면 낡음이 아니다 (U5)', () => {
    const found = unit()
    assert.equal(mark([approval(), found, approval()], found), null)
    assert.deepEqual(mark([contractDiff(), approval(), found, approval(), contractDiff()], found), { step: 'tests', redone: ['contract'] })
  })

  test('staleMarkOf: 그 단계가 선언한 증거만 센다 (U6)', () => {
    const found = unit()
    const findings = () => rec('review-findings', 'recorded', 'build')
    assert.equal(mark([findings(), found, findings()], found), null)
    const evidence = [changed(), found, changed()]
    assert.equal(mark(evidence, found, { declared: { ...DECLARED, build: undefined } }), null)
    assert.equal(mark(evidence, found, { declared: { ...DECLARED, build: 'changed-files' } }), null)
    assert.equal(mark(evidence, found, { declared: {} }), null)
  })

  test('staleMarkOf: 처음 적은 기록은 다시 한 것이 아니고 앞 기록이 조건을 채운 기록 뒤에 있어도 된다 (U7)', () => {
    const found = unit()
    assert.equal(mark([found, changed()], found), null)
    assert.deepEqual(mark([found, changed(), changed()], found), BUILD_MARK)
    const deviation = rec('contract-deviation', 'recorded', 'build')
    assert.equal(mark([deviation, found, changed()], found), null)
  })

  test('staleMarkOf: 같은 값으로 다시 적은 정정도 다른 값으로 다시 적은 정정도 낡음이다 (U8)', () => {
    const found = unit()
    const na = () => rec('test.e2e.applicability', 'not-applicable', 'contract')
    const expected = { step: 'tests', redone: ['contract'] }
    assert.deepEqual(mark([na(), found, na()], found), expected)
    assert.deepEqual(mark([na(), found, rec('test.e2e.applicability', 'applicable', 'contract')], found), expected)
  })

  test('staleMarkOf: 뒤 단계가 적은 것은 낡음이 아니다 (U9)', () => {
    const found = unit()
    assert.equal(mark([found, verdict(), verdict()], found), null)
  })

  test('staleMarkOf: 자리를 모르는 기록은 세지 않고 사본은 찾지 못하며 같은 객체가 둘이면 뒤 자리다 (U10)', () => {
    const found = unit()
    const noStep = { kind: 'test.unit.result', status: 'passed' }
    assert.equal(mark([changed(), noStep, changed()], noStep), null)
    const ghost = rec('test.unit.result', 'passed', 'ghost')
    assert.equal(mark([changed(), ghost, changed()], ghost, { declared: { ...DECLARED, ghost: ['test.unit.result'] } }), null)
    const unknownRedo = () => rec('changed-files', 'recorded', 'ghost')
    assert.equal(mark([unknownRedo(), found, unknownRedo()], found, { declared: { ...DECLARED, ghost: ['changed-files'] } }), null)
    assert.equal(mark([changed(), found, changed()], { ...found }), null)
    assert.equal(mark([changed(), found, changed(), found], found), null)
  })

  test('staleMarkOf: 입력이 모자라거나 모양이 틀리면 null이고 던지지 않는다 (U11)', () => {
    const found = unit()
    const evidence = [changed(), found, changed()]
    assert.equal(staleMarkOf({ order: 'build', declared: DECLARED, evidence, found }), null)
    assert.equal(staleMarkOf({ order: ORDER, declared: null, evidence, found }), null)
    assert.equal(staleMarkOf({ order: ORDER, declared: DECLARED, evidence: 'x', found }), null)
    assert.equal(staleMarkOf({ order: ORDER, declared: DECLARED, evidence, found: null }), null)
    assert.equal(staleMarkOf({}), null)
    assert.equal(staleMarkOf(), null)
  })

  const caps = new Map([
    ['cap1', { evidence: [{ kind: 'k-cap' }], variants: { v1: { evidence: [{ kind: 'k-variant' }] } } }],
    ['cap2', { evidence: [null, { required: true }, { kind: '' }, { kind: 'approval-record' }, { kind: 'x' }] }],
  ])
  const declaredFlow = {
    id: 'flow-d',
    steps: [
      { id: 'a', capability: 'cap1', variant: 'v1' },
      { id: 'b', capability: 'cap1', variant: 'other' },
      { id: 'c', capability: 'none' },
      { id: 'd', capability: 'cap2' },
    ],
  }
  const declaredProfiles = [
    {
      id: 'p',
      workflowExtensions: [
        {
          workflow: '*',
          insert: [
            { id: 'ins', anchorCapability: 'cap1', mode: 'before', evidence: [{ kind: 'review-findings' }, null, { kind: 'y' }] },
            { id: 'a', anchorCapability: 'cap1', mode: 'after', evidence: [{ kind: 'shadow' }] },
          ],
        },
      ],
    },
  ]

  test('declaredKindsByStep: 변형의 증거가 먼저고 없으면 capability의 것이며 kind 없는 항목은 건너뛰고 approval-record는 든다 (U12)', () => {
    assert.deepEqual(declaredKindsByStep(declaredFlow, caps, declaredProfiles), {
      a: ['k-variant'],
      b: ['k-cap'],
      c: [],
      d: ['approval-record', 'x'],
      ins: ['review-findings', 'y'],
    })
  })

  test('declaredKindsByStep: 프로파일이 없으면 끼운 단계가 없고 같은 id면 워크플로의 것이다 (U12)', () => {
    assert.deepEqual(declaredKindsByStep(declaredFlow, caps, undefined), { a: ['k-variant'], b: ['k-cap'], c: [], d: ['approval-record', 'x'] })
    assert.deepEqual(declaredKindsByStep(declaredFlow, caps, declaredProfiles).a, ['k-variant'])
  })

  test('declaredKindsByStep: 워크플로가 없거나 steps가 배열이 아니면 빈 객체다 (U12)', () => {
    assert.deepEqual(declaredKindsByStep(undefined, caps, undefined), {})
    assert.deepEqual(declaredKindsByStep({ id: 'f', steps: 'x' }, caps, declaredProfiles), {})
  })

  test('declaredKindsByStep: 실제 change 흐름과 capability가 단계마다 선언한 증거를 담는다 (U13)', () => {
    const change = parseYaml(readFileSync(new URL('../../workflows/change.yaml', import.meta.url), 'utf8'))
    const declared = declaredKindsByStep(change, loadCapabilities(), [])
    const has = (step, kinds) => {
      assert.ok(Array.isArray(declared[step]), `${step}의 선언이 없다`)
      for (const kind of kinds) assert.ok(declared[step].includes(kind), `${step}: ${kind}`)
    }
    has('specification', [
      'changed-files',
      'contract-diff',
      'documentation-impact',
      'test.ui.applicability',
      'test.integration.applicability',
      'test.e2e.applicability',
      'approval-record',
    ])
    has('logic', ['changed-files', 'contract-deviation'])
    has('unit-green', ['test.unit.result'])
  })

  const noticeInput = (extra) => ({ order: ORDER, declared: DECLARED, capability: 'plain', ...extra })

  test('staleNoticeOf: 성립한 조건마다 표시를 담고 성립하지 않은 묶음은 전부 null이며 rerun은 흐름 순서로 한 번씩이다 (U14)', () => {
    const t = unit()
    const v = verdict()
    const c2 = contractDiff()
    const evidence = [contractDiff(), changed(), t, v, changed(), c2]
    const markT = { step: 'tests', redone: ['contract', 'build'] }
    const markV = { step: 'review', redone: ['contract', 'build'] }
    assert.deepEqual(
      staleNoticeOf(
        noticeInput({
          evidence,
          matches: [{ found: v }, { found: c2 }, { found: null }],
          anyOfMatches: [[{ found: t }, { found: v }], [{ found: t }, {}], []],
          capability: 'review',
        }),
      ),
      { expects: [markV, null, null], anyOf: [[markT, markV], [null, null], []], rerun: ['tests', 'review'], judge: true },
    )
  })

  test('staleNoticeOf: 같은 단계의 증거가 두 조건에 걸려도 rerun에는 한 번이고 review가 아니면 judge가 거짓이다 (U14)', () => {
    const t = unit()
    const evidence = [changed(), t, changed()]
    const input = { evidence, matches: [{ found: t }], anyOfMatches: [[{ found: t }]] }
    const expected = { expects: [BUILD_MARK], anyOf: [[BUILD_MARK]], rerun: ['tests'], judge: false }
    assert.deepEqual(staleNoticeOf(noticeInput(input)), expected)
    assert.deepEqual(staleNoticeOf(noticeInput({ ...input, capability: undefined })), expected)
    assert.deepEqual(staleNoticeOf(noticeInput({ ...input, capability: 'review' })), { ...expected, judge: true })
  })

  test('staleNoticeOf: 성립하지 않은 묶음의 채워진 조건이 낡았어도 표시는 없고 matches가 배열이 아니면 expects는 빈 배열이다 (U14)', () => {
    const t = unit()
    const evidence = [changed(), t, changed()]
    assert.equal(staleNoticeOf(noticeInput({ evidence, matches: [], anyOfMatches: [[{ found: t }, {}]] })), null)
    assert.deepEqual(staleNoticeOf(noticeInput({ evidence, matches: null, anyOfMatches: [[{ found: t }]] })), {
      expects: [],
      anyOf: [[BUILD_MARK]],
      rerun: ['tests'],
      judge: false,
    })
  })

  test('staleNoticeOf: 낡은 것이 없거나 증거를 대조하지 않았으면 null이고 던지지 않는다 (U15)', () => {
    const t = unit()
    assert.equal(staleNoticeOf(noticeInput({ evidence: [changed(), changed(), t], matches: [{ found: t }], anyOfMatches: [[{ found: t }]] })), null)
    const stale = [changed(), t, changed()]
    assert.equal(staleNoticeOf(noticeInput({ evidence: null, matches: [{ found: t }], anyOfMatches: [] })), null)
    assert.equal(staleNoticeOf(noticeInput({ evidence: stale, matches: null, anyOfMatches: null })), null)
    assert.equal(staleNoticeOf({}), null)
    assert.equal(staleNoticeOf(), null)
  })

  test('renderStaleMark: 한 줄의 글자가 계약과 같고 단계가 여럿이면 가운뎃점으로 잇고 없으면 빈 문자열이다 (U16)', () => {
    assert.equal(renderStaleMark(BUILD_MARK), MARK_LINE('build', 'tests'))
    assert.equal(renderStaleMark({ step: 'review', redone: ['contract', 'build'] }), MARK_LINE('contract · build', 'review'))
    assert.equal(renderStaleMark(null), '')
    assert.equal(renderStaleMark(undefined), '')
    assert.equal(renderStaleMark(), '')
  })

  test('renderStaleNotice: 판정이 아니면 줄 넷이고 판정이면 판정 줄이 맨 끝에 하나 더 있다 (U17)', () => {
    const base = ['', `${STALE_TITLE}  (2개)`, '  tests · review', RULE_LINE]
    assert.deepEqual(renderStaleNotice({ rerun: ['tests', 'review'], judge: false }), base)
    assert.deepEqual(renderStaleNotice({ rerun: ['tests', 'review'], judge: true }), [...base, JUDGE_LINE])
  })

  test('renderStaleNotice: 판정 줄이 계약 이탈 묶음의 판정 줄과 글자가 같다 (U17)', () => {
    const deviation = renderDeviationNotice(
      { records: [{ step: 'build', summary: 's', artifact: 'a.md' }], approval: 'granted', judge: true, recordStep: 'contract' },
      'flow-x',
    )
    const stale = renderStaleNotice({ rerun: ['tests'], judge: true })
    assert.equal(stale.at(-1), JUDGE_LINE)
    assert.equal(stale.at(-1), deviation.at(-1))
  })

  test('renderStaleNotice: 묶음이 없으면 빈 배열이다 (U17)', () => {
    assert.deepEqual(renderStaleNotice(null), [])
    assert.deepEqual(renderStaleNotice(undefined), [])
    assert.deepEqual(renderStaleNotice(), [])
  })

  const flow = {
    id: 'flow-s',
    steps: [
      { id: 'contract', capability: 'spec' },
      { id: 'build', capability: 'builder' },
      { id: 'tests', capability: 'tester', expect: [{ evidence: 'changed-files', status: 'recorded', from: 'build' }] },
      {
        id: 'gate',
        capability: 'plain',
        expectAnyOf: [
          { conditions: [{ evidence: 'test.unit.result', status: 'passed', from: 'tests' }] },
          { conditions: [{ evidence: 'test.e2e.applicability', status: 'not-applicable', from: 'contract' }] },
        ],
      },
      { id: 'review', capability: 'review', expect: [{ evidence: 'test.unit.result', status: 'passed', from: 'tests' }] },
      { id: 'ship', capability: 'plain' },
    ],
  }
  const flowCaps = new Map([
    ['spec', { evidence: [{ kind: 'contract-diff' }, { kind: 'test.e2e.applicability' }, { kind: 'approval-record' }] }],
    ['builder', { evidence: [{ kind: 'changed-files' }, { kind: 'contract-deviation' }] }],
    ['tester', { evidence: [{ kind: 'test.unit.result' }, { kind: 'review-findings' }] }],
    ['review', { evidence: [{ kind: 'review-verdict' }] }],
    ['plain', { evidence: [] }],
  ])
  const briefOf = (stepId, evidence, profiles, workflow = flow) =>
    buildStepBriefing({ workflow, stepId, capabilities: flowCaps, profiles, evidence })
  const ADDED = '          '

  test('buildStepBriefing: 앞 단계를 다시 한 뒤의 증거로 성립한 조건이 있으면 staleNotice를 싣고 판정 단계만 judge가 참이다 (U18)', () => {
    const evidence = [changed(), unit(), changed()]
    assert.deepEqual(briefOf('review', evidence).staleNotice, { expects: [BUILD_MARK], anyOf: [], rerun: ['tests'], judge: true })
    assert.deepEqual(briefOf('gate', evidence).staleNotice, { expects: [], anyOf: [[BUILD_MARK], [null]], rerun: ['tests'], judge: false })
  })

  test('buildStepBriefing: 증거를 넘기지 않았거나 낡은 것이 없으면 staleNotice 키가 없다 (U19)', () => {
    assert.equal('staleNotice' in briefOf('review', undefined), false)
    assert.equal('staleNotice' in briefOf('review', [changed(), unit()]), false)
    assert.equal('staleNotice' in briefOf('review', [changed(), changed(), unit()]), false)
    assert.equal('staleNotice' in briefOf('review', [changed(), unit(), changed(), unit()]), false)
    assert.equal('staleNotice' in briefOf('tests', [changed(), unit(), changed()]), false)
  })

  test('renderStepBriefing: staleNotice의 묶음과 조건 아래의 한 줄을 빼면 키를 뺀 브리핑의 출력과 바이트로 같다 (U20)', () => {
    const b = briefOf('review', [changed(), unit(), changed()])
    assert.ok(b.staleNotice)
    const { staleNotice, ...rest } = b
    const withKey = renderStepBriefing(b)
    const block = `\n${renderStaleNotice(staleNotice).join('\n')}`
    const line = `\n${ADDED}${renderStaleMark(staleNotice.expects[0])}`
    assert.equal(occurrences(withKey, block), 1)
    assert.equal(occurrences(withKey, line), 1)
    assert.equal(withKey.replace(block, '').replace(line, ''), renderStepBriefing(rest))
  })

  test('renderStepBriefing: 낡은 것이 없는 증거의 출력에는 새 글자가 없다 (U20)', () => {
    const shown = renderStepBriefing(briefOf('review', [changed(), changed(), unit()]))
    assert.equal(typeof shown, 'string')
    assert.notEqual(shown, '')
    assert.doesNotMatch(shown, /다시 기록됐다/)
    assert.doesNotMatch(shown, /다시 돌려야 할 수 있는 단계/)
  })

  test('renderStepBriefing: 조건 아래의 한 줄이 「✓ 있다」 바로 다음 줄이고 묶음은 먼저 있어야 하는 것 앞에 빈 줄과 함께 있다 (U21)', () => {
    const lines = renderStepBriefing(briefOf('review', [changed(), unit(), changed()])).split('\n')
    const found = lines.findIndex((l) => l.startsWith(`${ADDED}✓ 있다`))
    assert.ok(found >= 0)
    assert.equal(lines[found + 1], `${ADDED}${renderStaleMark(BUILD_MARK)}`)
    const title = lines.findIndex((l) => l.startsWith(`${STALE_TITLE}  (`))
    assert.ok(title > 0)
    assert.equal(lines[title - 1], '')
    assert.ok(lines.indexOf('먼저 있어야 하는 것') > title)
  })

  test('renderStepBriefing: expectAnyOf의 성립한 묶음 줄 바로 다음 줄에 kind와 함께 한 줄이 있다 (U21)', () => {
    const lines = renderStepBriefing(briefOf('gate', [changed(), unit(), changed()])).split('\n')
    const group = lines.findIndex((l) => l.endsWith('✓'))
    assert.ok(group >= 0)
    assert.equal(lines[group + 1], `            test.unit.result — ${renderStaleMark(BUILD_MARK)}`)
  })

  const change = parseYaml(readFileSync(new URL('../../workflows/change.yaml', import.meta.url), 'utf8'))
  const realCapabilities = loadCapabilities()
  const logicDone = () => rec('changed-files', 'recorded', 'logic')
  const unitGreen = () => rec('test.unit.result', 'passed', 'unit-green')
  const finalResult = (tree) => ({ ...rec('test.final.result', 'passed', 'final-verification'), ...(tree ? { tree } : {}), summary: '최종 통과' })
  const realBrief = (stepId, evidence) => buildStepBriefing({ workflow: change, stepId, capabilities: realCapabilities, evidence })
  const LOGIC_MARK = (step) => ({ step, redone: ['logic'] })

  test('renderStepBriefing: 트리 대조 줄과 낡음 줄이 둘 다 해당하면 트리 줄이 먼저 연달아 나온다 (U22)', () => {
    const GROUP = '            '
    const lineAfter = (tree, currentTree) => {
      const b = realBrief('review', [logicDone(), unitGreen(), finalResult(tree), logicDone()])
      assert.ok(b.staleNotice)
      const lines = renderStepBriefing({ ...b, currentTree }).split('\n')
      const at = lines.findIndex(
        (l) => l.endsWith('✓') && l.includes('test.unit.result = passed') && l.includes('test.final.result = passed'),
      )
      assert.ok(at >= 0)
      return [lines[at + 1], lines[at + 2], lines[at + 3]]
    }
    const unitStale = `${GROUP}test.unit.result — ${renderStaleMark(LOGIC_MARK('unit-green'))}`
    const finalStale = `${GROUP}test.final.result — ${renderStaleMark(LOGIC_MARK('final-verification'))}`
    const [different, afterDifferent, lastDifferent] = lineAfter('aaaa', 'bbbb')
    assert.ok(different?.startsWith(`${GROUP}test.final.result — ⚠ 지금 작업 트리와 다른 트리에서 나왔다`))
    assert.equal(afterDifferent, unitStale)
    assert.equal(lastDifferent, finalStale)
    assert.deepEqual(lineAfter('aaaa', 'aaaa'), [`${GROUP}test.final.result — ✓ 지금 작업 트리에서 나온 것이다`, unitStale, finalStale])
    assert.deepEqual(lineAfter(undefined, 'aaaa'), [
      `${GROUP}test.final.result — ⚠ tree가 없다 — 어느 트리의 것인지 대조할 수 없다`,
      unitStale,
      finalStale,
    ])
  })

  const pack = (mode) => [
    {
      id: 'p',
      workflowExtensions: [{ workflow: '*', insert: [{ id: 'audit', runner: 'auditor', mode, anchorCapability: 'tester', evidence: [{ kind: 'review-findings', required: true }] }] }],
    },
  ]
  const findings = () => rec('review-findings', 'recorded', 'audit')

  test('buildStepBriefing: 팩이 끼운 단계의 앞뒤는 끼운 자리를 따른다 (U23)', () => {
    const evidence = [findings(), unit(), findings()]
    assert.deepEqual(briefOf('review', evidence, pack('before')).staleNotice, {
      expects: [{ step: 'tests', redone: ['audit'] }],
      anyOf: [],
      rerun: ['tests'],
      judge: true,
    })
    assert.equal('staleNotice' in briefOf('review', evidence, pack('after')), false)
    assert.equal('staleNotice' in briefOf('review', evidence), false)
  })

  test('buildStepBriefing: 끼운 단계의 안내도 앵커의 조건이 낡았으면 staleNotice를 싣고 judge가 거짓이다 (U23)', () => {
    const b = briefOf('audit', [contractDiff(), changed(), contractDiff()], pack('before'))
    assert.ok(b)
    assert.deepEqual(b.staleNotice, { expects: [{ step: 'build', redone: ['contract'] }], anyOf: [], rerun: ['build'], judge: false })
  })

  test('buildStepBriefing: 실제 change 흐름에서 판정 단계와 anyOf 단계가 낡은 증거를 말하고 다른 단계에는 키가 없다 (U24)', () => {
    const evidence = [logicDone(), unitGreen(), finalResult(), logicDone()]
    assert.deepEqual(realBrief('review', evidence).staleNotice, {
      expects: [],
      anyOf: [[LOGIC_MARK('unit-green'), LOGIC_MARK('final-verification')], [null, null], [null, null], [null, null], [null, null, null], [null, null, null]],
      rerun: ['unit-green', 'final-verification'],
      judge: true,
    })
    assert.deepEqual(realBrief('ui-scaffold', evidence).staleNotice?.anyOf?.[0]?.[0], LOGIC_MARK('unit-green'))
    for (const id of ['unit-green', 'logic', 'specification']) {
      assert.equal('staleNotice' in realBrief(id, evidence), false, id)
    }
  })

  test('renderStepBriefing: 승인 · 계약 이탈 · 낡음 묶음의 제목이 각각 한 번씩 이 순서로 나온다 (U24)', () => {
    const evidence = [
      rec('test.integration.applicability', 'not-applicable', 'specification'),
      rec('test.e2e.applicability', 'not-applicable', 'specification'),
      logicDone(),
      unitGreen(),
      finalResult(),
      { kind: 'contract-deviation', status: 'recorded', step: 'logic', summary: '모양을 바꿈', artifact: 'dev.md' },
      logicDone(),
    ]
    const shown = renderStepBriefing(realBrief('review', evidence))
    const titles = ['해당 없음 판정의 승인  (', '계약 이탈 기록  (', `${STALE_TITLE}  (`]
    for (const title of titles) assert.equal(occurrences(shown, title), 1, title)
    const at = titles.map((title) => shown.indexOf(title))
    assert.deepEqual(at, [...at].sort((a, b) => a - b))
  })
}

// ---------------------------------------------------------------- E2E 해당 없음 승인의 면제 (ADR-0081)
{
  const {
    exemptPathsOf,
    exemptionTarget,
    findExemption,
    exemptLine,
    refusalLine,
    renderExemptionNotice,
  } = await import('../briefing/exemption.mjs')
  const { headFacts } = await import('../briefing/tree.mjs')
  const { applicabilityRecordNotice } = await import('../briefing/record.mjs')
  const { applicabilityJudgeStep } = await import('../briefing/step.mjs')
  const { loadCapabilities } = await import('../briefing/load.mjs')
  const { readFileSync, readdirSync } = await import('node:fs')
  const { fileURLToPath } = await import('node:url')

  const ROOT = fileURLToPath(new URL('../../', import.meta.url))
  const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8')
  const fold = (text) => text.replace(/\s+/g, ' ')

  const PROFILE = '.agent-harness/profile.yaml'
  const PATTERNS = ['docs/**', 'README.md']
  const repoProfile = (paths = PATTERNS) => ({ id: 'repo', kind: 'repository', namespace: 'x', e2eExemptPaths: paths })
  const domainProfile = (paths = PATTERNS) => ({ id: 'pack', kind: 'domain', namespace: 'x', e2eExemptPaths: paths })
  const record = (kind, status, step = 'specification') => ({ kind, status, step })
  const notApplicable = (layer, step) => record(`test.${layer}.applicability`, 'not-applicable', step)
  const applicable = (layer, step) => record(`test.${layer}.applicability`, 'applicable', step)
  const approved = (step) => record('approval-record', 'granted', step)

  // findExemption이 면제를 내는 입력. 각 경우는 여기서 하나만 바꾼다.
  const exemptInput = (extra = {}) => ({
    patterns: PATTERNS,
    profileFiles: [PROFILE],
    changes: { files: ['docs/a.md', 'README.md'] },
    head: { topLevel: true, committed: [PROFILE] },
    ...extra,
  })
  const EXEMPT = { exempt: true, count: 2, patterns: PATTERNS, profileFiles: [PROFILE] }

  const EXEMPT_LINE = (count) => `✓ 사람의 승인을 요구하지 않는다 — 바뀐 파일 ${count}개가 전부 프로파일이 선언한 경로 안이다 (ADR-0081)`
  const REFUSAL = (why) => `e2e 계층의 승인을 면제하지 않았다 — ${why} (ADR-0081)`
  const NOTICE_TITLE = '해당 없음 승인 면제  (e2e 계층)'
  const NOTICE_BASIS = '  작업 트리와 HEAD를 견준 것이다 — 선언 밖의 파일이나 프로파일을 고치면 승인이 필요해지고, 이미 커밋된 변경은 보지 못한다'
  const NOTICE_JUDGE = '  판정 단계다 — 이 묶음을 판정 역할에게 그대로 넘긴다'
  const noticeLines = (count, patterns, profileFiles, judge) => [
    '',
    NOTICE_TITLE,
    `  ${EXEMPT_LINE(count)}`,
    `  선언  e2eExemptPaths: ${patterns.join(' · ')}   ←  ${profileFiles.join(' · ')}`,
    NOTICE_BASIS,
    ...(judge ? [NOTICE_JUDGE] : []),
  ]
  const APPROVAL_TITLE = (layers) => `해당 없음 판정의 승인  (${layers.join(' · ')} 계층)`
  const APPROVAL_WARN = (layers) => `  ⚠ 사람의 승인 기록이 없다 — ${layers.join(' · ')} 계층의 해당 없음은 approval-record = granted가 있어야 판정을 통과한다`
  const APPROVAL_GRANTED = '  ✓ 사람의 승인 기록이 있다 (approval-record = granted)'
  const PASS_LINES = [
    '넘어간다 — 이 단계는 하지 않는다',
    '  e2e 계층이 이 변경에 해당 없다고 판정됐다 (ADR-0038)',
    '  역할을 부르지 않고 증거도 남기지 않는다. 다음 단계로 간다.',
  ]
  const PASS_WARN = '  ⚠ 사람의 승인 기록이 없다 — 이 계층의 해당 없음은 approval-record = granted가 있어야 판정을 통과한다'

  // ---- exemptPathsOf · exemptionTarget

  test('U1 exemptPathsOf: repository 문서의 선언을 모으고 같은 값은 처음 것만 순서대로 남긴다', () => {
    assert.deepEqual(
      exemptPathsOf([
        { kind: 'repository', e2eExemptPaths: ['a/**', 'b', 'a/**', '', 3, null] },
        { kind: 'domain', e2eExemptPaths: ['c'] },
        { kind: 'repository', e2eExemptPaths: 'd' },
        { kind: 'repository', e2eExemptPaths: ['b', 'e'] },
      ]),
      ['a/**', 'b', 'e'],
    )
  })

  test('U1 exemptPathsOf: 선언이 없거나 모양이 틀리면 빈 배열이고 던지지 않는다', () => {
    assert.deepEqual(exemptPathsOf([{ kind: 'repository' }]), [])
    assert.deepEqual(exemptPathsOf([domainProfile()]), [])
    assert.deepEqual(exemptPathsOf([{ kind: 'repository', e2eExemptPaths: {} }]), [])
    assert.deepEqual(exemptPathsOf([{ e2eExemptPaths: ['a'] }]), [])
    assert.deepEqual(exemptPathsOf([]), [])
    assert.deepEqual(exemptPathsOf([null, 'x', 3]), [])
    assert.deepEqual(exemptPathsOf(null), [])
    assert.deepEqual(exemptPathsOf(undefined), [])
    assert.deepEqual(exemptPathsOf('x'), [])
    assert.deepEqual(exemptPathsOf(), [])
  })

  test('U2 exemptionTarget: 마지막 E2E 판정이 not-applicable이고 선언이 있으면 patterns다', () => {
    assert.deepEqual(exemptionTarget({ profiles: [repoProfile()], evidence: [notApplicable('e2e')] }), { patterns: PATTERNS })
    assert.deepEqual(
      exemptionTarget({ profiles: [domainProfile(['z']), repoProfile()], evidence: [notApplicable('e2e')] }),
      { patterns: PATTERNS },
    )
    // 마지막 레코드가 이긴다. 레코드의 단계는 보지 않는다.
    assert.deepEqual(
      exemptionTarget({ profiles: [repoProfile()], evidence: [applicable('e2e', 'specification'), notApplicable('e2e', 'elsewhere')] }),
      { patterns: PATTERNS },
    )
  })

  test('U2 exemptionTarget: 조건 하나라도 아니면 null이고 던지지 않는다', () => {
    const ok = { profiles: [repoProfile()], evidence: [notApplicable('e2e')] }
    assert.equal(exemptionTarget({ ...ok, evidence: [applicable('e2e')] }), null, 'applicable')
    assert.equal(exemptionTarget({ ...ok, evidence: [notApplicable('e2e', 'specification'), applicable('e2e', 'elsewhere')] }), null, '마지막이 applicable')
    assert.equal(exemptionTarget({ ...ok, evidence: [notApplicable('integration'), notApplicable('ui')] }), null, 'E2E 레코드 없음')
    assert.equal(exemptionTarget({ ...ok, evidence: [] }), null, '빈 증거')
    assert.equal(exemptionTarget({ ...ok, evidence: undefined }), null, '증거 없음')
    assert.equal(exemptionTarget({ ...ok, evidence: null }), null, '증거 null')
    assert.equal(exemptionTarget({ ...ok, profiles: [{ id: 'repo', kind: 'repository' }] }), null, '선언 없음')
    assert.equal(exemptionTarget({ ...ok, profiles: [repoProfile([])] }), null, '빈 선언')
    assert.equal(exemptionTarget({ ...ok, profiles: [domainProfile()] }), null, 'domain 문서에만 선언')
    assert.equal(exemptionTarget({ ...ok, profiles: undefined }), null, '프로파일 없음')
    assert.equal(exemptionTarget({}), null)
    assert.equal(exemptionTarget(null), null)
    assert.equal(exemptionTarget(), null)
  })

  // ---- findExemption

  test('U3 findExemption: 변경이 전부 패턴 안이고 프로파일이 HEAD에 있고 바뀌지 않았으면 면제다', () => {
    assert.deepEqual(findExemption(exemptInput()), EXEMPT)
    // count는 중복을 뺀 변경 파일 수다.
    assert.deepEqual(
      findExemption(exemptInput({ changes: { files: ['docs/a.md', 'docs/a.md', 'README.md', 'docs/b/c.md'] } })),
      { ...EXEMPT, count: 3 },
    )
  })

  const refusalCases = [
    ['2 changes-error', { changes: { error: '작업 트리를 못 읽었다\n둘째 줄' } }, { reason: 'changes-error', detail: '작업 트리를 못 읽었다' }],
    ['3 head 없음', { head: undefined }, { reason: 'head-error', detail: '확인하지 않았다' }],
    ['3 head-error', { head: { error: 'HEAD가 없다\n둘째 줄' } }, { reason: 'head-error', detail: 'HEAD가 없다' }],
    ['4 not-top-level', { head: { topLevel: false, committed: [PROFILE] } }, { reason: 'not-top-level' }],
    ['5 profileFiles 없음', { profileFiles: undefined }, { reason: 'no-profile-file' }],
    ['5 profileFiles 빈 배열', { profileFiles: [] }, { reason: 'no-profile-file' }],
    ['5 profileFiles 빈 값뿐', { profileFiles: ['', 3, null] }, { reason: 'no-profile-file' }],
    ['6 ..', { profileFiles: ['..'] }, { reason: 'profile-outside', detail: '..' }],
    ['6 ../', { profileFiles: [PROFILE, '../other/profile.yaml', '/abs/p.yaml'] }, { reason: 'profile-outside', detail: '../other/profile.yaml' }],
    ['6 절대 경로', { profileFiles: ['/abs/p.yaml'] }, { reason: 'profile-outside', detail: '/abs/p.yaml' }],
    ['6 드라이브 문자', { profileFiles: ['C:\\repo\\p.yaml'] }, { reason: 'profile-outside', detail: 'C:\\repo\\p.yaml' }],
    ['7 profile-uncommitted', { profileFiles: [PROFILE, 'local.yaml'] }, { reason: 'profile-uncommitted', detail: 'local.yaml' }],
    ['7 HEAD가 비었다', { head: { topLevel: true, committed: [] } }, { reason: 'profile-uncommitted', detail: PROFILE }],
    ['8 profile-changed', { changes: { files: ['docs/a.md', PROFILE] } }, { reason: 'profile-changed', detail: PROFILE }],
    ['9 no-changes', { changes: { files: [] } }, { reason: 'no-changes' }],
    [
      '10 outside-files',
      { changes: { files: ['docs/a.md', 'src/z.js', 'src/b.js', 'src/b.js', 'README.md'] } },
      { reason: 'outside-files', files: ['src/b.js', 'src/z.js'] },
    ],
  ]

  test('U4 findExemption: 표의 2 – 10행이 각각 그 까닭과 detail · files를 낸다', () => {
    for (const [label, change, expected] of refusalCases) {
      const finding = findExemption(exemptInput(change))
      assert.equal(finding?.exempt, false, label)
      assert.equal(finding?.reason, expected.reason, label)
      if ('detail' in expected) assert.equal(finding?.detail, expected.detail, label)
      if ('files' in expected) assert.deepEqual(finding?.files, expected.files, label)
    }
  })

  test('U5 findExemption: 둘 이상이 걸리면 표에서 위에 있는 것이 난다', () => {
    const first = (change) => findExemption(exemptInput(change))?.reason
    assert.equal(first({ changes: { error: 'x' }, head: { error: 'y' } }), 'changes-error')
    assert.equal(first({ head: { error: 'y' }, profileFiles: ['../p.yaml'] }), 'head-error')
    assert.equal(first({ head: { topLevel: false, committed: [] }, profileFiles: [] }), 'not-top-level')
    assert.equal(first({ profileFiles: ['../p.yaml', 'local.yaml'] }), 'profile-outside')
    assert.equal(first({ profileFiles: ['local.yaml'], changes: { files: ['local.yaml'] } }), 'profile-uncommitted')
    assert.equal(first({ changes: { files: [PROFILE, 'src/x.js'] } }), 'profile-changed')
  })

  test('U6 findExemption: 대상이 없거나 changes가 없으면 null이고 모양이 틀린 입력에 던지지 않는다', () => {
    assert.equal(findExemption(undefined), null)
    assert.equal(findExemption(null), null)
    assert.equal(findExemption(), null)
    assert.equal(findExemption({ patterns: PATTERNS }), null)
    assert.equal(findExemption({ ...exemptInput(), changes: undefined }), null)
    for (const bad of [
      'x',
      3,
      [],
      { patterns: 'x', changes: { files: ['a'] } },
      { patterns: PATTERNS, changes: 'x' },
      { patterns: PATTERNS, changes: { files: 'x' }, head: { topLevel: true, committed: 'x' }, profileFiles: PROFILE },
      { patterns: null, changes: { files: [null, 3] }, head: null, profileFiles: [PROFILE] },
    ]) {
      assert.doesNotThrow(() => findExemption(bad), JSON.stringify(bad))
    }
  })

  test('U7 findExemption: 패턴이 프로파일을 덮어도 프로파일이 바뀌었으면 profile-changed다', () => {
    for (const patterns of [['**'], ['.agent-harness/**'], [PROFILE]]) {
      const finding = findExemption(exemptInput({ patterns, changes: { files: [PROFILE] } }))
      assert.equal(finding?.exempt, false, patterns[0])
      assert.equal(finding?.reason, 'profile-changed', patterns[0])
      assert.equal(finding?.detail, PROFILE, patterns[0])
    }
  })

  test('U8 findExemption: 패턴은 경로 전체와 맞춘다 — docs/**와 최상위 README.md', () => {
    assert.deepEqual(findExemption(exemptInput({ changes: { files: ['docs/a/b.md'] } })), { ...EXEMPT, count: 1 })
    for (const file of ['docsx/a.md', 'tooling/README.md', 'newdir/x.js']) {
      const finding = findExemption(exemptInput({ changes: { files: [file] } }))
      assert.equal(finding?.exempt, false, file)
      assert.equal(finding?.reason, 'outside-files', file)
      assert.deepEqual(finding?.files, [file], file)
    }
  })

  // ---- 문구

  test('U9 exemptLine: 면제일 때만 C2의 글자이고 그 밖에는 빈 문자열이다', () => {
    assert.equal(exemptLine(EXEMPT), EXEMPT_LINE(2))
    assert.equal(exemptLine({ ...EXEMPT, count: 7 }), EXEMPT_LINE(7))
    assert.equal(exemptLine({ exempt: false, reason: 'no-changes' }), '')
    assert.equal(exemptLine(null), '')
    assert.equal(exemptLine(undefined), '')
    assert.equal(exemptLine(), '')
  })

  test('U9 refusalLine: reason 아홉의 까닭이 C2의 글자와 같다', () => {
    const cases = [
      [{ reason: 'changes-error', detail: 'git이 없다' }, '작업 트리의 변경을 구하지 못했다: git이 없다'],
      [{ reason: 'head-error', detail: '확인하지 않았다' }, 'HEAD를 확인하지 못했다: 확인하지 않았다'],
      [{ reason: 'not-top-level' }, '증거를 찾는 폴더가 저장소 최상위가 아니다 — 폴더 밖의 변경을 보지 못한다'],
      [{ reason: 'no-profile-file' }, '선언을 담은 프로파일의 경로를 알 수 없다'],
      [{ reason: 'profile-outside', detail: '../p.yaml' }, '프로파일이 증거를 찾는 저장소 밖에 있다: ../p.yaml'],
      [{ reason: 'profile-uncommitted', detail: PROFILE }, `프로파일이 HEAD에 없다: ${PROFILE}`],
      [{ reason: 'profile-changed', detail: PROFILE }, `프로파일이 바뀌었다: ${PROFILE}`],
      [{ reason: 'no-changes' }, '바뀐 파일이 없다 — 이미 커밋된 변경은 대조하지 못한다'],
      [{ reason: 'outside-files', files: ['src/x.js'] }, '선언 밖의 파일이 바뀌었다: src/x.js'],
    ]
    for (const [finding, why] of cases) assert.equal(refusalLine({ exempt: false, ...finding }), REFUSAL(why), finding.reason)
  })

  test('U9 refusalLine: 선언 밖 파일은 셋까지 잇고 넘으면 남은 수를 붙인다', () => {
    const outside = (files) => refusalLine({ exempt: false, reason: 'outside-files', files })
    assert.equal(outside(['a', 'b', 'c']), REFUSAL('선언 밖의 파일이 바뀌었다: a · b · c'))
    assert.equal(outside(['a', 'b', 'c', 'd']), REFUSAL('선언 밖의 파일이 바뀌었다: a · b · c 외 1개'))
    assert.equal(outside(['a', 'b', 'c', 'd', 'e']), REFUSAL('선언 밖의 파일이 바뀌었다: a · b · c 외 2개'))
  })

  test('U9 refusalLine: 면제가 아닌 결과에만 줄을 내고 그 밖에는 빈 문자열이다', () => {
    assert.equal(refusalLine(EXEMPT), '')
    assert.equal(refusalLine(null), '')
    assert.equal(refusalLine(undefined), '')
    assert.equal(refusalLine(), '')
  })

  test('U10 renderExemptionNotice: 판정 역할이면 여섯 원소, 아니면 다섯이고 C2의 줄과 같다', () => {
    const finding = { exempt: true, count: 3, patterns: ['docs/**', 'README.md', 'tooling/briefing/**'], profileFiles: [PROFILE, 'local.yaml'] }
    const judged = renderExemptionNotice(finding, true)
    assert.deepEqual(judged, [
      '',
      '해당 없음 승인 면제  (e2e 계층)',
      '  ✓ 사람의 승인을 요구하지 않는다 — 바뀐 파일 3개가 전부 프로파일이 선언한 경로 안이다 (ADR-0081)',
      '  선언  e2eExemptPaths: docs/** · README.md · tooling/briefing/**   ←  .agent-harness/profile.yaml · local.yaml',
      '  작업 트리와 HEAD를 견준 것이다 — 선언 밖의 파일이나 프로파일을 고치면 승인이 필요해지고, 이미 커밋된 변경은 보지 못한다',
      '  판정 단계다 — 이 묶음을 판정 역할에게 그대로 넘긴다',
    ])
    assert.deepEqual(renderExemptionNotice(finding, false), judged.slice(0, 5))
    assert.equal(judged.some((line) => line.includes('해당 없음 판정의 승인')), false)
  })

  test('U10 renderExemptionNotice: 면제가 아니거나 null이면 빈 배열이다', () => {
    assert.deepEqual(renderExemptionNotice({ exempt: false, reason: 'no-changes' }, true), [])
    assert.deepEqual(renderExemptionNotice(null, true), [])
    assert.deepEqual(renderExemptionNotice(undefined, false), [])
    assert.deepEqual(renderExemptionNotice(), [])
  })

  const RECORD_NOTICE = (layer) =>
    `알림: ${layer} 계층의 해당 없음은 사람의 승인 기록(approval-record = granted)이 있어야 판정을 통과한다 (ADR-0066).`
  const RECORD_MISSING = '  ⚠ 승인 기록이 아직 없다 — 사람에게 받아 적는다. 역할이 만들지 않는다'
  const RECORD_GRANTED = '  ✓ 승인 기록이 있다 (approval-record = granted) — 이 판정에 대한 승인인지는 그 원본 파일로 확인한다'
  const HOW_TO = 'npm run record -- change specification approval-record granted --summary "<누가 언제 승인했나>" --artifact <경로> --profile .agent-harness/profile.yaml --run r1'

  test('U11 applicabilityRecordNotice: 통합 계층은 승인이 없으면 네 줄, 있으면 세 줄이다', () => {
    assert.deepEqual(
      applicabilityRecordNotice({ kind: 'test.integration.applicability', status: 'not-applicable', approval: 'missing', howTo: HOW_TO, finding: null }),
      ['', RECORD_NOTICE('integration'), RECORD_MISSING, `  적는 법  ${HOW_TO}`],
    )
    assert.deepEqual(
      applicabilityRecordNotice({ kind: 'test.integration.applicability', status: 'not-applicable', approval: 'granted', howTo: HOW_TO, finding: null }),
      ['', RECORD_NOTICE('integration'), RECORD_GRANTED],
    )
  })

  test('U11 applicabilityRecordNotice: E2E가 면제면 승인을 요구하지 않는다는 세 줄이다', () => {
    const expected = [
      '',
      '알림: e2e 계층의 해당 없음에 사람의 승인을 요구하지 않는다 — 바뀐 파일 2개가 전부 프로파일이 선언한 경로 안이다 (ADR-0081).',
      '  작업 트리와 HEAD를 견준 것이다 — 선언 밖의 파일이나 프로파일을 고치면 승인이 필요해진다. 판정 단계의 안내가 다시 대조한다',
    ]
    assert.deepEqual(
      applicabilityRecordNotice({ kind: 'test.e2e.applicability', status: 'not-applicable', approval: 'missing', howTo: HOW_TO, finding: EXEMPT }),
      expected,
    )
  })

  test('U11 applicabilityRecordNotice: E2E가 면제가 아니고 승인이 없으면 까닭 줄까지 다섯 줄이다', () => {
    const finding = { exempt: false, reason: 'outside-files', files: ['src/x.js'] }
    assert.deepEqual(
      applicabilityRecordNotice({ kind: 'test.e2e.applicability', status: 'not-applicable', approval: 'missing', howTo: HOW_TO, finding }),
      ['', RECORD_NOTICE('e2e'), RECORD_MISSING, `  적는 법  ${HOW_TO}`, `  ${REFUSAL('선언 밖의 파일이 바뀌었다: src/x.js')}`],
    )
    assert.deepEqual(
      applicabilityRecordNotice({ kind: 'test.e2e.applicability', status: 'not-applicable', approval: 'granted', howTo: HOW_TO, finding }),
      ['', RECORD_NOTICE('e2e'), RECORD_GRANTED, `  ${REFUSAL('선언 밖의 파일이 바뀌었다: src/x.js')}`],
    )
    // 대조하지 않았으면(null) 까닭 줄이 없다.
    assert.deepEqual(
      applicabilityRecordNotice({ kind: 'test.e2e.applicability', status: 'not-applicable', approval: 'missing', howTo: HOW_TO, finding: null }),
      ['', RECORD_NOTICE('e2e'), RECORD_MISSING, `  적는 법  ${HOW_TO}`],
    )
  })

  test('U11 applicabilityRecordNotice: howTo가 없으면 적는 법 줄이 없다', () => {
    for (const howTo of [undefined, '', 3]) {
      assert.deepEqual(
        applicabilityRecordNotice({ kind: 'test.integration.applicability', status: 'not-applicable', approval: 'missing', howTo }),
        ['', RECORD_NOTICE('integration'), RECORD_MISSING],
        String(howTo),
      )
    }
  })

  test('U11 applicabilityRecordNotice: 통합 계층에는 finding을 줘도 면제 · 까닭 줄이 없다', () => {
    const expected = ['', RECORD_NOTICE('integration'), RECORD_MISSING, `  적는 법  ${HOW_TO}`]
    for (const finding of [EXEMPT, { exempt: false, reason: 'no-changes' }]) {
      assert.deepEqual(
        applicabilityRecordNotice({ kind: 'test.integration.applicability', status: 'not-applicable', approval: 'missing', howTo: HOW_TO, finding }),
        expected,
        String(finding.exempt),
      )
    }
  })

  test('U12 applicabilityRecordNotice: 화면 계층 · applicable · 다른 kind · 인자 없음은 빈 배열이다', () => {
    const base = { status: 'not-applicable', approval: 'missing', howTo: HOW_TO, finding: null }
    assert.deepEqual(applicabilityRecordNotice({ ...base, kind: 'test.ui.applicability' }), [])
    assert.deepEqual(applicabilityRecordNotice({ ...base, kind: 'test.e2e.applicability', status: 'applicable' }), [])
    assert.deepEqual(applicabilityRecordNotice({ ...base, kind: 'test.integration.applicability', status: 'applicable' }), [])
    assert.deepEqual(applicabilityRecordNotice({ ...base, kind: 'test.unit.result', status: 'passed' }), [])
    assert.deepEqual(applicabilityRecordNotice({ ...base, kind: 'approval-record', status: 'granted' }), [])
    assert.deepEqual(applicabilityRecordNotice({}), [])
    assert.deepEqual(applicabilityRecordNotice(null), [])
    assert.deepEqual(applicabilityRecordNotice(), [])
  })

  // ---- headFacts

  const withoutParentRepo = (dir, run) => {
    const before = process.env.GIT_CEILING_DIRECTORIES
    process.env.GIT_CEILING_DIRECTORIES = recPath.dirname(dir)
    try {
      return run()
    } finally {
      if (before === undefined) delete process.env.GIT_CEILING_DIRECTORIES
      else process.env.GIT_CEILING_DIRECTORIES = before
    }
  }

  test('U13 headFacts: 저장소 최상위면 topLevel이 참이고 하위 폴더면 거짓이다', () => {
    const { repo } = treeRepo((dir, run) => {
      recFs.mkdirSync(recPath.join(dir, 'sub'))
      recFs.writeFileSync(recPath.join(dir, 'sub', 's.txt'), 's\n')
      run('add', '-A')
      run('commit', '-q', '-m', 'sub')
    })
    try {
      assert.equal(headFacts(repo, [])?.topLevel, true, '최상위')
      assert.equal(headFacts(recPath.join(repo, 'sub'), [])?.topLevel, false, '하위 폴더')
    } finally {
      removeRepo(repo)
    }
  })

  test('U13 headFacts: 심볼릭 링크를 지난 경로여도 같은 폴더면 최상위다', () => {
    const { repo } = treeRepo()
    const holder = recFs.mkdtempSync(recPath.join(recOs.tmpdir(), 'harness-head-link-'))
    try {
      const link = recPath.join(holder, 'link')
      recFs.symlinkSync(repo, link, 'dir')
      assert.equal(headFacts(link, [])?.topLevel, true, '링크')
      assert.equal(headFacts(recFs.realpathSync(repo), [])?.topLevel, true, '실제 경로')
    } finally {
      removeRepo(holder)
      removeRepo(repo)
    }
  })

  test('U14 headFacts: committed에는 HEAD에 파일로 있는 것만 준 순서대로 든다', () => {
    const { repo } = treeRepo((dir, run) => {
      recFs.mkdirSync(recPath.join(dir, 'conf'))
      recFs.writeFileSync(recPath.join(dir, 'conf', 'p.yaml'), 'p\n')
      recFs.writeFileSync(recPath.join(dir, 'b.txt'), 'b\n')
      run('add', '-A')
      run('commit', '-q', '-m', 'more')
    })
    try {
      recFs.writeFileSync(recPath.join(repo, 'a.txt'), 'changed\n')
      recFs.writeFileSync(recPath.join(repo, 'new.txt'), 'n\n')
      recFs.mkdirSync(recPath.join(repo, '.harness'))
      recFs.writeFileSync(recPath.join(repo, '.harness', 'local.yaml'), 'l\n')
      const paths = ['conf/p.yaml', 'new.txt', '.harness/local.yaml', 'missing.txt', '../x', '/abs/a.txt', 'conf', 'a.txt', 'b.txt']
      assert.deepEqual(headFacts(repo, paths), { topLevel: true, committed: ['conf/p.yaml', 'a.txt', 'b.txt'] })
      assert.deepEqual(headFacts(repo, ['b.txt', 'a.txt']), { topLevel: true, committed: ['b.txt', 'a.txt'] })
    } finally {
      removeRepo(repo)
    }
  })

  test('U14 headFacts: HEAD에 없는 경로만 주면 committed가 비고 error가 아니다', () => {
    const { repo } = treeRepo()
    try {
      recFs.writeFileSync(recPath.join(repo, 'new.txt'), 'n\n')
      const result = headFacts(repo, ['new.txt', 'missing.txt', '../x'])
      assert.equal(result?.error, undefined)
      assert.deepEqual(result?.committed, [])
    } finally {
      removeRepo(repo)
    }
  })

  test('U15 headFacts: 첫 커밋 전이면 committed가 비어 있다', () => {
    const repo = recFs.mkdtempSync(recPath.join(recOs.tmpdir(), 'harness-head-fresh-'))
    try {
      const git = (...args) => recSpawn('git', ['-c', 'commit.gpgsign=false', ...args], { cwd: repo, encoding: 'utf8' })
      git('init', '-q')
      recFs.writeFileSync(recPath.join(repo, 'a.txt'), 'a\n')
      recFs.writeFileSync(recPath.join(repo, 'staged.txt'), 's\n')
      git('add', 'staged.txt')
      const result = headFacts(repo, ['a.txt', 'staged.txt'])
      assert.equal(result?.error, undefined)
      assert.deepEqual(result?.committed, [])
    } finally {
      removeRepo(repo)
    }
  })

  test('U15 headFacts: git 저장소가 아니면 던지지 않고 한 줄 error다', () => {
    const dir = recFs.mkdtempSync(recPath.join(recOs.tmpdir(), 'harness-head-none-'))
    try {
      withoutParentRepo(dir, () => {
        const result = headFacts(dir, ['a.txt'])
        assert.deepEqual(Object.keys(result ?? {}), ['error'])
        assert.equal(typeof result.error, 'string')
        assert.notEqual(result.error, '')
        assert.equal(/[\r\n]/.test(result.error), false)
      })
    } finally {
      removeRepo(dir)
    }
  })

  test('U16 headFacts: 부르기 전후의 git status가 같다', () => {
    const { repo, git } = treeRepo()
    try {
      recFs.writeFileSync(recPath.join(repo, 'a.txt'), 'changed\n')
      recFs.writeFileSync(recPath.join(repo, 'new.txt'), 'n\n')
      recFs.writeFileSync(recPath.join(repo, 'staged.txt'), 's\n')
      git('add', 'staged.txt')
      const before = git('status', '--porcelain').stdout
      headFacts(repo, ['a.txt', 'new.txt', 'staged.txt'])
      assert.equal(git('status', '--porcelain').stdout, before)
    } finally {
      removeRepo(repo)
    }
  })

  // ---- buildStepBriefing · renderStepBriefing

  const specCapability = {
    evidence: ['ui', 'integration', 'e2e'].map((layer) => ({ kind: `test.${layer}.applicability`, required: true, artifactRequired: true })),
  }
  const caps = new Map([
    ['spec', specCapability],
    ['review', { evidence: [{ kind: 'review-verdict', required: true, artifactRequired: true }] }],
    ['plain', { evidence: [] }],
  ])
  const layerStep = (id, variant, evidenceKind) => ({
    id,
    capability: 'test-design',
    variant,
    expectAnyOf: [{ conditions: [{ evidence: evidenceKind, status: 'not-applicable', from: 'contract' }] }],
  })
  const exFlow = {
    id: 'flow-x',
    steps: [
      { id: 'contract', capability: 'spec' },
      layerStep('integration-design', 'integration', 'test.integration.applicability'),
      layerStep('e2e-design', 'e2e', 'test.e2e.applicability'),
      {
        id: 'e2e-implementation',
        capability: 'plain',
        expectAnyOf: [{ conditions: [{ evidence: 'test.e2e.red-proof', status: 'moot', from: 'e2e-red' }] }],
      },
      { id: 'review', capability: 'review' },
      { id: 'documentation', capability: 'plain' },
    ],
  }
  const exBrief = (stepId, evidence, extra = {}) =>
    buildStepBriefing({ workflow: exFlow, stepId, capabilities: caps, profiles: [repoProfile()], evidence, ...extra })
  const dropExemption = (b) => {
    const { exemption, ...rest } = b
    return rest
  }
  const realCapabilities = loadCapabilities()
  const realFlows = readdirSync(new URL('../../workflows/', import.meta.url))
    .filter((name) => name.endsWith('.yaml'))
    .map((name) => parseYaml(readFileSync(new URL(`../../workflows/${name}`, import.meta.url), 'utf8')))
  const realFlow = (id) => realFlows.find((wf) => wf.id === id)
  const realBrief = (wfId, stepId, evidence, profiles = [repoProfile()]) =>
    buildStepBriefing({ workflow: realFlow(wfId), stepId, capabilities: realCapabilities, profiles, evidence })
  const E2E_ONLY = [notApplicable('e2e')]
  const BOTH = [notApplicable('integration'), notApplicable('e2e')]
  const OUTSIDE = { changes: { files: ['docs/a.md', 'src/x.js'] } }
  const OUTSIDE_LINE = `  ${REFUSAL('선언 밖의 파일이 바뀌었다: src/x.js')}`

  test('U17 buildStepBriefing: 판정을 남기는 단계 · 판정 역할 · 넘어가는 E2E 단계가 exemption을 싣는다', () => {
    const evidence = [notApplicable('e2e', 'contract')]
    for (const id of ['contract', 'review', 'e2e-design']) {
      assert.deepEqual(exBrief(id, evidence).exemption, { patterns: PATTERNS }, id)
    }
  })

  test('U18 buildStepBriefing: 조건이 하나라도 아니면 exemption 키가 없다', () => {
    const e2e = [notApplicable('e2e', 'contract')]
    const both = [notApplicable('integration', 'contract'), notApplicable('e2e', 'contract')]
    const absent = [
      ['선언 없는 프로파일', exBrief('review', e2e, { profiles: [{ id: 'repo', kind: 'repository', namespace: 'x' }] })],
      ['프로파일 없음', exBrief('review', e2e, { profiles: undefined })],
      ['domain 문서에만 선언', exBrief('review', e2e, { profiles: [domainProfile()] })],
      ['E2E가 applicable', exBrief('review', [notApplicable('integration', 'contract'), applicable('e2e', 'contract')])],
      ['증거를 넘기지 않음', exBrief('review', undefined)],
      ['통합만 해당 없음인 승인 묶음', exBrief('contract', [notApplicable('integration', 'contract')])],
      ['넘어가는 통합 계층 단계', exBrief('integration-design', both)],
      ['계층에 속하지 않는 단계', exBrief('documentation', both)],
      ['처음부터 통과로 넘어가는 E2E 단계', exBrief('e2e-implementation', [...both, record('test.e2e.red-proof', 'moot', 'e2e-red')])],
    ]
    for (const [label, briefing] of absent) assert.equal('exemption' in briefing, false, label)
    assert.equal(exBrief('e2e-implementation', [...both, record('test.e2e.red-proof', 'moot', 'e2e-red')]).passThrough?.reason, 'moot')
  })

  test('U19 buildStepBriefing: 실제 흐름마다 판정 단계 · 판정 역할 · E2E 계층 단계만 exemption을 싣는다', () => {
    const evidence = [notApplicable('integration', 'specification'), notApplicable('e2e', 'specification')]
    for (const id of ['change', 'bugfix', 'change-light', 'review']) {
      const wf = realFlow(id)
      const judge = applicabilityJudgeStep(wf.steps, realCapabilities)
      const expected = wf.steps
        .filter((s) => s.id === judge || s.capability === 'review' || layerOfStep(s.id) === 'e2e')
        .map((s) => s.id)
      const carrying = wf.steps.map((s) => s.id).filter((stepId) => 'exemption' in realBrief(id, stepId, evidence))
      assert.deepEqual(carrying, expected, id)
      for (const stepId of carrying) assert.deepEqual(realBrief(id, stepId, evidence).exemption, { patterns: PATTERNS }, `${id}/${stepId}`)
    }
  })

  test('U20 renderStepBriefing: 면제면 판정 단계에 승인 묶음 대신 면제 묶음이 머리 뒤 · 계약 이탈 앞에 나온다', () => {
    const deviation = { kind: 'contract-deviation', status: 'recorded', step: 'logic', summary: '모양을 바꿈', artifact: 'dev.md' }
    const base = realBrief('change', 'review', [...E2E_ONLY, deviation])
    const text = renderStepBriefing({ ...base, exemption: exemptInput() })
    const lines = text.split('\n')
    assert.equal(text.includes('해당 없음 판정의 승인'), false, '승인 묶음이 없다')
    const at = lines.indexOf(NOTICE_TITLE)
    assert.equal(at > 0, true, '면제 묶음이 있다')
    assert.deepEqual(lines.slice(at - 1, at + 5), noticeLines(2, PATTERNS, [PROFILE], true))
    assert.equal(lines.filter((l) => l === NOTICE_TITLE).length, 1)
    const deviationAt = lines.findIndex((l) => l.startsWith('계약 이탈 기록  ('))
    assert.equal(deviationAt > at, true, '계약 이탈 묶음 앞')
    const contractAt = lines.indexOf('계약이 있는 곳')
    assert.equal(contractAt === -1 || contractAt > at, true, '계약이 있는 곳 앞')
  })

  test('U20 renderStepBriefing: 판정 역할이 아닌 단계의 면제 묶음에는 판정 단계 줄이 없고 넘어간다 · 계약이 있는 곳 앞이다', () => {
    const spec = realBrief('change', 'specification', E2E_ONLY)
    const specLines = renderStepBriefing({ ...spec, exemption: exemptInput() }).split('\n')
    const at = specLines.indexOf(NOTICE_TITLE)
    assert.equal(at > 0, true, '판정을 남기는 단계에 면제 묶음이 있다')
    assert.deepEqual(specLines.slice(at - 1, at + 4), noticeLines(2, PATTERNS, [PROFILE], false))
    assert.equal(specLines.includes(NOTICE_JUDGE), false)
    for (const title of ['계약을 둘 곳', '계약이 있는 곳']) {
      const titleAt = specLines.indexOf(title)
      assert.equal(titleAt === -1 || titleAt > at, true, title)
    }

    const pass = realBrief('change', 'e2e-design', E2E_ONLY)
    const passLines = renderStepBriefing({ ...pass, exemption: exemptInput() }).split('\n')
    const noticeAt = passLines.indexOf(NOTICE_TITLE)
    assert.equal(noticeAt > 0, true, '넘어가는 E2E 단계에도 면제 묶음이 있다')
    assert.equal(passLines.indexOf(PASS_LINES[0]) > noticeAt, true, '넘어간다 앞')
    assert.equal(passLines.includes(NOTICE_JUDGE), false)
  })

  test('U21 renderStepBriefing: 통합도 해당 없음이면 승인 묶음은 통합 계층만 말하고 바로 뒤에 면제 묶음이 온다', () => {
    const recordStepHowTo = (lines) => lines.find((l) => l.startsWith('    적는 법  npm run record -- change specification approval-record granted'))
    const missing = realBrief('change', 'review', BOTH)
    const lines = renderStepBriefing({ ...missing, exemption: exemptInput() }).split('\n')
    const titleAt = lines.indexOf(APPROVAL_TITLE(['integration']))
    assert.equal(titleAt > 0, true, '통합 계층만의 제목')
    assert.equal(lines.includes(APPROVAL_TITLE(['integration', 'e2e'])), false)
    const howTo = recordStepHowTo(lines)
    assert.ok(howTo, '적는 법 줄')
    assert.deepEqual(lines.slice(titleAt, titleAt + 3), [APPROVAL_TITLE(['integration']), APPROVAL_WARN(['integration']), howTo])
    assert.deepEqual(lines.slice(titleAt + 3, titleAt + 9), noticeLines(2, PATTERNS, [PROFILE], true))

    const granted = realBrief('change', 'review', [...BOTH, approved('specification')])
    const grantedLines = renderStepBriefing({ ...granted, exemption: exemptInput() }).split('\n')
    const grantedAt = grantedLines.indexOf(APPROVAL_TITLE(['integration']))
    assert.equal(grantedAt > 0, true, '승인이 있을 때의 제목')
    assert.deepEqual(grantedLines.slice(grantedAt, grantedAt + 8), [
      APPROVAL_TITLE(['integration']),
      APPROVAL_GRANTED,
      ...noticeLines(2, PATTERNS, [PROFILE], true),
    ])
  })

  test('U22 renderStepBriefing: 면제가 아니면 까닭 한 줄을 승인 묶음 마지막 줄 아래에 더할 뿐이다', () => {
    for (const evidence of [E2E_ONLY, [...E2E_ONLY, approved('specification')]]) {
      const base = realBrief('change', 'review', evidence)
      const reference = renderStepBriefing(dropExemption(base))
      const lines = renderStepBriefing({ ...base, exemption: exemptInput(OUTSIDE) }).split('\n')
      const at = lines.indexOf(OUTSIDE_LINE)
      assert.equal(at > 0, true, '까닭 줄이 있다')
      assert.equal(lines.filter((l) => l === OUTSIDE_LINE).length, 1)
      const title = lines.indexOf(APPROVAL_TITLE(['e2e']))
      assert.equal(title > 0, true, '승인 묶음이 그대로 있다')
      const last = evidence.length > E2E_ONLY.length ? APPROVAL_GRANTED : lines[title + 2]
      assert.equal(lines[at - 1], last, '승인 묶음의 마지막 줄 바로 아래')
      assert.equal(evidence.length > E2E_ONLY.length ? at === title + 2 : at === title + 3, true, '자리')
      assert.equal(lines.includes(NOTICE_TITLE), false)
      assert.equal([...lines.slice(0, at), ...lines.slice(at + 1)].join('\n'), reference)
    }
  })

  test('U23 renderStepBriefing: 넘어가는 E2E 단계가 면제면 승인 줄 대신 면제 줄 하나다', () => {
    const base = realBrief('change', 'e2e-design', E2E_ONLY)
    const text = renderStepBriefing({ ...base, exemption: exemptInput() })
    const lines = text.split('\n')
    const at = lines.indexOf(PASS_LINES[0])
    assert.equal(at > 0, true)
    assert.deepEqual(lines.slice(at, at + 4), [...PASS_LINES, `  ${EXEMPT_LINE(2)}`])
    assert.equal(text.includes('사람의 승인 기록'), false)
  })

  test('U23 renderStepBriefing: 넘어가는 E2E 단계가 면제가 아니면 지금의 줄 뒤에 까닭 한 줄이다', () => {
    const base = realBrief('change', 'e2e-design', E2E_ONLY)
    const reference = renderStepBriefing(dropExemption(base)).split('\n')
    const lines = renderStepBriefing({ ...base, exemption: exemptInput(OUTSIDE) }).split('\n')
    const at = lines.indexOf(PASS_LINES[0])
    assert.equal(at > 0, true)
    const howTo = lines[at + 4]
    assert.deepEqual(lines.slice(at, at + 6), [...PASS_LINES, PASS_WARN, howTo, OUTSIDE_LINE])
    assert.match(howTo, /^ {4}적는 법 {2}npm run record -- change specification approval-record granted/)
    assert.deepEqual([...lines.slice(0, at + 5), ...lines.slice(at + 6)], reference)
  })

  test('U23 renderStepBriefing: 넘어가는 통합 단계의 넘어간다 묶음은 exemption을 실어도 바뀌지 않는다', () => {
    const base = realBrief('change', 'integration-design', BOTH)
    const reference = renderStepBriefing(dropExemption(base))
    assert.equal(renderStepBriefing({ ...base, exemption: exemptInput(OUTSIDE) }), reference)
    const passBlock = (text) => {
      const lines = text.split('\n')
      const at = lines.indexOf('넘어간다 — 이 단계는 하지 않는다')
      const end = lines.findIndex((l, i) => i > at && l === '')
      return lines.slice(at, end === -1 ? undefined : end)
    }
    assert.deepEqual(passBlock(renderStepBriefing({ ...base, exemption: exemptInput() })), passBlock(reference))
    assert.equal(passBlock(reference).includes(PASS_WARN), true)
  })

  test('U24 renderStepBriefing: exemption이 없거나 changes가 없으면 키를 지운 출력과 같다', () => {
    for (const [wfId, stepId, evidence] of [
      ['change', 'review', E2E_ONLY],
      ['change', 'specification', BOTH],
      ['change', 'e2e-design', E2E_ONLY],
    ]) {
      const base = realBrief(wfId, stepId, evidence)
      const reference = renderStepBriefing(dropExemption(base))
      assert.equal(renderStepBriefing({ ...base, exemption: { patterns: PATTERNS } }), reference, `${stepId} patterns만`)
      const { changes, ...noChanges } = exemptInput()
      assert.equal(renderStepBriefing({ ...base, exemption: noChanges }), reference, `${stepId} changes 없음`)
    }
  })

  test('U24 buildStepBriefing: 선언을 지운 프로파일의 브리핑과는 exemption 키 하나만 다르다', () => {
    const evidence = [notApplicable('e2e', 'specification')]
    const declared = realBrief('change', 'review', evidence)
    const undeclared = realBrief('change', 'review', evidence, [{ id: 'repo', kind: 'repository', namespace: 'x' }])
    assert.notDeepEqual(declared, undeclared)
    assert.deepEqual(dropExemption(declared), undeclared)
  })

  // ---- 스키마 · 선언

  const schemaValidators = async () => {
    const { default: Ajv } = await import('ajv/dist/2020.js')
    const ajv = new Ajv({ allErrors: true, strict: false })
    const contract = (name) => JSON.parse(read(`packages/manifest-contracts/${name}`))
    const profileSchema = contract('profile.schema.json')
    const validateProfile = ajv.compile(profileSchema)
    const validatePacks = ajv.compile(contract('packs.schema.json'))
    return { profileSchema, validateProfile, validatePacks }
  }
  const minimalProfile = { schemaVersion: 1, id: 'x', kind: 'repository', namespace: 'x' }

  test('U25 프로파일 스키마가 e2eExemptPaths를 받는다', async () => {
    const { validateProfile } = await schemaValidators()
    assert.equal(validateProfile({ ...minimalProfile, e2eExemptPaths: ['a/**'] }), true)
    assert.equal(validateProfile({ ...minimalProfile, e2eExemptPaths: ['docs/**', 'README.md'] }), true)
  })

  test('U25 프로파일 스키마가 모양이 틀린 선언과 testing 아래의 선언을 거절하고 판은 1이다', async () => {
    const { profileSchema, validateProfile } = await schemaValidators()
    for (const bad of [[], [''], [3], ['a', 'a'], 'a/**']) {
      assert.equal(validateProfile({ ...minimalProfile, e2eExemptPaths: bad }), false, JSON.stringify(bad))
    }
    const underLayer = {
      ...minimalProfile,
      testing: { layers: { e2e: { libraries: ['node:test'], filePatterns: ['x.e2e.test.mjs'], e2eExemptPaths: ['a/**'] } } },
    }
    assert.equal(validateProfile(underLayer), false, 'testing.layers.e2e 아래')
    assert.equal(validateProfile(minimalProfile), true, '속성이 없는 프로파일')
    assert.deepEqual(profileSchema.properties.schemaVersion.const, 1)
  })

  test('U26 팩 목록 스키마가 팩과 base 안의 e2eExemptPaths를 거절한다', async () => {
    const { validatePacks } = await schemaValidators()
    const ok = { schemaVersion: 1, namespace: 'x', packs: { web: { title: '웹' } } }
    assert.equal(validatePacks(ok), true)
    assert.equal(validatePacks({ ...ok, packs: { web: { title: '웹', e2eExemptPaths: ['a/**'] } } }), false, '팩 안')
    assert.equal(validatePacks({ ...ok, base: { e2eExemptPaths: ['a/**'] } }), false, 'base 안')
  })

  const ownProfile = () => parseYaml(read(PROFILE))

  test('U27 이 저장소의 프로파일이 다섯 경로를 이 순서로 선언하고 capabilities는 없다', () => {
    const declared = ownProfile()?.e2eExemptPaths
    assert.deepEqual(declared, [
      'tooling/briefing/**',
      'docs/**',
      'README.md',
      'tooling/validators/contracts.test.mjs',
      'tooling/validators/generation-failure.test.mjs',
    ])
    assert.equal(declared.some((p) => String(p).startsWith('capabilities')), false)
  })

  // 생성기에서 상대 import를 따라 닿는 .mjs. 동적 import()는 보지 못한다.
  const generatorClosure = () => {
    const seen = new Set()
    const queue = ['tooling/generators/generate.mjs']
    while (queue.length) {
      const file = queue.shift()
      if (seen.has(file)) continue
      seen.add(file)
      const text = read(file)
      for (const match of text.matchAll(/(?:from|import)\s+['"](\.{1,2}\/[^'"]+)['"]/g)) {
        const target = recPath.posix.normalize(recPath.posix.join(recPath.posix.dirname(file), match[1]))
        if (target.endsWith('.mjs')) queue.push(target)
      }
    }
    return [...seen]
  }

  test('U28 이 저장소의 선언이 생성기와 E2E 계층이 읽는 경로에 맞지 않는다', () => {
    const declared = (ownProfile()?.e2eExemptPaths ?? []).filter((p) => typeof p === 'string' && p !== '')
    const closure = generatorClosure()
    assert.ok(closure.includes('tooling/generators/generate.mjs'))
    assert.ok(closure.includes('tooling/shell.mjs'), '닫힘이 생성기 밖 모듈까지 닿는다')
    const json = readdirSync(new URL('../../tooling/generators/', import.meta.url))
      .filter((name) => name.endsWith('.json'))
      .map((name) => `tooling/generators/${name}`)
    assert.equal(json.length >= 3, true)
    const inputs = [
      'capabilities/x/capability.yaml',
      'capabilities/x/agents/a.md',
      'workflows/x.yaml',
      'packs/packs.yaml',
      'packs/skills/x/SKILL.md',
      'packages/orchestrator/orchestrator.yaml',
      'packages/boundary-contracts/x/SKILL.md',
    ]
    const e2ePatterns = ownProfile()?.testing?.layers?.e2e?.filePatterns ?? []
    const e2eFiles = walk(ROOT, () => true)
      .map((path) => recPath.relative(ROOT, path).split(recPath.sep).join('/'))
      .filter((path) => e2ePatterns.some((pattern) => matchesFilePattern(path, pattern)))
    assert.equal(e2eFiles.length >= 1, true, 'E2E 계층 파일이 있다')
    const e2eReads = []
    for (const file of e2eFiles) {
      for (const match of read(file).matchAll(/\b(?:read|exists)\(\s*['"`]([^'"`]*)/g)) {
        const literal = match[1].split('${')[0]
        e2eReads.push(literal, `${literal}x`)
      }
    }
    assert.equal(e2eReads.length > 0, true, 'E2E 파일이 읽는 경로')
    const guarded = [...closure, ...json, ...inputs, ...e2eFiles, ...e2eReads, PROFILE]
    const hits = []
    for (const pattern of declared) {
      for (const path of guarded) if (matchesFilePattern(path, pattern)) hits.push(`${pattern} ← ${path}`)
    }
    assert.deepEqual(hits, [])
  })

  test('U29 init의 뼈대에 e2eExemptPaths가 없다', () => {
    const text = skeleton({ id: 'r', namespace: 'r', commandKeys: ['test.unit', 'test.e2e'], conventionKeys: ['preflight'] })
    assert.equal(text.includes('e2eExemptPaths'), false)
  })

  // ---- 역할 · 게이트 문서의 소스

  const INTEGRATION_TAIL = '둘 다 거짓이면 해당 없음입니다. 질문마다 어떻게 확인했는지(읽은 파일 · 돌린 검색)를 사유에 적습니다.'
  const APPROVAL_PARAGRAPH = '**통합 · E2E를 해당 없음으로 판정하면 사람의 승인이 있어야 판정 단계를 통과합니다** (ADR-0066).'
  const E2E_HEAD = '**E2E 계층은 아래 가운데 하나라도 참이면 해당 있음입니다** (ADR-0081).'
  const E2E_Q1 = '수용 기준의 관찰 지점이 사용자가 시작하는 자리부터 최종 결과까지 간 끝에 있고, unit · ui · integration 테스트가 그 끝을 보지 못하는가.'
  const E2E_Q2 = '프로파일이 E2E 계층에 배정한 파일(`testing.layers.e2e.filePatterns`) · 수동 절차(`testing.layers.e2e.manual.procedure`) · 사람 확인(`testing.layers.e2e.humanCheck.procedure`)이 이 변경이 바꾸는 값 · 동작을 이미 단언 · 확인하거나, 그것들이 읽는 입력이 이 변경으로 달라지는가.'
  const E2E_TAIL = 'E2E 계층도 둘 다 거짓이면 해당 없음이고, 질문마다 어떻게 확인했는지를 사유에 적습니다.'
  const E2E_MANUAL = '러너 없이 수동 절차나 사람 확인만 선언한 계층도 같은 질문으로 읽습니다 — 그 절차 문서가 따라가는 화면 · 흐름 · 값을 이 변경이 바꾸면 둘째 질문이 참입니다.'
  const E2E_JUDGE = '판정은 두 질문이 합니다. 프로파일의 `e2eExemptPaths`는 판정을 대신하지 않습니다 — 둘째 질문의 「읽는 입력이 달라지는가」에 저장소가 미리 적어 둔 답일 뿐이고, 변경이 전부 그 경로 안이어도 질문 하나가 참이면 해당 있음입니다.'
  const E2E_EXCEPTION =
    '**E2E의 해당 없음에는 예외가 하나 있습니다** (ADR-0081). 프로파일이 `e2eExemptPaths`를 선언했고 변경 파일이 전부 그 경로 안이면 승인을 요구하지 않습니다. 면제인지는 스스로 정하지 않습니다 — 판정을 적을 때 기록 명령이, 그 뒤에는 단계 안내가 변경 파일을 대조해 부른 쪽에 알립니다. 반환에는 지금처럼 어느 계층의 승인이 필요한지 올리고, E2E에는 「면제 알림이 없으면」이라고 붙입니다. 통합 계층에는 이 예외가 없습니다.'

  test('U30 계약 고정 역할 문서가 E2E 계층의 두 질문을 통합 계층 뒤 · 승인 문단 앞에 이 순서로 적는다', () => {
    const spec = fold(read('capabilities/specification/agents/spec.md'))
    const sentences = [E2E_HEAD, E2E_Q1, E2E_Q2, E2E_TAIL, E2E_MANUAL, E2E_JUDGE]
    const at = sentences.map((sentence) => spec.indexOf(sentence))
    sentences.forEach((sentence, i) => assert.equal(at[i] >= 0, true, sentence.slice(0, 30)))
    assert.deepEqual(at, [...at].sort((a, b) => a - b), '여섯 문장의 순서')
    assert.equal(spec.includes(`1. ${E2E_Q1}`), true, '1번 질문')
    assert.equal(spec.includes(`2. ${E2E_Q2}`), true, '2번 질문')
    const integrationTail = spec.indexOf(INTEGRATION_TAIL)
    const approval = spec.indexOf(APPROVAL_PARAGRAPH)
    assert.equal(integrationTail >= 0 && approval >= 0, true, '통합 계층의 맺음과 승인 문단이 그대로 있다')
    assert.equal(integrationTail < at[0] && at[5] < approval, true, '통합 계층 맺음 뒤 · 승인 문단 앞')
  })

  test('U30 계약 고정 역할 문서의 E2E 예외 문단이 승인 문단 뒤에 있다', () => {
    const spec = fold(read('capabilities/specification/agents/spec.md'))
    const approval = spec.indexOf(APPROVAL_PARAGRAPH)
    const exception = spec.indexOf(E2E_EXCEPTION)
    assert.equal(exception >= 0, true, '예외 문단')
    assert.equal(approval >= 0 && approval < exception, true, '승인 문단 뒤')
  })

  const REVIEW_SENTENCES = [
    '안내가 「해당 없음 승인 면제」 묶음을 넘겼으면 그대로 믿지 않고 둘을 봅니다 (ADR-0081).',
    'base 대비 `git diff`의 변경 파일이 전부 프로파일의 `e2eExemptPaths` 안이고 프로파일 파일이 그 변경에 없는가 — 안내는 작업 트리와 HEAD만 견주므로 이미 커밋된 변경은 여기서만 보입니다.',
    '선언한 경로가 E2E 계층이 읽는 것(그 계층의 테스트 파일과 그 테스트가 읽는 입력)을 담고 있지 않은가.',
    '하나라도 아니면 면제가 아닙니다 — 승인 기록이 없으면 **판정하지 않고 되돌립니다.**',
  ]

  test('U31 판정 역할 문서가 면제 묶음을 받았을 때 보는 것을 test.e2e.result 항목 뒤에 적는다', () => {
    const source = read('capabilities/review/agents/review.md')
    const review = fold(source)
    const at = REVIEW_SENTENCES.map((sentence) => review.indexOf(sentence))
    REVIEW_SENTENCES.forEach((sentence, i) => assert.equal(at[i] >= 0, true, sentence.slice(0, 30)))
    assert.deepEqual(at, [...at].sort((a, b) => a - b), '네 문장의 순서')
    const e2eItem = review.indexOf('`test.e2e.result` 또는 해당 없음 판정')
    const next = review.indexOf('4. 넘겨받은 기록에')
    assert.equal(e2eItem >= 0 && next >= 0, true, '앞뒤 항목이 그대로 있다')
    assert.equal(e2eItem < at[0] && at[3] < next, true, 'test.e2e.result 항목 뒤 · 4번 앞')
    assert.doesNotMatch(source, /`specification`/)
  })

  const SKIP_REASON_ITEM =
    '- 통합이나 E2E가 해당 없음이면 계층마다 판정 증거의 원본에서 사유를 읽습니다. 요약이 짧은 것은 문제가 아닙니다. 그 계층의 두 질문에 각각 답했는가 — 질문은 계약 고정 역할 문서의 해당 여부 판정에 있는 글자를 열어 읽고, 빠뜨린 조건이 없는지 견줍니다. 질문마다 어떻게 확인했는지(읽은 파일 · 돌린 검색)를 적었는가. 두 답이 모두 거짓인가. 하나라도 아니면 승인이나 면제가 있어도 **판정하지 않고 되돌립니다.** 빠진 답을 직접 확인해 채우지 않습니다 (ADR-0072 · ADR-0081).'

  test('판정 역할 문서가 통합 · E2E 해당 없음의 사유를 읽는 항목을 test.e2e.result 항목 바로 뒤에 적는다', () => {
    const source = read('capabilities/review/agents/review.md')
    const between = `\`test.e2e.result\` 또는 해당 없음 판정(\`test.e2e.applicability: not-applicable\`) ${SKIP_REASON_ITEM} - 안내가 「해당 없음 승인 면제」`
    assert.equal(fold(source).includes(between), true)
  })

  test('U33 게이트 문서 본문이 e2e의 면제 문단을 담고 integration에는 면제가 없다고 말한다', () => {
    const gate = fold(read('workflows/gates/require-test-evidence.md'))
    assert.equal(gate.includes('**`e2e`의 `not-applicable`에는 면제가 하나 있다** (ADR-0081).'), true, '첫 문장')
    assert.equal(gate.includes('`integration`에는 면제가 없다.'), true)
  })

  test('U34 change-light의 설명은 다섯 문장 그대로다', () => {
    const { description } = parseYaml(read('workflows/change-light.yaml'))
    assert.equal(
      fold(String(description)).trim(),
      '통합 경계와 사용자 여정을 건드리지 않는 변경을 unit → ui 두 계층의 red-green으로 끝낸다. 프로파일이 사람이 보는 출력을 통합 · E2E 계층에 배정한 저장소에서는 그 출력을 바꾸는 변경을 이 흐름으로 시작하지 않는다. 시작 전에 계약 고정 역할 문서의 통합 계층 두 질문에 답해 본다 (ADR-0072). 요구사항 단계가 없고 integration · e2e 단계가 없다. 계약 고정에서 integration · e2e가 둘 다 해당 없음으로 판정되지 않으면 이 흐름을 쓰지 않고 change로 옮긴다 (ADR-0045).',
    )
  })

  test('U34 approval-record를 전이 조건으로 둔 곳은 unit 해당 없음 갈래의 단계, bugfix-light의 review, rollout의 apply뿐이다', () => {
    const found = []
    for (const wf of realFlows) {
      for (const step of wf?.steps ?? []) {
        const conditions = [...(step.expect ?? []), ...(step.expectAnyOf ?? []).flatMap((group) => group?.conditions ?? [])]
        if (conditions.some((c) => c?.evidence === 'approval-record')) found.push(`${wf.id}/${step.id}`)
      }
    }
    // unit 해당 없음 갈래(ADR-0087)를 둔 세 흐름의 단계. review는 change-light의 expect에 있던 것과 겹친다.
    const unitSkipSteps = (design, implementation) => [
      'logic-scaffold', design, 'unit-red', implementation, 'unit-green', 'ui-scaffold', 'review',
    ]
    const unitSkip = [
      ['change', unitSkipSteps('unit-design', 'logic')],
      ['bugfix', unitSkipSteps('unit-reproduction', 'logic-fix')],
      ['change-light', unitSkipSteps('unit-design', 'logic')],
    ].flatMap(([flow, ids]) => ids.map((id) => `${flow}/${id}`))
    assert.deepEqual(found.sort(), [...unitSkip, 'bugfix-light/review', 'rollout/apply'].sort())
  })
}

test('matchesFilePattern: 가운데 `**`가 여럿인 패턴도 맞지 않는 경로를 금방 거절한다', async () => {
  const { matchesFilePattern } = await import('../briefing/cross-check.mjs')
  const pattern = `${'**/a/'.repeat(10)}**/z`
  const dirs = 'a/'.repeat(40)
  assert.equal(matchesFilePattern(`${dirs}leaf`, pattern), false)
  assert.equal(matchesFilePattern(`${dirs}z`, pattern), true)
  assert.equal(matchesFilePattern('docs', 'docs/**'), false)
  assert.equal(matchesFilePattern('docs/a/b.md', 'docs/**'), true)
})

test('findExemption: 변경을 대조하지 않는 자리의 프로파일은 면제하지 않는다', async () => {
  const { findExemption, refusalLine } = await import('../briefing/exemption.mjs')
  const file = '.claude/agent-memory/spec/profile.yaml'
  const finding = findExemption({
    patterns: ['**'], profileFiles: [file], changes: { files: ['docs/a.md'] }, head: { topLevel: true, committed: [file] },
  })
  assert.deepEqual(finding, { exempt: false, reason: 'profile-unwatched', detail: file })
  assert.ok(refusalLine(finding).includes('대조하지 않는 자리'))
})

{
  const refreezeFs = await import('node:fs')
  const refreezeRead = (path) => refreezeFs.readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8')
  const refreezeFold = (text) => text.replace(/\s+/g, ' ')
  const SPEC_PATH = 'capabilities/specification/agents/spec.md'
  const TESTER_PATH = 'capabilities/test-design/agents/tester.md'

  const A1 = '**테스트 계획에 이미 있는 코드의 출력을 옮겨 적을 때는 지금 코드를 돌려 본 것을 적습니다.**'
  const A2 = '출력 글자 · 종료 코드 · 들여쓰기가 그렇습니다.'
  const A3 = '돌려 볼 수 없으면 글자를 고정하지 않고 무엇을 단언하는지만 적습니다.'
  const B1 = '**어느 테스트가 껍데기에서 실패하고 어느 것이 통과하는지의 예상은 계약의 고정 내용이 아닙니다.**'
  const B2 = '적더라도 예상이라고 밝히고, 예상과 다르다는 것만으로는 계약 고정으로 되돌릴 까닭이 아니라고 함께 적습니다.'
  const B3 = 'red인지의 판정은 테스트를 실행하는 쪽의 것입니다.'
  const R0 = '## 다시 고정할 때'
  const R1 = '되돌아와 계약을 고칠 때는 고친 곳만 보고 끝내지 않습니다.'
  const R2 = '1. 그 계약으로 이미 쓰인 테스트가 있으면 고친 계약과 견주어 돌려 봅니다. 무엇을 돌렸고 무엇이 맞았는지를 `contract-diff` 원본에 적습니다.'
  const R3 = '2. 고친 절이 계약의 다른 절(규칙 · 예시 · 테스트 계획)과 맞는지 다시 봅니다.'
  const T1 = '- **자기가 쓴 테스트가 읽히고 도는지, 계약과 맞는지 보려고 돌려 볼 수 있습니다.** 그 결과를 증거로 적지 않고, red 여부를 판정하지도 않습니다 — `test.<layer>.red-proof` 증거는 이 층이 만드는 것이 아닙니다.'
  const T2 = '- 돌려 본 결과가 계약에 적힌 실패 · 통과 예상과 다르면, 계약의 고정 내용(규칙 · 입출력)과 어긋날 때만 되돌릴 까닭입니다. 예상과만 다르면 그 사실을 반환에 적고 계속합니다.'
  const T3 = '4. 작성한 테스트가 **문법적으로 유효하고 러너가 수집할 수 있는 상태**인지 확인합니다. 돌려 보았더라도 통과/실패 판정은 하지 않습니다.'
  const DEVIATION = '- 계약과 어긋나는 것을 발견하면 스스로 맞추지 않습니다. 그 사실을 반환해 계약 고정 단계로 되돌리게 합니다.'

  const orderOf = (text, sentences) => sentences.map((sentence) => text.indexOf(sentence))
  const assertAllIn = (text, sentences) =>
    sentences.forEach((sentence) => assert.equal(text.includes(sentence), true, sentence.slice(0, 40)))
  const assertAscending = (positions, message) => assert.deepEqual(positions, [...positions].sort((a, b) => a - b), message)

  test('refreeze U1 계약 고정 역할 문서에 기존 출력을 옮길 때의 세 문장이 이 순서로 있고 unit 문단 뒤 · 문서 영향 판정 앞이다', () => {
    const spec = refreezeFold(refreezeRead(SPEC_PATH))
    assertAllIn(spec, [A1, A2, A3])
    assertAscending(orderOf(spec, [A1, A2, A3]), 'A1 – A3의 순서')
    const unit = spec.indexOf('동작 변경 작업의 unit은 `not-applicable`로 둘 수 없습니다.')
    const impact = spec.indexOf('4. 문서 영향 판정')
    assert.equal(unit >= 0 && impact >= 0, true, '앞뒤 문장이 그대로 있다')
    assert.equal(unit < spec.indexOf(A1), true, 'A1은 unit 문단 뒤')
    assert.equal(spec.indexOf(A3) < impact, true, 'A3은 문서 영향 판정 앞')
  })

  test('refreeze U2 계약 고정 역할 문서에 예상의 지위를 말하는 세 문장이 이 순서로 있고 A3 뒤 · 문서 영향 판정 앞이다', () => {
    const spec = refreezeFold(refreezeRead(SPEC_PATH))
    assertAllIn(spec, [B1, B2, B3])
    assertAscending(orderOf(spec, [B1, B2, B3]), 'B1 – B3의 순서')
    assert.equal(spec.includes(A3), true, 'A3이 있다')
    assert.equal(spec.indexOf(A3) < spec.indexOf(B1), true, 'B1은 A3 뒤')
    const impact = spec.indexOf('4. 문서 영향 판정')
    assert.equal(impact >= 0 && spec.indexOf(B3) < impact, true, 'B3은 문서 영향 판정 앞')
  })

  test('refreeze U3 계약 고정 역할 문서에 다시 고정할 때 절이 요약 뒤 · 제약 앞에 있다', () => {
    const source = refreezeRead(SPEC_PATH)
    assert.equal(source.split('\n').filter((line) => line === R0).length, 1, '제목 줄이 한 줄로 있다')
    const spec = refreezeFold(source)
    assertAllIn(spec, [R1, R2, R3])
    assertAscending(orderOf(spec, [R1, R2, R3]), 'R1 – R3의 순서')
    const summary = spec.indexOf('5. 계약 고정 요약')
    const constraints = spec.indexOf('## 제약 (반드시 지킬 것)')
    assert.equal(summary >= 0 && constraints >= 0, true, '앞뒤 제목이 그대로 있다')
    assert.equal(summary < spec.indexOf(R1), true, 'R1은 계약 고정 요약 뒤')
    assert.equal(spec.indexOf(R3) < constraints, true, 'R3은 제약 앞')
  })

  test('refreeze U4 테스트 작성 역할 문서의 경계 첫 불릿이 돌려 볼 수 있다는 문장으로 바뀌었다', () => {
    const tester = refreezeFold(refreezeRead(TESTER_PATH))
    assert.equal(tester.split(T1).length - 1, 1, 'T1이 정확히 한 번')
    assert.equal(tester.includes('테스트를 실행하지 않습니다'), false)
    assert.equal(tester.includes('실행 결과를 해석하지도'), false)
  })

  test('refreeze U5 테스트 작성 역할 문서에 예상과만 다른 결과의 처리가 어긋남 불릿 뒤 · 작업 순서 앞에 있다', () => {
    const tester = refreezeFold(refreezeRead(TESTER_PATH))
    assert.equal(tester.includes(T2), true, 'T2')
    const deviation = tester.indexOf(DEVIATION)
    const order = tester.indexOf('## 2. 호출되면 (작업 순서)')
    assert.equal(deviation >= 0 && order >= 0, true, '앞뒤 문장이 그대로 있다')
    assert.equal(deviation < tester.indexOf(T2), true, 'T2는 어긋남 불릿 뒤')
    assert.equal(tester.indexOf(T2) < order, true, 'T2는 작업 순서 앞')
  })

  test('refreeze U6 테스트 작성 역할 문서의 작업 순서 4번이 돌려 보아도 판정하지 않는다고 말한다', () => {
    const tester = refreezeFold(refreezeRead(TESTER_PATH))
    assert.equal(tester.includes(T3), true, 'T3')
    assert.equal(tester.includes('인지까지만'), false)
  })

  test('refreeze U7 두 소스에 다른 capability 폴더 이름과 단계 id가 없다', () => {
    const folders = refreezeFs
      .readdirSync(new URL('../../capabilities/', import.meta.url), { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
    const sources = [
      { path: SPEC_PATH, own: 'specification' },
      { path: TESTER_PATH, own: 'test-design' },
    ]
    const hits = []
    for (const { path, own } of sources) {
      const text = refreezeRead(path)
      for (const folder of folders.filter((name) => name !== own)) {
        if (text.includes(`\`${folder}\``)) hits.push(`${path}: \`${folder}\``)
      }
      for (const match of text.match(/\b(unit|ui|integration|e2e)-(red|green)\b/g) ?? []) hits.push(`${path}: ${match}`)
    }
    assert.deepEqual(hits, [])
  })
}

{
  const {
    isMootRedStep,
    mootCandidatesOf,
    renderMootCandidates,
    buildStepBriefing: buildBrief,
    renderStepBriefing: renderBrief,
    RECORD_NEXT_HINT: NEXT_HINT,
  } = await import('../briefing/step.mjs')
  const { recordPositions, readEvidenceRecords: readRecords } = await import('../briefing/evidence.mjs')
  const { loadCapabilities: loadCaps } = await import('../briefing/load.mjs')
  const { readFileSync } = await import('node:fs')

  const wfOf = (name) => parseYaml(readFileSync(new URL(`../../workflows/${name}.yaml`, import.meta.url), 'utf8'))
  const change = wfOf('change')
  const bugfix = wfOf('bugfix')
  const changeLight = wfOf('change-light')
  const caps = loadCaps()
  const idsOf = (wf) => wf.steps.map((s) => s.id)

  const TITLE = 'moot의 근거로 지목할 수 있는 앞 단계'
  const DESC =
    '  모든 테스트가 첫 실행부터 통과하면 moot의 근거로 이 가운데 통과를 만든 것을 지목한다 — 고르는 것은 역할이고, 이 목록은 판정이 아니다 (ADR-0012)'
  const NONE = '지목할 앞 단계가 없다 — 첫 실행부터 통과하면 moot가 성립하지 않는다 (ADR-0012)'
  const candLine = (step, summary, position, origin) => `  ${step} — ${summary}  (증거 파일 #${position} · ${origin})`

  const cf = (step, summary, extra = {}) => ({ kind: 'changed-files', status: 'recorded', step, summary, ...extra })
  const spec = (layer, status) => ({ kind: `test.${layer}.applicability`, status, step: 'specification' })

  test('isMootRedStep U1: 실제 change · bugfix는 integration-red · e2e-red만 true이고 change-light는 전부 false다', () => {
    for (const [name, wf] of [['change', change], ['bugfix', bugfix]]) {
      const got = Object.fromEntries(idsOf(wf).map((id) => [id, isMootRedStep(wf, id)]))
      const trues = Object.keys(got).filter((id) => got[id])
      assert.deepEqual(trues, ['integration-red', 'e2e-red'], name)
    }
    assert.equal(isMootRedStep(change, 'no-such-step'), false)
    assert.deepEqual(idsOf(changeLight).filter((id) => isMootRedStep(changeLight, id)), [])
  })

  test('isMootRedStep U2: expect와 expectAnyOf의 조건을 같이 세고 모양이 틀린 입력은 false이며 던지지 않는다', () => {
    const mootCond = { evidence: 'test.x-y.red-proof', status: 'moot', from: 'r' }
    assert.equal(isMootRedStep({ steps: [{ id: 'n', expect: [mootCond] }] }, 'r'), true)
    assert.equal(isMootRedStep({ steps: [{ id: 'n', expectAnyOf: [{ conditions: [mootCond] }] }] }, 'r'), true)
    assert.equal(isMootRedStep({ steps: [{ id: 'n', expect: [{ ...mootCond, status: 'confirmed' }] }] }, 'r'), false)
    assert.equal(isMootRedStep({ steps: [{ id: 'n', expect: [{ ...mootCond, evidence: 'changed-files' }] }] }, 'r'), false)
    assert.equal(isMootRedStep({ steps: [{ id: 'n', expect: [{ evidence: mootCond.evidence, status: 'moot' }] }] }, 'r'), false)
    assert.equal(isMootRedStep({ steps: [{ id: 'n', expect: [mootCond] }] }, 'other'), false)
    const odd = { steps: [{ id: 'n', expect: [null, 'x', mootCond], expectAnyOf: [null, { conditions: 'x' }, { conditions: [null] }] }, null] }
    assert.equal(isMootRedStep(odd, 'r'), true)
    assert.equal(isMootRedStep(undefined, 'r'), false)
    assert.equal(isMootRedStep({ steps: 'x' }, 'r'), false)
    assert.equal(isMootRedStep({ steps: [{ id: 'n', expect: [mootCond] }] }, ''), false)
    assert.equal(isMootRedStep({ steps: [{ id: 'n', expect: [mootCond] }] }, undefined), false)
  })

  const ORDER = ['a', 'b', 'c', 'red', 'd']
  const candOf = (step, summary, position, extra = {}) => ({ step, summary, artifact: null, position, ...extra })

  test('mootCandidatesOf U3: 후보는 order 순서이고 앞 단계의 changed-files만이며 position은 positions의 값이다', () => {
    const evidence = [cf('b'), cf('a'), cf('d'), cf('red'), { kind: 'test.unit.result', status: 'passed', step: 'c' }]
    const got = mootCandidatesOf({ order: ORDER, stepId: 'red', evidence, positions: [11, 12, 13, 14, 15] })
    assert.deepEqual(got, { candidates: [candOf('a', null, 12), candOf('b', null, 11)] })
  })

  test('mootCandidatesOf U4: 같은 단계가 여러 번이면 마지막 기록만 남는다', () => {
    const evidence = [cf('a', '첫'), cf('b'), cf('a', '다시')]
    const got = mootCandidatesOf({ order: ORDER, stepId: 'red', evidence, positions: [21, 22, 23] })
    assert.deepEqual(got, { candidates: [candOf('a', '다시', 23), candOf('b', null, 22)] })
  })

  test('mootCandidatesOf U5: 요약은 첫 줄을 다듬고 원본은 첫째와 others로 나타난다', () => {
    const evidence = [
      cf('a', '  첫 줄  \n둘째 줄', { artifact: 'x.md' }),
      cf('b', '   '),
      cf('c', 5, { artifact: 'p.md', artifacts: ['q.md'] }),
    ]
    const got = mootCandidatesOf({ order: ORDER, stepId: 'red', evidence, positions: [1, 2, 3] })
    assert.deepEqual(got, {
      candidates: [
        { step: 'a', summary: '첫 줄', artifact: 'x.md', position: 1 },
        { step: 'b', summary: null, artifact: null, position: 2 },
        { step: 'c', summary: null, artifact: 'p.md', others: 1, position: 3 },
      ],
    })
    assert.equal(got !== null && 'others' in got.candidates[0], false)
  })

  test('mootCandidatesOf U6: 후보가 없으면 null이 아니라 빈 목록이다', () => {
    const none = { candidates: [] }
    const run = (evidence) => mootCandidatesOf({ order: ORDER, stepId: 'red', evidence, positions: evidence.map((_, i) => i + 1) })
    assert.deepEqual(run([]), none)
    assert.deepEqual(run([cf('d')]), none)
    assert.deepEqual(run([cf('red')]), none)
    assert.deepEqual(run([{ kind: 'changed-files', status: 'recorded' }, cf('zzz')]), none)
    assert.deepEqual(run([{ kind: 'test.unit.result', status: 'passed', step: 'a' }]), none)
  })

  test('mootCandidatesOf U7: status와 workflow는 보지 않는다', () => {
    const evidence = [cf('a', 'x', { status: 'failed' }), cf('b', 'y', { workflow: 'other' })]
    const got = mootCandidatesOf({ order: ORDER, stepId: 'red', evidence, positions: [1, 2] })
    assert.deepEqual(got, { candidates: [candOf('a', 'x', 1), candOf('b', 'y', 2)] })
  })

  test('mootCandidatesOf U8: 입력이 모자라거나 모양이 틀리면 null이고 던지지 않는다', () => {
    const ok = { order: ORDER, stepId: 'red', evidence: [cf('a')], positions: [1] }
    assert.notEqual(mootCandidatesOf(ok), null)
    assert.equal(mootCandidatesOf({ ...ok, order: 'x' }), null)
    assert.equal(mootCandidatesOf({ ...ok, evidence: null }), null)
    assert.equal(mootCandidatesOf({ ...ok, positions: undefined }), null)
    assert.equal(mootCandidatesOf({ ...ok, positions: [1, 2] }), null)
    assert.equal(mootCandidatesOf({ ...ok, stepId: 'zzz' }), null)
    assert.equal(mootCandidatesOf({}), null)
    assert.equal(mootCandidatesOf(), null)
  })

  test('recordPositions U9: 대조에서 빠진 항목도 세어 남는 레코드의 자리를 1부터 준다', () => {
    const R1 = { kind: 'k', status: 's' }
    const R2 = { kind: 'k2', status: 's2' }
    const list = [null, { kind: 'k' }, R1, 'x', R2]
    assert.deepEqual(recordPositions({ evidence: list }), [3, 5])
    assert.deepEqual(recordPositions(list), [3, 5])
    for (const doc of [undefined, null, {}, { evidence: 'x' }]) assert.deepEqual(recordPositions(doc), [])
    const docs = [{ evidence: list }, list, { evidence: [R1, R2] }, [], null]
    for (const doc of docs) assert.equal(recordPositions(doc).length, readRecords(doc).records.length)
    assert.deepEqual(Object.keys(readRecords({ evidence: list })), ['records', 'malformed'])
  })

  const A = 'a.md'
  const three = [
    { step: 'logic', summary: '로직 다시', artifact: '.harness/runs/r1/logic-2.md', position: 5 },
    { step: 'ui-implementation', summary: null, artifact: null, position: 2 },
    { step: 'integration-design', summary: '통합 테스트', artifact: A, others: 2, position: 3 },
  ]

  test('renderMootCandidates U10: 후보가 있으면 빈 줄 · 제목 · 설명 · 후보 줄이 이 순서다', () => {
    const lines = renderMootCandidates({ candidates: three })
    assert.deepEqual(lines, [
      '',
      `${TITLE}  (3개)`,
      DESC,
      candLine('logic', '로직 다시', 5, '원본 .harness/runs/r1/logic-2.md'),
      candLine('ui-implementation', '요약 없음', 2, '원본 경로 없음'),
      candLine('integration-design', '통합 테스트', 3, `원본 ${A} 외 2개`),
    ])
    assert.equal(lines[2]?.includes('통과를 만든 것을 지목한다') && lines[2].includes('고르는 것은 역할'), true)
  })

  test('renderMootCandidates U11: 후보가 없으면 두 줄이고 알 수 없는 입력은 빈 목록이다', () => {
    assert.deepEqual(renderMootCandidates({ candidates: [] }), ['', NONE])
    for (const input of [null, undefined, {}, { candidates: 'x' }]) assert.deepEqual(renderMootCandidates(input), [])
    assert.deepEqual(renderMootCandidates(), [])
  })

  const L = (step, summary, extra = {}) => cf(step, summary, extra)
  const EVIDENCE = [
    L('logic', '첫 로직'),
    L('ui-implementation', '화면 배선'),
    L('integration-design', '통합 테스트'),
    L('integration-implementation', '통합 구현'),
    L('logic', '로직 다시'),
    L('e2e-design', 'E2E 테스트'),
  ]
  const POS = [1, 2, 3, 4, 5, 6]
  const brief = (wf, stepId, evidence, evidencePositions, extra = {}) =>
    buildBrief({ workflow: wf, stepId, capabilities: caps, evidence, evidencePositions, ...extra })
  const summarize = (b) => (b?.mootCandidates?.candidates ?? []).map((c) => [c.step, c.summary, c.position])

  test('buildStepBriefing U12: moot를 받는 red 단계에 앞 단계의 마지막 기록이 순서대로 실린다', () => {
    const integ = brief(change, 'integration-red', EVIDENCE, POS)
    assert.ok(integ)
    assert.deepEqual(summarize(integ), [
      ['logic', '로직 다시', 5],
      ['ui-implementation', '화면 배선', 2],
      ['integration-design', '통합 테스트', 3],
    ])
    const e2e = brief(change, 'e2e-red', EVIDENCE, POS)
    assert.ok(e2e)
    assert.deepEqual(summarize(e2e), [
      ['logic', '로직 다시', 5],
      ['ui-implementation', '화면 배선', 2],
      ['integration-design', '통합 테스트', 3],
      ['integration-implementation', '통합 구현', 4],
      ['e2e-design', 'E2E 테스트', 6],
    ])
    const fix = brief(bugfix, 'integration-red', [L('logic-fix', '고침'), L('integration-reproduction', '재현 테스트')], [1, 2])
    assert.ok(fix)
    assert.deepEqual(summarize(fix), [['logic-fix', '고침', 1], ['integration-reproduction', '재현 테스트', 2]])
  })

  test('buildStepBriefing U13: 앞 단계의 기록이 없으면 빈 후보 목록이 실린다', () => {
    const b = brief(change, 'integration-red', [spec('integration', 'applicable')], [1])
    assert.ok(b)
    assert.deepEqual(b.mootCandidates, { candidates: [] })
  })

  test('buildStepBriefing U14: 자리를 넘기지 않았거나 moot를 받지 않는 단계거나 넘어가는 red면 키가 없다', () => {
    const has = (b) => {
      assert.ok(b)
      return 'mootCandidates' in b
    }
    assert.equal(has(brief(change, 'integration-red', EVIDENCE, undefined)), false)
    assert.equal(has(buildBrief({ workflow: change, stepId: 'integration-red', capabilities: caps })), false)
    assert.equal(has(brief(change, 'integration-red', EVIDENCE, [1, 2])), false)
    const withheld = ['unit-red', 'ui-red', 'integration-design', 'integration-implementation', 'integration-green', 'e2e-green', 'specification', 'review']
    for (const id of withheld) assert.equal(has(brief(change, id, EVIDENCE, POS)), false, `change ${id}`)
    for (const id of ['unit-red', 'ui-red']) assert.equal(has(brief(bugfix, id, EVIDENCE, POS)), false, `bugfix ${id}`)
    const skipped = brief(change, 'integration-red', [...EVIDENCE, spec('integration', 'not-applicable')], [...POS, 7])
    assert.equal(has(skipped), false)
    const profiles = [
      {
        id: 'p',
        workflowExtensions: [
          { workflow: '*', insert: [{ id: 'audit', runner: 'auditor', mode: 'after', anchorCapability: 'test-design', anchorStep: 'integration-design' }] },
        ],
      },
    ]
    assert.equal(has(brief(change, 'audit', EVIDENCE, POS, { profiles })), false)
  })

  test('buildStepBriefing U15: mootCandidates 키만 빼면 자리를 주지 않은 브리핑과 같다', () => {
    for (const id of ['integration-red', 'e2e-red']) {
      const withPositions = brief(change, id, EVIDENCE, POS)
      assert.ok(withPositions)
      assert.ok('mootCandidates' in withPositions, `${id} 키가 있다`)
      const { mootCandidates, ...rest } = withPositions
      assert.deepEqual(rest, brief(change, id, EVIDENCE, undefined))
    }
  })

  const withoutKey = (b) => {
    const { mootCandidates, ...rest } = b
    return rest
  }

  test('renderStepBriefing U16: 후보 줄은 적는 법 줄 뒤 · 내는 토큰 앞에 놓이고 지우면 키 없는 렌더와 같다', () => {
    const b = brief(change, 'integration-red', EVIDENCE, POS)
    assert.ok(b && b.mootCandidates)
    const text = renderBrief(b)
    const lines = text.split('\n')
    const at = lines.indexOf(`${TITLE}  (3개)`)
    assert.ok(at >= 2, '제목 줄이 있다')
    assert.equal(lines[at - 1], '')
    assert.ok(at >= 3, '적는 법 줄과 hint 줄이 앞에 있다')
    assert.equal(lines[at - 3].startsWith('  적는 법    '), true)
    assert.equal(lines[at - 2], NEXT_HINT)
    assert.equal(lines[at + 1], DESC)
    assert.equal(lines[at + 5], '')
    assert.equal(lines[at + 6], '내는 토큰')
    const block = renderMootCandidates(b.mootCandidates).join('\n')
    assert.equal(text.replace(`\n${block}`, ''), renderBrief(withoutKey(b)))
  })

  test('renderStepBriefing U17: 후보가 없으면 없음 줄 앞에 빈 줄이 있고 그 두 줄을 지우면 키 없는 렌더와 같다', () => {
    const b = brief(change, 'integration-red', [spec('integration', 'applicable')], [1])
    assert.ok(b && b.mootCandidates)
    const text = renderBrief(b)
    const lines = text.split('\n')
    const at = lines.indexOf(NONE)
    assert.ok(at >= 1, '없음 줄이 있다')
    assert.equal(lines[at - 1], '')
    assert.equal(text.replace(`\n\n${NONE}`, ''), renderBrief(withoutKey(b)))
  })
}

// ---------------------------------------------------------------- 옮겨 적기 모양과 단계 안내의 역할 아래 줄
{
  const stepMod = await import('../briefing/step.mjs')
  const { transcriptionFileName, transcriptionHeader, hasExecOriginal, transcriptionLines, TRANSCRIPTION_ADDENDUM_HEADING } = stepMod
  const { loadCapabilities, loadProfiles, ROOT: harnessRoot } = await import('../briefing/load.mjs')
  const { readFileSync } = await import('node:fs')
  const { join } = await import('node:path')

  const INDENT = ' '.repeat(13)
  const TOOLLESS_1 = `${INDENT}도구가 없다 — 글로 반환한다. 증거 원본 파일은 부른 쪽이 반환을 그대로 옮겨 적는다`
  const TOOLLESS_2 = `${INDENT}읽을 것도 파일 경로가 아니라 글로 넘긴다`
  const TOOLLESS_3 = `${INDENT}넘기는 글은 요청 원문과 그 뒤 사용자가 준 답 · 확인, 프로파일이 선언한 사실뿐이다 — 그 글을 만들려고 제품 코드 · 테스트를 읽지 않고, 원인이나 코드 위치를 묻지 않는다. 코드 조사는 뒤 단계의 역할이 한다 (ADR-0090)`
  const READ_ONLY = `${INDENT}Write · Edit 도구가 없다 — 역할이 증거 원본 파일을 남기지 않았으면 부른 쪽이 반환을 그대로 옮겨 적는다`
  const MEMORY_WRITES = `${INDENT}Write · Edit를 선언하지 않았지만 메모리 설정 때문에 Claude Code 실행 환경이 쓰기 도구를 준다 — 역할이 증거 원본 파일을 남기지 않았으면 부른 쪽이 반환을 그대로 옮겨 적는다`
  const EXEC_1 = `${INDENT}Write · Edit 도구가 없다 — test.<layer>.result · test.<layer>.red-proof · test.final.result의 원본은 npm run exec이 쓴 실행 출력 파일로 충분하다. 해석은 기록의 summary에 적는다`
  const EXEC_2 = `${INDENT}해석이 summary 한 줄에 다 들어가지 않거나 npm run exec이 원본을 쓰지 못했으면 부른 쪽이 반환을 그대로 옮겨 적는다`
  const HOW = (a, s) =>
    `${INDENT}옮겨 적을 때  실행 폴더의 return-${s}.md — 첫 줄 「옮겨 적음 — ${a}의 반환 · 단계 ${s} · <YYYY-MM-DD>」, 반환 본문은 고치지 않는다, 부른 쪽이 더한 것은 본문 뒤 「## 덧붙인 것」 절에만 (docs/operations.md §1.4.2)`
  const HOW_BLANK = HOW('<역할 agent id>', '<단계 id>')
  const fold = (text) => text.replace(/\s+/g, ' ').trim()
  const readRepo = (path) => readFileSync(join(harnessRoot, path), 'utf8')
  const ctx = (over = {}) => ({ step: 'review', leavesArtifact: true, execOriginal: false, ...over })

  test('transcription U1 transcriptionFileName: 단계 id로 return-<id>.md를 만들고 비정상 입력은 null이다', () => {
    assert.equal(transcriptionFileName('review'), 'return-review.md')
    assert.equal(transcriptionFileName('unit-red'), 'return-unit-red.md')
    for (const bad of ['', undefined, null, 3]) assert.equal(transcriptionFileName(bad), null)
  })

  test('transcription U2 transcriptionHeader: 머리 줄을 만들고 빈 값은 자리표시로 채운다', () => {
    assert.equal(
      transcriptionHeader({ agent: 'review', step: 'review', date: '2026-12-14' }),
      '옮겨 적음 — review의 반환 · 단계 review · 2026-12-14',
    )
    assert.equal(transcriptionHeader({}), '옮겨 적음 — <역할 agent id>의 반환 · 단계 <단계 id> · <YYYY-MM-DD>')
    assert.equal(
      transcriptionHeader({ agent: 'discussion', step: 'requirements' }),
      '옮겨 적음 — discussion의 반환 · 단계 requirements · <YYYY-MM-DD>',
    )
  })

  test('transcription U3 덧붙임 절 제목', () => {
    assert.equal(TRANSCRIPTION_ADDENDUM_HEADING, '## 덧붙인 것')
  })

  test('transcription U4 hasExecOriginal: 돌리는 법 줄이 나오는 안내만 true다', () => {
    const command = { key: 'test.unit', command: 'node x' }
    assert.equal(hasExecOriginal({ command, step: 'unit-red' }), true)
    assert.equal(hasExecOriginal({ command, step: 'unit-red', passThrough: { reason: 'not-applicable', layer: 'e2e' } }), false)
    assert.equal(hasExecOriginal({ command: { key: 'test.unit', command: null }, step: 'unit-red' }), false)
    assert.equal(hasExecOriginal({ command: { key: 'test.unit', targets: [{ name: 'a', command: 'x' }] }, step: 'final-verification' }), true)
    assert.equal(hasExecOriginal({ step: 'final-verification', rerun: [{ layer: 'unit', key: 'test.unit', command: 'x' }] }), true)
    assert.equal(
      hasExecOriginal({
        step: 'final-verification',
        rerun: [{ layer: 'unit', key: 'test.unit', command: 'x', notApplicable: true }, { layer: 'e2e', key: 'test.e2e', command: null }],
      }),
      false,
    )
    for (const none of [null, undefined, {}]) assert.equal(hasExecOriginal(none), false)
  })

  test('transcription U5 transcriptionLines: 도구 없는 역할은 toolless 세 줄과 옮겨 적을 때 줄이다', () => {
    assert.deepEqual(
      transcriptionLines({ id: 'discussion', toolless: true }, ctx({ step: 'requirements' })),
      [TOOLLESS_1, TOOLLESS_2, TOOLLESS_3, HOW('discussion', 'requirements')],
    )
  })

  test('transcription U6 transcriptionLines: 읽기 전용 역할은 execOriginal이 거짓이면 readOnly 줄과 옮겨 적을 때 줄이다', () => {
    assert.deepEqual(
      transcriptionLines({ id: 'review', readOnly: true }, ctx()),
      [READ_ONLY, HOW('review', 'review')],
    )
  })

  test('transcription U7 transcriptionLines: 읽기 전용 역할은 execOriginal이 참이면 실행 출력 두 줄이고 readOnly 줄이 없다', () => {
    const lines = transcriptionLines({ id: 'test-runner', readOnly: true }, ctx({ step: 'unit-red', execOriginal: true }))
    assert.deepEqual(lines, [EXEC_1, EXEC_2, HOW('test-runner', 'unit-red')])
    assert.equal(lines.includes(READ_ONLY), false)
  })

  test('transcription U8 transcriptionLines: memoryWrites는 execOriginal과 무관하게 같다', () => {
    for (const execOriginal of [false, true]) {
      assert.deepEqual(
        transcriptionLines({ id: 'git-operator', memoryWrites: true }, ctx({ step: 'commit', execOriginal })),
        [MEMORY_WRITES, HOW('git-operator', 'commit')],
      )
    }
  })

  test('transcription U9 transcriptionLines: 원본이 필수가 아니거나 플래그가 없으면 빈 배열이다', () => {
    for (const flag of ['toolless', 'readOnly', 'memoryWrites']) {
      assert.deepEqual(transcriptionLines({ id: 'a', [flag]: true }, ctx({ leavesArtifact: false })), [])
    }
    assert.deepEqual(transcriptionLines({ id: 'a' }, ctx()), [])
  })

  test('transcription U10 transcriptionLines: step과 agent id가 없으면 자리표시이고 옛 문구가 섞이지 않는다', () => {
    const lines = transcriptionLines({ readOnly: true }, { leavesArtifact: true, execOriginal: false })
    assert.deepEqual(lines, [READ_ONLY, HOW_BLANK])
    assert.ok(lines[1].includes('return-<단계 id>.md'))
    assert.ok(lines[1].includes('옮겨 적음 — <역할 agent id>의 반환 · 단계 <단계 id> · <YYYY-MM-DD>'))
    assert.equal(/파일을 쓰는 도구|남기지 못하면|읽을 것도|도구가 없다/.test(lines[1]), false)
    const exec = transcriptionLines({ readOnly: true }, { leavesArtifact: true, execOriginal: true })
    assert.deepEqual(exec, [EXEC_1, EXEC_2, HOW_BLANK])
    assert.equal(/파일을 쓰는 도구|남기지 못하면|읽을 것도/.test(exec[1]), false)
  })

  const execBrief = (profiles) => {
    const caps = new Map([
      [
        'role',
        {
          entrypoints: { agents: [{ id: 'role', tools: ['Read', 'Bash'] }] },
          variants: { unit: { commandKey: 'test.unit', evidence: [{ kind: 'k', required: true, artifactRequired: true }] } },
        },
      ],
    ])
    const wf = { id: 'change', steps: [{ id: 'unit-red', capability: 'role', variant: 'unit' }] }
    return renderStepBriefing(buildStepBriefing({ workflow: wf, stepId: 'unit-red', capabilities: caps, profiles })).split('\n')
  }
  const after = (lines, agentId, count) => {
    const at = lines.findIndex((l) => l.includes(`agent: ${agentId}`))
    assert.ok(at >= 0, `${agentId} agent 줄이 있다`)
    return lines.slice(at + 1, at + 1 + count)
  }

  test('transcription U11 renderStepBriefing: agent 줄 다음에 명령이 없으면 readOnly + 옮겨 적을 때, 있으면 실행 출력 두 줄 + 옮겨 적을 때', () => {
    const without = execBrief([])
    assert.deepEqual(after(without, 'role', 2), [READ_ONLY, HOW('role', 'unit-red')])
    const profiles = [{ id: 'x', kind: 'repository', commands: { 'test.unit': { command: 'node x' } } }]
    const withCommand = execBrief(profiles)
    assert.deepEqual(after(withCommand, 'role', 3), [EXEC_1, EXEC_2, HOW('role', 'unit-red')])
    assert.equal(withCommand.includes(READ_ONLY), false)
  })

  test('transcription U12 실제 선언과 흐름: 단계마다 정해진 줄이 agent 줄 다음에 나온다', () => {
    const capabilities = loadCapabilities()
    const change = parseYaml(readRepo('workflows/change.yaml'))
    const linesOf = (stepId, profiles) => {
      const b = buildStepBriefing({ workflow: change, stepId, capabilities, profiles })
      assert.ok(b, stepId)
      return renderStepBriefing(b).split('\n')
    }
    assert.deepEqual(after(linesOf('requirements'), 'discussion', 4), [TOOLLESS_1, TOOLLESS_2, TOOLLESS_3, HOW('discussion', 'requirements')])
    assert.deepEqual(after(linesOf('review'), 'review', 2), [READ_ONLY, HOW('review', 'review')])
    assert.deepEqual(after(linesOf('commit'), 'git-operator', 2), [MEMORY_WRITES, HOW('git-operator', 'commit')])
    const profiles = loadProfiles([join(harnessRoot, '.agent-harness', 'profile.yaml')])
    for (const stepId of ['unit-red', 'final-verification']) {
      const lines = linesOf(stepId, profiles)
      assert.deepEqual(after(lines, 'test-runner', 3), [EXEC_1, EXEC_2, HOW('test-runner', stepId)])
      assert.equal(lines.includes(READ_ONLY), false)
    }
  })

  test('transcription U13 docs/operations.md: 옮겨 적는 모양이 코드와 같은 글자로 적혀 있다', () => {
    const doc = fold(readRepo('docs/operations.md'))
    const header = transcriptionHeader({})
    assert.ok(header.includes('옮겨 적음'), '머리 줄 함수가 글자를 낸다')
    const anchor = doc.indexOf('**손으로 적었으면 직후에 모양을 확인한다.**')
    assert.ok(anchor >= 0, '뒤 문단 표지가 있다')
    const wanted = [
      `\`${header}\``,
      `\`${transcriptionFileName('<단계 id>')}\``,
      `\`${TRANSCRIPTION_ADDENDUM_HEADING}\``,
      '기록 명령은 이 모양도, 파일이 있는지도 보지 않는다.',
      '테스트 실행 역할의 `test.<layer>.result` · `test.<layer>.red-proof` · `test.final.result`는 `npm run exec`이 쓴 실행 출력 파일이 원본이고, 그것으로 충분하다.',
      '`--artifact`를 실행 출력 파일, 옮겨 적은 파일 순서로 준다',
    ]
    for (const text of wanted) {
      const at = doc.indexOf(text)
      assert.ok(at >= 0, `없다: ${text}`)
      assert.ok(at < anchor, `표지 앞이 아니다: ${text}`)
    }
  })

  const inOrder = (folded, sentences, label) => {
    let from = -1
    for (const s of sentences) {
      const at = folded.indexOf(s, from + 1)
      assert.ok(at > from, `${label}: 순서대로 없다 — ${s}`)
      from = at
    }
    return from
  }

  test('transcription U14 test-runner.md 소스: 증거 원본 문단이 3.1 앞에 있고 대체 길 문장은 그대로다', () => {
    const doc = fold(readRepo('capabilities/test-execution/agents/test-runner.md'))
    const last = inOrder(
      doc,
      [
        '`test.<layer>.result` · `test.<layer>.red-proof` · `test.final.result`의 원본은 `npm run exec`이 쓴 실행 출력 파일이고, 그것으로 충분하다 (ADR-0082).',
        '해석(무엇이 왜 실패했는지 · red로 본 까닭)은 증거 레코드의 `summary`에 적는다.',
        '해석이 한 줄에 다 들어가지 않으면 줄여서 버리지 않는다 — 반환의 증거 레코드 아래에 해석 전체를 적고, 한 줄에 다 들어가지 않았다고 밝힌다.',
        '호출한 쪽이 그 반환을 옮겨 적어 실행 출력 파일과 함께 원본으로 기록한다.',
      ],
      'test-runner',
    )
    const section = doc.indexOf('## 3.1')
    assert.ok(section >= 0 && last < section, '3.1 앞이다')
    assert.ok(doc.includes('걸린 테스트 이름과 이유를 `summary`에 적는다'))
    assert.equal(doc.includes('이유를 원본에 적는다'), false)
    assert.ok(
      doc.includes(
        '**도구가 원본을 「쓰지 못했다」고 하면**(읽기 전용 샌드박스에서 도는 실행 환경이 그렇다) 프로파일의 명령을 그대로 한 번 돌리고, 출력과 종료 코드를 반환에 옮긴다. 증거 원본은 호출한 쪽이 그 반환을 옮겨 적는다. 쓸 자리를 찾아 다른 폴더에 쓰지 않는다.',
      ),
    )
  })

  test('transcription U15 tester.md 소스: 쓰기 경계 예외와 증거 원본 자리 문단이 정해진 자리에 있다', () => {
    const source = readRepo('capabilities/test-design/agents/tester.md')
    const doc = fold(source)
    const bullet =
      '- 테스트 파일 경로 안에만 작성합니다(예: `e2e/`, `*.test.ts`, `*.spec.ts`). 예외는 하나입니다 — 실행 폴더(`.harness/runs/<runId>/`)에 두는 증거 원본 파일.'
    assert.ok(doc.includes(bullet), '글머리표')
    const old = source.split('\n').filter((l) => l.includes('테스트 파일 경로 안에만') && l.endsWith('`*.spec.ts`).'))
    assert.deepEqual(old, [])
    const first = doc.indexOf('**산출은 작업 폴더에 남긴 테스트 파일입니다.**')
    const end = doc.indexOf('반환에 넣는 것은 넷입니다.')
    assert.ok(first >= 0 && end > first, '앞뒤 문단 표지')
    const sentences = [
      '**증거 원본의 자리.** `changed-files`의 원본은 실행 폴더(`.harness/runs/<runId>/`) 아래의 파일입니다. 이름은 호출된 단계의 id로 시작합니다 — `<단계 id>-changed-files.md`.',
      '그 파일에는 셋을 적습니다 — 바꾼 테스트 파일 목록, 계약과 어긋나지 않는다는 것, 둔 가정.',
      '`<runId>`는 호출한 쪽이 준 실행 id입니다. 받지 못했으면 지어내지 않고, 쓰기 전에 막혔다고 반환해 받습니다.',
      '계약과 다르게 쓴 것은 「둔 가정」에 적지 않습니다. 계약과의 어긋남으로 반환합니다.',
    ]
    const last = inOrder(doc, sentences, 'tester')
    assert.ok(doc.indexOf(sentences[0]) > first && last < end, '두 표지 사이다')
  })

  test('transcription U16 두 역할 문서 소스: 이웃 capability id와 단계 id가 생기지 않았다', () => {
    const own = new Map([
      ['capabilities/test-execution/agents/test-runner.md', 'test-execution'],
      ['capabilities/test-design/agents/tester.md', 'test-design'],
    ])
    const ids = [...loadCapabilities().keys()]
    for (const [path, self] of own) {
      const text = readRepo(path)
      for (const id of ids.filter((x) => x !== self)) assert.equal(text.includes(`\`${id}\``), false, `${path}: \`${id}\``)
      assert.equal(/\b(unit|ui|integration|e2e)-(red|green)\b/.test(text), false, `${path}: 단계 id`)
    }
  })
}

// ---------------------------------------------------------------- 적는 법 · 옮겨 적을 때 줄을 정해진 값으로 채운다
{
  const { fixedKindStatus, transcriptionFileName, transcriptionLines } = await import('../briefing/step.mjs')
  const { loadCapabilities, loadProfiles, loadEvidenceVocabulary, ROOT: root } = await import('../briefing/load.mjs')
  const { readFileSync } = await import('node:fs')
  const { join } = await import('node:path')

  const INDENT = ' '.repeat(13)
  const READ_ONLY = `${INDENT}Write · Edit 도구가 없다 — 역할이 증거 원본 파일을 남기지 않았으면 부른 쪽이 반환을 그대로 옮겨 적는다`
  const HOW_AT = (a, s, name) =>
    `${INDENT}옮겨 적을 때  실행 폴더의 ${name} — 첫 줄 「옮겨 적음 — ${a}의 반환 · 단계 ${s} · <YYYY-MM-DD>」, 반환 본문은 고치지 않는다, 부른 쪽이 더한 것은 본문 뒤 「## 덧붙인 것」 절에만 (docs/operations.md §1.4.2)`
  const ctx = (over = {}) => ({ step: 'review', leavesArtifact: true, execOriginal: false, ...over })
  const FILL = '<kind> <status>'

  const caps = (evidence) =>
    new Map([['role', { entrypoints: { agents: [{ id: 'role', tools: ['Read'] }] }, variants: { unit: { evidence } } }]])
  const wf = { id: 'change', steps: [{ id: 'unit-red', capability: 'role', variant: 'unit' }] }
  const briefOf = (evidence, extra = {}) =>
    buildStepBriefing({ workflow: wf, stepId: 'unit-red', capabilities: caps(evidence), profiles: [], ...extra })
  const recordLine = (lines) => lines.find((l) => l.startsWith('  적는 법    npm run record -- ')) ?? null
  const recordHead = (kind, status) => `npm run record -- change unit-red ${kind} ${status} --summary "<한 줄>" --artifact <경로>`

  test('template-fill U1 fixedKindStatus: kind 하나에 status 하나일 때만 값을 낸다', () => {
    const rows = [
      [[{ kind: 'decision-options', statuses: ['recorded'] }], { kind: 'decision-options', status: 'recorded' }],
      [[{ kind: 'changed-files', statuses: ['recorded'] }, { kind: 'contract-deviation', required: false, statuses: ['recorded'] }], null],
      [[{ kind: 'test.final.result', statuses: ['passed', 'failed', 'errored'] }], null],
      [[{ kind: 'x' }], null],
      [[{ kind: 'x', statuses: [] }], null],
      [[{ kind: 'x', statuses: [''] }], null],
      [[null, 3, { kind: '' }, { kind: 'x', statuses: ['recorded'] }], { kind: 'x', status: 'recorded' }],
      [[{ kind: 'x', statuses: ['recorded'] }, { kind: 'x', statuses: ['recorded'] }], { kind: 'x', status: 'recorded' }],
      [[{ kind: 'x', required: false, statuses: ['recorded'] }], { kind: 'x', status: 'recorded' }],
      [[{ kind: 'x' }, { kind: 'x', statuses: ['recorded'] }], { kind: 'x', status: 'recorded' }],
      [[{ kind: 'x', statuses: ['a', 'b'] }, { kind: 'x', statuses: ['recorded'] }], null],
      [null, null],
      [undefined, null],
      [{}, null],
      [[], null],
    ]
    for (const [input, want] of rows) assert.deepEqual(fixedKindStatus(input), want, JSON.stringify(input))
  })

  test('template-fill U2 transcriptionFileName: 이미 있는 이름이면 -2부터 비어 있는 첫 이름이다', () => {
    const rows = [
      [undefined, 'return-review.md'],
      [[], 'return-review.md'],
      [['evidence.yaml', '_session', 'return-unit-red.md'], 'return-review.md'],
      [['return-review.md'], 'return-review-2.md'],
      [['return-review.md', 'return-review-2.md'], 'return-review-3.md'],
      [['return-review.md', 'return-review-3.md'], 'return-review-2.md'],
      [['return-review-2.md'], 'return-review.md'],
      [[null, 3, 'return-review.md'], 'return-review-2.md'],
      ['return-review.md', 'return-review.md'],
      [null, 'return-review.md'],
    ]
    for (const [existing, want] of rows) assert.equal(transcriptionFileName('review', existing), want, JSON.stringify(existing))
    for (const bad of ['', undefined, null, 3]) assert.equal(transcriptionFileName(bad, ['return-review.md']), null)
  })

  test('template-fill U3 transcriptionLines: 이름 자리만 번호가 붙고 머리 줄의 단계는 그대로다', () => {
    const existing = ['return-review.md']
    assert.deepEqual(
      transcriptionLines({ id: 'review', readOnly: true }, ctx({ existing })),
      [READ_ONLY, HOW_AT('review', 'review', 'return-review-2.md')],
    )
    const toolless = transcriptionLines({ id: 'discussion', toolless: true }, ctx({ step: 'requirements', existing: ['return-requirements.md'] }))
    assert.deepEqual(toolless.slice(3), [HOW_AT('discussion', 'requirements', 'return-requirements-2.md')])
    const memory = transcriptionLines({ id: 'git-operator', memoryWrites: true }, ctx({ step: 'commit', existing: ['return-commit.md'] }))
    assert.deepEqual(memory.slice(1), [HOW_AT('git-operator', 'commit', 'return-commit-2.md')])
    const exec = transcriptionLines({ id: 'test-runner', readOnly: true }, ctx({ step: 'unit-red', execOriginal: true, existing: ['return-unit-red.md'] }))
    assert.deepEqual(exec.slice(2), [HOW_AT('test-runner', 'unit-red', 'return-unit-red-2.md')])
    assert.equal(exec.length, 3)
  })

  test('template-fill U4 transcriptionLines: step이 없거나 existing이 배열이 아니면 번호를 붙이지 않는다', () => {
    assert.deepEqual(
      transcriptionLines({ readOnly: true }, { leavesArtifact: true, execOriginal: false, existing: ['return-<단계 id>.md'] }),
      [READ_ONLY, HOW_AT('<역할 agent id>', '<단계 id>', 'return-<단계 id>.md')],
    )
    for (const existing of [null, 'return-review.md', undefined]) {
      assert.deepEqual(
        transcriptionLines({ id: 'review', readOnly: true }, ctx({ existing })),
        [READ_ONLY, HOW_AT('review', 'review', 'return-review.md')],
      )
    }
  })

  test('template-fill U5 renderStepBriefing: existingArtifacts를 더하면 옮겨 적을 때 줄 한 줄만 달라진다', () => {
    const base = {
      workflow: wf,
      stepId: 'unit-red',
      capabilities: new Map([
        ['role', { entrypoints: { agents: [{ id: 'role', tools: ['Read'] }] }, variants: { unit: { evidence: [{ kind: 'k', required: true, artifactRequired: true }] } } }],
      ]),
      profiles: [],
    }
    const plain = renderStepBriefing(buildStepBriefing(base)).split('\n')
    const withTaken = renderStepBriefing({
      ...buildStepBriefing(base),
      existingArtifacts: ['return-unit-red.md', 'return-unit-red-2.md'],
    }).split('\n')
    const expected = plain.map((l) => (l === HOW_AT('role', 'unit-red', 'return-unit-red.md') ? HOW_AT('role', 'unit-red', 'return-unit-red-3.md') : l))
    assert.ok(plain.includes(HOW_AT('role', 'unit-red', 'return-unit-red.md')), '옮겨 적을 때 줄이 있다')
    assert.deepEqual(withTaken, expected)
  })

  test('template-fill U6 renderStepBriefing: 증거 선언과 어휘로 적는 법의 kind status를 채운다', () => {
    const decl = [{ kind: 'k', required: true, artifactRequired: true }]
    const filled = recordLine(renderStepBriefing(briefOf(decl, { evidenceVocabulary: { k: { statuses: ['recorded'] } } })).split('\n'))
    assert.ok(filled?.includes(recordHead('k', 'recorded')), `채워진 줄: ${filled}`)
    const many = recordLine(renderStepBriefing(briefOf(decl, { evidenceVocabulary: { k: { statuses: ['a', 'b'] } } })).split('\n'))
    assert.ok(many?.includes(recordHead('<kind>', '<status>')), `여럿: ${many}`)
    const noVocab = recordLine(renderStepBriefing(briefOf(decl)).split('\n'))
    assert.ok(noVocab?.includes(recordHead('<kind>', '<status>')), `어휘 없음: ${noVocab}`)
    const two = recordLine(
      renderStepBriefing(briefOf([...decl, { kind: 'j', required: false }], { evidenceVocabulary: { k: { statuses: ['recorded'] }, j: { statuses: ['recorded'] } } })).split('\n'),
    )
    assert.ok(two?.includes('npm run record -- change unit-red <kind> <status> --summary'), `kind 둘: ${two}`)
    const vocabulary = { k: { statuses: ['recorded'] } }
    const matched = recordLine(renderStepBriefing(briefOf(decl, { evidenceVocabulary: vocabulary, evidence: [] })).split('\n'))
    assert.equal(matched, filled)
  })

  test('template-fill U7 실제 선언 · 흐름 · 어휘: 정해진 단계만 값을 찍고 나머지는 자리표다', () => {
    const capabilities = loadCapabilities()
    const evidenceVocabulary = loadEvidenceVocabulary()
    const profiles = loadProfiles([join(root, '.agent-harness', 'profile.yaml')])
    const flow = (id) => parseYaml(readFileSync(join(root, 'workflows', `${id}.yaml`), 'utf8'))
    const lineOf = (workflow, stepId) => {
      const b = buildStepBriefing({ workflow: flow(workflow), stepId, capabilities, profiles, evidenceVocabulary })
      assert.ok(b, `${workflow} ${stepId}`)
      return recordLine(renderStepBriefing(b).split('\n'))
    }
    const filled = [
      ['decide', 'options', 'decision-options', 'recorded'],
      ['decide', 'record', 'decision-record', 'recorded'],
      ['change', 'documentation', 'changed-files', 'recorded'],
      ['change', 'inspect', 'changed-files', 'recorded'],
      ['change', 'commit', 'changed-files', 'recorded'],
      ['change', 'pr-preview', 'changed-files', 'recorded'],
      ['incident', 'impact', 'incident-impact', 'recorded'],
      ['incident', 'prevention', 'incident-prevention', 'recorded'],
      ['investigate', 'question', 'investigation-question', 'recorded'],
      ['performance', 'baseline', 'performance-baseline', 'recorded'],
      ['performance', 'hypothesis', 'performance-hypothesis', 'recorded'],
      ['performance', 'remeasure', 'performance-remeasurement', 'recorded'],
      ['rollout', 'inspect', 'rollout-target', 'recorded'],
      ['rollout', 'plan', 'rollout-plan', 'recorded'],
    ]
    for (const [w, s, kind, status] of filled) {
      const line = lineOf(w, s)
      assert.ok(line?.includes(`npm run record -- ${w} ${s} ${kind} ${status} --summary "<한 줄>"`), `${w} ${s}: ${line}`)
    }
    const blank = [
      ['change', 'requirements'],
      ['change', 'specification'],
      ['change', 'unit-red'],
      ['change', 'final-verification'],
      ['change', 'review'],
      ['incident', 'mitigation'],
      ['rollout', 'verify'],
    ]
    for (const [w, s] of blank) {
      const line = lineOf(w, s)
      assert.ok(line?.includes(`npm run record -- ${w} ${s} ${FILL} --summary`), `${w} ${s}: ${line}`)
    }
  })
}

// ---------------------------------------------------------------- 다시 고정으로 풀린 계약 이탈
{
  const { deviationNoticeOf, renderDeviationNotice, refreezeStepsOf, fileOrderWithInsertions } = await import('../briefing/step.mjs')
  const { loadCapabilities } = await import('../briefing/load.mjs')
  const { readFileSync, readdirSync } = await import('node:fs')

  const realFlows = readdirSync(new URL('../../workflows/', import.meta.url))
    .filter((name) => name.endsWith('.yaml'))
    .map((name) => parseYaml(readFileSync(new URL(`../../workflows/${name}`, import.meta.url), 'utf8')))
  const realFlow = (id) => realFlows.find((wf) => wf.id === id)
  const realCapabilities = loadCapabilities()

  const rec = (kind, status, step) => ({ kind, status, step })
  const dev = (step, summary, artifact) => ({ kind: 'contract-deviation', status: 'recorded', step, summary, artifact })
  const diff = (step = 'contract', status = 'recorded') => rec('contract-diff', status, step)
  const granted = (step = 'contract') => rec('approval-record', 'granted', step)
  const range = (n) => Array.from({ length: n }, (_, i) => i + 1)

  const ORDER = ['contract', 'build', 'tests', 'review', 'ship']
  const A = dev('build', '반환 모양을 배열로 택함', '.harness/runs/r1/deviation.md')
  const A_VISIBLE = { step: 'build', summary: '반환 모양을 배열로 택함', artifact: '.harness/runs/r1/deviation.md' }
  const B = dev('build', '다시 이탈', '.harness/runs/r1/d2.md')
  const B_VISIBLE = { step: 'build', summary: '다시 이탈', artifact: '.harness/runs/r1/d2.md' }
  const nt = (stepId, evidence, extra = {}) =>
    deviationNoticeOf({ order: ORDER, stepId, capability: 'plain', evidence, refreezeSteps: ['contract'], ...extra })
  const base = (records, extra = {}) => ({ records, approval: 'missing', judge: false, ...extra })
  const pair = (deviation, refreeze) => ({ deviation, refreeze })

  const RULE = '  기록만으로는 진행할 수 없다 — 사람의 승인(approval-record = granted)을 받거나 계약 고정 단계로 되돌린다 (ADR-0014)'
  const GRANTED_LINE = '  ✓ 사람의 승인 기록이 있다 (approval-record = granted)'
  const MISSING_LINE = '  ⚠ 사람의 승인 기록이 없다 — 계약 이탈은 approval-record = granted가 있어야 진행한다'
  const HOWTO = (workflow, step, selectors = '') => `    적는 법  npm run record -- ${workflow} ${step} approval-record granted --summary "<누가 언제 승인했나>" --artifact <경로>${selectors}`
  const JUDGE_A = '  판정 단계다 — 이 묶음을 판정 역할에게 그대로 넘긴다'
  const TITLE_A = (n) => `계약 이탈 기록  (${n}건)`
  const B2 = (pairs) => `다시 고정으로 풀린 계약 이탈 ${pairs.length}건  (증거 파일 ${pairs.map(([d, r]) => `이탈 #${d} → 다시 고정 #${r}`).join(' · ')})`
  const B3 = '  판정 단계다 — 이 줄을 판정 역할에게 넘긴다. 안내는 증거 파일의 순서만 봤다 — 풀렸는지는 판정 역할이 원본을 보고 가린다'
  const ITEM_B = '  logic — 다시 이탈  (원본 .harness/runs/r1/d2.md)'
  const view = (overrides) => ({
    records: [{ step: 'logic', summary: '다시 이탈', artifact: '.harness/runs/r1/d2.md' }],
    approval: 'missing',
    judge: false,
    recordStep: 'specification',
    ...overrides,
  })

  const ROWS = [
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
  const REPRO = ROWS.map(([kind, status, step], i) =>
    i === 13
      ? {
          kind,
          status,
          step,
          summary: 'U7이 decide record에서 흐름 밖 증거 줄을 먼저 집어 실패 — 제품 출력은 계약대로, 테스트 선택자 문제',
          artifact: '.harness/runs/2026-12-14-record-template-fill/logic-contract-deviation.md',
        }
      : { kind, status, step },
  )
  const REPRO_B2 = B2([[14, 16]])

  const caps = new Map([
    ['freezer', { evidence: [{ kind: 'contract-diff', required: true, artifactRequired: true }] }],
    ['review', { evidence: [{ kind: 'review-verdict', required: true, artifactRequired: true }] }],
    ['plain', { evidence: [] }],
  ])
  const handFlow = {
    id: 'flow-x',
    steps: [
      { id: 'contract', capability: 'freezer' },
      { id: 'build', capability: 'plain' },
      { id: 'tests', capability: 'plain' },
      { id: 'review', capability: 'review' },
      { id: 'ship', capability: 'plain' },
    ],
  }
  const without = ({ deviationNotice, ...rest }) => rest

  test('stale-deviation U1 deviationNoticeOf: 재현 실행의 change review는 풀린 것만 낸다', () => {
    const change = realFlow('change')
    assert.deepEqual(
      deviationNoticeOf({
        order: fileOrderWithInsertions(change, []),
        stepId: 'review',
        capability: 'review',
        evidence: REPRO,
        refreezeSteps: refreezeStepsOf(change, realCapabilities, []),
        positions: range(36),
      }),
      { records: [], approval: 'missing', judge: true, resolved: [pair(14, 16)] },
    )
  })

  test('stale-deviation U2 buildStepBriefing: 재현 실행의 change review 렌더는 묶음 대신 풀린 줄을 낸다', () => {
    const change = realFlow('change')
    const briefing = buildStepBriefing({ workflow: change, stepId: 'review', capabilities: realCapabilities, evidence: REPRO, evidencePositions: range(36) })
    assert.ok(briefing, 'review 브리핑이 있다')
    const lines = renderStepBriefing(briefing).split('\n')
    assert.equal(lines.some((line) => line.startsWith('계약 이탈 기록  (')), false)
    assert.equal(lines.includes(MISSING_LINE), false)
    assert.equal(lines.filter((line) => line === REPRO_B2).length, 1)
    const at = lines.indexOf(REPRO_B2)
    assert.equal(lines[at + 1], B3)
    assert.equal(lines[at - 1], '')
    const prefix = '    적는 법  npm run record -- change specification approval-record granted'
    const howtos = (list) => list.filter((line) => line.startsWith(prefix)).length
    const baseline = renderStepBriefing(without(briefing)).split('\n')
    assert.equal(howtos(lines), howtos(baseline))
    const green = buildStepBriefing({ workflow: change, stepId: 'unit-green', capabilities: realCapabilities, evidence: REPRO, evidencePositions: range(36) })
    const greenLines = renderStepBriefing(green).split('\n')
    assert.equal(greenLines.includes(REPRO_B2), true)
    assert.equal(greenLines.includes(B3), false)
  })

  test('stale-deviation U3 refreezeStepsOf: 실제 bugfix · change · change-light는 specification 하나다', () => {
    for (const id of ['bugfix', 'change', 'change-light']) {
      assert.deepEqual(refreezeStepsOf(realFlow(id), realCapabilities, []), ['specification'], id)
    }
  })

  test('stale-deviation U4 refreezeStepsOf: 단계 id가 아니라 선언으로 가리고 변형의 선언도 센다', () => {
    const capabilities = new Map([
      ['freezer', { evidence: [{ kind: 'contract-diff' }] }],
      ['plain', { evidence: [{ kind: 'changed-files' }] }],
      ['multi', { evidence: [], variants: { frozen: { evidence: [{ kind: 'contract-diff' }] }, other: { evidence: [{ kind: 'changed-files' }] } } }],
    ])
    const workflow = {
      id: 'hand',
      steps: [
        { id: 'fix-contract', capability: 'freezer' },
        { id: 'specification', capability: 'plain' },
        { id: 'variant-frozen', capability: 'multi', variant: 'frozen' },
        { id: 'variant-other', capability: 'multi', variant: 'other' },
      ],
    }
    assert.deepEqual(refreezeStepsOf(workflow, capabilities, []), ['fix-contract', 'variant-frozen'])
  })

  test('stale-deviation U5 refreezeStepsOf: 선언한 단계가 없거나 흐름이 모양이 아니면 빈 배열이고 던지지 않는다', () => {
    assert.deepEqual(refreezeStepsOf({ id: 'x', steps: [{ id: 'a', capability: 'plain' }] }, caps, []), [])
    assert.deepEqual(refreezeStepsOf(undefined, caps, []), [])
    assert.deepEqual(refreezeStepsOf({ id: 'x' }, caps, []), [])
    assert.deepEqual(refreezeStepsOf({ id: 'x', steps: 'a' }, caps, []), [])
    assert.deepEqual(refreezeStepsOf(), [])
  })

  test('stale-deviation U6 deviationNoticeOf: 이탈 뒤의 다시 고정은 이탈을 풀린 것으로 가른다', () => {
    assert.deepEqual(nt('tests', [A, diff()]), base([], { resolved: [pair(1, 2)] }))
  })

  test('stale-deviation U7 deviationNoticeOf: 순번은 positions가 맞으면 그것을, 아니면 자리 + 1을 쓴다', () => {
    assert.deepEqual(nt('tests', [A, diff()], { positions: [3, 7] }), base([], { resolved: [pair(3, 7)] }))
    for (const positions of [undefined, null, 'x', [3], [3, 7, 9]]) {
      assert.deepEqual(nt('tests', [A, diff()], { positions }), base([], { resolved: [pair(1, 2)] }), JSON.stringify(positions))
    }
  })

  test('stale-deviation U8 deviationNoticeOf: 이탈보다 앞의 다시 고정은 풀지 못한다', () => {
    assert.deepEqual(nt('tests', [diff(), A]), { records: [A_VISIBLE], approval: 'missing', judge: false })
  })

  test('stale-deviation U9 deviationNoticeOf: 섞이면 안 풀린 것만 records에 남고 짝은 뒤의 첫 다시 고정이다', () => {
    assert.deepEqual(nt('tests', [A, diff(), B]), base([B_VISIBLE], { resolved: [pair(1, 2)] }))
    assert.deepEqual(nt('tests', [A, B, diff()]), base([], { resolved: [pair(1, 3), pair(2, 3)] }))
    assert.deepEqual(nt('tests', [A, diff(), diff()]), base([], { resolved: [pair(1, 2)] }))
  })

  test('stale-deviation U10 deviationNoticeOf: 세지 않는 기록과 모양이 틀린 refreezeSteps는 아무것도 풀지 못한다', () => {
    const unresolved = { records: [A_VISIBLE], approval: 'missing', judge: false }
    assert.deepEqual(nt('tests', [A, diff('contract', 'violated')]), unresolved, 'violated')
    assert.deepEqual(nt('tests', [A, diff('build')]), unresolved, '다른 단계의 contract-diff')
    assert.deepEqual(nt('tests', [A, { kind: 'contract-diff', status: 'recorded' }]), unresolved, 'step 없음')
    assert.deepEqual(nt('tests', [A, rec('changed-files', 'recorded', 'contract')]), unresolved, 'changed-files')
    for (const refreezeSteps of [undefined, null, 'contract']) {
      assert.deepEqual(nt('tests', [A, diff()], { refreezeSteps }), unresolved, String(refreezeSteps))
    }
  })

  test('stale-deviation U11 deviationNoticeOf: 승인은 풀렸는지를 가르는 데 쓰지 않고 approval만 바꾼다', () => {
    assert.deepEqual(nt('tests', [A, diff(), granted()]), { records: [], approval: 'granted', judge: false, resolved: [pair(1, 2)] })
    assert.deepEqual(nt('tests', [A, diff(), B, granted()]), { records: [B_VISIBLE], approval: 'granted', judge: false, resolved: [pair(1, 2)] })
  })

  test('stale-deviation U12 deviationNoticeOf: 보이는 조건은 그대로이고 step 없는 이탈은 어느 단계에서나 풀린다', () => {
    assert.equal(nt('contract', [A, diff()]), null)
    const noStep = { kind: 'contract-deviation', status: 'recorded', summary: 's', artifact: 'a.md' }
    for (const stepId of ORDER) {
      assert.deepEqual(nt(stepId, [noStep, diff()]), base([], { resolved: [pair(1, 2)] }), stepId)
    }
  })

  test('stale-deviation U13 deviationNoticeOf: review 역량이면 풀린 것만 있어도 judge가 참이다', () => {
    assert.deepEqual(nt('review', [A, diff()], { capability: 'review' }), { records: [], approval: 'missing', judge: true, resolved: [pair(1, 2)] })
  })

  test('stale-deviation U14 renderDeviationNotice: 풀린 것만 있으면 빈 줄과 한 줄이다', () => {
    const notice = { records: [], resolved: [pair(14, 16)], approval: 'missing', judge: false, recordStep: 'contract' }
    assert.deepEqual(renderDeviationNotice(notice, 'change'), ['', B2([[14, 16]])])
  })

  test('stale-deviation U15 renderDeviationNotice: 판정 단계면 넘김 줄이 하나 더 있고 승인은 영향이 없다', () => {
    const expected = ['', B2([[14, 16]]), B3]
    for (const approval of ['missing', 'granted']) {
      const notice = { records: [], resolved: [pair(14, 16)], approval, judge: true, recordStep: 'contract' }
      assert.deepEqual(renderDeviationNotice(notice, 'change'), expected, approval)
    }
  })

  test('stale-deviation U16 renderDeviationNotice: 섞임 · 승인 없음 · 판정 단계는 묶음 뒤에 풀린 줄이 따로 나온다', () => {
    const lines = renderDeviationNotice(view({ resolved: [pair(1, 2)], judge: true }), 'change', ' --run r1')
    assert.deepEqual(lines, [
      '',
      TITLE_A(1),
      ITEM_B,
      RULE,
      MISSING_LINE,
      HOWTO('change', 'specification', ' --run r1'),
      JUDGE_A,
      '',
      B2([[1, 2]]),
      B3,
    ])
  })

  test('stale-deviation U17 renderDeviationNotice: 섞임 · 승인 있음은 묶음에 ✓ 줄을 내고 풀린 줄이 따로 나온다', () => {
    const lines = renderDeviationNotice(view({ resolved: [pair(1, 2)], approval: 'granted' }), 'change')
    assert.deepEqual(lines, ['', TITLE_A(1), ITEM_B, RULE, GRANTED_LINE, '', B2([[1, 2]])])
  })

  test('stale-deviation U18 renderDeviationNotice: 풀린 것이 둘이면 쌍을 가운뎃점으로 잇는다', () => {
    const notice = { records: [], resolved: [pair(14, 16), pair(20, 22)], approval: 'missing', judge: false, recordStep: 'contract' }
    assert.deepEqual(renderDeviationNotice(notice, 'change'), [
      '',
      '다시 고정으로 풀린 계약 이탈 2건  (증거 파일 이탈 #14 → 다시 고정 #16 · 이탈 #20 → 다시 고정 #22)',
    ])
  })

  test('stale-deviation U19 renderDeviationNotice: resolved가 없거나 비면 지금 출력과 같고 기록도 없으면 빈 배열이다', () => {
    const plain = renderDeviationNotice(view(), 'change')
    assert.deepEqual(plain.slice(0, 2), ['', TITLE_A(1)])
    assert.deepEqual(renderDeviationNotice(view({ resolved: [] }), 'change'), plain)
    assert.deepEqual(renderDeviationNotice(view({ resolved: undefined }), 'change'), plain)
    assert.deepEqual(renderDeviationNotice(view({ records: [] }), 'change'), [])
    assert.deepEqual(renderDeviationNotice(view({ records: [], resolved: [] }), 'change'), [])
  })

  test('stale-deviation U20 renderStepBriefing: 이탈 줄 묶음을 한 번 지우면 deviationNotice 키를 뺀 출력과 같다', () => {
    const briefing = buildStepBriefing({ workflow: handFlow, stepId: 'tests', capabilities: caps, evidence: [A, diff()] })
    assert.ok(briefing?.deviationNotice, '묶음이 실린다')
    const text = renderStepBriefing(briefing)
    const block = renderDeviationNotice(briefing.deviationNotice, briefing.workflow, '').join('\n')
    assert.equal(block, `\n${B2([[1, 2]])}`)
    assert.ok(text.includes(block), '풀린 줄이 출력에 있다')
    assert.equal(text.replace(`\n${block}`, ''), renderStepBriefing(without(briefing)))
  })

  test('stale-deviation U21 buildStepBriefing: 이탈이 없거나 증거를 넘기지 않으면 어느 단계에도 deviationNotice 키가 없다', () => {
    for (const { id } of handFlow.steps) {
      const only = buildStepBriefing({ workflow: handFlow, stepId: id, capabilities: caps, evidence: [diff()] })
      assert.equal('deviationNotice' in only, false, `contract-diff만 ${id}`)
      const bare = buildStepBriefing({ workflow: handFlow, stepId: id, capabilities: caps })
      assert.equal('deviationNotice' in bare, false, `증거 없음 ${id}`)
    }
  })

  test('stale-deviation U22 buildStepBriefing: 실제 bugfix 흐름에서 다시 고정이 이탈 뒤면 풀린 것으로 싣는다', () => {
    const bugfix = realFlow('bugfix')
    const at = (evidence) =>
      buildStepBriefing({ workflow: bugfix, stepId: 'review', capabilities: realCapabilities, evidence, evidencePositions: [1, 2] })
    const after = at([dev('logic-fix', 's', 'a.md'), rec('contract-diff', 'recorded', 'specification')])
    assert.deepEqual(after?.deviationNotice, {
      records: [],
      approval: 'missing',
      judge: true,
      resolved: [pair(1, 2)],
      recordStep: 'specification',
    })
    const before = at([rec('contract-diff', 'recorded', 'specification'), dev('logic-fix', 's', 'a.md')])
    assert.equal(before?.deviationNotice?.records?.length, 1)
    assert.equal('resolved' in (before?.deviationNotice ?? {}), false)
  })

  test('stale-deviation U23 buildStepBriefing: 팩이 끼운 단계의 안내도 evidencePositions로 순번을 낸다', () => {
    const profiles = [
      {
        id: 'p',
        workflowExtensions: [{ workflow: '*', insert: [{ id: 'audit', runner: 'auditor', mode: 'before', anchorCapability: 'review', evidence: [{ kind: 'review-findings', required: true }] }] }],
      },
    ]
    const briefing = buildStepBriefing({ workflow: handFlow, stepId: 'audit', capabilities: caps, profiles, evidence: [A, diff()], evidencePositions: [5, 9] })
    assert.ok(briefing, '끼운 단계의 브리핑이 있다')
    assert.deepEqual(briefing.deviationNotice, {
      records: [],
      approval: 'missing',
      judge: false,
      resolved: [pair(5, 9)],
      recordStep: 'audit',
    })
  })
}

// ---------------------------------------------------------------- 넘어가는 단계 묶음 · 여러 건 기록 · 쓰기 역할의 반환 상한
{
  const stepMod = await import('../briefing/step.mjs')
  const recordMod = await import('../briefing/record.mjs')
  const { stepsAfter, bundleRoleOf, passThroughNoticeLines, passThroughBundleOf, renderPassThroughBundle, recordSelectors } = stepMod
  const { parseRecordArgs, appendRecords, batchWrittenLines, batchDryRunLines, batchRefusalLines, appendRecord, renderRecord, buildRecord } = recordMod
  const { renderExemptionNotice, exemptLine, findExemption } = await import('../briefing/exemption.mjs')
  const { loadCapabilities } = await import('../briefing/load.mjs')
  const { readFileSync } = await import('node:fs')
  const { fileURLToPath } = await import('node:url')

  const realCaps = loadCapabilities()
  const flowOf = (id) => parseYaml(readFileSync(new URL(`../../workflows/${id}.yaml`, import.meta.url), 'utf8'))
  const rec = (kind, status, step = 'specification') => ({ kind, status, step })
  const naOf = (layer) => rec(`test.${layer}.applicability`, 'not-applicable')
  const okOf = (layer) => rec(`test.${layer}.applicability`, 'applicable')
  const GRANTED = rec('approval-record', 'granted')
  const briefOf = (wfId, stepId, evidence, profiles = []) =>
    buildStepBriefing({ workflow: flowOf(wfId), stepId, capabilities: realCaps, profiles, evidence })
  const bundleFrom = (wfId, start, evidence, profiles = []) => {
    const first = briefOf(wfId, start, evidence, profiles)
    const following = stepsAfter(flowOf(wfId), start, profiles).map((id) => briefOf(wfId, id, evidence, profiles))
    return passThroughBundleOf(first, following)
  }
  const shape = (bundle) => bundle && { steps: bundle.steps.map((s) => s.step), next: bundle.next }
  const nonEmpty = (lines) => lines.filter((line) => line !== '')
  const inOrder = (lines, wanted) => {
    let at = 0
    for (const line of wanted) {
      const found = lines.indexOf(line, at)
      if (found === -1) return false
      at = found + 1
    }
    return true
  }

  const APPROVED_LINE = '  ✓ 사람의 승인 기록이 있다 (approval-record = granted)'
  const PROFILE_FILE = '.agent-harness/profile.yaml'
  const PATTERNS_ = ['docs/**', 'README.md']
  const exemptionOf = (files) => ({
    patterns: PATTERNS_,
    profileFiles: [PROFILE_FILE],
    changes: { files },
    head: { topLevel: true, committed: [PROFILE_FILE] },
  })
  const passBrief = (reason, layer, extra = {}) => ({ step: 's', workflow: 'change', passThrough: { reason, layer }, approval: null, ...extra })
  const STOP_TEXT = {
    blocked: '판정이 이 흐름의 뒤 단계와 어긋난다 (ADR-0067)',
    approval: '사람의 승인 기록이 없다 (ADR-0066)',
    deviation: '승인되지 않은 계약 이탈 기록이 있다 (ADR-0078)',
    stale: '앞 단계를 다시 한 뒤로 이 단계의 근거가 낡았을 수 있다 (ADR-0080)',
  }

  test('lean U1 stepsAfter: 진행 순서에서 이 단계 뒤의 id만 낸다', () => {
    const change = flowOf('change')
    assert.deepEqual(stepsAfter(change, 'ui-scaffold', []), [
      'ui-design', 'ui-red', 'ui-implementation', 'ui-green',
      'integration-design', 'integration-red', 'integration-implementation', 'integration-green',
      'e2e-design', 'e2e-red', 'e2e-implementation', 'e2e-green',
      'documentation', 'final-verification', 'review',
    ])
    assert.deepEqual(stepsAfter(change, 'review', []), [])
    assert.deepEqual(stepsAfter(change, 'commit', []), [])
    assert.deepEqual(stepsAfter(change, 'no-such-step', []), [])
  })

  test('lean U1 stepsAfter: 팩이 끼운 단계는 제 자리에 든다', () => {
    const profiles = [
      { id: 'p', workflowExtensions: [{ workflow: '*', insert: [{ id: 'audit', runner: 'auditor', mode: 'before', anchorCapability: 'documentation' }] }] },
    ]
    const after = stepsAfter(flowOf('change'), 'e2e-implementation', profiles)
    assert.deepEqual(after, ['e2e-green', 'audit', 'documentation', 'final-verification', 'review'])
  })

  test('lean U2 bundleRoleOf: 안내의 자리를 work · pass · stop으로 가른다', () => {
    const WORK = { role: 'work' }
    const PASS = { role: 'pass' }
    const stop = (...reasons) => ({ role: 'stop', reasons })
    const EXEMPT_OK = exemptionOf(['docs/a.md', 'README.md'])
    const EXEMPT_NO = exemptionOf(['src/x.js'])
    const dev = (approval) => ({ records: [{ step: 'logic', summary: 's', artifact: 'a.md' }], approval })
    const cases = [
      ['null', null, WORK],
      ['undefined', undefined, WORK],
      ['빈 객체', {}, WORK],
      ['passThrough null', { passThrough: null }, WORK],
      ['moot', passBrief('moot', 'integration'), PASS],
      ['ui 해당 없음', passBrief('not-applicable', 'ui'), PASS],
      ['승인 있음', passBrief('not-applicable', 'integration', { approval: 'granted' }), PASS],
      ['승인 없음', passBrief('not-applicable', 'integration', { approval: 'missing' }), stop('approval')],
      ['e2e 승인 없음 면제', passBrief('not-applicable', 'e2e', { approval: 'missing', exemption: EXEMPT_OK }), PASS],
      ['e2e 승인 없음 면제 불성립', passBrief('not-applicable', 'e2e', { approval: 'missing', exemption: EXEMPT_NO }), stop('approval')],
      ['e2e 승인 있음 면제 불성립', passBrief('not-applicable', 'e2e', { approval: 'granted', exemption: EXEMPT_NO }), PASS],
      ['이탈 승인 없음', passBrief('moot', 'integration', { deviationNotice: dev('missing') }), stop('deviation')],
      ['이탈 승인 있음', passBrief('moot', 'integration', { deviationNotice: dev('granted') }), PASS],
      ['풀린 이탈만', passBrief('moot', 'integration', { deviationNotice: { records: [], resolved: [{ deviation: 1, refreeze: 2 }], approval: 'missing' } }), PASS],
      ['낡은 근거', passBrief('moot', 'integration', { staleNotice: { rerun: ['specification'], judge: false } }), stop('stale')],
      [
        '여럿',
        passBrief('not-applicable', 'integration', { approval: 'missing', blocked: [{ evidence: 'x', actual: 'y', step: 'z', wanted: 'w' }], staleNotice: { rerun: ['specification'] } }),
        stop('blocked', 'approval', 'stale'),
      ],
    ]
    for (const [label, input, expected] of cases) assert.deepEqual(bundleRoleOf(input), expected, label)
  })

  test('lean U3 passThroughNoticeLines: 그 단계를 따로 부른 안내의 같은 줄이다', () => {
    const base = [okOf('ui'), naOf('integration')]
    const quiet = briefOf('change', 'integration-implementation', [
      naOf('ui'), okOf('integration'), okOf('e2e'), rec('test.integration.red-proof', 'moot', 'integration-red'), rec('test.integration.result', 'passed', 'integration-red'),
    ])
    assert.equal(quiet.passThrough?.reason, 'moot')
    assert.deepEqual(passThroughNoticeLines(quiet), [])

    const approved = briefOf('change', 'integration-design', [...base, GRANTED])
    assert.deepEqual(passThroughNoticeLines(approved), [APPROVED_LINE])
    assert.equal(inOrder(renderStepBriefing(approved).split('\n'), passThroughNoticeLines(approved)), true)

    const exempt = { ...briefOf('change', 'e2e-design', [naOf('e2e')]), exemption: exemptionOf(['docs/a.md', 'README.md']) }
    const finding = findExemption(exempt.exemption)
    const expectedExempt = [...nonEmpty(renderExemptionNotice(finding, false)), `  ${exemptLine(finding)}`]
    assert.equal(expectedExempt.length, 5)
    assert.deepEqual(passThroughNoticeLines(exempt), expectedExempt)
    assert.equal(inOrder(renderStepBriefing(exempt).split('\n'), expectedExempt), true)

    const deviated = briefOf('change', 'integration-design', [
      ...base, GRANTED, { kind: 'contract-deviation', status: 'recorded', step: 'logic', summary: '모양을 바꿈', artifact: 'dev.md' },
    ])
    const expectedDeviation = [...nonEmpty(stepMod.renderDeviationNotice(deviated.deviationNotice, 'change', recordSelectors(deviated))), APPROVED_LINE]
    assert.equal(expectedDeviation.length, 5)
    assert.deepEqual(passThroughNoticeLines(deviated), expectedDeviation)
    assert.equal(inOrder(renderStepBriefing(deviated).split('\n'), expectedDeviation), true)
  })

  test('lean U3 passThroughNoticeLines: 넘어가지 않는 안내는 알림 구간만 낸다', () => {
    const work = briefOf('change', 'specification', [])
    assert.deepEqual(passThroughNoticeLines(work), [])
    assert.deepEqual(passThroughNoticeLines(null), [])
  })

  test('lean U4 passThroughBundleOf: 첫 pass가 아닌 안내에서 묶기를 멈춘다', () => {
    const pass = (id, extra = {}) => ({ step: id, workflow: 'change', passThrough: { reason: 'not-applicable', layer: 'ui' }, approval: null, ...extra })
    const entry = (id, extra = {}) => ({ step: id, reason: 'not-applicable', layer: 'ui', notices: [], ...extra })
    const work = (id) => ({ step: id, workflow: 'change' })
    const stopper = (id) => pass(id, { passThrough: { reason: 'not-applicable', layer: 'integration' }, approval: 'missing' })
    const start = pass('a')

    assert.equal(passThroughBundleOf(work('w'), [pass('b')]), null)
    assert.equal(passThroughBundleOf(stopper('s'), [pass('b')]), null)
    assert.deepEqual(passThroughBundleOf(start, [pass('b'), pass('c'), work('d')]), {
      steps: [entry('b'), entry('c')],
      next: { step: 'd', stop: null },
    })
    assert.deepEqual(passThroughBundleOf(start, [pass('b'), stopper('s')]), {
      steps: [entry('b')],
      next: { step: 's', stop: ['approval'] },
    })
    assert.deepEqual(passThroughBundleOf(start, []), { steps: [], next: null })
    assert.deepEqual(passThroughBundleOf(start, [pass('b'), pass('c')]), { steps: [entry('b'), entry('c')], next: null })
    assert.deepEqual(passThroughBundleOf(start, undefined), { steps: [], next: null })
    assert.deepEqual(passThroughBundleOf(start, [work('w'), pass('b')]), { steps: [], next: { step: 'w', stop: null } })
    const moot = pass('m', { passThrough: { reason: 'moot', layer: 'integration' } })
    assert.deepEqual(passThroughBundleOf(start, [moot, work('d')]), {
      steps: [{ step: 'm', reason: 'moot', layer: 'integration', notices: [] }],
      next: { step: 'd', stop: null },
    })
    const granted = pass('g', { passThrough: { reason: 'not-applicable', layer: 'integration' }, approval: 'granted' })
    assert.deepEqual(passThroughBundleOf(start, [granted, work('d')]), {
      steps: [{ step: 'g', reason: 'not-applicable', layer: 'integration', notices: [APPROVED_LINE] }],
      next: { step: 'd', stop: null },
    })
  })

  test('lean U4 passThroughBundleOf: 입력을 바꾸지 않는다', () => {
    const start = passBrief('moot', 'integration')
    const following = [passBrief('moot', 'integration', { step: 'b' }), { step: 'w', workflow: 'change' }]
    const before = structuredClone([start, following])
    const result = passThroughBundleOf(start, following)
    assert.deepEqual([start, following], before)
    assert.deepEqual(result, {
      steps: [{ step: 'b', reason: 'moot', layer: 'integration', notices: [] }],
      next: { step: 'w', stop: null },
    })
  })

  test('lean U5 renderPassThroughBundle: 묶음과 다음 단계 줄의 글자', () => {
    const quiet = (id, layer) => ({ step: id, reason: 'not-applicable', layer, notices: [] })
    const approved = (id) => ({ step: id, reason: 'not-applicable', layer: 'integration', notices: [APPROVED_LINE] })
    const bundle = {
      steps: [
        quiet('ui-design', 'ui'), quiet('ui-red', 'ui'), quiet('ui-implementation', 'ui'), quiet('ui-green', 'ui'),
        approved('integration-design'), approved('integration-red'), approved('integration-implementation'), approved('integration-green'),
      ],
      next: { step: 'e2e-design', stop: null },
    }
    const notApplicable = (id, layer) => `  ${id} — ${layer} 계층 해당 없음 (ADR-0038)`
    assert.deepEqual(renderPassThroughBundle(bundle, 'change', ' --profile p --run r1'), [
      '',
      '이어서 넘어가는 단계  (8개)',
      notApplicable('ui-design', 'ui'),
      notApplicable('ui-red', 'ui'),
      notApplicable('ui-implementation', 'ui'),
      notApplicable('ui-green', 'ui'),
      notApplicable('integration-design', 'integration'),
      `    ${APPROVED_LINE}`,
      notApplicable('integration-red', 'integration'),
      `    ${APPROVED_LINE}`,
      notApplicable('integration-implementation', 'integration'),
      `    ${APPROVED_LINE}`,
      notApplicable('integration-green', 'integration'),
      `    ${APPROVED_LINE}`,
      '다음 단계  e2e-design — 할 일이 있다',
      '  npm run step -- change e2e-design --profile p --run r1',
    ])
  })

  test('lean U5 renderPassThroughBundle: 단계 없이 멈출 단계만 가리킨다', () => {
    assert.deepEqual(renderPassThroughBundle({ steps: [], next: { step: 'integration-design', stop: ['approval'] } }, 'change', ' --profile p --run r1'), [
      '',
      `다음 단계  integration-design — 넘어가는 단계이지만 여기서 멈춘다: ${STOP_TEXT.approval}`,
      '  npm run step -- change integration-design --profile p --run r1',
    ])
  })

  test('lean U5 renderPassThroughBundle: 멈춤 까닭이 여럿이면 가운뎃점으로 잇고 선택자는 비어도 된다', () => {
    const all = ['blocked', 'approval', 'deviation', 'stale']
    assert.deepEqual(renderPassThroughBundle({ steps: [], next: { step: 'x', stop: all } }, 'change'), [
      '',
      `다음 단계  x — 넘어가는 단계이지만 여기서 멈춘다: ${all.map((r) => STOP_TEXT[r]).join(' · ')}`,
      '  npm run step -- change x',
    ])
  })

  test('lean U5 renderPassThroughBundle: 다음이 없으면 여는 명령 줄이 없다', () => {
    const END = '다음 단계  없다 — 진행 순서가 여기서 끝난다. Git 단계는 따로 부른다'
    assert.deepEqual(renderPassThroughBundle({ steps: [], next: null }, 'change', ' --run r1'), ['', END])
    const moot = { step: 'integration-green', reason: 'moot', layer: 'integration', notices: [] }
    assert.deepEqual(renderPassThroughBundle({ steps: [moot], next: null }, 'change', ' --run r1'), [
      '',
      '이어서 넘어가는 단계  (1개)',
      '  integration-green — integration 계층의 테스트가 처음부터 통과했다 (ADR-0056)',
      END,
    ])
  })

  test('lean U5 renderPassThroughBundle: 묶음이 객체가 아니면 빈 배열이다', () => {
    assert.deepEqual(renderPassThroughBundle(null, 'change', ' --run r1'), [])
    assert.deepEqual(renderPassThroughBundle(undefined, 'change'), [])
  })

  test('lean U6 renderStepBriefing: 묶음 줄은 넘어간다 구간 바로 뒤에 놓이고 키가 없으면 출력이 같다', () => {
    const b = briefOf('change', 'ui-scaffold', [naOf('ui'), okOf('integration'), okOf('e2e')])
    const plain = renderStepBriefing(b)
    const bundle = {
      steps: [{ step: 'ui-design', reason: 'not-applicable', layer: 'ui', notices: [] }],
      next: { step: 'integration-design', stop: null },
    }
    const lines = renderPassThroughBundle(bundle, b.workflow, recordSelectors(b))
    assert.equal(lines.length > 0, true)
    const withBundle = renderStepBriefing({ ...b, passThroughBundle: bundle })
    assert.equal(withBundle.replace(`\n${lines.join('\n')}`, ''), plain)
    const out = withBundle.split('\n')
    const at = out.indexOf('이어서 넘어가는 단계  (1개)')
    assert.equal(at > 1, true)
    assert.equal(out[at - 1], '')
    assert.match(out[at - 2], /역할을 부르지 않고 증거도 남기지 않는다/)
    assert.equal(plain.includes('이어서 넘어가는 단계'), false)
  })

  test('lean U7 실제 흐름: change에서 해당 없음 계층을 묶고 할 일이 있는 단계를 가리킨다', () => {
    const ev = [naOf('ui'), naOf('integration'), okOf('e2e'), GRANTED]
    assert.deepEqual(shape(bundleFrom('change', 'ui-scaffold', ev)), {
      steps: ['ui-design', 'ui-red', 'ui-implementation', 'ui-green', 'integration-design', 'integration-red', 'integration-implementation', 'integration-green'],
      next: { step: 'e2e-design', stop: null },
    })
    assert.deepEqual(shape(bundleFrom('change', 'ui-scaffold', [naOf('ui'), naOf('integration'), okOf('e2e')])), {
      steps: ['ui-design', 'ui-red', 'ui-implementation', 'ui-green'],
      next: { step: 'integration-design', stop: ['approval'] },
    })
  })

  test('lean U7 실제 흐름: 묶인 단계의 까닭과 계층이 안내와 같다', () => {
    const bundle = bundleFrom('change', 'ui-scaffold', [naOf('ui'), naOf('integration'), okOf('e2e'), GRANTED])
    assert.deepEqual(
      bundle?.steps.map((s) => [s.reason, s.layer]),
      [...Array(4).fill(['not-applicable', 'ui']), ...Array(4).fill(['not-applicable', 'integration'])],
    )
    assert.deepEqual(bundle?.steps.map((s) => s.notices), [...Array(4).fill([]), ...Array(4).fill([APPROVED_LINE])])
  })

  test('lean U7 실제 흐름: bugfix · change-light', () => {
    const ev = [naOf('ui'), naOf('integration'), okOf('e2e'), GRANTED]
    assert.deepEqual(shape(bundleFrom('bugfix', 'ui-scaffold', ev)), {
      steps: [
        'ui-reproduction', 'ui-red', 'ui-fix', 'ui-green',
        'integration-reproduction', 'integration-red', 'integration-fix', 'integration-green',
      ],
      next: { step: 'e2e-reproduction', stop: null },
    })
    assert.deepEqual(shape(bundleFrom('change-light', 'ui-scaffold', [naOf('ui')])), {
      steps: ['ui-design', 'ui-red', 'ui-implementation', 'ui-green'],
      next: { step: 'documentation', stop: null },
    })
  })

  test('lean U8 경계 사례: 해당 없음과 moot가 함께면 승인 대기가 먼저다', () => {
    const b = briefOf('change', 'integration-implementation', [
      okOf('ui'), naOf('integration'), okOf('e2e'),
      rec('test.integration.red-proof', 'moot', 'integration-red'), rec('test.integration.result', 'passed', 'integration-red'),
    ])
    assert.equal(b?.passThrough?.reason, 'not-applicable')
    assert.deepEqual(bundleRoleOf(b), { role: 'stop', reasons: ['approval'] })
  })

  test('lean U9 parseRecordArgs: 첫 건과 --and로 이은 건을 나눈다', () => {
    assert.deepEqual(parseRecordArgs(['change', 'unit-red', 'test.unit.red-proof', 'confirmed', '--summary', 's', '--artifact', 'a.txt']), {
      workflowId: 'change',
      stepId: 'unit-red',
      entries: [{ kind: 'test.unit.red-proof', status: 'confirmed', summary: 's', artifacts: ['a.txt'] }],
      dryRun: false,
    })
    assert.deepEqual(
      parseRecordArgs(
        ['change', 'specification', 'k1', 's1', '--artifact', 'a', '--and', 'k2', 's2', '--summary', 't', '--artifact', 'b', '--artifact', 'c', '--and', 'k3', 's3', '--produced-by', 'user', '--run', 'r1', '--dry-run'],
      ),
      {
        workflowId: 'change',
        stepId: 'specification',
        entries: [
          { kind: 'k1', status: 's1', artifacts: ['a'] },
          { kind: 'k2', status: 's2', summary: 't', artifacts: ['b', 'c'] },
          { kind: 'k3', status: 's3', artifacts: [], producedBy: 'user' },
        ],
        run: 'r1',
        dryRun: true,
      },
    )
  })

  test('lean U9 parseRecordArgs: 호출 전체의 옵션은 어느 구간에 있어도 되고 구간의 옵션은 마지막 값이다', () => {
    assert.deepEqual(parseRecordArgs(['--run', 'r1', 'change', 's', 'k', 'st', '--and', 'k2', 's2', '--run', 'r2']), {
      workflowId: 'change',
      stepId: 's',
      entries: [{ kind: 'k', status: 'st', artifacts: [] }, { kind: 'k2', status: 's2', artifacts: [] }],
      run: 'r2',
      dryRun: false,
    })
    assert.deepEqual(parseRecordArgs(['change', 's', 'k', 'st', '--summary', 'a', '--summary', 'b', '--and', 'k2', 's2', '--dry-run']), {
      workflowId: 'change',
      stepId: 's',
      entries: [{ kind: 'k', status: 'st', summary: 'b', artifacts: [] }, { kind: 'k2', status: 's2', artifacts: [] }],
      dryRun: true,
    })
  })

  test('lean U9 parseRecordArgs: used의 자리는 건너뛴다', () => {
    assert.deepEqual(parseRecordArgs(['--profile', 'p', 'change', 's', 'k', 'st', '--and', 'k2', 's2'], new Set([0, 1])), {
      workflowId: 'change',
      stepId: 's',
      entries: [{ kind: 'k', status: 'st', artifacts: [] }, { kind: 'k2', status: 's2', artifacts: [] }],
      dryRun: false,
    })
  })

  test('lean U9 parseRecordArgs: 오류를 지금의 순서로 가린다', () => {
    assert.deepEqual(parseRecordArgs(['change', 's', 'k', 'st', '--summary']), { error: 'missing-value', flag: '--summary' })
    assert.deepEqual(parseRecordArgs(['change', 's', 'k', 'st', '--artifact', '--and', 'k2', 's2']), { error: 'missing-value', flag: '--artifact' })
    assert.deepEqual(parseRecordArgs(['change', 's', 'k', 'st', '--run']), { error: 'missing-value', flag: '--run' })
    assert.deepEqual(parseRecordArgs(['change', 's', 'k', 'st', '--bogus', '--summary']), { error: 'missing-value', flag: '--summary' })
    assert.deepEqual(parseRecordArgs(['change', 's', 'k', 'st', '--artifact', '--summary', 'x']), { error: 'missing-value', flag: '--artifact' })
    assert.deepEqual(parseRecordArgs(['change', 's', 'k', 'st', '--bogus']), { error: 'unknown-flag', flag: '--bogus' })
    assert.deepEqual(parseRecordArgs(['change', 's', '--bogus']), { error: 'unknown-flag', flag: '--bogus' })
    for (const args of [
      ['change', 's', 'k'],
      ['change', 's', 'k', 'st', 'extra'],
      ['change', 's', 'k', 'st', '--and', 'k2'],
      ['change', 's', 'k', 'st', '--and'],
      ['change', 's', 'k', 'st', '--and', 'k2', 's2', 'x'],
      ['change', 's', '', 'st'],
    ]) {
      assert.deepEqual(parseRecordArgs(args), { error: 'usage' }, args.join(' '))
    }
  })

  test('lean U10 appendRecords: 한 건씩 덧붙인 것과 바이트로 같다', () => {
    const a = buildRecord({ kind: 'k1', status: 's1', step: 'specification', workflow: 'change', summary: '하나', artifact: 'a.md' })
    const b = buildRecord({ kind: 'k2', status: 's2', step: 'specification', workflow: 'change', artifact: ['b.md', 'c.md'] })
    assert.deepEqual(appendRecords(null, [a, b], parseYaml), { text: renderRecord(a) + renderRecord(b), count: 2 })

    const indented = 'evidence:\n  - kind: k0\n    status: s0\n    step: specification\n'
    const one = appendRecord(indented, a, parseYaml)
    const two = appendRecord(one.text, b, parseYaml)
    assert.deepEqual(appendRecords(indented, [a, b], parseYaml), { text: two.text, count: two.count })
    assert.equal(two.count, 3)
  })

  test('lean U10 appendRecords: 오류는 몇 번째 건인지와 함께 돌려준다', () => {
    const a = buildRecord({ kind: 'k1', status: 's1', step: 'specification' })
    const b = buildRecord({ kind: 'k2', status: 's2', step: 'specification' })
    const broken = 'a: ['
    assert.equal(appendRecord(broken, a, parseYaml).error, 'unreadable')
    assert.deepEqual(appendRecords(broken, [a, b], parseYaml), { ...appendRecord(broken, a, parseYaml), index: 1 })
    assert.deepEqual(appendRecords(null, [], parseYaml), { error: 'no-records' })
    assert.deepEqual(appendRecords(null, undefined, parseYaml), { error: 'no-records' })

    let calls = 0
    const flaky = (text) => (++calls >= 3 ? [] : parseYaml(text))
    assert.deepEqual(appendRecords(null, [a, b], flaky), { error: 'cannot-append', index: 2 })
  })

  test('lean U11 batchWrittenLines · batchDryRunLines: 적은 건수와 각 건의 kind · status', () => {
    const records = [
      { kind: 'test.ui.applicability', status: 'not-applicable', step: 'specification', workflow: 'change' },
      { kind: 'test.integration.applicability', status: 'applicable', step: 'specification', workflow: 'change' },
      { kind: 'approval-record', status: 'granted', step: 'specification', workflow: 'change' },
    ]
    const shown = '.harness/runs/r1/evidence.yaml'
    assert.deepEqual(batchWrittenLines({ shown, records, count: 7 }), [
      '적었다 — .harness/runs/r1/evidence.yaml  3건 (5 – 7번째)',
      '  test.ui.applicability not-applicable',
      '  test.integration.applicability applicable',
      '  approval-record granted',
    ])
    assert.deepEqual(batchDryRunLines({ shown, records }), [
      '적지 않았다 (--dry-run). .harness/runs/r1/evidence.yaml에 3건이 이렇게 덧붙는다:',
      '',
      ...records.flatMap((r) => renderRecord(r).trimEnd().split('\n')),
    ])
  })

  test('lean U11 batchRefusalLines: 거절된 건마다 번호와 사유', () => {
    assert.deepEqual(
      batchRefusalLines({
        total: 3,
        refused: [
          {
            index: 2,
            kind: 'test.integration.applicability',
            status: 'nope',
            problems: [{ problem: 'status-not-allowed', detail: 'test.integration.applicability: nope (허용: applicable · not-applicable)' }],
          },
          { index: 3, kind: 'changed-files', status: 'recorded', problems: [{ problem: 'artifact-required', detail: 'changed-files' }] },
        ],
      }),
      [
        '적지 않았다 — 3건 가운데 2건이 맞지 않아 아무것도 적지 않았다.',
        '  2번째  test.integration.applicability nope',
        '    허용되지 않는 status — test.integration.applicability: nope (허용: applicable · not-applicable)',
        '  3번째  changed-files recorded',
        '    changed-files 는 원본 경로가 필수다 — --artifact <경로>',
      ],
    )
  })

  test('lean U11 batchRefusalLines: 한 건에 사유가 둘이면 사유마다 줄이 있다', () => {
    assert.deepEqual(
      batchRefusalLines({
        total: 2,
        refused: [{ index: 1, kind: 'k', status: 's', problems: [{ problem: 'missing-step' }, { problem: 'artifact-empty' }] }],
      }),
      [
        '적지 않았다 — 2건 가운데 1건이 맞지 않아 아무것도 적지 않았다.',
        '  1번째  k s',
        '    step이 없다',
        '    --artifact 값이 비어 있다 — 여럿을 줄 때 빈 값을 섞지 않는다',
      ],
    )
  })

  const MANY = (artifact, selectors = ' [--profile <경로>] [--run <runId>]') =>
    `  여러 건    npm run record -- flow-x s <kind> <status> --summary "<한 줄>" ${artifact} --and <kind> <status> --summary "<한 줄>" ${artifact}${selectors}`
  const manyFlow = { id: 'flow-x', steps: [{ id: 's', capability: 'c' }, { id: 't', capability: 'solo' }] }
  const manyCaps = (kinds) =>
    new Map([
      ['c', { evidence: kinds }],
      ['solo', { evidence: [{ kind: 'only', required: true, artifactRequired: true }] }],
    ])
  const manyLines = (kinds, stepId = 's') =>
    renderStepBriefing(buildStepBriefing({ workflow: manyFlow, stepId, capabilities: manyCaps(kinds) })).split('\n')
  const HOWTO_PREFIX = '  적는 법    npm run record -- '

  test('lean U12 renderStepBriefing: kind가 둘이면 적는 법 줄 바로 위에 여러 건 줄이 있다', () => {
    const both = [
      { kind: 'k1', required: true, artifactRequired: true },
      { kind: 'k2', required: true, artifactRequired: true },
    ]
    const lines = manyLines(both)
    const at = lines.findIndex((l) => l.startsWith(HOWTO_PREFIX))
    assert.equal(lines[at - 1], MANY('--artifact <경로>'))
    assert.equal(lines.filter((l) => l.startsWith('  여러 건    ')).length, 1)

    const mixed = [{ kind: 'k1', required: true, artifactRequired: true }, { kind: 'k2', required: true }]
    const mixedLines = manyLines(mixed)
    assert.equal(mixedLines[mixedLines.findIndex((l) => l.startsWith(HOWTO_PREFIX)) - 1], MANY('[--artifact <경로>]'))
  })

  test('lean U12 renderStepBriefing: kind가 하나거나 같은 kind뿐이거나 넘어가는 안내에는 줄이 없다', () => {
    const has = (lines) => lines.some((l) => l.startsWith('  여러 건    '))
    assert.equal(has(manyLines([{ kind: 'k1', required: true }])), false)
    assert.equal(has(manyLines([{ kind: 'k1', required: true }, { kind: 'k1', required: false }])), false)
    assert.equal(has(manyLines([], 't')), false)
    const passing = renderStepBriefing(briefOf('change', 'ui-design', [naOf('ui')])).split('\n')
    assert.equal(has(passing), false)
    assert.equal(passing.some((l) => l.startsWith(HOWTO_PREFIX)), false)
  })

  test('lean U12 renderStepBriefing: 선택자를 고르면 두 줄 모두 같은 꼬리다', () => {
    const kinds = [{ kind: 'k1', required: true, artifactRequired: true }, { kind: 'k2', required: true, artifactRequired: true }]
    const b = { ...buildStepBriefing({ workflow: manyFlow, stepId: 's', capabilities: manyCaps(kinds) }), profilePaths: ['p.yaml'], runId: 'r1' }
    const lines = renderStepBriefing(b).split('\n')
    const at = lines.findIndex((l) => l.startsWith(HOWTO_PREFIX))
    assert.equal(lines[at - 1], MANY('--artifact <경로>', ' --profile p.yaml --run r1'))
    assert.equal(lines[at].endsWith(' --profile p.yaml --run r1'), true)
  })

  test('lean U13 실제 선언: specification에는 여러 건 줄이 있고 kind가 하나인 단계에는 없다', () => {
    const lines = renderStepBriefing(buildStepBriefing({ workflow: flowOf('change'), stepId: 'specification', capabilities: realCaps })).split('\n')
    const at = lines.findIndex((l) => l.startsWith(HOWTO_PREFIX))
    assert.equal(at > 0, true)
    assert.equal(
      lines[at - 1],
      '  여러 건    npm run record -- change specification <kind> <status> --summary "<한 줄>" --artifact <경로> --and <kind> <status> --summary "<한 줄>" --artifact <경로> [--profile <경로>] [--run <runId>]',
    )
    for (const [wf, step] of [['change', 'documentation'], ['change', 'final-verification'], ['decide', 'options']]) {
      const other = renderStepBriefing(buildStepBriefing({ workflow: flowOf(wf), stepId: step, capabilities: realCaps })).split('\n')
      assert.equal(other.some((l) => l.startsWith('  여러 건    ')), false, `${wf}/${step}`)
    }
  })

  const WRITE_ROLES = [
    'decision/agents/decision-facilitator.md',
    'documentation/agents/documentation.md',
    'implementation/agents/implementation.md',
    'incident/agents/incident-responder.md',
    'investigation/agents/investigator.md',
    'performance/agents/performance-analyst.md',
    'specification/agents/spec.md',
    'test-design/agents/tester.md',
  ]
  const READ_ROLES = [
    'requirements/agents/discussion.md',
    'review/agents/review.md',
    'test-execution/agents/test-runner.md',
    'git-operations/agents/git-operator.md',
    'rollout/agents/rollout-operator.md',
  ]
  const roleDoc = (key) => readFileSync(new URL(`../../capabilities/${key}`, import.meta.url), 'utf8')
  const foldText = (text) => text.replace(/\s+/g, ' ').trim()

  const CAP_P1 =
    '**반환은 1,200바이트를 넘기지 않습니다** (ADR-0083). 한글 한 글자는 3바이트라 한글로만 쓰면 400자 남짓입니다. 넘칠 내용은 줄여 버리지 않고 실행 폴더(`.harness/runs/<runId>/`)의 원본 파일에 적고, 반환에는 그 경로를 적습니다. 원본 파일은 이 문서가 실행 폴더 안에 정한 파일이 있으면 그 파일이고, 없으면 `<단계 id>-report.md`입니다. 같은 이름이 이미 있으면 덮어쓰지 않고 `-2`부터 번호를 붙입니다. 증거 레코드가 상한 안에 다 들어가지 않으면 원본 파일의 「증거」 절에 적고, 반환의 증거 칸에는 그 절과 건수만 적습니다. 파일 쓰기가 거부돼 원본을 쓰지 못했으면 이 상한을 따르지 않고 넘칠 내용을 반환에 그대로 두고, 막힌 것 칸에 쓰지 못했다고 적습니다.'
  const CAP_P2 = '반환의 꼴은 아래 다섯 칸입니다. 위 넷 가운데 파일 경로는 바꾼 파일과 원본 두 칸으로 나누고, 넷째는 막힌 것 칸에 적습니다.'
  const CAP_CODE = [
    '```text',
    '결과       됐다 — <한 줄>',
    '바꾼 파일  <경로> · <경로>',
    '원본       .harness/runs/<runId>/<파일>',
    '증거       <kind> <status> — <summary> · <artifact>',
    '막힌 것    없음',
    '```',
  ].join('\n')
  const CAP_P3 =
    '증거 칸은 한 건에 한 줄이라, 여러 건이면 그 칸이 여러 줄이 됩니다. 바꾼 파일 · 원본 · 막힌 것은 없으면 「없음」이라고 적습니다 — 원본이 「없음」이면 넘칠 내용이 없었다는 뜻입니다. 실행 id를 받지 못했으면 지어내지 않습니다. 이 문서가 그때 할 일을 따로 정했으면 그것을 따르고, 아니면 원본을 쓰지 않고 넘칠 내용을 반환에 그대로 둔 채 막힌 것 줄에 「원본 없음 — 실행 id를 받지 못했다」를 적습니다.'

  const returnSection = (text) => {
    const start = text.search(/^## 반환 — .*\(ADR-0047\)\r?$/m)
    if (start === -1) return ''
    const rest = text.slice(start)
    const next = rest.slice(3).search(/^## /m)
    return next === -1 ? rest : rest.slice(0, next + 3)
  }

  test('lean U14 쓰기 도구를 선언한 역할의 문서 집합이 여덟이다', () => {
    const docs = []
    for (const [id, cap] of realCaps) {
      for (const agent of cap?.entrypoints?.agents ?? []) {
        if ((agent.tools ?? []).some((tool) => tool === 'Write' || tool === 'Edit')) docs.push(`${id}/${agent.file}`)
      }
    }
    assert.deepEqual(docs.sort(), [...WRITE_ROLES].sort())
  })

  test('lean U14 쓰기 역할 문서의 반환 절 끝에 상한 · 원본 · 다섯 줄 꼴이 이 순서로 있다', () => {
    const problems = []
    for (const key of WRITE_ROLES) {
      const section = returnSection(roleDoc(key))
      const paragraphs = section.split(/\n\s*\n/)
      const at = paragraphs.findIndex((p) => p.startsWith('넣지 않는 것:'))
      const tail = foldText(paragraphs.slice(at + 1).join('\n\n'))
      const wanted = [CAP_P1, CAP_P2, CAP_CODE, CAP_P3].map(foldText)
      let from = 0
      let ordered = at !== -1
      for (const piece of wanted) {
        const found = tail.indexOf(piece, from)
        if (found === -1 || (from === 0 && found !== 0)) ordered = false
        from = found === -1 ? from : found + piece.length
      }
      if (!ordered) problems.push(`${key}: 상한 문단이 순서대로 없다`)
      if (!section.includes(`${CAP_CODE}\n`)) problems.push(`${key}: 다섯 줄 코드 블록이 그대로가 아니다`)
    }
    assert.deepEqual(problems, [])
  })

  test('lean U15 읽기 전용 · 도구 없는 역할에는 상한이 없고 선언도 그대로다', () => {
    const problems = []
    for (const key of READ_ROLES) {
      const text = roleDoc(key)
      if (text.includes('1,200바이트') || text.includes('ADR-0083')) problems.push(key)
    }
    assert.deepEqual(problems, [])
    const toolsOf = (capability, agentId) => realCaps.get(capability)?.entrypoints?.agents?.find((a) => a.id === agentId)
    for (const [capability, agentId] of [['test-execution', 'test-runner'], ['review', 'review']]) {
      const tools = toolsOf(capability, agentId)?.tools ?? []
      assert.equal(tools.length > 0, true, agentId)
      assert.equal(tools.includes('Write') || tools.includes('Edit'), false, agentId)
    }
    assert.equal(toolsOf('test-execution', 'test-runner')?.readonly, true)
    assert.deepEqual(toolsOf('requirements', 'discussion')?.tools, [])
  })

  test('lean U16 상한 글자에 capability id와 단계 id가 없고 상한을 검사하는 코드가 없다', () => {
    const text = [CAP_P1, CAP_P2, CAP_CODE, CAP_P3].join('\n')
    for (const id of realCaps.keys()) assert.equal(text.includes(`\`${id}\``), false, id)
    assert.doesNotMatch(text, /\b(unit|ui|integration|e2e)-(red|green|design|scaffold)\b/)
    const root = fileURLToPath(new URL('../', import.meta.url))
    const sources = walk(root, (path) => path.endsWith('.mjs') && !/\.test\.mjs$/.test(path))
    assert.equal(sources.length > 0, true)
    const hits = sources.flatMap((path) =>
      readFileSync(path, 'utf8')
        .split('\n')
        .filter((line) => /1,200|1200/.test(line))
        .map((line) => `${require_relative(root, path)}: ${line.trim()}`),
    )
    assert.deepEqual(hits, [])
  })

  test('lean U17 TOOL_COMMANDS record: 사용법이 --and를 받고 설명에 한 건이 없다', () => {
    const record = TOOL_COMMANDS.find((c) => c.name === 'record')
    assert.equal(String(record?.script).includes('[--and <kind> <status> ...]...'), true)
    assert.equal(String(record?.script).includes('[--artifact <경로>]...'), true)
    assert.equal(String(record?.description).includes('한 건'), false)
    assert.equal(String(record?.description).includes('--and'), true)
  })
}

// ---------------------------------------------------------------- bugfix-light
{
  const { readFileSync: blRead, readdirSync: blList, existsSync: blExists } = await import('node:fs')
  const { default: BlAjv } = await import('ajv/dist/2020.js')
  const { flowRequestedEvidence } = await import('../briefing/step.mjs')
  const { loadCapabilities: blLoadCapabilities, loadEvidenceVocabulary: blLoadVocabulary } = await import('../briefing/load.mjs')
  const blFlowEntry = await import('../generators/flow-entry.mjs')

  const blUrl = (path) => new URL(`../../${path}`, import.meta.url)
  const blText = (path) => blRead(blUrl(path), 'utf8')
  const blFlow = (id) => (blExists(blUrl(`workflows/${id}.yaml`)) ? parseYaml(blText(`workflows/${id}.yaml`)) : null)
  const blRealFlows = () =>
    blList(blUrl('workflows'))
      .filter((name) => name.endsWith('.yaml'))
      .map((name) => parseYaml(blText(`workflows/${name}`)))
  const blCapabilities = blLoadCapabilities()
  const blVocabulary = blLoadVocabulary()
  const blDeclaredKinds = (step) => {
    const capability = blCapabilities.get(step.capability)
    const variant = capability?.variants?.[step.variant]
    return (variant?.evidence ?? capability?.evidence ?? []).map((e) => e?.kind)
  }
  const blFold = (text) => text.replace(/\s+/g, ' ').trim()
  const blGraph = (steps) => createWorkflowGraph(steps)
  const blLight = () => {
    const wf = blFlow('bugfix-light')
    assert.ok(wf, 'workflows/bugfix-light.yaml이 있다')
    return wf
  }

  const blPairs = (...pairs) => {
    const groups = []
    for (let mask = 0; mask < 1 << pairs.length; mask++) {
      groups.push({ conditions: pairs.map(([evidence, from], i) => ({ evidence, status: mask >> (pairs.length - 1 - i) & 1 ? 'baseline-only' : 'passed', from })) })
    }
    return groups
  }
  const BL_REVIEW_EXPECT = [
    { evidence: 'test.unit.red-proof', status: 'confirmed', from: 'unit-red' },
    { evidence: 'documentation-impact', status: 'not-applicable', from: 'specification' },
    { evidence: 'test.ui.applicability', status: 'not-applicable', from: 'specification' },
    { evidence: 'test.integration.applicability', status: 'not-applicable', from: 'specification' },
    { evidence: 'test.e2e.applicability', status: 'not-applicable', from: 'specification' },
    { evidence: 'approval-record', status: 'granted', from: 'specification' },
  ]
  const BL_WHEN = 'unit 한 계층에서 재현되고 새 모듈 · 문서 영향이 없는 작은 버그 수정'
  const BL_RULE = '`bugfix-light`는 그 흐름의 설명에 적힌 자격 네 질문에 답한 뒤에만 고른다. 망설여지면 `bugfix`다.'
  const BL_CHANGE_LIGHT_RULE = '`change-light`는 그 흐름의 설명에 적힌 시작 조건에 답한 뒤에만 고른다. 망설여지면 `change`다.'
  const BL_SCAFFOLD_TOKEN = 'implementation.logic-scaffold.completed'

  test('bl U1 flowRequestedEvidence: from이 맞고 선언에 없는 kind만 처음 나온 순서로 모은다', () => {
    const steps = [
      { id: 'a' },
      {
        id: 'b',
        expect: [
          { evidence: 'x.one', status: 's', from: 'a' },
          { evidence: 'declared', status: 's', from: 'a' },
          { evidence: 'y.other', status: 's', from: 'other' },
        ],
      },
      {
        id: 'c',
        expect: [{ evidence: 'x.one', status: 's', from: 'a' }],
        expectAnyOf: [{ conditions: [{ evidence: 'x.two', status: 's', from: 'a' }, { evidence: 'declared', status: 's', from: 'a' }] }],
      },
    ]
    assert.deepEqual(flowRequestedEvidence(steps, 'a', ['declared']), [
      { kind: 'x.one', steps: ['b', 'c'] },
      { kind: 'x.two', steps: ['c'] },
    ])
    assert.deepEqual(flowRequestedEvidence(steps, 'a', []), [
      { kind: 'x.one', steps: ['b', 'c'] },
      { kind: 'declared', steps: ['b', 'c'] },
      { kind: 'x.two', steps: ['c'] },
    ])
    assert.deepEqual(flowRequestedEvidence(steps, 'a', undefined), flowRequestedEvidence(steps, 'a', []))
    assert.deepEqual(flowRequestedEvidence(steps, 'other', []), [{ kind: 'y.other', steps: ['b'] }])
    assert.deepEqual(flowRequestedEvidence(steps, 'none', []), [])
  })

  test('bl U1 flowRequestedEvidence: 같은 단계가 같은 kind를 두 번 찾아도 steps에 한 번만 담는다', () => {
    const steps = [
      { id: 'a' },
      {
        id: 'b',
        expect: [{ evidence: 'k', status: 's', from: 'a' }],
        expectAnyOf: [{ conditions: [{ evidence: 'k', status: 't', from: 'a' }] }],
      },
    ]
    assert.deepEqual(flowRequestedEvidence(steps, 'a', []), [{ kind: 'k', steps: ['b'] }])
  })

  test('bl U1 flowRequestedEvidence: 모양이 틀린 입력은 던지지 않고 빈 배열이다', () => {
    const valid = [{ id: 'a' }, { id: 'b', expect: [{ evidence: 'k', status: 's', from: 'a' }] }]
    assert.deepEqual(flowRequestedEvidence(valid, 'a', []), [{ kind: 'k', steps: ['b'] }], '무동작이 아니다')
    for (const steps of [null, undefined, {}, 'x', 3]) assert.deepEqual(flowRequestedEvidence(steps, 'a', []), [])
    for (const stepId of ['', undefined, null, 3]) assert.deepEqual(flowRequestedEvidence(valid, stepId, []), [])
    const messy = [
      null,
      { id: 'a' },
      { id: 'b', expect: [null, { from: 'a' }, { evidence: '', from: 'a' }, { evidence: 3, from: 'a' }, { evidence: 'k', status: 's', from: 'a' }] },
      { id: 'c', expectAnyOf: [null, { conditions: null }, { conditions: [null, { evidence: 'm', status: 's', from: 'a' }] }] },
    ]
    assert.deepEqual(flowRequestedEvidence(messy, 'a', null), [
      { kind: 'k', steps: ['b'] },
      { kind: 'm', steps: ['c'] },
    ])
  })

  test('bl U2 실제 흐름에서 흐름이 요구하는 증거는 bugfix-light의 unit-green 하나뿐이다', () => {
    blLight()
    const found = []
    for (const wf of blRealFlows()) {
      for (const step of wf.steps) {
        const requested = flowRequestedEvidence(wf.steps, step.id, blDeclaredKinds(step))
        if (requested.length > 0) found.push([`${wf.id}/${step.id}`, requested])
      }
    }
    assert.deepEqual(found, [['bugfix-light/unit-green', [{ kind: 'test.final.result', steps: ['review'] }]]])
  })

  const BL_PROFILES = [{ id: 'p', kind: 'repository', commands: { 'test.unit': { command: 'node --test u.mjs' } } }]
  const BL_NOT_APPLICABLE = ['ui', 'integration', 'e2e'].map((layer) => ({
    kind: `test.${layer}.applicability`,
    status: 'not-applicable',
    step: 'specification',
  }))
  const blBrief = (wf, stepId) =>
    buildStepBriefing({
      workflow: wf,
      stepId,
      capabilities: blCapabilities,
      profiles: BL_PROFILES,
      evidence: BL_NOT_APPLICABLE,
      evidenceVocabulary: blVocabulary,
    })

  test('bl U3 buildStepBriefing: bugfix-light의 unit-green이 흐름 요구 증거 · 완료 조건 · 다시 돌릴 명령을 싣는다', () => {
    const b = blBrief(blLight(), 'unit-green')
    assert.deepEqual(b.evidence.at(-1), {
      kind: 'test.final.result',
      required: true,
      artifactRequired: true,
      flowRequested: true,
      statuses: ['passed', 'failed', 'errored', 'baseline-only'],
    })
    assert.deepEqual(b.completion.requiresEvidence, ['test.unit.result', 'test.final.result'])
    assert.deepEqual(b.rerun?.map((layer) => layer.layer), ['unit', 'ui', 'integration', 'e2e'])
    assert.deepEqual(
      b.rerun.map((layer) => layer.notApplicable),
      [false, true, true, true],
    )
    assert.deepEqual(b.rerunStandsIn, { kind: 'test.final.result', title: '최종 검증' })
  })

  test('bl U3 buildStepBriefing: 다른 흐름의 unit-green과 최종 검증 단계 안내는 바뀌지 않는다', () => {
    blLight()
    for (const id of ['bugfix', 'change']) {
      const b = blBrief(blFlow(id), 'unit-green')
      assert.equal(b.rerun, null, id)
      assert.equal('rerunStandsIn' in b, false, id)
      assert.equal(b.evidence.some((e) => 'flowRequested' in e), false, id)
      assert.deepEqual(b.completion.requiresEvidence, ['test.unit.result'], id)
    }
    const final = blBrief(blFlow('change'), 'final-verification')
    assert.deepEqual(final.rerun.map((layer) => layer.layer), ['unit', 'ui', 'integration', 'e2e'])
    assert.equal('rerunStandsIn' in final, false)
  })

  test('bl U4 renderStepBriefing: 흐름 요구 증거 줄 · 완료 조건 · 다시 돌릴 명령 두 줄이 글자 그대로 나온다', () => {
    const b = blBrief(blLight(), 'unit-green')
    const text = renderStepBriefing(b)
    const lines = text.split('\n')
    const evidenceLine = `  ${'test.final.result'.padEnd(24)}  필수 · artifact 필수 · 이 흐름이 이 단계에 요구한다 · review 단계가 본다`
    const statusLine = `  ${''.padEnd(24)}  status: passed · failed · errored · baseline-only`
    const completionLine = '  완료 조건  test.unit.result · test.final.result'
    const heading = lines.indexOf('다시 돌릴 명령  (계층별)')
    assert.ok(lines.includes(evidenceLine), '증거 줄')
    assert.equal(lines[lines.indexOf(evidenceLine) + 1], statusLine)
    assert.ok(lines.includes(completionLine), '완료 조건 줄')
    assert.ok(heading >= 0, '다시 돌릴 명령 제목')
    assert.deepEqual(lines.slice(heading + 1, heading + 3), [
      '  이 흐름에는 최종 검증 단계가 없다 — 이 단계가 test.final.result도 남긴다 (ADR-0084)',
      '  새로 쓴 테스트만 돌리지 않는다. 돌릴 명령이 green이면 아래를 전부 돌려 바꾼 코드와 관련된 테스트까지 넓힌다 — 결과를 test.final.result로 적는다',
    ])

    const treeLine = '  어느 트리에서 돌렸는지는 npm run record가 적는다 (ADR-0064).'
    const treeAt = lines.indexOf(treeLine, heading)
    assert.ok(treeAt > heading, '트리 줄')
    const evidenceAt = lines.indexOf(evidenceLine)
    const stripped = lines
      .filter((_, i) => i !== evidenceAt && i !== evidenceAt + 1)
      .map((line) => (line === completionLine ? '  완료 조건  test.unit.result' : line))
    const start = stripped.indexOf('다시 돌릴 명령  (계층별)') - 1
    const end = stripped.indexOf(treeLine, start)
    stripped.splice(start, end - start + 1)

    const { rerunStandsIn: _omitted, ...rest } = b
    const reference = renderStepBriefing({
      ...rest,
      evidence: b.evidence.filter((e) => !e.flowRequested),
      completion: blCapabilities.get('test-execution').variants.unit.completion,
      rerun: null,
    })
    assert.equal(stripped.join('\n'), reference)
  })

  test('bl U5 blockedByJudgement: documentation-impact 판정도 뒤 단계의 expect와 견준다', () => {
    const steps = [
      { id: 'specification' },
      {
        id: 'review',
        expect: [{ evidence: 'documentation-impact', status: 'not-applicable', from: 'specification' }],
        expectAnyOf: [{ conditions: [{ evidence: 'documentation-impact', status: 'not-applicable', from: 'specification' }] }],
      },
      {
        id: 'other',
        expectAnyOf: [{ conditions: [{ evidence: 'documentation-impact', status: 'not-applicable', from: 'specification' }] }],
      },
    ]
    const required = [{ kind: 'documentation-impact', status: 'required', step: 'specification' }]
    assert.deepEqual(blockedByJudgement(steps, required), [
      { step: 'review', evidence: 'documentation-impact', wanted: 'not-applicable', actual: 'required', from: 'specification' },
    ])
    assert.deepEqual(blockedByJudgement(steps, [{ kind: 'documentation-impact', status: 'not-applicable', step: 'specification' }]), [])
    assert.deepEqual(blockedByJudgement(steps, []), [])
    assert.deepEqual(blockedByJudgement(undefined, required), [])
  })

  test('bl U5 blockedByJudgement: 실제 change · bugfix · change-light는 문서 영향 판정으로 막히지 않는다', () => {
    const steps = [
      { id: 'specification' },
      { id: 'review', expect: [{ evidence: 'documentation-impact', status: 'not-applicable', from: 'specification' }] },
    ]
    const required = [{ kind: 'documentation-impact', status: 'required', step: 'specification' }]
    assert.equal(blockedByJudgement(steps, required).length, 1, '무동작이 아니다')
    for (const id of ['change', 'bugfix', 'change-light']) {
      assert.deepEqual(blockedByJudgement(blFlow(id).steps, required), [], id)
    }
  })

  test('bl U6 경고 맺음 줄: 문서 영향이 섞이면 새 줄이고 계층 판정뿐이면 지금 줄이다', () => {
    const review = (expect) => ({ id: 'review', expect })
    const docCondition = { evidence: 'documentation-impact', status: 'not-applicable', from: 'specification' }
    const uiCondition = { evidence: 'test.ui.applicability', status: 'not-applicable', from: 'specification' }
    const brief = (condition, records) =>
      renderStepBriefing(
        buildStepBriefing({
          workflow: {
            id: 'w',
            steps: [
              { id: 'specification' },
              { id: 'logic', expect: [{ evidence: 'contract-diff', status: 'recorded', from: 'specification' }] },
              review(condition),
            ],
          },
          stepId: 'logic',
          capabilities: new Map(),
          evidence: records,
        }),
      )
    const around = (text) => {
      const lines = text.split('\n').map((line) => line.trim())
      const at = lines.indexOf('⚠ 이 흐름으로는 끝까지 갈 수 없다')
      assert.ok(at >= 0, '경고 묶음')
      return lines.slice(at + 1, lines.indexOf('', at + 1) === -1 ? undefined : lines.indexOf('', at + 1))
    }
    const docRecord = { kind: 'documentation-impact', status: 'required', step: 'specification' }
    const uiRecord = { kind: 'test.ui.applicability', status: 'applicable', step: 'specification' }
    const docLine = 'documentation-impact 가 required 로 판정됐는데 review 단계는 not-applicable 여야 열린다'
    const uiLine = 'test.ui.applicability 가 applicable 로 판정됐는데 review 단계는 not-applicable 여야 열린다'
    const rest = '아래는 참고다. 이 단계를 수행하지 않고 증거도 남기지 않는다.'

    assert.deepEqual(around(brief([docCondition], [docRecord])), [
      docLine,
      '판정을 굽히지 않는다. 여기서 멈추고 그 판정으로 끝까지 갈 수 있는 흐름으로 옮긴다 (ADR-0067 · ADR-0084).',
      rest,
    ])
    assert.deepEqual(around(brief([docCondition, uiCondition], [docRecord, uiRecord])), [
      docLine,
      uiLine,
      '판정을 굽히지 않는다. 여기서 멈추고 그 판정으로 끝까지 갈 수 있는 흐름으로 옮긴다 (ADR-0067 · ADR-0084).',
      rest,
    ])
    assert.deepEqual(around(brief([uiCondition], [uiRecord])), [
      uiLine,
      '판정을 굽히지 않는다. 여기서 멈추고 그 계층의 단계가 있는 흐름으로 옮긴다 (ADR-0045 · ADR-0067).',
      rest,
    ])
  })

  test('bl U7 findMissingScaffolds: assumes가 스캐폴드의 산출을 적으면 빠진 것이 아니다', () => {
    const wf = blLight()
    const graph = blGraph(wf.steps)
    assert.deepEqual(findMissingScaffolds(wf.steps, graph, blCapabilities, wf.assumes), [])
    assert.deepEqual(findMissingScaffolds(wf.steps, graph, blCapabilities, []), [{ step: 'logic-fix', scaffold: 'logic-scaffold' }])
    assert.deepEqual(findMissingScaffolds(wf.steps, graph, blCapabilities), [{ step: 'logic-fix', scaffold: 'logic-scaffold' }])
    for (const bad of [undefined, null, 'x']) {
      assert.doesNotThrow(() => findMissingScaffolds(wf.steps, graph, blCapabilities, bad))
      assert.deepEqual(findMissingScaffolds(wf.steps, graph, blCapabilities, bad), [{ step: 'logic-fix', scaffold: 'logic-scaffold' }])
    }
    assert.deepEqual(findMissingScaffolds(wf.steps, graph, blCapabilities, [BL_SCAFFOLD_TOKEN]), [])
  })

  test('bl U7 findMissingScaffolds: 실제 흐름 전부가 자기 assumes로 빈 배열이다', () => {
    blLight()
    for (const wf of blRealFlows()) {
      assert.deepEqual(findMissingScaffolds(wf.steps, blGraph(wf.steps), blCapabilities, wf.assumes ?? []), [], wf.id)
    }
  })

  test('bl U8 findUnusedAssumes: 스캐폴드 토큰은 그 변형을 쓰는 단계가 있으면 쓰인 것이다', () => {
    const wf = blLight()
    assert.deepEqual(findUnusedAssumes(wf.steps, blCapabilities, wf.assumes), [])
    const withoutLogic = wf.steps.filter((step) => step.variant !== 'logic')
    assert.deepEqual(findUnusedAssumes(withoutLogic, blCapabilities, [BL_SCAFFOLD_TOKEN]), [
      { token: BL_SCAFFOLD_TOKEN, reason: 'unrequired' },
    ])
    const change = blFlow('change')
    assert.deepEqual(findUnusedAssumes(change.steps, blCapabilities, [BL_SCAFFOLD_TOKEN]), [
      { token: BL_SCAFFOLD_TOKEN, reason: 'produced-in-flow' },
    ])
  })

  test('bl U9 findDocumentationBypass: 문서 영향 해당 없음을 전이 조건으로 보는 판정 단계는 문서 단계를 요구하지 않는다', () => {
    const wf = blLight()
    assert.deepEqual(findDocumentationBypass(wf.steps, blGraph(wf.steps)), [])

    const without = structuredClone(wf.steps)
    const review = without.find((step) => step.id === 'review')
    review.expect = review.expect.filter((c) => c.evidence !== 'documentation-impact')
    assert.deepEqual(findDocumentationBypass(without, blGraph(without)), [{ stepId: 'review', reason: 'missing' }])

    const elsewhere = structuredClone(wf.steps)
    elsewhere.find((step) => step.id === 'review').expect.find((c) => c.evidence === 'documentation-impact').from = 'unit-red'
    assert.deepEqual(findDocumentationBypass(elsewhere, blGraph(elsewhere)), [{ stepId: 'review', reason: 'missing' }])

    const anyOf = structuredClone(wf.steps)
    const judge = anyOf.find((step) => step.id === 'review')
    const moved = judge.expect.find((c) => c.evidence === 'documentation-impact')
    judge.expect = judge.expect.filter((c) => c !== moved)
    judge.expectAnyOf = [{ conditions: [moved] }]
    assert.deepEqual(findDocumentationBypass(anyOf, blGraph(anyOf)), [{ stepId: 'review', reason: 'missing' }])
  })

  test('bl U9 findDocumentationBypass: 실제 흐름 전부가 빈 배열이다', () => {
    blLight()
    for (const wf of blRealFlows()) assert.deepEqual(findDocumentationBypass(wf.steps, blGraph(wf.steps)), [], wf.id)
  })

  test('bl U10 workflows/bugfix-light.yaml이 계약의 흐름이다', () => {
    const wf = blLight()
    assert.deepEqual(
      wf.steps.map((step) => step.id),
      ['specification', 'baseline', 'unit-reproduction', 'unit-red', 'logic-fix', 'unit-green', 'review', 'inspect', 'commit', 'push', 'pr-preview', 'pr-create', 'pr-update'],
    )
    assert.deepEqual(wf.assumes, ['requirements.spec', 'requirements.completed', BL_SCAFFOLD_TOKEN])
    assert.equal(wf.when, BL_WHEN)
    assert.deepEqual(wf.steps.find((step) => step.id === 'review').expect, BL_REVIEW_EXPECT)
    assert.deepEqual(wf.steps.find((step) => step.id === 'review').expectAnyOf, blPairs(['test.unit.result', 'unit-green'], ['test.final.result', 'unit-green']))
    assert.equal(wf.steps.some((step) => step.capability === 'requirements' || step.capability === 'documentation'), false)
    assert.equal(
      wf.steps.some((step) => /^(logic-scaffold|ui.*|integration.*|e2e.*|final)$/.test(step.variant ?? '')),
      false,
    )
    assert.deepEqual(wf.steps.find((step) => step.id === 'logic-fix').gate, 'require-red-evidence')
    assert.deepEqual(wf.steps.find((step) => step.id === 'review').gate, ['require-test-evidence', 'require-documentation-evidence'])
    assert.deepEqual(stepPosition(wf, 'review', []), { index: 7, total: 7 })
  })

  test('bl U10 workflows/bugfix-light.yaml이 워크플로 스키마를 통과한다', () => {
    const wf = blLight()
    const validate = new BlAjv({ allErrors: true, strict: false }).compile(JSON.parse(blText('packages/manifest-contracts/workflow.schema.json')))
    assert.equal(validate(wf), true, JSON.stringify(validate.errors))
  })

  const BL_PROTECTED = {
    bugfix: {
      ids: ['requirements', 'specification', 'baseline', 'logic-scaffold', 'unit-reproduction', 'unit-red', 'logic-fix', 'unit-green', 'ui-scaffold', 'ui-reproduction', 'ui-red', 'ui-fix', 'ui-green', 'integration-reproduction', 'integration-red', 'integration-fix', 'integration-green', 'e2e-reproduction', 'e2e-red', 'e2e-fix', 'e2e-green', 'documentation', 'final-verification', 'review', 'inspect', 'commit', 'push', 'pr-create', 'pr-update'],
      expect: [],
    },
    change: {
      ids: ['requirements', 'specification', 'baseline', 'logic-scaffold', 'unit-design', 'unit-red', 'logic', 'unit-green', 'ui-scaffold', 'ui-design', 'ui-red', 'ui-implementation', 'ui-green', 'integration-design', 'integration-red', 'integration-implementation', 'integration-green', 'e2e-design', 'e2e-red', 'e2e-implementation', 'e2e-green', 'documentation', 'final-verification', 'review', 'inspect', 'commit', 'push', 'pr-preview', 'pr-create', 'pr-update'],
      expect: [],
    },
    'change-light': {
      ids: ['specification', 'baseline', 'logic-scaffold', 'unit-design', 'unit-red', 'logic', 'unit-green', 'ui-scaffold', 'ui-design', 'ui-red', 'ui-implementation', 'ui-green', 'documentation', 'final-verification', 'review', 'inspect', 'commit', 'push', 'pr-preview', 'pr-create', 'pr-update'],
      expect: [
        { evidence: 'test.integration.applicability', status: 'not-applicable', from: 'specification' },
        { evidence: 'test.e2e.applicability', status: 'not-applicable', from: 'specification' },
        { evidence: 'approval-record', status: 'granted', from: 'specification' },
      ],
    },
  }

  test('bl U11 보호: bugfix · change · change-light의 단계 목록과 판정 전이 조건은 그대로다', () => {
    for (const [id, expected] of Object.entries(BL_PROTECTED)) {
      const wf = blFlow(id)
      assert.deepEqual(wf.steps.map((step) => step.id), expected.ids, id)
      assert.deepEqual(wf.steps.find((step) => step.id === 'review').expect ?? [], expected.expect, id)
      const skipped = ['passed', 'baseline-only'].map((status) => ({
        conditions: [
          { evidence: 'test.unit.applicability', status: 'not-applicable', from: 'specification' },
          { evidence: 'approval-record', status: 'granted', from: 'specification' },
          { evidence: 'test.final.result', status, from: 'final-verification' },
        ],
      }))
      assert.deepEqual(wf.steps.find((step) => step.id === 'review').expectAnyOf, [...blPairs(['test.unit.result', 'unit-green'], ['test.final.result', 'final-verification']), ...skipped], id)
    }
  })

  test('bl U12 FLOW_ENTRY_RULES: 다섯째 자리가 bugfix-light 규칙이고 그 앞이 change-light 규칙이다', () => {
    assert.equal(blFlowEntry.FLOW_ENTRY_RULES[4], BL_RULE)
    assert.equal(blFlowEntry.FLOW_ENTRY_RULES[3], BL_CHANGE_LIGHT_RULE)
    const out = blFlowEntry.renderFlowEntry([{ id: 'alpha', when: '알파' }])
    assert.equal(out.split('\n').filter((line) => line.startsWith('- ')).length, 6)
    assert.equal(out.includes(`- ${BL_RULE}\n`), true)
  })

  const BL_SPEC_PARAGRAPHS = [
    '**판정 단계의 전이 조건이 이 단계의 판정을 정한 값으로 요구하는 흐름이 있습니다** (ADR-0084). 부른 쪽이 알려 준 흐름의 워크플로 파일에서 판정 단계의 `expect`를 읽습니다. 그 값으로 판정할 수 없으면 판정을 굽히지 않습니다 — 사실대로 적고, 반환의 막힌 것 칸에 「자격 밖 — <어느 증거가 무엇이어야 하는데 무엇인지>」를 적습니다. 부른 쪽이 계층 단계가 있는 흐름으로 처음부터 다시 시작합니다. 증거는 이어받지 않습니다.',
    '**버그 수정을 unit 한 계층으로 끝내는 흐름이면 자격 넷에 답합니다.** 넷 다 참이어야 그 흐름으로 끝까지 갑니다. 질문마다 어떻게 확인했는지(읽은 파일 · 돌린 명령)를 테스트 계획의 자격 절에 적습니다.',
    '1. 버그가 unit 테스트 하나의 단언 실패로 재현되는가 — 재현 테스트가 부를 함수와 그 함수가 지금 내는 틀린 값을 적을 수 있는가.',
    '2. 재현 테스트가 import하는 저장소의 모듈이 전부 지금 저장소에 있는가(`git ls-files <경로>`로 확인 — 런타임 내장 모듈과 설치된 의존성은 이 확인에서 뺍니다). 새 모듈이 필요하면 거짓입니다 — 모듈 해석 실패는 red가 아니고, 그 흐름에는 껍데기를 만들 단계가 없습니다.',
    '3. 문서 영향이 해당 없음인가.',
    '4. ui · 통합 · E2E 계층이 모두 해당 없음인가.',
  ]
  const BL_RUNNER_MOOT =
    'unit · ui에서 첫 실행부터 전부 통과하면 red가 관찰되지 않은 것입니다. 두 계층에는 `moot`가 없으므로 `rejected`로 기록하고 `summary`에 「첫 실행부터 통과」라고 적습니다.'
  const BL_RUNNER_SECTION = [
    '## 3.2 최종 검증 단계가 없는 흐름의 green 확인',
    '단계 안내의 「남겨야 하는 증거」에 `test.final.result`가 「이 흐름이 이 단계에 요구한다」로 나오면, 그 흐름에는 최종 검증 단계가 없고 이 green 확인이 판정 전 마지막 실행입니다 (ADR-0084).',
    '- 먼저 「돌릴 명령」으로 이 계층의 green을 확인해 `test.<layer>.result`로 기록합니다.',
    '- 이어서 「다시 돌릴 명령」을 전부 돌립니다. 새로 쓴 테스트만 돌리지 않습니다 — 바꾼 코드와 관련된 테스트까지 넓혀 돌린 결과가 `test.final.result`입니다.',
    '- 3.1절의 규칙이 그대로 붙습니다. 다 돌린 뒤 아무것도 고치지 않은 채로 기록하고, 원본마다 `--artifact`를 주고, 하나라도 실패하면 `failed`입니다.',
  ]
  const BL_REVIEW_SENTENCE = '흐름에 최종 검증 단계가 없으면 그 증거를 남긴 단계(전이 조건의 `from`)로 되돌립니다.'

  test('bl U13 spec.md: 판정 단계 전이 조건 문단과 자격 네 질문이 E2E 예외 문단 뒤 · 계약 고정 요약 앞에 이 순서로 있다', () => {
    const doc = blFold(blText('capabilities/specification/agents/spec.md'))
    const anchor = doc.indexOf('통합 계층에는 이 예외가 없습니다.')
    const summary = doc.indexOf('5. 계약 고정 요약')
    assert.ok(anchor >= 0 && summary > anchor, '앵커')
    let cursor = anchor
    for (const part of BL_SPEC_PARAGRAPHS) {
      const at = doc.indexOf(blFold(part), cursor)
      assert.ok(at >= 0, part.slice(0, 30))
      cursor = at + blFold(part).length
    }
    assert.ok(cursor < summary, '계약 고정 요약 앞')
  })

  test('bl U13 test-runner.md: 첫 실행부터 통과 문장이 2절에, 3.2절이 3.1절 뒤 · 4절 앞에 있다', () => {
    const doc = blFold(blText('capabilities/test-execution/agents/test-runner.md'))
    const table = doc.indexOf('사용자 여정 결과 단언 실패만 인정 |')
    const moot = doc.indexOf(blFold(BL_RUNNER_MOOT))
    assert.ok(table >= 0 && moot > table, '표 뒤에 있다')
    assert.ok(moot < doc.indexOf('화면·서버·픽스처가 없어'), '다음 문단 앞에 있다')
    assert.ok(moot < doc.indexOf('## 3. 증거 기록'), '2절 안에 있다')

    const section = doc.indexOf(blFold(BL_RUNNER_SECTION.join(' ')))
    assert.ok(section >= 0, '3.2절')
    assert.ok(section > doc.indexOf('## 3.1 최종 검증'), '3.1절 뒤')
    assert.ok(section < doc.indexOf('## 4. 해당 없음'), '4절 앞')
  })

  test('bl U14 declaredKindsByStep: 흐름이 그 단계에 요구하는 증거도 그 단계가 남기는 것으로 센다', async () => {
    const { declaredKindsByStep } = await import('../briefing/step.mjs')
    const kinds = declaredKindsByStep(blLight(), blCapabilities, [])
    assert.ok(kinds['unit-green'].includes('test.unit.result'))
    assert.ok(kinds['unit-green'].includes('test.final.result'))
  })

  test('bl U13 review.md: 최종 검증 단계가 없는 흐름의 되돌림 문장이 있다', () => {
    const doc = blFold(blText('capabilities/review/agents/review.md'))
    const at = doc.indexOf(blFold(BL_REVIEW_SENTENCE))
    assert.ok(at >= 0, '문장')
    assert.ok(at > doc.indexOf('최종 검증으로 되돌립니다'), '기존 문장 뒤')
  })

  test('bl U13 새 역할 문서 글자에 이웃 capability id · 단계 id · 흐름 id가 없다', () => {
    const inserted = [...BL_SPEC_PARAGRAPHS, BL_RUNNER_MOOT, ...BL_RUNNER_SECTION, BL_REVIEW_SENTENCE].join('\n')
    assert.ok(blCapabilities.size > 0)
    for (const id of blCapabilities.keys()) assert.equal(inserted.includes(`\`${id}\``), false, id)
    assert.doesNotMatch(inserted, /\b(unit|ui|integration|e2e)-(red|green|design|scaffold|reproduction)\b/)
    assert.doesNotMatch(inserted, /logic-fix|final-verification|bugfix-light/)
    for (const [file, sentinel] of [
      ['capabilities/specification/agents/spec.md', BL_SPEC_PARAGRAPHS[0]],
      ['capabilities/test-execution/agents/test-runner.md', BL_RUNNER_MOOT],
      ['capabilities/review/agents/review.md', BL_REVIEW_SENTENCE],
    ]) {
      assert.equal(blFold(blText(file)).includes(blFold(sentinel)), true, `${file}에 새 글자가 있다`)
    }
  })
}

// ---------------------------------------------------------------- 기준선 실패와 다시 고정 뒤 red
{
  const { readFileSync: brRead, existsSync: brExists } = await import('node:fs')
  const brBaseline = await import('../briefing/baseline.mjs')
  const { refreezeRedNoticeOf } = await import('../briefing/refreeze.mjs')
  const brRecord = await import('../briefing/record.mjs')
  const brStep = await import('../briefing/step.mjs')

  const brUrl = (path) => new URL(`../../${path}`, import.meta.url)
  const brText = (path) => brRead(brUrl(path), 'utf8')
  const brFold = (text) => text.replace(/\s+/g, ' ').trim()
  const brFlow = (id) => {
    assert.ok(brExists(brUrl(`workflows/${id}.yaml`)), `workflows/${id}.yaml이 있다`)
    return parseYaml(brText(`workflows/${id}.yaml`))
  }
  const BR_FLOWS = ['change', 'bugfix', 'change-light', 'bugfix-light']

  const F_A = 'test.unit assertion contracts > 계산이 맞다'
  const F_B = 'test.e2e TypeError 로그인 > 실패한다'
  const F_C = 'test.integration#api ERR_MODULE_NOT_FOUND 서버 시작'

  // ---- U1
  test('br U1 parseFailure: 정상 항목을 칸으로 나눈다', () => {
    assert.deepEqual(brBaseline.parseFailure(F_A), {
      key: 'test.unit',
      target: null,
      kind: 'assertion',
      name: 'contracts > 계산이 맞다',
      text: F_A,
    })
    assert.deepEqual(brBaseline.parseFailure(F_C), {
      key: 'test.integration',
      target: 'api',
      kind: 'ERR_MODULE_NOT_FOUND',
      name: '서버 시작',
      text: F_C,
    })
  })

  test('br U1 parseFailure: 칸 사이 공백은 하나로 정규화하고 앞뒤 공백은 뺀다', () => {
    assert.deepEqual(brBaseline.parseFailure('  test.unit    assertion    a b  '), {
      key: 'test.unit',
      target: null,
      kind: 'assertion',
      name: 'a b',
      text: 'test.unit assertion a b',
    })
  })

  test('br U1 parseFailure: 모양이 틀리면 null이다', () => {
    const bad = ['test.unit assertion', 'test.unit', '', '-bad assertion x', 'test.unit 1Bad x', 'test.unit bad-kind x', 'test.unit# assertion x', 42, null, undefined, {}]
    assert.deepEqual(bad.map((text) => brBaseline.parseFailure(text)), bad.map(() => null))
    assert.notEqual(brBaseline.parseFailure(F_A), null)
  })

  // ---- U2
  test('br U2 sameFailure: 키 · 대상 · 종류 · 이름이 다 같을 때만 같다', () => {
    const p = brBaseline.parseFailure
    assert.equal(brBaseline.sameFailure(p(F_A), p(F_A)), true)
    assert.equal(brBaseline.sameFailure(p('test.unit assertion a'), p('test.unit  assertion  a')), true)
    assert.equal(brBaseline.sameFailure(p('test.unit assertion a'), p('test.ui assertion a')), false)
    assert.equal(brBaseline.sameFailure(p('test.unit#x assertion a'), p('test.unit#y assertion a')), false)
    assert.equal(brBaseline.sameFailure(p('test.unit assertion a'), p('test.unit TypeError a')), false)
    assert.equal(brBaseline.sameFailure(p('test.unit assertion a'), p('test.unit assertion b')), false)
  })

  test('br U2 sameFailure: unknown 종류와 null은 어떤 것과도 같지 않다', () => {
    const p = brBaseline.parseFailure
    assert.equal(brBaseline.sameFailure(p('test.unit unknown a'), p('test.unit unknown a')), false)
    assert.equal(brBaseline.sameFailure(null, p(F_A)), false)
    assert.equal(brBaseline.sameFailure(p(F_A), null), false)
    assert.equal(brBaseline.sameFailure(null, null), false)
  })

  // ---- U3
  const BR_STEPS = [
    { id: 'specification', capability: 'specification' },
    { id: 'baseline', capability: 'test-execution', variant: 'baseline' },
    { id: 'logic-scaffold', capability: 'implementation', variant: 'logic-scaffold' },
    { id: 'commit', capability: 'git-operations' },
  ]
  const brBaseRec = (failures, extra = {}) => ({
    kind: 'test.baseline.result',
    status: 'failed',
    step: 'baseline',
    artifact: '.harness/runs/r/baseline.txt',
    ...(failures ? { failures } : {}),
    ...extra,
  })
  const brScaffoldRec = { kind: 'contract-diff', status: 'recorded', step: 'logic-scaffold' }
  const brProblem = (r) => r && { ok: r.ok, problem: r.problem, detail: r.detail }

  test('br U3 baselineOf: 기준선 단계가 없으면 no-baseline-step이다', () => {
    const r = brBaseline.baselineOf([{ id: 'specification', capability: 'specification' }], [])
    assert.deepEqual(brProblem(r), { ok: false, problem: 'no-baseline-step', detail: undefined })
  })

  test('br U3 baselineOf: 기록이 없으면 missing이다', () => {
    assert.deepEqual(brProblem(brBaseline.baselineOf(BR_STEPS, [])), { ok: false, problem: 'missing', detail: undefined })
    assert.deepEqual(brProblem(brBaseline.baselineOf(BR_STEPS, undefined)), { ok: false, problem: 'missing', detail: undefined })
  })

  test('br U3 baselineOf: 다음 단계의 기록보다 늦게 적혔으면 late다', () => {
    const r = brBaseline.baselineOf(BR_STEPS, [brScaffoldRec, brBaseRec([F_A])])
    assert.deepEqual(brProblem(r), { ok: false, problem: 'late', detail: undefined })
  })

  test('br U3 baselineOf: failed가 아니면 not-failed이고 detail에 status가 있다', () => {
    const r = brBaseline.baselineOf(BR_STEPS, [brBaseRec(undefined, { status: 'passed' })])
    assert.deepEqual(brProblem(r), { ok: false, problem: 'not-failed', detail: 'passed' })
  })

  test('br U3 baselineOf: 읽히는 항목이 하나도 없으면 no-failures다', () => {
    assert.deepEqual(brProblem(brBaseline.baselineOf(BR_STEPS, [brBaseRec()])), { ok: false, problem: 'no-failures', detail: undefined })
    assert.deepEqual(brProblem(brBaseline.baselineOf(BR_STEPS, [brBaseRec(['모양 틀림'])])), { ok: false, problem: 'no-failures', detail: undefined })
  })

  test('br U3 baselineOf: 쓸 수 있으면 ok이고 읽은 항목과 버린 수를 돌려준다', () => {
    const rec = brBaseRec([F_A, '모양 틀림', F_B])
    const r = brBaseline.baselineOf(BR_STEPS, [rec])
    assert.deepEqual(r && { ok: r.ok, step: r.step, texts: r.failures?.map((f) => f.text), ignored: r.ignored }, {
      ok: true,
      step: 'baseline',
      texts: [F_A, F_B],
      ignored: 1,
    })
    assert.equal(r.record, rec)
  })

  test('br U3 baselineOf: Git 단계의 기록은 경계가 아니다', () => {
    const git = { kind: 'x.y', status: 'z', step: 'commit' }
    const r = brBaseline.baselineOf(BR_STEPS, [git, brBaseRec([F_A])])
    assert.deepEqual(brProblem(r), { ok: true, problem: undefined, detail: undefined })
  })

  test('br U3 baselineOf: 같은 단계의 기록이 둘이면 경계 앞의 마지막을 쓴다', () => {
    const first = brBaseRec([F_A])
    const second = brBaseRec([F_B])
    const third = brBaseRec([F_C])
    const r = brBaseline.baselineOf(BR_STEPS, [first, second, brScaffoldRec, third])
    assert.equal(r?.ok, true)
    assert.equal(r.record, second)
    assert.deepEqual(r.failures.map((f) => f.text), [F_B])
  })

  // ---- U4
  test('br U4 compareWithBaseline: 원래 글자로 matched · unmatched를 나눈다', () => {
    const base = brBaseline.baselineOf(BR_STEPS, [brBaseRec([F_A, F_B])])
    const spaced = 'test.unit  assertion  contracts > 계산이 맞다'
    const record = { failures: [spaced, F_C, '모양 틀림'] }
    assert.deepEqual(brBaseline.compareWithBaseline(record, base), { matched: [spaced], unmatched: [F_C, '모양 틀림'] })
    assert.deepEqual(brBaseline.compareWithBaseline({}, base), { matched: [], unmatched: [] })
  })

  test('br U4 compareWithBaseline: 기준선을 쓸 수 없으면 전부 unmatched다', () => {
    const none = brBaseline.baselineOf(BR_STEPS, [])
    assert.deepEqual(brBaseline.compareWithBaseline({ failures: [F_A, F_B] }, none), { matched: [], unmatched: [F_A, F_B] })
  })

  // ---- U5
  const brCheck = (record, evidence = [brBaseRec([F_A, F_B])]) => brBaseline.checkBaselineRecord({ record, steps: BR_STEPS, evidence })
  const BR_NOTICE_ALL = '알림: 실패가 전부 기준선에 있다 — baseline-only로 적을 수 있다'
  const BR_NOTICE_NO_LIST = '알림: 기준선이 failed인데 --failure가 없다 — 뒤 단계가 견줄 목록이 없어 baseline-only를 적을 수 없다'
  const brFinal = (status, failures) => ({ kind: 'test.final.result', status, step: 'final-verification', ...(failures ? { failures } : {}) })

  test('br U5 checkBaselineRecord: 모양이 틀린 항목은 failure-malformed다', () => {
    const out = brCheck(brFinal('failed', ['모양 틀림']))
    assert.deepEqual(out?.problems, [{ problem: 'failure-malformed', detail: '모양 틀림' }])
  })

  test('br U5 checkBaselineRecord: failures를 붙일 수 없는 kind · status는 failures-not-allowed다', () => {
    const a = brCheck({ kind: 'review-verdict', status: 'passed', step: 'review', failures: [F_A] })
    assert.deepEqual(a?.problems, [{ problem: 'failures-not-allowed', detail: 'review-verdict: passed' }])
    const b = brCheck({ kind: 'test.unit.result', status: 'passed', step: 'unit-green', failures: [F_A] })
    assert.deepEqual(b?.problems, [{ problem: 'failures-not-allowed', detail: 'test.unit.result: passed' }])
  })

  test('br U5 checkBaselineRecord: 다음 단계의 기록 뒤에 적는 기준선은 baseline-late다', () => {
    const out = brCheck(brBaseRec([F_A]), [brScaffoldRec])
    assert.deepEqual(out?.problems, [{ problem: 'baseline-late', detail: 'logic-scaffold' }])
    assert.deepEqual(brCheck(brBaseRec([F_A]), [])?.problems, [])
  })

  test('br U5 checkBaselineRecord: 목록 없는 failed 기준선은 알림만 낸다', () => {
    assert.deepEqual(brCheck(brBaseRec(), []), { problems: [], notices: [BR_NOTICE_NO_LIST] })
  })

  test('br U5 checkBaselineRecord: 목록 없는 baseline-only는 baseline-only-without-failures다', () => {
    const out = brCheck(brFinal('baseline-only'))
    assert.deepEqual(out?.problems?.map((p) => p.problem), ['baseline-only-without-failures'])
  })

  test('br U5 checkBaselineRecord: 기준선을 쓸 수 없으면 baseline-unusable이고 detail이 이유다', () => {
    const out = brCheck(brFinal('baseline-only', [F_A]), [])
    assert.deepEqual(out?.problems?.find((p) => p.problem === 'baseline-unusable'), { problem: 'baseline-unusable', detail: '기준선 기록이 없다' })
    const passed = brCheck(brFinal('baseline-only', [F_A]), [brBaseRec(undefined, { status: 'passed' })])
    assert.deepEqual(passed?.problems?.find((p) => p.problem === 'baseline-unusable'), {
      problem: 'baseline-unusable',
      detail: '기준선이 failed가 아니다 (passed)',
    })
  })

  test('br U5 checkBaselineRecord: 기준선에 없는 실패가 있으면 not-in-baseline이고 detail은 · 로 잇는다', () => {
    const out = brCheck(brFinal('baseline-only', [F_A, F_C, '모양 틀림']))
    assert.deepEqual(out?.problems?.find((p) => p.problem === 'not-in-baseline'), { problem: 'not-in-baseline', detail: `${F_C} · 모양 틀림` })
  })

  test('br U5 checkBaselineRecord: 전부 기준선에 있는 failed는 알림, baseline-only는 깨끗하다', () => {
    assert.deepEqual(brCheck(brFinal('failed', [F_A, F_B])), { problems: [], notices: [BR_NOTICE_ALL] })
    assert.deepEqual(brCheck(brFinal('baseline-only', [F_B])), { problems: [], notices: [] })
    assert.deepEqual(brCheck(brFinal('failed', [F_A, F_C])), { problems: [], notices: [] })
    assert.deepEqual(brCheck(brFinal('failed', [F_A]), [])?.notices, [])
  })

  // ---- U6
  test('br U6 baselineProblemText: 다섯 글자가 정해져 있다', () => {
    const t = (problem, detail) => brBaseline.baselineProblemText({ ok: false, problem, ...(detail ? { detail } : {}) })
    assert.deepEqual(
      [t('no-baseline-step'), t('missing'), t('late'), t('not-failed', 'passed'), t('no-failures')],
      [
        '이 흐름에 기준선 단계가 없다',
        '기준선 기록이 없다',
        '기준선이 다음 단계의 기록보다 늦게 적혔다',
        '기준선이 failed가 아니다 (passed)',
        '기준선에 실패 목록이 없다',
      ],
    )
  })

  // ---- U7
  test('br U7 buildRecord: failures는 문자열만 · 다듬고 · 빈 값과 중복을 뺀 목록이다', () => {
    const r = brRecord.buildRecord({ kind: 'k.x', status: 's', step: 'a', failures: [' a b ', 'a b', '', '  ', 3, null, 'c d'] })
    assert.deepEqual(r, { kind: 'k.x', status: 's', step: 'a', failures: ['a b', 'c d'] })
  })

  test('br U7 buildRecord: 목록이 비거나 배열이 아니면 failures 키가 없다', () => {
    for (const failures of [[], ['', '  '], 'a b', undefined, null]) {
      assert.deepEqual(brRecord.buildRecord({ kind: 'k.x', status: 's', step: 'a', failures }), { kind: 'k.x', status: 's', step: 'a' })
    }
  })

  test('br U7 buildRecord: 필드 순서는 artifacts 뒤 failures 뒤 producedBy다', () => {
    const r = brRecord.buildRecord({
      producedBy: 'p',
      failures: ['a b'],
      artifact: ['x.txt', 'y.txt'],
      tree: 't',
      summary: 's',
      workflow: 'w',
      step: 'st',
      status: 'ok',
      kind: 'k.x',
    })
    assert.deepEqual(Object.keys(r), ['kind', 'status', 'step', 'workflow', 'summary', 'tree', 'artifact', 'artifacts', 'failures', 'producedBy'])
  })

  test('br U7 renderRecord: failures를 따옴표 친 블록 목록으로 쓴다', () => {
    const text = brRecord.renderRecord({ kind: 'test.baseline.result', status: 'failed', step: 'baseline', failures: ['test.unit assertion a'], producedBy: 'p' })
    assert.equal(
      text,
      ['- kind: test.baseline.result', '  status: failed', '  step: baseline', '  failures:', '    - "test.unit assertion a"', '  producedBy: p', ''].join('\n'),
    )
  })

  test('br U7 appendRecord: failures가 든 레코드가 왕복한다', () => {
    const record = { kind: 'test.baseline.result', status: 'failed', step: 'baseline', failures: [F_A, F_B] }
    const out = brRecord.appendRecord('', record, parseYaml)
    assert.equal(typeof out?.text, 'string')
    assert.deepEqual(parseYaml(out.text), [record])
    const again = brRecord.appendRecord(out.text, { ...record, failures: [F_C] }, parseYaml)
    assert.equal(again?.count, 2)
  })

  // ---- U8
  const BR_ARGS = ['change', 'baseline', 'test.baseline.result', 'failed']
  test('br U8 parseRecordArgs: --failure를 반복해 받고 건마다 나눈다', () => {
    const r = brRecord.parseRecordArgs([
      ...BR_ARGS,
      '--failure', F_A,
      '--failure', F_B,
      '--and', 'test.unit.result', 'failed', '--failure', F_C, '--summary', 's',
    ])
    assert.deepEqual(r?.entries?.map((e) => e.failures), [[F_A, F_B], [F_C]])
  })

  test('br U8 parseRecordArgs: --failure가 없는 건에는 failures 키 자체가 없다', () => {
    const r = brRecord.parseRecordArgs([...BR_ARGS, '--summary', 's', '--and', 'x.y', 'z', '--failure', F_A])
    assert.deepEqual(r?.entries?.map((e) => Object.hasOwn(e, 'failures')), [false, true])
    assert.deepEqual(r?.entries?.[0], { kind: 'test.baseline.result', status: 'failed', summary: 's', artifacts: [] })
  })

  test('br U8 parseRecordArgs: --failure 값이 없으면 missing-value다', () => {
    assert.deepEqual(brRecord.parseRecordArgs([...BR_ARGS, '--failure']), { error: 'missing-value', flag: '--failure' })
    assert.deepEqual(brRecord.parseRecordArgs([...BR_ARGS, '--failure', '--summary', 's']), { error: 'missing-value', flag: '--failure' })
  })

  // ---- U9
  test('br U9 REFUSAL: 여섯 글자가 정해져 있다', () => {
    const say = (problem, detail) => brRecord.describeRefusal({ problem, detail })
    assert.deepEqual(
      [
        say('failure-malformed', 'x'),
        say('failures-not-allowed', 'review-verdict: passed'),
        say('baseline-only-without-failures'),
        say('baseline-unusable', '기준선 기록이 없다'),
        say('not-in-baseline', 'a · b'),
        say('baseline-late', 'logic-scaffold'),
      ],
      [
        '--failure 값의 모양이 틀렸다 — "<명령 키>[#<대상>] <실패 종류> <테스트 이름>" (x)',
        '--failure는 review-verdict: passed 에 붙일 수 없다 — test.baseline.result · test.<layer>.result · test.final.result의 failed · baseline-only에만 붙인다',
        'baseline-only는 실패 목록이 있어야 한다 — 실패마다 --failure를 붙인다',
        '기준선과 견줄 수 없다 — 기준선 기록이 없다. 실패를 failed로 적는다',
        '기준선에 없는 실패가 있다 — a · b. failed로 적는다',
        '기준선은 다음 단계의 기록보다 먼저 있어야 한다 — 이미 logic-scaffold 단계의 기록이 있다',
      ],
    )
  })

  // ---- U10
  const BR_BASELINE_STEP = {
    id: 'baseline',
    capability: 'test-execution',
    variant: 'baseline',
    trigger: 'automatic',
    dependsOn: ['specification'],
    expect: [{ evidence: 'contract-diff', status: 'recorded', from: 'specification' }],
    produces: ['test.baseline.completed'],
  }
  const BR_NEXT = { change: 'logic-scaffold', bugfix: 'logic-scaffold', 'change-light': 'logic-scaffold', 'bugfix-light': 'unit-reproduction' }
  const BR_TOTAL = { change: 24, bugfix: 24, 'change-light': 15, 'bugfix-light': 7 }

  test('br U10 네 흐름의 baseline 단계는 specification 바로 뒤에 계약대로 있다', () => {
    for (const id of BR_FLOWS) {
      const steps = brFlow(id).steps
      const at = steps.findIndex((s) => s.id === 'specification')
      assert.ok(at >= 0, id)
      assert.deepEqual(steps[at + 1], BR_BASELINE_STEP, id)
      assert.equal(steps.filter((s) => s.variant === 'baseline').length, 1, id)
    }
  })

  test('br U10 baseline 다음 단계는 baseline에 기대고 기준선 결과를 담은 묶음 하나를 요구한다', () => {
    for (const id of BR_FLOWS) {
      const steps = brFlow(id).steps
      const next = steps.find((s) => s.id === BR_NEXT[id])
      assert.deepEqual(next?.dependsOn, ['baseline'], id)
      const statuses = ['passed', 'failed', 'errored']
      const base = (status) => ({ evidence: 'test.baseline.result', status, from: 'baseline' })
      const plain = statuses.map((status) => ({ conditions: [base(status)] }))
      const skipped = statuses.map((status) => ({
        conditions: [
          base(status),
          { evidence: 'test.unit.applicability', status: 'not-applicable', from: 'specification' },
          { evidence: 'approval-record', status: 'granted', from: 'specification' },
        ],
      }))
      assert.deepEqual(next?.expectAnyOf, id === 'bugfix-light' ? plain : [...plain, ...skipped], id)
    }
  })

  test('br U10 작업 단계 수와 자리는 24 · 24 · 15 · 7이다', () => {
    for (const id of BR_FLOWS) {
      const wf = brFlow(id)
      assert.equal(wf.steps.filter((s) => s.capability !== 'git-operations').length, BR_TOTAL[id], id)
      const at = wf.steps.findIndex((s) => s.id === 'specification')
      const index = wf.steps.slice(0, at + 2).filter((s) => s.capability !== 'git-operations').length
      assert.deepEqual(brStep.stepPosition(wf, 'baseline', []), { index, total: BR_TOTAL[id] }, id)
    }
  })

  test('br U10 bugfix-light 설명이 일곱 단계와 자격 밖 문장을 담고 review.yaml에는 baseline이 없다', () => {
    const text = brFold(brFlow('bugfix-light').description)
    assert.equal(text.startsWith(brFold('unit 한 계층에서 재현되는 작은 버그를 계약 고정 · 기준선 · 재현 · red · 수정 · green · 판정 일곱 단계로 끝낸다.')), true)
    assert.equal(
      text.endsWith(brFold('계약을 다시 고정했는데 구현이 작업 트리에 남아 있으면 껍데기로 되돌릴 단계가 없어 자격 밖이다 — 구현을 패치로 남기고 작업 트리를 구현 전으로 되돌린 뒤 bugfix를 처음부터 다시 시작한다 (ADR-0085).')),
      true,
    )
    assert.equal(brFlow('review').steps.some((s) => s.id === 'baseline' || s.variant === 'baseline'), false)
  })

  // ---- U11
  const brResultKind = /^test\.(unit|ui|integration|e2e|final)\.result$/
  const brKey = (conditions) => JSON.stringify(conditions)
  const brGroupsOf = (step) => (step.expectAnyOf ?? []).map((g) => g.conditions)

  test('br U11 passed 조건을 담은 묶음마다 baseline-only 짝 묶음이 있다', () => {
    for (const id of BR_FLOWS) {
      let pairs = 0
      for (const step of brFlow(id).steps) {
        const groups = brGroupsOf(step)
        const keys = new Set(groups.map(brKey))
        for (const conditions of groups) {
          const at = conditions.map((c, i) => (brResultKind.test(c.evidence) && c.status === 'passed' ? i : -1)).filter((i) => i >= 0)
          for (let mask = 1; mask < 1 << at.length; mask++) {
            const twin = conditions.map((c, i) => {
              const bit = at.indexOf(i)
              return bit >= 0 && (mask >> bit) & 1 ? { ...c, status: 'baseline-only' } : c
            })
            assert.equal(keys.has(brKey(twin)), true, `${id}/${step.id}: ${brKey(twin)}`)
            pairs += 1
          }
        }
      }
      assert.ok(pairs > 0, `${id}에 짝이 있다`)
    }
  })

  test('br U11 expect에는 계층 · 최종 결과의 passed 조건이 없고 manual-result에는 baseline-only 짝이 없다', () => {
    for (const id of BR_FLOWS) {
      for (const step of brFlow(id).steps) {
        assert.deepEqual((step.expect ?? []).filter((c) => brResultKind.test(c.evidence) && c.status === 'passed'), [], `${id}/${step.id}`)
        const manual = brGroupsOf(step).flat().filter((c) => /\.manual-result$/.test(c.evidence))
        assert.deepEqual(manual.filter((c) => c.status === 'baseline-only'), [], `${id}/${step.id}`)
      }
    }
    const unit = brFlow('change').steps.find((s) => s.id === 'ui-scaffold')
    assert.equal(brGroupsOf(unit).some((g) => g.some((c) => c.evidence === 'test.unit.result' && c.status === 'baseline-only')), true)
  })

  const brPairs = (...pairs) => {
    const groups = []
    for (let mask = 0; mask < 1 << pairs.length; mask++) {
      groups.push({ conditions: pairs.map(([evidence, from], i) => ({ evidence, status: (mask >> (pairs.length - 1 - i)) & 1 ? 'baseline-only' : 'passed', from })) })
    }
    return groups
  }

  test('br U11 판정 단계의 묶음과 expect에 남은 조건이 계약대로다', () => {
    const final = [['test.unit.result', 'unit-green'], ['test.final.result', 'final-verification']]
    const skipped = ['passed', 'baseline-only'].map((status) => ({
      conditions: [
        { evidence: 'test.unit.applicability', status: 'not-applicable', from: 'specification' },
        { evidence: 'approval-record', status: 'granted', from: 'specification' },
        { evidence: 'test.final.result', status, from: 'final-verification' },
      ],
    }))
    for (const id of ['change', 'bugfix']) {
      const review = brFlow(id).steps.find((s) => s.id === 'review')
      assert.deepEqual(review.expectAnyOf, [...brPairs(...final), ...skipped], id)
      assert.deepEqual(review.expect ?? [], [], id)
    }
    const light = brFlow('change-light').steps.find((s) => s.id === 'review')
    assert.deepEqual(light.expectAnyOf, [...brPairs(...final), ...skipped])
    assert.deepEqual(light.expect, [
      { evidence: 'test.integration.applicability', status: 'not-applicable', from: 'specification' },
      { evidence: 'test.e2e.applicability', status: 'not-applicable', from: 'specification' },
      { evidence: 'approval-record', status: 'granted', from: 'specification' },
    ])
    const fix = brFlow('bugfix-light').steps.find((s) => s.id === 'review')
    assert.deepEqual(fix.expectAnyOf, brPairs(['test.unit.result', 'unit-green'], ['test.final.result', 'unit-green']))
    assert.deepEqual(fix.expect.map((c) => c.evidence), [
      'test.unit.red-proof',
      'documentation-impact',
      'test.ui.applicability',
      'test.integration.applicability',
      'test.e2e.applicability',
      'approval-record',
    ])
  })

  test('br U11 change의 e2e-design은 moot 묶음의 짝도 둔다', () => {
    const groups = brGroupsOf(brFlow('change').steps.find((s) => s.id === 'e2e-design'))
    const moot = groups.find((g) => g.some((c) => c.status === 'moot' && c.from === 'integration-red'))
    assert.ok(moot, 'moot 묶음')
    const twin = moot.map((c) => (c.evidence === 'test.integration.result' ? { ...c, status: 'baseline-only' } : c))
    assert.equal(groups.map(brKey).includes(brKey(twin)), true)
  })

  // ---- U12
  test('br U12 어휘: 기준선 kind · 신호와 baseline-only status', () => {
    const vocab = JSON.parse(brText('packages/manifest-contracts/vocabulary.json'))
    assert.deepEqual(vocab.evidence?.['test.baseline.result'], { statuses: ['passed', 'failed', 'errored'] })
    assert.deepEqual(vocab.signals?.['test.baseline.completed'], { producedBy: 'test-execution#baseline' })
    for (const kind of ['test.unit.result', 'test.ui.result', 'test.integration.result', 'test.e2e.result', 'test.final.result']) {
      const statuses = vocab.evidence?.[kind]?.statuses
      assert.equal(Array.isArray(statuses) && statuses.at(-1), 'baseline-only', kind)
    }
  })

  test('br U12 capability test-execution에 baseline 변형이 final 앞에 있다', () => {
    const variants = parseYaml(brText('capabilities/test-execution/capability.yaml')).variants
    const names = Object.keys(variants)
    assert.equal(names.indexOf('baseline') >= 0 && names.indexOf('baseline') + 1 === names.indexOf('final'), true)
    const v = variants.baseline
    assert.equal(v?.title, '기준선')
    assert.equal(brFold(v?.description ?? ''), '첫 구현 전의 트리에서 러너가 있는 계층의 명령을 전부 한 번 돌리고 실패 목록을 남긴다. 테스트를 쓰지 않고 red를 확인하지 않는다.')
    assert.equal(v?.rerunsLayerCommands, true)
    assert.deepEqual(v?.requires, ['specification.test-plan'])
    assert.deepEqual(v?.produces, ['test.baseline.completed'])
    assert.deepEqual(v?.evidence, [{ kind: 'test.baseline.result', required: true, artifactRequired: true }])
    assert.deepEqual(v?.completion, { requiresEvidence: ['test.baseline.result'] })
  })

  // ---- U13
  const brStaleInput = (leading, again) => {
    const found = { kind: 'test.unit.result', status: 'passed', step: 'unit-green' }
    return {
      order: ['specification', 'baseline', 'unit-green'],
      declared: { specification: ['contract-diff'], baseline: ['test.baseline.result'], 'unit-green': ['test.unit.result'] },
      evidence: [...leading, found, again],
      found,
    }
  }
  const BR_BASE_ONLY = { kind: 'test.baseline.result', status: 'failed', step: 'baseline' }
  const BR_CD = { kind: 'contract-diff', status: 'recorded', step: 'specification' }

  test('br U13 staleMarkOf: 기준선 기록이 다시 적혀도 낡았다고 세지 않는다', () => {
    assert.equal(brStep.staleMarkOf(brStaleInput([BR_BASE_ONLY], BR_BASE_ONLY)), null)
    assert.deepEqual(brStep.staleMarkOf(brStaleInput([BR_CD], BR_CD)), { step: 'unit-green', redone: ['specification'] })
  })

  test('br U13 staleMarkOf: 찾은 기록이 기준선이면 null이다', () => {
    const declared = { specification: ['contract-diff'], baseline: ['test.baseline.result'] }
    const order = ['specification', 'baseline']
    assert.equal(brStep.staleMarkOf({ order, declared, evidence: [BR_CD, BR_BASE_ONLY, BR_CD], found: BR_BASE_ONLY }), null)
    const other = { ...BR_BASE_ONLY, kind: 'test.unit.result' }
    assert.deepEqual(
      brStep.staleMarkOf({ order, declared: { ...declared, baseline: ['test.unit.result'] }, evidence: [BR_CD, other, BR_CD], found: other }),
      { step: 'baseline', redone: ['specification'] },
    )
  })

  test('br U13 staleNoticeOf: 기준선 기록만 다시 적힌 경우는 알림이 없다', () => {
    const notice = (input) =>
      brStep.staleNoticeOf({ order: input.order, declared: input.declared, evidence: input.evidence, matches: [{ found: input.found }], anyOfMatches: [], capability: 'review' })
    assert.equal(notice(brStaleInput([BR_BASE_ONLY], BR_BASE_ONLY)), null)
    assert.deepEqual(notice(brStaleInput([BR_CD], BR_CD))?.rerun, ['unit-green'])
  })

  // ---- U14
  const BR_CAPS = new Map([
    ['implementation', { variants: { 'logic-scaffold': {}, logic: {}, 'ui-scaffold': {}, ui: {}, integration: {} } }],
  ])
  const BR_RED_STEPS = [
    { id: 'specification', capability: 'specification' },
    { id: 'logic-scaffold', capability: 'implementation', variant: 'logic-scaffold' },
    { id: 'unit-design', capability: 'test-design', variant: 'unit' },
    { id: 'unit-red', capability: 'test-execution', variant: 'unit' },
    {
      id: 'logic',
      capability: 'implementation',
      variant: 'logic',
      gate: 'require-red-evidence',
      expect: [{ evidence: 'test.unit.red-proof', status: 'confirmed', from: 'unit-red' }],
    },
    { id: 'integration-red', capability: 'test-execution', variant: 'integration' },
    {
      id: 'integration-implementation',
      capability: 'implementation',
      variant: 'integration',
      gate: 'require-red-evidence',
      expect: [{ evidence: 'test.integration.red-proof', status: 'confirmed', from: 'integration-red' }],
    },
  ]
  const brCd = { kind: 'contract-diff', status: 'recorded', step: 'specification' }
  const brRedProof = { kind: 'test.unit.red-proof', status: 'confirmed', step: 'unit-red' }
  const brRed = (stepId, evidence, steps = BR_RED_STEPS) => refreezeRedNoticeOf({ steps, stepId, capabilities: BR_CAPS, evidence })
  const BR_NOTICE = { implementationStep: 'logic', scaffoldStep: 'logic-scaffold' }

  test('br U14 refreezeRedNoticeOf: 다시 고정 앞에 red-proof가 있으면 알린다', () => {
    assert.deepEqual(brRed('unit-red', [brCd, brRedProof, brCd]), BR_NOTICE)
  })

  test('br U14 refreezeRedNoticeOf: 다시 고정 앞에 구현의 changed-files가 있으면 알린다', () => {
    const changed = { kind: 'changed-files', status: 'recorded', step: 'logic' }
    assert.deepEqual(brRed('unit-red', [brCd, changed, brCd]), BR_NOTICE)
  })

  test('br U14 refreezeRedNoticeOf: 계기가 없거나 다시 고정이 하나뿐이면 null이다', () => {
    assert.equal(brRed('unit-red', [brCd, brCd]), null)
    assert.equal(brRed('unit-red', [brCd, brRedProof]), null)
    assert.equal(brRed('unit-red', []), null)
    assert.equal(brRed('unit-red', [brRedProof, brCd, brCd]), null)
  })

  test('br U14 refreezeRedNoticeOf: 다시 고정 뒤에 새 confirmed가 있으면 null이다', () => {
    assert.equal(brRed('unit-red', [brCd, brRedProof, brCd, brRedProof]), null)
    assert.deepEqual(brRed('unit-red', [brCd, brRedProof, brCd, { ...brRedProof, status: 'rejected' }]), BR_NOTICE)
  })

  test('br U14 refreezeRedNoticeOf: 구현 단계가 없거나 스캐폴드 변형이 없으면 null이다', () => {
    assert.equal(brRed('unit-red', [brCd, brRedProof, brCd], BR_RED_STEPS.map((s) => ({ ...s, gate: undefined }))), null)
    const proof = { kind: 'test.integration.red-proof', status: 'confirmed', step: 'integration-red' }
    assert.equal(brRed('integration-red', [brCd, proof, brCd]), null)
    assert.equal(brRed('unit-green', [brCd, brRedProof, brCd]), null)
  })

  test('br U14 refreezeRedNoticeOf: 흐름에 스캐폴드 단계가 없으면 scaffoldStep이 null이다', () => {
    const steps = BR_RED_STEPS.filter((s) => s.id !== 'logic-scaffold')
    assert.deepEqual(brRed('unit-red', [brCd, brRedProof, brCd], steps), { implementationStep: 'logic', scaffoldStep: null })
  })

  // ---- U15
  const BR_BRIEF_CAPS = new Map([
    ['specification', { variants: {} }],
    [
      'test-execution',
      {
        variants: {
          unit: { commandKey: 'test.unit' },
          baseline: { title: '기준선', rerunsLayerCommands: true },
          final: { rerunsLayerCommands: true },
        },
      },
    ],
    ['review', {}],
    ['implementation', { variants: { 'logic-scaffold': {}, logic: {} } }],
  ])
  const BR_PROFILES = [{ id: 'agent-harness', kind: 'repository', commands: { 'test.unit': { command: 'node --test x' } } }]
  const BR_REVIEW_ANYOF = [
    { conditions: [{ evidence: 'test.final.result', status: 'passed', from: 'final-verification' }] },
    { conditions: [{ evidence: 'test.final.result', status: 'baseline-only', from: 'final-verification' }] },
  ]
  const BR_BRIEF_STEPS = [
    { id: 'specification', capability: 'specification' },
    { id: 'baseline', capability: 'test-execution', variant: 'baseline', dependsOn: ['specification'] },
    { id: 'logic-scaffold', capability: 'implementation', variant: 'logic-scaffold', dependsOn: ['baseline'] },
    { id: 'unit-red', capability: 'test-execution', variant: 'unit', dependsOn: ['logic-scaffold'] },
    {
      id: 'logic',
      capability: 'implementation',
      variant: 'logic',
      gate: 'require-red-evidence',
      expect: [{ evidence: 'test.unit.red-proof', status: 'confirmed', from: 'unit-red' }],
    },
    { id: 'final-verification', capability: 'test-execution', variant: 'final', dependsOn: ['logic'] },
    { id: 'review', capability: 'review', dependsOn: ['final-verification'], expectAnyOf: BR_REVIEW_ANYOF },
  ]
  const BR_WF = { id: 'change', steps: BR_BRIEF_STEPS }
  const brBrief = (stepId, evidence, extra = {}, workflow = BR_WF) => {
    const b = brStep.buildStepBriefing({ workflow, stepId, capabilities: BR_BRIEF_CAPS, profiles: BR_PROFILES, evidence })
    assert.ok(b, `${stepId} 안내가 있다`)
    return { b, lines: brStep.renderStepBriefing({ ...b, profilePaths: ['.agent-harness/profile.yaml'], runId: 'r', ...extra }).split('\n') }
  }
  const brBaseFailed = (failures, artifact = '.harness/runs/r/baseline.txt') => ({
    kind: 'test.baseline.result',
    status: 'failed',
    step: 'baseline',
    ...(artifact ? { artifact } : {}),
    failures,
  })

  test('br U15 buildStepBriefing: 기준선이 failed면 test-execution 단계 안내가 실패 목록을 싣는다', () => {
    const { b } = brBrief('unit-red', [brBaseFailed([F_A, F_B])])
    assert.deepEqual(b.baselineFailures, { step: 'baseline', entries: [F_A, F_B], total: 2, artifact: '.harness/runs/r/baseline.txt' })
    assert.equal(brBrief('unit-red', [brBaseFailed([F_A], null)]).b.baselineFailures?.artifact, null)
  })

  test('br U15 buildStepBriefing: 해당 없는 단계에는 baselineFailures가 null이다', () => {
    const base = [brBaseFailed([F_A])]
    assert.equal(brBrief('baseline', base).b.baselineFailures, null)
    assert.equal(brBrief('logic', base).b.baselineFailures, null)
    assert.equal(brBrief('unit-red', []).b.baselineFailures, null)
    assert.equal(brBrief('unit-red', [{ ...brBaseFailed([F_A]), status: 'passed' }]).b.baselineFailures, null)
    assert.deepEqual(brBrief('unit-red', base).b.baselineFailures?.entries, [F_A])
  })

  test('br U15 renderStepBriefing A: 기준선의 실패 묶음은 다시 돌릴 명령 뒤 · 먼저 있어야 하는 것 앞에 글자 그대로 나온다', () => {
    const { lines } = brBrief('final-verification', [brBaseFailed([F_A, F_B, F_C])])
    const head = lines.indexOf('기준선의 실패  (from: baseline · 3건)')
    assert.ok(head > 0, '머리 줄')
    assert.equal(lines[head - 1], '')
    assert.deepEqual(lines.slice(head + 1, head + 11), [
      `  · ${F_A}`,
      `  · ${F_B}`,
      `  · ${F_C}`,
      '  · 테스트 이름과 실패 종류가 둘 다 같은 실패만 기준선의 실패다 (ADR-0085)',
      '  · red 판정에서 이 실패는 빼고 본다',
      '  · 실패가 전부 이 목록에 있으면 결과를 baseline-only로 적고, 실패마다 --failure "<명령 키>[#<대상>] <실패 종류> <테스트 이름>"을 붙인다',
      '  · 이 목록에 없는 실패가 하나라도 있으면 failed다',
      '  · 실패 종류가 unknown인 실패는 기준선과 같은 실패로 보지 않는다 — red 판정에 남기고 failed로 적는다',
      '',
      '먼저 있어야 하는 것',
    ])
    const rerun = lines.indexOf('다시 돌릴 명령  (계층별)')
    assert.ok(rerun >= 0 && rerun < head)
  })

  test('br U15 renderStepBriefing A: 20건을 넘으면 앞 20줄과 외 N건 줄이다', () => {
    const many = Array.from({ length: 25 }, (_, i) => `test.unit assertion t${i}`)
    const { b, lines } = brBrief('unit-red', [brBaseFailed(many)])
    assert.equal(b.baselineFailures?.entries?.length, 20)
    assert.equal(b.baselineFailures?.total, 25)
    const head = lines.indexOf('기준선의 실패  (from: baseline · 25건)')
    assert.ok(head >= 0)
    assert.equal(lines[head + 20], '  · test.unit assertion t19')
    assert.equal(lines[head + 21], '  · … 외 5건 — .harness/runs/r/baseline.txt')
    assert.ok(lines.includes('  · 목록이 잘렸다 — 여기 없는 실패는 원본의 전체 목록을 읽고 가린다'))
    assert.equal(brBrief('unit-red', [brBaseFailed(many, null)]).lines.includes('  · … 외 5건'), true)
  })

  const BR_FINAL_EVIDENCE = (finalFailures, tree) => [
    brBaseFailed([F_A, F_B]),
    { kind: 'test.final.result', status: 'baseline-only', step: 'final-verification', failures: finalFailures, ...(tree ? { tree } : {}) },
  ]

  test('br U15 buildStepBriefing B: baseline-only 기록의 실패를 기준선과 견준 줄로 만든다', () => {
    const { b } = brBrief('review', BR_FINAL_EVIDENCE([F_A, F_C]))
    assert.deepEqual(b.baselineComparisons, [
      { evidence: 'test.final.result', from: 'final-verification', rows: [{ text: F_A, matched: true }, { text: F_C, matched: false }] },
    ])
    assert.equal(brBrief('review', [brBaseFailed([F_A])]).b.baselineComparisons, null)
    const lost = brBrief('review', [BR_FINAL_EVIDENCE([F_A])[1]]).b.baselineComparisons
    assert.deepEqual(lost?.[0]?.rows, [{ text: F_A, matched: false }])
  })

  test('br U15 renderStepBriefing B: 견준 결과 묶음과 판정 단계의 꼬리 줄이 글자 그대로 나온다', () => {
    const { lines } = brBrief('review', BR_FINAL_EVIDENCE([F_A, F_C]))
    const head = lines.indexOf('기준선과 견준 결과')
    assert.ok(head > 0, '머리 줄')
    assert.equal(lines[head - 1], '')
    assert.deepEqual(lines.slice(head + 1, head + 5), [
      '  · test.final.result (from: final-verification) — 실패 2건',
      `          ✓ ${F_A}`,
      `          ⚠ 기준선에 없다 — ${F_C}`,
      '  · ⚠가 있거나 원본에 여기 없는 실패가 있으면 판정은 failed다. 기준선의 실패는 후속 항목으로 싣는다 (ADR-0085)',
    ])
    assert.ok(lines.findIndex((l) => l.startsWith('  expectAnyOf')) < head)
  })

  test('br U15 renderStepBriefing B: 판정 단계가 아니면 꼬리 줄이 없다', () => {
    const steps = BR_BRIEF_STEPS.map((s) => (s.id === 'unit-red' ? { ...s, expectAnyOf: BR_REVIEW_ANYOF } : s))
    const { lines } = brBrief('unit-red', BR_FINAL_EVIDENCE([F_A]), {}, { id: 'change', steps })
    assert.equal(lines.includes('기준선과 견준 결과'), true)
    assert.equal(lines.some((l) => l.includes('판정은 failed다. 기준선의 실패는 후속 항목으로')), false)
  })

  const BR_RF_EVIDENCE = [brCd, brRedProof, brCd]
  test('br U15 renderStepBriefing C: 스캐폴드 단계가 있으면 되돌릴 단계 이름을 말한다', () => {
    const { b, lines } = brBrief('unit-red', BR_RF_EVIDENCE)
    assert.deepEqual(b.refreezeRedNotice, BR_NOTICE)
    const head = lines.indexOf('⚠ 계약을 다시 고정한 뒤의 red다')
    assert.ok(head > 0, '머리 줄')
    assert.equal(lines[head - 1], '')
    assert.deepEqual(lines.slice(head + 1, head + 4), [
      '  · logic 의 구현이 작업 트리에 남아 있으면 테스트가 첫 실행부터 통과한다 — 그것은 red가 아니다',
      '  · 남은 구현 때문에 rejected면 테스트 설계로 되돌리지 않는다. logic-scaffold 단계를 다시 돌려 껍데기로 돌린 뒤 이 단계를 다시 한다 (ADR-0085)',
      '  · 절차는 docs/operations.md 1.4.1에 있다 — 구현을 실행 폴더에 패치로 남기고, 껍데기로 되돌리고, red를 확인하고, 패치를 계약과 견주어 다시 적용한다',
    ])
  })

  test('br U15 renderStepBriefing C: 스캐폴드 단계가 없으면 자격 밖 줄이다', () => {
    const steps = BR_BRIEF_STEPS.filter((s) => s.id !== 'logic-scaffold')
    const { b, lines } = brBrief('unit-red', BR_RF_EVIDENCE, {}, { id: 'bugfix-light', steps })
    assert.deepEqual(b.refreezeRedNotice, { implementationStep: 'logic', scaffoldStep: null })
    const head = lines.indexOf('⚠ 계약을 다시 고정한 뒤의 red다')
    assert.ok(head > 0, '머리 줄')
    assert.deepEqual(lines.slice(head + 1, head + 3), [
      '  · logic 의 구현이 작업 트리에 남아 있으면 테스트가 첫 실행부터 통과한다 — 그것은 red가 아니다',
      '  · 이 흐름에는 구현을 껍데기로 되돌릴 단계가 없다 — 자격 밖이다. 스캐폴드 단계가 있는 흐름으로 처음부터 다시 시작한다 (ADR-0085)',
    ])
    assert.equal(lines.some((l) => l.includes('단계를 다시 돌려 껍데기로 돌린 뒤')), false)
  })

  test('br U15 buildStepBriefing C: 해당 없는 단계와 새 confirmed 뒤에는 null이다', () => {
    assert.equal(brBrief('unit-red', [brCd, brRedProof]).b.refreezeRedNotice, null)
    assert.equal(brBrief('unit-red', [...BR_RF_EVIDENCE, brRedProof]).b.refreezeRedNotice, null)
    assert.equal(brBrief('final-verification', BR_RF_EVIDENCE).b.refreezeRedNotice, null)
  })

  test('br U15 renderStepBriefing D: 성립한 묶음의 최종 결과는 트리를 대조한다', () => {
    const treeLine = (extra, recorded) => {
      const { lines } = brBrief('review', BR_FINAL_EVIDENCE([F_A], recorded), extra)
      const at = lines.findIndex((l) => l.trimStart().startsWith('test.final.result — '))
      return at < 0 ? null : lines[at].trimStart()
    }
    assert.equal(treeLine({ currentTree: 'T1' }, 'T1'), 'test.final.result — ✓ 지금 작업 트리에서 나온 것이다')
    assert.equal(treeLine({ currentTree: 'T2' }, 'T1'), 'test.final.result — ⚠ 지금 작업 트리와 다른 트리에서 나왔다 — 그 뒤에 무엇인가 바뀌었다. 그 단계부터 다시 한다 (ADR-0043)')
    assert.equal(treeLine({ currentTree: 'T1' }, undefined), 'test.final.result — ⚠ tree가 없다 — 어느 트리의 것인지 대조할 수 없다')
    assert.equal(treeLine({ currentTreeError: '깨짐' }, 'T1'), 'test.final.result — ⚠ 지금 작업 트리를 구하지 못해 대조하지 않았다 — 깨짐')
  })

  test('br U15 renderStepBriefing D: 대조 줄은 ✓ 묶음 줄 바로 아래에 있다', () => {
    const { lines } = brBrief('review', BR_FINAL_EVIDENCE([F_A], 'T1'), { currentTree: 'T1' })
    const group = lines.findIndex((l) => l.includes('test.final.result = baseline-only (from: final-verification)') && l.endsWith('✓'))
    assert.ok(group > 0, '성립한 묶음 줄')
    assert.equal(lines[group + 1].trimStart(), 'test.final.result — ✓ 지금 작업 트리에서 나온 것이다')
  })

  test('br U15 renderStepBriefing E: 기준선 단계는 다시 돌릴 명령의 마지막 줄 대신 두 줄이다', () => {
    const E1 = '  · 첫 구현보다 먼저 기록한다 — 다음 단계의 기록이 생긴 뒤에는 기록 명령이 거절한다 (ADR-0085)'
    const E2 = '  · 실패가 있으면 failed로 적고 실패마다 --failure "<명령 키>[#<대상>] <실패 종류> <테스트 이름>"을 붙인다'
    const old = '  어느 트리에서 돌렸는지는 npm run record가 적는다 (ADR-0064).'
    const base = brBrief('baseline', []).lines
    const at = base.indexOf(E1)
    assert.ok(at > 0, '첫 줄')
    assert.equal(base[at + 1], E2)
    assert.equal(base.some((l) => l.includes('어느 트리에서 돌렸는지는')), false)
    const fin = brBrief('final-verification', []).lines
    assert.equal(fin.some((l) => l.includes('어느 트리에서 돌렸는지는 npm run record가 적는다')), true)
    assert.equal(fin.includes(E1), false)
    assert.ok(old.length > 0)
  })

  // ---- U16
  const brHas = (file, sentence) => assert.equal(brFold(brText(file)).includes(brFold(sentence)), true, `${file}: ${sentence.slice(0, 40)}`)

  test('br U16 게이트 문서에 기준선 문장이 있다', () => {
    const file = 'workflows/gates/require-test-evidence.md'
    brHas(file, '`test.final.result` · `test.baseline.result` ·')
    brHas(file, '| `test.final.result: baseline-only`이고 그 `tree`가 판정 대상 트리와 같다 | 통과. 실패가 전부 기준선과 같다 — 판정 역할이 기준선과 견준 결과를 본다 (ADR-0085) |')
    brHas(file, '| `test.final.result: baseline-only`인데 기준선과 최종 검증의 원본 첫 줄 `# 명령:`이 다르다 | **차단.** 같은 명령의 실패가 아니다. `passed`에는 이 대조가 없다 |')
    brHas(file, '`baseline-only`는 기록 명령이 실패 목록을 기준선(`test.baseline.result`)과 견주어 전부 같을 때만 받는다. 같다는 것은 명령 키 · 대상 · 실패 종류 · 테스트 이름이 다 같다는 것이다. 계층 결과(`test.<layer>.result`)의 `baseline-only`도 같다 (ADR-0085).')
    const text = brFold(brText(file))
    const errored = text.indexOf('| `failed` · `errored` |')
    assert.ok(errored > 0)
    assert.ok(text.indexOf('| `test.final.result: baseline-only`이고') >= 0 && text.indexOf('| `test.final.result: baseline-only`이고') < errored)
    assert.ok(text.indexOf('| `test.final.result: baseline-only`인데') >= 0 && text.indexOf('| `test.final.result: baseline-only`인데') < errored)
  })

  test('br U16 require-red-evidence에 다시 고정 뒤 예외 문단이 있다', () => {
    brHas(
      'workflows/gates/require-red-evidence.md',
      '예외가 하나 있다. 계약을 다시 고정한 뒤 이미 있던 구현이 작업 트리에 남아 테스트가 첫 실행부터 통과해 `rejected`면, 고칠 곳은 테스트가 아니다. 그 계층의 스캐폴드 단계로 되돌려 껍데기로 돌린 뒤 red를 다시 확인한다. 스캐폴드 단계가 없는 흐름은 자격 밖이다 — 스캐폴드 단계가 있는 흐름으로 처음부터 다시 시작한다. 절차는 `docs/operations.md` 1.4.1에 있다 (ADR-0085).',
    )
  })

  const BR_RUNNER = 'capabilities/test-execution/agents/test-runner.md'
  test('br U16 test-runner.md에 기준선 문장과 3.3절이 있다', () => {
    brHas(BR_RUNNER, '단계 안내에 「기준선의 실패」 묶음이 있으면 그 목록과 같은 실패는 red 판정에서 빼고 남은 실패로 판정합니다 (ADR-0085). 남은 실패가 없으면 첫 실행부터 통과한 것과 같습니다.')
    brHas(BR_RUNNER, '예외가 하나 있습니다. 계약을 다시 고정한 뒤 이미 있던 구현이 작업 트리에 남아 첫 실행부터 통과했으면 `summary`에 「첫 실행부터 통과 — 남은 구현」이라고 적습니다. 고칠 곳은 테스트가 아니라 작업 트리입니다 — 스캐폴드 단계로 되돌린다고 반환에 적습니다 (ADR-0085).')
    brHas(BR_RUNNER, '실패가 전부 단계 안내의 「기준선의 실패」 목록에 있으면 `failed` 대신 `baseline-only`로 적고, 실패마다 `--failure "<명령 키>[#<대상>] <실패 종류> <테스트 이름>"`을 붙입니다. 실패 종류는 단언 실패면 `assertion`, 예외면 출력에 찍힌 예외 이름 그대로입니다. 테스트 이름은 러너가 찍은 전체 이름이고 중첩은 ` > `로 잇습니다. 하나라도 목록에 없으면 `failed`입니다 (ADR-0085).')
    brHas(
      BR_RUNNER,
      [
        '## 3.3 기준선',
        '첫 구현 전에 한 번 부릅니다. 판정 전의 실패가 이 변경이 만든 것인지 가를 재료를 남깁니다 (ADR-0085).',
        '- 「다시 돌릴 명령」을 최종 검증과 똑같이 전부 돌립니다. 테스트를 고치지 않고 red를 확인하지 않습니다.',
        '- 결과를 `test.baseline.result`로 적습니다. 다 통과하면 `passed`, 실패가 있으면 `failed`, 돌지 못했으면 `errored`입니다.',
        '- `failed`면 실패마다 `--failure`를 붙입니다. 모양은 3절과 같습니다. 목록이 없으면 뒤 단계가 견줄 수 없습니다.',
        '- 다음 단계의 기록보다 먼저 적습니다. 늦으면 기록 명령이 거절합니다.',
      ].join(' '),
    )
    const doc = brFold(brText(BR_RUNNER))
    assert.ok(doc.indexOf('## 3.3 기준선') > doc.indexOf('## 3.2 '))
    assert.ok(doc.indexOf('## 3.3 기준선') < doc.indexOf('## 4. 해당 없음'))
  })

  test('br U16 review.md와 implementation.md에 문장이 있다', () => {
    brHas('capabilities/review/agents/review.md', '`test.final.result` · `test.unit.result`가 `baseline-only`면 실패가 전부 기준선과 같다는 뜻입니다. 이 단계의 안내가 「기준선과 견준 결과」를 보입니다. ⚠가 있거나 원본에 그 목록에 없는 실패가 있으면 `failed`로 판정합니다. 아니면 기준선의 실패를 후속 항목으로 싣습니다 (ADR-0085).')
    const impl = 'capabilities/implementation/agents/implementation.md'
    brHas(impl, '계약을 다시 고정한 뒤 껍데기 변형으로 다시 불렸으면, 이미 있던 구현을 실행 폴더에 패치로 남긴 것을 확인한 뒤에만 그 구현을 껍데기로 되돌립니다. 패치가 없으면 되돌리지 않고 멈춥니다. 동작 변형으로 다시 불렸으면 그 패치를 다시 고정한 계약과 견주어 다시 적용합니다 (ADR-0085).')
    const doc = brFold(brText(impl))
    assert.ok(doc.indexOf('다시 고정한 뒤 껍데기 변형으로') >= 0 && doc.indexOf('다시 고정한 뒤 껍데기 변형으로') < doc.indexOf('UI 구현에서는:'))
  })

  test('br U16 역할 문서 셋의 새 문장에 이웃 capability · 단계 id가 없다', () => {
    const runner = brFold(brText(BR_RUNNER))
    const section = runner.split('## 3.3 기준선')[1]?.split('## 4.')[0] ?? ''
    assert.ok(section.length > 20, '3.3절을 찾았다')
    const review = brFold(brText('capabilities/review/agents/review.md'))
    const reviewSentence = review.slice(review.indexOf('`test.final.result` · `test.unit.result`가 `baseline-only`면')).split('(ADR-0085).')[0]
    assert.ok(reviewSentence.length > 20, 'review 문장을 찾았다')
    const impl = brFold(brText('capabilities/implementation/agents/implementation.md'))
    const implSentence = impl.slice(impl.indexOf('계약을 다시 고정한 뒤 껍데기 변형으로')).split('(ADR-0085).')[0]
    assert.ok(implSentence.length > 20, 'implementation 문장을 찾았다')
    for (const text of [section, reviewSentence, implSentence]) {
      assert.doesNotMatch(text, /logic-scaffold|test-design|bugfix-light|\b(unit|ui|integration|e2e)-(red|green|design|scaffold|reproduction)\b/)
    }
    assert.doesNotMatch(reviewSentence, /`baseline`|`implementation`|`test-execution`/)
    assert.doesNotMatch(implSentence, /`baseline`|`test-execution`/)
  })

  test('br U16 operations.md에 기준선 · 라우팅 · 절차 문장이 있다', () => {
    const file = 'docs/operations.md'
    brHas(file, '- 계약을 다시 고정했는데 구현이 작업 트리에 남아 있으면 자격 밖이다. 껍데기로 되돌릴 단계가 없다 (ADR-0085).')
    brHas(file, '**기준선.** 계층 단계가 있는 네 흐름은 계약 고정 바로 뒤의 `baseline` 단계가 최종 검증과 같은 명령을 한 번 돌려 실패 목록을 남긴다. 계층 green과 최종 검증의 실패가 전부 그 목록과 같으면 `baseline-only`로 적고 판정 단계가 열린다. 같다는 것은 명령 키 · 대상 · 실패 종류 · 테스트 이름이 다 같다는 것이다. 새 실패가 하나라도 있으면 지금처럼 막힌다 (ADR-0085).')
    brHas(file, '| 다시 고정 뒤 red rejected — 남은 구현으로 첫 실행부터 통과 | `implementation` (스캐폴드 단계로 — 1.4.1) |')
    brHas(file, '**다시 고정한 뒤의 red.** 계약을 다시 고정했는데 앞서 만든 구현이 작업 트리에 남아 있으면 테스트가 첫 실행부터 통과해 red가 `rejected`로 난다. 고칠 곳은 테스트가 아니다. 넷을 차례로 한다 (ADR-0085).')
    brHas(file, '1. 구현을 패치로 남긴다 — `.harness/runs/<runId>/<구현 단계 id>-prior.patch`. 추적되는 파일은 `git diff HEAD -- <파일>`, 추적되지 않는 파일은 `git diff --no-index -- /dev/null <파일>`로 같은 파일에 덧붙인다. 구현이 이미 커밋됐으면 `HEAD`가 아니라 구현 전 커밋과 견준다(`git diff <구현 전 커밋> -- <파일>`) — 빈 패치로 구현을 잃지 않게. `git stash`를 쓰지 않는다.')
    brHas(file, '2. 스캐폴드 단계를 다시 부른다. 껍데기 변형이 구현을 껍데기로 되돌리고, 기록에 패치를 `--artifact`로 하나 더 준다.')
    brHas(file, '3. red 단계를 다시 돌려 새 `red-proof`를 적는다. 다시 고정 전의 red는 이어받지 않는다.')
    brHas(file, '4. 구현 단계가 패치를 다시 고정한 계약과 견주어 다시 적용한다.')
    brHas(file, '스캐폴드 단계가 없는 흐름(`bugfix-light`)은 자격 밖이다 — `bugfix`를 처음부터 다시 시작한다. 다시 시작하기 전에 1처럼 구현을 패치로 남기고 작업 트리를 구현 전으로 되돌린다.')
  })

  test('br U16 packs.yaml의 routing에 다시 고정 뒤 red 줄이 rejected 줄 바로 뒤에 있다', () => {
    const routing = parseYaml(brText('packs/packs.yaml')).base?.routing
    assert.ok(Array.isArray(routing))
    const at = routing.findIndex((r) => r.symptom === '테스트가 돌지 않음·red 판정 rejected')
    assert.ok(at >= 0)
    assert.deepEqual(routing[at + 1], {
      symptom: '다시 고정 뒤 red 판정 rejected — 남은 구현으로 첫 실행부터 통과',
      owner: 'implementation',
      exception: '테스트를 고치지 않는다. 구현을 패치로 남기고 스캐폴드 변형으로 껍데기로 되돌린다. 스캐폴드 단계가 없는 흐름은 자격 밖이다.',
    })
  })

  // ---- U17
  test('br U17 baseline.mjs · refreeze.mjs에 이력 · PR 번호 · 리뷰 봇 이름이 없다', () => {
    const files = ['tooling/briefing/baseline.mjs', 'tooling/briefing/refreeze.mjs'].map((path) => ({ path, text: brText(path) }))
    assert.deepEqual(findVendorNames(files), [])
    for (const { path, text } of files) {
      assert.doesNotMatch(text, /ADR-\d|#\d+/, path)
    }
    for (const name of ['parseFailure', 'sameFailure', 'baselineOf', 'compareWithBaseline', 'checkBaselineRecord', 'baselineProblemText', 'BASELINE_KIND', 'BASELINE_ONLY', 'COMPARED_KINDS']) {
      assert.match(files[0].text, new RegExp(`export (function|const) ${name}\\b`), name)
    }
    assert.match(files[1].text, /export function refreezeRedNoticeOf\b/)
  })
}

// ---------------------------------------------------------------- 흐름 명령의 읽기 줄이기 · 기록 뒤 다음 안내 · 역할에게 단계 id 넘기기
{
  const stepMod = await import('../briefing/step.mjs')
  const { bundleAfter, passThroughBundleOf, renderStepBriefing, buildStepBriefing, RECORD_NEXT_HINT } = stepMod
  const { parseRecordArgs } = await import('../briefing/record.mjs')
  const cmds = await import('../generators/commands.mjs')
  const fe = await import('../generators/flow-entry.mjs')
  const { loadCapabilities } = await import('../briefing/load.mjs')
  const { readFileSync, readdirSync } = await import('node:fs')

  const realCaps = loadCapabilities()
  const workflowsDir = new URL('../../workflows/', import.meta.url)
  const flowOf = (id) => parseYaml(readFileSync(new URL(`${id}.yaml`, workflowsDir), 'utf8'))
  const rec = (kind, status, step = 'specification') => ({ kind, status, step })
  const briefLines = (wfId, stepId, evidence) =>
    renderStepBriefing(
      Object.assign(buildStepBriefing({ workflow: flowOf(wfId), stepId, capabilities: realCaps, profiles: [], evidence }), { runId: 'r1' }),
    ).split('\n')
  const recordLineAt = (lines) => lines.findIndex((l) => l.startsWith('  적는 법    npm run record'))

  const pass = (id, extra = {}) => ({ step: id, workflow: 'change', passThrough: { reason: 'not-applicable', layer: 'ui' }, approval: null, ...extra })
  const entry = (id) => ({ step: id, reason: 'not-applicable', layer: 'ui', notices: [] })
  const work = (id) => ({ step: id, workflow: 'change' })
  const stopper = (id) => pass(id, { passThrough: { reason: 'not-applicable', layer: 'integration' }, approval: 'missing' })

  test('caller U1 bundleAfter: 할 일이 있는 단계 앞까지 넘어가는 단계를 모은다', () => {
    assert.deepEqual(bundleAfter([]), { steps: [], next: null })
    assert.deepEqual(bundleAfter(undefined), { steps: [], next: null })
    assert.deepEqual(bundleAfter([pass('b'), pass('c'), work('d')]), { steps: [entry('b'), entry('c')], next: { step: 'd', stop: null } })
    assert.deepEqual(bundleAfter([pass('b'), stopper('s')]), { steps: [entry('b')], next: { step: 's', stop: ['approval'] } })
    assert.deepEqual(bundleAfter([work('w')]), { steps: [], next: { step: 'w', stop: null } })
    assert.deepEqual(bundleAfter([pass('b'), pass('c')]), { steps: [entry('b'), entry('c')], next: null })
  })

  test('caller U1 bundleAfter: 첫 work 뒤 원소는 결과에 영향이 없다', () => {
    const short = bundleAfter([pass('b'), work('w')])
    assert.deepEqual(short, { steps: [entry('b')], next: { step: 'w', stop: null } })
    assert.deepEqual(bundleAfter([pass('b'), work('w'), pass('x'), stopper('y')]), short)
  })

  test('caller U1 bundleAfter: 입력을 바꾸지 않는다', () => {
    const following = [pass('b'), work('w')]
    const before = structuredClone(following)
    const result = bundleAfter(following)
    assert.deepEqual(following, before)
    assert.deepEqual(result, { steps: [entry('b')], next: { step: 'w', stop: null } })
  })

  test('caller U2 passThroughBundleOf: pass로 시작하면 bundleAfter와 같고 아니면 null이다', () => {
    const tails = [[], undefined, [pass('b'), pass('c'), work('d')], [pass('b'), stopper('s')], [work('w'), pass('b')], [pass('b')]]
    for (const tail of tails) {
      assert.deepEqual(passThroughBundleOf(pass('a'), tail), bundleAfter(tail))
      assert.equal(passThroughBundleOf(work('w'), tail), null)
      assert.equal(passThroughBundleOf(stopper('s'), tail), null)
    }
    assert.deepEqual(passThroughBundleOf(pass('a'), [pass('b'), work('d')]), { steps: [entry('b')], next: { step: 'd', stop: null } })
  })

  test('caller U3 parseRecordArgs: --next는 값을 받지 않는 호출 전체의 옵션이다', () => {
    const base = ['change', 'specification', 'k1', 's1', '--artifact', 'a']
    const one = { workflowId: 'change', stepId: 'specification', entries: [{ kind: 'k1', status: 's1', artifacts: ['a'] }], dryRun: false }
    assert.deepEqual(parseRecordArgs(base), one)
    assert.equal('next' in parseRecordArgs(base), false)
    assert.deepEqual(parseRecordArgs([...base, '--next']), { ...one, next: true })
    assert.deepEqual(parseRecordArgs(['--next', ...base]), { ...one, next: true })
    assert.deepEqual(parseRecordArgs([...base, '--next', '--next']), { ...one, next: true })

    const two = {
      workflowId: 'change',
      stepId: 'specification',
      entries: [{ kind: 'k1', status: 's1', artifacts: [] }, { kind: 'k2', status: 's2', artifacts: [] }],
      dryRun: false,
    }
    const andArgs = ['change', 'specification', 'k1', 's1', '--and', 'k2', 's2']
    assert.deepEqual(parseRecordArgs(andArgs), two)
    assert.deepEqual(parseRecordArgs([...andArgs, '--next']), { ...two, next: true })
    assert.deepEqual(parseRecordArgs(['change', 'specification', 'k1', 's1', '--next', '--and', 'k2', 's2']), { ...two, next: true })
  })

  test('caller U3 parseRecordArgs: --next 뒤 토큰은 지금처럼 푼다', () => {
    assert.deepEqual(parseRecordArgs(['change', 's', 'k', 'st', '--next', '--summary', 'x']), {
      workflowId: 'change',
      stepId: 's',
      entries: [{ kind: 'k', status: 'st', summary: 'x', artifacts: [] }],
      dryRun: false,
      next: true,
    })
    assert.deepEqual(parseRecordArgs(['change', 's', 'k', 'st', '--next', '--dry-run']), {
      workflowId: 'change',
      stepId: 's',
      entries: [{ kind: 'k', status: 'st', artifacts: [] }],
      dryRun: true,
      next: true,
    })
    assert.deepEqual(parseRecordArgs(['change', 's', 'k', 'st', '--next', '--bogus']), { error: 'unknown-flag', flag: '--bogus' })
    assert.deepEqual(parseRecordArgs(['change', 's', 'k', 'st', '--next', '--summary']), { error: 'missing-value', flag: '--summary' })
    assert.deepEqual(parseRecordArgs(['change', 's', 'k', '--next']), { error: 'usage' })
  })

  test('caller U4 RECORD_NEXT_HINT: 글자', () => {
    assert.equal(
      RECORD_NEXT_HINT,
      `${' '.repeat(13)}--next를 끝에 붙이면 적은 뒤 다음에 할 일이 있는 단계의 안내가 이어서 나온다 — 이 단계의 마지막 기록에 붙인다`,
    )
  })

  test('caller U4 renderStepBriefing: 「적는 법」 줄 바로 다음에 한 번 나온다', () => {
    const lines = briefLines('change', 'specification', [])
    const at = recordLineAt(lines)
    assert.notEqual(at, -1)
    assert.equal(lines[at + 1], RECORD_NEXT_HINT)
    assert.equal(lines.filter((l) => l === RECORD_NEXT_HINT).length, 1)
    const many = lines.findIndex((l) => l.startsWith('  여러 건    npm run record'))
    assert.equal(many !== -1 && many < at, true)
  })

  test('caller U4 renderStepBriefing: 계층마다 --artifact를 찍는 안내에서는 ARTIFACT_NOTE 다음에 나온다', () => {
    const note = `${' '.repeat(13)}--artifact는 돌린 명령마다 한 번씩 준다 — 경로는 도구가 알린 「원본:」 줄에서 읽는다. 같은 이름이 이미 있으면 번호가 붙어 달라진다`
    const caps = new Map([
      [
        'test-execution',
        {
          variants: {
            unit: { commandKey: 'test.unit' },
            integration: { commandKey: 'test.integration' },
            e2e: { commandKey: 'test.e2e' },
            final: { rerunsLayerCommands: true, evidence: [{ kind: 'test.final.result', required: true, artifactRequired: true }] },
          },
        },
      ],
    ])
    const wf = { id: 'change', steps: [{ id: 'final-verification', capability: 'test-execution', variant: 'final' }] }
    const commands = { 'test.unit': { command: 'u' }, 'test.integration': { command: 'i' }, 'test.e2e': { command: 'e' } }
    const b = buildStepBriefing({
      workflow: wf,
      stepId: 'final-verification',
      capabilities: caps,
      profiles: [{ id: 'agent-harness', kind: 'repository', commands }],
      evidence: [],
    })
    const lines = renderStepBriefing(Object.assign(b, { runId: 'r1' })).split('\n')
    const at = recordLineAt(lines)
    assert.notEqual(at, -1)
    assert.equal(lines[at + 1], note)
    assert.equal(lines[at + 2], RECORD_NEXT_HINT)
  })

  test('caller U4 renderStepBriefing: 넘어가는 안내에는 없다', () => {
    const lines = briefLines('change', 'ui-design', [rec('test.ui.applicability', 'not-applicable')])
    assert.equal(lines.some((l) => l.startsWith('  적는 법    npm run record')), false)
    assert.equal(lines.includes(RECORD_NEXT_HINT), false)
    assert.equal(lines.some((l) => l.includes('--next를 끝에 붙이면')), false)
  })

  test('caller U4 renderStepBriefing: 남길 증거가 없는 단계에는 없다', () => {
    const caps = new Map([['plain', { variants: { v: { evidence: [] } } }]])
    const wf = { id: 'change', steps: [{ id: 'only', capability: 'plain', variant: 'v' }] }
    const b = buildStepBriefing({ workflow: wf, stepId: 'only', capabilities: caps, profiles: [], evidence: [] })
    const lines = renderStepBriefing(Object.assign(b, { runId: 'r1' })).split('\n')
    assert.equal(lines.includes('남겨야 하는 증거'), false)
    assert.equal(lines.includes(RECORD_NEXT_HINT), false)
  })

  test('caller U4 renderStepBriefing: 「적는 법」 · 「여러 건」 줄의 글자는 그대로다', () => {
    const lines = briefLines('change', 'specification', [])
    const at = recordLineAt(lines)
    assert.notEqual(at, -1)
    assert.equal(lines[at].startsWith('  적는 법    npm run record -- change specification '), true)
    assert.equal(lines[at].includes('--next'), false)
    const many = lines.find((l) => l.startsWith('  여러 건    npm run record'))
    assert.equal(many?.includes('--next'), false)
    assert.equal(many?.includes('--and <kind> <status>'), true)
  })

  const FIRST_STEPS = {
    'bugfix-light': 'specification',
    bugfix: 'requirements',
    'change-light': 'specification',
    change: 'requirements',
    decide: 'options',
    incident: 'impact',
    investigate: 'question',
    performance: 'baseline',
    review: 'unit',
    rollout: 'inspect',
  }

  test('caller U5 firstStepOf: 실제 워크플로 열 개의 첫 단계', () => {
    const ids = readdirSync(workflowsDir).filter((f) => f.endsWith('.yaml')).map((f) => f.replace(/\.yaml$/, ''))
    assert.deepEqual([...ids].sort(), Object.keys(FIRST_STEPS).sort())
    const actual = Object.fromEntries(ids.map((id) => [id, cmds.firstStepOf(flowOf(id))]))
    assert.deepEqual(actual, FIRST_STEPS)
  })

  test('caller U5 firstStepOf: 모양이 틀리면 null이고 Git 단계 · 빈 id는 건너뛴다', () => {
    assert.equal(cmds.firstStepOf({ steps: [{ id: 'c', capability: 'git-operations' }] }), null)
    assert.equal(cmds.firstStepOf({}), null)
    assert.equal(cmds.firstStepOf({ steps: null }), null)
    assert.equal(cmds.firstStepOf({ steps: 'x' }), null)
    assert.equal(cmds.firstStepOf(undefined), null)
    assert.equal(cmds.firstStepOf({ steps: [{ id: '', capability: 'x' }, { id: 'b', capability: 'x' }] }), 'b')
    assert.equal(cmds.firstStepOf({ steps: [null, { id: 3 }, { id: 'c', capability: 'git-operations' }, { id: 'd' }] }), 'd')
    assert.equal(cmds.firstStepOf({ steps: [{ id: 'a' }, { id: 'b' }] }), 'a')
  })

  test('caller U5 commandsFromWorkflows: 원소마다 firstStep이 있다', () => {
    const commands = cmds.commandsFromWorkflows(Object.keys(FIRST_STEPS).map(flowOf))
    assert.deepEqual(Object.fromEntries(commands.map((c) => [c.name, c.firstStep])), FIRST_STEPS)
    const [empty] = cmds.commandsFromWorkflows([{ id: 'empty' }])
    assert.equal(empty?.firstStep, null)
    assert.equal(empty?.stepCount, 0)
  })

  const NEW_HEAD =
    '각 step의 `expect`·`expectAnyOf`가 전이 조건이고, `gate`가 가리키는\n' +
    '`workflows/gates/*.md`가 무엇을 봐야 하는지 정한다. 단계 안내가 둘을 호출 시점에\n' +
    '모아 보이므로 워크플로 파일은 따로 읽지 않는다. 게이트 문서는 안내에 `gate` 줄이 있는\n' +
    '단계에서 그 게이트의 것만 연다 — 통과 조건의 확인 항목은 안내에 없고 게이트 문서에 있다.'

  test('caller U6 flowLeadLine: 첫 단계가 있을 때와 없을 때', () => {
    const base = { stepCount: 29, gitStepCount: 6 }
    const lead = '단계마다 단계 안내(`/step` · `npm run step`)를 열어 진행한다.'
    assert.equal(cmds.flowLeadLine({ ...base, firstStep: 'requirements' }), `${lead} 첫 단계는 \`requirements\` 단계다. ${cmds.stepCountLine(base)}`)
    assert.equal(cmds.flowLeadLine({ stepCount: 3, firstStep: 'a' }), `${lead} 첫 단계는 \`a\` 단계다. 단계 3개다.`)
    for (const none of [{ ...base, firstStep: null }, { ...base, firstStep: '' }, { ...base }]) {
      assert.equal(cmds.flowLeadLine(none), `${lead} ${cmds.stepCountLine(base)}`)
    }
  })

  test('caller U6 transitionParagraph: 머리 글자와 계층 문장', () => {
    assert.equal(cmds.transitionParagraph(undefined), `${NEW_HEAD}\n\n`)
    assert.equal(cmds.transitionParagraph({ readsApplicability: false }), `${NEW_HEAD}\n\n`)
    assert.match(cmds.transitionParagraph(undefined), /전이 조건이고/)
    assert.doesNotMatch(cmds.transitionParagraph(undefined), /읽고 그 순서대로/)
    const layered = cmds.transitionParagraph({ readsApplicability: true })
    assert.equal(layered.startsWith(`${NEW_HEAD} 계층은 전부 필수다 —\n`), true)
    assert.equal(layered.endsWith('\n\n'), true)
    assert.doesNotMatch(layered, /읽고 그 순서대로/)
  })

  test('caller U6 흐름 명령 문단 상수의 글자', () => {
    assert.equal(
      cmds.FLOW_RECORD_NEXT_PARAGRAPH,
      '**다음 단계 안내.** 증거를 `npm run record`로 적을 때 `--next`를 붙이면 적은 뒤 다음에 할 일이 있는 단계의 안내가 이어서 나온다. 그 안내를 따로 열지 않는다. `--next`는 한 단계의 증거를 다 적는 마지막 기록에 붙인다.',
    )
    assert.equal(
      cmds.FLOW_ROLE_HANDOFF_PARAGRAPH,
      '**역할에게 넘기는 것.** 셸을 쓰는 역할(capability가 선언한 `tools`에 `Bash`가 있거나 `tools`를 선언하지 않은 역할)에게는 단계 안내 전문을 붙이지 않는다. 흐름 id · 단계 id · 실행 id · 프로파일 경로와 안내를 여는 명령 한 줄을 넘기고, 역할이 그 명령으로 자기 단계의 안내를 직접 연다. 도구가 없는 역할(`tools`가 비었거나 `Bash`가 없는 역할)에게는 안내를 글로 붙여 넘긴다. 어느 쪽이든 사람의 답처럼 안내에 없는 것은 함께 넘긴다. 부를 때 모델을 지정하지 않는다 — 역할 파일이 정한 모델로 돈다. 사용자가 모델을 정해 준 때만 예외다 (ADR-0093).',
    )
    assert.equal(
      cmds.FLOW_CALLER_READS_PARAGRAPH,
      '**부르기 전에 읽지 않는 것.** 역할을 부르기 전에 읽는 것은 요청 원문 · 프로파일 · 단계 안내다. 넘길 재료를 만들려고 저장소의 제품 코드 · 테스트나 하네스의 구현 코드를 미리 읽지 않는다 — 조사는 그 단계의 역할이 하고, 미리 읽은 것은 흐름이 끝날 때까지 부른 쪽의 컨텍스트에 남는다. 요구사항 역할에는 요청 원문과 그 뒤 사용자가 준 답 · 확인, 프로파일이 선언한 사실만 넘긴다. 코드에서 읽은 사실을 얹지 않고, 원인이나 코드 위치를 묻지 않는다 (ADR-0090).',
    )
    assert.equal(
      cmds.FLOW_HUMAN_APPROVAL_PARAGRAPH,
      '**사람의 승인이 필요하다는 반환.** 역할이 「사람의 승인 필요」로 막혔다고 반환하면 사용자에게 그것만 따로 묻는다. 받아들인 요구사항 · 추론 확인 · 부른 쪽의 판단은 승인이 아니다. 답할 사람이 없으면 막힌 것을 알리고 흐름을 멈춘다 (ADR-0094).',
    )
    assert.equal(
      cmds.FLOW_MANUAL_PARAGRAPH,
      '**자동이 아닌 것.** 이 저장소에는 워크플로 실행 엔진도 증거 저장소도 없다\n(ADR-0002). 단계 호출과 증거 기록은 사람 또는 메인 에이전트가 한다. 증거를\n실제로 남겼는지는 다음 단계 안내의 「먼저 있어야 하는 것」이 ✓ · ⚠로 보인다.',
    )
  })

  const NEW_NOTE =
    'Codex에는 슬래시 명령이 없다. 「그 흐름의 명령」 자리에서는 그 흐름의 첫 단계부터 `npm run step -- <흐름 id> <단계 id>`로 단계 안내를 열어 진행한다. 순서의 단일 출처는 `workflows/<흐름 id>.yaml`이지만 전이 조건은 안내가 모아 보이므로 그 파일은 따로 읽지 않는다. 게이트 문서는 안내에 `gate` 줄이 있는 단계에서 그 게이트의 것만 연다. 증거를 적을 때 `--next`를 붙이면 다음 단계 안내가 이어서 나온다.'
  const CHOICES = [
    { id: 'alpha', when: '알파 상황' },
    { id: 'beta', when: '베타 상황' },
  ]

  test('caller U7 CODEX_FLOW_NOTE · codexFlowNote', () => {
    assert.equal(fe.CODEX_FLOW_NOTE, NEW_NOTE)
    assert.equal(fe.codexFlowNote(null), NEW_NOTE)
    const out = fe.codexFlowNote('sub/harness')
    assert.equal(out.includes('`sub/harness/workflows/<흐름 id>.yaml`'), true)
    assert.equal(
      out,
      NEW_NOTE.replace('`workflows/<흐름 id>.yaml`', '`sub/harness/workflows/<흐름 id>.yaml`').replace(
        '`npm run step -- <흐름 id> <단계 id>`로',
        '하네스 폴더(`sub/harness`)에서 `npm run step -- <흐름 id> <단계 id> --profile <프로파일 경로>`로',
      ),
    )
  })

  test('caller U7 codexFirstStepsLine', () => {
    assert.equal(fe.codexFirstStepsLine([]), '')
    assert.equal(fe.codexFirstStepsLine(undefined), '')
    assert.equal(fe.codexFirstStepsLine([{ id: 'a', step: null }, { id: '', step: 'x' }, { step: 'y' }, null]), '')
    assert.equal(fe.codexFirstStepsLine([{ id: 'a', step: 'x' }, { id: 'b', step: 'y' }]), '첫 단계 — `a` x · `b` y')
    assert.equal(fe.codexFirstStepsLine([{ id: 'b', step: 'y' }, { id: 'a', step: 'x' }]), '첫 단계 — `b` y · `a` x')
    assert.equal(fe.codexFirstStepsLine([{ id: 'a', step: null }, { id: 'b', step: 'y' }]), '첫 단계 — `b` y')
  })

  test('caller U7 renderCodexFlowSection: 셋째 인자가 없으면 본문과 note만, 있으면 그 뒤에 첫 단계 줄', () => {
    const entryText = fe.renderFlowEntry(CHOICES)
    const plain = `## 흐름 고르기\n\n${entryText}\n${NEW_NOTE}\n\n`
    assert.equal(fe.renderCodexFlowSection(CHOICES, null), plain)
    assert.equal(fe.renderCodexFlowSection(CHOICES), plain)
    const withSteps = fe.renderCodexFlowSection(CHOICES, null, [{ id: 'beta', step: 'y' }, { id: 'alpha', step: 'x' }, { id: 'gamma', step: 'z' }])
    assert.equal(withSteps, `${plain}첫 단계 — \`alpha\` x · \`beta\` y\n\n`)
    assert.equal(fe.renderCodexFlowSection(CHOICES, null, [{ id: 'gamma', step: 'z' }]), plain)
    assert.equal(fe.renderCodexFlowSection([], null, [{ id: 'alpha', step: 'x' }]), '')
  })

  test('caller U8 TOOL_COMMANDS record: 사용법에 [--next]가 있고 설명이 --next를 말한다', () => {
    const record = cmds.TOOL_COMMANDS.find((c) => c.name === 'record')
    const script = String(record?.script)
    assert.equal(
      script,
      'npm run record -- <workflow> <step> <kind> <status> [--summary "<한 줄>"] [--artifact <경로>]... [--and <kind> <status> ...]... [--next] [--profile <경로>] [--run <runId>]',
    )
    const description = String(record?.description)
    assert.equal(description.endsWith(' --next를 주면 적은 뒤 다음에 할 일이 있는 단계의 안내를 이어서 찍는다.'), true)
    assert.equal(description.includes('한 건'), false)
  })
}

// ---------------------------------------------------------------- 남은 구현 되돌림 · 되돌림 막힘 · 프로파일 lint 키
{
  const { readFileSync: rgRead, existsSync: rgExists } = await import('node:fs')
  const rgStep = await import('../briefing/step.mjs')
  const rgKeys = await import('./command-keys.mjs')
  const { loadCapabilities: rgLoadCapabilities } = await import('../briefing/load.mjs')
  const { default: RgAjv } = await import('ajv/dist/2020.js')

  const rgUrl = (path) => new URL(`../../${path}`, import.meta.url)
  const rgText = (path) => rgRead(rgUrl(path), 'utf8')
  const rgFold = (text) => text.replace(/\s+/g, ' ').trim()
  const rgFlow = (id) => parseYaml(rgText(`workflows/${id}.yaml`))

  const RG_P = {
    id: 'agent-harness',
    kind: 'repository',
    commands: {
      'test.unit': { command: 'node --test u' },
      'test.integration': { command: 'node --test i' },
      'test.e2e': { command: 'node --test e' },
    },
  }
  const RG_PL = { ...RG_P, commands: { ...RG_P.commands, lint: { command: 'npm run lint:md' } } }
  const RG_PROFILE_PATHS = ['.agent-harness/profile.yaml']
  const rgCaps = rgLoadCapabilities()
  const rgBrief = (workflowId, stepId, profile, evidence = []) => {
    const b = rgStep.buildStepBriefing({
      workflow: rgFlow(workflowId),
      stepId,
      capabilities: rgCaps,
      profiles: [profile],
      evidence,
    })
    assert.ok(b, `${workflowId} ${stepId} 안내가 있다`)
    return b
  }
  const rgRender = (b) => rgStep.renderStepBriefing({ ...b, profilePaths: RG_PROFILE_PATHS, runId: 'r1' }).split('\n')

  // ---- U1
  test('rg U1: LINT_KEY와 알려진 키 판정', () => {
    assert.equal(rgKeys.LINT_KEY, 'lint')
    assert.deepEqual(rgKeys.CONVENTION_KEYS, ['preflight'])
    assert.deepEqual(rgKeys.findUnusedCommandKeys({ lint: { command: 'x' } }, ['test.unit']), [])
    assert.deepEqual(rgKeys.findUnusedCommandKeys({ 'lint.docs': { command: 'x' } }, ['test.unit']), ['lint.docs'])
    assert.deepEqual(rgKeys.findUnusedCommandKeys({ preflight: {}, lint: {} }, ['test.unit']), [])
    assert.deepEqual(rgKeys.findUnusedCommandKeys({ lint: {}, preflight: {} }, ['test.unit'], ['x']), ['lint', 'preflight'])
  })

  // ---- U2
  test('rg U2: lintCommandFor는 프로파일의 lint 명령을 commandFor와 같은 모양으로 낸다', () => {
    const profiles = [RG_PL]
    const found = rgStep.lintCommandFor(profiles)
    assert.deepEqual(found, rgStep.commandFor({ commandKey: 'lint' }, profiles))
    assert.equal(found?.key, 'lint')
    assert.equal(found?.command, 'npm run lint:md')
    assert.equal(found?.from, 'agent-harness')
  })

  test('rg U2: 저장소 프로파일이 도메인보다 먼저다', () => {
    const domain = { id: 'dom', kind: 'domain', commands: { lint: { command: 'domain-lint' } } }
    const repo = { id: 'repo', kind: 'repository', commands: { lint: { command: 'repo-lint' } } }
    for (const profiles of [[domain, repo], [repo, domain]]) {
      const found = rgStep.lintCommandFor(profiles)
      assert.equal(found?.command, 'repo-lint')
      assert.equal(found?.from, 'repo')
    }
    assert.equal(rgStep.lintCommandFor([domain])?.from, 'dom')
  })

  test('rg U2: 대상만 있어도 찾고, 그 모양은 commandFor와 같다', () => {
    const profiles = [{ id: 'p', kind: 'repository', commands: { lint: { targets: { docs: { command: 'echo d' }, empty: {} } } } }]
    const found = rgStep.lintCommandFor(profiles)
    assert.deepEqual(found, rgStep.commandFor({ commandKey: 'lint' }, profiles))
    assert.equal(found?.command, null)
    assert.deepEqual(
      found?.targets?.map((t) => [t.name, t.command]),
      [['docs', 'echo d'], ['empty', null]],
    )
  })

  test('rg U2: 키 · 명령 · 대상이 없거나 배열이 아니면 null이다', () => {
    assert.equal(rgStep.lintCommandFor([RG_P]), null)
    assert.equal(rgStep.lintCommandFor([{ id: 'p', kind: 'repository', commands: { lint: {} } }]), null)
    assert.equal(rgStep.lintCommandFor([{ id: 'p', kind: 'repository', commands: { lint: { targets: {} } } }]), null)
    assert.equal(rgStep.lintCommandFor([]), null)
    assert.equal(rgStep.lintCommandFor(undefined), null)
    assert.equal(rgStep.lintCommandFor(null), null)
    assert.equal(rgStep.lintCommandFor('x'), null)
    assert.equal(rgStep.lintCommandFor({ commands: { lint: { command: 'x' } } }), null)
  })

  // ---- U3
  const RG_LINT_PROP = {
    type: 'string',
    enum: ['rerun', 'before-record'],
    description:
      '프로파일의 lint 키 명령을 언제 돌리는가. rerun은 다시 돌리는 명령 목록 끝에, before-record는 증거를 적기 전에. 프로파일이 키를 선언하지 않으면 아무것도 하지 않는다 (ADR-0086).',
  }
  const RG_ROOT_LINT_PROP = {
    type: 'string',
    enum: ['before-record'],
    description:
      '프로파일의 lint 키 명령을 언제 돌리는가. before-record는 증거를 적기 전에. rerun은 변형에만 적는다 — 루트에 두면 기준선 변형까지 돌린다. 프로파일이 키를 선언하지 않으면 아무것도 하지 않는다 (ADR-0086).',
  }
  const rgSchema = () => JSON.parse(rgText('packages/manifest-contracts/capability.schema.json'))

  test('rg U3: capability 스키마의 루트와 변형에 lintCommand가 있다', () => {
    const schema = rgSchema()
    assert.deepEqual(schema.properties?.lintCommand, RG_ROOT_LINT_PROP)
    assert.deepEqual(schema.properties?.variants?.additionalProperties?.properties?.lintCommand, RG_LINT_PROP)
  })

  test('rg U3: 선언은 test-execution의 final 변형과 specification 루트뿐이다', () => {
    const exec = rgCaps.get('test-execution')
    assert.equal(exec?.variants?.final?.lintCommand, 'rerun')
    assert.equal(exec?.lintCommand, undefined)
    for (const [id, variant] of Object.entries(exec?.variants ?? {})) {
      if (id !== 'final') assert.equal(variant?.lintCommand, undefined, id)
    }
    assert.ok(Object.keys(exec?.variants ?? {}).includes('baseline'))
    assert.equal(rgCaps.get('specification')?.lintCommand, 'before-record')
    for (const [id, capability] of rgCaps) {
      if (id === 'specification') continue
      assert.equal(capability?.lintCommand, undefined, id)
    }
  })

  test('rg U3: 실제 capability가 스키마를 통과한다', () => {
    const validate = new RgAjv({ allErrors: true, strict: false }).compile(rgSchema())
    for (const [id, capability] of rgCaps) {
      assert.equal(validate(capability), true, `${id}: ${JSON.stringify(validate.errors)}`)
    }
  })

  test('rg U3: 프로파일 스키마의 commands 설명이 lint 문장으로 끝난다', () => {
    const schema = JSON.parse(rgText('packages/manifest-contracts/profile.schema.json'))
    const description = schema.properties?.commands?.description
    assert.equal(typeof description, 'string')
    assert.equal(
      description.endsWith(
        ' `preflight` · `lint`는 어느 변형도 가리키지 않는 규약 키다. `lint`에는 정적 형식 검사만 담는다 — 생성물 대조 · 테스트를 넣지 않는다 (ADR-0086).',
      ),
      true,
    )
  })

  // ---- U4
  const rgLintItem = (rerun) => rerun?.at(-1)

  test('rg U4: 최종 검증의 다시 돌릴 명령 끝에 lint 항목이 붙는다', () => {
    const plain = rgBrief('change', 'final-verification', RG_P).rerun
    const withLint = rgBrief('change', 'final-verification', RG_PL).rerun
    assert.ok(Array.isArray(plain) && Array.isArray(withLint))
    assert.equal(withLint.length, plain.length + 1)
    assert.deepEqual(withLint.slice(0, -1), plain)
    const item = rgLintItem(withLint)
    assert.equal(item?.layer, 'lint')
    assert.equal(item?.notApplicable, false)
    assert.equal(item?.key, 'lint')
    assert.equal(item?.command, 'npm run lint:md')
    assert.equal(item?.from, 'agent-harness')
  })

  test('rg U4: 선언하지 않은 프로파일에는 lint 항목이 없다', () => {
    const plain = rgBrief('change', 'final-verification', RG_P).rerun
    assert.ok(Array.isArray(plain))
    assert.equal(plain.some((l) => l.layer === 'lint'), false)
  })

  test('rg U4: 기준선 단계에는 lint가 없고 계층 red 단계의 rerun은 null이다', () => {
    const base = rgBrief('change', 'baseline', RG_PL).rerun
    assert.ok(Array.isArray(base))
    assert.equal(base.some((l) => l.layer === 'lint'), false)
    assert.equal(rgBrief('change', 'unit-red', RG_PL).rerun, null)
  })

  test('rg U4: 최종 검증을 대신 서는 단계에도 lint가 붙는다', () => {
    const plain = rgBrief('bugfix-light', 'unit-green', RG_P).rerun
    const withLint = rgBrief('bugfix-light', 'unit-green', RG_PL).rerun
    assert.ok(Array.isArray(plain) && Array.isArray(withLint))
    assert.equal(withLint.length, plain.length + 1)
    assert.equal(rgLintItem(withLint)?.layer, 'lint')
    assert.equal(rgLintItem(withLint)?.command, 'npm run lint:md')
  })

  // ---- U5
  test('rg U5: 네 흐름의 계약 고정 단계가 lintBeforeRecord를 싣는다', () => {
    for (const flow of ['change', 'change-light', 'bugfix', 'bugfix-light']) {
      const withLint = rgBrief(flow, 'specification', RG_PL)
      assert.deepEqual(withLint.lintBeforeRecord, rgStep.commandFor({ commandKey: 'lint' }, [RG_PL]), flow)
      assert.equal(withLint.lintBeforeRecord?.command, 'npm run lint:md', flow)
      assert.equal(rgBrief(flow, 'specification', RG_P).lintBeforeRecord, null, flow)
    }
  })

  test('rg U5: 문서 · 최종 검증 · 기준선 단계에는 lintBeforeRecord가 null이다', () => {
    for (const stepId of ['documentation', 'final-verification', 'baseline']) {
      assert.equal(rgBrief('change', stepId, RG_PL).lintBeforeRecord, null, stepId)
    }
  })

  // ---- U6
  const RG_BLOCK_TAIL = [
    '  · contract-diff를 적기 전에 돌린다 — 계약 문서를 다 쓴 뒤다 (ADR-0086)',
    '  · 이 단계가 쓴 파일의 실패는 고치고 다시 돌린다. 쓰지 않은 파일의 실패는 고치지 않고 반환의 막힌 것에 적는다',
    '  · 원본을 contract-diff 기록에 --artifact로 하나 더 준다 — 통과했든 실패했든',
  ]
  const RG_HEADING = '기록 전에 돌릴 lint'

  test('rg U6: 계약 고정 단계 안내가 lint 묶음을 남겨야 하는 증거 바로 앞에 글자 그대로 찍는다', () => {
    const lines = rgRender(rgBrief('change', 'specification', RG_PL))
    const at = lines.indexOf(RG_HEADING)
    assert.ok(at > 0, '머리 줄')
    assert.deepEqual(lines.slice(at - 1, at + 3 + RG_BLOCK_TAIL.length + 2), [
      '',
      RG_HEADING,
      '  npm run lint:md   ←  agent-harness',
      '  돌리는 법  npm run exec -- lint --name specification-lint --profile .agent-harness/profile.yaml --run r1',
      ...RG_BLOCK_TAIL,
      '',
      '남겨야 하는 증거',
    ])
  })

  test('rg U6: cwd가 있으면 명령 줄에 붙는다', () => {
    const profile = { ...RG_P, commands: { ...RG_P.commands, lint: { command: 'npm run lint:md', cwd: 'docs' } } }
    const lines = rgRender(rgBrief('change', 'specification', profile))
    const at = lines.indexOf(RG_HEADING)
    assert.ok(at > 0)
    assert.equal(lines[at + 1], '  npm run lint:md   (cwd: docs)   ←  agent-harness')
  })

  test('rg U6: command가 null이고 대상만 있으면 첫 줄 없이 대상 줄이 먼저다', () => {
    const profile = { ...RG_P, commands: { ...RG_P.commands, lint: { targets: { docs: { command: 'echo d' }, empty: {} } } } }
    const b = rgBrief('change', 'specification', profile)
    const lines = rgRender(b)
    const at = lines.indexOf(RG_HEADING)
    assert.ok(at > 0)
    const how = rgStep
      .execInvocations(b.lintBeforeRecord, { ...b, profilePaths: RG_PROFILE_PATHS, runId: 'r1' }, 'lint')
      .map((line) => `  돌리는 법  ${line}`)
    assert.equal(how.length, 1)
    assert.deepEqual(lines.slice(at, at + 3 + how.length + RG_BLOCK_TAIL.length + 2), [
      RG_HEADING,
      '  docs: echo d',
      '  empty: — 명령이 채워지지 않았다',
      ...how,
      ...RG_BLOCK_TAIL,
      '',
      '남겨야 하는 증거',
    ])
  })

  test('rg U6: 선언하지 않은 프로파일의 안내는 묶음만 뺀 것과 글자까지 같다', () => {
    const plain = rgRender(rgBrief('change', 'specification', RG_P))
    assert.equal(plain.includes(RG_HEADING), false)
    const withLint = rgRender(rgBrief('change', 'specification', RG_PL))
    const at = withLint.indexOf(RG_HEADING)
    assert.ok(at > 0)
    const end = withLint.indexOf('남겨야 하는 증거') - 1
    assert.ok(end > at)
    assert.deepEqual([...withLint.slice(0, at - 1), ...withLint.slice(end)], plain)
  })

  test('rg U6: 최종 검증 안내가 lint 두 줄을 e2e 줄 뒤 · 맺음 줄 앞에 찍고 적는 법에 넷째 원본을 더한다', () => {
    const lines = rgRender(rgBrief('change', 'final-verification', RG_PL))
    const lintAt = lines.indexOf(`  ${'lint'.padEnd(12)} npm run lint:md   ←  agent-harness`)
    assert.ok(lintAt > 0, 'lint 줄')
    assert.equal(
      lines[lintAt + 1],
      `  ${''.padEnd(12)} 돌리는 법  npm run exec -- lint --name final-verification-lint --profile .agent-harness/profile.yaml --run r1`,
    )
    assert.equal(lines[lintAt + 2], '  어느 트리에서 돌렸는지는 npm run record가 적는다 (ADR-0064).')
    const e2eAt = lines.findIndex((l) => /^ {2}e2e\s/.test(l))
    assert.ok(e2eAt >= 0 && e2eAt < lintAt)
    const record = lines.find((l) => l.startsWith('  적는 법    npm run record'))
    assert.ok(record, '적는 법 줄')
    const artifacts = [...record.matchAll(/--artifact (\S+)/g)].map((m) => m[1])
    assert.equal(artifacts.length, 4)
    assert.equal(artifacts[3], '.harness/runs/r1/final-verification-lint.txt')
  })

  test('rg U6: 선언하지 않은 최종 검증 · 기준선 안내에는 lint 줄이 없다', () => {
    const final = rgRender(rgBrief('change', 'final-verification', RG_P))
    assert.equal(final.some((l) => /^ {2}lint\s/.test(l) || l.includes('--name final-verification-lint')), false)
    const record = final.find((l) => l.startsWith('  적는 법    npm run record'))
    assert.ok(record)
    assert.equal([...record.matchAll(/--artifact (\S+)/g)].length, 3)
    for (const profile of [RG_P, RG_PL]) {
      const base = rgRender(rgBrief('change', 'baseline', profile))
      assert.equal(base.some((l) => /^ {2}lint\s/.test(l) || l.includes('-lint')), false)
    }
  })

  // ---- U7
  test('rg U7: 이 저장소 프로파일이 lint 키를 선언한다', () => {
    const own = parseYaml(rgText('.agent-harness/profile.yaml'))
    assert.deepEqual(own.commands?.lint, {
      command: 'npm run lint:md',
      description: '문서 형식 검사(markdownlint)만 한다. 계약 고정 단계 끝과 최종 검증이 돌린다.',
    })
    assert.doesNotMatch(String(own.commands?.lint?.command), /&&|;|\||generate|check/)
    const scripts = JSON.parse(rgText('package.json')).scripts
    assert.match(String(scripts['lint:md']), /^markdownlint-cli2/)
    assert.doesNotMatch(String(scripts['lint:md']), /&&|generate/)
  })

  test('rg U7: 프로파일 주석이 옛 문장을 버리고 새 세 줄을 담는다', () => {
    const raw = rgText('.agent-harness/profile.yaml')
    assert.equal(raw.includes('코어가 찾는 키가 아니라 여기 적지 않는다'), false)
    for (const line of [
      '  # `test.ui`는 없다 — 화면이 없어 그 계층은 계약 고정 단계가 해당 없음으로 판정한다.',
      '  # 전체 검사 `npm run check`는 여기 적지 않는다 — 생성물 대조(`generate --check`)가 섞여',
      '  # 되돌린 중간 상태와 계약 고정 시점에 늘 실패한다. `lint`에는 lint만 담는다 (ADR-0086).',
    ]) {
      assert.equal(raw.split('\n').includes(line), true, line)
    }
  })

  // ---- U8
  const RG_OPS = 'docs/operations.md'
  const RG_ADR85_ROW = '| 다시 고정 뒤 red rejected — 남은 구현으로 첫 실행부터 통과 | `implementation` (스캐폴드 단계로 — 1.4.1) |'
  const RG_C11 =
    '| 남은 구현으로 red를 볼 수 없음 — 테스트 설계로 되돌린 뒤 · 통합 · E2E 포함 | `implementation` (스캐폴드 단계가 있으면 그 단계로, 없으면 부른 쪽이 구현 전 상태로 — 1.4.1) |'
  const RG_C12 = [
    '**남은 구현 — 계층과 계기를 가리지 않는다.** red를 다시 볼 때 같은 계층의 구현이 작업 트리에 남아 있으면 계층(unit · ui · 통합 · E2E)과 계기(계약 다시 고정 · 테스트 설계로 되돌림)를 가리지 않고 위 1–4를 따른다. 테스트 작성 역할이 「남은 구현 — red를 볼 수 없다」를 반환하거나 red가 「첫 실행부터 통과 — 남은 구현」으로 `rejected`면 부른 쪽이 이 절차부터 한다. 위와 다른 것은 아래뿐이다 (ADR-0086).',
    '- **패치에 담을 파일.** 그 계층 구현 단계의 `changed-files` 원본에 적힌 파일이다. 그 단계가 막혀 기록을 남기지 않았으면 그 단계의 반환에 적힌 바꾼 파일이다. 앞 단계와 겹치는지(아래 「멈추는 경우」)는 이 목록을 줄이기 전에 본다. `git status --porcelain`에는 있는데 이 목록 · 앞 단계들의 `changed-files` 원본 · 테스트 파일 · 계약 문서 어디에도 없는 파일은 이 흐름이 바꾼 것인지 모른다 — 패치에 담지도 되돌리지도 않는다. 막혀 끝나지 못한 구현 단계에는 `changed-files`를 적지 않는다 — 뒤 단계의 조건이 거짓으로 성립한다. 패치 이름이 이미 있으면 덮어쓰지 않고 `-2`부터 번호를 붙인다.',
    '- **스캐폴드 단계가 없는 계층(통합 · E2E).** 부른 쪽이 패치에 담은 파일을 `git restore --source=HEAD -- <파일>`로 되돌린다. 구현이 이미 커밋됐으면 `HEAD` 대신 구현 전 커밋이다. 되돌린 상태를 그대로 껍데기로 본다. 새 `red-proof` 기록에 실행 출력 다음으로 패치를 `--artifact`로 하나 더 준다.',
    '- **생성물.** 생성 명령(이 저장소는 `npm run generate`)이 쓰는 파일은 손으로 쓰지 않고 패치로 되돌리거나 다시 적용하지 않는다. 되돌릴 때는 생성기 소스를 먼저 되돌리고 생성 명령을 돌린다. 패치에 생성기 소스가 없으면(앞 계층이 바꾼 소스) 생성물 경로만 `git restore --source=HEAD -- <경로>`로 되돌린다 — 지금 소스로 다시 생성하면 구현이 다시 나온다. 다시 적용할 때는 소스를 다시 적용한 뒤 생성 명령을 돌린다.',
    '- **다시 적용.** 새 red를 본 뒤 그 계층 구현 단계가 패치를 `git apply`로 다시 적용하고 계약 · 테스트와 견준다.',
    '- **멈추는 경우.** 그 계층 구현이 새로 만든 추적 안 된 파일이 있으면 지워야 구현 전 상태가 된다 — 파일 삭제는 사람의 승인이 필요하므로 멈춘다. 패치에 담을 파일 가운데 앞 단계의 `changed-files` 원본에도 적힌 파일이 있으면 되돌리면 앞 계층의 구현까지 사라진다 — 멈춘다. 막힌 구현 단계의 반환에 바꾼 파일이 없거나, 그 파일이 흐름을 시작하기 전부터 바뀌어 있었으면 누구의 변경인지 가를 수 없다 — 멈춘다. `bugfix-light`는 계기가 어느 것이든 위 문단대로 자격 밖이다.',
    '**되돌리는 명령이 막히면 멈춘다.** 패치를 남기는 `git diff`, 되돌리는 `git restore`, 다시 적용하는 `git apply`, 생성 명령, 껍데기를 쓰는 쓰기 도구 가운데 하나라도 실행 환경의 권한에 막히면 다른 표기로 같은 일을 하지 않는다 — `git show HEAD:<파일> > <파일>` 같은 리다이렉트, `git checkout -- <파일>` 같은 다른 명령, 쓰기 도구로 HEAD 내용이나 패치 내용을 손으로 옮겨 쓰는 것이 다 그렇다. 허용하는 대체 수단은 없다. 막힌 명령 · 막은 쪽이 낸 까닭 · 그때 작업 트리의 상태를 `되돌림 막힘 — <막힌 명령> · <막은 쪽이 낸 까닭> · <작업 트리 상태>` 한 줄로 적고 멈춘다. 사람 없는 실행이면 거기서 끝내고 사람에게 넘긴다 (ADR-0086).',
  ]
  const RG_C13 = '프로파일의 `lint` 키는 기준선이 돌리지 않는다 — 최종 검증과 계약 고정 단계 끝만 돌린다 (ADR-0086).'
  const RG_BASELINE_PARA =
    '**기준선.** 계층 단계가 있는 네 흐름은 계약 고정 바로 뒤의 `baseline` 단계가 최종 검증과 같은 명령을 한 번 돌려 실패 목록을 남긴다. 계층 green과 최종 검증의 실패가 전부 그 목록과 같으면 `baseline-only`로 적고 판정 단계가 열린다. 같다는 것은 명령 키 · 대상 · 실패 종류 · 테스트 이름이 다 같다는 것이다. 새 실패가 하나라도 있으면 지금처럼 막힌다 (ADR-0085).'
  const RG_BUGFIX_LIGHT_SENTENCE =
    '스캐폴드 단계가 없는 흐름(`bugfix-light`)은 자격 밖이다 — `bugfix`를 처음부터 다시 시작한다. 다시 시작하기 전에 1처럼 구현을 패치로 남기고 작업 트리를 구현 전으로 되돌린다. 남겨 두면 새 기준선에 이 구현이 만든 실패가 섞이고 재현 red도 볼 수 없다.'

  test('rg U8: 운영 문서 표에 새 줄이 ADR-0085 줄 바로 뒤에 있다', () => {
    const doc = rgFold(rgText(RG_OPS))
    assert.equal(doc.includes(rgFold(`${RG_ADR85_ROW} ${RG_C11}`)), true)
  })

  test('rg U8: 운영 문서 1.4.1에 넓힌 절차가 글자 그대로 있고 자격 밖 문단 뒤 1.4.2 앞이다', () => {
    const doc = rgFold(rgText(RG_OPS))
    const full = rgFold(RG_C12.join(' '))
    const at = doc.indexOf(full)
    assert.ok(at >= 0, '절차 전체')
    const anchor = doc.indexOf(rgFold(RG_BUGFIX_LIGHT_SENTENCE))
    assert.ok(anchor >= 0 && anchor < at)
    assert.equal(doc.slice(anchor + rgFold(RG_BUGFIX_LIGHT_SENTENCE).length, at).trim(), '')
    assert.equal(doc.slice(at + full.length).trimStart().startsWith('### 1.4.2 증거를 어디에 쓰나'), true)
  })

  test('rg U8: 운영 문서 1.2의 기준선 문단 바로 뒤에 lint 문장이 있다', () => {
    assert.equal(rgFold(rgText(RG_OPS)).includes(rgFold(`${RG_BASELINE_PARA} ${RG_C13}`)), true)
  })

  const RG_RED_EXCEPTION =
    '예외가 하나 있다. 계약을 다시 고정한 뒤 이미 있던 구현이 작업 트리에 남아 테스트가 첫 실행부터 통과해 `rejected`면, 고칠 곳은 테스트가 아니다. 그 계층의 스캐폴드 단계로 되돌려 껍데기로 돌린 뒤 red를 다시 확인한다. 스캐폴드 단계가 없는 흐름은 자격 밖이다 — 스캐폴드 단계가 있는 흐름으로 처음부터 다시 시작한다. 절차는 `docs/operations.md` 1.4.1에 있다 (ADR-0085).'
  const RG_C21 =
    '이 예외는 계층과 계기를 가리지 않는다. 테스트 설계로 되돌린 뒤의 red도, 스캐폴드 단계가 없는 통합 · E2E 계층도 같다. 스캐폴드 단계가 없는 계층은 부른 쪽이 그 계층 구현 단계가 바꾼 파일을 구현 전 상태로 되돌리고, 새 `red-proof` 기록에 패치를 `--artifact`로 하나 더 준다. 첫 실행부터 통과한 원인이 같은 계층 구현 단계의 남은 구현이면 `moot`의 「이름을 댈 수 있는 선행 단계」가 아니다 — `moot`가 아니라 `rejected`다. 되돌리는 명령이 권한에 막히면 다른 표기로 대신하지 않고 멈춘다. 절차는 `docs/operations.md` 1.4.1에 있다 (ADR-0086).'
  const RG_BASELINE_ONLY_PARA =
    '`baseline-only`는 기록 명령이 실패 목록을 기준선(`test.baseline.result`)과 견주어 전부 같을 때만 받는다. 같다는 것은 명령 키 · 대상 · 실패 종류 · 테스트 이름이 다 같다는 것이다. 계층 결과(`test.<layer>.result`)의 `baseline-only`도 같다 (ADR-0085).'
  const RG_C22 =
    '프로파일이 `lint` 키를 선언했으면 최종 검증이 계층 명령과 함께 그 명령을 돌리고 원본을 `test.final.result`에 함께 담는다. 기준선은 lint를 돌리지 않는다 — lint가 실패하면 `failed`이고 `baseline-only`가 될 수 없으며, 위 `# 명령:` 대조에서 lint 원본은 뺀다. 키를 선언한 저장소에서 lint 원본이 빠진 `test.final.result`는 `passed`여도 **차단**이다 (ADR-0086).'

  test('rg U8: 게이트 문서 두 곳에 문단이 ADR-0085 문단 바로 뒤에 있다', () => {
    assert.equal(
      rgFold(rgText('workflows/gates/require-red-evidence.md')).includes(rgFold(`${RG_RED_EXCEPTION} ${RG_C21}`)),
      true,
    )
    assert.equal(
      rgFold(rgText('workflows/gates/require-test-evidence.md')).includes(rgFold(`${RG_BASELINE_ONLY_PARA} ${RG_C22}`)),
      true,
    )
  })

  const RG_RUNNER = 'capabilities/test-execution/agents/test-runner.md'
  const RG_RUNNER_EXCEPTION =
    '예외가 하나 있습니다. 계약을 다시 고정한 뒤 이미 있던 구현이 작업 트리에 남아 첫 실행부터 통과했으면 `summary`에 「첫 실행부터 통과 — 남은 구현」이라고 적습니다. 고칠 곳은 테스트가 아니라 작업 트리입니다 — 스캐폴드 단계로 되돌린다고 반환에 적습니다 (ADR-0085).'
  const RG_C41A =
    '테스트 설계로 되돌린 뒤에도 같습니다. 통합 · E2E에서 첫 실행부터 통과했는데 그 원인이 같은 계층의 구현 단계가 남긴 구현이면 `moot`가 아닙니다 — `rejected`로 적고 `summary`에 「첫 실행부터 통과 — 남은 구현」이라고 적습니다. 껍데기 변형이 없는 계층이면 구현 전 상태로 되돌린다고 반환에 적습니다. 부른 쪽이 남은 구현을 되돌린 패치 경로를 넘겼으면 `red-proof` 기록에 실행 출력 다음으로 그 패치를 `--artifact`로 하나 더 줍니다 (ADR-0086).'
  const RG_RUNNER_RERUN_ITEM =
    '- 돌릴 명령은 단계 안내의 「다시 돌릴 명령」에 계층별로 나옵니다. 그 계층마다 「돌리는 법」 줄로 돌립니다.'
  const RG_C41B =
    '- 「다시 돌릴 명령」에 `lint` 줄이 있으면 프로파일이 lint 키를 선언한 것입니다. 계층 명령과 함께 돌리고 원본을 `--artifact`로 줍니다. lint가 실패하면 결과는 `failed`입니다 — 기준선은 lint를 돌리지 않으므로 lint 실패는 `baseline-only`가 될 수 없습니다. 되돌릴 곳은 실패한 파일을 쓴 단계라고 반환에 적습니다 (ADR-0086).'
  const RG_TESTER = 'capabilities/test-design/agents/tester.md'
  const RG_TESTER_LAST_ITEM =
    '- 돌려 본 결과가 계약에 적힌 실패 · 통과 예상과 다르면, 계약의 고정 내용(규칙 · 입출력)과 어긋날 때만 되돌릴 까닭입니다. 예상과만 다르면 그 사실을 반환에 적고 계속합니다.'
  const RG_C42 =
    '- 돌려 보니 같은 계층의 구현이 작업 트리에 남아 있어 구현 없이 실패하는 모습(red)을 볼 수 없으면, 테스트를 약하게 고치거나 구현을 되돌리지 않습니다. 반환의 막힌 것 칸에 `남은 구현 — red를 볼 수 없다 · <계층> · <남은 구현 파일 또는 「모른다」>`를 한 줄로 적습니다. 테스트를 다 썼으면 결과 칸은 「됐다」입니다 (ADR-0086).'
  const RG_IMPL = 'capabilities/implementation/agents/implementation.md'
  const RG_IMPL_ADR85 =
    '계약을 다시 고정한 뒤 껍데기 변형으로 다시 불렸으면, 이미 있던 구현을 실행 폴더에 패치로 남긴 것을 확인한 뒤에만 그 구현을 껍데기로 되돌립니다. 패치가 없으면 되돌리지 않고 멈춥니다. 동작 변형으로 다시 불렸으면 그 패치를 다시 고정한 계약과 견주어 다시 적용합니다 (ADR-0085).'
  const RG_C43 =
    '테스트 설계로 되돌린 뒤에도 같습니다. 되돌리거나 다시 적용하는 명령(`git restore` · `git apply` · 생성 명령 · 껍데기를 쓰는 쓰기 도구)이 실행 환경의 권한에 막히면 다른 표기로 같은 일을 하지 않습니다 — 리다이렉트로 HEAD 내용을 쓰거나, 다른 git 명령으로 바꾸거나, 패치를 손으로 옮겨 적지 않습니다. 반환의 막힌 것 칸에 `되돌림 막힘 — <막힌 명령> · <막은 쪽이 낸 까닭> · <작업 트리 상태>`를 적고 멈춥니다. 생성 명령이 쓰는 파일은 패치로 다시 적용하지 않고 생성 명령으로 맞춥니다 (ADR-0086).'
  const RG_SPEC = 'capabilities/specification/agents/spec.md'
  const RG_C44 =
    '**계약 문서를 다 쓴 뒤 lint를 돌립니다** (ADR-0086). 단계 안내에 「기록 전에 돌릴 lint」 묶음이 있으면 `contract-diff`를 적기 전에 그 「돌리는 법」 줄을 돌립니다. 이 단계가 쓴 파일의 실패는 고치고 다시 돌립니다. 쓰지 않은 파일의 실패는 고치지 않고 반환의 막힌 것 칸에 적습니다. 돌린 원본은 통과했든 실패했든 `contract-diff` 기록에 `--artifact`로 하나 더 줍니다. 그 줄이 권한에 막히면 lint 도구를 직접 부르는 다른 표기로 대신하지 않고 막혔다고 적습니다. 묶음이 없으면 프로파일이 lint 키를 선언하지 않은 것이고 할 일이 없습니다.'
  const RG_HOOK = 'capabilities/specification/hooks/contract-freeze.md'
  const RG_C45 =
    '5. 프로파일이 `lint` 키를 선언했으면 `contract-diff` 기록에 그 lint를 돌린 원본이 있는가 — 단계 안내의 「기록 전에 돌릴 lint」가 그 명령을 보인다. 기록 명령은 이것을 강제하지 않는다 (ADR-0086)'

  test('rg U8: 테스트 실행 역할 문서에 두 문장이 제자리에 있다', () => {
    const doc = rgFold(rgText(RG_RUNNER))
    assert.equal(doc.includes(rgFold(`${RG_RUNNER_EXCEPTION} ${RG_C41A}`)), true)
    assert.equal(doc.includes(rgFold(`${RG_RUNNER_RERUN_ITEM} ${RG_C41B}`)), true)
    assert.equal(doc.includes(rgFold(RG_RUNNER_EXCEPTION)), true)
  })

  test('rg U8: 테스트 작성 역할 문서에 경계 목록 끝 항목 뒤로 문장이 있다', () => {
    const doc = rgFold(rgText(RG_TESTER))
    assert.equal(doc.includes(rgFold(`${RG_TESTER_LAST_ITEM} ${RG_C42}`)), true)
  })

  test('rg U8: 구현 역할 문서에 ADR-0085 문단 뒤 「UI 구현에서는:」 앞으로 문단이 있다', () => {
    const doc = rgFold(rgText(RG_IMPL))
    assert.equal(doc.includes(rgFold(`${RG_IMPL_ADR85} ${RG_C43} UI 구현에서는:`)), true)
  })

  test('rg U8: 계약 고정 역할 문서에 문단이 「## 다시 고정할 때」 바로 앞에 있다', () => {
    const doc = rgFold(rgText(RG_SPEC))
    assert.equal(doc.includes(rgFold(`${RG_C44} ## 다시 고정할 때`)), true)
  })

  test('rg U8: 계약 고정 훅 문서의 검사 목록 끝에 다섯째 항목이 있다', () => {
    const doc = rgFold(rgText(RG_HOOK))
    const at = doc.indexOf(rgFold(RG_C45))
    assert.ok(at >= 0, '다섯째 항목')
    assert.ok(doc.lastIndexOf(' 4. ', at) > doc.indexOf('## 검사'))
  })

  // ---- U9
  test('rg U9: packs.yaml 라우팅의 새 줄이 ADR-0085 줄 바로 뒤에 있고 owner가 실행자다', () => {
    const routing = parseYaml(rgText('packs/packs.yaml')).base?.routing
    assert.ok(Array.isArray(routing))
    const at = routing.findIndex((r) => r.symptom === '다시 고정 뒤 red 판정 rejected — 남은 구현으로 첫 실행부터 통과')
    assert.ok(at >= 0)
    const expected = {
      symptom: '남은 구현으로 red를 볼 수 없음 — 테스트 설계로 되돌린 뒤 · 통합 · E2E 포함',
      owner: 'implementation',
      exception:
        '테스트를 고치지 않는다. 구현을 패치로 남기고 구현 전 상태로 되돌린 뒤 red를 다시 본다. 스캐폴드 변형이 있는 계층은 그 변형이, 없는 계층은 부른 쪽이 되돌린다. 생성물은 생성 명령으로 맞춘다. 되돌리는 명령이 막히면 멈춘다.',
    }
    assert.deepEqual(routing[at + 1], expected)
    assert.equal(rgCaps.has(expected.owner.split('#')[0]), true)
  })

  // ---- U10
  const RG_NEIGHBOR_IDS =
    /logic-scaffold|test-design|test-execution|bugfix-light|(?<![-\w])baseline(?![-\w])|\b(unit|ui|integration|e2e)-(red|green|design|scaffold|reproduction|implementation)\b/
  test('rg U10: 역할 문서 넷의 새 문장에 이웃 capability · 단계 id가 없다', () => {
    const sentences = [
      [RG_RUNNER, RG_C41A],
      [RG_RUNNER, RG_C41B],
      [RG_TESTER, RG_C42],
      [RG_IMPL, RG_C43],
      [RG_SPEC, RG_C44],
    ]
    for (const [file, sentence] of sentences) {
      assert.equal(rgFold(rgText(file)).includes(rgFold(sentence)), true, `${file}에 문장이 있다`)
      assert.doesNotMatch(sentence, RG_NEIGHBOR_IDS, file)
      assert.doesNotMatch(sentence, /`implementation`|`specification`/, file)
    }
  })

  // ---- U11
  test('rg U11: 바뀐 문서와 tooling 파일에 리뷰 봇 업체 이름이 없다', () => {
    const paths = [
      RG_OPS,
      'README.md',
      'docs/consumer-profile.md',
      'docs/vocabulary.md',
      'tooling/validators/command-keys.mjs',
      'tooling/briefing/step.mjs',
    ]
    const files = paths.filter((p) => rgExists(rgUrl(p))).map((path) => ({ path, text: rgText(path) }))
    assert.deepEqual(findVendorNames(files), [])
  })

  test('rg U11: LINT_KEY · lintCommandFor의 JSDoc에 ADR · PR 번호가 없고 둘 다 내보낸다', () => {
    const keys = rgText('tooling/validators/command-keys.mjs')
    const step = rgText('tooling/briefing/step.mjs')
    assert.match(keys, /export const LINT_KEY = 'lint'/)
    assert.match(step, /export function lintCommandFor\(/)
    const docBefore = (text, marker) => {
      const at = text.indexOf(marker)
      assert.ok(at > 0, marker)
      const start = text.lastIndexOf('/**', at)
      assert.ok(start >= 0, `${marker} 앞 JSDoc`)
      return text.slice(start, at)
    }
    for (const block of [docBefore(keys, 'export const LINT_KEY'), docBefore(step, 'export function lintCommandFor')]) {
      assert.doesNotMatch(block, /ADR-|#\d+/)
    }
  })
}

// ---- unit 계층의 해당 없음 (ADR-0087)
{
  const us = await import('../briefing/unit-skip.mjs')
  const usStepMod = await import('../briefing/step.mjs')
  const usCross = await import('../briefing/cross-check.mjs')
  const usRecord = await import('../briefing/record.mjs')
  const usLayer = await import('./layer-applicability.mjs')
  const { loadCapabilities } = await import('../briefing/load.mjs')
  const { readFileSync, readdirSync } = await import('node:fs')

  const usText = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8')
  const usFold = (text) => text.replace(/\s+/g, ' ')
  const usFlows = readdirSync(new URL('../../workflows/', import.meta.url))
    .filter((name) => name.endsWith('.yaml'))
    .map((name) => parseYaml(usText(`workflows/${name}`)))
  const usFlow = (id) => structuredClone(usFlows.find((wf) => wf.id === id))
  const usCaps = loadCapabilities()
  const US_THREE = ['change', 'bugfix', 'change-light']
  const US_UNIT_STEPS = {
    change: ['logic-scaffold', 'unit-design', 'unit-red', 'logic', 'unit-green'],
    bugfix: ['logic-scaffold', 'unit-reproduction', 'unit-red', 'logic-fix', 'unit-green'],
    'change-light': ['logic-scaffold', 'unit-design', 'unit-red', 'logic', 'unit-green'],
  }

  const rec = (kind, status, step = 'specification') => ({ kind, status, step })
  const judged = (layer, status, step) => rec(`test.${layer}.applicability`, status, step)
  const NA = (layer, step) => judged(layer, 'not-applicable', step)
  const YES = (layer, step) => judged(layer, 'applicable', step)
  const OK = (step) => rec('approval-record', 'granted', step)
  const red = (layer, status = 'confirmed') => rec(`test.${layer}.red-proof`, status, `${layer}-red`)
  const result = (layer, status = 'passed') => rec(`test.${layer}.result`, status, `${layer}-green`)
  const BASE = rec('test.baseline.result', 'passed', 'baseline')
  const CONTRACT = rec('contract-diff', 'recorded')
  // unit은 넘어가고 E2E만 해당 있음이다.
  const SKIPPED = [NA('unit'), NA('ui'), NA('integration'), YES('e2e')]
  const APPROVED = [CONTRACT, ...SKIPPED, OK(), BASE]
  const ALL_NA = [CONTRACT, NA('unit'), NA('ui'), NA('integration'), NA('e2e'), OK(), BASE]
  const steps = () => usFlow('change').steps
  const problems = (evidence, list = steps()) => us.unitSkipProblems({ steps: list, evidence })

  const usProfile = {
    id: 'repo',
    kind: 'repository',
    namespace: 'x',
    commands: {
      'test.unit': { command: 'run-unit' },
      'test.ui': { command: 'run-ui' },
      'test.integration': { command: 'run-integration' },
      'test.e2e': { command: 'run-e2e' },
    },
    testing: {
      layers: {
        unit: { filePatterns: ['src/**/*.test.mjs', 'e2e/shared/*'] },
        e2e: { filePatterns: ['e2e/**'] },
      },
    },
    e2eExemptPaths: ['docs/**'],
  }
  const brief = (flow, stepId, evidence, extra = {}) =>
    usStepMod.buildStepBriefing({
      workflow: usFlow(flow),
      stepId,
      capabilities: usCaps,
      profiles: [usProfile],
      evidence,
      evidencePositions: evidence.map((_, i) => i + 1),
      ...extra,
    })
  const render = (b) => usStepMod.renderStepBriefing(b)
  const lines = (b) => render(b).split('\n')
  const workSteps = (flow) => usFlow(flow).steps.filter((s) => s.capability !== 'git-operations').map((s) => s.id)

  test('us C1: 어휘와 계약 고정의 선언이 unit 해당 여부를 ui보다 앞에 둔다', () => {
    const vocabulary = JSON.parse(usText('packages/manifest-contracts/vocabulary.json'))
    const all = JSON.stringify(vocabulary)
    assert.match(all, /"test\.unit\.applicability":\{"statuses":\["applicable","not-applicable"\]\}/)
    assert.equal(all.indexOf('"test.unit.applicability"') < all.indexOf('"test.ui.applicability"'), true)
    const spec = parseYaml(usText('capabilities/specification/capability.yaml'))
    const kinds = spec.evidence.map((e) => e.kind)
    const at = kinds.indexOf('test.ui.applicability')
    assert.deepEqual(spec.evidence[at - 1], { kind: 'test.unit.applicability', required: true, artifactRequired: true })
    const required = spec.completion.requiresEvidence
    assert.equal(required[required.indexOf('test.ui.applicability') - 1], 'test.unit.applicability')
  })

  test('us U1 unitEscapeJudge: 갈래가 있으면 판정 단계, 없으면 null이다', () => {
    for (const id of US_THREE) assert.equal(us.unitEscapeJudge(usFlow(id).steps), 'specification', id)
    assert.equal(us.unitEscapeJudge(usFlow('bugfix-light').steps), null)
    assert.equal(us.unitEscapeJudge(usFlow('review').steps), null)
    for (const input of [null, undefined, [], 'x', [null, { id: 'a', expectAnyOf: 'x' }]]) {
      assert.equal(us.unitEscapeJudge(input), null)
    }
  })

  test('us U2 unitSkipProblems: 대상이 아니면 null이다', () => {
    const bare = [CONTRACT, BASE]
    assert.equal(problems(bare), null)
    assert.equal(problems([YES('unit')]), null)
    assert.equal(problems([NA('unit'), YES('unit')]), null)
    assert.equal(problems([NA('unit', 'review')]), null)
    assert.equal(problems(null), null)
    assert.equal(problems(undefined), null)
    assert.equal(us.unitSkipProblems({ steps: usFlow('bugfix-light').steps, evidence: SKIPPED }), null)
    assert.equal(us.unitSkipProblems({ steps: null, evidence: SKIPPED }), null)
    // 대상이 되는 입력은 배열이다.
    assert.equal(Array.isArray(problems(SKIPPED)), true)
  })

  test('us U3 unitSkipProblems: 승인과 다른 계층의 확인이 있으면 빈 배열이고 입력을 고치지 않는다', () => {
    const evidence = [...APPROVED, red('e2e'), result('e2e')]
    const before = structuredClone(evidence)
    assert.deepEqual(problems(evidence), [])
    assert.deepEqual(evidence, before)
    assert.deepEqual(problems([...APPROVED, red('e2e'), result('e2e', 'baseline-only')]), [])
    const manual = [NA('unit'), NA('ui'), YES('integration'), NA('e2e'), OK(), red('integration'), rec('test.integration.manual-result', 'passed', 'integration-green')]
    assert.deepEqual(problems(manual), [])
  })

  test('us U4 unitSkipProblems: 모자란 것을 하나씩 말한다', () => {
    const done = [red('e2e'), result('e2e')]
    assert.deepEqual(problems([...SKIPPED, ...done]), [{ code: 'approval' }])
    assert.deepEqual(problems([...SKIPPED, OK(), rec('approval-record', 'refused'), ...done]), [{ code: 'approval' }])
    assert.deepEqual(problems([...SKIPPED, OK('review'), ...done]), [{ code: 'approval' }])
    assert.deepEqual(problems([NA('unit'), NA('ui'), NA('integration'), NA('e2e'), OK()]), [{ code: 'no-layer' }])

    const noResult = [{ code: 'no-result', layer: 'e2e' }]
    const front = [...SKIPPED, OK(), red('e2e')]
    assert.deepEqual(problems(front), noResult)
    assert.deepEqual(problems([...front, result('e2e', 'failed')]), noResult)
    assert.deepEqual(problems([...front, rec('changed-files', 'recorded', 'e2e-green')]), noResult)
    assert.deepEqual(problems([...front, rec('test.e2e.human-check', 'passed', 'e2e-green')]), noResult)
    // 결과 기록이 있으면 수동 결과는 보지 않는다.
    assert.deepEqual(
      problems([...front, result('e2e', 'failed'), rec('test.e2e.manual-result', 'passed', 'e2e-green')]),
      noResult,
    )
    assert.deepEqual(problems([...SKIPPED, OK(), red('e2e', 'moot'), result('e2e')]), [{ code: 'no-red' }])
    // ui는 판정 기록이 없다 — 해당 없음이 아니므로 결과가 있어야 한다.
    assert.deepEqual(problems([NA('unit'), NA('integration'), YES('e2e'), OK(), ...done]), [{ code: 'no-result', layer: 'ui' }])
    assert.deepEqual(problems([NA('unit'), YES('ui'), YES('integration'), YES('e2e')]), [
      { code: 'approval' },
      { code: 'no-result', layer: 'ui' },
      { code: 'no-result', layer: 'integration' },
      { code: 'no-result', layer: 'e2e' },
      { code: 'no-red' },
    ])
  })

  test('us U4 unitSkipProblemText: 코드마다 정한 글자를 낸다', () => {
    assert.equal(us.unitSkipProblemText({ code: 'approval' }, 'specification'), '사람의 승인 기록이 없다 (approval-record = granted · specification 단계)')
    assert.equal(us.unitSkipProblemText({ code: 'no-layer' }, 'specification'), 'ui · integration · e2e 가운데 해당 있음으로 판정된 계층이 없다')
    assert.equal(
      us.unitSkipProblemText({ code: 'no-result', layer: 'integration' }, 'specification'),
      'integration 계층이 해당 없음이 아닌데 통과한 결과가 없다 (test.integration.result)',
    )
    assert.equal(
      us.unitSkipProblemText({ code: 'no-red' }, 'specification'),
      '해당 있음인 계층 가운데 실패를 먼저 확인한 것이 없다 (test.<계층>.red-proof = confirmed)',
    )
  })

  test('us U5 allLayersSkippedBy: 네 계층이 모두 해당 없음일 때만 판정 단계를 낸다', () => {
    const all = (evidence, list = steps()) => us.allLayersSkippedBy({ steps: list, evidence })
    assert.equal(all(ALL_NA), 'specification')
    assert.equal(all(APPROVED), null)
    assert.equal(all([NA('unit'), NA('ui'), NA('integration')]), null)
    assert.equal(all(ALL_NA, usFlow('bugfix-light').steps), null)
    assert.equal(all(null), null)
  })

  test('us U6 unitVerdictBlock: 갈래 없는 흐름의 unit 해당 없음은 blocked 항목이 된다', () => {
    const block = (flow, evidence) => us.unitVerdictBlock({ steps: usFlow(flow).steps, evidence, judge: 'specification' })
    assert.deepEqual(block('bugfix-light', [NA('unit')]), {
      step: 'logic-fix',
      evidence: 'test.unit.applicability',
      wanted: 'applicable',
      actual: 'not-applicable',
      from: 'specification',
    })
    assert.equal(block('bugfix-light', [NA('unit'), YES('unit')]), null)
    assert.equal(block('change', [NA('unit')]), null)
    assert.equal(block('review', [NA('unit')]), null)
    assert.equal(block('bugfix-light', null), null)
  })

  test('us U7 unitSkipPendingOf · lacksEarlierRed: 참과 거짓', () => {
    const pending = (stepId, evidence, passThrough = null, flow = 'change') => {
      const list = usFlow(flow).steps
      return us.unitSkipPendingOf({ step: list.find((s) => s.id === stepId), steps: list, evidence, passThrough })
    }
    assert.deepEqual(pending('logic', [NA('unit')]), { reason: 'approval', judge: 'specification' })
    assert.deepEqual(pending('logic-scaffold', [NA('unit'), OK()]), { reason: 'entry', judge: 'specification' })
    assert.equal(pending('logic', [NA('unit')], { reason: 'not-applicable', layer: 'unit' }), null)
    assert.equal(pending('ui-scaffold', [NA('unit')]), null)
    assert.equal(pending('logic', [YES('unit')]), null)
    assert.equal(pending('logic-fix', [NA('unit')], null, 'bugfix-light'), null)

    const lacks = (evidence, flow = 'change') => us.lacksEarlierRed({ steps: usFlow(flow).steps, evidence })
    assert.equal(lacks(SKIPPED), true)
    assert.equal(lacks([...SKIPPED, red('integration', 'moot')]), true)
    assert.equal(lacks([...SKIPPED, red('ui')]), true)
    assert.equal(lacks([NA('unit'), NA('ui'), YES('integration'), YES('e2e'), red('integration')]), false)
    assert.equal(lacks([YES('unit')]), false)
    assert.equal(lacks(SKIPPED, 'bugfix-light'), false)
    assert.equal(lacks(null), false)
  })

  test('us U7 대상별 결과: 대상마다 마지막 결과가 통과여야 한다', () => {
    const at = (target, status) => ({ ...result('e2e', status), target })
    const codes = (...results) => problems([...APPROVED, red('e2e'), ...results]).map((p) => p.code)
    assert.deepEqual(codes(at('a', 'failed'), at('b', 'passed')), ['no-result'])
    assert.deepEqual(codes(at('a', 'failed'), at('b', 'passed'), at('a', 'passed')), [])
    assert.deepEqual(codes(at('a', 'passed'), at('b', 'baseline-only')), [])
    assert.deepEqual(codes(result('e2e', 'failed'), at('a', 'passed')), [])
    assert.deepEqual(codes(at('a', 'passed'), result('e2e', 'failed')), ['no-result'])
  })

  test('us U7 logic-scaffold: 계약 기록이 성립하지 않으면 승인된 해당 없음도 넘어가지 않는다', () => {
    for (const flow of US_THREE) {
      assert.deepEqual(brief(flow, 'logic-scaffold', APPROVED).passThrough, { reason: 'not-applicable', layer: 'unit' }, flow)
      const broken = brief(flow, 'logic-scaffold', [...APPROVED, rec('contract-diff', 'violated')])
      assert.equal(broken.passThrough, null, flow)
      assert.deepEqual(broken.unitSkip?.pending, { reason: 'entry', judge: 'specification' }, flow)
    }
  })

  test('us U7 요구 토큰: 승인된 unit 해당 없음이면 unit 단계의 토큰에 채우지 않는다고 적는다', () => {
    const MARK = 'test.unit.completed   (unit 계층 해당 없음 — 이 실행에서는 채워지지 않는다)'
    const lines = (stepId, evidence) => render(usStepMod.buildStepBriefing({ workflow: usFlow('change'), stepId, capabilities: usCaps, profiles: [], evidence }))
    for (const stepId of ['final-verification', 'review']) {
      assert.ok(lines(stepId, APPROVED).includes(MARK), stepId)
      for (const evidence of [[CONTRACT, ...SKIPPED, BASE], [CONTRACT, YES('unit'), OK(), BASE], null]) {
        const text = lines(stepId, evidence)
        assert.ok(text.includes('test.unit.completed'), stepId)
        assert.ok(!text.includes(MARK), stepId)
      }
    }
    assert.ok(!lines('review', APPROVED).includes('implementation.patch   (unit'))
  })

  test('us U8 isUnitLayerStep: unit · logic과 그 접두사만 참이다', () => {
    for (const id of ['unit', 'unit-red', 'logic', 'logic-fix', 'logic-scaffold']) assert.equal(usLayer.isUnitLayerStep(id), true, id)
    for (const id of ['ui-red', 'units', 'logical', '', null, undefined]) assert.equal(usLayer.isUnitLayerStep(id), false, String(id))
  })

  const stepOf = (wf, id) => wf.steps.find((s) => s.id === id)
  const hasNa = (group) => group.conditions.some((c) => c.evidence === 'test.unit.applicability' && c.status === 'not-applicable')
  const mutate = (change) => {
    const wf = usFlow('change')
    change(wf)
    return usLayer.findUnitSkipProblems(wf.steps)
  }
  const dropFromNaGroups = (wf, id, match) => {
    for (const group of (stepOf(wf, id).expectAnyOf ?? []).filter(hasNa)) group.conditions = group.conditions.filter((c) => !match(c))
  }

  test('us U9 findUnitSkipProblems: 실제 흐름은 흠이 없고 갈래 없는 입력은 빈 배열이다', () => {
    for (const wf of usFlows) assert.deepEqual(usLayer.findUnitSkipProblems(wf.steps), [], wf.id)
    for (const input of [null, undefined, []]) assert.deepEqual(usLayer.findUnitSkipProblems(input), [])
  })

  test('us U9 findUnitSkipProblems: 묶음 · 승인 · 기준선 · 최종 검증을 빼면 흠을 낸다', () => {
    assert.deepEqual(
      mutate((wf) => {
        const step = stepOf(wf, 'unit-red')
        step.expectAnyOf = (step.expectAnyOf ?? []).filter((g) => !hasNa(g))
      }),
      [{ step: 'unit-red', problem: 'no-branch' }],
    )
    assert.deepEqual(
      mutate((wf) => dropFromNaGroups(wf, 'ui-scaffold', (c) => c.evidence === 'approval-record')),
      [{ step: 'ui-scaffold', problem: 'no-approval' }],
    )
    assert.deepEqual(
      mutate((wf) => {
        for (const g of (stepOf(wf, 'logic').expectAnyOf ?? []).filter(hasNa)) {
          g.conditions = g.conditions.map((c) => (c.evidence === 'approval-record' ? { ...c, from: 'review' } : c))
        }
      }),
      [{ step: 'logic', problem: 'no-approval' }],
    )
    assert.deepEqual(
      mutate((wf) => dropFromNaGroups(wf, 'logic-scaffold', (c) => c.evidence === 'test.baseline.result')),
      [{ step: 'logic-scaffold', problem: 'dropped-condition' }],
    )
    assert.deepEqual(
      mutate((wf) => dropFromNaGroups(wf, 'review', (c) => c.evidence === 'test.final.result' || c.evidence === 'approval-record')),
      [{ step: 'review', problem: 'no-approval' }, { step: 'review', problem: 'dropped-condition' }],
    )
    assert.deepEqual(
      mutate((wf) => {
        stepOf(wf, 'ui-scaffold').expect = [{ evidence: 'test.unit.result', status: 'passed', from: 'unit-green' }]
      }),
      [{ step: 'ui-scaffold', problem: 'no-branch' }],
    )
  })

  const usNa = { evidence: 'test.unit.applicability', status: 'not-applicable', from: 'specification' }
  const usOk = { evidence: 'approval-record', status: 'granted', from: 'specification' }
  const cond = (evidence, status, from) => ({ evidence, status, from })
  const group = (...conditions) => ({ conditions })

  test('us U10 세 흐름의 전이 조건이 계약과 글자 그대로 같다', () => {
    for (const id of US_THREE) {
      const wf = usFlow(id)
      const [scaffold, design, redStep, logic, green] = US_UNIT_STEPS[id].map((s) => stepOf(wf, s))
      const statuses = ['passed', 'failed', 'errored']
      const base = (status) => cond('test.baseline.result', status, 'baseline')
      assert.deepEqual(scaffold.expect, [cond('contract-diff', 'recorded', 'specification')], id)
      assert.deepEqual(scaffold.expectAnyOf, [...statuses.map((s) => group(base(s))), ...statuses.map((s) => group(base(s), usNa, usOk))], id)

      const before = [
        [design, cond('changed-files', 'recorded', 'logic-scaffold')],
        [redStep, cond('changed-files', 'recorded', design.id)],
        [logic, cond('test.unit.red-proof', 'confirmed', 'unit-red')],
        [green, cond('changed-files', 'recorded', logic.id)],
      ]
      for (const [step, own] of before) {
        assert.equal('expect' in step, false, `${id}/${step.id}`)
        assert.deepEqual(step.expectAnyOf, [group(own), group(usNa, usOk)], `${id}/${step.id}`)
      }

      assert.deepEqual(
        stepOf(wf, 'ui-scaffold').expectAnyOf,
        [
          group(cond('test.unit.result', 'passed', 'unit-green')),
          group(cond('test.unit.result', 'baseline-only', 'unit-green')),
          group(usNa, usOk),
          group(cond('test.ui.applicability', 'not-applicable', 'specification')),
        ],
        id,
      )
      const review = stepOf(wf, 'review').expectAnyOf
      assert.equal(review.length, 6, id)
      assert.deepEqual(
        review.slice(4),
        ['passed', 'baseline-only'].map((s) => group(usNa, usOk, cond('test.final.result', s, 'final-verification'))),
        id,
      )
    }
  })

  test('us U11 승인된 실행의 unit 단계 다섯은 넘어가고 묶음은 처음 할 일이 있는 단계에서 멈춘다', () => {
    const pass = { reason: 'not-applicable', layer: 'unit' }
    for (const id of US_THREE) {
      for (const stepId of US_UNIT_STEPS[id]) {
        assert.deepEqual(brief(id, stepId, APPROVED).passThrough, pass, `${id}/${stepId}`)
      }
    }
    const bundle = (evidence) => {
      const ids = workSteps('change')
      const following = ids.slice(ids.indexOf('logic-scaffold') + 1).map((s) => brief('change', s, evidence))
      return usStepMod.passThroughBundleOf(brief('change', 'logic-scaffold', evidence), following)
    }
    assert.deepEqual(bundle(APPROVED)?.next, { step: 'e2e-design', stop: null })
    const withUi = [CONTRACT, NA('unit'), YES('ui'), NA('integration'), NA('e2e'), OK(), BASE]
    assert.deepEqual(bundle(withUi)?.next, { step: 'ui-scaffold', stop: null })
    assert.match(render(brief('change', 'unit-red', APPROVED)), /unit 계층이 이 변경에 해당 없다고 판정됐다/)
  })

  test('us U11 unit 단계에는 moot가 통하지 않는다', () => {
    const moot = [[{ expectation: { evidence: 'test.unit.red-proof', status: 'moot' }, found: {} }]]
    assert.equal(usStepMod.passThroughOf({ id: 'logic' }, moot), null)
  })

  test('us U12 승인 없는 unit 단계는 할 일을 보이지 않고 적는 법을 보인다', () => {
    const evidence = [CONTRACT, ...SKIPPED, BASE]
    for (const stepId of US_UNIT_STEPS.change) {
      const b = brief('change', stepId, evidence)
      assert.deepEqual(b.unitSkip, { pending: { reason: 'approval', judge: 'specification' } }, stepId)
      assert.deepEqual(usStepMod.bundleRoleOf(b), { role: 'stop', reasons: ['approval'] }, stepId)
      const out = render(b)
      assert.match(out, /\nunit 계층이 해당 없음으로 판정됐다 — 아직 넘어갈 수 없다\n/, stepId)
      assert.match(out, / {2}⚠ 사람의 승인 기록이 없다 — unit 계층의 해당 없음은 approval-record = granted가 있어야 넘어간다 \(ADR-0087\)\n/, stepId)
      assert.match(out, / {4}적는 법 {2}npm run record -- change specification approval-record granted --summary "<누가 언제 승인했나>" --artifact <경로>/, stepId)
      assert.match(out, / {2}이 단계를 수행하지 않고 증거도 남기지 않는다\./, stepId)
      assert.doesNotMatch(out, /\n돌릴 명령|\n이 계층의 규약|\n남겨야 하는 증거/, stepId)
    }
  })

  test('us U12 승인은 있고 기준선이 없으면 entry다', () => {
    const b = brief('change', 'logic-scaffold', [CONTRACT, ...SKIPPED, OK()])
    assert.deepEqual(b.unitSkip, { pending: { reason: 'entry', judge: 'specification' } })
    assert.deepEqual(usStepMod.bundleRoleOf(b), { role: 'stop', reasons: ['entry'] })
    const out = render(b)
    assert.match(out, / {2}⚠ 넘어가기 전에 있어야 하는 기록이 없다 — 아래 「먼저 있어야 하는 것」을 본다\n/)
    assert.doesNotMatch(out, /적는 법 {2}npm run record -- change specification approval-record/)
    const bundled = usStepMod.renderPassThroughBundle({ steps: [], next: { step: 'logic-scaffold', stop: ['entry'] } }, 'change').join('\n')
    assert.match(bundled, /먼저 있어야 하는 기록이 아직 없다 \(ADR-0087\)/)
  })

  const NO_CHECK = [
    '  네 계층(unit · ui · integration · e2e)이 모두 해당 없음으로 판정됐다 — 승인이 있어도 판정으로 갈 수 없다 (ADR-0087)',
    '  바뀐 것을 확인할 계층을 다시 판정하거나, 멈추고 사람에게 알린다',
  ]
  const BLOCK_TITLE = '⚠ 이 흐름으로는 끝까지 갈 수 없다'
  const REFERENCE = /아래는 참고다\. 이 단계를 수행하지 않고 증거도 남기지 않는다\./

  test('us U13 네 계층이 모두 해당 없음이면 모든 단계에 두 줄이 나오고 판정 단계에만 참고 줄이 없다', () => {
    for (const stepId of workSteps('change')) {
      const b = brief('change', stepId, ALL_NA)
      assert.deepEqual(b.noCheck, { judge: 'specification' }, stepId)
      const out = lines(b)
      assert.equal(out.filter((l) => l === BLOCK_TITLE).length, 1, stepId)
      for (const line of NO_CHECK) assert.equal(out.includes(line), true, `${stepId}: ${line}`)
      assert.equal(REFERENCE.test(out.join('\n')), stepId !== 'specification', stepId)
      if (b.passThrough) assert.deepEqual(usStepMod.bundleRoleOf(b), { role: 'stop', reasons: ['blocked'] }, stepId)
    }
    assert.match(render(brief('change', 'specification', ALL_NA)), /\n남겨야 하는 증거\n/)
    assert.match(render(brief('change', 'review', ALL_NA)), /남겨야 하는 증거 {2}\(이 흐름에서는 남기지 않는다 — 위 경고\)/)
  })

  test('us U13 bugfix-light의 unit 해당 없음은 흐름을 옮기라고 한다', () => {
    const b = brief('bugfix-light', 'unit-red', [CONTRACT, NA('unit'), NA('ui'), NA('integration'), YES('e2e'), BASE])
    assert.equal(b.blocked.some((x) => x.evidence === 'test.unit.applicability' && x.step === 'logic-fix'), true)
    const out = render(b)
    assert.match(out, /test\.unit\.applicability 가 not-applicable 로 판정됐는데 logic-fix 단계는 applicable 여야 열린다/)
    assert.match(out, /판정을 굽히지 않는다\. 여기서 멈추고 그 판정으로 끝까지 갈 수 있는 흐름으로 옮긴다 \(ADR-0067 · ADR-0084\)\./)
  })

  const SHORT_TITLE = '⚠ 판정으로 갈 수 없다 — unit 계층을 넘어간 변경인데 확인이 모자란다 (ADR-0087)'

  test('us U14 판정 단계는 모자람을 문제마다 한 줄로 알림 묶음 앞에 낸다', () => {
    const b = brief('change', 'review', [CONTRACT, ...SKIPPED, BASE])
    assert.deepEqual(b.unitShortage, {
      problems: [{ code: 'approval' }, { code: 'no-result', layer: 'e2e' }, { code: 'no-red' }],
      judge: 'specification',
    })
    const out = lines(b)
    const at = out.indexOf(SHORT_TITLE)
    assert.ok(at > 0, '모자람 제목')
    assert.deepEqual(out.slice(at + 1, at + 5), [
      '  · 사람의 승인 기록이 없다 (approval-record = granted · specification 단계)',
      '  · e2e 계층이 해당 없음이 아닌데 통과한 결과가 없다 (test.e2e.result)',
      '  · 해당 있음인 계층 가운데 실패를 먼저 확인한 것이 없다 (test.<계층>.red-proof = confirmed)',
      '  이대로는 review-verdict = passed를 기록 명령이 거절한다',
    ])
    const approval = out.findIndex((l) => l.startsWith('해당 없음 판정의 승인'))
    assert.ok(approval > at, '알림 묶음 앞')
  })

  test('us U14 모자란 것이 없거나 네 계층이 해당 없음이면 모자람 제목이 없다', () => {
    const done = brief('change', 'review', [...APPROVED, red('e2e'), result('e2e')])
    assert.equal('unitShortage' in done, false)
    assert.equal(render(done).includes(SHORT_TITLE), false)
    const none = brief('change', 'review', ALL_NA)
    assert.deepEqual(none.noCheck, { judge: 'specification' })
    assert.equal(render(none).includes(SHORT_TITLE), false)
  })

  test('us U15 E2E 면제가 성립해도 unit의 승인 줄은 남는다', () => {
    const b = brief('change', 'review', [CONTRACT, NA('unit'), NA('ui'), NA('integration'), NA('e2e'), BASE])
    const exempt = {
      ...b.exemption,
      profileFiles: ['.agent-harness/profile.yaml'],
      changes: { files: ['docs/a.md'] },
      head: { topLevel: true, committed: ['.agent-harness/profile.yaml'] },
    }
    const out = render({ ...b, exemption: exempt })
    assert.match(out, /해당 없음 판정의 승인 {2}\(unit · integration 계층\)/)
    assert.match(out, /⚠ 사람의 승인 기록이 없다 — unit · integration 계층의 해당 없음은/)
  })

  test('us U16 unit이 해당 없음이어도 기준선 · 최종 검증은 unit 명령을 돌린다', () => {
    for (const stepId of ['baseline', 'final-verification']) {
      const b = brief('change', stepId, APPROVED)
      const layer = (id) => b.rerun?.find((l) => l.layer === id)
      assert.equal(layer('unit')?.notApplicable, false, stepId)
      assert.equal(layer('ui')?.notApplicable, true, stepId)
      const out = render(b)
      assert.match(out, /unit\s+run-unit/, stepId)
      assert.match(out, /ui\s+해당 없음으로 판정됐다 — 돌리지 않는다/, stepId)
    }
  })

  test('us U17 unit을 넘어간 실행은 앞에 confirmed가 없으면 moot를 지목하지 못한다', () => {
    const changed = rec('changed-files', 'recorded', 'integration-implementation')
    const front = [CONTRACT, NA('unit'), NA('ui'), YES('integration'), YES('e2e'), OK(), BASE, changed]
    const none = brief('change', 'e2e-red', front)
    assert.deepEqual(none.mootCandidates, { candidates: [] })
    assert.match(render(none), /지목할 앞 단계가 없다/)
    const some = brief('change', 'e2e-red', [...front, red('integration')])
    assert.deepEqual(some.mootCandidates?.candidates.map((c) => c.step), ['integration-implementation'])
  })

  const UNIT_PATTERNS = ['src/**/*.test.mjs', 'e2e/shared/*']
  const CROSS_TITLE = '⚠ unit 계층을 해당 없음으로 판정했는데 unit 계층 파일이 바뀌었다'

  test('us U18 unitCrossCheckTarget: unit 해당 없음의 판정 단계만 대상이다', () => {
    const input = { capability: 'review', evidence: [NA('unit')], filePatterns: UNIT_PATTERNS, otherPatterns: ['e2e/**'] }
    assert.deepEqual(usCross.unitCrossCheckTarget(input), { patterns: UNIT_PATTERNS, except: ['e2e/**'] })
    assert.equal(usCross.unitCrossCheckTarget({ ...input, capability: 'documentation' }), null)
    assert.equal(usCross.unitCrossCheckTarget({ ...input, evidence: [NA('unit'), YES('unit')] }), null)
    assert.equal(usCross.unitCrossCheckTarget({ ...input, evidence: [NA('integration')] }), null)
    assert.equal(usCross.unitCrossCheckTarget({ ...input, filePatterns: [] }), null)
    assert.equal(usCross.unitCrossCheckTarget(), null)
  })

  test('us U18 findUnitCrossCheck · renderUnitCrossCheck: 다른 계층 파일을 빼고 두 글자를 낸다', () => {
    const check = {
      patterns: UNIT_PATTERNS,
      except: ['e2e/**'],
      changes: { files: ['src/b/z.test.mjs', 'e2e/shared/a.mjs', 'src/a.test.mjs', 'src/a.test.mjs', 'README.md'] },
    }
    const found = usCross.findUnitCrossCheck(check)
    assert.deepEqual(found, { files: ['src/a.test.mjs', 'src/b/z.test.mjs'] })
    assert.deepEqual(usCross.renderUnitCrossCheck(found), [
      '',
      CROSS_TITLE,
      '    src/a.test.mjs',
      '    src/b/z.test.mjs',
      '  계약 고정 단계의 판정을 다시 본다 — unit 계층의 둘째 질문 (ADR-0073 · ADR-0087)',
    ])
    assert.deepEqual(usCross.renderUnitCrossCheck(usCross.findUnitCrossCheck({ ...check, changes: { error: 'boom\nmore' } })), [
      '',
      '⚠ unit 계층 판정과 변경을 대조하지 못했다 — 작업 트리의 변경을 구하지 못했다: boom',
    ])
    assert.equal(usCross.findUnitCrossCheck({ ...check, changes: { files: ['e2e/shared/a.mjs'] } }), null)
    assert.equal(usCross.findUnitCrossCheck(null), null)
    assert.deepEqual(usCross.renderUnitCrossCheck(null), [])
  })

  test('us U18 판정 안내가 unit 대조를 통합 대조 뒤에 낸다', () => {
    const b = brief('change', 'review', APPROVED)
    assert.deepEqual(b.unitCrossCheck, { patterns: UNIT_PATTERNS, except: ['e2e/**'] })
    const changes = { files: ['src/a.test.mjs', 'it/x.mjs'] }
    const out = lines({ ...b, crossCheck: { patterns: ['it/**'], changes }, unitCrossCheck: { ...b.unitCrossCheck, changes } })
    const integration = out.indexOf('⚠ 통합 계층을 해당 없음으로 판정했는데 통합 계층 파일이 바뀌었다')
    assert.ok(integration > 0)
    assert.equal(out.indexOf(CROSS_TITLE), integration + 4)
  })

  test('us U19 unit 해당 없음의 기록 알림은 계층 이름만 다르다', () => {
    const howTo = 'npm run record -- change specification approval-record granted'
    for (const approval of ['missing', 'granted']) {
      const of = (layer) => usRecord.applicabilityRecordNotice({ kind: `test.${layer}.applicability`, status: 'not-applicable', approval, howTo })
      const expected = of('integration').map((l) => l.replace('integration 계층', 'unit 계층'))
      assert.ok(expected.length > 0)
      assert.deepEqual(of('unit'), expected, approval)
    }
    assert.deepEqual(usRecord.applicabilityRecordNotice({ kind: 'test.unit.applicability', status: 'applicable' }), [])
  })

  test('us U19 네 계층 알림과 unit-skip 거절의 글자', () => {
    assert.deepEqual(usRecord.allSkippedRecordNotice(), [
      '',
      '알림: 네 계층이 모두 해당 없음으로 판정됐다 — 승인이 있어도 판정으로 갈 수 없다 (ADR-0087).',
      '  바뀐 것을 확인할 계층을 다시 판정하거나, 멈추고 사람에게 알린다',
    ])
    assert.equal(
      usRecord.describeRefusal({ problem: 'unit-skip', detail: '까닭' }),
      'unit 계층을 넘어간 변경의 판정을 passed로 적을 수 없다 — 까닭 (ADR-0087)',
    )
  })

  test('us U20 unit 판정이 없는 옛 기록에는 새 키와 글자가 없다', () => {
    const old = [CONTRACT, NA('ui'), NA('integration'), NA('e2e'), OK(), BASE]
    for (const id of US_THREE) {
      for (const stepId of workSteps(id)) {
        const b = brief(id, stepId, old)
        for (const key of ['noCheck', 'unitSkip', 'unitShortage', 'unitCrossCheck']) {
          assert.equal(key in b, false, `${id}/${stepId}: ${key}`)
        }
        assert.doesNotMatch(
          render(b),
          /unit 계층이 해당 없|unit 계층을 해당 없음|unit 계층을 넘어간|네 계층\(unit|unit 계층의 해당 없음/,
          `${id}/${stepId}`,
        )
      }
    }
  })

  const US_SPEC = 'capabilities/specification/agents/spec.md'
  const US_UNIT_PARAGRAPHS = [
    '**unit 계층은 해당 있음이 기본이고, 아래 가운데 하나라도 참이면 해당 있음입니다** (ADR-0087).',
    '1. 입력과 출력이 있는 동작(계산 · 판정 · 변환 · 상태 전이)이 하나라도 바뀌는가.',
    '2. 프로파일이 unit 계층에 배정한 파일(`testing.layers.unit.filePatterns`)이 이 변경이 바꾸는 값 · 동작을 이미 단언하는가.',
    '둘 다 거짓일 때만 해당 없음입니다. 질문마다 어떻게 확인했는지(읽은 파일 · 돌린 검색)를 사유에 적습니다. 「테스트를 쓰기 귀찮다」 · 「작은 변경이다」는 까닭이 아닙니다. 어떤 단언이 실패를 먼저 보일 수 없다는 것도 까닭이 아닙니다 — 그때 unit은 해당 있음입니다.',
    '**unit을 해당 없음으로 판정하면 조건 둘이 붙습니다** (ADR-0087). 사람의 승인이 있어야 하고, 이 승인에는 면제가 없습니다 — `e2eExemptPaths`는 unit에 적용되지 않습니다. 그리고 ui · 통합 · E2E 가운데 적어도 하나가 해당 있음이고 그 계층이 실패를 먼저 확인한 뒤 통과해야 합니다. 넷이 모두 해당 없음이면 승인이 있어도 끝까지 갈 수 없습니다. 판정을 굽히지 않고 반환의 막힌 것 칸에 적습니다. 승인이 필요하면 지어내지 않고 같은 칸에 올립니다.',
    'unit을 해당 없음으로 판정했으면 테스트 계획에 구현을 할 계층을 적습니다. ui · 통합 · E2E 순서로 처음 해당 있음인 계층입니다. 그 계층의 테스트는 구현 전에 실패해야 합니다. 이런 변경이 데이터 레이어도 바꾸면 통합 계층은 해당 있음입니다.',
  ]
  const US_ROLE_SENTENCES = [
    [US_SPEC, '증거로 남기는 것은 넷이고 `required`는 `applicable`로 적습니다 (아래 해당 여부 판정)'],
    [US_SPEC, '동작 변경 작업의 unit은 `not-applicable`로 둘 수 없습니다. unit의 해당 없음은 그런 동작이 하나도 바뀌지 않을 때만입니다.'],
    ...US_UNIT_PARAGRAPHS.map((s) => [US_SPEC, s]),
    ['capabilities/implementation/agents/implementation.md', '앞 계층이 해당 없음이어서 넘어왔으면, 처음 해당 있음인 계층의 변형이 이 변경의 구현을 합니다. 그때도 그 계층의 red 증거가 먼저입니다. 데이터 레이어의 변경은 그것을 쓸 수 있는 변형이 자기 계층의 red 뒤에 합니다. 그 변형이 해당 없음으로 넘어가면 쓰지 않고 멈춰 계약 고정으로 되돌립니다 (ADR-0087).'],
    ['capabilities/test-execution/agents/test-runner.md', 'unit은 해당 없음으로 판정됐어도 돌린다 — 있던 테스트가 깨지지 않았는지 본다 (ADR-0087).'],
    ['capabilities/test-execution/agents/test-runner.md', '(unit · ui · integration · e2e)'],
    ['capabilities/test-execution/agents/test-runner.md', 'unit의 해당 없음에는 사람의 승인이 있어야 하고, 다른 계층이 하나는 확인해야 한다 (ADR-0087).'],
    ['capabilities/review/agents/review.md', '`test.unit.result` 또는 해당 없음 판정(`test.unit.applicability: not-applicable`). 해당 없음이면 넷을 봅니다. 사람의 승인 원본이 unit 계층에 대한 것인가. 사유가 unit 계층의 두 질문에 답하고 둘 다 거짓인가. diff에 입력과 출력이 있는 동작의 변화가 없는가. 해당 있음인 계층의 테스트가 이 변경을 실제로 보는가. 하나라도 아니면 `passed`로 판정하지 않습니다 (ADR-0087).'],
  ]

  test('us U21 역할 문서 넷에 계약의 문장이 있고 이웃 id가 없다', () => {
    const neighbor = /logic-scaffold|test-design|test-execution|bugfix-light|(?<![-\w])baseline(?![-\w])|\b(unit|ui|integration|e2e)-(red|green|design|scaffold|reproduction|implementation)\b/
    for (const [file, sentence] of US_ROLE_SENTENCES) {
      assert.equal(usFold(usText(file)).includes(usFold(sentence)), true, `${file}: ${sentence}`)
      assert.doesNotMatch(sentence, neighbor, file)
    }
    const spec = usFold(usText(US_SPEC))
    assert.equal(spec.indexOf(US_UNIT_PARAGRAPHS[0]) < spec.indexOf('**통합 계층은 아래 가운데'), true)
    assert.equal(spec.includes('`unit`은 해당 여부 증거가 없습니다'), false)
    assert.equal(usText('capabilities/review/agents/review.md').includes('`test.unit.result` — 생략 불가'), false)
  })

  test('us U21 게이트 문서 둘에 계약의 문장이 있다', () => {
    const evidenceGate = usText('workflows/gates/require-test-evidence.md')
    const heading = '## unit을 넘어간 변경 — 다른 계층이 확인해야 한다'
    const at = evidenceGate.indexOf(heading)
    assert.ok(at > 0, '절')
    assert.equal(at < evidenceGate.indexOf('## 대상별 명령'), true)
    const section = usFold(evidenceGate.slice(at, evidenceGate.indexOf('## 대상별 명령')))
    for (const sentence of [
      'unit의 해당 없음은 아래가 모두 참일 때만 통과다 (ADR-0087). 하나라도 빠지면 **차단**이다.',
      '1. 사람의 승인(`approval-record: granted`)이 있다. 면제는 없다 — `e2eExemptPaths`는 unit에 적용되지 않는다.',
      '2. ui · integration · e2e 가운데 하나 이상이 `applicable`이다. 넷이 모두 해당 없음이면 승인이 있어도 차단이다.',
      '3. `not-applicable`이 아닌 계층마다 통과한 결과가 있다. `changed-files`와 `human-check`는 결과가 아니다.',
      '4. `applicable`인 계층 가운데 하나 이상의 `red-proof`가 `confirmed`다. `moot`만으로는 모자란다.',
      '5. 사유가 unit 계층의 두 질문(계약 고정 역할 문서의 해당 여부 판정)에 각각 답하고 둘 다 거짓이다. 사람이 읽어 본다.',
      '1 – 4는 도구가 본다. 판정 단계의 안내가 모자란 것을 말하고 기록 명령이 `review-verdict: passed`를 거절한다. 5와 승인이 unit에 대한 것인지는 판정 역할이 원본을 읽어 본다. `test.unit.applicability` 기록이 없으면 해당 있음이다.',
    ]) {
      assert.equal(section.includes(sentence), true, sentence)
    }
    assert.equal(
      usFold(usText('workflows/gates/require-red-evidence.md')).includes(
        '**unit을 해당 없음으로 넘어갔으면 구현은 처음 해당 있음인 계층에서 시작하고, 그 계층의 `red-proof`가 `confirmed`여야 한다** (ADR-0087). 앞에 구현 단계가 없었으므로 첫 실행부터 통과하면 `moot`의 조건 2가 성립하지 않는다 — `rejected`다. 해당 없음은 `moot`가 아니다.',
      ),
      true,
    )
  })

  test('us U21 바뀌는 tooling 파일에 리뷰 봇 업체 이름이 없다', () => {
    const files = [
      'tooling/briefing/unit-skip.mjs',
      'tooling/briefing/step.mjs',
      'tooling/briefing/record.mjs',
      'tooling/briefing/record-cli.mjs',
      'tooling/briefing/cross-check.mjs',
      'tooling/briefing/step-output.mjs',
      'tooling/validators/layer-applicability.mjs',
      'tooling/validators/validate.mjs',
    ].map((path) => ({ path, text: usText(path) }))
    assert.deepEqual(findVendorNames(files), [])
  })
}

// ---------------------------------------------------------------- 돈 테스트 수를 기준선과 견주기
{
  const { readFileSync: tcRead } = await import('node:fs')
  const tcCount = await import('../briefing/test-count.mjs')
  const { baselineRecordOf } = await import('../briefing/baseline.mjs')
  const tcRecord = await import('../briefing/record.mjs')
  const tcStep = await import('../briefing/step.mjs')
  const { loadCapabilities: tcLoadCapabilities, loadEvidenceVocabulary: tcLoadVocabulary } = await import('../briefing/load.mjs')

  const tcText = (path) => tcRead(new URL(`../../${path}`, import.meta.url), 'utf8')
  const tcFold = (text) => text.replace(/\s+/g, ' ').trim()
  const tcFlow = (id) => parseYaml(tcText(`workflows/${id}.yaml`))

  const TC_STEPS = [
    { id: 'specification', capability: 'specification' },
    { id: 'baseline', capability: 'test-execution', variant: 'baseline', dependsOn: ['specification'] },
    { id: 'logic-scaffold', capability: 'implementation', variant: 'logic-scaffold', dependsOn: ['baseline'] },
    { id: 'final-verification', capability: 'test-execution', variant: 'final', dependsOn: ['logic-scaffold'] },
    {
      id: 'review',
      capability: 'review',
      dependsOn: ['final-verification'],
      expectAnyOf: ['passed', 'failed', 'baseline-only'].map((status) => ({
        conditions: [{ evidence: 'test.final.result', status, from: 'final-verification' }],
      })),
    },
    {
      id: 'after-final',
      capability: 'implementation',
      variant: 'logic',
      dependsOn: ['final-verification'],
      expect: [{ evidence: 'test.final.result', status: 'passed', from: 'final-verification' }],
    },
  ]
  const tcBase = (counts, extra = {}) => ({
    kind: 'test.baseline.result',
    status: 'passed',
    step: 'baseline',
    ...(counts ? { counts } : {}),
    ...extra,
  })
  const tcFinal = (counts, extra = {}) => ({
    kind: 'test.final.result',
    status: 'passed',
    step: 'final-verification',
    ...(counts ? { counts } : {}),
    ...extra,
  })
  const tcScaffold = { kind: 'changed-files', status: 'recorded', step: 'logic-scaffold' }
  const tcCompare = (before, after, evidence = [tcBase(before)], steps = TC_STEPS) =>
    tcCount.compareCounts({ record: tcFinal(after), steps, evidence })
  const tcRow = (place, before, after) => ({ place, before, after })

  const tcZero = (place) => `${place} — 돈 테스트가 0개다. 통과로 끝났어도 확인한 것이 없다`
  const tcDropped = (place, b, a) => `${place} — 돈 테스트가 기준선 ${b}개에서 ${a}개로 줄었다`
  const tcKept = (place, b, a) => `${place} — 돈 테스트가 기준선 ${b}개, 지금 ${a}개다`
  const tcNoBefore = (place, a) => `${place} — 돈 테스트 수를 견주지 못했다: 기준선에 수가 없다 (지금 ${a}개)`
  const tcNoAfter = (place, b) => `${place} — 돈 테스트 수를 견주지 못했다: 이 기록에 수가 없다 (기준선 ${b}개)`
  const tcNeither = (place) => `${place} — 돈 테스트 수를 견주지 못했다: 기준선에도 이 기록에도 수가 없다`
  const tcCannot = (why) => `돈 테스트 수를 견주지 못했다 — ${why}`
  const TC_NONE = '기준선에도 이 기록에도 돈 테스트 수가 없다'
  const TC_BASE_NOTICE = '알림: 기준선에 돈 테스트 수(--count)가 없다 — 최종 검증이 견주지 못한다'
  const warn = (text) => ({ warn: true, text })
  const fine = (text) => ({ warn: false, text })

  // ---- U1
  test('tc U1 parseCount: 자리와 수로 나누고 unknown은 null이다', () => {
    assert.deepEqual(
      ['test.unit 12', 'test.e2e#web 0', 'test.unit unknown', '  test.unit    812  '].map((t) => tcCount.parseCount(t)),
      [
        { place: 'test.unit', count: 12 },
        { place: 'test.e2e#web', count: 0 },
        { place: 'test.unit', count: null },
        { place: 'test.unit', count: 812 },
      ],
    )
    assert.equal(tcCount.FINAL_KIND, 'test.final.result')
  })

  test('tc U1 parseCount: 모양이 틀리면 null이다', () => {
    assert.notEqual(tcCount.parseCount('test.unit 1'), null)
    const bad = ['test.unit 1,204', 'test.unit -1', 'test.unit +1', 'test.unit 007', 'test.unit 1.5', 'test.unit', 'test.unit 1 2', 'test.unit many', 'test.unit# 1', '-bad 1', '', 12, null, undefined, {}]
    assert.deepEqual(bad.map((t) => tcCount.parseCount(t)), bad.map(() => null))
  })

  // ---- U2
  test('tc U2 baselineRecordOf: status를 보지 않고 경계 앞의 마지막 기준선 레코드를 낸다', () => {
    for (const status of ['passed', 'failed', 'errored']) {
      const record = tcBase(undefined, { status })
      assert.deepEqual(baselineRecordOf(TC_STEPS, [record]), { ok: true, step: 'baseline', record }, status)
    }
    const first = tcBase(['test.unit 1'])
    const second = tcBase(['test.unit 2'])
    const third = tcBase(['test.unit 3'])
    const found = baselineRecordOf(TC_STEPS, [first, second, tcScaffold, third])
    assert.equal(found.ok, true)
    assert.equal(found.record, second)
  })

  test('tc U2 baselineRecordOf: 기준선 단계가 없음 · 기록 없음 · 늦음을 가른다', () => {
    const shape = (r) => [r.ok, r.problem]
    assert.deepEqual(shape(baselineRecordOf([{ id: 'specification', capability: 'specification' }], [tcBase()])), [false, 'no-baseline-step'])
    assert.deepEqual(shape(baselineRecordOf(undefined, undefined)), [false, 'no-baseline-step'])
    assert.deepEqual(shape(baselineRecordOf(TC_STEPS, [])), [false, 'missing'])
    assert.deepEqual(shape(baselineRecordOf(TC_STEPS, undefined)), [false, 'missing'])
    assert.deepEqual(shape(baselineRecordOf(TC_STEPS, [tcScaffold, tcBase()])), [false, 'late'])
  })

  // ---- U3
  test('tc U3 compareCounts: 줄음 · 같음 · 늘음을 기준선의 자리 순서, 그다음 이 기록에만 있는 자리 순서로 낸다', () => {
    const before = ['test.e2e#web 14', 'test.unit 12', 'test.integration 5', 'test.ui 3']
    const after = ['test.lint 1', 'test.integration 6', 'test.e2e#app 2', 'test.unit 9', 'test.e2e#web 14']
    assert.deepEqual(tcCompare(before, after), {
      problem: null,
      rows: [
        tcRow('test.e2e#web', 14, 14),
        tcRow('test.unit', 12, 9),
        tcRow('test.integration', 5, 6),
        tcRow('test.ui', 3, null),
        tcRow('test.lint', null, 1),
        tcRow('test.e2e#app', null, 2),
      ],
    })
  })

  test('tc U3 compareCounts: unknown은 null이고 틀린 항목은 무시하며 같은 자리는 나중 것이다', () => {
    const out = tcCompare(
      ['test.unit 3', '모양 틀림', 'test.unit 12', 'test.ui unknown'],
      ['test.unit unknown', 'test.ui 4', 'test.e2e 1,204', 7],
    )
    assert.deepEqual(out, { problem: null, rows: [tcRow('test.unit', 12, null), tcRow('test.ui', null, 4)] })
  })

  test('tc U3 compareCounts: 한쪽에만 읽히는 항목이 있으면 problem이 없다', () => {
    assert.deepEqual(tcCompare(['test.unit 2'], undefined), { problem: null, rows: [tcRow('test.unit', 2, null)] })
    assert.deepEqual(tcCompare(undefined, ['test.unit 2']), { problem: null, rows: [tcRow('test.unit', null, 2)] })
    assert.deepEqual(tcCompare(['test.unit unknown'], undefined), { problem: null, rows: [tcRow('test.unit', null, null)] })
  })

  test('tc U3 compareCounts: 견줄 것이 없는 까닭 넷을 낸다', () => {
    const noStep = [{ id: 'specification', capability: 'specification' }]
    assert.equal(tcCompare([], ['test.unit 1'], [], noStep).problem, '이 흐름에 기준선 단계가 없다')
    assert.equal(tcCompare([], ['test.unit 1'], []).problem, '기준선 기록이 없다')
    assert.equal(tcCompare([], ['test.unit 1'], [tcScaffold, tcBase(['test.unit 2'])]).problem, '기준선이 다음 단계의 기록보다 늦게 적혔다')
    assert.equal(tcCompare(undefined, undefined).problem, TC_NONE)
    assert.equal(tcCompare(['모양 틀림'], 'test.unit 1').problem, TC_NONE)
  })

  test('tc U3 compareCounts: 배열이 아닌 입력에 던지지 않고 입력을 고치지 않는다', () => {
    assert.equal(tcCount.compareCounts({ record: tcFinal(), steps: 'x', evidence: 3 }).problem, '이 흐름에 기준선 단계가 없다')
    assert.equal(tcCount.compareCounts({ record: tcFinal({}), steps: TC_STEPS, evidence: {} }).problem, '기준선 기록이 없다')
    const input = { record: tcFinal(['test.unit 1']), steps: TC_STEPS, evidence: [tcBase(['test.unit 2'])] }
    const copy = structuredClone(input)
    assert.deepEqual(tcCount.compareCounts(input).rows, [tcRow('test.unit', 2, 1)])
    assert.deepEqual(input, copy)
  })

  // ---- U4
  test('tc U4 compareCounts: 기준선의 status는 결과를 바꾸지 않는다', () => {
    for (const status of ['passed', 'failed', 'errored']) {
      assert.deepEqual(
        tcCompare([], ['test.unit 9'], [tcBase(['test.unit 12'], { status })]),
        { problem: null, rows: [tcRow('test.unit', 12, 9)] },
        status,
      )
    }
  })

  // ---- U5
  test('tc U5 countLines: 견줌 글자가 그대로다', () => {
    const rows = [tcRow('a', 12, 9), tcRow('b', 5, 5), tcRow('c', 5, 6), tcRow('d', null, 4), tcRow('e', 3, null), tcRow('f', null, null)]
    assert.deepEqual(tcCount.countLines({ problem: null, rows }), [
      warn(tcDropped('a', 12, 9)),
      fine(tcKept('b', 5, 5)),
      fine(tcKept('c', 5, 6)),
      warn(tcNoBefore('d', 4)),
      warn(tcNoAfter('e', 3)),
      warn(tcNeither('f')),
    ])
  })

  test('tc U5 countLines: 0개면 견줌 줄 다음에 0개 줄이 함께 나온다', () => {
    const rows = [tcRow('a', 12, 0), tcRow('b', null, 0), tcRow('c', 0, 0)]
    assert.deepEqual(tcCount.countLines({ problem: null, rows }), [
      warn(tcDropped('a', 12, 0)),
      warn(tcZero('a')),
      warn(tcNoBefore('b', 0)),
      warn(tcZero('b')),
      fine(tcKept('c', 0, 0)),
      warn(tcZero('c')),
    ])
  })

  test('tc U5 countLines: problem이 있으면 첫 줄 다음에 자리마다 있는 쪽의 수를 낸다', () => {
    const rows = [tcRow('a', null, 3), tcRow('b', null, 0)]
    assert.deepEqual(tcCount.countLines({ problem: '기준선 기록이 없다', rows }), [
      warn(tcCannot('기준선 기록이 없다')),
      warn(tcNoBefore('a', 3)),
      warn(tcNoBefore('b', 0)),
      warn(tcZero('b')),
    ])
    assert.deepEqual(tcCount.countLines(tcCompare([], ['test.unit 0'], [])), [
      warn(tcCannot('기준선 기록이 없다')),
      warn(tcNoBefore('test.unit', 0)),
      warn(tcZero('test.unit')),
    ])
  })

  // ---- U6
  const tcCheck = (record, evidence = [tcBase(['test.unit 12'])]) => tcCount.checkCountRecord({ record, steps: TC_STEPS, evidence })

  test('tc U6 checkCountRecord: 틀린 모양은 항목 순서로 count-malformed다', () => {
    assert.deepEqual(tcCheck(tcFinal(['test.unit 1,204', 'test.unit 12', 'test.ui -1'])).problems, [
      { problem: 'count-malformed', detail: 'test.unit 1,204' },
      { problem: 'count-malformed', detail: 'test.ui -1' },
    ])
  })

  test('tc U6 checkCountRecord: 붙일 수 없는 kind는 counts-not-allowed다', () => {
    for (const kind of ['test.unit.result', 'test.unit.red-proof', 'review-verdict']) {
      const out = tcCheck({ kind, status: 'passed', step: 'logic-scaffold', counts: ['test.unit 1', 'test.unit 2'] })
      assert.deepEqual(out, { problems: [{ problem: 'counts-not-allowed', detail: kind }], notices: [] }, kind)
    }
  })

  test('tc U6 checkCountRecord: 같은 자리에 다른 수를 주면 자리마다 하나의 count-repeated다', () => {
    const counts = ['test.unit 1', 'test.e2e#web 3', 'test.unit 2', 'test.unit unknown', 'test.e2e#web 4', 'bad']
    for (const record of [tcFinal(counts), tcBase(counts)]) {
      assert.deepEqual(tcCheck(record, []).problems, [
        { problem: 'count-malformed', detail: 'bad' },
        { problem: 'count-repeated', detail: 'test.unit' },
        { problem: 'count-repeated', detail: 'test.e2e#web' },
      ])
    }
  })

  test('tc U6 checkCountRecord: 줄었거나 0개거나 모르거나 없는 것은 문제가 아니다', () => {
    for (const counts of [['test.unit 1'], ['test.unit 0'], ['test.unit unknown'], undefined]) {
      for (const record of [tcFinal(counts), tcFinal(counts, { status: 'failed' })]) {
        const out = tcCheck(record)
        assert.deepEqual(out.problems, [], String(counts))
        assert.ok(out.notices.length > 0, `알림만 낸다: ${counts}`)
      }
    }
  })

  // ---- U7
  test('tc U7 checkCountRecord: 기준선에 읽히는 수가 없으면 알린다', () => {
    for (const counts of [undefined, [], 'test.unit 1']) {
      assert.deepEqual(tcCheck(tcBase(counts), []), { problems: [], notices: [TC_BASE_NOTICE] }, String(counts))
    }
    assert.deepEqual(tcCheck(tcBase(['test.unit 3']), []).notices, [])
    assert.deepEqual(tcCheck(tcBase(['test.unit unknown']), []).notices, [])
    assert.deepEqual(tcCheck(tcBase(['모양 틀림']), []).notices, [TC_BASE_NOTICE])
  })

  test('tc U7 checkCountRecord: 기준선의 0개는 status와 상관없이 자리마다 알린다', () => {
    for (const status of ['passed', 'failed', 'errored']) {
      assert.deepEqual(
        tcCheck(tcBase(['test.unit 0', 'test.integration 4', 'test.e2e#web 0'], { status }), []).notices,
        [`알림: ${tcZero('test.unit')}`, `알림: ${tcZero('test.e2e#web')}`],
        status,
      )
    }
  })

  test('tc U7 checkCountRecord: 최종 검증은 warn인 줄만 알린다', () => {
    const evidence = [tcBase(['test.unit 12', 'test.integration 5', 'test.e2e 2'])]
    assert.deepEqual(tcCheck(tcFinal(['test.unit 9', 'test.integration 6']), evidence).notices, [
      `알림: ${tcDropped('test.unit', 12, 9)}`,
      `알림: ${tcNoAfter('test.e2e', 2)}`,
    ])
    assert.deepEqual(tcCheck(tcFinal(['test.unit 0']), [tcBase(['test.unit 0'])]).notices, [`알림: ${tcZero('test.unit')}`])
    assert.deepEqual(tcCheck(tcFinal(['test.unit 1']), []).notices, [
      `알림: ${tcCannot('기준선 기록이 없다')}`,
      `알림: ${tcNoBefore('test.unit', 1)}`,
    ])
    assert.deepEqual(tcCheck(tcFinal(['test.unit 12', 'test.integration 6', 'test.e2e 2']), evidence), { problems: [], notices: [] })
  })

  // ---- U8
  test('tc U8 buildRecord: counts는 빈 값을 남기고 다듬으며 failures 뒤 producedBy 앞이다', () => {
    const record = tcRecord.buildRecord({
      producedBy: 'p',
      counts: [' test.unit 12 ', 'test.unit 12', '', '  ', 3, null, 'test.ui unknown'],
      failures: ['a b'],
      artifact: ['x.txt', 'y.txt'],
      step: 'st',
      status: 'ok',
      kind: 'k.x',
    })
    assert.deepEqual(record.counts, ['test.unit 12', '', 'test.ui unknown'])
    assert.deepEqual(Object.keys(record), ['kind', 'status', 'step', 'artifact', 'artifacts', 'failures', 'counts', 'producedBy'])
    assert.deepEqual(tcRecord.buildRecord({ kind: 'k.x', status: 's', step: 'a', counts: ['', '  '] }).counts, [''])
    for (const counts of [[], 'test.unit 1', undefined, null]) {
      assert.deepEqual(tcRecord.buildRecord({ kind: 'k.x', status: 's', step: 'a', counts }), { kind: 'k.x', status: 's', step: 'a' })
    }
  })

  test('tc U8 renderRecord · appendRecord: counts를 따옴표 친 목록으로 쓰고 왕복한다', () => {
    const record = { kind: 'test.final.result', status: 'passed', step: 'final-verification', counts: ['test.unit 812', 'test.e2e#web 14'] }
    assert.equal(
      tcRecord.renderRecord(record),
      ['- kind: test.final.result', '  status: passed', '  step: final-verification', '  counts:', '    - "test.unit 812"', '    - "test.e2e#web 14"', ''].join('\n'),
    )
    const out = tcRecord.appendRecord('', record, parseYaml)
    assert.equal(typeof out.text, 'string', out.error)
    assert.deepEqual(parseYaml(out.text), [record])
  })

  // ---- U9
  const TC_ARGS = ['change', 'final-verification', 'test.final.result', 'passed']
  test('tc U9 parseRecordArgs: --count를 반복해 받고 건마다 나누며 없는 건에는 키가 없다', () => {
    const r = tcRecord.parseRecordArgs([
      ...TC_ARGS, '--count', 'test.unit 1', '--count', 'test.ui unknown',
      '--and', 'x.y', 'z', '--summary', 's',
      '--and', 'test.baseline.result', 'passed', '--count', 'test.unit 2',
    ])
    assert.deepEqual(r.entries?.map((e) => e.counts), [['test.unit 1', 'test.ui unknown'], undefined, ['test.unit 2']])
    assert.deepEqual(r.entries.map((e) => Object.hasOwn(e, 'counts')), [true, false, true])
  })

  test('tc U9 parseRecordArgs: --count 값이 없으면 missing-value다', () => {
    assert.deepEqual(tcRecord.parseRecordArgs([...TC_ARGS, '--count']), { error: 'missing-value', flag: '--count' })
    assert.deepEqual(tcRecord.parseRecordArgs([...TC_ARGS, '--count', '--summary', 's']), { error: 'missing-value', flag: '--count' })
  })

  test('tc U9 describeRefusal: 거절 글자 셋이 정해져 있다', () => {
    const say = (problem, detail) => tcRecord.describeRefusal({ problem, detail })
    assert.deepEqual(
      [say('count-malformed', 'x'), say('counts-not-allowed', 'review-verdict'), say('count-repeated', 'test.e2e#web')],
      [
        '--count 값의 모양이 틀렸다 — "<명령 키>[#<대상>] <수>", 수를 모르면 unknown (x)',
        '--count는 review-verdict 에 붙일 수 없다 — test.baseline.result · test.final.result에만 붙인다',
        'test.e2e#web 의 --count가 둘 이상이다 — 명령(대상)마다 하나만 준다',
      ],
    )
  })

  // ---- U10 – U13
  const tcCapabilities = tcLoadCapabilities()
  const tcVocabulary = tcLoadVocabulary()
  const TC_PROFILES = [{ id: 'p', kind: 'repository', commands: { 'test.unit': { command: 'node --test u.mjs' } } }]
  const tcBrief = (stepId, evidence, workflow = { id: 'change', steps: TC_STEPS }) => {
    const b = tcStep.buildStepBriefing({
      workflow,
      stepId,
      capabilities: tcCapabilities,
      profiles: TC_PROFILES,
      evidence,
      evidenceVocabulary: tcVocabulary,
    })
    assert.ok(b, `${stepId} 안내가 있다`)
    const text = tcStep.renderStepBriefing({ ...b, profilePaths: ['.agent-harness/profile.yaml'], runId: 'r' })
    return { b, text, lines: text.split('\n') }
  }

  const TC_RERUN_LINE =
    '  · 명령(대상)마다 돈 테스트 수를 --count "<명령 키>[#<대상>] <수>"로 붙인다 — 통과와 실패를 더한 수다. skip · todo는 세지 않고, 러너가 수를 내지 않으면 수 자리에 unknown을 적는다 (ADR-0088)'
  const TC_HEAD = '돈 테스트 수  (기준선과 견준 것)'
  const TC_TAIL = [
    '  · 줄었거나 0개면 까닭이 계약이나 diff로 설명되는지 본다. 설명되지 않으면 판정은 failed다 (ADR-0088)',
    '  · 견주지 못한 명령과 여기 없는 명령은 줄지 않았다는 뜻이 아니다 — 두 원본의 러너 요약을 읽어 직접 견준다',
  ]
  const tcBlock = (lines) => {
    const at = lines.indexOf(TC_HEAD)
    assert.ok(at > 0, '돈 테스트 수 묶음이 있다')
    assert.equal(lines[at - 1], '')
    const end = lines.indexOf('', at)
    return { at, body: lines.slice(at + 1, end === -1 ? lines.length : end) }
  }

  test('tc U10 다시 돌릴 명령: 기준선 · 최종 검증 · 최종 검증을 대신하는 단계에 한 줄이 제자리에 있다', () => {
    for (const [flow, stepId, skip] of [
      ['change', 'baseline', 0],
      ['change', 'final-verification', 0],
      ['bugfix-light', 'unit-green', 2],
    ]) {
      const { lines } = tcBrief(stepId, [], tcFlow(flow))
      const heading = lines.indexOf('다시 돌릴 명령  (계층별)')
      assert.ok(heading >= 0, `${flow}/${stepId}`)
      assert.equal(lines[heading + 1 + skip], TC_RERUN_LINE, `${flow}/${stepId}`)
      assert.match(lines[heading + 2 + skip], /^ {2}unit /, `${flow}/${stepId}`)
      assert.equal(lines.filter((l) => l === TC_RERUN_LINE).length, 1, `${flow}/${stepId}`)
    }
    assert.equal(tcBrief('unit-green', [], tcFlow('change')).text.includes('--count'), false)
  })

  test('tc U11 판정 안내: 묶음의 글자 · 표시 · 꼬리 두 줄이 그대로다', () => {
    const evidence = [tcBase(['test.unit 12', 'test.integration 5']), tcFinal(['test.unit 9', 'test.integration 6'])]
    const { b, lines } = tcBrief('review', evidence)
    assert.deepEqual(b.testCounts, [warn(tcDropped('test.unit', 12, 9)), fine(tcKept('test.integration', 5, 6))])
    assert.deepEqual(tcBlock(lines).body, [
      `  ⚠ ${tcDropped('test.unit', 12, 9)}`,
      `  · ${tcKept('test.integration', 5, 6)}`,
      ...TC_TAIL,
    ])
    const at = tcBlock(lines).at
    assert.ok(lines.findIndex((l) => l.startsWith('  expectAnyOf')) < at)
    assert.ok(lines.findIndex((l) => l.startsWith('남겨야 하는 증거')) > at)
  })

  test('tc U11 판정 안내: 「기준선과 견준 결과」 묶음 바로 뒤에 나온다', () => {
    const failure = 'test.unit assertion a'
    const evidence = [
      tcBase(['test.unit 12'], { status: 'failed', failures: [failure] }),
      tcFinal(['test.unit 12'], { status: 'baseline-only', failures: [failure] }),
    ]
    const { lines } = tcBrief('review', evidence)
    const head = lines.indexOf('기준선과 견준 결과')
    assert.ok(head > 0)
    assert.equal(tcBlock(lines).at, lines.indexOf('', head) + 1)
  })

  test('tc U11 판정 단계가 아니면 꼬리 두 줄이 없고, 최종 결과가 없으면 묶음이 없다', () => {
    const evidence = [tcBase(['test.unit 12']), tcFinal(['test.unit 9'])]
    const other = tcBrief('after-final', evidence)
    assert.deepEqual(tcBlock(other.lines).body, [`  ⚠ ${tcDropped('test.unit', 12, 9)}`])

    for (const evidenceWithout of [[tcBase(['test.unit 12'])], undefined]) {
      const none = tcBrief('review', evidenceWithout)
      assert.equal('testCounts' in none.b, false)
      assert.equal(none.lines.includes(TC_HEAD), false)
    }
    assert.ok(tcBrief('review', evidence).lines.includes(TC_HEAD))
  })

  test('tc U12 실제 change와 bugfix-light의 review 안내가 같은 수를 견준다', () => {
    const flows = [
      ['change', 'unit-green', 'final-verification'],
      ['bugfix-light', 'unit-green', 'unit-green'],
    ]
    for (const [flow, unitStep, finalStep] of flows) {
      const evidence = [
        tcBase(['test.unit 12']),
        { kind: 'test.unit.result', status: 'passed', step: unitStep },
        tcFinal(['test.unit 9'], { step: finalStep }),
      ]
      const { b, lines } = tcBrief('review', evidence, tcFlow(flow))
      assert.deepEqual(b.testCounts, [warn(tcDropped('test.unit', 12, 9))], flow)
      assert.deepEqual(tcBlock(lines).body, [`  ⚠ ${tcDropped('test.unit', 12, 9)}`, ...TC_TAIL], flow)
    }
  })

  test('tc U13 counts가 없는 옛 기록은 「견주지 못했다」 한 줄이고 전이 조건은 그대로 성립한다', () => {
    const { b, lines } = tcBrief('review', [tcBase(), tcFinal()])
    assert.deepEqual(b.testCounts, [warn(tcCannot(TC_NONE))])
    assert.deepEqual(tcBlock(lines).body, [`  ⚠ ${tcCannot(TC_NONE)}`, ...TC_TAIL])
    assert.equal(lines.some((l) => /줄었다|지금 \d+개다/.test(l)), false)
    assert.ok(lines.includes('  expectAnyOf  아래 묶음 중 하나가 성립하면 된다 — 성립했다'))

    const noBaseline = tcBrief('review', [tcFinal()])
    assert.deepEqual(noBaseline.b.testCounts, [warn(tcCannot('기준선 기록이 없다'))])
  })

  // ---- U14
  const TC_RUNNER = 'capabilities/test-execution/agents/test-runner.md'
  const TC_REVIEW = 'capabilities/review/agents/review.md'
  const TC_GATE = 'workflows/gates/require-test-evidence.md'
  const TC_RUNNER_ITEM =
    '- 명령마다(대상별 명령이면 대상마다) 실제로 돈 테스트 수를 원본 출력의 러너 요약에서 옮겨 적습니다. 기록 명령의 `--count "<명령 키>[#<대상>] <수>"`를 명령마다 한 번씩 붙이고, 반환의 증거에도 같은 글자를 적습니다. 수는 통과와 실패를 더한 것입니다. skip · todo처럼 돌지 않은 테스트와 취소된 테스트는 세지 않습니다. 파일 수가 아니라 테스트 수이고, 요약이 여럿이면 더합니다. 러너가 수를 내지 않거나 명령이 돌지 못했으면 짐작하지 않고 수 자리에 `unknown`을 적습니다. lint에는 붙이지 않습니다 (ADR-0088).'
  const TC_BASE_ITEM = '- 돈 테스트 수를 3.1절과 똑같이 명령마다 붙입니다. 수가 없으면 최종 검증이 견주지 못합니다 (ADR-0088).'
  const TC_REVIEW_ITEM =
    '- 이 단계의 안내가 「돈 테스트 수」를 보입니다. 기준선보다 줄었거나 0개면 까닭이 계약이나 diff로 설명되는지 확인하고, 설명되지 않으면 `passed`로 판정하지 않습니다. 설명되면 그 까닭을 판정에 적습니다. 「견주지 못했다」와 묶음에 없는 명령은 줄지 않았다는 뜻이 아닙니다 — 기준선과 최종 검증의 원본에서 러너 요약을 읽어 직접 견줍니다. 기준선에서 돈 명령이 최종 검증에서 돌지 않았으면 줄어든 것으로 봅니다. 읽어도 알 수 없으면 견주지 못했다고 후속 항목으로 싣습니다 (ADR-0088).'
  const TC_GATE_TEXT =
    '최종 검증에서 돈 테스트 수가 기준선보다 적거나 0개면 판정 역할이 까닭을 확인한다. 계약이나 diff로 설명되지 않으면 `passed`로 판정하지 않는다. 수를 견주지 못한 것은 줄지 않았다는 뜻이 아니다. 기록 명령은 알리기만 한다 — 거절하지 않고 사람의 승인도 요구하지 않는다 (ADR-0088).'
  const tcHas = (file, sequence) => assert.equal(tcFold(tcText(file)).includes(tcFold(sequence)), true, `${file}: ${sequence.slice(0, 50)}`)

  test('tc U14 test-runner.md: 3.1절의 lint 항목 바로 뒤와 3.3절 목록 끝에 문장이 있다', () => {
    tcHas(TC_RUNNER, `되돌릴 곳은 실패한 파일을 쓴 단계라고 반환에 적습니다 (ADR-0086). ${TC_RUNNER_ITEM}`)
    tcHas(TC_RUNNER, `늦으면 기록 명령이 거절합니다. ${TC_BASE_ITEM} ## 4. 해당 없음`)
    const doc = tcFold(tcText(TC_RUNNER))
    assert.ok(doc.indexOf(tcFold(TC_RUNNER_ITEM)) < doc.indexOf('## 3.2 '))
  })

  test('tc U14 review.md: baseline-only 항목과 test.ui.result 항목 사이에 문장이 있다', () => {
    tcHas(TC_REVIEW, `기준선의 실패를 후속 항목으로 싣습니다 (ADR-0085). ${TC_REVIEW_ITEM} - \`test.ui.result\``)
  })

  test('tc U14 게이트 문서: lint 문단 바로 뒤에 문단이 있다', () => {
    tcHas(TC_GATE, `\`passed\`여도 **차단**이다 (ADR-0086). ${TC_GATE_TEXT}`)
  })

  test('tc U14 새 문장에 이웃 capability id와 단계 id가 없다', () => {
    for (const sentence of [TC_RUNNER_ITEM, TC_BASE_ITEM, TC_REVIEW_ITEM, TC_GATE_TEXT]) {
      assert.doesNotMatch(
        sentence,
        /logic-scaffold|test-design|test-execution|bugfix-light|(?<![-\w])baseline(?![-\w])|\b(unit|ui|integration|e2e)-(red|green|design|scaffold|reproduction|implementation)\b|`implementation`|`specification`/,
      )
    }
  })

  test('tc U14 바뀐 tooling 파일에 리뷰 봇 업체 이름이 없고 새 모듈에 이력 · 번호 주석이 없다', () => {
    const files = ['test-count', 'baseline', 'record', 'record-cli', 'step'].map((name) => {
      const path = `tooling/briefing/${name}.mjs`
      return { path, text: tcText(path) }
    })
    assert.deepEqual(findVendorNames(files), [])
    assert.doesNotMatch(files[0].text, /ADR-\d|#\d+/)
  })
}

// ---------------------------------------------------------------- 해당 없음인 통합 계층의 회귀 확인
{
  const { readFileSync } = await import('node:fs')
  const { loadCapabilities } = await import('../briefing/load.mjs')
  const riText = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8')
  const riFold = (text) => text.replace(/\s+/g, ' ')
  const riFlow = (id) => parseYaml(riText(`workflows/${id}.yaml`))
  const riCapabilities = loadCapabilities()
  const RI_LINE = '해당 없음으로 판정됐어도 돌린다 — 있던 테스트가 깨지지 않았는지 본다. 기준선부터 환경이 없어 돌지 못하면 수 자리에 unknown을 적는다 (ADR-0089)'
  const riProfile = (commands) => [{ id: 'p', kind: 'repository', commands }]
  const RI_COMMANDS = { 'test.unit': { command: 'run-unit' }, 'test.ui': { command: 'run-ui' }, 'test.integration': { command: 'run-int' }, 'test.e2e': { command: 'run-e2e' } }
  const riVerdicts = (status) =>
    ['ui', 'integration', 'e2e'].map((layer) => ({ kind: `test.${layer}.applicability`, status, step: 'specification', workflow: 'x' }))
  const riBrief = (flow, stepId, commands = RI_COMMANDS, status = 'not-applicable') =>
    buildStepBriefing({ workflow: riFlow(flow), stepId, capabilities: riCapabilities, profiles: riProfile(commands), evidence: riVerdicts(status) })
  const RI_STEPS = [['change', 'baseline'], ['change', 'final-verification'], ['bugfix', 'final-verification'], ['bugfix-light', 'baseline'], ['bugfix-light', 'unit-green']]

  test('ri 통합이 해당 없음이어도 기준선과 판정 전 마지막 실행은 통합 명령을 돌리고, ui와 e2e는 돌리지 않는다', () => {
    for (const [flow, stepId] of RI_STEPS) {
      const label = `${flow} ${stepId}`
      const b = riBrief(flow, stepId)
      const layer = (id) => b.rerun.find((l) => l.layer === id)
      assert.equal(layer('integration').notApplicable, false, label)
      assert.equal(layer('integration').regressionOnly, true, label)
      assert.equal(layer('ui').notApplicable, true, label)
      assert.equal(layer('e2e').notApplicable, true, label)
      const out = renderStepBriefing(b)
      assert.match(out, /integration\s+run-int/, label)
      assert.equal(out.split(RI_LINE).length, 2, label)
      assert.doesNotMatch(out, /run-ui|run-e2e/, label)
      assert.doesNotMatch(out, /위 대상을 전부 돌린다/, label)
    }
  })

  test('ri 대상별 명령만 있는 통합 계층도 돌린다', () => {
    const b = riBrief('change', 'baseline', { 'test.unit': { command: 'run-unit' }, 'test.integration': { targets: { web: { command: 'run-web' } } } })
    const layer = b.rerun.find((l) => l.layer === 'integration')
    assert.equal(layer.notApplicable, false)
    const out = renderStepBriefing(b)
    assert.match(out, /web: run-web/)
    assert.match(out, /대상별 명령이면 위 대상을 전부 돌린다 — 계획에 적힌 대상이 없어도 된다/)
  })

  test('ri 통합 명령이 없는 저장소의 안내는 그대로다', () => {
    const b = riBrief('change', 'final-verification', { 'test.unit': { command: 'run-unit' } })
    const layer = b.rerun.find((l) => l.layer === 'integration')
    assert.equal(layer.notApplicable, true)
    assert.equal('regressionOnly' in layer, false)
    const out = renderStepBriefing(b)
    assert.match(out, /integration\s+해당 없음으로 판정됐다 — 돌리지 않는다/)
    assert.equal(out.includes(RI_LINE), false)
  })

  test('ri 통합이 해당 있음이면 표시가 붙지 않는다', () => {
    const b = riBrief('change', 'final-verification', RI_COMMANDS, 'applicable')
    const layer = b.rerun.find((l) => l.layer === 'integration')
    assert.equal(layer.notApplicable, false)
    assert.equal('regressionOnly' in layer, false)
    assert.equal(renderStepBriefing(b).includes(RI_LINE), false)
  })

  test('ri 역할 문서와 게이트 문서가 해당 없음인 통합 계층을 돌리는 규칙을 적는다', () => {
    for (const [path, sentence] of [
      ['capabilities/test-execution/agents/test-runner.md', '해당 없음으로 판정된 통합 계층도 프로파일에 명령이 있으면 돌린다 — 새 테스트는 쓰지 않고, 있던 테스트가 깨지지 않았는지만 본다 (ADR-0089).'],
      ['capabilities/test-execution/agents/test-runner.md', '- 해당 없음인 통합 계층의 명령이 기준선에서 환경이 없어(서버 · 데이터베이스 · 기기) 돌지 못했으면, 그 명령 때문에 결과를 `errored`로 적지 않습니다. 수 자리에 `unknown`을 적고 원본을 함께 주고 요약에 까닭을 적습니다. 최종 검증에서도 같은 까닭이면 똑같이 합니다. 기준선에서는 돌았는데 최종 검증에서 돌지 못했으면 `errored`입니다 (ADR-0089).'],
      ['capabilities/test-execution/agents/test-runner.md', '- 해당 없음인 통합 계층에서 기준선에 없던 실패가 나오면 `failed`로 남깁니다. 되돌릴 곳은 구현이 아니라 계약 고정이라고 반환에 적습니다 — 해당 없음 판정이 틀렸다는 신호입니다 (ADR-0089).'],
      ['capabilities/test-execution/agents/test-runner.md', '해당 없음인데도 돌리는 계층(unit · 통합)은 예외다 — 계획에 대상이 없어도 되돌리지 않고 프로파일의 대상을 전부 돌린다 (ADR-0089).'],
      ['workflows/gates/require-test-evidence.md', '해당 없음인데도 돌리는 계층(unit · 통합)은 계획에 대상을 적지 않는다. 프로파일의 대상을 전부 돌리고, 하나라도 결과가 없으면 **차단**이다 (ADR-0089).'],
      ['capabilities/specification/agents/spec.md', '해당 없음인 계층에는 적지 않습니다 — unit과 통합은 실행 계층이 프로파일의 대상을 전부 돌리고, ui와 E2E는 돌리지 않습니다 (ADR-0089).'],
      ['capabilities/review/agents/review.md', '- 해당 없음인 통합 계층도 프로파일에 명령이 있으면 기준선과 최종 검증이 돌립니다. `test.final.result`의 원본에 그 명령이 없으면 **판정하지 않고 그 증거를 남긴 단계(전이 조건의 `from`)로 되돌립니다.** 대상별 명령이면 프로파일의 대상이 전부 있어야 합니다. 두 원본이 모두 환경이 없어 돌지 못했다고 하면 막지 않고 후속 항목으로 싣습니다 (ADR-0089).'],
      ['workflows/gates/require-test-evidence.md', '해당 없음으로 판정된 통합 계층도 프로파일에 명령이 있으면 기준선과 최종 검증이 함께 돌린다. 그 원본이 빠진 `test.final.result`는 `passed`여도 **차단**이다. 기준선에 없던 실패는 해당 없음 판정이 틀렸다는 신호이므로 계약 고정 단계로 되돌린다. 기준선부터 환경이 없어 돌지 못했으면 수가 `unknown`이고, 차단하지 않고 후속 항목으로 싣는다. E2E와 ui 계층은 해당 없음이면 돌리지 않는다 (ADR-0089).'],
    ]) {
      assert.equal(riFold(riText(path)).includes(sentence), true, `${path}: ${sentence.slice(0, 40)}`)
    }
  })
}
