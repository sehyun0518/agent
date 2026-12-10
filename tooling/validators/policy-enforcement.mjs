// 정책이 이름으로 지정한 강제 수단과 검증기가 실제로 구현한 것을 대조한다.

/**
 * 검증기가 구현한 강제 수단.
 * status
 *   implemented — 정책 statement 전부를 정적 검사가 덮는다
 *   partial     — 일부만 정적으로 강제되고 나머지는 런타임을 기다린다
 *   pending     — 정적으로 강제되는 부분이 없다
 */
export const VALIDATOR_REGISTRY = {
  'tools-within-permissions': {
    status: 'implemented',
    by: 'checkAgentPermissions — filesystem 등급 대조',
  },
  'network-within-allowlist': {
    status: 'implemented',
    by: 'checkAgentPermissions — network 등급 대조 + checkProfilePermissions — 호스트 목록 좁힘·미충전 대조 (ADR-0024)',
  },
  'destructive-requires-manual-and-approval': {
    status: 'implemented',
    by: 'checkDestructiveApproval + 워크플로 automatic 단계 검사',
  },
  'completion-requires-evidence': {
    status: 'implemented',
    by: 'checkCapabilityTokens — completion.requiresEvidence 대조',
  },
  'blocking-hooks-preserved': {
    status: 'partial',
    by: 'checkProfilePermissions — blocking 훅을 blocking:false로 낮추는 것을 막는다',
    pending: '훅 제거와 재시도 우회는 훅 런타임(ADR-0002)이 필요하다',
  },
}

/** 검증기가 아닌 방식으로 정책을 강제하는 것 (ADR-0015). 플랫폼별 현황은 `permissions.json`의 `unprojected`가 소유한다. */
export const PROJECTION_REGISTRY = {
  'destructive-approval': {
    // 정책 statement가 넷을 요구하는데 플랫폼은 첫째만 강제한다.
    status: 'partial',
    by: 'requiresApproval 선언을 플랫폼 permission 설정으로 낸다 — 사람을 멈춰 세우는 것까지 (ADR-0015)',
    pending:
      '승인을 approval-record로 남기는 것, status가 granted인지 보는 것, 거부를 재시도로 ' +
      '우회하지 못하게 하는 것. 플랫폼 prompt는 증거를 만들지 않는다 — 훅 런타임(ADR-0002)이 필요하다',
    source: 'tooling/generators/permissions.json',
  },
}

// 전제: 스키마를 통과한 정책만 수집된다. 원소가 null인 경로가 없다.

/** 정책이 지정했는데 레지스트리에 없는 이름. 오타이거나 구현이 없다는 뜻이다. */
export function findUnknownValidators(policies, registry = VALIDATOR_REGISTRY) {
  return (policies ?? [])
    .filter((p) => p.validator && !Object.hasOwn(registry, p.validator))
    .map((p) => ({ policy: p.id, validator: p.validator }))
}

/** 레지스트리에 있는데 어떤 정책도 가리키지 않는 이름. */
export function findUnreferencedValidators(policies, registry = VALIDATOR_REGISTRY) {
  const used = new Set((policies ?? []).map((p) => p.validator).filter(Boolean))
  return Object.keys(registry).filter((name) => !used.has(name))
}

/** 레지스트리에 있는데 그런 정책이 없는 이름. 반대 방향은 보지 않는다. */
export function findUnknownProjections(policies, registry = PROJECTION_REGISTRY) {
  const ids = new Set((policies ?? []).map((p) => p.id))
  return Object.keys(registry).filter((id) => !ids.has(id))
}

/**
 * `policies/README.md`의 표와 레지스트리가 갈라진 곳.
 * @returns {Array<{name: string, problem: 'not-in-registry'|'not-in-table'}>}
 */
export function findEnforcementTableDrift(markdown, registry = VALIDATOR_REGISTRY) {
  const named = new Set([...(markdown ?? '').matchAll(/validator `([a-z][a-z0-9-]*)`/g)].map((m) => m[1]))
  const known = new Set(Object.keys(registry))

  return [
    ...[...named].filter((n) => !known.has(n)).map((name) => ({ name, problem: 'not-in-registry' })),
    ...[...known].filter((n) => !named.has(n)).map((name) => ({ name, problem: 'not-in-table' })),
  ]
}
