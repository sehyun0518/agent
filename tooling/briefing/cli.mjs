#!/usr/bin/env node
// `npm run step <workflow> <step>` — 단계 브리핑을 인쇄한다.

import { TREE_KINDS, workingTreeSha, workingTreeChanges, headFacts } from './tree.mjs'
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { join, basename, relative, resolve, sep } from 'node:path'
import { parse as parseYaml } from 'yaml'
import {
  buildStepBriefing,
  renderStepBriefing,
  stepIds,
  knownStepIds,
  missingEvidenceLine,
  stepsAfter,
  bundleRoleOf,
  passThroughBundleOf,
} from './step.mjs'
import { readEvidenceRecords, recordPositions, lintEvidenceRecords, describeEvidenceProblem } from './evidence.mjs'
import {
  ROOT,
  readYaml,
  loadCapabilities,
  loadProfiles,
  workflowIds,
  workflowPath as findWorkflow,
  loadEvidenceVocabulary,
  evidenceRoot,
  shownEvidenceRoot,
  resolveRun,
  evidencePath,
  profileArgs,
} from './load.mjs'

function loadGates() {
  const dir = join(ROOT, 'workflows', 'gates')
  const map = new Map()
  if (!existsSync(dir)) return map
  for (const name of readdirSync(dir)) {
    if (!name.endsWith('.md')) continue
    map.set(basename(name, '.md'), readFileSync(join(dir, name), 'utf8'))
  }
  return map
}

// 증거가 깨져도 브리핑은 막지 않는다 — 건너뛰고 그 사실을 말한다 (ADR-0033).
function loadEvidence(runId, base) {
  if (!runId) return null
  const path = evidencePath(base, runId)
  if (!existsSync(path)) return { records: [], malformed: 0, path, missing: true }
  try {
    const doc = parseYaml(readFileSync(path, 'utf8'))
    return { ...readEvidenceRecords(doc), doc, path }
  } catch (error) {
    return { records: [], malformed: 0, path, broken: error.message.split('\n')[0] }
  }
}

const args = process.argv.slice(2)
const { paths: profilePaths, used: profileUsed } = profileArgs(args)

const runFlag = args.indexOf('--run')
const requestedRun = runFlag === -1 ? null : args[runFlag + 1]
if (runFlag !== -1 && (!requestedRun || requestedRun.startsWith('-'))) {
  console.error('--run 뒤에 runId가 없다. 값 없이 주면 조용히 자동 탐색으로 넘어간다.')
  process.exit(2)
}
// --run과 그 값만 걷어낸다. 없을 때 runFlag가 -1이라 인덱스로 거르면 첫 인자가 사라진다.
const drop = new Set()
if (runFlag !== -1) drop.add(runFlag).add(runFlag + 1)
for (const i of profileUsed) drop.add(i)
// --strict: 대조하지 못했거나 대조될 수 없는 레코드가 있으면 0이 아닌 코드로 끝난다 (ADR-0044).
const strict = args.includes('--strict')
args.forEach((arg, i) => arg === '--strict' && drop.add(i))
const [workflowId, stepId] = args.filter((_, i) => !drop.has(i))

if (!workflowId || !stepId) {
  console.error('사용법: npm run step -- <workflow> <step> [--profile <경로>] [--run <runId>] [--strict]')
  console.error(`워크플로: ${workflowIds().join(' · ')}`)
  process.exit(2)
}

const workflowPath = findWorkflow(workflowId)

if (!workflowPath) {
  console.error(`워크플로 '${workflowId}'가 없다. 있는 것: ${workflowIds().join(' · ')}`)
  process.exit(2)
}

const workflow = readYaml(workflowPath)
const evidenceBase = evidenceRoot(profilePaths)
const run = resolveRun(requestedRun, evidenceBase)
const evidence = loadEvidence(run.runId, evidenceBase)

const profiles = loadProfiles(profilePaths)
const evidenceVocabulary = loadEvidenceVocabulary()

const capabilities = loadCapabilities()
const gates = loadGates()
const evidencePositions = evidence && !evidence.missing && !evidence.broken ? recordPositions(evidence.doc) : undefined
const briefingOf = (id) =>
  buildStepBriefing({
    workflow,
    stepId: id,
    capabilities,
    profiles,
    gates,
    evidence: evidence?.records,
    evidencePositions,
    evidenceVocabulary,
  })

const briefing = briefingOf(stepId)

if (!briefing) {
  console.error(`'${workflowId}'에 단계 '${stepId}'가 없다.\n`)
  const known = knownStepIds(workflow, profiles)
  console.error(`단계 ${known.length}개:`)
  console.error(known.map((id) => `  ${id}`).join('\n'))
  process.exit(2)
}

// npm run은 패키지 뿌리로 옮겨 가서 돈다. 사람이 명령을 친 자리는 INIT_CWD에 남는다.
briefing.evidenceAt = shownEvidenceRoot(evidenceBase, process.env.INIT_CWD || process.cwd())
briefing.profilePaths = profilePaths
if (run.runId) briefing.runId = run.runId
const runFolder = run.runId ? join(evidenceBase, '.harness', 'runs', run.runId) : null
if (runFolder && existsSync(runFolder)) briefing.existingArtifacts = readdirSync(runFolder)

// 트리를 적은 증거에 기대는 단계에서만 git을 불러 지금 트리와 견준다 (ADR-0064).
const treeRecords = [...(briefing.matches ?? []), ...(briefing.anyOfMatches ?? []).flat()]
  .map((match) => match?.found)
  .filter((record) => record && TREE_KINDS.includes(record.kind) && record.tree)
if (treeRecords.length > 0) {
  const result = workingTreeSha(evidenceBase)
  briefing.currentTree = result.tree ?? null
  if (result.error) briefing.currentTreeError = result.error
}

if (briefing.crossCheck) briefing.crossCheck.changes = workingTreeChanges(evidenceBase)

const profileFiles = profilePaths.map((path) => relative(evidenceBase, resolve(path)).split(sep).join('/'))
let treeChanges
let headOf
const changesOnce = () => (treeChanges ??= workingTreeChanges(evidenceBase))
const headOnce = () => (headOf ??= headFacts(evidenceBase, profileFiles))
const fillExemption = (target) => {
  if (!target.exemption) return
  target.exemption.profileFiles = profileFiles
  target.exemption.changes = target.crossCheck?.changes ?? changesOnce()
  target.exemption.head = headOnce()
}
fillExemption(briefing)

if (bundleRoleOf(briefing).role === 'pass') {
  const following = []
  for (const id of stepsAfter(workflow, stepId, profiles)) {
    const next = briefingOf(id)
    if (!next) break
    next.profilePaths = profilePaths
    if (run.runId) next.runId = run.runId
    fillExemption(next)
    following.push(next)
    if (bundleRoleOf(next).role !== 'pass') break
  }
  briefing.passThroughBundle = passThroughBundleOf(briefing, following)
}

console.log(renderStepBriefing(briefing))

let unreadable = true
if (run.ambiguous) {
  console.log(`\n흐름이 여럿이라 증거를 대조하지 않았다. --run으로 고른다:`)
  console.log(run.ambiguous.map((r) => `  ${r}`).join('\n'))
} else if (!run.runId) {
  console.log(`\n증거를 대조하지 않았다 — ${relative(ROOT, join(evidenceBase, '.harness', 'runs'))}에 흐름이 없다 (ADR-0033).`)
} else if (evidence?.missing) {
  console.log(`\n${missingEvidenceLine(briefing, relative(ROOT, evidence.path))}`)
} else if (evidence?.broken) {
  console.log(`\n증거를 대조하지 않았다 — ${relative(ROOT, evidence.path)}을 읽지 못했다.`)
  console.log(`  ${evidence.broken}`)
} else {
  unreadable = false
  const note = evidence.malformed ? `  (모양이 틀린 레코드 ${evidence.malformed}건은 건너뜀)` : ''
  console.log(`\n흐름 ${run.runId} · 증거 ${evidence.records.length}건과 대조했다.${note}`)
}

// 판정이 아니다 — 어떤 expect에도 맞을 수 없는 모양인지만 본다 (ADR-0044).
let problems = []
if (!unreadable) {
  problems = lintEvidenceRecords(evidence.doc, {
    evidenceVocabulary,
    stepIds: knownStepIds(workflow, profiles),
  })
  if (problems.length > 0) {
    const SHOW = 12
    console.log(`\n대조될 수 없는 레코드 ${problems.length}곳 — ${relative(ROOT, evidence.path)}`)
    for (const problem of problems.slice(0, SHOW)) console.log(`  ${describeEvidenceProblem(problem)}`)
    if (problems.length > SHOW) console.log(`  … 외 ${problems.length - SHOW}곳`)
  }
}

if (strict && (unreadable || problems.length > 0)) process.exit(1)
