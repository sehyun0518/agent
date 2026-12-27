#!/usr/bin/env node
// `npm run record -- <workflow> <step> <kind> <status> [--and <kind> <status> ...]` — 증거 레코드를 적는다.

import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { dirname, relative, resolve, sep } from 'node:path'
import { parse as parseYaml } from 'yaml'
import {
  knownStepIds,
  insertedStep,
  externalConditions,
  approvalNoticeOf,
  applicabilityJudgeStep,
  recordSelectors,
  flowRequestedEvidence,
} from './step.mjs'
import { nextGuidanceLines } from './step-output.mjs'
import { TREE_KINDS, workingTreeSha, workingTreeChanges, headFacts } from './tree.mjs'
import { exemptionTarget, findExemption } from './exemption.mjs'
import { readEvidenceRecords } from './evidence.mjs'
import { checkBaselineRecord } from './baseline.mjs'
import { checkCountRecord } from './test-count.mjs'
import { allLayersSkippedBy, unitEscapeJudge, unitSkipProblems, unitSkipProblemText } from './unit-skip.mjs'
import {
  applicabilityRecordNotice,
  allSkippedRecordNotice,
  buildRecord,
  checkRecord,
  checkArtifactValues,
  undeclaredKind,
  insertedStepNotice,
  appendRecords,
  parseRecordArgs,
  batchWrittenLines,
  batchDryRunLines,
  batchRefusalLines,
  renderRecord,
  describeRefusal,
  declaredOnRefusal,
} from './record.mjs'
import {
  readYaml,
  loadCapabilities,
  loadProfiles,
  workflowIds,
  workflowPath,
  loadEvidenceVocabulary,
  evidenceRoot,
  resolveRun,
  evidencePath,
  profileArgs,
} from './load.mjs'

const USAGE =
  '사용법: npm run record -- <workflow> <step> <kind> <status> [--summary "<한 줄>"] [--artifact <경로>]... [--produced-by <capability[#variant]>]\n' +
  '        [--and <kind> <status> [--summary "<한 줄>"] [--artifact <경로>]... [--produced-by <capability[#variant]>]]...\n' +
  '        [--profile <경로>] [--run <runId>] [--dry-run] [--next]'

const NOTICE_KINDS = ['test.unit.applicability', 'test.integration.applicability', 'test.e2e.applicability']
const LAYER_KINDS = ['unit', 'ui', 'integration', 'e2e'].map((layer) => `test.${layer}.applicability`)

const args = process.argv.slice(2)
const { paths: profilePaths, used } = profileArgs(args)

const parsed = parseRecordArgs(args, used)
if (parsed.error === 'missing-value') {
  console.error(`${parsed.flag} 뒤에 값이 없다.`)
  process.exit(2)
}
if (parsed.error === 'unknown-flag') {
  console.error(`모르는 옵션: ${parsed.flag}\n${USAGE}`)
  process.exit(2)
}
if (parsed.error) {
  console.error(USAGE)
  console.error(`워크플로: ${workflowIds().join(' · ')}`)
  process.exit(2)
}
const { workflowId, stepId, entries, dryRun } = parsed
const wantNext = parsed.next === true

const path = workflowPath(workflowId)
if (!path) {
  console.error(`워크플로 '${workflowId}'가 없다. 있는 것: ${workflowIds().join(' · ')}`)
  process.exit(2)
}

const workflow = readYaml(path)
const profiles = loadProfiles(profilePaths)
const known = knownStepIds(workflow, profiles)
if (!known.includes(stepId)) {
  console.error(`'${workflowId}'에 단계 '${stepId}'가 없다.\n`)
  console.error(`단계 ${known.length}개:`)
  console.error(known.map((id) => `  ${id}`).join('\n'))
  process.exit(2)
}

// 이 단계가 남긴다고 선언한 증거 — 워크플로의 단계면 capability에서, 팩이 끼운 단계면 팩 목록에서 온다.
const step = (workflow?.steps ?? []).find((s) => s?.id === stepId)
const capabilities = loadCapabilities()
const capability = step ? capabilities.get(step.capability) : null
const variant = capability?.variants?.[step?.variant]
const inserted = step ? null : insertedStep(workflow, stepId, profiles)
const ownDeclared = step ? (variant?.evidence ?? capability?.evidence ?? []) : (inserted?.evidence ?? [])
const declaredKinds = ownDeclared.map((e) => e?.kind)
// 뒤 단계의 전이 조건이 이 단계에서 찾는 증거는 이 흐름이 요구하는 선언으로 센다.
const flowRequested = step ? flowRequestedEvidence(workflow.steps, stepId, declaredKinds) : []
const declared = [
  ...ownDeclared,
  ...flowRequested.map(({ kind }) => ({ kind, required: true, artifactRequired: true })),
]
// 끼워 넣은 단계의 네임스페이스 토큰도 알림에서는 선언으로 센다.
const expected = [...declared, ...(inserted?.produces ?? []).map((kind) => ({ kind }))]

const base = evidenceRoot(profilePaths)
// 어느 트리의 것인지 적어야 하는 증거는 도구가 직접 구해 적는다 (ADR-0064).
const treeResult = entries.some((e) => TREE_KINDS.includes(e.kind)) ? workingTreeSha(base) : null

const items = entries.map((entry) => {
  // 흐름 밖에서 오는 증거에는 역할 이름을 찍지 않는다 (ADR-0050). 끼운 단계는 그 단계를 도는 실행자가 만든 것이다.
  const external = externalConditions(step, declaredKinds).some((e) => e.evidence === entry.kind)
  const producer = external
    ? undefined
    : step?.capability
    ? `${step.capability}${step.variant ? `#${step.variant}` : ''}`
    : (inserted?.runner ?? undefined)
  const record = buildRecord({
    kind: entry.kind,
    status: entry.status,
    step: stepId,
    workflow: workflowId,
    summary: entry.summary,
    tree: TREE_KINDS.includes(entry.kind) ? treeResult?.tree : undefined,
    artifact: entry.artifacts.length > 1 ? entry.artifacts : entry.artifacts[0],
    failures: entry.failures,
    counts: entry.counts,
    producedBy: entry.producedBy ?? producer,
  })
  return { entry, record, external }
})
const records = items.map((item) => item.record)

const evidenceVocabulary = loadEvidenceVocabulary()
const checked = items.map(({ entry, record }, i) => ({
  index: i + 1,
  kind: entry.kind,
  status: entry.status,
  problems: [
    ...checkArtifactValues(entry.artifacts),
    ...checkRecord(record, { evidenceVocabulary, stepIds: known, declared }),
  ],
}))
const refused = checked.filter((c) => c.problems.length > 0)
if (refused.length > 0) {
  const problems = refused.flatMap((c) => c.problems)
  if (items.length === 1) {
    console.error('적지 않았다.')
    for (const problem of problems) console.error(`  ${describeRefusal(problem)}`)
  } else {
    for (const line of batchRefusalLines({ total: items.length, refused })) console.error(line)
  }
  for (const line of declaredOnRefusal({ problems, stepId, declared, evidenceVocabulary })) console.error(line)
  process.exit(1)
}

const run = resolveRun(parsed.run, base)
if (run.ambiguous) {
  console.error('흐름이 여럿이다. --run으로 고른다:')
  console.error(run.ambiguous.map((r) => `  ${r}`).join('\n'))
  process.exit(2)
}
if (!run.runId) {
  console.error('흐름이 없다. 새로 시작하면 --run <runId>로 이름을 준다 (ADR-0033).')
  process.exit(2)
}
// runId가 경로로 쓰인다. 구분자가 들면 runs/ 밖에 적는다.
if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(run.runId)) {
  console.error(`runId '${run.runId}'에 쓸 수 없는 글자가 있다 — 영문 · 숫자 · . _ - 만 쓴다.`)
  process.exit(2)
}

const file = evidencePath(base, run.runId)
const shown = relative(base, file)
/** 읽기 · 쓰기가 막히면 스택 대신 무엇이 안 됐는지 말하고 끝낸다. */
const orRefuse = (what, action) => {
  try {
    return action()
  } catch (error) {
    console.error(`적지 않았다 — ${shown}을 ${what} 못했다`)
    console.error(`  ${error.message}`)
    process.exit(1)
  }
}
const current = existsSync(file) ? orRefuse('읽지', () => readFileSync(file, 'utf8')) : null
const result = appendRecords(current, records, parseYaml)
if (result.error) {
  console.error(`적지 않았다 — ${shown}`)
  console.error(`  ${describeRefusal(result)}`)
  process.exit(1)
}

const currentEvidence = current === null ? [] : readEvidenceRecords(parseYaml(current)).records
const baselineChecks = records.map((record, i) => ({
  index: i + 1,
  kind: items[i].entry.kind,
  status: items[i].entry.status,
  ...checkBaselineRecord({ record, steps: workflow?.steps ?? [], evidence: currentEvidence }),
}))
const countChecks = records.map((record) =>
  checkCountRecord({ record, steps: workflow?.steps ?? [], evidence: currentEvidence }),
)
// unit을 넘어간 변경은 다른 계층의 확인이 모자라면 passed 판정을 적지 않는다 (ADR-0087).
// 이번 묶음에서 함께 적는 증거까지 센다.
const isPassedVerdict = (record) => record.kind === 'review-verdict' && record.status === 'passed'
const evidenceAfter = () => readEvidenceRecords(parseYaml(result.text)).records
const unitProblems =
  step?.capability === 'review' && records.some(isPassedVerdict)
    ? (unitSkipProblems({ steps: workflow?.steps, evidence: evidenceAfter() }) ?? [])
    : []
const unitRefusals = unitProblems.map((problem) => ({
  problem: 'unit-skip',
  detail: unitSkipProblemText(problem, unitEscapeJudge(workflow?.steps)),
}))
const refusedAgainstEvidence = baselineChecks
  .map((c, i) => ({
    index: c.index,
    kind: c.kind,
    status: c.status,
    problems: [...c.problems, ...countChecks[i].problems, ...(isPassedVerdict(records[i]) ? unitRefusals : [])],
  }))
  .filter((c) => c.problems.length > 0)
if (refusedAgainstEvidence.length > 0) {
  if (items.length === 1) {
    console.error('적지 않았다.')
    for (const problem of refusedAgainstEvidence[0].problems) console.error(`  ${describeRefusal(problem)}`)
  } else {
    for (const line of batchRefusalLines({ total: items.length, refused: refusedAgainstEvidence })) console.error(line)
  }
  process.exit(1)
}
const baselineNotices = baselineChecks.flatMap((c) => c.notices)
const countNotices = countChecks.flatMap((c) => c.notices)

if (dryRun) {
  const lines =
    records.length === 1
      ? [`적지 않았다 (--dry-run). ${shown}에 이렇게 덧붙는다:\n`, renderRecord(records[0]).trimEnd()]
      : batchDryRunLines({ shown, records })
  for (const line of lines) console.log(line)
} else {
  orRefuse('쓰지', () => {
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, result.text)
  })
  const lines =
    records.length === 1
      ? [`적었다 — ${shown}  (${result.count}번째)`, renderRecord(records[0]).trimEnd()]
      : batchWrittenLines({ shown, records, count: result.count })
  for (const line of lines) console.log(line)
}

if (treeResult?.error) {
  console.log(`\n알림: 트리를 구하지 못해 tree 없이 적었다 — ${treeResult.error}`)
  console.log('  어느 트리의 결과인지 대조할 수 없다. 판정 전에 사람이 확인한다 (ADR-0043).')
}

for (const { entry, record, external } of items) {
  const stray = external ? null : undeclaredKind(record, expected)
  if (external) {
    console.log(`\n알림: ${entry.kind} 는 흐름 밖에서 오는 증거다 — ${stepId} 단계의 전이 조건이 본다.`)
    if (!entry.producedBy) console.log('  누가 남겼는지 적지 않았다. --produced-by로 적는다 (예: user · rollout#verify).')
  }
  if (stray) {
    console.log(`\n알림: ${stray.kind} 는 ${stepId} 단계가 남긴다고 선언한 증거가 아니다.`)
    console.log(`  선언된 것: ${stray.declared.join(' · ')}`)
  }
}
for (const line of [...baselineNotices, ...countNotices]) console.log(`\n${line}`)
const notice = insertedStepNotice(stepId, inserted)
if (notice !== null) {
  console.log(`\n${notice}`)
}

const judgeStep = applicabilityJudgeStep(workflow?.steps, capabilities)
for (const { entry } of items) {
  const { kind, status } = entry
  // 판정을 남기는 단계가 따로 있는 흐름에서 다른 단계가 적은 판정은 전이 조건이 보지 않는다.
  if (!(NOTICE_KINDS.includes(kind) && status === 'not-applicable' && (judgeStep == null || judgeStep === stepId))) continue
  const evidence = evidenceAfter()
  const approvalNotice = approvalNoticeOf({ declaredKinds: [kind], evidence })
  if (approvalNotice === null) continue
  const approval = approvalNotice.approval
  const judge = judgeStep ?? stepId
  const howTo =
    `npm run record -- ${workflowId} ${judge} approval-record granted --summary "<누가 언제 승인했나>" --artifact <경로>` +
    recordSelectors({ profilePaths, runId: run.runId })
  const target = kind === 'test.e2e.applicability' ? exemptionTarget({ profiles, evidence }) : null
  let finding = null
  if (target) {
    const profileFiles = profilePaths.map((p) => relative(base, resolve(p)).split(sep).join('/'))
    finding = findExemption({
      ...target,
      profileFiles,
      changes: workingTreeChanges(base),
      head: headFacts(base, profileFiles),
    })
  }
  for (const line of applicabilityRecordNotice({ kind, status, approval, howTo, finding })) console.log(line)
}

// 이번에 적은 해당 없음으로 네 계층이 모두 빠지면 한 번 알린다 (ADR-0087).
const skippedALayer = entries.some((e) => LAYER_KINDS.includes(e.kind) && e.status === 'not-applicable')
if (skippedALayer && allLayersSkippedBy({ steps: workflow?.steps, evidence: evidenceAfter() })) {
  for (const line of allSkippedRecordNotice()) console.log(line)
}

if (wantNext && !dryRun) {
  try {
    const lines = nextGuidanceLines({
      workflowId,
      stepId,
      profilePaths,
      runId: run.runId,
      initCwd: process.env.INIT_CWD || process.cwd(),
    })
    for (const line of lines) console.log(line)
  } catch (error) {
    console.log(`\n다음 단계 안내를 내지 못했다 — ${String(error?.message ?? error).split('\n')[0]}. npm run step으로 연다`)
  }
}
