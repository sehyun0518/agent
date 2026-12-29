// 워크플로 단계 하나를 실행하려면 무엇을 알아야 하는지 모아 준다. 실행하지 않고 선언을 읽어 인쇄할 뿐이다 (ADR-0002 · ADR-0032).

import { extensionApplies, anchoredAt } from '../generators/commands.mjs'
import { matchExpectations, artifactsOf } from './evidence.mjs'
import { compareTree, TREE_KINDS } from './tree.mjs'
import { BASELINE_KIND, BASELINE_ONLY, baselineOf, compareWithBaseline } from './baseline.mjs'
import { FINAL_KIND, compareCounts, countLines } from './test-count.mjs'
import { refreezeRedNoticeOf } from './refreeze.mjs'
import { execInvocation, artifactStem, artifactFileName } from './exec.mjs'
import {
  crossCheckTarget,
  findCrossCheck,
  renderCrossCheck,
  unitCrossCheckTarget,
  findUnitCrossCheck,
  renderUnitCrossCheck,
} from './cross-check.mjs'
import {
  unitEscapeJudge,
  unitSkipProblems,
  allLayersSkippedBy,
  unitVerdictBlock,
  unitSkipPendingOf,
  unitSkippedTokens,
  lacksEarlierRed,
  unitSkipProblemText,
} from './unit-skip.mjs'
import { exemptionTarget, findExemption, exemptLine, refusalLine, renderExemptionNotice } from './exemption.mjs'
import { layerOfStep, isUnitLayerStep } from '../validators/layer-applicability.mjs'
import { LINT_KEY } from '../validators/command-keys.mjs'
import { DEFAULT_SPECIFICATION_DIRECTORY, findSpecificationDirectoryProblem } from '../validators/profile-specification.mjs'

/** `gate:`가 문자열일 수도 배열일 수도 있다. */
const gateNames = (gate) => (Array.isArray(gate) ? gate : gate ? [gate] : [])

/**
 * 게이트 문서 머리의 메타 불릿(`blocking` · `소비 증거`)을 뽑는다.
 * @returns {{blocking: boolean, consumes: string[]}}
 */
export function parseGateHeader(markdown) {
  const text = markdown ?? ''
  const head = text.split('\n## ')[0]
  const blocking = /^- blocking:\s*예/m.test(head)
  // 목록이 여러 줄에 걸친다. `m` 플래그 아래 `$`는 첫 줄 끝에서도 맞으므로 글의 끝만 끝으로 본다.
  const consumesLine = head.match(/^- 소비 증거:\s*([\s\S]*?)(?=\n- |\n\n|(?![\s\S]))/m)?.[1] ?? ''
  const consumes = [...consumesLine.matchAll(/`([^`]+)`/g)].map((m) => m[1])
  return { blocking, consumes }
}

/** 이 단계에 걸리는, 팩이 끼운 단계. 붙는지는 생성기와 같은 규칙으로 판정한다 (ADR-0032). */
function insertionsFor(workflowId, step, profiles) {
  const found = []
  for (const profile of profiles ?? []) {
    for (const extension of profile?.workflowExtensions ?? []) {
      if (!extensionApplies(extension, workflowId)) continue
      for (const insert of extension?.insert ?? []) {
        if (!anchoredAt(step, insert)) continue
        found.push({
          profile: profile.id,
          id: insert.id,
          runner: insert.runner,
          mode: insert.mode,
          produces: insert.produces ?? [],
          note: insert.note,
        })
      }
    }
  }
  return found
}


/**
 * 이 단계가 하는 일 없이 넘어가는가. 자기 계층의 판정만 본다 (ADR-0065).
 * unit 단계는 `expect`의 조건도 모두 성립해야 넘어간다.
 * @returns {null | {reason: 'not-applicable' | 'moot', layer: string}}
 */
export function passThroughOf(step, anyOfMatches, matches = null) {
  const layer = layerOfStep(step?.id) ?? (isUnitLayerStep(step?.id) ? 'unit' : null)
  if (!layer || !Array.isArray(anyOfMatches)) return null
  if (layer === 'unit' && Array.isArray(matches) && !matches.every((m) => m?.found)) return null
  let reason = null
  for (const group of anyOfMatches) {
    if (!Array.isArray(group) || group.length === 0 || !group.every((m) => m?.found)) continue
    for (const { expectation } of group) {
      if (expectation?.evidence === `test.${layer}.applicability` && expectation?.status === 'not-applicable') {
        return { reason: 'not-applicable', layer }
      }
      // unit에는 moot가 없다.
      if (layer !== 'unit' && expectation?.evidence === `test.${layer}.red-proof` && expectation?.status === 'moot') reason = 'moot'
    }
  }
  return reason ? { reason, layer } : null
}

/** 해당 없음 판정에 사람의 승인 기록이 붙어야 하는 계층 (ADR-0004). */
export const APPROVAL_LAYERS = ['unit', 'integration', 'e2e']

/**
 * 해당 없음으로 넘어가는 계층에 승인이 필요한가, 있는가 (ADR-0066).
 * @returns {null | 'granted' | 'missing'}
 */
export function approvalOf(passThrough, evidence) {
  if (passThrough?.reason !== 'not-applicable' || !APPROVAL_LAYERS.includes(passThrough.layer)) return null
  return approvalState(evidence)
}

/** 마지막 `approval-record`가 `granted`인가. */
function approvalState(evidence) {
  let last = null
  for (const record of Array.isArray(evidence) ? evidence : []) {
    if (record?.kind === 'approval-record') last = record.status
  }
  return last === 'granted' ? 'granted' : 'missing'
}

/**
 * 이 안내가 해당 없음 판정의 승인을 말해야 하는가.
 * @param {{capability?: string|null, declaredKinds?: string[]|null, evidence?: object[]|null}} input
 * @returns {null | {layers: string[], approval: 'granted' | 'missing'}}
 */
export function approvalNoticeOf(input) {
  const { capability, declaredKinds, evidence } = input ?? {}
  if (!Array.isArray(evidence)) return null
  const kinds = Array.isArray(declaredKinds) ? declaredKinds : []
  const placed = capability === 'review' || APPROVAL_LAYERS.some((layer) => kinds.includes(`test.${layer}.applicability`))
  if (!placed) return null
  const layers = APPROVAL_LAYERS.filter((layer) => {
    let last = null
    for (const record of evidence) {
      if (record?.kind === `test.${layer}.applicability`) last = record.status
    }
    return last === 'not-applicable'
  })
  return layers.length > 0 ? { layers, approval: approvalState(evidence) } : null
}

/**
 * 해당 여부 증거를 선언한 첫 단계의 id.
 * @param {Array<{id?: string, capability?: string, variant?: string}>} steps
 * @param {Map<string, object>} capabilities
 * @returns {string | null}
 */
export function applicabilityJudgeStep(steps, capabilities) {
  for (const step of Array.isArray(steps) ? steps : []) {
    if (typeof step?.id !== 'string') continue
    const capability = capabilities?.get?.(step.capability)
    const declared = capability?.variants?.[step.variant]?.evidence ?? capability?.evidence ?? []
    const kinds = Array.isArray(declared) ? declared.map((e) => e?.kind) : []
    if (APPROVAL_LAYERS.some((layer) => kinds.includes(`test.${layer}.applicability`))) return step.id
  }
  return null
}

/**
 * 승인 묶음의 줄.
 * @param {{layers: string[], approval: 'granted' | 'missing', recordStep: string} | null | undefined} notice
 * @returns {string[]}
 */
export function renderApprovalNotice(notice, workflowId, selectors = '') {
  if (!notice) return []
  const layers = (notice.layers ?? []).join(' · ')
  const out = ['', `해당 없음 판정의 승인  (${layers} 계층)`]
  if (notice.approval === 'granted') {
    out.push('  ✓ 사람의 승인 기록이 있다 (approval-record = granted)')
  } else {
    out.push(`  ⚠ 사람의 승인 기록이 없다 — ${layers} 계층의 해당 없음은 approval-record = granted가 있어야 판정을 통과한다`)
    out.push(`    적는 법  npm run record -- ${workflowId} ${notice.recordStep} approval-record granted --summary "<누가 언제 승인했나>" --artifact <경로>${selectors}`)
  }
  return out
}

/** 안내를 부를 때 고른 프로파일과 실행을 기록 명령에 그대로 붙인다. @returns {string} */
export function recordSelectors(b) {
  // 큰따옴표는 셸이 $ · ` 를 푼다. 작은따옴표로 글자 그대로 넘긴다.
  const quote = (v) => (/^[\w@%+=:,./-]+$/.test(v) ? v : `'${v.replaceAll("'", `'\\''`)}'`)
  const profiles = Array.isArray(b?.profilePaths) ? b.profilePaths.filter((v) => typeof v === 'string' && v !== '') : []
  const parts = profiles.map((v) => `--profile ${quote(v)}`)
  if (typeof b?.runId === 'string' && b.runId !== '') parts.push(`--run ${quote(b.runId)}`)
  return parts.length ? ` ${parts.join(' ')}` : ''
}

/**
 * 이 안내가 말할 계약 이탈 기록. 이탈 뒤에 계약 고정 단계의 `contract-diff` `recorded`가 있으면 풀린 것으로 가른다.
 * @param {{order?: Array<string|undefined>|null, stepId?: string|null, capability?: string|null, evidence?: object[]|null, refreezeSteps?: string[]|null, positions?: number[]|null}} input
 * @returns {null | {records: Array<{step: string|null, summary: string|null, artifact: string|null, others?: number}>, approval: 'granted' | 'missing', judge: boolean, resolved?: Array<{deviation: number, refreeze: number}>}}
 */
export function deviationNoticeOf(input) {
  const { order, stepId, capability, evidence, refreezeSteps, positions } = input ?? {}
  if (!Array.isArray(evidence) || !Array.isArray(order)) return null
  const here = order.indexOf(stepId)
  if (here === -1) return null
  const refreeze = Array.isArray(refreezeSteps) ? refreezeSteps : []
  const pos = (i) => (Array.isArray(positions) && positions.length === evidence.length ? positions[i] : i + 1)
  const refreezeAfter = (j) =>
    evidence.findIndex(
      (r, k) =>
        k > j &&
        r !== null &&
        typeof r === 'object' &&
        r.kind === 'contract-diff' &&
        r.status === 'recorded' &&
        typeof r.step === 'string' &&
        refreeze.includes(r.step),
    )
  const records = []
  const resolved = []
  for (const [j, record] of evidence.entries()) {
    if (record?.kind !== 'contract-deviation') continue
    const at = typeof record.step === 'string' ? order.indexOf(record.step) : -1
    if (at > here) continue
    const k = refreezeAfter(j)
    if (k !== -1) {
      resolved.push({ deviation: pos(j), refreeze: pos(k) })
      continue
    }
    const summary = typeof record.summary === 'string' ? record.summary.split('\n')[0].trim() : ''
    const artifacts = artifactsOf(record)
    records.push({
      step: typeof record.step === 'string' && record.step !== '' ? record.step : null,
      summary: summary || null,
      artifact: artifacts[0] ?? null,
      ...(artifacts.length > 1 ? { others: artifacts.length - 1 } : {}),
    })
  }
  if (records.length === 0 && resolved.length === 0) return null
  return { records, approval: approvalState(evidence), judge: capability === 'review', ...(resolved.length > 0 ? { resolved } : {}) }
}

/**
 * 계약 이탈 묶음과 다시 고정으로 풀린 줄.
 * @param {{records: Array<{step: string|null, summary: string|null, artifact: string|null}>, resolved?: Array<{deviation: number, refreeze: number}>, approval: 'granted' | 'missing', judge: boolean, recordStep: string} | null | undefined} notice
 * @returns {string[]}
 */
export function renderDeviationNotice(notice, workflowId, selectors = '') {
  if (!notice) return []
  const records = notice.records ?? []
  const out = []
  if (records.length > 0) {
    out.push('', `계약 이탈 기록  (${records.length}건)`)
    for (const r of records) {
      const more = r.others >= 1 ? ` 외 ${r.others}개` : ''
      out.push(`  ${r.step ?? '?'} — ${r.summary ?? '요약 없음'}  (${r.artifact ? `원본 ${r.artifact}${more}` : '원본 경로 없음'})`)
    }
    out.push('  기록만으로는 진행할 수 없다 — 사람의 승인(approval-record = granted)을 받거나 계약 고정 단계로 되돌린다 (ADR-0014)')
    if (notice.approval === 'granted') {
      out.push('  ✓ 사람의 승인 기록이 있다 (approval-record = granted)')
    } else {
      out.push('  ⚠ 사람의 승인 기록이 없다 — 계약 이탈은 approval-record = granted가 있어야 진행한다')
      out.push(`    적는 법  npm run record -- ${workflowId} ${notice.recordStep} approval-record granted --summary "<누가 언제 승인했나>" --artifact <경로>${selectors}`)
    }
    if (notice.judge) out.push('  판정 단계다 — 이 묶음을 판정 역할에게 그대로 넘긴다')
  }
  const resolved = Array.isArray(notice.resolved) ? notice.resolved : []
  if (resolved.length > 0) {
    const pairs = resolved.map((p) => `이탈 #${p.deviation} → 다시 고정 #${p.refreeze}`).join(' · ')
    out.push('', `다시 고정으로 풀린 계약 이탈 ${resolved.length}건  (증거 파일 ${pairs})`)
    if (notice.judge) out.push('  판정 단계다 — 이 줄을 판정 역할에게 넘긴다. 안내는 증거 파일의 순서만 봤다 — 풀렸는지는 판정 역할이 원본을 보고 가린다')
  }
  return out
}

/** 흐름의 어느 조건이 이 단계에서 `test.<계층>.red-proof = moot`를 기대하는가. @returns {boolean} */
export function isMootRedStep(workflow, stepId) {
  if (typeof stepId !== 'string' || stepId === '' || !Array.isArray(workflow?.steps)) return false
  const redProof = /^test\.[a-z][a-z0-9-]*\.red-proof$/
  for (const step of workflow.steps) {
    const groups = Array.isArray(step?.expectAnyOf) ? step.expectAnyOf.map((g) => g?.conditions) : []
    const lists = [step?.expect, ...groups]
    for (const list of lists) {
      if (!Array.isArray(list)) continue
      for (const c of list) {
        if (c && typeof c === 'object' && c.from === stepId && c.status === 'moot' && redProof.test(c.evidence)) return true
      }
    }
  }
  return false
}

/**
 * moot의 근거로 지목할 수 있는 앞 단계의 `changed-files` 기록. 단계마다 마지막 것 하나.
 * @param {{order?: Array<string|undefined>|null, stepId?: string|null, evidence?: object[]|null, positions?: number[]|null}} input
 * @returns {null | {candidates: Array<{step: string, summary: string|null, artifact: string|null, others?: number, position: number}>}}
 */
export function mootCandidatesOf(input) {
  const { order, stepId, evidence, positions } = input ?? {}
  if (!Array.isArray(order) || !Array.isArray(evidence) || !Array.isArray(positions) || positions.length !== evidence.length) return null
  const here = order.indexOf(stepId)
  if (here === -1) return null
  const byStep = new Map()
  evidence.forEach((r, j) => {
    if (!r || typeof r !== 'object' || r.kind !== 'changed-files' || typeof r.step !== 'string') return
    const q = order.indexOf(r.step)
    if (q < 0 || q >= here) return
    const summary = typeof r.summary === 'string' ? r.summary.split('\n')[0].trim() : ''
    const artifacts = artifactsOf(r)
    byStep.set(r.step, {
      q,
      candidate: {
        step: r.step,
        summary: summary || null,
        artifact: artifacts[0] ?? null,
        ...(artifacts.length > 1 ? { others: artifacts.length - 1 } : {}),
        position: positions[j],
      },
    })
  })
  return { candidates: [...byStep.values()].sort((a, b) => a.q - b.q).map((v) => v.candidate) }
}

/**
 * moot 후보 묶음의 줄.
 * @param {{candidates: Array<{step: string, summary: string|null, artifact: string|null, others?: number, position: number}>} | null | undefined} notice
 * @returns {string[]}
 */
export function renderMootCandidates(notice) {
  if (!Array.isArray(notice?.candidates)) return []
  const list = notice.candidates
  if (list.length === 0) return ['', '지목할 앞 단계가 없다 — 첫 실행부터 통과하면 moot가 성립하지 않는다 (ADR-0012)']
  const out = [
    '',
    `moot의 근거로 지목할 수 있는 앞 단계  (${list.length}개)`,
    '  모든 테스트가 첫 실행부터 통과하면 moot의 근거로 이 가운데 통과를 만든 것을 지목한다 — 고르는 것은 역할이고, 이 목록은 판정이 아니다 (ADR-0012)',
  ]
  for (const c of list) {
    const more = c.others >= 1 ? ` 외 ${c.others}개` : ''
    out.push(`  ${c.step} — ${c.summary ?? '요약 없음'}  (증거 파일 #${c.position} · ${c.artifact ? `원본 ${c.artifact}${more}` : '원본 경로 없음'})`)
  }
  return out
}

/**
 * 조건을 채운 기록 뒤에 앞 단계가 자기 증거를 다시 적었으면 그 단계들.
 * @param {{order?: Array<string|undefined>|null, declared?: Record<string, string[]>|null, evidence?: object[]|null, found?: object|null}} input
 * @returns {null | {step: string, redone: string[]}}
 */
export function staleMarkOf(input) {
  const { order, declared, evidence, found } = input ?? {}
  if (!Array.isArray(order) || !Array.isArray(evidence)) return null
  if (declared === null || typeof declared !== 'object' || found === null || typeof found !== 'object') return null
  const i = evidence.lastIndexOf(found)
  if (i === -1 || typeof found.step !== 'string' || found.kind === BASELINE_KIND) return null
  const p = order.indexOf(found.step)
  if (p === -1) return null
  const redone = new Set()
  const seen = new Set()
  const keyOf = (e) => (typeof e?.step === 'string' && typeof e.kind === 'string' ? JSON.stringify([e.step, e.kind]) : null)
  for (let j = 0; j < evidence.length; j++) {
    const r = evidence[j]
    const key = keyOf(r)
    if (key === null) continue
    const again = seen.has(key)
    seen.add(key)
    if (j <= i || !again || r.kind === 'approval-record' || r.kind === BASELINE_KIND) continue
    const q = order.indexOf(r.step)
    if (q < 0 || q >= p) continue
    if (!Array.isArray(declared[r.step]) || !declared[r.step].includes(r.kind)) continue
    redone.add(r.step)
  }
  if (redone.size === 0) return null
  return { step: found.step, redone: order.filter((id, at) => redone.has(id) && order.indexOf(id) === at) }
}

/** 단계마다 그 단계가 선언한 증거의 kind. 워크플로의 단계와 팩이 끼운 단계를 담는다. @returns {Record<string, string[]>} */
export function declaredKindsByStep(workflow, capabilities, profiles) {
  const out = {}
  if (!Array.isArray(workflow?.steps)) return out
  const kindsOf = (list) => (Array.isArray(list) ? list : []).map((e) => e?.kind).filter((k) => typeof k === 'string' && k !== '')
  for (const step of workflow.steps) {
    if (typeof step?.id !== 'string') continue
    const capability = capabilities?.get?.(step.capability)
    const own = kindsOf(capability?.variants?.[step.variant]?.evidence ?? capability?.evidence)
    out[step.id] = [...own, ...flowRequestedEvidence(workflow.steps, step.id, own).map((e) => e.kind)]
  }
  for (const id of knownStepIds(workflow, profiles)) {
    if (Object.hasOwn(out, id)) continue
    out[id] = kindsOf(insertedStep(workflow, id, profiles)?.evidence)
  }
  return out
}

/** 흐름에서 `contract-diff`를 남긴다고 선언한 단계의 id. @returns {string[]} */
export function refreezeStepsOf(workflow, capabilities, profiles) {
  if (!Array.isArray(workflow?.steps)) return []
  return Object.entries(declaredKindsByStep(workflow, capabilities, profiles) ?? {})
    .filter(([, kinds]) => Array.isArray(kinds) && kinds.includes('contract-diff'))
    .map(([id]) => id)
}

/**
 * 성립한 조건 가운데 앞 단계를 다시 하기 전의 증거로 성립한 것.
 * @param {{order?: Array<string|undefined>|null, declared?: Record<string, string[]>|null, evidence?: object[]|null, matches?: Array<{found?: object|null}>|null, anyOfMatches?: Array<Array<{found?: object|null}>>|null, capability?: string|null}} input
 * @returns {null | {expects: Array<{step: string, redone: string[]}|null>, anyOf: Array<Array<{step: string, redone: string[]}|null>>, rerun: string[], judge: boolean}}
 */
export function staleNoticeOf(input) {
  const { order, declared, evidence, matches, anyOfMatches, capability } = input ?? {}
  if (!Array.isArray(evidence)) return null
  const markOf = (m) => (m?.found ? staleMarkOf({ order, declared, evidence, found: m.found }) : null)
  const expects = Array.isArray(matches) ? matches.map(markOf) : []
  const anyOf = (Array.isArray(anyOfMatches) ? anyOfMatches : []).map((group) => {
    const list = Array.isArray(group) ? group : []
    const held = list.length > 0 && list.every((m) => m?.found)
    return list.map((m) => (held ? markOf(m) : null))
  })
  const marks = [...expects, ...anyOf.flat()].filter(Boolean)
  if (marks.length === 0) return null
  const steps = new Set(marks.map((m) => m.step))
  const rerun = order.filter((id, at) => steps.has(id) && order.indexOf(id) === at)
  return { expects, anyOf, rerun, judge: capability === 'review' }
}

/** 낡은 조건 아래의 한 줄(들여쓰기 없이). @param {{step: string, redone: string[]} | null | undefined} mark @returns {string} */
export function renderStaleMark(mark) {
  if (!mark) return ''
  return `⚠ 이 증거 뒤에 앞 단계가 다시 기록됐다 (${mark.redone.join(' · ')}) — 그 다시 하기 전의 것이라 무효일 수 있다. ${mark.step} 단계를 다시 돌려 새로 적으면 이 줄이 사라진다 (ADR-0080)`
}

/** 다시 돌려야 할 수 있는 단계 묶음의 줄. @param {{rerun: string[], judge: boolean} | null | undefined} notice @returns {string[]} */
export function renderStaleNotice(notice) {
  if (!notice) return []
  const out = [
    '',
    `다시 돌려야 할 수 있는 단계  (${notice.rerun.length}개)`,
    `  ${notice.rerun.join(' · ')}`,
    '  다시 실행한 단계의 산출에 의존하는 하류 증거는 무효다 — 의존하지 않는 계층까지 다시 돌리지 않는다 (operations.md §1.4.1)',
  ]
  if (notice.judge) out.push('  판정 단계다 — 이 묶음을 판정 역할에게 그대로 넘긴다')
  return out
}

function staleNoticeFor({ workflow, capabilities, profiles, evidence, matches, anyOfMatches, capability }) {
  if (!Array.isArray(evidence)) return null
  return staleNoticeOf({
    order: fileOrderWithInsertions(workflow, profiles),
    declared: declaredKindsByStep(workflow, capabilities, profiles),
    evidence,
    matches,
    anyOfMatches,
    capability,
  })
}

/** 고른 프로파일과 실행을 붙이고, 고르지 않은 쪽은 자리표로 남긴다. @returns {string} */
export function recordSelectorsOrSlots(b) {
  const hasProfile = Array.isArray(b?.profilePaths) && b.profilePaths.some((v) => typeof v === 'string' && v !== '')
  const hasRun = typeof b?.runId === 'string' && b.runId !== ''
  const profile = hasProfile ? recordSelectors({ profilePaths: b.profilePaths }) : ' [--profile <경로>]'
  const run = hasRun ? recordSelectors({ runId: b.runId }) : ' [--run <runId>]'
  return `${profile}${run}`
}

/** 안내 마지막의 증거 위치 줄. @returns {string} */
export function evidenceLocationLine(shown) {
  const tail = '격리(worktree)로 돈 역할의 작업 트리에는 쓰지 않는다 (ADR-0018 · operations.md §1.4.2).'
  if (typeof shown === 'string' && shown !== '') {
    return `증거는 ${shown}/.harness/runs/ 아래에 쓴다 — 프로파일이 있는 저장소다. ${tail}`
  }
  return `증거는 프로파일이 있는 저장소의 .harness/runs/ 아래에 쓴다 — ${tail}`
}

/**
 * 이 단계의 전이 조건 가운데 흐름 밖에서 오는 증거 — `from`이 없고 이 단계가 남긴다고 선언한 것도 아닌 조건 (ADR-0050).
 * @returns {Array<{evidence: string, status: string}>}
 */
export function externalConditions(step, declaredKinds) {
  const list = (value) => (Array.isArray(value) ? value : [])
  const own = new Set(list(declaredKinds))
  const conditions = [...list(step?.expect), ...list(step?.expectAnyOf).flatMap((g) => list(g?.conditions))]
  const found = []
  for (const condition of conditions) {
    if (typeof condition?.evidence !== 'string' || typeof condition?.status !== 'string') continue
    if (condition.from || own.has(condition.evidence)) continue
    if (found.some((f) => f.evidence === condition.evidence && f.status === condition.status)) continue
    found.push({ evidence: condition.evidence, status: condition.status })
  }
  return found
}

/**
 * 뒤 단계의 전이 조건이 이 단계에서 찾는데 이 단계가 선언하지 않은 증거.
 * @param {Array<object>|null|undefined} steps 워크플로의 steps
 * @param {string} stepId
 * @param {string[]|null|undefined} declaredKinds 이 단계의 capability(변형)가 선언한 kind
 * @returns {Array<{kind: string, steps: string[]}>}
 */
export function flowRequestedEvidence(steps, stepId, declaredKinds) {
  if (!Array.isArray(steps) || typeof stepId !== 'string' || stepId === '') return []
  const own = new Set(Array.isArray(declaredKinds) ? declaredKinds : [])
  const list = (value) => (Array.isArray(value) ? value : [])
  const found = []
  for (const later of steps) {
    if (!later || typeof later !== 'object') continue
    const conditions = [...list(later.expect), ...list(later.expectAnyOf).flatMap((g) => list(g?.conditions))]
    for (const condition of conditions) {
      const kind = condition?.evidence
      if (condition?.from !== stepId || typeof kind !== 'string' || kind === '' || own.has(kind)) continue
      let entry = found.find((f) => f.kind === kind)
      if (!entry) found.push((entry = { kind, steps: [] }))
      if (typeof later.id === 'string' && !entry.steps.includes(later.id)) entry.steps.push(later.id)
    }
  }
  return found
}

/**
 * 계층 해당 여부 판정이 이 흐름의 뒤 단계와 어긋나는 곳. `expectAnyOf`는 보지 않는다 (ADR-0067).
 * @returns {Array<{step: string, evidence: string, wanted: string, actual: string, from?: string}>}
 */
export function blockedByJudgement(steps, evidence) {
  const records = Array.isArray(evidence) ? evidence : []
  const found = []
  for (const step of steps ?? []) {
    if (!step) continue
    for (const condition of Array.isArray(step.expect) ? step.expect : []) {
      if (typeof condition?.evidence !== 'string') continue
      if (!/\.applicability$/.test(condition.evidence) && condition.evidence !== 'documentation-impact') continue
      let actual = null
      for (const record of records) {
        if (record?.kind !== condition.evidence) continue
        if (condition.from && record.step !== condition.from) continue
        actual = record.status
      }
      if (actual === null || actual === condition.status) continue
      found.push({ step: step.id, evidence: condition.evidence, wanted: condition.status, actual, from: condition.from })
    }
  }
  return found
}

/**
 * 이 단계가 남기는 증거를 전이 조건으로 보는 뒤 단계들. kind → 단계 id 목록.
 * `steps`는 보는 단계 전부, `hard`는 그 가운데 다른 길이 없는 조건(`expect`)으로 보는 단계다.
 * @returns {Record<string, {steps: string[], hard: string[]}>}
 */
function neededByOf(steps, stepId) {
  const found = {}
  for (const later of steps ?? []) {
    const list = (value) => (Array.isArray(value) ? value : [])
    const conditions = [...list(later?.expect), ...list(later?.expectAnyOf).flatMap((g) => list(g?.conditions))]
    const hard = new Set(list(later?.expect))
    for (const condition of conditions) {
      if (condition?.from !== stepId || typeof condition.evidence !== 'string') continue
      if (typeof later?.id !== 'string') continue
      const entry = (found[condition.evidence] ??= { steps: [], hard: [] })
      if (!entry.steps.includes(later.id)) entry.steps.push(later.id)
      if (hard.has(condition) && !entry.hard.includes(later.id)) entry.hard.push(later.id)
    }
  }
  return found
}

/** 흐름이 이 단계에 요구한 kind를 같은 capability의 다른 변형이 선언했고 그 변형이 명령을 다시 돌리면 그 변형과 kind. */
function standInFor(capability, requested) {
  for (const { kind } of requested) {
    for (const sibling of Object.values(capability?.variants ?? {})) {
      if (sibling?.rerunsLayerCommands && (sibling.evidence ?? []).some((e) => e?.kind === kind)) return { kind, sibling }
    }
  }
  return null
}

/** 계층의 명령을 전부 다시 돌리는 변형이면 그 목록 (ADR-0064). */
function rerunFor(capability, variant, profiles, evidence) {
  if (!variant?.rerunsLayerCommands) return null
  const layers = []
  for (const [id, sibling] of Object.entries(capability?.variants ?? {})) {
    if (!sibling?.commandKey) continue
    let applicability = null
    for (const record of Array.isArray(evidence) ? evidence : []) {
      if (record?.kind === `test.${id}.applicability`) applicability = record.status
    }
    const command = commandFor(sibling, profiles)
    // unit과 명령이 있는 integration은 해당 없음이어도 돌린다 — 있던 테스트가 깨지지 않았는지 본다.
    const skipped = id !== 'unit' && applicability === 'not-applicable'
    const regressionOnly = skipped && id === 'integration' && Boolean(command?.command || command?.targets)
    layers.push({ layer: id, notApplicable: skipped && !regressionOnly, ...(regressionOnly ? { regressionOnly } : {}), ...command })
  }
  if (variant.lintCommand === 'rerun') {
    const lint = lintCommandFor(profiles)
    if (lint) layers.push({ layer: 'lint', notApplicable: false, ...lint })
  }
  return layers
}

const WRITE_TOOLS = ['Write', 'Edit', 'NotebookEdit']

const BASELINE_ENTRY_LIMIT = 20

/** 테스트 실행 단계(기준선 단계 제외)에 보일 기준선의 실패. 쓸 수 있는 기준선이 없으면 null. */
function baselineFailuresFor(steps, step, capability, evidence) {
  if (capability !== 'test-execution' || step.variant === 'baseline' || !Array.isArray(evidence)) return null
  const base = baselineOf(steps, evidence)
  if (!base.ok) return null
  return {
    step: base.step,
    entries: base.failures.slice(0, BASELINE_ENTRY_LIMIT).map((f) => f.text),
    total: base.failures.length,
    artifact: typeof base.record.artifact === 'string' && base.record.artifact !== '' ? base.record.artifact : null,
  }
}

/** 이 단계의 조건이 찾은 `baseline-only` 기록마다 실패를 기준선과 견준 줄. 없으면 null. */
function baselineComparisonsFor(steps, matches, anyOfMatches, evidence) {
  if (!Array.isArray(evidence)) return null
  const found = [...(Array.isArray(matches) ? matches : []), ...(Array.isArray(anyOfMatches) ? anyOfMatches.flat() : [])]
    .filter((m) => m?.found?.status === BASELINE_ONLY)
    .filter((m, at, list) => list.findIndex((o) => o.found === m.found) === at)
  if (found.length === 0) return null
  const base = baselineOf(steps, evidence)
  return found.map((m) => {
    const { matched } = compareWithBaseline(m.found, base)
    const pool = [...matched]
    const rows = (Array.isArray(m.found.failures) ? m.found.failures : []).map((text) => {
      const at = pool.indexOf(text)
      if (at >= 0) pool.splice(at, 1)
      return { text, matched: at >= 0 }
    })
    return { evidence: m.found.kind, from: m.expectation?.from ?? m.found.step, rows }
  })
}

/** 이 단계의 조건이 찾은 첫 최종 검증 기록의 돈 테스트 수를 견준 줄. 없으면 null. */
function testCountsFor(steps, matches, anyOfMatches, evidence) {
  if (!Array.isArray(evidence)) return null
  const found = [...(Array.isArray(matches) ? matches : []), ...(Array.isArray(anyOfMatches) ? anyOfMatches.flat() : [])]
    .find((m) => m?.found?.kind === FINAL_KIND)?.found
  return found ? countLines(compareCounts({ record: found, steps, evidence })) : null
}

/** 성립한 묶음의 기록 하나에 대한 트리 대조 글자. 대조할 것이 없으면 null. */
function treeCheckText(found, b) {
  if (!found || !TREE_KINDS.includes(found.kind)) return null
  const tree = compareTree(found, b.currentTree)
  if (tree === 'same') return '✓ 지금 작업 트리에서 나온 것이다'
  if (tree === 'different') return '⚠ 지금 작업 트리와 다른 트리에서 나왔다 — 그 뒤에 무엇인가 바뀌었다. 그 단계부터 다시 한다 (ADR-0043)'
  if (tree === 'missing') return '⚠ tree가 없다 — 어느 트리의 것인지 대조할 수 없다'
  if (found.tree && b.currentTreeError) return `⚠ 지금 작업 트리를 구하지 못해 대조하지 않았다 — ${b.currentTreeError}`
  return null
}

/** 다시 고정한 뒤의 red 알림 줄. */
function renderRefreezeRedNotice(notice) {
  if (!notice) return []
  const lines = [
    `· ${notice.implementationStep} 의 구현이 작업 트리에 남아 있으면 테스트가 첫 실행부터 통과한다 — 그것은 red가 아니다`,
    ...(notice.scaffoldStep
      ? [
          `· 남은 구현 때문에 rejected면 테스트 설계로 되돌리지 않는다. ${notice.scaffoldStep} 단계를 다시 돌려 껍데기로 돌린 뒤 이 단계를 다시 한다 (ADR-0085)`,
          '· 절차는 docs/operations.md 1.4.1에 있다 — 구현을 실행 폴더에 패치로 남기고, 껍데기로 되돌리고, red를 확인하고, 패치를 계약과 견주어 다시 적용한다',
        ]
      : ['· 이 흐름에는 구현을 껍데기로 되돌릴 단계가 없다 — 자격 밖이다. 스캐폴드 단계가 있는 흐름으로 처음부터 다시 시작한다 (ADR-0085)']),
  ]
  return ['', '⚠ 계약을 다시 고정한 뒤의 red다', bullet(lines)]
}

/** 기준선의 실패 묶음 줄. */
function renderBaselineFailures(found) {
  if (!found) return []
  const lines = [
    ...found.entries.map((e) => `· ${e}`),
    ...(found.total > found.entries.length
      ? [`· … 외 ${found.total - found.entries.length}건${found.artifact ? ` — ${found.artifact}` : ''}`]
      : []),
    '· 테스트 이름과 실패 종류가 둘 다 같은 실패만 기준선의 실패다 (ADR-0085)',
    '· red 판정에서 이 실패는 빼고 본다',
    '· 실패가 전부 이 목록에 있으면 결과를 baseline-only로 적고, 실패마다 --failure "<명령 키>[#<대상>] <실패 종류> <테스트 이름>"을 붙인다',
    '· 이 목록에 없는 실패가 하나라도 있으면 failed다',
    '· 실패 종류가 unknown인 실패는 기준선과 같은 실패로 보지 않는다 — red 판정에 남기고 failed로 적는다',
    ...(found.total > found.entries.length ? ['· 목록이 잘렸다 — 여기 없는 실패는 원본의 전체 목록을 읽고 가린다'] : []),
  ]
  return ['', `기준선의 실패  (from: ${found.step} · ${found.total}건)`, bullet(lines)]
}

/** 기준선과 견준 결과 묶음 줄. */
function renderBaselineComparisons(list, judge) {
  if (!Array.isArray(list) || list.length === 0) return []
  const out = ['', '기준선과 견준 결과']
  for (const c of list) {
    out.push(bullet([`· ${c.evidence}${c.from ? ` (from: ${c.from})` : ''} — 실패 ${c.rows.length}건`]))
    for (const row of c.rows) out.push(bullet([row.matched ? `        ✓ ${row.text}` : `        ⚠ 기준선에 없다 — ${row.text}`]))
  }
  if (judge) {
    out.push(bullet(['· ⚠가 있거나 원본에 여기 없는 실패가 있으면 판정은 failed다. 기준선의 실패는 후속 항목으로 싣는다 (ADR-0085)']))
  }
  return out
}

/** 돈 테스트 수 묶음 줄. */
function renderTestCounts(lines, judge) {
  if (!Array.isArray(lines) || lines.length === 0) return []
  const rows = lines.map((l) => `${l.warn ? '⚠' : '·'} ${l.text}`)
  if (judge) {
    rows.push(
      '· 줄었거나 0개면 까닭이 계약이나 diff로 설명되는지 본다. 설명되지 않으면 판정은 failed다 (ADR-0088)',
      '· 견주지 못한 명령과 여기 없는 명령은 줄지 않았다는 뜻이 아니다 — 두 원본의 러너 요약을 읽어 직접 견준다',
    )
  }
  return ['', '돈 테스트 수  (기준선과 견준 것)', bullet(rows)]
}

const REQUIREMENTS_CAPABILITY = 'requirements'

/** 프로파일이 명령을 선언했는데 화면 계층 명령(`test.ui`)이 없다 — 명령을 하나도 선언하지 않은 프로파일로는 말하지 않는다. */
export function hasNoUiLayer(profiles) {
  let sawCommands = false
  for (const profile of Array.isArray(profiles) ? profiles : []) {
    const commands = profile?.commands
    if (!commands || typeof commands !== 'object' || Object.keys(commands).length === 0) continue
    sawCommands = true
    if (commands['test.ui'] != null) return false
  }
  return sawCommands
}

/** 단계 안내의 「돌리는 법」 줄들. 돌릴 것이 없으면 빈 배열. @returns {string[]} */
export function execInvocations(command, b, layer) {
  const runId = typeof b?.runId === 'string' && b.runId !== '' ? '' : ' --run <runId>'
  const selectors = `${recordSelectors(b)}${runId}`
  const safe = (v) => String(v).replace(/[^A-Za-z0-9._-]/g, '-')
  const stem = typeof b?.step === 'string' && b.step !== '' ? [b.step, layer].filter(Boolean).map(safe).join('-') : null
  const named = (target) => (stem ? { name: target ? `${stem}-${safe(target)}` : stem } : {})
  const lines = []
  if (command?.command) lines.push(execInvocation({ key: command.key, ...named(), selectors }))
  for (const target of Array.isArray(command?.targets) ? command.targets : []) {
    if (typeof target?.command === 'string') {
      lines.push(execInvocation({ key: command.key, target: target.name, ...named(target.name), selectors }))
    }
  }
  return lines
}

/**
 * 다시 돌릴 계층이 둘 이상일 때 계층마다 적을 원본. 경로를 미리 알 수 없으면 path가 null이다.
 * @param {{step?: string, runId?: string, rerun?: Array<object>|null, existingArtifacts?: string[]}} b
 * @returns {null | Array<{layer: string, target?: string, path: string|null}>}
 */
export function rerunArtifacts(b) {
  if (!Array.isArray(b?.rerun)) return null
  const runs = b.rerun
    .filter((layer) => layer && !layer.notApplicable)
    .flatMap((layer) => execInvocations(layer, b, layer.layer).map((line) => ({ layer: layer.layer, line })))
  if (runs.length < 2) return null
  const knownRun = typeof b.runId === 'string' && /^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(b.runId)
  // 이미 있는 이름이면 도구가 번호를 붙인다. 그 이름은 미리 알 수 없다.
  const taken = new Set(Array.isArray(b.existingArtifacts) ? b.existingArtifacts : [])
  return runs.map(({ layer, line }) => {
    const target = line.match(/ --target (\S+)/)?.[1]
    const name = line.match(/ --name (\S+)/)?.[1]
    const named = name ? artifactStem({ name }) : null
    const file = named?.stem ? artifactFileName(named.stem, 1) : null
    const path = knownRun && file && !taken.has(file) ? `.harness/runs/${b.runId}/${file}` : null
    return { layer, ...(target ? { target } : {}), path }
  })
}

export function commandFor(variant, profiles) {
  const key = variant?.commandKey
  if (!key) return null
  // "아직 안 읽었다"와 "읽었는데 그 키가 없다"를 갈라 둔다 (ADR-0035).
  let sawCommands = false
  // 배열 순서에 기대지 않는다 — 저장소 프로파일이 도메인보다 먼저다.
  for (const kind of ['repository', 'domain']) {
    for (const profile of profiles ?? []) {
      if (profile?.kind !== kind) continue
      // 빈 객체는 봤다고 세지 않는다 — 팩 목록의 문서가 `commands: {}`를 가질 수 있다.
      if (Object.keys(profile?.commands ?? {}).length > 0) sawCommands = true
      const found = profile?.commands?.[key]
      // 대상별 명령 (ADR-0042). 기본 명령 없이 대상만 있을 수 있고, `ios: null`처럼 덜 채운 대상도 던지지 않는다.
      const targets = Object.entries(found?.targets ?? {}).map(([name, target]) => ({
        name,
        command: typeof target?.command === 'string' ? target.command : null,
        cwd: target?.cwd,
        description: target?.description,
      }))
      if (found?.command || targets.length > 0) {
        return {
          key,
          command: found.command ?? null,
          cwd: found.cwd,
          from: profile.id,
          ...(targets.length > 0 ? { targets } : {}),
        }
      }
    }
  }
  return { key, command: null, sawCommands }
}

/**
 * 프로파일이 선언한 lint 명령. 명령도 대상도 없으면 null.
 * 찾는 순서 · 반환 모양은 commandFor({ commandKey: LINT_KEY }, profiles)와 같다.
 * @param {Array<object>} profiles
 * @returns {null | {key: 'lint', command: string|null, cwd?: string, from: string, targets?: Array<{name: string, command: string|null, cwd?: string, description?: string}>}}
 */
export function lintCommandFor(profiles) {
  if (!Array.isArray(profiles)) return null
  const found = commandFor({ commandKey: LINT_KEY }, profiles)
  return found && (found.command || found.targets) ? found : null
}

/** 이 계층의 라이브러리·파일 규약. 도메인에서 왔으면 제안이다 (ADR-0037). */
function testLayerFor(variantId, profiles) {
  if (!variantId) return null
  // 배열 순서에 기대지 않고 kind로 두 번 훑는다. kind가 없는 프로파일은 어느 쪽으로도 안 센다.
  for (const kind of ['repository', 'domain']) {
    for (const profile of profiles ?? []) {
      if (profile?.kind !== kind) continue
      const layer = profile?.testing?.layers?.[variantId]
      if (layer) {
        return { layer: variantId, ...layer, from: profile.id, suggested: kind === 'domain' }
      }
    }
  }
  return null
}

/** 계약과 테스트 계획이 있는 곳. 저장소 프로파일이 먼저이고, 아무도 정하지 않았으면 기본값이다 (ADR-0046). */
function specificationFor(capability, variant, profiles) {
  const produces = capability?.produces ?? []
  const tokens = [...(capability?.requires ?? []), ...(variant?.requires ?? []), ...produces]
  if (!tokens.includes('specification.contract')) return null
  const writes = produces.includes('specification.contract')
  for (const kind of ['repository', 'domain']) {
    for (const profile of profiles ?? []) {
      if (profile?.kind !== kind) continue
      const directory = profile?.specification?.directory
      if (typeof directory !== 'string' || !directory) continue
      // 검증을 거치지 않은 선언도 읽는다 — 쓸 수 없는 자리면 권하지 않고 무엇이 틀렸는지 말한다.
      const problem = findSpecificationDirectoryProblem(directory)
      return { directory, from: profile.id, writes, ...(problem ? { problem } : {}) }
    }
  }
  return { directory: DEFAULT_SPECIFICATION_DIRECTORY, from: null, writes }
}

/**
 * 게이트가 소비하는 증거 한 줄. 이 단계가 스스로 남기는 것과 사람이 주는 승인은 그렇다고 적는다 (ADR-0066 · ADR-0071).
 * @param {Array<{kind?: string}>} [leaves] 이 단계가 남긴다고 선언한 증거
 */
export function consumedLine(consumes, leaves) {
  const own = new Set((Array.isArray(leaves) ? leaves : []).map((e) => e?.kind).filter(Boolean))
  return (Array.isArray(consumes) ? consumes : [])
    .filter((kind) => typeof kind === 'string' && kind !== '')
    .map((kind) => {
      if (kind === 'approval-record') return `${kind} (사람이 준다)`
      return own.has(kind) ? `${kind} (이 단계가 남긴다)` : kind
    })
    .join(' · ')
}

/** 증거 파일이 없을 때의 한 줄. 앞 단계에 기대지 않는 단계에서는 파일이 없는 것이 정상이다 (ADR-0071). */
export function missingEvidenceLine(briefing, path) {
  const leans = ['dependsOn', 'expects', 'expectAnyOf'].some(
    (key) => Array.isArray(briefing?.[key]) && briefing[key].length > 0,
  )
  return leans
    ? `증거를 대조하지 않았다 — ${path}이 없다.`
    : `아직 적힌 증거가 없다 — 이 단계는 앞 단계의 증거에 기대지 않는다. ${path}은 첫 기록 때 생긴다.`
}

export function buildStepBriefing({ workflow, stepId, capabilities, profiles, gates, evidence, evidenceVocabulary, evidencePositions }) {
  const steps = workflow?.steps ?? []
  const index = steps.findIndex((s) => s?.id === stepId)
  // 워크플로 파일에 없으면 팩이 끼운 단계일 수 있다.
  if (index === -1) return insertedStepBriefing({ workflow, stepId, capabilities, profiles, gates, evidence, evidenceVocabulary, evidencePositions })

  const step = steps[index]
  const capability = capabilities?.get(step.capability)
  const variant = capability?.variants?.[step.variant]

  const anyOfMatches = evidence
    ? (step.expectAnyOf ?? []).map((g) => matchExpectations(evidence, g?.conditions))
    : null

  const matches = evidence ? matchExpectations(evidence, step.expect) : null
  const passThrough = passThroughOf(step, anyOfMatches, matches)
  const crossCheck = crossCheckTarget({
    capability: step.capability,
    evidence,
    filePatterns: testLayerFor('integration', profiles)?.filePatterns,
  })

  const declaredKinds = (variant?.evidence ?? capability?.evidence ?? []).map((e) => e?.kind)
  const approval = approvalOf(passThrough, evidence)
  const approvalNotice = approvalNoticeOf({ capability: step.capability, declaredKinds, evidence })
  const deviationNotice = deviationNoticeOf({
    order: fileOrderWithInsertions(workflow, profiles),
    stepId: step.id,
    capability: step.capability,
    evidence,
    refreezeSteps: refreezeStepsOf(workflow, capabilities, profiles),
    positions: evidencePositions,
  })
  const recordStep =
    approval !== null || approvalNotice || deviationNotice ? (applicabilityJudgeStep(steps, capabilities) ?? step.id) : null
  const speaksE2eApproval =
    (approval !== null && passThrough?.layer === 'e2e') || !!approvalNotice?.layers?.includes('e2e')
  const exemption = speaksE2eApproval ? exemptionTarget({ profiles, evidence }) : null
  const staleNotice = staleNoticeFor({ workflow, capabilities, profiles, evidence, matches, anyOfMatches, capability: step.capability })
  const mootCandidates =
    passThrough === null && isMootRedStep(workflow, stepId)
      ? mootCandidatesOf({
          order: fileOrderWithInsertions(workflow, profiles),
          stepId,
          evidence,
          positions: evidencePositions,
        })
      : null

  const unitInput = { steps, evidence }
  const unitJudge = unitEscapeJudge(steps)
  const noCheckJudge = allLayersSkippedBy(unitInput)
  const unitPending = unitSkipPendingOf({ step, steps, evidence, passThrough })
  const shortage = step.capability === 'review' ? unitSkipProblems(unitInput) : null
  const unitCrossCheck = unitCrossCheckTarget({
    capability: step.capability,
    evidence,
    filePatterns: testLayerFor('unit', profiles)?.filePatterns,
    otherPatterns: ['ui', 'integration', 'e2e'].flatMap((layer) => testLayerFor(layer, profiles)?.filePatterns ?? []),
  })
  const unitBlock = unitVerdictBlock({ steps, evidence, judge: applicabilityJudgeStep(steps, capabilities) })

  const requested = flowRequestedEvidence(steps, step.id, declaredKinds)
  const ownRerun = rerunFor(capability, variant, profiles, evidence)
  const standIn = ownRerun === null ? standInFor(capability, requested) : null
  const declaredEvidence = (variant?.evidence ?? capability?.evidence ?? []).map((e) =>
    e?.kind && evidenceVocabulary?.[e.kind]?.statuses ? { ...e, statuses: evidenceVocabulary[e.kind].statuses } : e,
  )
  const declaredCompletion = variant?.completion ?? capability?.completion ?? null
  const testCounts = testCountsFor(steps, matches, anyOfMatches, evidence)

  return {
    workflow: workflow.id,
    step: step.id,
    // Git 단계는 진행 순서에 없다 — 번호 없이 null.
    position: stepPosition(workflow, step.id, profiles),
    capability: step.capability ?? null,
    variant: step.variant ?? null,
    title: variant?.title ?? capability?.title ?? null,
    agents: (capability?.entrypoints?.agents ?? []).filter(Boolean).map((a) => ({
      id: a.id,
      background: !!a.background,
      isolation: a.isolation ?? 'none',
      // 도구를 하나도 주지 않은 역할. 파일을 쓰지 못한다.
      ...(Array.isArray(a.tools) && a.tools.length === 0 ? { toolless: true } : {}),
      // 쓰는 도구를 선언하지 않은 역할. memory를 선언했으면 실행 환경이 쓰기 도구를 더한다.
      ...(Array.isArray(a.tools) && a.tools.length > 0 && !a.tools.some((t) => WRITE_TOOLS.includes(t))
        ? a.memory
          ? { memoryWrites: true }
          : { readOnly: true }
        : {}),
    })),
    trigger: step.trigger ?? null,
    command: commandFor(variant, profiles),
    // 요구사항 단계에 넘길 프로파일의 사실 (ADR-0069).
    ...(step.capability === REQUIREMENTS_CAPABILITY && hasNoUiLayer(profiles) ? { noUiLayer: true } : {}),
    ...(crossCheck ? { crossCheck } : {}),
    ...(exemption ? { exemption } : {}),
    ...(approvalNotice ? { approvalNotice: { ...approvalNotice, recordStep } } : {}),
    ...(deviationNotice ? { deviationNotice: { ...deviationNotice, recordStep } } : {}),
    ...(staleNotice ? { staleNotice } : {}),
    ...(mootCandidates ? { mootCandidates: lacksEarlierRed(unitInput) ? { candidates: [] } : mootCandidates } : {}),
    ...(noCheckJudge ? { noCheck: { judge: noCheckJudge } } : {}),
    ...(unitPending ? { unitSkip: { pending: unitPending } } : {}),
    ...(shortage?.length ? { unitShortage: { problems: shortage, judge: unitJudge } } : {}),
    ...(unitCrossCheck ? { unitCrossCheck } : {}),
    baselineFailures: baselineFailuresFor(steps, step, step.capability, evidence),
    baselineComparisons: baselineComparisonsFor(steps, matches, anyOfMatches, evidence),
    ...(testCounts ? { testCounts } : {}),
    refreezeRedNotice: Array.isArray(evidence)
      ? refreezeRedNoticeOf({ steps, stepId: step.id, capabilities, evidence })
      : null,
    rerun: standIn ? rerunFor(capability, standIn.sibling, profiles, evidence) : ownRerun,
    ...(standIn ? { rerunStandsIn: { kind: standIn.kind, title: standIn.sibling.title } } : {}),
    lintBeforeRecord: (variant?.lintCommand ?? capability?.lintCommand) === 'before-record' ? lintCommandFor(profiles) : null,
    testLayer: testLayerFor(step.variant, profiles),
    specification: specificationFor(capability, variant, profiles),
    dependsOn: step.dependsOn ?? [],
    gates: gateNames(step.gate).map((name) => ({
      name,
      ...parseGateHeader(gates?.get(name)),
    })),
    expects: step.expect ?? [],
    expectAnyOf: step.expectAnyOf ?? [],
    // 증거를 안 넘기면 대조하지 않는다.
    matches,
    anyOfMatches,
    passThrough,
    approval,
    ...(approval !== null ? { approvalRecordStep: recordStep } : {}),
    neededBy: neededByOf(steps, step.id),
    blocked: [...blockedByJudgement(steps, evidence), ...(unitBlock ? [unitBlock] : [])],
    external: externalConditions(step, declaredKinds),
    assumed: Array.isArray(workflow.assumes) ? workflow.assumes : [],
    requires: variant?.requires ?? capability?.requires ?? [],
    skippedTokens: unitSkippedTokens(unitInput),
    // 허용 status를 함께 낸다 (ADR-0052).
    evidence: [
      ...declaredEvidence,
      ...requested.map(({ kind }) => ({
        kind,
        required: true,
        artifactRequired: true,
        flowRequested: true,
        ...(evidenceVocabulary?.[kind]?.statuses ? { statuses: evidenceVocabulary[kind].statuses } : {}),
      })),
    ],
    completion:
      requested.length > 0
        ? {
            ...declaredCompletion,
            requiresEvidence: [...(declaredCompletion?.requiresEvidence ?? []), ...requested.map((r) => r.kind)],
          }
        : declaredCompletion,
    produces: step.produces ?? variant?.produces ?? [],
    skippable: !!step.skippable,
    insertions: insertionsFor(workflow.id, step, profiles),
  }
}

/**
 * 팩이 끼운 단계의 브리핑. 그런 단계가 없으면 null.
 * `before` · `parallel-with`는 앵커의 선행 단계 · 게이트 · 전이 조건을 그대로 받고, `after`는 앵커 단계가 끝난 뒤에 돈다.
 */
function insertedStepBriefing({ workflow, stepId, capabilities, profiles, gates, evidence, evidenceVocabulary, evidencePositions }) {
  const inserted = insertedStep(workflow, stepId, profiles)
  if (!inserted) return null
  const anchor = inserted.anchor
  const sharesEntry = inserted.mode !== 'after'
  const expects = sharesEntry ? (anchor.expect ?? []) : []
  const expectAnyOf = sharesEntry ? (anchor.expectAnyOf ?? []) : []
  const deviationNotice = deviationNoticeOf({
    order: fileOrderWithInsertions(workflow, profiles),
    stepId: inserted.id,
    capability: inserted.capability ?? null,
    evidence,
    refreezeSteps: refreezeStepsOf(workflow, capabilities, profiles),
    positions: evidencePositions,
  })
  const matches = evidence ? matchExpectations(evidence, expects) : null
  const anyOfMatches = evidence ? expectAnyOf.map((g) => matchExpectations(evidence, g?.conditions)) : null
  const staleNotice = staleNoticeFor({ workflow, capabilities, profiles, evidence, matches, anyOfMatches, capability: null })
  return {
    workflow: workflow.id,
    step: inserted.id,
    position: stepPosition(workflow, inserted.id, profiles),
    inserted: { by: inserted.profile, mode: inserted.mode ?? null, anchor: anchor.id, runner: inserted.runner ?? null, note: inserted.note ?? null },
    capability: null,
    variant: null,
    title: null,
    agents: [],
    trigger: null,
    command: null,
    testLayer: null,
    dependsOn: sharesEntry ? (anchor.dependsOn ?? []) : [anchor.id],
    gates: (sharesEntry ? gateNames(anchor.gate) : []).map((name) => ({ name, ...parseGateHeader(gates?.get(name)) })),
    expects,
    expectAnyOf,
    matches,
    anyOfMatches,
    requires: [],
    // 계약의 기본값은 필수다. 읽을 때 기본값을 채우지 않으므로 여기서 채운다.
    evidence: inserted.evidence
      .filter((e) => e !== null && typeof e === 'object')
      .map((e) => ({
        ...e,
        required: e.required ?? true,
        ...(e.kind && evidenceVocabulary?.[e.kind]?.statuses ? { statuses: evidenceVocabulary[e.kind].statuses } : {}),
      })),
    completion: inserted.completion,
    produces: inserted.produces,
    skippable: false,
    insertions: [],
    ...(deviationNotice ? { deviationNotice: { ...deviationNotice, recordStep: inserted.id } } : {}),
    ...(staleNotice ? { staleNotice } : {}),
  }
}

/** 워크플로에 있는 단계 id. */
export function stepIds(workflow) {
  return (workflow?.steps ?? []).map((s) => s?.id).filter(Boolean)
}

/** 워크플로 파일의 순서에 팩이 끼운 단계를 제자리에 넣은 단계 id의 목록. Git 단계도 든다. */
export function fileOrderWithInsertions(workflow, profiles) {
  const order = []
  for (const step of workflow?.steps ?? []) {
    if (!step?.id) continue
    const inserted = insertionsFor(workflow?.id, step, profiles).filter((i) => i?.id)
    order.push(...inserted.filter((i) => i.mode === 'before').map((i) => i.id))
    order.push(step.id)
    order.push(...inserted.filter((i) => i.mode !== 'before').map((i) => i.id))
  }
  return order
}

/** 이 흐름에서 레코드가 가리킬 수 있는 단계 — 워크플로의 단계와 팩이 끼운 단계 (ADR-0052). */
export function knownStepIds(workflow, profiles) {
  const ids = new Set(stepIds(workflow))
  for (const step of workflow?.steps ?? []) {
    for (const insertion of insertionsFor(workflow?.id, step, profiles)) {
      if (insertion.id) ids.add(insertion.id)
    }
  }
  return [...ids]
}

/** 진행 순서 — 단계 id의 목록. 팩이 끼운 단계를 넣고 Git 단계를 뺀다 (ADR-0043). */
function progressOrder(workflow, profiles) {
  const steps = Array.isArray(workflow?.steps) ? workflow.steps : []
  // 앵커 단계(첫 번째로 맞는 것)별로 끼운 단계를 선언 순서대로 모은다. 같은 id는 한 번만.
  const before = new Map()
  const after = new Map()
  const placed = new Set()
  const own = new Set(steps.map((step) => step?.id))
  for (const profile of Array.isArray(profiles) ? profiles : []) {
    for (const extension of profile?.workflowExtensions ?? []) {
      if (!extensionApplies(extension, workflow?.id)) continue
      for (const insert of extension?.insert ?? []) {
        if (typeof insert?.id !== 'string' || !insert.id || placed.has(insert.id)) continue
        // 흐름에 이미 있는 id면 세지 않는다 — 그 id의 안내는 흐름의 단계를 고른다.
        if (own.has(insert.id)) continue
        const anchor = steps.find((step) => step && anchoredAt(step, insert))
        if (!anchor) continue
        placed.add(insert.id)
        const bucket = insert.mode === 'before' ? before : after
        if (!bucket.has(anchor)) bucket.set(anchor, [])
        bucket.get(anchor).push(insert.id)
      }
    }
  }
  const order = []
  const seen = new Set()
  const push = (id) => {
    if (seen.has(id)) return
    seen.add(id)
    order.push(id)
  }
  for (const step of steps) {
    if (!step) continue
    for (const id of before.get(step) ?? []) push(id)
    if (typeof step.id === 'string' && step.capability !== 'git-operations') push(step.id)
    for (const id of after.get(step) ?? []) push(id)
  }
  return order
}

/**
 * 진행 순서에서 단계의 자리. Git 단계이거나 워크플로에도 끼운 단계에도 없는 id면 null.
 * @returns {{ index: number, total: number } | null}
 */
export function stepPosition(workflow, stepId, profiles) {
  const order = progressOrder(workflow, profiles)
  const at = order.indexOf(stepId)
  return at === -1 ? null : { index: at + 1, total: order.length }
}

/**
 * 진행 순서에서 이 단계 뒤의 단계 id. 진행 순서에 없는 단계면 빈 배열.
 * @returns {string[]}
 */
export function stepsAfter(workflow, stepId, profiles) {
  const order = progressOrder(workflow, profiles)
  const at = order.indexOf(stepId)
  return at === -1 ? [] : order.slice(at + 1)
}

/**
 * 넘어가는 단계를 묶을 때 이 안내의 자리.
 * @param {object|null|undefined} b buildStepBriefing이 낸 안내(CLI가 exemption을 채운 뒤)
 * @returns {{role: 'work'} | {role: 'pass'} | {role: 'stop', reasons: Array<'blocked'|'approval'|'deviation'|'stale'|'entry'>}}
 */
export function bundleRoleOf(b) {
  if (!b || typeof b !== 'object') return { role: 'work' }
  if (!b.passThrough) {
    const pending = b.unitSkip?.pending
    return pending ? { role: 'stop', reasons: [pending.reason] } : { role: 'work' }
  }
  const exempt = b.passThrough.layer === 'e2e' && findExemption(b.exemption)?.exempt === true
  const deviation = b.deviationNotice
  const reasons = [
    ((Array.isArray(b.blocked) && b.blocked.length > 0) || b.noCheck) && 'blocked',
    b.approval === 'missing' && !exempt && 'approval',
    Array.isArray(deviation?.records) && deviation.records.length > 0 && deviation.approval !== 'granted' && 'deviation',
    b.staleNotice && 'stale',
  ].filter(Boolean)
  return reasons.length > 0 ? { role: 'stop', reasons } : { role: 'pass' }
}

/**
 * 묶인 단계 아래에 그대로 낼 알림 줄. 그 단계를 따로 부른 안내가 내는 같은 줄이고, 빈 줄은 뺀다.
 * @returns {string[]}
 */
export function passThroughNoticeLines(b) {
  if (!b || typeof b !== 'object') return []
  return [...noticeLinesOf(b), ...passThroughApprovalLines(b)].flatMap((line) => line.split('\n')).filter((line) => line !== '')
}

/**
 * @param {object} start 부른 단계의 안내
 * @param {object[]} following 진행 순서로 그 뒤 단계들의 안내. 첫 'pass'가 아닌 것 뒤는 보지 않는다
 * @returns {null | {steps: Array<{step: string, reason: 'not-applicable'|'moot', layer: string, notices: string[]}>, next: null | {step: string, stop: null | Array<'blocked'|'approval'|'deviation'|'stale'|'entry'>}}}
 */
export function passThroughBundleOf(start, following) {
  if (bundleRoleOf(start).role !== 'pass') return null
  return bundleAfter(following)
}

/**
 * 진행 순서로 뒤 단계 안내들을 보고, 할 일이 있는 단계 앞까지 넘어가는 단계를 모은다.
 * @param {object[]} following 진행 순서로 뒤 단계들의 안내. 첫 'pass'가 아닌 것 뒤는 보지 않는다
 * @returns {{steps: Array<{step: string, reason: 'not-applicable'|'moot', layer: string, notices: string[]}>, next: null | {step: string, stop: null | Array<'blocked'|'approval'|'deviation'|'stale'|'entry'>}}}
 */
export function bundleAfter(following) {
  const steps = []
  for (const f of Array.isArray(following) ? following : []) {
    const role = bundleRoleOf(f)
    if (role.role === 'pass') {
      steps.push({ step: f.step, reason: f.passThrough.reason, layer: f.passThrough.layer, notices: passThroughNoticeLines(f) })
      continue
    }
    return { steps, next: { step: f?.step, stop: role.role === 'stop' ? role.reasons : null } }
  }
  return { steps, next: null }
}

export const RECORD_NEXT_HINT =
  '             --next를 끝에 붙이면 적은 뒤 다음에 할 일이 있는 단계의 안내가 이어서 나온다 — 이 단계의 마지막 기록에 붙인다'

const PASS_REASON_TEXT = {
  'not-applicable': (layer) => `${layer} 계층 해당 없음 (ADR-0038)`,
  moot: (layer) => `${layer} 계층의 테스트가 처음부터 통과했다 (ADR-0056)`,
}

const STOP_REASON_TEXT = {
  blocked: '판정이 이 흐름의 뒤 단계와 어긋난다 (ADR-0067)',
  approval: '사람의 승인 기록이 없다 (ADR-0066)',
  deviation: '승인되지 않은 계약 이탈 기록이 있다 (ADR-0078)',
  stale: '앞 단계를 다시 한 뒤로 이 단계의 근거가 낡았을 수 있다 (ADR-0080)',
  entry: '먼저 있어야 하는 기록이 아직 없다 (ADR-0087)',
}

/**
 * 묶음의 줄. 묶음이 없으면 빈 배열.
 * @param {ReturnType<typeof passThroughBundleOf>|undefined} bundle
 * @param {string} workflowId
 * @param {string} [selectors] recordSelectors가 낸 꼬리
 * @returns {string[]}
 */
export function renderPassThroughBundle(bundle, workflowId, selectors = '') {
  if (!bundle || typeof bundle !== 'object') return []
  const out = ['']
  const steps = Array.isArray(bundle.steps) ? bundle.steps : []
  if (steps.length > 0) {
    out.push(`이어서 넘어가는 단계  (${steps.length}개)`)
    for (const s of steps) {
      out.push(`  ${s.step} — ${PASS_REASON_TEXT[s.reason]?.(s.layer) ?? s.reason}`)
      for (const line of s.notices ?? []) out.push(`    ${line}`)
    }
  }
  const next = bundle.next
  if (!next) {
    out.push('다음 단계  없다 — 진행 순서가 여기서 끝난다. Git 단계는 따로 부른다')
    return out
  }
  out.push(
    next.stop
      ? `다음 단계  ${next.step} — 넘어가는 단계이지만 여기서 멈춘다: ${next.stop.map((r) => STOP_REASON_TEXT[r] ?? r).join(' · ')}`
      : `다음 단계  ${next.step} — 할 일이 있다`,
    `  npm run step -- ${workflowId} ${next.step}${selectors}`,
  )
  return out
}

/** 「넘어간다」 구간 앞에 나오는 알림 줄. 면제가 성립하면 승인 묶음에서 e2e를 뺀다. */
function noticeLinesOf(b) {
  const out = []
  out.push(...renderCrossCheck(findCrossCheck(b.crossCheck)))
  out.push(...renderUnitCrossCheck(findUnitCrossCheck(b.unitCrossCheck)))
  const exemption = findExemption(b.exemption)
  let approvalNotice = b.approvalNotice
  if (exemption?.exempt === true && approvalNotice) {
    const layers = (approvalNotice.layers ?? []).filter((layer) => layer !== 'e2e')
    approvalNotice = layers.length > 0 ? { ...approvalNotice, layers } : null
  }
  const approvalLines = renderApprovalNotice(approvalNotice, b.workflow, recordSelectors(b))
  if (exemption?.exempt === false && approvalLines.length > 0) approvalLines.push(`  ${refusalLine(exemption)}`)
  out.push(...approvalLines)
  out.push(...renderExemptionNotice(exemption, b.capability === 'review'))
  out.push(...renderDeviationNotice(b.deviationNotice, b.workflow, recordSelectors(b)))
  out.push(...renderStaleNotice(b.staleNotice))
  return out
}

/** 「넘어간다」 구간의 고정 두 줄 뒤에 나오는 면제 · 승인 줄. */
function passThroughApprovalLines(b) {
  if (!b.passThrough) return []
  const out = []
  const exemption = findExemption(b.exemption)
  const recordStep = typeof b.approvalRecordStep === 'string' && b.approvalRecordStep !== '' ? b.approvalRecordStep : b.step
  const e2ePass = b.passThrough.layer === 'e2e'
  if (e2ePass && exemption?.exempt === true) {
    out.push(bullet([exemptLine(exemption)]))
  } else {
    if (b.approval === 'granted') out.push(bullet(['✓ 사람의 승인 기록이 있다 (approval-record = granted)']))
    if (b.approval === 'missing') {
      out.push(
        bullet([
          '⚠ 사람의 승인 기록이 없다 — 이 계층의 해당 없음은 approval-record = granted가 있어야 판정을 통과한다',
          `  적는 법  npm run record -- ${b.workflow} ${recordStep} approval-record granted --summary "<누가 언제 승인했나>" --artifact <경로>${recordSelectors(b)}`,
        ]),
      )
    }
    if (e2ePass && exemption?.exempt === false) out.push(bullet([refusalLine(exemption)]))
  }
  return out
}

/**
 * 끼워 넣은 단계 하나의 선언.
 * @returns {{id: string, evidence: object[], produces: string[], runner?: string, profile: string, mode?: string, anchor: object, completion: object|null, note?: string}|null}
 */
export function insertedStep(workflow, stepId, profiles) {
  for (const profile of profiles ?? []) {
    for (const extension of profile?.workflowExtensions ?? []) {
      if (!extensionApplies(extension, workflow?.id)) continue
      for (const insert of extension?.insert ?? []) {
        if (insert?.id !== stepId) continue
        const anchor = (workflow?.steps ?? []).find((step) => anchoredAt(step, insert))
        if (!anchor) continue
        return {
          id: insert.id,
          evidence: Array.isArray(insert.evidence) ? insert.evidence : [],
          produces: Array.isArray(insert.produces) ? insert.produces : [],
          runner: insert.runner,
          profile: profile.id,
          mode: insert.mode,
          anchor,
          completion: insert.completion ?? null,
          note: typeof insert.note === 'string' ? insert.note : undefined,
        }
      }
    }
  }
  return null
}

const bullet = (lines) => lines.map((l) => `  ${l}`).join('\n')

/** unit이 해당 없음인데 아직 넘어갈 수 없는 단계의 구역. */
function renderUnitPending(b) {
  const pending = b.unitSkip?.pending
  if (!pending) return []
  const why =
    pending.reason === 'approval'
      ? [
          '⚠ 사람의 승인 기록이 없다 — unit 계층의 해당 없음은 approval-record = granted가 있어야 넘어간다 (ADR-0087)',
          `  적는 법  npm run record -- ${b.workflow} ${pending.judge} approval-record granted --summary "<누가 언제 승인했나>" --artifact <경로>${recordSelectors(b)}`,
        ]
      : ['⚠ 넘어가기 전에 있어야 하는 기록이 없다 — 아래 「먼저 있어야 하는 것」을 본다']
  return [
    '',
    'unit 계층이 해당 없음으로 판정됐다 — 아직 넘어갈 수 없다',
    ...why.map((line) => bullet([line])),
    bullet(['이 단계를 수행하지 않고 증거도 남기지 않는다.']),
  ]
}

/** 판정 단계에 보이는, unit을 넘어간 변경의 모자란 것. */
function renderUnitShortage(b) {
  const shortage = b.unitShortage
  if (!shortage || b.noCheck) return []
  return [
    '',
    '⚠ 판정으로 갈 수 없다 — unit 계층을 넘어간 변경인데 확인이 모자란다 (ADR-0087)',
    ...shortage.problems.map((p) => `  · ${unitSkipProblemText(p, shortage.judge)}`),
    '  이대로는 review-verdict = passed를 기록 명령이 거절한다',
  ]
}

// 조건이 보는 kind가 다른 값이나 다른 단계로 적혀 있을 때 그 값을 말한다 (ADR-0069).
function mismatchOf(match) {
  const actual = match?.actual
  if (!actual) return '그 kind는 있는데 status나 단계가 다르다'
  const wanted = match.expectation ?? {}
  const elsewhere = !!wanted.from && !!actual.step && actual.step !== wanted.from
  // 둘 다 다르면 둘 다 말한다.
  if (actual.status !== wanted.status && elsewhere) {
    return `${actual.status} 로 기록돼 있고 단계도 다르다 (${actual.step}) — ${wanted.from} 단계의 ${wanted.status} 여야 성립한다`
  }
  if (actual.status !== wanted.status) {
    return `${actual.status} 로 기록돼 있다${actual.step ? ` (${actual.step})` : ''} — ${wanted.status} 여야 성립한다`
  }
  return `${actual.status} 로 기록돼 있지만 단계가 다르다${actual.step ? ` (${actual.step})` : ''}`
}

/** 옮겨 적은 원본의 덧붙임 절 제목. */
export const TRANSCRIPTION_ADDENDUM_HEADING = '## 덧붙인 것'

const INDENT = ' '.repeat(13)
const nonEmpty = (v) => typeof v === 'string' && v !== ''

/** 「적는 법」 줄에 채울 kind와 status. 정해지지 않았으면 null. */
export function fixedKindStatus(evidence) {
  if (!Array.isArray(evidence)) return null
  const items = evidence.filter((e) => e && typeof e === 'object' && nonEmpty(e.kind))
  const kinds = new Set(items.map((e) => e.kind))
  if (kinds.size !== 1) return null
  const [kind] = kinds
  const declared = items.find((e) => Array.isArray(e.statuses))
  if (!declared || declared.statuses.length !== 1 || !nonEmpty(declared.statuses[0])) return null
  return { kind, status: declared.statuses[0] }
}

/** `return-<step>.md`, 있으면 -2부터 비어 있는 첫 이름. step이 비어 있지 않은 문자열이 아니면 null. */
export function transcriptionFileName(step, existing) {
  if (!nonEmpty(step)) return null
  const base = `return-${step}`
  if (!Array.isArray(existing)) return `${base}.md`
  const taken = new Set(existing.filter((n) => typeof n === 'string'))
  if (!taken.has(`${base}.md`)) return `${base}.md`
  let n = 2
  while (taken.has(`${base}-${n}.md`)) n++
  return `${base}-${n}.md`
}

/** 옮겨 적은 원본의 첫 줄. 빈 값은 자리표시로 채운다. */
export function transcriptionHeader({ agent, step, date } = {}) {
  return `옮겨 적음 — ${nonEmpty(agent) ? agent : '<역할 agent id>'}의 반환 · 단계 ${nonEmpty(step) ? step : '<단계 id>'} · ${nonEmpty(date) ? date : '<YYYY-MM-DD>'}`
}

/** 「돌리는 법」 줄이 하나라도 나오는 안내인가. renderStepBriefing이 그 줄을 내는 조건과 같다. */
export function hasExecOriginal(b) {
  if (!b || typeof b !== 'object') return false
  if (b.command && !b.passThrough && execInvocations(b.command, b).length > 0) return true
  return (
    Array.isArray(b.rerun) &&
    b.rerun.some((layer) => layer && !layer.notApplicable && execInvocations(layer, b, layer.layer).length > 0)
  )
}

const HUMAN_APPROVAL_LINE = `${INDENT}역할이 「사람의 승인 필요」로 막혔다고 반환하면 사용자에게 그것만 따로 묻는다. 받아들인 요구사항 · 추론 확인 · 부른 쪽의 판단은 승인이 아니다. 답할 사람이 없으면 막힌 것을 알리고 흐름을 멈춘다 — 역할에게 그 절을 고치게 하지 않고, contract-diff를 적지 않고, 다음 단계로 가지 않는다 (ADR-0094)`

/** 역할의 `agent:` 줄 바로 아래에 낼 줄들. */
export function transcriptionLines(agent, { step, leavesArtifact, execOriginal, existing } = {}) {
  if (!leavesArtifact || !agent) return []
  const s = nonEmpty(step) ? step : '<단계 id>'
  const a = nonEmpty(agent.id) ? agent.id : '<역할 agent id>'
  const name = transcriptionFileName(step, existing) ?? `return-${s}.md`
  const how = `${INDENT}옮겨 적을 때  실행 폴더의 ${name} — 첫 줄 「${transcriptionHeader({ agent: a, step: s })}」, 반환 본문은 고치지 않는다, 부른 쪽이 더한 것은 본문 뒤 「${TRANSCRIPTION_ADDENDUM_HEADING}」 절에만 (docs/operations.md §1.4.2)`
  if (agent.toolless) {
    return [
      `${INDENT}도구가 없다 — 글로 반환한다. 증거 원본 파일은 부른 쪽이 반환을 그대로 옮겨 적는다`,
      `${INDENT}읽을 것도 파일 경로가 아니라 글로 넘긴다`,
      `${INDENT}넘기는 글은 요청 원문과 그 뒤 사용자가 준 답 · 확인, 프로파일이 선언한 사실뿐이다 — 그 글을 만들려고 제품 코드 · 테스트를 읽지 않고, 원인이나 코드 위치를 묻지 않는다. 코드 조사는 뒤 단계의 역할이 한다 (ADR-0090)`,
      how,
    ]
  }
  if (agent.readOnly && execOriginal) {
    return [
      `${INDENT}Write · Edit 도구가 없다 — test.<layer>.result · test.<layer>.red-proof · test.final.result의 원본은 npm run exec이 쓴 실행 출력 파일로 충분하다. 해석은 기록의 summary에 적는다`,
      `${INDENT}해석이 summary 한 줄에 다 들어가지 않거나 npm run exec이 원본을 쓰지 못했으면 부른 쪽이 반환을 그대로 옮겨 적는다`,
      how,
    ]
  }
  if (agent.readOnly) {
    return [`${INDENT}Write · Edit 도구가 없다 — 역할이 증거 원본 파일을 남기지 않았으면 부른 쪽이 반환을 그대로 옮겨 적는다`, how]
  }
  if (agent.memoryWrites) {
    return [
      `${INDENT}Write · Edit를 선언하지 않았지만 메모리 설정 때문에 Claude Code 실행 환경이 쓰기 도구를 준다 — 역할이 증거 원본 파일을 남기지 않았으면 부른 쪽이 반환을 그대로 옮겨 적는다`,
      how,
    ]
  }
  return []
}

export function renderStepBriefing(b) {
  if (!b) return ''
  const out = []

  if (b.inserted) {
    const where = { before: '앞', after: '뒤', 'parallel-with': '와 함께' }[b.inserted.mode] ?? b.inserted.mode ?? '?'
    const number = b.position ? ` ${b.position.index}/${b.position.total}` : ''
    out.push(`단계  ${b.step}   (${b.workflow}${number} · 팩이 끼운 단계 — ${b.inserted.anchor} ${where})`)
    out.push(`실행자  ${b.inserted.runner ?? '?'}   (팩 목록 ${b.inserted.by})`)
    // 공백뿐인 메모는 빈 줄로 찍힌다.
    const note = b.inserted.note?.trim().split('\n')[0]
    if (note) out.push(bullet([note]))
  } else {
    // position이 null인지만 본다 — Git 단계인지 다시 계산하지 않는다.
    const place = b.position ? ` ${b.position.index}/${b.position.total}` : ' · Git 단계'
    out.push(`단계  ${b.step}   (${b.workflow}${place})`)
  }
  if (b.capability) {
    const what = b.variant ? `${b.capability} / ${b.variant}` : b.capability
    out.push(`역할  ${what}${b.title ? ` — ${b.title}` : ''}`)
    for (const agent of b.agents) {
      const flags = [agent.background && 'background', `isolation: ${agent.isolation}`, '사용자가 정하지 않았으면 모델을 지정하지 않고 부른다'].filter(Boolean)
      out.push(`      agent: ${agent.id}  (${flags.join(' · ')})`)
      const leavesArtifact = Array.isArray(b.evidence) && b.evidence.some((e) => e?.artifactRequired)
      out.push(...transcriptionLines(agent, { step: b.step, leavesArtifact, execOriginal: hasExecOriginal(b), existing: b.existingArtifacts }))
    }
    if (b.agents.length > 0 && b.evidence?.some((e) => e?.kind === 'contract-diff')) out.push(HUMAN_APPROVAL_LINE)
  }
  if (b.trigger) out.push(`실행  ${b.trigger}${b.skippable ? ' · 생략 가능 (사유를 증거로)' : ''}`)

  if (b.noUiLayer) {
    out.push('', '프로파일이 말하는 것  (역할에게 그대로 넘긴다)')
    out.push(bullet(['화면 계층 명령(test.ui)이 없다 — 화면 없는 저장소다']))
    out.push(bullet(['target 슬롯은 「화면 없음」으로 채운다. 프로파일이 선언한 사실이라 추론으로 세지 않는다 (ADR-0069)']))
  }

  // 판정이 이 흐름의 뒤 단계와 어긋난다. 어느 단계의 안내에서든 맨 위에 말한다.
  const blocks = b.blocked ?? []
  const stuck = blocks.length > 0 || !!b.noCheck
  const judgedHere = blocks.some((block) => block.from === b.step) || (!!b.noCheck && b.noCheck.judge === b.step)
  const halted = stuck && !judgedHere
  if (stuck) {
    out.push('', '⚠ 이 흐름으로는 끝까지 갈 수 없다')
    for (const block of blocks) {
      out.push(
        bullet([
          `${block.evidence} 가 ${block.actual} 로 판정됐는데 ${block.step} 단계는 ${block.wanted} 여야 열린다`,
        ]),
      )
    }
    if (b.noCheck) {
      out.push(bullet(['네 계층(unit · ui · integration · e2e)이 모두 해당 없음으로 판정됐다 — 승인이 있어도 판정으로 갈 수 없다 (ADR-0087)']))
      out.push(bullet(['바뀐 것을 확인할 계층을 다시 판정하거나, 멈추고 사람에게 알린다']))
    }
    if (blocks.length > 0) {
      const move = blocks.some(
        (block) => block.evidence === 'documentation-impact' || block.evidence === 'test.unit.applicability',
      )
      out.push(
        bullet([
          move
            ? '판정을 굽히지 않는다. 여기서 멈추고 그 판정으로 끝까지 갈 수 있는 흐름으로 옮긴다 (ADR-0067 · ADR-0084).'
            : '판정을 굽히지 않는다. 여기서 멈추고 그 계층의 단계가 있는 흐름으로 옮긴다 (ADR-0045 · ADR-0067).',
        ]),
      )
    }
    // 판정을 낸 단계는 예외다 — 판정을 정정하려면 거기에 다시 적어야 한다.
    if (!judgedHere) out.push(bullet(['아래는 참고다. 이 단계를 수행하지 않고 증거도 남기지 않는다.']))
  }

  out.push(...renderUnitShortage(b))
  out.push(...noticeLinesOf(b))
  out.push(...renderRefreezeRedNotice(b.refreezeRedNotice))

  if (b.passThrough) {
    const why =
      b.passThrough.reason === 'not-applicable'
        ? `${b.passThrough.layer} 계층이 이 변경에 해당 없다고 판정됐다 (ADR-0038)`
        : `${b.passThrough.layer} 계층의 테스트가 처음부터 통과했다 — 고칠 것이 없다 (ADR-0056)`
    out.push('', '넘어간다 — 이 단계는 하지 않는다')
    out.push(bullet([why, '역할을 부르지 않고 증거도 남기지 않는다. 다음 단계로 간다.']))
    out.push(...passThroughApprovalLines(b))
  }
  out.push(...renderUnitPending(b))
  // 이 단계를 수행하지 않으면 돌릴 것도 남길 것도 없다.
  const idle = !!b.passThrough || !!b.unitSkip?.pending
  out.push(...renderPassThroughBundle(b.passThroughBundle, b.workflow, recordSelectors(b)))

  if (b.specification?.problem) {
    out.push('', b.specification.writes ? '계약을 둘 곳' : '계약이 있는 곳')
    out.push(
      bullet([
        `정할 수 없다 — ${b.specification.from}의 specification.directory "${b.specification.directory}"는 쓸 수 없는 자리다 (${b.specification.problem}).`,
        '프로파일을 저장소가 추적하는 상대 경로로 고친다. 그 전에는 계약을 쓰지 않는다 (ADR-0046).',
      ]),
    )
  } else if (b.specification) {
    out.push('', b.specification.writes ? '계약을 둘 곳' : '계약이 있는 곳')
    out.push(
      bullet([
        `${b.specification.directory.replace(/\/+$/, '')}/   ←  ${b.specification.from ?? '기본값 (프로파일이 정하지 않았다)'}`,
        ...(b.specification.writes
          ? ['커밋되는 자리다. 실행 기록 폴더(.harness/)에 쓰지 않는다 (ADR-0046).']
          : []),
      ]),
    )
  }

  if (b.command && !idle) {
    out.push('', '돌릴 명령')
    if (b.command.command || b.command.targets) {
      if (b.command.command) {
        out.push(bullet([`${b.command.command}${b.command.cwd ? `   (cwd: ${b.command.cwd})` : ''}`]))
      }
      if (b.command.targets) {
        out.push(bullet(['대상별 — 테스트 계획이 지목한 대상을 전부 돌린다 (ADR-0042)']))
        for (const target of b.command.targets) {
          const where = target.cwd ? `   (cwd: ${target.cwd})` : ''
          out.push(bullet([`  ${target.name.padEnd(10)} ${target.command ?? '— 명령이 채워지지 않았다'}${where}`]))
          if (target.description) out.push(bullet([`  ${''.padEnd(10)} ${target.description}`]))
        }
      }
      out.push(bullet([`commandKey: ${b.command.key}  ←  ${b.command.from}`]))
      const invocations = execInvocations(b.command, b)
      for (const line of invocations) out.push(bullet([`돌리는 법  ${line}`]))
      if (invocations.length > 0) {
        out.push(bullet([`${' '.repeat(11)}원본 파일과 종료 코드는 이 명령이 남기고 알린다 — 종료 코드는 「종료 코드:」 줄에서 읽는다 (ADR-0077)`]))
      }
    } else {
      out.push(bullet([`commandKey: ${b.command.key}  —  채워지지 않았다`]))
      out.push(
        bullet([
          b.command.sawCommands
            ? '      읽은 프로파일에 이 키가 없다. 다른 이름으로 선언했는지 본다'
            : '      --profile <경로>로 소비 저장소 프로파일을 함께 읽는다',
        ]),
      )
    }
  }

  if (b.rerun) {
    out.push('', '다시 돌릴 명령  (계층별)')
    if (b.rerunStandsIn) {
      const { kind, title } = b.rerunStandsIn
      out.push(bullet([`이 흐름에는 ${title} 단계가 없다 — 이 단계가 ${kind}도 남긴다 (ADR-0084)`]))
      out.push(
        bullet([
          `새로 쓴 테스트만 돌리지 않는다. 돌릴 명령이 green이면 아래를 전부 돌려 바꾼 코드와 관련된 테스트까지 넓힌다 — 결과를 ${kind}로 적는다`,
        ]),
      )
    }
    out.push(
      bullet([
        '· 명령(대상)마다 돈 테스트 수를 --count "<명령 키>[#<대상>] <수>"로 붙인다 — 통과와 실패를 더한 수다. skip · todo는 세지 않고, 러너가 수를 내지 않으면 수 자리에 unknown을 적는다 (ADR-0088)',
      ]),
    )
    for (const layer of b.rerun) {
      const name = layer.layer.padEnd(12)
      if (layer.notApplicable) {
        out.push(bullet([`${name} 해당 없음으로 판정됐다 — 돌리지 않는다`]))
        continue
      }
      if (layer.command) {
        out.push(bullet([`${name} ${layer.command}${layer.cwd ? `   (cwd: ${layer.cwd})` : ''}   ←  ${layer.from}`]))
      } else if (!layer.targets) {
        out.push(bullet([`${name} — ${layer.key} 명령이 없다. 해당 없음이거나 수동으로 검증한 계층이면 돌리지 않는다`]))
      }
      for (const target of layer.targets ?? []) {
        out.push(bullet([`${''.padEnd(12)} ${target.name}: ${target.command ?? '— 명령이 채워지지 않았다'}`]))
      }
      for (const line of execInvocations(layer, b, layer.layer)) out.push(bullet([`${''.padEnd(12)} 돌리는 법  ${line}`]))
      if (layer.regressionOnly) {
        out.push(
          bullet([
            `${''.padEnd(12)} 해당 없음으로 판정됐어도 돌린다 — 있던 테스트가 깨지지 않았는지 본다. 기준선부터 환경이 없어 돌지 못하면 수 자리에 unknown을 적는다 (ADR-0089)`,
          ]),
        )
        if (layer.targets) {
          out.push(bullet([`${''.padEnd(12)} 대상별 명령이면 위 대상을 전부 돌린다 — 계획에 적힌 대상이 없어도 된다 (ADR-0089)`]))
        }
      }
    }
    if (b.variant === 'baseline') {
      out.push(
        bullet([
          '· 첫 구현보다 먼저 기록한다 — 다음 단계의 기록이 생긴 뒤에는 기록 명령이 거절한다 (ADR-0085)',
          '· 실패가 있으면 failed로 적고 실패마다 --failure "<명령 키>[#<대상>] <실패 종류> <테스트 이름>"을 붙인다',
        ]),
      )
    } else out.push(bullet(['어느 트리에서 돌렸는지는 npm run record가 적는다 (ADR-0064).']))
  }

  out.push(...renderBaselineFailures(b.baselineFailures))

  if (b.testLayer && !idle) {
    out.push('', b.testLayer.suggested ? '이 계층의 규약  (제안)' : '이 계층의 규약')
    if (b.testLayer.suggested) {
      out.push(bullet([`이 저장소는 안 적었다. ${b.testLayer.from}이 쓰는 것을 보여준다`]))
    }
    if (b.testLayer.manual) out.push(bullet([`수동 — 러너가 없다 (${b.testLayer.from})`]))
    if (b.testLayer.libraries?.length) out.push(bullet([`라이브러리  ${b.testLayer.libraries.join(' · ')}`]))
    if (b.testLayer.filePatterns?.length) out.push(bullet([`파일        ${b.testLayer.filePatterns.join(' · ')}`]))
  }

  if (b.gates.length || b.expects.length || b.expectAnyOf.length || b.dependsOn.length) {
    out.push('', b.inserted && b.inserted.mode !== 'after' ? `먼저 있어야 하는 것  (${b.inserted.anchor} 단계와 같다)` : '먼저 있어야 하는 것')
    if (b.dependsOn.length) out.push(bullet([`선행 단계  ${b.dependsOn.join(' · ')}`]))
    for (const gate of b.gates) {
      out.push(bullet([`gate  ${gate.name}${gate.blocking ? '  (blocking)' : ''}`]))
      if (gate.consumes?.length) out.push(bullet([`      소비 증거  ${consumedLine(gate.consumes, b.evidence)}`]))
      out.push(bullet([`      workflows/gates/${gate.name}.md`]))
    }
    for (const [i, e] of b.expects.entries()) {
      if (!e?.evidence) continue
      out.push(bullet([`expect  ${e.evidence} = ${e.status}${e.from ? `  (from: ${e.from})` : ''}`]))
      const match = b.matches?.[i]
      if (!match) continue
      if (match.found) {
        out.push(bullet([`        ✓ 있다${match.found.summary ? ` — ${match.found.summary}` : ''}`]))
        const tree = compareTree(match.found, b.currentTree)
        if (tree === 'same') out.push(bullet(['        ✓ 지금 작업 트리에서 나온 것이다']))
        if (tree === 'different') {
          out.push(bullet(['        ⚠ 지금 작업 트리와 다른 트리에서 나왔다 — 그 뒤에 무엇인가 바뀌었다. 그 단계부터 다시 한다 (ADR-0043)']))
        }
        if (tree === 'missing') out.push(bullet(['        ⚠ tree가 없다 — 어느 트리의 것인지 대조할 수 없다']))
        if (tree === null && match.found.tree && b.currentTreeError) {
          out.push(bullet([`        ⚠ 지금 작업 트리를 구하지 못해 대조하지 않았다 — ${b.currentTreeError}`]))
        }
        const staleMark = b.staleNotice?.expects?.[i]
        if (staleMark) out.push(bullet([`        ${renderStaleMark(staleMark)}`]))
      } else if (match.superseded) out.push(bullet(['        ⚠ 있었는데 같은 단계의 나중 기록이 바꿨다']))
      else if (match.sameKind) {
        // 판정이 달라서 안 맞는 것이면 그 값을 말한다.
        const block = (b.blocked ?? []).find((x) => x.step === b.step && x.evidence === e.evidence)
        out.push(
          bullet([
            block
              ? `        ⚠ ${block.actual} 로 판정됐다 — 이 조건은 성립하지 않는다`
              : `        ⚠ ${mismatchOf(match)}`,
          ]),
        )
      }
      else out.push(bullet(['        ⚠ 없다']))
    }
    // 바깥 배열이 OR이고 각 묶음의 conditions가 AND다 (workflow.schema.json).
    if (b.expectAnyOf.length) {
      const satisfied = (b.anyOfMatches ?? []).some((g) => g.length && g.every((m) => m.found))
      const state = !b.anyOfMatches ? '' : satisfied ? ' — 성립했다' : ' — 아직 성립한 묶음이 없다'
      out.push(bullet([`expectAnyOf  아래 묶음 중 하나가 성립하면 된다${state}`]))
      for (const [gi, group] of b.expectAnyOf.entries()) {
        const conditions = (group?.conditions ?? [])
          .filter((e) => e?.evidence)
          .map((e) => `${e.evidence} = ${e.status}${e.from ? ` (from: ${e.from})` : ''}`)
          .join('  그리고  ')
        const groupMatches = b.anyOfMatches?.[gi]
        const mark = !groupMatches
          ? ''
          : groupMatches.length && groupMatches.every((m) => m.found)
            ? '  ✓'
            : // 다른 묶음이 성립했으면 이 묶음은 필요 없다. 경고로 읽히면 안 된다.
              satisfied
              ? ''
              : '  ⚠'
        out.push(bullet([`      · ${conditions}${mark}`]))
        if (mark === '  ✓') {
          for (const m of groupMatches ?? []) {
            const checked = treeCheckText(m.found, b)
            if (checked) out.push(bullet([`          ${m.expectation.evidence} — ${checked}`]))
          }
        }
        for (const [c, m] of (groupMatches ?? []).entries()) {
          const staleMark = b.staleNotice?.anyOf?.[gi]?.[c]
          if (staleMark) out.push(bullet([`          ${m.expectation.evidence} — ${renderStaleMark(staleMark)}`]))
        }
        // 다른 값으로 이미 적혀 있으면 그 값을 말한다.
        if (!satisfied) {
          for (const m of groupMatches ?? []) {
            if (!m.found && m.sameKind) out.push(bullet([`          ${m.expectation.evidence} — ${mismatchOf(m)}`]))
          }
        }
      }
    }
  }

  out.push(...renderBaselineComparisons(b.baselineComparisons, b.capability === 'review'))
  out.push(...renderTestCounts(b.testCounts, b.capability === 'review'))

  if (b.external?.length) {
    out.push('', '흐름 밖에서 오는 증거  (역할이 만들지 않는다 — 사람이 주거나 다른 흐름이 남긴다)')
    for (const e of b.external) {
      out.push(bullet([`${e.evidence} = ${e.status}`]))
      out.push(
        bullet([
          `  적는 법  npm run record -- ${b.workflow} ${b.step} ${e.evidence} ${e.status} --summary "<한 줄>" --artifact <경로> --produced-by <남긴 쪽>${recordSelectors(b)}`,
        ]),
      )
    }
  }

  if (b.requires.length) {
    out.push('', '요구 토큰')
    const note = (token) => {
      if (b.assumed?.includes(token)) return '   (흐름 밖에서 충족된 전제 — assumes)'
      if (b.skippedTokens?.includes(token)) return '   (unit 계층 해당 없음 — 이 실행에서는 채워지지 않는다)'
      return ''
    }
    out.push(bullet(b.requires.map((token) => `${token}${note(token)}`)))
  }

  if (b.evidence.length && !idle) {
    if (b.lintBeforeRecord) {
      const lint = b.lintBeforeRecord
      out.push('', '기록 전에 돌릴 lint')
      if (lint.command) out.push(bullet([`${lint.command}${lint.cwd ? `   (cwd: ${lint.cwd})` : ''}   ←  ${lint.from}`]))
      for (const target of lint.targets ?? []) {
        out.push(bullet([`${target.name}: ${target.command ?? '— 명령이 채워지지 않았다'}`]))
      }
      for (const line of execInvocations(lint, b, 'lint')) out.push(bullet([`돌리는 법  ${line}`]))
      out.push(
        bullet([
          '· contract-diff를 적기 전에 돌린다 — 계약 문서를 다 쓴 뒤다 (ADR-0086)',
          '· 이 단계가 쓴 파일의 실패는 고치고 다시 돌린다. 쓰지 않은 파일의 실패는 고치지 않고 반환의 막힌 것에 적는다',
          '· 원본을 contract-diff 기록에 --artifact로 하나 더 준다 — 통과했든 실패했든',
        ]),
      )
    }
    out.push('', halted ? '남겨야 하는 증거  (이 흐름에서는 남기지 않는다 — 위 경고)' : '남겨야 하는 증거')
    for (const e of b.evidence) {
      if (!e?.kind) continue
      const neededBy = b.neededBy?.[e.kind]
      const flags = [
        e.required ? '필수' : '선택',
        e.artifactRequired && 'artifact 필수',
        e.flowRequested && '이 흐름이 이 단계에 요구한다',
        e.kind === 'approval-record' && '사람이 준다 — 역할이 만들지 않는다',
        // 다른 길이 없는 조건으로 보면 선언이 「선택」이어도 그 단계는 이것 없이 열리지 않는다.
        neededBy?.steps?.length &&
          (!e.required && neededBy.hard.length
            ? `${neededBy.hard.join(' · ')} 단계는 이것이 있어야 열린다`
            : `${neededBy.steps.join(' · ')} 단계가 본다`),
      ]
        .filter(Boolean)
        .join(' · ')
      out.push(bullet([`${e.kind.padEnd(24)}  ${flags}`]))
      if (e.statuses?.length) out.push(bullet([`${''.padEnd(24)}  status: ${e.statuses.join(' · ')}`]))
    }
    const required = b.completion?.requiresEvidence ?? []
    if (required.length) {
      const shown = required
        .map((r) => (Array.isArray(r) ? r.join(' 또는 ') : r))
        .join(' · ')
      out.push(bullet([`완료 조건  ${shown}`]))
    }
    // 적는 명령을 그대로 낸다. 원본이 전부 필수면 --artifact를 선택처럼 적지 않는다.
    const kinds = b.evidence.filter((e) => e?.kind)
    const perLayer = rerunArtifacts(b)
    const flags = perLayer ? perLayer.map((r) => `--artifact ${r.path ?? `<${[r.layer, r.target].filter(Boolean).join(' ')} 원본 경로>`}`).join(' ') : '--artifact <경로>'
    const artifact = kinds.length > 0 && kinds.every((e) => e.artifactRequired) ? flags : `[${flags}]`
    const fixed = fixedKindStatus(b.evidence)
    const kindStatus = fixed ? `${fixed.kind} ${fixed.status}` : '<kind> <status>'
    if (new Set(kinds.map((e) => e.kind).filter((k) => typeof k === 'string' && k !== '')).size > 1) {
      const one = kinds.every((e) => e.artifactRequired) ? '--artifact <경로>' : '[--artifact <경로>]'
      out.push(
        bullet([
          `여러 건    npm run record -- ${b.workflow} ${b.step} <kind> <status> --summary "<한 줄>" ${one} --and <kind> <status> --summary "<한 줄>" ${one}${recordSelectorsOrSlots(b)}`,
        ]),
      )
    }
    out.push(bullet([`적는 법    npm run record -- ${b.workflow} ${b.step} ${kindStatus} --summary "<한 줄>" ${artifact}${recordSelectorsOrSlots(b)}`]))
    if (perLayer) {
      out.push(bullet([`${' '.repeat(9)}  --artifact는 돌린 명령마다 한 번씩 준다 — 경로는 도구가 알린 「원본:」 줄에서 읽는다. 같은 이름이 이미 있으면 번호가 붙어 달라진다`]))
    }
    out.push(RECORD_NEXT_HINT)
  }

  out.push(...renderMootCandidates(b.mootCandidates))

  if (b.produces.length) {
    out.push('', '내는 토큰')
    out.push(bullet(b.produces))
  }

  if (b.insertions.length) {
    out.push('', '팩이 끼운 단계')
    for (const i of b.insertions) {
      out.push(bullet([`${i.id}  (${i.profile} · ${i.mode} · runner: ${i.runner})`]))
      if (i.note) out.push(bullet([`      ${i.note.split('\n')[0]}`]))
    }
  }

  out.push(
    '',
    '하네스가 단계를 스스로 부르지 않는다 — 단계 호출과 증거 기록은 사람 또는 메인 에이전트가 한다 (ADR-0002). 기록은 npm run record로 적는다 (ADR-0052).',
    evidenceLocationLine(b.evidenceAt),
  )
  return out.join('\n')
}
