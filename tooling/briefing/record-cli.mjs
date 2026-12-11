#!/usr/bin/env node
// `npm run record -- <workflow> <step> <kind> <status>` — 증거 레코드 한 건을 적는다.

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
} from './step.mjs'
import { TREE_KINDS, workingTreeSha, workingTreeChanges, headFacts } from './tree.mjs'
import { exemptionTarget, findExemption } from './exemption.mjs'
import { readEvidenceRecords } from './evidence.mjs'
import {
  applicabilityRecordNotice,
  buildRecord,
  checkRecord,
  checkArtifactValues,
  undeclaredKind,
  insertedStepNotice,
  appendRecord,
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
  '사용법: npm run record -- <workflow> <step> <kind> <status> [--summary "<한 줄>"] [--artifact <경로>]...\n' +
  '        [--produced-by <capability[#variant]>] [--profile <경로>] [--run <runId>] [--dry-run]'

const NOTICE_KINDS = ['test.integration.applicability', 'test.e2e.applicability']

const args = process.argv.slice(2)
const { paths: profilePaths, used } = profileArgs(args)

const VALUE_FLAGS = ['--summary', '--artifact', '--produced-by', '--run']
const flags = {}
const artifactValues = []
for (let i = 0; i < args.length; i += 1) {
  if (used.has(i) || !VALUE_FLAGS.includes(args[i])) continue
  const value = args[i + 1]
  if (value === undefined || value.startsWith('--')) {
    console.error(`${args[i]} 뒤에 값이 없다.`)
    process.exit(2)
  }
  if (args[i] === '--artifact') artifactValues.push(value)
  else flags[args[i]] = value
  used.add(i).add(i + 1)
  i += 1
}
const dryRun = args.includes('--dry-run')
args.forEach((arg, i) => arg === '--dry-run' && used.add(i))

const rest = args.filter((_, i) => !used.has(i))
const unknownFlag = rest.find((arg) => arg.startsWith('--'))
if (unknownFlag) {
  console.error(`모르는 옵션: ${unknownFlag}\n${USAGE}`)
  process.exit(2)
}
const [workflowId, stepId, kind, status] = rest
if (!workflowId || !stepId || !kind || !status || rest.length > 4) {
  console.error(USAGE)
  console.error(`워크플로: ${workflowIds().join(' · ')}`)
  process.exit(2)
}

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
const declared = step ? (variant?.evidence ?? capability?.evidence ?? []) : (inserted?.evidence ?? [])
// 끼워 넣은 단계의 네임스페이스 토큰도 알림에서는 선언으로 센다.
const expected = [...declared, ...(inserted?.produces ?? []).map((kind) => ({ kind }))]
// 흐름 밖에서 오는 증거에는 역할 이름을 찍지 않는다 (ADR-0050). 끼운 단계는 그 단계를 도는 실행자가 만든 것이다.
const external = externalConditions(step, declared.map((e) => e?.kind)).some((e) => e.evidence === kind)
const producer = external
  ? undefined
  : step?.capability
  ? `${step.capability}${step.variant ? `#${step.variant}` : ''}`
  : (inserted?.runner ?? undefined)

const base = evidenceRoot(profilePaths)
// 어느 트리의 것인지 적어야 하는 증거는 도구가 직접 구해 적는다 (ADR-0064).
const treeResult = TREE_KINDS.includes(kind) ? workingTreeSha(base) : null

const record = buildRecord({
  kind,
  status,
  step: stepId,
  workflow: workflowId,
  summary: flags['--summary'],
  tree: treeResult?.tree,
  artifact: artifactValues.length > 1 ? artifactValues : artifactValues[0],
  producedBy: flags['--produced-by'] ?? producer,
})

const evidenceVocabulary = loadEvidenceVocabulary()
const problems = [
  ...checkArtifactValues(artifactValues),
  ...checkRecord(record, {
    evidenceVocabulary,
    stepIds: known,
    declared,
  }),
]
if (problems.length > 0) {
  console.error('적지 않았다.')
  for (const problem of problems) console.error(`  ${describeRefusal(problem)}`)
  for (const line of declaredOnRefusal({ problems, stepId, declared, evidenceVocabulary })) console.error(line)
  process.exit(1)
}

const run = resolveRun(flags['--run'], base)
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
const result = appendRecord(current, record, parseYaml)
if (result.error) {
  console.error(`적지 않았다 — ${shown}`)
  console.error(`  ${describeRefusal(result)}`)
  process.exit(1)
}

if (dryRun) {
  console.log(`적지 않았다 (--dry-run). ${shown}에 이렇게 덧붙는다:\n`)
  console.log(renderRecord(record).trimEnd())
} else {
  orRefuse('쓰지', () => {
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, result.text)
  })
  console.log(`적었다 — ${shown}  (${result.count}번째)`)
  console.log(renderRecord(record).trimEnd())
}

if (treeResult?.error) {
  console.log(`\n알림: 트리를 구하지 못해 tree 없이 적었다 — ${treeResult.error}`)
  console.log('  어느 트리의 결과인지 대조할 수 없다. 판정 전에 사람이 확인한다 (ADR-0043).')
}

const stray = external ? null : undeclaredKind(record, expected)
if (external) {
  console.log(`\n알림: ${kind} 는 흐름 밖에서 오는 증거다 — ${stepId} 단계의 전이 조건이 본다.`)
  if (!flags['--produced-by']) console.log('  누가 남겼는지 적지 않았다. --produced-by로 적는다 (예: user · rollout#verify).')
}
if (stray) {
  console.log(`\n알림: ${stray.kind} 는 ${stepId} 단계가 남긴다고 선언한 증거가 아니다.`)
  console.log(`  선언된 것: ${stray.declared.join(' · ')}`)
}
const notice = insertedStepNotice(stepId, inserted)
if (notice !== null) {
  console.log(`\n${notice}`)
}

const judgeStep = applicabilityJudgeStep(workflow?.steps, capabilities)
// 판정을 남기는 단계가 따로 있는 흐름에서 다른 단계가 적은 판정은 전이 조건이 보지 않는다.
if (NOTICE_KINDS.includes(kind) && status === 'not-applicable' && (judgeStep == null || judgeStep === stepId)) {
  const evidence = readEvidenceRecords(parseYaml(result.text)).records
  const approval = approvalNoticeOf({ declaredKinds: [kind], evidence })?.approval ?? 'missing'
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
