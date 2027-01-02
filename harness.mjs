#!/usr/bin/env node
import { execFileSync, spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { appendFileSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'

const HERE = dirname(fileURLToPath(import.meta.url))
const CLI = 'harness'
const STATES = ['유효', '제안', '끝남', '취소됨', '대체됨']
const KINDS = ['버그', '새 기능', '기존 변경']
const TEST_FILE = /[._-](test|spec)\.[^/]+$|(^|\/)test_[^/]+\.py$|(^|\/)(tests?|__tests__|e2e)\//
const DESIGN = ['바라는 결과', '방법', '바꿀 곳', '제가 정한 것', '앞으로 지킬 것', '함께 고칠 문서', '테스트할 값']
const APPROVED = ['방법', '바꿀 곳', '앞으로 지킬 것', '함께 고칠 문서']
export const ENGLISH = {
  type: '종류',
  status: '상태',
  scope: '범위',
  active: '유효',
  proposed: '제안',
  done: '끝남',
  cancelled: '취소됨',
  replaced: '대체됨',
  bug: '버그',
  feature: '새 기능',
  change: '기존 변경',
  rules: '지킬 것',
  goal: '바라는 결과',
  approach: '방법',
  changes: '바꿀 곳',
  'my choices': '제가 정한 것',
  'new rules': '앞으로 지킬 것',
  'documents to update': '함께 고칠 문서',
  'values to test': '테스트할 값',
  none: '없음',
}
const LANGUAGES = ['en', 'ko']
const DEFAULTS = {
  wiki: { dir: 'docs/wiki', old: ['docs/adr'], agentReadKB: null, staleCommits: 5, ignore: ['docs/adr/README.md'] },
  test: [],
  notCode: ['docs/'],
}

class Refused extends Error {}
const refuse = (message) => {
  throw new Refused(message)
}
const required = (value, message) => (typeof value === 'string' && value.trim() !== '' ? value.trim() : refuse(message))
const named = (name) => (Object.hasOwn(ENGLISH, name.toLowerCase()) ? ENGLISH[name.toLowerCase()] : name)
const nfc = (text) => text.normalize('NFC')
const sha = (body) => createHash('sha256').update(body).digest('hex')
const bullets = (items) => items.map((i) => `- ${i}`).join('\n')

const git = (root, ...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe'] })
const list = (text) => text.split('\0').filter(Boolean)

function findRoot(cwd) {
  try {
    return realpathSync.native(git(cwd, 'rev-parse', '--show-toplevel').trim())
  } catch {
    return null
  }
}

function findHome(from) {
  let root = findRoot(from)
  while (root && !existsSync(join(root, '.harness', 'config.json'))) root = dirname(root) === root ? null : findRoot(dirname(root))
  return root
}

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)

function readConfig(root) {
  const wrong = (message) => refuse(`${join(root, '.harness', 'config.json')}의 ${message}`)
  const raw = readJson(join(root, '.harness', 'config.json'))
  if (!isObject(raw)) wrong('내용은 { }로 감싼다.')
  if (raw.wiki !== undefined && !isObject(raw.wiki)) wrong('wiki는 { }로 감싼다.')
  if (raw.language !== undefined && !LANGUAGES.includes(raw.language)) wrong(`language에는 ${LANGUAGES.join('나 ')}를 적는다.`)
  const config = { language: 'ko', ...DEFAULTS, ...raw, wiki: { ...DEFAULTS.wiki, ...raw.wiki } }
  const { dir, old, ignore, agentReadKB: kb, staleCommits: stale } = config.wiki
  if (!Array.isArray(config.test)) wrong('test는 목록이어야 한다. 예: ["npm test"]')
  for (const [name, value] of [['notCode', config.notCode], ['wiki.old', old], ['wiki.ignore', ignore]]) {
    if (!Array.isArray(value) || value.some((v) => typeof v !== 'string')) wrong(`${name}는 목록이어야 한다. 예: ["docs/"]`)
  }
  if (typeof dir !== 'string' || dir.trim() === '') wrong('wiki.dir에는 폴더를 적는다.')
  if (kb !== null && !(typeof kb === 'number' && kb >= 0)) wrong('wiki.agentReadKB는 0 이상의 수나 null이다.')
  if (stale !== null && !(Number.isInteger(stale) && stale >= 1)) wrong('wiki.staleCommits는 1 이상의 정수나 null이다.')
  config.test = config.test.map((t) => (typeof t === 'string' ? { run: t, alone: false } : { run: t?.run, alone: t?.alone === true }))
  if (config.test.some((t) => typeof t.run !== 'string' || t.run.trim() === '')) wrong('test에는 명령이나 {"run": 명령, "alone": true}를 적는다.')
  return config
}

const stateDir = (root) => join(root, '.harness', 'state')
const taskPath = (root) => join(stateDir(root), 'task.json')
const quickPath = (root) => join(stateDir(root), 'quick.json')
function readJson(path) {
  if (!existsSync(path)) return null
  try {
    return JSON.parse(readFileSync(path, 'utf8'))
  } catch (error) {
    return refuse(`${path}을 읽지 못했다. JSON이 깨졌다: ${error.message}`)
  }
}
function readTask(root) {
  const path = taskPath(root)
  const again = '사용자에게 알리고, 되살릴 수 없으면 이 파일을 다른 곳으로 옮긴 뒤 새로 시작한다.'
  let task
  try {
    task = readJson(path)
  } catch (error) {
    refuse(`${error.message}\n${again}`)
  }
  if (task === null && !existsSync(path)) return null
  if (!isObject(task) || typeof task.base !== 'string' || !isObject(task.start) || !Array.isArray(task.searches)) refuse(`${path}에 있어야 할 기록이 없다. ${again}`)
  try {
    git(root, 'cat-file', '-e', `${task.base}^{commit}`)
  } catch {
    refuse(`작업을 시작한 커밋이 저장소에 없다: ${task.base} (${path}). ${again}`)
  }
  return task
}
function writeJson(path, value) {
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`)
}
function closeTask(root, task, status) {
  writeJson(taskPath(root), { ...task, status, closedAt: new Date().toISOString() })
  const done = join(stateDir(root), 'done')
  mkdirSync(done, { recursive: true })
  renameSync(taskPath(root), join(done, `${task.id}.json`))
}

const under = (path, prefixes) => prefixes.map(nfc).some((p) => (p.endsWith('/') ? nfc(path).startsWith(p) : nfc(path) === p))
function isCode(config, path) {
  return !path.endsWith('.md') && !under(path, ['.harness/', '.claude/', ...config.notCode])
}

function changedFiles(root, base) {
  const tracked = list(git(root, 'diff', '--name-only', '--no-renames', '-z', base))
  const untracked = list(git(root, 'ls-files', '--others', '--exclude-standard', '-z'))
  return [...new Set([...tracked, ...untracked])].sort()
}

function digest(root, files) {
  return sha(
    files
      .map((file) => {
        const path = join(root, file)
        return `${file}\0${existsSync(path) && statSync(path).isFile() ? sha(readFileSync(path)) : 'deleted'}`
      })
      .join('\n'),
  )
}

function snapshot(root, config, base) {
  const code = changedFiles(root, base).filter((f) => isCode(config, f))
  return { code: digest(root, code), product: digest(root, code.filter((f) => !TEST_FILE.test(f))) }
}

/* 위키 */

const unquote = (text) => text.trim().replace(/^(["'])(.*)\1$/, '$2')

export function parseDoc(source) {
  const text = nfc(source).replace(/\r\n/g, '\n')
  const front = /^---\n([\s\S]*?)\n---(?:\n|$)/.exec(text)
  const fields = {}
  let key = null
  for (const line of front ? front[1].split('\n') : []) {
    const item = /^\s*-\s+(.+)$/.exec(line)
    const pair = /^([^\s:][^:]*):\s*(.*)$/.exec(line)
    if (item && key) fields[key] = [...(Array.isArray(fields[key]) ? fields[key] : []), unquote(item[1])]
    else if (pair) {
      key = named(pair[1].trim())
      const value = pair[2].trim()
      fields[key] = /^\[.*\]$/.test(value) ? value.slice(1, -1).split(',').map(unquote).filter(Boolean) : unquote(value)
    }
  }
  const body = front ? text.slice(front[0].length) : text
  const sections = {}
  for (const part of body.split(/^(?=## )/m)) {
    const head = /^## +(.+)\n?/.exec(part)
    if (!head) continue
    const name = named(head[1].trim())
    const content = part.slice(head[0].length).trim()
    sections[name] = Object.hasOwn(sections, name) ? `${sections[name]}\n${content}` : content
  }
  const links = [
    ...[...body.matchAll(/\[\[([^\]|#]+)[^\]]*\]\]/g)].map((m) => m[1]),
    ...[...body.matchAll(/\]\((?!\w+:)([^)#\s]+\.md)/g)].map((m) => m[1]),
  ].map((l) => basename(l.trim(), '.md'))
  const scope = fields['범위'] ? [fields['범위']].flat() : []
  return {
    title: /^# +(.+)$/m.exec(body)?.[1].trim() ?? '',
    status: typeof fields['상태'] === 'string' ? named(fields['상태']) : '',
    kind: typeof fields['종류'] === 'string' ? fields['종류'] : '',
    scope,
    rules: sections['지킬 것'] ?? '',
    sections,
    links: [...new Set(links)],
  }
}

function readDocs(root, config, dir) {
  const at = join(root, dir)
  if (!existsSync(at)) return []
  return readdirSync(at)
    .filter((name) => name.endsWith('.md') && !config.wiki.ignore.includes(`${dir}/${name}`))
    .sort()
    .map((name) => {
      const text = nfc(readFileSync(join(at, name), 'utf8'))
      return { path: `${dir}/${name}`, name: nfc(basename(name, '.md')), text, bytes: Buffer.byteLength(text) }
    })
}
const wikiDocs = (root, config) => readDocs(root, config, config.wiki.dir).map((d) => ({ ...d, ...parseDoc(d.text) }))
const oldDocs = (root, config) => config.wiki.old.flatMap((dir) => readDocs(root, config, dir))

function scopeMatcher(entry) {
  const clean = nfc(entry).replace(/^\.\//, '')
  if (clean.endsWith('/')) return (path) => path.startsWith(clean)
  if (!clean.includes('/') && !clean.includes('*')) return (path) => basename(path) === clean
  const pattern = clean
    .split(/(\*\*\/|\*\*|\*)/)
    .map((p) => ({ '**/': '(?:.*/)?', '**': '.*', '*': '[^/]*' })[p] ?? p.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))
    .join('')
  const whole = new RegExp(`^${pattern}$`)
  return (path) => whole.test(path)
}
export const matchesScope = (entry, file) => scopeMatcher(entry)(nfc(file))

function wordPattern(word) {
  const letters = [...word.replace(/[\s_-]+/g, '')].map((c) => c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  const start = /^[가-힣]{2}$/.test(word) ? '(?<!\\p{L})' : ''
  return new RegExp(start + letters.join('[\\s_-]*'), 'iu')
}

export function search(root, config, words, files = []) {
  const needles = words.map(nfc).filter((w) => /[^\s_-]/.test(w)).map((w) => ({ word: w.toLowerCase(), pattern: wordPattern(w) }))
  const wiki = wikiDocs(root, config)
  const old = oldDocs(root, config)
  const found = new Map()
  for (const doc of wiki) {
    const byFile = files.filter((f) => doc.scope.some((s) => matchesScope(s, f)))
    const text = `${doc.name}\n${doc.text}`
    const byWord = needles.filter((n) => n.pattern.test(text)).map((n) => n.word)
    if (byFile.length + byWord.length === 0) continue
    found.set(doc.path, { doc, wiki: true, bytes: doc.bytes, why: [...byFile.map((f) => `범위에 ${f}`), ...byWord.map((w) => `낱말 ${w}`)] })
  }
  for (const hit of [...found.values()]) {
    const near = [
      ...hit.doc.links.map((name) => [name, `[[${hit.doc.name}]]에서 이어짐`]),
      ...wiki.filter((d) => d.links.includes(hit.doc.name)).map((d) => [d.name, `[[${hit.doc.name}]]으로 이어짐`]),
    ]
    for (const [name, why] of near) {
      const next = wiki.find((d) => d.name === name) ?? old.find((d) => d.name === name)
      if (next && !found.has(next.path)) found.set(next.path, { doc: next, wiki: 'links' in next, bytes: next.bytes, why: [why] })
    }
  }
  for (const doc of old) {
    if (found.has(doc.path)) continue
    let line = 1
    const parts = []
    for (const part of doc.text.split(/^(?=#{1,4} )/m)) {
      const end = line + part.split('\n').length - 1
      const hits = needles.filter((n) => n.pattern.test(part)).map((n) => n.word)
      if (hits.length > 0) parts.push({ from: line, to: Math.max(line, end - (part.endsWith('\n') ? 1 : 0)), bytes: Buffer.byteLength(part), hits })
      line = end
    }
    if (parts.length === 0) continue
    const hits = [...new Set(parts.flatMap((p) => p.hits))]
    found.set(doc.path, { doc, wiki: false, parts, bytes: parts.reduce((n, p) => n + p.bytes, 0), why: hits.map((w) => `낱말 ${w}`) })
  }
  const all = [...found.values()].sort((a, b) => Number(b.wiki) - Number(a.wiki) || b.why.length - a.why.length)
  const bytes = all.reduce((n, f) => n + f.bytes, 0)
  const limit = config.wiki.agentReadKB
  return { found: all, bytes, reader: all.length > 0 && limit !== null && bytes > limit * 1000 ? 'agent' : 'self' }
}

const isPath = (entry) => !/\s/.test(entry) && (/\.\w+$/.test(entry) || /^[\x21-\x7e]*[/*][\x21-\x7e]*$/.test(entry))

function brokenLinks(root, names, doc) {
  const body = doc.text.replace(/^(```|~~~)[\s\S]*?^\1/gm, '').replace(/`[^`\n]*`/g, '')
  const wiki = [...body.matchAll(/\[\[([^\]|#]+)[^\]]*\]\]/g)].map((m) => m[1].trim()).filter((l) => !names.has(basename(l, '.md')))
  const files = [...body.matchAll(/\]\((?!\w+:)([^)#\s]+\.md)/g)].map((m) => m[1]).filter((l) => !existsSync(join(root, dirname(doc.path), l)) && !names.has(basename(l, '.md')))
  return [...new Set([...wiki, ...files])]
}

function wikiErrors(root, config) {
  const names = new Set([config.wiki.dir, ...config.wiki.old].filter((dir) => existsSync(join(root, dir))).flatMap((dir) => readdirSync(join(root, dir)).filter((n) => n.endsWith('.md')).map((n) => nfc(basename(n, '.md')))))
  const files = list(git(root, 'ls-files', '--cached', '--others', '--exclude-standard', '-z')).filter((f) => existsSync(join(root, f))).map(nfc)
  const exists = (entry) => files.some(scopeMatcher(entry)) || statSync(join(root, entry), { throwIfNoEntry: false })?.isFile()
  return wikiDocs(root, config).flatMap((doc) => {
    if (!STATES.includes(doc.status)) return [`${doc.path}: 상태가 ${STATES.join(' · ')} 가운데 하나가 아니다 — ${doc.status || '없음'}`]
    if (doc.status !== '유효') return []
    const links = brokenLinks(root, names, doc)
    const scope = doc.scope.filter((s) => isPath(s) && !exists(s))
    return [
      ...(links.length > 0 ? [`${doc.path}: 없는 문서로 이어진다 — ${links.join(', ')}`] : []),
      ...(scope.length > 0 ? [`${doc.path}: 범위에 맞는 파일이 없다 — ${scope.join(', ')}`] : []),
    ]
  })
}

function hasCommit(root) {
  try {
    return git(root, 'rev-parse', '--verify', 'HEAD') !== ''
  } catch {
    return false
  }
}

function commitsAfter(commits, from) {
  const known = new Set()
  const left = [from]
  while (left.length > 0) {
    const id = left.pop()
    if (known.has(id)) continue
    known.add(id)
    left.push(...(commits.get(id)?.parents ?? []))
  }
  return [...commits].filter(([id]) => !known.has(id)).map(([, commit]) => commit.files)
}

function codeChanges(root, config, docs) {
  const counts = new Map()
  const valid = docs.filter((d) => d.status === '유효' && d.scope.length > 0)
  if (config.wiki.staleCommits === null || valid.length === 0 || !hasCommit(root)) return counts
  const log = (...args) =>
    git(root, '-c', 'core.quotepath=off', 'log', '--no-renames', '--name-only', '--format=%x00%H %P', ...args)
      .split('\0')
      .slice(1)
      .map((part) => part.split('\n').filter(Boolean))
      .map(([ids, ...files]) => ({ ids: ids.trim().split(' '), files }))
  const last = new Map()
  for (const { ids, files } of log('--', config.wiki.dir)) for (const f of files.map(nfc)) if (!last.has(f)) last.set(f, ids[0])
  const editing = new Set(changedFiles(root, 'HEAD').map(nfc))
  const committed = valid.map((doc) => ({ doc, from: last.get(nfc(doc.path)) })).filter(({ doc, from }) => from && !editing.has(nfc(doc.path)))
  if (committed.length === 0) return counts
  const commits = new Map(log('HEAD').map(({ ids: [id, ...parents], files }) => [id, { parents, files: files.filter((f) => isCode(config, f) && !TEST_FILE.test(f)).map(nfc) }]))
  const after = new Map()
  for (const { doc, from } of committed) {
    if (!after.has(from)) after.set(from, commitsAfter(commits, from))
    const scope = doc.scope.map(scopeMatcher)
    const count = after.get(from).filter((files) => files.some((f) => scope.some((matches) => matches(f)))).length
    if (count > 0) counts.set(doc.path, count)
  }
  return counts
}

const guards = (doc) => doc.status === '유효' && doc.rules !== ''

function findDoc(root, config, ref) {
  const name = nfc(basename(ref.trim(), '.md'))
  return [...wikiDocs(root, config), ...oldDocs(root, config)].find((d) => d.name === name || d.path === ref.trim()) ?? refuse(`문서를 찾지 못했다: ${ref}`)
}

/* 설계 문서 */

const RULE_LINE = /^[-*]\s+\[\[([^\]|#]+)[^\]]*\]\]\s*[:：—-]\s*(.+)$/
const squash = (text) => text.replace(/\s+/g, ' ').trim()

function docLines(doc, section) {
  const lines = (doc.sections[section] ?? '').split('\n').map((l) => l.trim()).filter(Boolean)
  if (lines.length === 1 && /^([-*]\s+)?(없음|none)\.?$/i.test(lines[0])) return []
  return lines.map((line) => {
    const m = RULE_LINE.exec(line)
    return m ? { doc: basename(m[1].trim(), '.md'), text: squash(m[2]) } : refuse(`「${section}」은 한 줄에 하나씩 「- [[문서]]: 내용」으로 적거나 「없음」으로 적는다: ${line}`)
  })
}
const futureRules = (doc) => docLines(doc, '앞으로 지킬 것')

function relatedDocs(root, config, design) {
  const docs = wikiDocs(root, config)
  return docLines(design, '함께 고칠 문서').map(({ doc: name }) => {
    const doc = docs.find((d) => d.name === name)
    return doc?.status === '유효' ? doc.path : refuse(`「함께 고칠 문서」에 적은 것이 위키의 「유효」 문서가 아니다: ${name}`)
  })
}
const approvedPart = (doc) => sha(APPROVED.map((s) => doc.sections[s] ?? '').join('\0'))
const readDesign = (root, task) => (task.design && existsSync(join(root, task.design.path)) ? parseDoc(readFileSync(join(root, task.design.path), 'utf8')) : null)

/* 판정 */

const fileHash = (root, path) => (existsSync(join(root, path)) ? sha(readFileSync(join(root, path))) : 'deleted')

function startBlock(root, task) {
  if (!task) return `열린 작업이 없다. 제품의 동작이 바뀌면 harness:flow 스킬을 읽고 ${CLI} start로 시작한다. 바뀌지 않으면 ${CLI} quick "<까닭>" --files <파일>`
  if (!task.wiki) return `위키 확인이 먼저다. ${CLI} search로 찾고 wiki-result로 적는다.`
  if (task.wiki.conflict) return `「지킬 것」과 부딪힌다: ${task.wiki.conflict.docs.map((d) => d.path).join(', ')}. 사용자에게 묻고 decide로 적는다.`
  if (!task.approval) return '사용자가 설계를 승인하지 않았다. 설계 문서를 보여 주고 승인받은 뒤 approve로 적는다.'
  const design = readDesign(root, task)
  if (!design) return `설계 문서가 없다: ${task.design.path}`
  if (approvedPart(design) !== task.approval.part) return '승인받은 뒤 설계의 방법 · 바꿀 곳 · 앞으로 지킬 것 · 함께 고칠 문서가 달라졌다. design부터 다시 하고 승인받는다.'
  return null
}

function editBlock(root, config, path) {
  if (!isCode(config, path) || TEST_FILE.test(path)) return null
  if (readJson(quickPath(root))?.files.some((f) => nfc(f) === nfc(path))) return null
  const task = readTask(root)
  const block = startBlock(root, task)
  if (block) return block
  const known = [...task.wiki.read, ...task.approval.rules.map((r) => `${config.wiki.dir}/${r.doc}.md`)].map(nfc)
  const unread = wikiDocs(root, config).filter((d) => guards(d) && !known.includes(nfc(d.path)) && d.scope.some((s) => matchesScope(s, path)))
  if (unread.length === 0) return null
  return `${path}은 아직 확인하지 않은 문서의 범위다: ${unread.map((d) => d.path).join(', ')}. 읽고 ${CLI} wiki-result clear --read <문서> --note "<까닭>"으로 적는다. 부딪히면 conflict로 적고 사용자에게 묻는다.`
}

function openItems(root, config, task) {
  const block = startBlock(root, task)
  if (block) return [block]
  const open = []
  if (!task.green) open.push(`전체 테스트 통과 기록이 없다 (${CLI} test).`)
  else if (task.green.code !== snapshot(root, config, task.base).code) open.push(`테스트가 통과한 뒤 코드가 바뀌었다 (${CLI} test).`)
  if (!task.review) open.push(`검토 기록이 없다. harness:reviewer에게 맡기고 ${CLI} review로 적는다.`)
  const design = readDesign(root, task)
  if (design.status !== '끝남') open.push(`설계 문서의 상태가 「끝남」이 아니다: ${task.design.path}`)
  const docs = wikiDocs(root, config)
  for (const rule of task.approval.rules) {
    const doc = docs.find((d) => d.name === rule.doc)
    if (!doc || !guards(doc) || !squash(doc.rules).includes(rule.text)) open.push(`[[${rule.doc}]]의 「지킬 것」에 승인받은 내용이 없거나 문서가 「유효」가 아니다: ${rule.text}`)
  }
  for (const path of task.approval.related ?? []) {
    if (!existsSync(join(root, path))) open.push(`함께 고치기로 한 문서가 없다: ${path}`)
    else if (fileHash(root, path) === task.related[path]) open.push(`함께 고치기로 한 문서가 그대로다: ${path}`)
  }
  for (const doc of task.wiki.changing ?? []) {
    if (doc.path.startsWith(`${config.wiki.dir}/`)) {
      if (fileHash(root, doc.path) === doc.hash) open.push(`결정을 바꾸기로 했는데 문서가 그대로다: ${doc.path}`)
    } else if (task.approval.rules.length === 0) open.push(`${doc.path}의 결정을 바꾸기로 했는데 새 「지킬 것」이 없다. 설계에 적고 다시 승인받는다.`)
  }
  return open
}

function stage(root, config, task) {
  if (!task.wiki) return '위키 확인 전'
  if (task.wiki.conflict) return '부딪힌 것을 사용자에게 묻는 중'
  if (!task.design) return '질문 · 설계 중'
  if (!task.approval) return '승인 전'
  return task.green?.code === snapshot(root, config, task.base).code ? '마무리 중' : '구현 중'
}

/* 훅 */

const elsewhere = (root, cwd) => (findHome(cwd) === root ? '' : `\n${root}에서 명령을 돌린다.`)

function openHomes(input) {
  const places = [input.cwd ?? process.cwd(), process.env.CLAUDE_PROJECT_DIR].filter(Boolean)
  return [...new Set(places.map(findHome).filter(Boolean))]
}

function hookSession(input) {
  const [root] = openHomes(input)
  if (!root) return null
  let now
  let english = ''
  try {
    if (readConfig(root).language === 'en') english = readFileSync(join(HERE, 'english.md'), 'utf8')
    now = currentWork(root)
  } catch (error) {
    now = `\n## 깨진 파일\n\n${error.message}\n고치기 전에는 하네스가 확인하지 못한다. 먼저 사용자에게 알린다.\n`
  }
  return { hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: readFileSync(join(HERE, 'session-start.md'), 'utf8') + english + now } }
}

function currentWork(root) {
  const config = readConfig(root)
  const task = readTask(root)
  if (!task) return ''
  return `\n## 하던 일\n\n${bullets([
    `요청: ${task.title}`,
    `설계 문서: ${task.design?.path ?? '아직 없음'} · 단계: ${stage(root, config, task)}`,
    `\`harness:flow\` 스킬과 설계 문서를 다시 읽고 이어서 한다. 자세한 기록은 \`${CLI} status\`. 새 요청이 다른 일이면 어떻게 할지 묻는다.`,
  ])}\n`
}

const deny = (reason) => ({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: reason } })

function nearestDir(path) {
  let dir = dirname(path)
  while (!existsSync(dir)) dir = dirname(dir)
  return dir
}

function pathIn(root, asked) {
  const dir = nearestDir(asked)
  const isPlain = existsSync(asked) && !lstatSync(asked).isSymbolicLink()
  const path = relative(root, isPlain ? realpathSync.native(asked) : join(realpathSync.native(dir), relative(dir, asked)))
  return path.startsWith('..') || isAbsolute(path) ? null : path.split(sep).join('/')
}
const filesIn = (root, text) => csv(text).map((f) => pathIn(root, resolve(root, f)) ?? refuse(`저장소 밖의 파일이다: ${f}`))

function hookEdit(input) {
  const cwd = input.cwd ?? process.cwd()
  const target = input.tool_input?.file_path ?? input.tool_input?.notebook_path
  if (!target) return null
  const asked = resolve(cwd, target)
  const root = findHome(nearestDir(asked))
  const path = root && pathIn(root, asked)
  if (!path || path.startsWith('.harness/')) return null
  try {
    const reason = editBlock(root, readConfig(root), path)
    return reason && deny(reason + elsewhere(root, cwd))
  } catch (error) {
    return deny(`하네스가 확인하지 못했다: ${error.message}`)
  }
}

function hookStop(input) {
  const cwd = input.cwd ?? process.cwd()
  const reasons = openHomes(input).map((root) => stopBlock(root, input, cwd)).filter(Boolean)
  return reasons.length > 0 ? { decision: 'block', reason: reasons.join('\n\n') } : null
}

function stopBlock(root, input, cwd) {
  rmSync(quickPath(root), { force: true })
  if (input.stop_hook_active || !existsSync(taskPath(root))) return null
  let config, task
  try {
    config = readConfig(root)
    task = readTask(root)
  } catch (error) {
    return `열린 작업이 있는데 하네스가 확인하지 못했다.\n${error.message}\n고칠 수 있으면 고치고, 아니면 테스트와 검토를 확인하지 못했다고 사용자에게 말한다.`
  }
  const now = snapshot(root, config, task.base)
  const part = task.approval ? 'code' : 'product'
  if (now[part] === task.start[part] || task.paused?.code === now.code) return null
  const open = openItems(root, config, task)
  return `코드를 바꿨는데 작업이 끝나지 않았다.\n${bullets(open.length > 0 ? open : [`남은 것은 ${CLI} finish 뿐이다.`])}\n사용자의 답을 기다리거나 막혔으면 ${CLI} pause "<까닭>"으로 적고, 끝나지 않았다고 사용자에게 말한다.${elsewhere(root, cwd)}`
}

/* 명령 */

function runOne(root, command, log) {
  return new Promise((done) => {
    const child = spawn(command, { cwd: root, shell: true, stdio: ['ignore', 'pipe', 'pipe'] })
    let out = ''
    child.stdout.on('data', (d) => (out += d))
    child.stderr.on('data', (d) => (out += d))
    child.on('close', (exit) => {
      mkdirSync(dirname(log), { recursive: true })
      writeFileSync(log, out)
      done({ command, exit: exit ?? 1, log: relative(root, log), tail: out.trimEnd().split('\n').slice(-25).join('\n') })
    })
  })
}

async function runTests(root, config, id) {
  const jobs = config.test.map((t, i) => ({ ...t, log: join(stateDir(root), 'logs', `${id}-${i + 1}.log`) }))
  const together = await Promise.all(jobs.filter((j) => !j.alone).map((j) => runOne(root, j.run, j.log)))
  const alone = []
  for (const job of jobs.filter((j) => j.alone)) alone.push(await runOne(root, job.run, job.log))
  return [...together, ...alone]
}

function init({ language = 'en' }) {
  if (!LANGUAGES.includes(language)) refuse(`--language에는 ${LANGUAGES.join('나 ')}를 적는다.`)
  const root = findRoot(process.cwd()) ?? refuse('git 저장소가 아니다.')
  const configPath = join(root, '.harness', 'config.json')
  if (!existsSync(configPath)) writeJson(configPath, { language, ...DEFAULTS })
  mkdirSync(join(root, readConfig(root).wiki.dir), { recursive: true })
  try {
    git(root, 'check-ignore', '-q', '.harness/state/x')
  } catch {
    const ignore = join(root, '.gitignore')
    const text = existsSync(ignore) ? readFileSync(ignore, 'utf8') : ''
    writeFileSync(ignore, `${text}${text === '' || text.endsWith('\n') ? '' : '\n'}.harness/state/\n`)
  }
  return `준비했다: ${root} (language: ${readConfig(root).language})\n.harness/config.json의 test에 전체 테스트 명령을 적는다. 일하는 법은 새 대화부터 들어간다.`
}

function showSearch(config, result, all, changes) {
  if (result.found.length === 0) return '걸린 문서가 없다. 다른 낱말로 한 번 더 찾는다.'
  const wiki = result.found.filter((f) => f.wiki)
  const old = result.found.filter((f) => !f.wiki)
  const shown = all ? old : old.slice(0, 15)
  const lines = []
  for (const { doc, why } of wiki) {
    lines.push(`${doc.path} — ${doc.title}\n  상태 ${doc.status || '없음'} · ${why.join(' · ')}`)
    if (!STATES.includes(doc.status)) lines.push(`  ⚠ 상태는 ${STATES.join(' · ')} 가운데 하나다. 지금은 훅이 이 문서를 보지 않는다.`)
    if (changes.get(doc.path) >= config.wiki.staleCommits) lines.push(`  ⚠ 이 문서를 고친 뒤 범위의 코드가 ${changes.get(doc.path)}번 바뀌었다. 지금 코드와 맞는지 보고 쓴다.`)
    if (doc.rules) lines.push(`  지킬 것\n${doc.rules.replace(/^/gm, '    ')}`)
  }
  for (const { doc, why, parts } of shown) {
    lines.push(`${doc.path} (옛 기록)\n  ${why.join(' · ')}${parts ? ` · 줄 ${parts.map((p) => `${p.from}-${p.to}`).join(', ')}` : ''}`)
  }
  if (shown.length < old.length) lines.push(`옛 기록 ${old.length - shown.length}개를 더 보려면 --all`)
  const next =
    result.reader === 'agent'
      ? `읽을 양이 기준 ${config.wiki.agentReadKB}KB를 넘는다. harness:wiki-reader 에이전트에게 맡긴다.`
      : '직접 읽는다. 옛 기록은 걸린 줄만 읽는다.'
  return `${result.found.length}개 · 읽을 양 ${(result.bytes / 1000).toFixed(1)}KB\n${next}\n\n${lines.join('\n')}`
}

const csv = (text) => (text ?? '').split(',').map((t) => t.trim()).filter(Boolean)

const COMMANDS = {
  start({ root, config, task, text, values }) {
    if (task) refuse(`열린 작업이 있다: ${task.title}. 끝내거나 cancel로 닫는다.`)
    const title = required(text, '요청을 적는다.')
    const kind = named(values.kind ?? '')
    if (!KINDS.includes(kind)) refuse(`--kind에 ${KINDS.join(' · ')} 가운데 하나를 적는다.`)
    let base
    try {
      base = git(root, 'rev-parse', '--verify', 'HEAD').trim()
    } catch {
      refuse('아직 커밋이 없어 무엇이 바뀌었는지 견줄 수 없다. 사용자에게 묻고 첫 커밋을 먼저 한다.')
    }
    const startedAt = new Date().toISOString()
    writeJson(taskPath(root), { id: startedAt.replace(/[:.]/g, '-'), title, kind, base, startedAt, start: snapshot(root, config, base), searches: [] })
    return `시작했다: ${kind} — ${title}\n다음: ${CLI} search <낱말...>`
  },
  quick({ root, text, values }) {
    const why = required(text, '제품의 동작이 바뀌지 않는 까닭을 적는다.')
    const files = filesIn(root, values.files)
    if (files.length === 0) refuse('--files에 고칠 파일을 쉼표로 적는다.')
    const record = { why, files, at: new Date().toISOString() }
    writeJson(quickPath(root), record)
    appendFileSync(join(stateDir(root), 'quick.jsonl'), `${JSON.stringify(record)}\n`)
    return `이번 답을 끝낼 때까지 고칠 수 있다: ${files.join(', ')}\n고친 뒤 이 파일과 관련된 테스트를 돌리고 결과를 말한다.`
  },
  search({ config, root, task, words, values, save }) {
    const files = filesIn(root, values.files)
    if (words.length + files.length === 0) refuse('찾을 낱말이나 --files를 적는다.')
    const result = search(root, config, words, files)
    if (task && !task.approval) {
      const record = { words, files, found: result.found.length, KB: Math.round(result.bytes / 100) / 10, reader: result.reader }
      save({ searches: [...task.searches, record] })
    }
    const shown = result.found.filter((f) => f.wiki).map((f) => f.doc)
    return showSearch(config, result, values.all, codeChanges(root, config, shown))
  },
  'wiki-check'({ root, config }) {
    const docs = wikiDocs(root, config)
    const limit = config.wiki.staleCommits
    const changes = codeChanges(root, config, docs)
    const old = [...changes].filter(([, n]) => n >= limit).sort((a, b) => b[1] - a[1])
    const show = (items) => bullets(items.length > 0 ? items : ['없음'])
    return [
      `문서 ${docs.length}개를 봤다.`,
      `고쳐야 함\n${show(wikiErrors(root, config))}`,
      limit === null
        ? '확인 필요 — 꺼져 있다 (wiki.staleCommits)'
        : `확인 필요 — 문서를 고친 뒤 범위의 코드가 ${limit}번 이상 바뀜\n${show(old.map(([path, n]) => `${path}: ${n}번`))}\n기준보다 적게 바뀐 문서 ${changes.size - old.length}개`,
    ].join('\n\n')
  },
  'wiki-result'({ config, root, task, text, values, save }) {
    if (!['clear', 'conflict'].includes(text)) refuse('clear나 conflict를 적는다.')
    if (task.searches.length === 0) refuse(`먼저 찾는다: ${CLI} search <낱말...>`)
    if (task.wiki?.conflict) refuse('이미 부딪힌 것이 있다. 사용자에게 묻고 decide로 적는다.')
    const note = required(values.note, '--note에 까닭을 적는다. 찾지 못했으면 무엇을 찾았는지 적는다.')
    const read = [...csv(values.read), ...csv(values.with)].map((r) => findDoc(root, config, r).path)
    const next = { ...task.wiki, read: [...new Set([...(task.wiki?.read ?? []), ...read])], notes: [...(task.wiki?.notes ?? []), note] }
    if (text === 'conflict') {
      const docs = csv(values.with).map((r) => findDoc(root, config, r).path)
      if (docs.length === 0) refuse('--with에 부딪히는 문서를 적는다.')
      next.conflict = { note, docs: docs.map((path) => ({ path, hash: fileHash(root, path) })) }
    }
    save({ wiki: next })
    return text === 'clear' ? '적었다.' : '적었다. 문서 · 지킬 것 · 이번 요청 · 찾은 길 · 권하는 것을 보여 주고 요청 변경 · 결정 변경 · 취소를 묻는다.'
  },
  decide({ root, task, text, values, save }) {
    if (!['request', 'rule'].includes(text)) refuse('request(요청 변경)나 rule(결정 변경)을 적는다. 취소는 cancel이다.')
    if (!task.wiki?.conflict) refuse('부딪힌 기록이 없다.')
    const answer = required(values.answer, '--answer에 사용자의 말을 그대로 적는다.')
    const { conflict, ...wiki } = task.wiki
    const decisions = [...(task.decisions ?? []), { choice: text, answer, conflict }]
    if (text === 'request') {
      const title = required(values.title, '--title에 바뀐 요청을 적는다.')
      save({ title, decisions, searches: [], wiki: undefined, approval: undefined, green: undefined, review: undefined })
      return `요청을 바꿨다: ${title}\n다시 ${CLI} search부터 한다.`
    }
    save({ decisions, wiki: { ...wiki, changing: [...(wiki.changing ?? []), ...conflict.docs] }, approval: undefined })
    return '적었다. 설계 문서의 「앞으로 지킬 것」에 새 결정을 적고 승인받는다.'
  },
  design({ root, config, task, text, save }) {
    if (!task.wiki || task.wiki.conflict) refuse(startBlock(root, task))
    const path = `${config.wiki.dir}/${basename(required(text, '설계 문서를 적는다.'), '.md')}.md`
    if (!existsSync(join(root, path))) refuse(`문서가 없다: ${path}`)
    const source = readFileSync(join(root, path), 'utf8')
    const doc = parseDoc(source)
    if (doc.status !== '제안') refuse('설계 문서의 상태는 「제안」이어야 한다.')
    const empty = DESIGN.filter((s) => !doc.sections[s])
    if (empty.length > 0) refuse(`비었거나 없는 칸: ${empty.join(' · ')}`)
    futureRules(doc)
    relatedDocs(root, config, doc)
    save({ design: { path, hash: sha(source) }, approval: undefined })
    return `적었다: ${path}\n문서 내용을 사용자에게 보여 주고 승인을 묻는다. 답을 받기 전에는 approve를 쓰지 않는다.`
  },
  approve({ root, config, task, values, save }) {
    if (!task.design) refuse(`설계 문서가 먼저다: ${CLI} design <문서>`)
    const answer = required(values.answer, '--answer에 사용자의 말을 그대로 적는다.')
    if (fileHash(root, task.design.path) !== task.design.hash) refuse('보여 준 뒤에 설계 문서가 바뀌었다. design부터 다시 한다.')
    const doc = readDesign(root, task)
    const related = relatedDocs(root, config, doc)
    save({
      related: { ...Object.fromEntries(related.map((path) => [path, fileHash(root, path)])), ...task.related },
      approval: { answer, part: approvedPart(doc), rules: futureRules(doc), related, at: new Date().toISOString() },
    })
    return '적었다. harness:tdd 스킬을 읽고 테스트부터 쓴다.'
  },
  async test({ root, config, task, save }) {
    if (config.test.length === 0) refuse('.harness/config.json의 test가 비었다. 전체 테스트 명령을 적는다.')
    const code = () => (task ? snapshot(root, config, task.base).code : null)
    const before = code()
    const results = await runTests(root, config, task?.id ?? 'no-task')
    const record = (green) => (!task || save({ green }) ? '' : '\n\n테스트하는 동안 작업이 닫혀서 결과를 적지 않았다.')
    const failed = results.filter((r) => r.exit !== 0)
    const passed = results.filter((r) => r.exit === 0)
    if (failed.length > 0) {
      const note = record(undefined)
      const good = passed.length > 0 ? `\n\n통과\n${bullets(passed.map((r) => r.command))}` : ''
      refuse(failed.map((r) => `실패 (exit ${r.exit}) ${r.command}\n${r.tail}\n전체 출력 ${r.log}`).join('\n\n') + good + note)
    }
    if (code() !== before) refuse('테스트를 돌리는 동안 코드가 바뀌었다. 다시 돌린다.')
    const note = record({ commands: results.map((r) => r.command), code: before })
    return `모두 통과했다.\n${results.map((r) => `- ${r.command}\n${r.tail.split('\n').slice(-6).join('\n')}`).join('\n')}${note}`
  },
  review({ root, config, task, text, values, save }) {
    if (!['ok', 'fix', 'no'].includes(text)) refuse('ok(된다) · fix(고치면 된다) · no(안 된다) 가운데 하나를 적는다.')
    if (!task.green) refuse(`전체 테스트를 통과한 뒤에 검토한다 (${CLI} test).`)
    save({ review: { opinion: text, note: required(values.note, '--note에 심각도별 지적과 판단에서 뺀 것을 적는다.'), code: snapshot(root, config, task.base).code } })
    return text === 'ok' ? '적었다.' : '적었다. 「반드시」와 「고치는 게 좋음」을 테스트부터 써서 고치고 전체 테스트를 다시 돌린다.'
  },
  pause({ root, config, task, text, save }) {
    save({ paused: { why: required(text, '까닭을 적는다.'), code: snapshot(root, config, task.base).code } })
    return '적었다. 끝나지 않았다고 사용자에게 말한다.'
  },
  cancel({ root, config, task, text, save }) {
    const why = required(text, '까닭을 적는다.')
    if (task.design && readDesign(root, task)?.status !== '취소됨') refuse(`설계 문서의 상태를 「취소됨」으로 바꾸고 까닭을 적은 뒤에 한다: ${task.design.path}`)
    save({ cancelled: why })
    const left = changedFiles(root, task.base).filter((f) => isCode(config, f))
    const changed = snapshot(root, config, task.base).code !== task.start.code
    closeTask(root, { ...task, cancelled: why }, 'cancelled')
    return changed ? `취소했다. 바뀐 코드는 그대로 있다. 되돌리지 말고 사용자에게 알린다.\n${bullets(left)}` : '취소했다.'
  },
  status({ root, config, task }) {
    const edited = list(git(root, 'diff', '--name-only', '--diff-filter=MD', '--no-renames', '-z', task.base)).filter((f) => TEST_FILE.test(f))
    const show = (title, items, none = '없음') => `${title}\n${bullets(items.length > 0 ? items : [none])}`
    return [
      `단계: ${stage(root, config, task)}`,
      JSON.stringify(task, null, 2),
      show('바뀐 파일', changedFiles(root, task.base)),
      show('고치거나 지운 기존 테스트', edited),
      show('남은 것', openItems(root, config, task), 'finish'),
    ].join('\n\n')
  },
  finish({ root, config, task }) {
    const open = openItems(root, config, task)
    if (open.length > 0) refuse(`아직 끝나지 않았다.\n${bullets(open)}`)
    closeTask(root, task, 'done')
    return `끝났다. 기록 .harness/state/done/${task.id}.json\n결과를 모두 알리고 PR까지 · 커밋만 · 그대로 두기를 묻는다.`
  },
}
const WITHOUT_TASK = ['start', 'quick', 'search', 'wiki-check', 'test']

function readArgs(args) {
  try {
    return parseArgs({
      args,
      allowPositionals: true,
      options: { all: { type: 'boolean' }, ...Object.fromEntries(['kind', 'files', 'read', 'with', 'note', 'answer', 'title', 'language'].map((k) => [k, { type: 'string' }])) },
    })
  } catch (error) {
    return refuse(error.message)
  }
}

async function main(argv) {
  const [name, ...rest] = argv
  if (name === 'init') return init(readArgs(rest).values)
  const hook = { 'hook-session': hookSession, 'hook-edit': hookEdit, 'hook-stop': hookStop }[name]
  if (hook) {
    const out = hook(JSON.parse(readFileSync(0, 'utf8')))
    return out ? JSON.stringify(out) : ''
  }
  if (!Object.hasOwn(COMMANDS, name ?? '')) refuse(`쓸 수 있는 것: init · ${Object.keys(COMMANDS).join(' · ')}`)
  const root = findHome(process.cwd()) ?? refuse(`.harness/config.json이 없다. git 저장소에서 ${CLI} init을 먼저 한다.`)
  const config = readConfig(root)
  const parsed = readArgs(rest)
  const task = readTask(root)
  if (!task && !WITHOUT_TASK.includes(name)) refuse(`열린 작업이 없다. ${CLI} start "<요청>" --kind <종류>`)
  const save = (patch) => {
    const now = readJson(taskPath(root))
    if (now?.id !== task.id) return false
    writeJson(taskPath(root), { ...now, ...patch })
    return true
  }
  return COMMANDS[name]({ root, config, task, save, values: parsed.values, words: parsed.positionals, text: parsed.positionals.join(' ') })
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  try {
    const out = await main(process.argv.slice(2))
    if (out) console.log(out)
  } catch (error) {
    if (!(error instanceof Refused)) throw error
    console.error(error.message)
    process.exit(1)
  }
}
