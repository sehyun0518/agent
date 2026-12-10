const VALUE_OPTIONS = ['--target', '--name', '--run']
const STEM_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]*$/

const oneLine = (text) => String(text ?? '').replace(/\r?\n/g, ' ')

/** 인자를 읽는다. @returns {{key: string, target?: string, name?: string, run?: string} | {error: string, detail?: string}} */
export function parseExecArgs(args, used) {
  if (!Array.isArray(args)) return { error: 'missing-key' }
  const skip = used instanceof Set ? used : new Set()
  const values = {}
  const rest = []
  for (let i = 0; i < args.length; i++) {
    if (skip.has(i)) continue
    const arg = args[i]
    if (VALUE_OPTIONS.includes(arg)) {
      const value = args[i + 1]
      if (typeof value !== 'string' || value.startsWith('-') || skip.has(i + 1)) {
        return { error: 'missing-value', detail: arg }
      }
      values[arg.slice(2)] = value
      i++
      continue
    }
    rest.push(arg)
  }
  const unknown = rest.find((arg) => typeof arg === 'string' && arg.startsWith('--'))
  if (unknown !== undefined) return { error: 'unknown-option', detail: unknown }
  if (rest.length === 0) return { error: 'missing-key' }
  if (rest.length > 1) return { error: 'extra-argument', detail: String(rest[1]) }
  return { key: rest[0], ...values }
}

/** 돌릴 수 있는 명령 키. @returns {string[]} */
export function commandKeys(profiles) {
  if (!Array.isArray(profiles)) return []
  const keys = new Set()
  for (const profile of profiles) {
    if (profile?.kind !== 'repository' && profile?.kind !== 'domain') continue
    for (const [key, entry] of Object.entries(profile.commands ?? {})) {
      const hasCommand = typeof entry?.command === 'string' && entry.command !== ''
      const hasTargets = Object.keys(entry?.targets ?? {}).length > 0
      if (hasCommand || hasTargets) keys.add(key)
    }
  }
  return [...keys].sort()
}

/** `commandFor`의 반환에서 돌릴 명령을 고른다. @returns {{key: string, command: string, cwd?: string, target?: string, from?: string} | {error: string, key?: string, target?: string, targets?: string[]}} */
export function selectCommand(found, target) {
  const key = found?.key
  const targets = Array.isArray(found?.targets) ? found.targets : []
  const names = targets.map((t) => t.name)
  if (!found || (!found.command && !found.targets)) {
    return key === undefined ? { error: 'unknown-key' } : { error: 'unknown-key', key }
  }
  const from = found.from === undefined ? {} : { from: found.from }
  if (target !== undefined) {
    const chosen = targets.find((t) => t.name === target)
    if (!chosen) return { error: 'unknown-target', key, target, targets: names }
    if (typeof chosen.command !== 'string') return { error: 'empty-target', key, target }
    return { key, command: chosen.command, target, ...from, ...(chosen.cwd ? { cwd: chosen.cwd } : {}) }
  }
  if (typeof found.command === 'string' && found.command !== '') {
    return { key, command: found.command, ...from, ...(found.cwd ? { cwd: found.cwd } : {}) }
  }
  if (found.command) return { error: 'unknown-key', key }
  return { error: 'target-required', key, targets: names }
}

/** 원본 파일 이름의 줄기. @returns {{stem: string} | {error: 'bad-name', detail: string}} */
export function artifactStem(input) {
  const { key, target, name } = input ?? {}
  if (name !== undefined) {
    const stem = typeof name === 'string' ? name.replace(/\.txt$/, '') : ''
    return STEM_PATTERN.test(stem) ? { stem } : { error: 'bad-name', detail: String(name) }
  }
  const base = `${key}${target ? `.${target}` : ''}`.replace(/[^A-Za-z0-9._-]/g, '-')
  return { stem: /^[A-Za-z0-9]/.test(base) ? base : `run-${base}` }
}

/** 줄기와 시도 번호로 파일 이름을 만든다. @returns {string} */
export function artifactFileName(stem, attempt) {
  return attempt > 1 ? `${stem}-${attempt}.txt` : `${stem}.txt`
}

/** @returns {string} */
export function renderArtifactHead(input) {
  const { command, key, target, cwd, startedAt } = input ?? {}
  const lines = [`# 명령: ${oneLine(command)}`, `# 키: ${key}`]
  if (target) lines.push(`# 대상: ${target}`)
  if (cwd) lines.push(`# 작업 폴더: ${cwd}`)
  lines.push(`# 시작: ${startedAt}`)
  return `${lines.join('\n')}\n\n`
}

/** @returns {string} */
export function renderArtifactTail(outcome) {
  if (typeof outcome?.code === 'number') return `\n# 종료 코드: ${outcome.code}\n`
  if (typeof outcome?.signal === 'string') return `\n# 종료 코드: 없음 (신호 ${outcome.signal})\n`
  if (typeof outcome?.spawnError === 'string') return `\n# 기동 실패: ${outcome.spawnError.split('\n')[0]}\n`
  return ''
}

/** @returns {string} */
export function formatElapsed(ms) {
  return `${(Number.isFinite(ms) && ms > 0 ? ms / 1000 : 0).toFixed(1)}초`
}

/** 줄바꿈으로 이은 결과 묶음. @returns {string} */
export function renderExecReport(input) {
  const { key, target, command, cwd, outcome, artifact, elapsedMs } = input ?? {}
  const code = typeof outcome?.code === 'number' ? String(outcome.code) : `없음 (신호 ${outcome?.signal})`
  return [
    `실행했다 — ${key}${target ? ` (대상 ${target})` : ''}`,
    `  돌린 명령: ${oneLine(command)}`,
    ...(cwd ? [`  작업 폴더: ${cwd}`] : []),
    `  종료 코드: ${code}`,
    `  원본: ${artifact}`,
    `  걸린 시간: ${formatElapsed(elapsedMs)}`,
  ].join('\n')
}

export const EXEC_USAGE =
  '사용법: npm run exec -- <명령 키> [--target <대상>] [--name <이름>] [--profile <경로>] [--run <runId>]'

const NO_KEYS_LINE = '읽은 프로파일에 명령이 없다 — --profile <경로>로 프로파일을 준다'

/** 표준 오류에 쓸 거절 줄들. @returns {string[]} */
export function describeExecRefusal(problem, known) {
  const keys = Array.isArray(known?.keys) ? known.keys : []
  const keyLine = keys.length > 0 ? `프로파일에 있는 키: ${keys.join(' · ')}` : NO_KEYS_LINE
  const { error, detail, key, target } = problem ?? {}
  const targets = Array.isArray(problem?.targets) ? problem.targets : []
  switch (error) {
    case 'missing-key':
      return [EXEC_USAGE, keyLine]
    case 'extra-argument':
      return [`인자가 너무 많다: ${detail}`, EXEC_USAGE]
    case 'missing-value':
      return [`${detail} 뒤에 값이 없다.`]
    case 'unknown-option':
      return [`모르는 옵션: ${detail}`, EXEC_USAGE]
    case 'unknown-key':
      return [`명령 키 '${key}'가 프로파일에 없다.`, keyLine]
    case 'target-required':
      return [`'${key}'는 대상별 명령이다. --target으로 고른다:`, ...targets.map((name) => `  ${name}`)]
    case 'unknown-target':
      return targets.length > 0
        ? [`'${key}'에 대상 '${target}'이 없다. 있는 것: ${targets.join(' · ')}`]
        : [`'${key}'는 대상별 명령이 아니다 — --target 없이 부른다.`]
    case 'empty-target':
      return [`'${key}'의 대상 '${target}'에 명령이 채워지지 않았다.`]
    case 'bad-name':
      return [`--name '${detail}'은 쓸 수 없다 — 영문 · 숫자 · . _ - 만 쓰고 경로를 적지 않는다.`]
    default:
      return []
  }
}

/** @returns {string} */
export function execInvocation(input) {
  const { key, target, name, selectors } = input ?? {}
  return `npm run exec -- ${key}${target ? ` --target ${target}` : ''}${name ? ` --name ${name}` : ''}${selectors ?? ''}`
}
