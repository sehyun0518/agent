// 계약을 다시 고정한 뒤의 red 단계에 알림을 낼지 정한다. 순수 함수만 둔다.

const RED_GATE = 'require-red-evidence'
const RED_PROOF = /^test\..+\.red-proof$/

const gateNames = (gate) => (Array.isArray(gate) ? gate : gate ? [gate] : [])
const conditionsOf = (step) => [
  ...(Array.isArray(step?.expect) ? step.expect : []),
  ...(Array.isArray(step?.expectAnyOf) ? step.expectAnyOf.flatMap((g) => (Array.isArray(g?.conditions) ? g.conditions : [])) : []),
]
const capabilityOf = (capabilities, id) => (capabilities instanceof Map ? capabilities.get(id) : capabilities?.[id])

/**
 * 이 red 단계에 다시 고정 뒤의 알림을 낼지.
 * @param {{steps: Array<object>, stepId: string, capabilities: Record<string, object>, evidence: Array<object>}} input
 * @returns {null | {implementationStep: string, scaffoldStep: string|null}}
 */
export function refreezeRedNoticeOf(input) {
  const { stepId, capabilities } = input ?? {}
  const steps = Array.isArray(input?.steps) ? input.steps : []
  const evidence = Array.isArray(input?.evidence) ? input.evidence : []

  const implementation = steps.find(
    (s) =>
      gateNames(s?.gate).includes(RED_GATE) &&
      conditionsOf(s).some((c) => RED_PROOF.test(String(c?.evidence)) && c?.from === stepId),
  )
  if (!implementation) return null

  const scaffoldVariant = `${implementation.variant}-scaffold`
  const variants = capabilityOf(capabilities, implementation.capability)?.variants
  if (!variants || !Object.hasOwn(variants, scaffoldVariant)) return null
  const scaffold = steps.find((s) => s?.capability === implementation.capability && s?.variant === scaffoldVariant)

  const specificationIds = new Set(steps.filter((s) => s?.capability === 'specification').map((s) => s.id))
  const frozen = evidence
    .map((r, at) => (r?.kind === 'contract-diff' && r?.status === 'recorded' && specificationIds.has(r?.step) ? at : -1))
    .filter((at) => at >= 0)
  if (frozen.length < 2) return null
  const last = frozen[frozen.length - 1]

  const isConfirmedHere = (r) => r?.step === stepId && RED_PROOF.test(String(r?.kind)) && r?.status === 'confirmed'
  if (evidence.slice(last + 1).some(isConfirmedHere)) return null

  const trigger = evidence
    .slice(frozen[0] + 1, last)
    .some((r) => isConfirmedHere(r) || (r?.step === implementation.id && r?.kind === 'changed-files' && r?.status === 'recorded'))
  if (!trigger) return null

  return { implementationStep: implementation.id, scaffoldStep: scaffold?.id ?? null }
}
