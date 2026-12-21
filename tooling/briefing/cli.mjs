#!/usr/bin/env node
// `npm run step <workflow> <step>` — 단계 브리핑을 인쇄한다.

import { stepOutput } from './step-output.mjs'
import { workflowIds, profileArgs } from './load.mjs'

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
// --strict: 대조하지 못했거나 대조될 수 없는 레코드가 있으면 0이 아닌 코드로 끝난다.
const strict = args.includes('--strict')
args.forEach((arg, i) => arg === '--strict' && drop.add(i))
const [workflowId, stepId] = args.filter((_, i) => !drop.has(i))

if (!workflowId || !stepId) {
  console.error('사용법: npm run step -- <workflow> <step> [--profile <경로>] [--run <runId>] [--strict]')
  console.error(`워크플로: ${workflowIds().join(' · ')}`)
  process.exit(2)
}

// npm run은 패키지 뿌리로 옮겨 가서 돈다. 사람이 명령을 친 자리는 INIT_CWD에 남는다.
const result = stepOutput({
  workflowId,
  stepId,
  profilePaths,
  requestedRun,
  initCwd: process.env.INIT_CWD || process.cwd(),
})

if (result.status === 'unknown-workflow') {
  console.error(`워크플로 '${workflowId}'가 없다. 있는 것: ${workflowIds().join(' · ')}`)
  process.exit(2)
}

if (result.status === 'unknown-step') {
  console.error(`'${workflowId}'에 단계 '${stepId}'가 없다.\n`)
  console.error(`단계 ${result.known.length}개:`)
  console.error(result.known.map((id) => `  ${id}`).join('\n'))
  process.exit(2)
}

process.stdout.write(result.text)

if (strict && result.strictFailure) process.exit(1)
