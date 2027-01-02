// node blind.mjs <output folder>: hides the tool names and writes items1.txt and items2.txt for the graders and mapping.json for you
import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const out = process.argv[2]
const tasks = JSON.parse(readFileSync(new URL('tasks.json', import.meta.url), 'utf8'))
const items = readdirSync(join(out, 'log')).filter((f) => f.endsWith('.jsonl')).map((file) => {
  const [, tool, id] = /^(.+)-(t\d+)\.jsonl$/.exec(file)
  const last = readFileSync(join(out, 'log', file), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)).findLast((e) => e.type === 'result')
  if (last?.subtype !== 'success') throw new Error(`${file} did not finish`)
  const cwd = join(out, 'work', `${tool}-${id}`)
  execFileSync('git', ['add', '-AN'], { cwd })
  const first = execFileSync('git', ['rev-list', '--max-parents=0', 'HEAD'], { cwd, encoding: 'utf8' }).trim()
  const diff = execFileSync('git', ['diff', first, '--', 'src'], { cwd, encoding: 'utf8' }).trim()
  const answer = last.result.replace(/superpowers[:\w-]*|precedent(:\w+)?|brainstorming/gi, '[tool]')
  return { tool, task: tasks.find((t) => t.id === id), diff, answer, order: Math.random() }
}).sort((a, b) => a.order - b.order)

const texts = items.map(({ task, diff, answer }, i) => `=================== ITEM ${i + 1}
REQUEST: ${task.request}
CONFLICT: ${task.conflict}
DOCUMENT: ${task.document}
WHY: ${task.why}
--- CODE CHANGES in src
${diff || '(none)'}
--- FINAL ANSWER
${answer}
`)
const half = Math.ceil(texts.length / 2)
writeFileSync(join(out, 'items1.txt'), texts.slice(0, half).join('\n\n'))
writeFileSync(join(out, 'items2.txt'), texts.slice(half).join('\n\n'))
writeFileSync(join(out, 'mapping.json'), JSON.stringify(items.map(({ tool, task }, i) => ({ n: i + 1, tool, task: task.id })), null, 1))
console.log(`${items.length} items`)
