#!/usr/bin/env node
// `npm run exec -- <명령 키>` — 프로파일의 명령을 돌리고 출력을 원본 파일에 남기고 결과 묶음을 알린다.

import { mkdirSync, openSync, writeSync, closeSync } from 'node:fs'
import { join, relative, resolve, sep } from 'node:path'
import { spawnSync } from 'node:child_process'
import { commandFor } from './step.mjs'
import { loadProfiles, evidenceRoot, resolveRun, profileArgs } from './load.mjs'
import {
  parseExecArgs,
  commandKeys,
  selectCommand,
  artifactStem,
  artifactFileName,
  renderArtifactHead,
  renderArtifactTail,
  renderExecReport,
  describeExecRefusal,
} from './exec.mjs'

const args = process.argv.slice(2)
const { paths: profilePaths, used } = profileArgs(args)
const profiles = loadProfiles(profilePaths)
const keys = commandKeys(profiles)

/** 거절 문장을 표준 오류에 쓰고 2로 끝낸다. */
const refuse = (problem) => {
  for (const line of describeExecRefusal(problem, { keys })) console.error(line)
  process.exit(2)
}
/** 환경이 막은 것을 말하고 1로 끝낸다. */
const fail = (lines) => {
  for (const line of lines) console.error(line)
  process.exit(1)
}

const parsed = parseExecArgs(args, used)
if (parsed.error) refuse(parsed)

const selected = selectCommand(commandFor({ commandKey: parsed.key }, profiles), parsed.target)
if (selected.error) refuse({ key: parsed.key, ...selected })

const named = artifactStem({ key: selected.key, target: selected.target, name: parsed.name })
if (named.error) refuse(named)

const base = evidenceRoot(profilePaths)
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
if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(run.runId)) {
  console.error(`runId '${run.runId}'에 쓸 수 없는 글자가 있다 — 영문 · 숫자 · . _ - 만 쓴다.`)
  process.exit(2)
}

const runDir = join(base, '.harness', 'runs', run.runId)
const shown = (file) => relative(base, file).split(sep).join('/')
const errorText = (error) => String(error?.message ?? error)

/** 다 쓸 때까지 쓴다. writeSync는 던지지 않고 일부만 쓸 수 있다. */
const writeAll = (fd, text) => {
  const bytes = Buffer.from(text, 'utf8')
  for (let at = 0; at < bytes.length; ) {
    const wrote = writeSync(fd, bytes, at, bytes.length - at)
    if (wrote <= 0) throw new Error('더 쓸 수 없다')
    at += wrote
  }
}

/** 비어 있는 가장 작은 번호로 원본을 배타 생성한다. */
const openArtifact = () => {
  mkdirSync(runDir, { recursive: true })
  for (let attempt = 1; ; attempt += 1) {
    const file = join(runDir, artifactFileName(named.stem, attempt))
    try {
      return { file, fd: openSync(file, 'wx') }
    } catch (error) {
      if (error?.code !== 'EEXIST') throw error
    }
  }
}

let artifact
try {
  artifact = openArtifact()
} catch (error) {
  fail([`돌리지 않았다 — ${shown(join(runDir, artifactFileName(named.stem, 1)))}을 쓰지 못했다`, `  ${errorText(error)}`])
}
const { file, fd } = artifact
const artifactShown = shown(file)

const startedAt = new Date()
try {
  writeAll(fd, renderArtifactHead({ command: selected.command, key: selected.key, target: selected.target, cwd: selected.cwd, startedAt: startedAt.toISOString() }))
} catch (error) {
  closeSync(fd)
  fail([`돌리지 않았다 — ${artifactShown}을 쓰지 못했다`, `  ${errorText(error)}`])
}

const result = spawnSync(selected.command, {
  shell: true,
  cwd: resolve(base, selected.cwd ?? '.'),
  stdio: ['ignore', fd, fd],
})
const elapsedMs = Date.now() - startedAt.getTime()

// 자식이 생기지 않았으면 pid가 없다. 셸이 뜬 뒤의 실패(127 등)는 종료 코드로 온다.
if (result.error && !result.pid) {
  const tail = renderArtifactTail({ spawnError: errorText(result.error) })
  try {
    writeAll(fd, tail)
  } catch {
    // 꼬리를 못 써도 기동 실패를 알리는 일은 계속한다.
  }
  closeSync(fd)
  fail(['돌리지 못했다 — 명령을 띄우지 못했다', `  ${errorText(result.error)}`, `  원본: ${artifactShown}`])
}

const outcome = typeof result.status === 'number' ? { code: result.status } : { signal: result.signal ?? 'UNKNOWN' }
let tailError = null
try {
  writeAll(fd, renderArtifactTail(outcome))
} catch (error) {
  tailError = error
}
closeSync(fd)

console.log(renderExecReport({ key: selected.key, target: selected.target, command: selected.command, cwd: selected.cwd, outcome, artifact: artifactShown, elapsedMs }))
if (tailError) fail([`원본의 꼬리를 쓰지 못했다 — ${artifactShown}`, `  ${errorText(tailError)}`])
