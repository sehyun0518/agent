import { TREE_KINDS, workingTreeSha, workingTreeChanges, headFacts } from './tree.mjs'
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { join, basename, relative, resolve, sep } from 'node:path'
import { parse as parseYaml } from 'yaml'
import {
  buildStepBriefing,
  renderStepBriefing,
  renderPassThroughBundle,
  recordSelectors,
  knownStepIds,
  missingEvidenceLine,
  stepsAfter,
  bundleRoleOf,
  bundleAfter,
  passThroughBundleOf,
} from './step.mjs'
import { readEvidenceRecords, recordPositions, lintEvidenceRecords, describeEvidenceProblem } from './evidence.mjs'
import {
  ROOT,
  readYaml,
  loadCapabilities,
  loadProfiles,
  workflowPath as findWorkflow,
  loadEvidenceVocabulary,
  evidenceRoot,
  shownEvidenceRoot,
  resolveRun,
  evidencePath,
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

// 증거가 깨져도 브리핑은 막지 않는다 — 건너뛰고 그 사실을 말한다.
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

/** 워크플로 · 실행 · 증거를 한 번 읽어 단계마다 안내를 만드는 데 쓸 것을 모은다. */
function contextOf({ workflowId, profilePaths, requestedRun, initCwd }) {
  const workflowPath = findWorkflow(workflowId)
  if (!workflowPath) return null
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

  /** 단계 뒤로 진행 순서를 따라 첫 'pass'가 아닌 안내까지 만든다. */
  const followingOf = (stepId) => {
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
    return following
  }

  return {
    workflow,
    evidenceBase,
    run,
    evidence,
    profiles,
    evidenceVocabulary,
    briefingOf,
    changesOnce,
    fillExemption,
    followingOf,
    profilePaths,
    initCwd,
  }
}

/**
 * `npm run step -- <workflowId> <stepId>`가 표준 출력에 내는 것.
 * @param {{workflowId: string, stepId: string, profilePaths: string[], requestedRun: string|null, initCwd: string}} input
 * @returns {{status: 'unknown-workflow'} | {status: 'unknown-step', known: string[]} | {status: 'ok', text: string, strictFailure: boolean}}
 */
export function stepOutput(input) {
  const { workflowId, stepId, profilePaths, initCwd } = input
  const ctx = contextOf(input)
  if (!ctx) return { status: 'unknown-workflow' }
  const { workflow, evidenceBase, run, evidence, profiles, evidenceVocabulary } = ctx

  const briefing = ctx.briefingOf(stepId)
  if (!briefing) return { status: 'unknown-step', known: knownStepIds(workflow, profiles) }

  briefing.evidenceAt = shownEvidenceRoot(evidenceBase, initCwd)
  briefing.profilePaths = profilePaths
  if (run.runId) briefing.runId = run.runId
  const runFolder = run.runId ? join(evidenceBase, '.harness', 'runs', run.runId) : null
  if (runFolder && existsSync(runFolder)) briefing.existingArtifacts = readdirSync(runFolder)

  // 트리를 적은 증거에 기대는 단계에서만 git을 불러 지금 트리와 견준다.
  const treeRecords = [...(briefing.matches ?? []), ...(briefing.anyOfMatches ?? []).flat()]
    .map((match) => match?.found)
    .filter((record) => record && TREE_KINDS.includes(record.kind) && record.tree)
  if (treeRecords.length > 0) {
    const result = workingTreeSha(evidenceBase)
    briefing.currentTree = result.tree ?? null
    if (result.error) briefing.currentTreeError = result.error
  }

  // 두 대조와 면제가 같은 변경 목록을 쓴다 — git은 한 번만 부른다.
  for (const check of [briefing.crossCheck, briefing.unitCrossCheck]) {
    if (check) check.changes = ctx.changesOnce()
  }
  ctx.fillExemption(briefing)

  if (bundleRoleOf(briefing).role === 'pass') {
    briefing.passThroughBundle = passThroughBundleOf(briefing, ctx.followingOf(stepId))
  }

  const out = [renderStepBriefing(briefing)]

  let unreadable = true
  if (run.ambiguous) {
    out.push(`\n흐름이 여럿이라 증거를 대조하지 않았다. --run으로 고른다:`)
    out.push(run.ambiguous.map((r) => `  ${r}`).join('\n'))
  } else if (!run.runId) {
    out.push(`\n증거를 대조하지 않았다 — ${relative(ROOT, join(evidenceBase, '.harness', 'runs'))}에 흐름이 없다 (ADR-0033).`)
  } else if (evidence?.missing) {
    out.push(`\n${missingEvidenceLine(briefing, relative(ROOT, evidence.path))}`)
  } else if (evidence?.broken) {
    out.push(`\n증거를 대조하지 않았다 — ${relative(ROOT, evidence.path)}을 읽지 못했다.`)
    out.push(`  ${evidence.broken}`)
  } else {
    unreadable = false
    const note = evidence.malformed ? `  (모양이 틀린 레코드 ${evidence.malformed}건은 건너뜀)` : ''
    out.push(`\n흐름 ${run.runId} · 증거 ${evidence.records.length}건과 대조했다.${note}`)
  }

  // 판정이 아니다 — 어떤 expect에도 맞을 수 없는 모양인지만 본다.
  let problems = []
  if (!unreadable) {
    problems = lintEvidenceRecords(evidence.doc, {
      evidenceVocabulary,
      stepIds: knownStepIds(workflow, profiles),
    })
    if (problems.length > 0) {
      const SHOW = 12
      out.push(`\n대조될 수 없는 레코드 ${problems.length}곳 — ${relative(ROOT, evidence.path)}`)
      for (const problem of problems.slice(0, SHOW)) out.push(`  ${describeEvidenceProblem(problem)}`)
      if (problems.length > SHOW) out.push(`  … 외 ${problems.length - SHOW}곳`)
    }
  }

  return {
    status: 'ok',
    text: out.map((line) => `${line}\n`).join(''),
    strictFailure: unreadable || problems.length > 0,
  }
}

/**
 * 기록한 단계 뒤에 낼 줄. 진행 순서로 그 단계 뒤 단계마다 안내를 만들어(면제 채우기 포함) 첫 'pass'가 아닌 것까지 모으고,
 * bundleAfter → renderPassThroughBundle(…, workflowId, recordSelectors({profilePaths, runId})) 줄을 낸다.
 * next가 있으면 빈 줄 하나와 stepOutput({…, stepId: next.step, requestedRun: runId}).text의 줄을 잇는다.
 * @param {{workflowId: string, stepId: string, profilePaths: string[], runId: string, initCwd: string}} input
 * @returns {string[]}
 */
export function nextGuidanceLines(input) {
  const { workflowId, stepId, profilePaths, runId, initCwd } = input
  const ctx = contextOf({ workflowId, profilePaths, requestedRun: runId, initCwd })
  if (!ctx) return []
  const bundle = bundleAfter(ctx.followingOf(stepId))
  const lines = renderPassThroughBundle(bundle, workflowId, recordSelectors({ profilePaths, runId }))
  if (!bundle.next) return lines
  const guidance = stepOutput({ workflowId, stepId: bundle.next.step, profilePaths, requestedRun: runId, initCwd })
  if (guidance.status !== 'ok') return lines
  return [...lines, '', ...guidance.text.replace(/\n$/, '').split('\n')]
}
