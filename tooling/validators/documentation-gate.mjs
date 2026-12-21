// 판정 단계가 문서 단계를 건너뛰지 못하게 한다. 문서 단계가 아예 없는 것도 실패로 읽는다 (ADR-0005).

const IMPACT_OWNER = 'specification'
const DOCUMENTATION = 'documentation'
const REVIEW = 'review'

/** 판정 단계가 계약 고정 단계의 「문서 영향 해당 없음」을 전이 조건으로 보는가. */
function seesNoDocumentImpact(judge, steps) {
  const owners = new Set((steps ?? []).filter((step) => step.capability === IMPACT_OWNER).map((step) => step.id))
  return (judge.expect ?? []).some(
    (condition) =>
      condition?.evidence === 'documentation-impact' &&
      condition.status === 'not-applicable' &&
      owners.has(condition.from),
  )
}

/**
 * @param {ReturnType<import('./workflow-graph.mjs').createWorkflowGraph>} graph
 * @returns {Array<{stepId: string, reason: 'missing'|'not-ancestor'}>}
 */
export function findDocumentationBypass(steps, graph) {
  const judges = steps.filter((step) => step.capability === REVIEW)
  if (judges.length === 0) return []

  // 판정 근거를 만들 주체가 없는 흐름에는 적용하지 않는다.
  if (!steps.some((step) => step.capability === IMPACT_OWNER)) return []

  const producers = steps.filter((step) => step.capability === DOCUMENTATION).map((step) => step.id)

  const problems = []
  for (const judge of judges) {
    if (seesNoDocumentImpact(judge, steps)) continue
    if (producers.length === 0) {
      problems.push({ stepId: judge.id, reason: 'missing' })
      continue
    }
    if (!producers.some((producer) => graph.ancestorsOf(judge.id).has(producer))) {
      problems.push({ stepId: judge.id, reason: 'not-ancestor' })
    }
  }
  return problems
}
