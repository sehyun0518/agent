import assert from 'node:assert/strict'
import { execFileSync, spawn, spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { ENGLISH, matchesScope, parseDoc } from './precedent.mjs'
import { MESSAGES } from './messages.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const BIN = join(HERE, 'bin', 'precedent')
const HOOKS = JSON.parse(readFileSync(join(HERE, 'hooks', 'hooks.json'), 'utf8')).hooks
const init = (root, ...args) => spawnSync(BIN, ['init', ...args], { cwd: root, encoding: 'utf8' })
function runHook(root, event, input, plugin = HERE) {
  const r = spawnSync(HOOKS[event][0].hooks[0].command, { cwd: root, shell: true, encoding: 'utf8', input: JSON.stringify({ cwd: root, ...input }), env: { ...process.env, CLAUDE_PLUGIN_ROOT: plugin, CLAUDE_PROJECT_DIR: root } })
  assert.equal(r.status, 0, r.stderr)
  return r.stdout.trim() === '' ? null : JSON.parse(r.stdout)
}
const doc = (status, scope, rules, more = '') => `---\n상태: ${status}\n범위:\n${scope.map((s) => `  - ${s}`).join('\n')}\n---\n# 문서\n\n## 지킬 것\n- ${rules}\n${more}`

function repo(config = {}, folder = '') {
  const root = join(mkdtempSync(join(tmpdir(), 'nh-')), folder)
  mkdirSync(root, { recursive: true })
  const read = (path) => readFileSync(join(root, path), 'utf8')
  const put = (path, text) => {
    mkdirSync(dirname(join(root, path)), { recursive: true })
    writeFileSync(join(root, path), text)
  }
  const git = (...args) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', ...args], { cwd: root, encoding: 'utf8' })
  git('init', '-q')
  put('src/add.mjs', 'export const add = (a, b) => a - b\n')
  put('src/log.mjs', 'export const log = 1\n')
  put('src/add.test.mjs', "import assert from 'node:assert/strict'\nimport { add } from './add.mjs'\nassert.equal(add(0, 0), 0)\n")
  put('docs/wiki/sum.md', doc('유효', ['src/add.mjs'], '덧셈은 정수만 받는다', '\n## 이어진 문서\n- [[rank]] — 합을 쓴다\n'))
  put('docs/wiki/rank.md', doc('유효', ['순위'], '점수는 내려가지 않는다'))
  put('docs/wiki/record.md', doc('유효', ['src/log.mjs'], '기록은 지우지 않는다'))
  put('docs/adr/0001-old.md', '# 옛 결정\n\n앞\n\n## 덧셈\n\n덧셈은 빠르게.\n\n## 뒤\n\n끝\n')
  put('docs/adr/README.md', '# 덧셈 목록\n')
  const ready = init(root)
  assert.equal(ready.status, 0, ready.stderr)
  put('.precedent/config.json', JSON.stringify({ test: ['node src/add.test.mjs'], ...config }))
  git('add', '-A')
  git('commit', '-qm', 'init')
  const run = (...args) => {
    const r = spawnSync(BIN, args, { cwd: root, encoding: 'utf8' })
    return { ok: r.status === 0, text: r.stdout + r.stderr }
  }
  const must = (...args) => {
    const r = run(...args)
    assert.ok(r.ok, `${args.join(' ')}\n${r.text}`)
    return r.text
  }
  const refused = (pattern, ...args) => {
    const r = run(...args)
    assert.ok(!r.ok, `${args.join(' ')}가 거절돼야 한다\n${r.text}`)
    assert.match(r.text, pattern)
  }
  const hook = (event, input) => runHook(root, event, input)
  const edit = (path) => hook('PreToolUse', { tool_name: 'Edit', tool_input: { file_path: join(root, path) } })?.hookSpecificOutput.permissionDecisionReason ?? 'allow'
  const stop = (extra = {}) => hook('Stop', { stop_hook_active: false, ...extra })?.reason ?? 'allow'
  const session = () => hook('SessionStart', { source: 'startup' })?.hookSpecificOutput.additionalContext ?? null
  return { root, read, put, git, run, must, refused, hook, edit, stop, session }
}

const design = ({ status = '제안', way = '더하기로 바꾼다', rules = '없음', related = '없음', values = '| 1, 2 | 3 |' } = {}) =>
  `---\n종류: 설계\n상태: ${status}\n---\n# 덧셈\n\n## 바라는 결과\n맞게 더한다\n\n## 방법\n${way}\n\n## 바꿀 곳\nsrc/add.mjs\n\n## 제가 정한 것\n- 없음\n\n## 앞으로 지킬 것\n${rules}\n\n## 함께 고칠 문서\n${related}\n\n## 테스트할 값\n${values}\n`
const FIXED = 'export const add = (a, b) => a + b\n'

function checked(r) {
  r.must('start', '덧셈 고치기', '--kind', '버그')
  r.must('search', '덧셈')
  r.must('wiki-result', 'clear', '--read', 'sum', '--note', '정수 규칙을 지킨다')
}
function approved(r, options) {
  checked(r)
  r.put('docs/wiki/fix-add.md', design(options))
  r.must('design', 'fix-add')
  r.must('approve', '--answer', '응 그렇게 해줘')
}
function built(r, options) {
  approved(r, options)
  r.put('src/add.mjs', FIXED)
  r.must('test')
  r.must('review', 'ok', '--note', '지적 없음')
}

test('문서를 읽는다', () => {
  const d = parseDoc('---\r\n상태: "유효"\r\n범위: [src/a.ts, 순위]\r\n---\r\n# 이름\r\n\r\n## 지킬 것\r\n- 하나\r\n\r\n### 덧붙임\r\n둘\r\n\r\n## 이어진 문서\r\n- [[b|비]] [c](./c.md) [밖](https://x.y/z.md)\r\n')
  assert.deepEqual([d.title, d.status, d.scope, d.links], ['이름', '유효', ['src/a.ts', '순위'], ['b', 'c']])
  assert.match(d.rules, /하나[\s\S]*둘/)
})

test('영어 이름으로 쓴 문서도 한국어와 똑같이 읽는다', () => {
  const ko = parseDoc('---\n종류: 설계\n상태: 유효\n범위:\n  - src/a.ts\n---\n# A\n\n## 지킬 것\n- one\n\n## 방법\nx\n')
  const en = parseDoc('---\nType: 설계\nstatus: Active\nscope:\n  - src/a.ts\n---\n# A\n\n## Rules\n- one\n\n## approach\nx\n')
  assert.deepEqual(en, ko)
  for (const [name, want] of [['proposed', '제안'], ['done', '끝남'], ['cancelled', '취소됨'], ['replaced', '대체됨'], ['actve', 'actve'], ['constructor', 'constructor']]) {
    assert.equal(parseDoc(`---\nstatus: ${name}\n---\n`).status, want)
  }
  assert.match(parseDoc('## 지킬 것\n- one\n\n## Rules\n- two\n').rules, /one[\s\S]*two/)
})

test('영어 저장소에서 영어 문서로 처음부터 끝까지 간다', () => {
  const r = repo({ language: 'en' })
  const text = (status, related = '- [[rank]]: explain the sum') => `---\ntype: design\nstatus: ${status}\n---\n# Add\n\n## Goal\nAdd correctly\n\n## Approach\nUse plus\n\n## Changes\nsrc/add.mjs\n\n## My choices\n- None\n\n## New rules\n- [[add-rule]]: Adds two numbers\n\n## Documents to update\n${related}\n\n## Values to test\n| 1, 2 | 3 |\n`
  assert.match(r.must('start', 'Fix add', '--kind', 'bug'), /버그/)
  r.must('search', '덧셈')
  r.must('wiki-result', 'clear', '--read', 'sum', '--note', 'ok')
  r.put('docs/wiki/fix-add.md', text('done', 'None'))
  r.refused(/제안/, 'design', 'fix-add')
  r.put('docs/wiki/fix-add.md', text('proposed', 'None'))
  r.must('design', 'fix-add')
  r.put('docs/wiki/fix-add.md', text('proposed'))
  r.must('design', 'fix-add')
  r.must('approve', '--answer', 'yes')
  r.put('src/add.mjs', FIXED)
  r.must('test')
  r.must('review', 'ok', '--note', 'none')
  r.put('docs/wiki/fix-add.md', text('done'))
  r.put('docs/wiki/rank.md', `${r.read('docs/wiki/rank.md')}\nMore.\n`)
  r.refused(/add-rule/, 'finish')
  r.put('docs/wiki/add-rule.md', '---\nstatus: active\nscope:\n  - src/add.mjs\n---\n# Add\n\n## Rules\n- Adds two numbers\n')
  r.must('finish')
  r.must('start', 'Next', '--kind', 'feature')
  assert.match(r.must('wiki-check'), /고쳐야 함\n- 없음/)
})

test('처음 준비하면 영어이고, 고르면 한국어이고, 언어 칸이 없던 저장소는 한국어로 둔다', () => {
  const make = (...args) => {
    const root = mkdtempSync(join(tmpdir(), 'nh-'))
    execFileSync('git', ['init', '-q'], { cwd: root })
    return { root, ...init(root, ...args), config: () => JSON.parse(readFileSync(join(root, '.precedent/config.json'), 'utf8')) }
  }
  const session = (root) => runHook(root, 'SessionStart', { source: 'startup' }).hookSpecificOutput.additionalContext
  const guide = readFileSync(join(HERE, 'english.md'), 'utf8')
  const en = make()
  assert.equal(en.config().language, 'en')
  assert.match(en.stdout, /precedent:import/)
  assert.ok(en.stdout.includes(guide.trim()))
  assert.ok(session(en.root).includes(guide))
  const ko = make('--language', 'ko')
  assert.equal(ko.config().language, 'ko')
  assert.ok(!ko.stdout.includes(guide.trim()))
  assert.ok(!session(ko.root).includes(guide))
  init(ko.root, '--language', 'en')
  assert.equal(ko.config().language, 'ko')
  assert.ok(!session(repo().root).includes(guide))
  const wrong = make('--language', 'fr')
  assert.notEqual(wrong.status, 0)
  assert.match(wrong.stderr, /en[\s\S]*ko/)
  assert.ok(!existsSync(join(wrong.root, '.precedent')))
  repo({ language: 'fr' }).refused(/language/, 'wiki-check')
})

test('훅 메시지는 두 언어에 모두 있다', () => {
  const shape = (texts) => Object.entries(texts).map(([key, text]) => [key, text.length])
  assert.deepEqual(shape(MESSAGES.en), shape(MESSAGES.ko))
  for (const [key, text] of Object.entries(MESSAGES.en)) {
    const args = key === 'notFinished' ? [['A1']] : ['A1', 'B2'].slice(0, text.length)
    for (const texts of [MESSAGES.en, MESSAGES.ko]) for (const arg of args.flat()) assert.ok(texts[key](...args).includes(arg), key)
    assert.doesNotMatch(text(...args), /[가-힣]/, key)
  }
})

test('영어 저장소에서는 훅이 영어로 말한다', () => {
  const r = repo({ language: 'en' })
  const said = (text, pattern) => {
    assert.match(text, pattern)
    assert.doesNotMatch(text, /[가-힣]/)
  }
  said(r.edit('src/add.mjs'), /No task is open/)
  r.must('start', 'Fix add', '--kind', 'bug')
  said(r.edit('src/add.mjs'), /Check the wiki first/)
  r.must('search', '덧셈')
  r.must('wiki-result', 'clear', '--read', 'sum', '--note', 'ok')
  said(r.edit('src/add.mjs'), /not approved/)
  r.put('docs/wiki/fix-add.md', design())
  r.must('design', 'fix-add')
  r.must('approve', '--answer', 'yes')
  said(r.edit('src/log.mjs'), /have not checked: docs\/wiki\/record\.md/)
  r.put('src/add.mjs', FIXED)
  said(r.stop(), /not finished[\s\S]*tests have not passed[\s\S]*no review[\s\S]*not marked done/)
  said(r.stop({ cwd: tmpdir() }), /Run the commands in/)
  r.put('.precedent/config.json', '{"language": "en", "test": "x"}')
  said(r.stop(), /could not check[\s\S]*test must be a list/)
  r.put('.precedent/config.json', '{"language": "en",')
  assert.match(r.edit('src/add.mjs'), /JSON is broken/)
  r.put('.precedent/config.json', '{"language": "fr"}')
  said(r.edit('src/add.mjs'), /language must be en or ko/)
})

test('영어 안내에 적힌 이름을 모두 알아본다', () => {
  const rows = [...readFileSync(join(HERE, 'english.md'), 'utf8').matchAll(/^\| ([가-힣 ]+) \| ([A-Za-z ]+) \|$/gm)].map((m) => [m[1], m[2]])
  const table = Object.fromEntries(rows.map(([ko, en]) => [en.toLowerCase(), ko]))
  for (const [en, ko] of Object.entries(ENGLISH)) assert.equal(table[en], ko, en)
})

test('범위를 파일 이름과 맞춘다', () => {
  for (const [scope, path, want] of [
    ['src/a.ts', 'src/a.ts', true],
    ['src/a.ts', 'src/a.tsx', false],
    ['src/chat/', 'src/chat/x/y.ts', true],
    ['src/chat/**', 'src/chat/x/y.ts', true],
    ['src/*.ts', 'src/x/y.ts', false],
    ['src/**/y.ts', 'src/y.ts', true],
    ['y.ts', 'src/x/y.ts', true],
    ['app/[id].tsx', 'app/[id].tsx', true],
    ['주간 순위', 'src/a.ts', false],
    ['Dockerfile', 'Dockerfile', true],
    ['Dockerfile', 'apps/web/Dockerfile', true],
    ['Dockerfile', 'src/Dockerfile.ts', false],
    ['src/단어.ts'.normalize('NFC'), 'src/단어.ts'.normalize('NFD'), true],
    ['src/단어/'.normalize('NFD'), 'src/단어/a.ts'.normalize('NFC'), true],
  ]) assert.equal(matchesScope(scope, path), want, `${scope} ↔ ${path}`)
})

test('대화를 시작하면 안내를 넣고, 하던 일이 있으면 함께 넣는다', () => {
  const r = repo()
  assert.equal(r.session(), readFileSync(join(HERE, 'session-start.md'), 'utf8'))
  approved(r)
  assert.match(r.session(), /하던 일[\s\S]*덧셈 고치기[\s\S]*fix-add\.md · 단계: 구현 중/)
})

test('띄어쓰기와 밑줄이 달라도 찾고, 두 글자 낱말은 다른 낱말의 뒷부분으로 걸리지 않는다', () => {
  const r = repo()
  r.put('docs/adr/0002-week.md', '# 주간 순위\n\nChat words를 센다.\n')
  r.put('docs/adr/0003-stem.md', '# 말\n\n어간으로 본다. (어간)\n')
  r.put('docs/adr/0004-noise.md', '# 화면\n\n안에 들어간 것.\n')
  r.must('start', '순위', '--kind', '버그')
  assert.match(r.must('search', '주간순위'), /0002-week/)
  assert.match(r.must('search', 'chat_words'), /0002-week/)
  const stem = r.must('search', '어간')
  assert.match(stem, /0003-stem/)
  assert.doesNotMatch(stem, /0004-noise/)
  assert.match(r.must('search', '들어간'), /0004-noise/)
})

test('단계마다 제품 코드를 막고, 승인받으면 연다', () => {
  const r = repo()
  assert.match(r.edit('src/add.mjs'), /열린 작업이 없다/)
  r.must('start', '덧셈 고치기', '--kind', '버그')
  assert.match(r.edit('src/add.mjs'), /위키 확인이 먼저/)
  r.refused(/먼저 찾는다/, 'wiki-result', 'clear', '--note', '없다')
  r.must('search', '덧셈')
  r.must('wiki-result', 'clear', '--read', 'sum', '--note', '지킨다')
  assert.match(r.edit('src/add.mjs'), /승인하지 않았다/)
  r.refused(/설계 문서가 먼저/, 'approve', '--answer', '응')
  r.put('docs/wiki/fix-add.md', design())
  r.must('design', 'fix-add')
  assert.match(r.edit('src/add.mjs'), /승인하지 않았다/)
  r.refused(/--answer/, 'approve')
  r.must('approve', '--answer', '응')
  assert.equal(r.edit('src/add.mjs'), 'allow')
})

test('문서 · 테스트 · 저장소 밖은 막지 않는다', () => {
  const r = repo()
  for (const path of ['docs/wiki/new.md', 'README.md', 'src/add.test.mjs', 'src/new/__tests__/x.mjs', '.precedent/config.json', '../밖.mjs']) assert.equal(r.edit(path), 'allow', path)
  assert.notEqual(r.edit('src/new/deep/x.mjs'), 'allow')
})

test('설정이 깨지면 막고 까닭을 말한다', () => {
  const r = repo()
  r.put('.precedent/config.json', '{')
  assert.match(r.edit('src/add.mjs'), /확인하지 못했다/)
  assert.equal(r.edit('.precedent/config.json'), 'allow')
})

test('동작이 바뀌지 않는 일은 적은 파일만, 그 답이 끝날 때까지 연다', () => {
  const r = repo()
  r.refused(/까닭/, 'quick', '--files', 'src/add.mjs')
  r.refused(/--files/, 'quick', '주석 오타')
  assert.match(r.must('quick', '주석 오타', '--files', 'src/add.mjs'), /관련된 테스트를 돌리고/)
  assert.equal(r.edit('src/add.mjs'), 'allow')
  assert.notEqual(r.edit('src/log.mjs'), 'allow')
  assert.equal(r.stop(), 'allow')
  assert.notEqual(r.edit('src/add.mjs'), 'allow')
})

test('확인하지 않은 유효 문서의 범위면 막고, 읽으면 연다', () => {
  const r = repo()
  approved(r)
  assert.match(r.edit('src/log.mjs'), /docs\/wiki\/record\.md/)
  r.must('wiki-result', 'clear', '--read', 'record', '--note', '기록을 지우지 않는다')
  assert.equal(r.edit('src/log.mjs'), 'allow')
  r.put('docs/wiki/draft.md', doc('제안', ['src/new.mjs'], '아직'))
  assert.equal(r.edit('src/new.mjs'), 'allow')
})

test('찾기는 이어진 문서와 옛 기록의 걸린 줄을 보이고 목록 파일은 뺀다', () => {
  const r = repo()
  const out = r.must('search', '정수')
  assert.match(out, /sum\.md[\s\S]*덧셈은 정수만 받는다/)
  assert.match(out, /rank\.md[\s\S]*\[\[sum\]\]에서 이어짐[\s\S]*점수는 내려가지 않는다/)
  const old = r.must('search', '빠르게')
  assert.match(old, /0001-old\.md[\s\S]*줄 5-8/)
  assert.doesNotMatch(r.must('search', '목록'), /README/)
  assert.match(r.must('search', '--files', 'src/log.mjs'), /record\.md[\s\S]*범위에 src\/log\.mjs/)
})

test('기준을 적지 않으면 읽을 양이 많아도 직접 읽는다', () => {
  const r = repo()
  r.put('docs/adr/0002-big.md', `# 쿠폰\n${'쿠폰을 쓴다. '.repeat(20000)}\n`)
  assert.doesNotMatch(r.must('search', '쿠폰'), /wiki-reader/)
})

test('읽을 양이 기준을 넘을 때만 새 에이전트에게 맡긴다', () => {
  const big = `# 큰 것\n\n${'쿠폰 '.repeat(6000)}\n`
  for (const [agentReadKB, want] of [[30, true], [60, false], [0, true], [null, false]]) {
    const r = repo({ wiki: { agentReadKB } })
    r.put('docs/adr/0002-big.md', big)
    assert.equal(/wiki-reader/.test(r.must('search', '쿠폰')), want, String(agentReadKB))
    assert.equal(/wiki-reader/.test(r.must('search', '빠르게')), agentReadKB === 0)
  }
})

test('위키 검사는 끊긴 링크와 없는 파일과 잘못된 상태를 알린다', () => {
  const r = repo()
  assert.match(r.must('wiki-check'), /문서 3개를 봤다[\s\S]*고쳐야 함\n- 없음[\s\S]*확인 필요[^\n]*\n- 없음/)
  r.put('src/chat/a.mjs', '')
  const body = '\n[[0001-old]] [옛](../adr/0001-old.md) [목록](../adr/README.md) [없음](../adr/none.md) [밖](https://a.b/c.md)\n`[[code]]`\n```\n[[fence]]\n```\n- [[gone]]\n'
  r.put('docs/wiki/bad.md', doc('유효', ['src/gone.mjs', 'src/chat', 'src/chat/', 'src/**/a.mjs', 'log.mjs', '주간 순위', '읽기/쓰기'], '규칙', body))
  r.put('docs/wiki/typo.md', doc('유호', ['src/gone.mjs'], '규칙', '[[gone]]'))
  r.put('docs/wiki/done.md', doc('끝남', ['src/gone.mjs'], '규칙', '[[gone]]'))
  const out = r.must('wiki-check')
  const bad = out.split('확인 필요')[0].split('\n').filter((l) => l.startsWith('- '))
  assert.deepEqual(bad, [
    '- docs/wiki/bad.md: 없는 문서로 이어진다 — gone, ../adr/none.md',
    '- docs/wiki/bad.md: 범위에 맞는 파일이 없다 — src/gone.mjs, src/chat',
    '- docs/wiki/typo.md: 상태가 유효 · 제안 · 끝남 · 취소됨 · 대체됨 가운데 하나가 아니다 — 유호',
  ])
})

test('문서를 고친 뒤 범위의 코드가 기준만큼 바뀌면 알리고, 문서를 다시 고치면 사라진다', () => {
  const r = repo({ wiki: { staleCommits: 2 } })
  const commit = (path, text) => {
    r.put(path, text)
    r.git('add', '-A')
    r.git('commit', '-qm', path)
  }
  r.put('docs/wiki/wide.md', doc('유효', ['src/add*'], '넓은 범위'))
  commit('docs/wiki/done.md', doc('끝남', ['src/add.mjs'], '옛 설계'))
  commit('src/add.mjs', `${FIXED}// 1\n`)
  commit('src/add.test.mjs', '// 테스트만\n')
  commit('src/log.mjs', 'export const log = 2\n')
  assert.match(r.must('wiki-check'), /확인 필요[^\n]*\n- 없음\n기준보다 적게 바뀐 문서 3개/)
  assert.doesNotMatch(r.must('search', '덧셈'), /번 바뀌었다/)
  commit('src/add.mjs', `${FIXED}// 2\n`)
  assert.match(r.must('wiki-check'), /확인 필요[^\n]*\n- docs\/wiki\/sum\.md: 2번\n- docs\/wiki\/wide\.md: 2번\n기준보다 적게 바뀐 문서 1개/)
  assert.match(r.must('search', '덧셈'), /sum\.md[\s\S]*범위의 코드가 2번 바뀌었다/)
  const main = r.git('branch', '--show-current').trim()
  r.git('switch', '-qc', 'side', 'HEAD~4')
  commit('src/add.mjs', `${FIXED}// 2\n`)
  r.git('switch', '-q', main)
  r.git('merge', '-q', '--no-edit', 'side')
  assert.match(r.must('wiki-check'), /sum\.md: 3번/)
  r.put('docs/wiki/sum.md', r.read('docs/wiki/sum.md').replace('상태: 유효', '상태: 유효\n확인: 2027-01-02'))
  assert.doesNotMatch(r.must('wiki-check'), /sum\.md/)
  r.git('commit', '-qam', '확인')
  assert.doesNotMatch(r.must('wiki-check'), /sum\.md/)
})

test('낡은 문서 기준은 끄거나 바꿀 수 있고 잘못 적으면 알린다', () => {
  const off = repo({ wiki: { staleCommits: null } })
  assert.match(off.must('wiki-check'), /확인 필요[^\n]*꺼져 있다/)
  const wrong = repo({ wiki: { staleCommits: 0 } })
  wrong.refused(/wiki\.staleCommits/, 'wiki-check')
  const fresh = repo()
  fresh.git('update-ref', '-d', 'HEAD')
  assert.match(fresh.must('wiki-check'), /문서 3개를 봤다/)
  assert.match(fresh.must('search', '덧셈'), /sum\.md/)
})

test('승인 뒤에 검토자가 찾아도 작업 기록은 그대로다', () => {
  const r = repo()
  approved(r)
  const before = r.read('.precedent/state/task.json')
  r.must('search', '정수')
  assert.equal(r.read('.precedent/state/task.json'), before)
})

test('부딪히면 멈추고, 결정을 바꾸면 문서가 바뀌어야 끝난다', () => {
  const r = repo()
  r.must('start', '소수도 더하기', '--kind', '기존 변경')
  r.must('search', '덧셈')
  r.must('wiki-result', 'conflict', '--with', 'sum', '--note', '정수만 받는다')
  assert.match(r.edit('src/add.mjs'), /부딪힌다: docs\/wiki\/sum\.md/)
  r.refused(/부딪힌다/, 'design', 'fix-add')
  r.refused(/이미 부딪힌/, 'wiki-result', 'clear', '--note', '괜찮다')
  r.must('decide', 'rule', '--answer', '소수도 받자')
  r.put('docs/wiki/fix-add.md', design({ rules: '- [[sum]]: 덧셈은 소수도 받는다' }))
  r.must('design', 'fix-add')
  r.must('approve', '--answer', '응')
  r.put('src/add.mjs', FIXED)
  r.must('test')
  r.must('review', 'ok', '--note', '없음')
  r.put('docs/wiki/fix-add.md', design({ status: '끝남', rules: '- [[sum]]: 덧셈은 소수도 받는다' }))
  r.refused(/승인받은 내용이 없거나[\s\S]*문서가 그대로다/, 'finish')
  r.put('docs/wiki/sum.md', doc('유효', ['src/add.mjs'], '덧셈은 소수도 받는다'))
  r.must('finish')
})

test('요청을 바꾸면 위키 확인부터 다시 한다', () => {
  const r = repo()
  r.must('start', '소수도 더하기', '--kind', '기존 변경')
  r.must('search', '덧셈')
  r.must('wiki-result', 'conflict', '--with', 'sum', '--note', '정수만 받는다')
  r.must('decide', 'request', '--title', '정수 덧셈 고치기', '--answer', '정수만 하자')
  assert.match(r.must('status'), /정수 덧셈 고치기/)
  assert.match(r.edit('src/add.mjs'), /위키 확인이 먼저/)
})

test('설계는 칸이 다 차고 제안 상태여야 한다', () => {
  const r = repo()
  checked(r)
  r.refused(/문서가 없다/, 'design', 'fix-add')
  r.put('docs/wiki/fix-add.md', design({ values: '' }))
  r.refused(/테스트할 값/, 'design', 'fix-add')
  r.put('docs/wiki/fix-add.md', design({ status: '유효' }))
  r.refused(/제안/, 'design', 'fix-add')
  r.put('docs/wiki/fix-add.md', `${design()}\n## New rules\nNone\n\n## 함께 고칠 문서\n- 없음\n`)
  r.must('design', 'fix-add')
  r.put('docs/wiki/fix-add.md', design({ rules: '- 그냥 지키기' }))
  r.refused(/한 줄에 하나씩/, 'design', 'fix-add')
})

test('보여 준 뒤 바뀐 설계는 승인되지 않고, 승인 뒤 방법이 바뀌면 다시 막는다', () => {
  const r = repo()
  checked(r)
  r.put('docs/wiki/fix-add.md', design())
  r.must('design', 'fix-add')
  r.put('docs/wiki/fix-add.md', design({ way: '빼기로 둔다' }))
  r.refused(/설계 문서가 바뀌었다/, 'approve', '--answer', '응')
  r.must('design', 'fix-add')
  r.must('approve', '--answer', '응')
  r.put('docs/wiki/fix-add.md', design({ way: '빼기로 둔다', values: '| 1, 2 | 3 |\n| 0, 0 | 0 |' }))
  assert.equal(r.edit('src/add.mjs'), 'allow')
  r.put('docs/wiki/fix-add.md', design({ way: '다른 방법' }))
  assert.match(r.edit('src/add.mjs'), /달라졌다/)
})

test('함께 고칠 문서는 위키의 유효 문서만 적는다', () => {
  const r = repo()
  checked(r)
  r.put('docs/wiki/done.md', doc('끝남', ['src/add.mjs'], '옛 설계'))
  const refused = (related, pattern) => {
    r.put('docs/wiki/fix-add.md', design({ related }))
    r.refused(pattern, 'design', 'fix-add')
  }
  refused('', /함께 고칠 문서/)
  refused('- 순위 문서', /한 줄에 하나씩[\s\S]*순위 문서/)
  refused('- [[rnak]]: 설명', /「유효」 문서가 아니다: rnak/)
  refused('- [[0001-old]]: 설명', /「유효」 문서가 아니다: 0001-old/)
  refused('- [[done]]: 설명', /「유효」 문서가 아니다: done/)
  r.put('docs/wiki/fix-add.md', design({ related: '- [[rank]]: 합을 쓰는 설명' }))
  r.must('design', 'fix-add')
})

test('함께 고치기로 한 문서가 그대로면 끝나지 않고, 고친 뒤 다시 승인받아도 고친 것으로 본다', () => {
  const r = repo()
  const related = '- [[rank]]: 합을 쓰는 설명\n- [[record]]: 파일 경로'
  built(r, { related })
  r.put('docs/wiki/fix-add.md', design({ status: '끝남', related }))
  r.refused(/함께 고치기로 한 문서가 그대로다: docs\/wiki\/rank\.md[\s\S]*함께 고치기로 한 문서가 그대로다: docs\/wiki\/record\.md/, 'finish')
  r.put('docs/wiki/rank.md', `${r.read('docs/wiki/rank.md')}\n합은 더해서 얻는다\n`)
  const open = r.run('finish').text
  assert.match(open, /record\.md/)
  assert.doesNotMatch(open, /rank\.md/)
  const one = '- [[rank]]: 합을 쓰는 설명'
  r.put('docs/wiki/fix-add.md', design({ status: '끝남', related: one }))
  r.refused(/달라졌다/, 'finish')
  r.put('docs/wiki/fix-add.md', design({ related: one }))
  r.must('design', 'fix-add')
  r.must('approve', '--answer', '응')
  r.put('docs/wiki/fix-add.md', design({ status: '끝남', related: one }))
  r.must('finish')
})

test('함께 고치기로 한 문서를 지우면 끝나지 않는다', () => {
  const r = repo()
  const related = '- [[rank]]: 합을 쓰는 설명'
  built(r, { related })
  r.put('docs/wiki/fix-add.md', design({ status: '끝남', related }))
  renameSync(join(r.root, 'docs/wiki/rank.md'), join(r.root, 'docs/wiki/moved.md'))
  r.refused(/함께 고치기로 한 문서가 없다: docs\/wiki\/rank\.md/, 'finish')
})

test('끝낼 때 테스트 · 검토 · 설계 상태 · 지킬 것을 본다', () => {
  const r = repo()
  const rules = '- [[add-rule]]: 덧셈은 두 수를 더한다'
  approved(r, { rules })
  assert.equal(r.stop(), 'allow')
  r.put('src/add.mjs', FIXED)
  assert.match(r.stop(), /전체 테스트[\s\S]*검토[\s\S]*끝남[\s\S]*add-rule/)
  r.refused(/테스트를 통과한 뒤/, 'review', 'ok', '--note', '없음')
  r.must('test')
  r.must('review', 'fix', '--note', '반드시 1')
  r.put('src/add.mjs', `${FIXED}// 고침\n`)
  assert.match(r.stop(), /통과한 뒤 코드가 바뀌었다/)
  r.must('test')
  r.put('docs/wiki/fix-add.md', design({ status: '끝남', rules }))
  r.put('docs/wiki/add-rule.md', doc('제안', ['src/add.mjs'], '덧셈은 두 수를 더한다'))
  r.refused(/add-rule/, 'finish')
  r.put('docs/wiki/add-rule.md', doc('유효', ['src/add.mjs'], '덧셈은 두 수를\n  더한다'))
  assert.equal(r.edit('src/add.mjs'), 'allow')
  assert.match(r.stop(), /finish 뿐/)
  r.must('finish')
  assert.equal(r.stop(), 'allow')
})

test('커밋해도 테스트 통과 기록은 그대로다', () => {
  const r = repo()
  built(r)
  r.git('add', '-A')
  r.git('commit', '-qm', 'x')
  r.put('docs/wiki/fix-add.md', design({ status: '끝남' }))
  r.must('finish')
})

test('기다리는 중이면 막지 않고, 코드가 더 바뀌면 다시 막는다', () => {
  const r = repo()
  approved(r)
  r.put('src/add.mjs', FIXED)
  r.must('pause', '사용자의 답을 기다린다')
  assert.equal(r.stop(), 'allow')
  r.put('src/add.mjs', `${FIXED}//\n`)
  assert.notEqual(r.stop(), 'allow')
  assert.equal(r.stop({ stop_hook_active: true }), 'allow')
})

test('승인 전에는 재현 테스트만으로 막지 않지만 제품 코드가 바뀌면 막는다', () => {
  const r = repo()
  checked(r)
  r.put('src/repro.test.mjs', '1\n')
  assert.equal(r.stop(), 'allow')
  r.put('src/add.mjs', FIXED)
  assert.match(r.stop(), /승인하지 않았다/)
})

test('실패한 테스트는 기록을 지우고 모두 보여 준다', () => {
  const r = repo({ test: ['node src/add.test.mjs', 'echo 하나; exit 3', 'echo 둘; exit 4'] })
  approved(r)
  r.refused(/exit 3[\s\S]*하나[\s\S]*exit 4[\s\S]*둘[\s\S]*통과\n- node src/, 'test')
})

test('테스트는 동시에 돌리고 alone은 따로 돌린다', () => {
  const wait = (own, other) => `touch ${own}; for i in $(seq 50); do [ -e ${other} ] && exit 0; sleep 0.1; done; exit 1`
  const r = repo({ test: [wait('.a', '.b'), wait('.b', '.a'), { run: 'echo $$ > .c; sleep 0.3; rm .c', alone: true }, { run: '[ ! -e .c ]', alone: true }] })
  r.must('test')
})

async function during(r, work) {
  const child = spawn(BIN, ['test'], { cwd: r.root })
  let text = ''
  for (const out of [child.stdout, child.stderr]) out.on('data', (d) => (text += d))
  const closed = new Promise((done) => child.on('close', done))
  for (let i = 0; i < 100 && !existsSync(join(r.root, '.precedent/state/on')); i++) await new Promise((done) => setTimeout(done, 50))
  work()
  r.put('.precedent/state/go', '')
  return { ok: (await closed) === 0, text }
}
const waits = (exit) => ({ test: [`touch .precedent/state/on; for i in $(seq 100); do [ -e .precedent/state/go ] && break; sleep 0.05; done; echo 결과; exit ${exit}`] })

test('테스트가 도는 동안 적은 것을 지우지 않는다', async () => {
  for (const exit of [0, 1]) {
    const r = repo(waits(exit))
    approved(r)
    const ran = await during(r, () => {
      r.must('wiki-result', 'clear', '--read', 'record', '--note', '기록 확인')
      r.must('pause', '답을 기다린다')
    })
    assert.equal(ran.ok, exit === 0)
    const task = JSON.parse(r.read('.precedent/state/task.json'))
    assert.equal(task.paused.why, '답을 기다린다')
    assert.ok(task.wiki.read.includes('docs/wiki/record.md'))
    assert.equal(Boolean(task.green), exit === 0)
  }
})

test('테스트가 도는 동안 닫은 작업을 되살리지 않고, 새 작업에 옛 결과를 적지 않는다', async () => {
  for (const exit of [0, 1]) {
    const r = repo(waits(exit))
    checked(r)
    const ran = await during(r, () => {
      r.must('cancel', '그만')
      if (exit === 1) r.must('start', '다른 일', '--kind', '버그')
    })
    assert.equal(ran.ok, exit === 0)
    assert.match(ran.text, /결과[\s\S]*작업이 닫혀/)
    if (exit === 0) assert.ok(!existsSync(join(r.root, '.precedent/state/task.json')))
    else assert.equal(JSON.parse(r.read('.precedent/state/task.json')).title, '다른 일')
  }
})

test('취소는 설계에 까닭을 남기게 하고, 바뀐 코드는 두고 알린다', () => {
  const r = repo()
  approved(r)
  r.put('src/add.mjs', FIXED)
  r.refused(/취소됨/, 'cancel', '그만')
  r.put('docs/wiki/fix-add.md', design({ status: '취소됨' }))
  assert.match(r.must('cancel', '그만'), /그대로 있다[\s\S]*src\/add\.mjs/)
  assert.equal(r.read('src/add.mjs'), FIXED)
})

const outside = () => mkdtempSync(join(tmpdir(), 'nh-'))
function plainRepo(at) {
  mkdirSync(at, { recursive: true })
  execFileSync('git', ['init', '-q'], { cwd: at })
  writeFileSync(join(at, 'x.mjs'), '1\n')
  return at
}
const editFrom = (r, cwd, file) => r.hook('PreToolUse', { cwd, tool_name: 'Edit', tool_input: { file_path: file } })?.hookSpecificOutput.permissionDecisionReason ?? 'allow'

test('작업 위치가 어디든 고치려는 파일이 있는 저장소의 규칙으로 막는다', () => {
  const r = repo()
  const file = join(r.root, 'src/add.mjs')
  const places = [outside(), plainRepo(outside()), plainRepo(join(r.root, 'vendor/n')), join(r.root, 'src')]
  for (const cwd of places) assert.match(editFrom(r, cwd, file), /열린 작업이 없다/, cwd)
  assert.match(editFrom(r, places[0], file), new RegExp(`${r.git('rev-parse', '--show-toplevel').trim()}에서`))
  assert.doesNotMatch(r.edit('src/add.mjs'), /에서 명령을 돌린다/)
  approved(r)
  for (const cwd of places) assert.equal(editFrom(r, cwd, file), 'allow', cwd)
  assert.equal(editFrom(r, r.root, join(places[1], 'x.mjs')), 'allow')
})

test('다른 저장소의 파일은 그 저장소에서 승인받아야 고친다', () => {
  const a = repo()
  const b = repo()
  approved(a)
  assert.match(editFrom(a, a.root, join(b.root, 'src/add.mjs')), /열린 작업이 없다/)
  approved(b)
  assert.equal(editFrom(a, a.root, join(b.root, 'src/add.mjs')), 'allow')
})

test('나란한 작업 폴더의 파일은 그 폴더의 기록으로 본다', () => {
  const r = repo()
  approved(r)
  const tree = join(outside(), 'w')
  r.git('worktree', 'add', '-q', tree)
  assert.match(editFrom(r, r.root, join(tree, 'src/add.mjs')), /열린 작업이 없다/)
})

test('저장소 안에 든 다른 저장소는 바깥 규칙을 따르고, 거기서도 명령이 돈다', () => {
  const r = repo()
  const inner = plainRepo(join(r.root, 'vendor/n'))
  assert.match(editFrom(r, r.root, join(inner, 'x.mjs')), /열린 작업이 없다/)
  assert.match(editFrom(r, inner, join(inner, 'x.mjs')), /열린 작업이 없다/)
  assert.equal(spawnSync(BIN, ['search', '덧셈'], { cwd: inner }).status, 0)
})

test('끝낼 때와 시작할 때 작업 위치에 설정이 없으면 처음 켠 폴더를 본다', () => {
  const r = repo()
  approved(r)
  r.put('src/add.mjs', FIXED)
  for (const cwd of [outside(), plainRepo(outside()), plainRepo(join(r.root, 'vendor/n'))]) {
    assert.match(r.stop({ cwd }), /전체 테스트 통과 기록이 없다/, cwd)
    assert.match(r.hook('SessionStart', { cwd, source: 'compact' }).hookSpecificOutput.additionalContext, /하던 일/, cwd)
  }
})

test('끝낼 때 작업 위치와 처음 켠 폴더의 저장소를 모두 본다', () => {
  const a = repo()
  const b = repo()
  approved(b)
  b.put('src/add.mjs', FIXED)
  const root = a.git('rev-parse', '--show-toplevel').trim()
  assert.match(a.stop({ cwd: b.root }), /전체 테스트/)
  approved(a)
  a.put('src/add.mjs', FIXED)
  assert.equal(a.stop({ cwd: b.root }).match(/끝나지 않았다\./g).length, 2)
  assert.deepEqual(a.stop({ cwd: b.root }).match(/\S+에서 명령을 돌린다/g), [`${root}에서 명령을 돌린다`])
  b.must('pause', '답을 기다린다')
  assert.match(a.stop({ cwd: b.root }), /전체 테스트/)
})

const BROKEN = [
  ['.precedent/config.json', '{', /config\.json.*JSON/],
  ['.precedent/config.json', '[]', /config\.json.*\{ \}/],
  ['.precedent/config.json', '{"test":"npm test"}', /config\.json의 test는 목록이어야 한다.*\["npm test"\]/],
  ['.precedent/config.json', '{"test":null}', /test는 목록/],
  ['.precedent/config.json', '{"test":[null]}', /test에는 명령/],
  ['.precedent/config.json', '{"notCode":"docs/"}', /notCode는 목록/],
  ['.precedent/config.json', '{"wiki":"docs/wiki"}', /wiki는 \{ \}/],
  ['.precedent/config.json', '{"wiki":{"old":"docs/adr"}}', /wiki\.old는 목록/],
  ['.precedent/config.json', '{"wiki":{"ignore":[1]}}', /wiki\.ignore는 목록/],
  ['.precedent/config.json', '{"wiki":{"dir":1}}', /wiki\.dir/],
  ['.precedent/config.json', '{"wiki":{"agentReadKB":"30"}}', /agentReadKB/],
  ['.precedent/state/task.json', '{', /task\.json.*JSON/],
  ['.precedent/state/task.json', '{}', /task\.json/],
]

test('설정이나 작업 기록이 깨지면 끝낼 때 한 번 멈추고 어디가 잘못됐는지 알린다', () => {
  const r = repo()
  approved(r)
  r.put('src/add.mjs', FIXED)
  for (const [path, text, want] of BROKEN) {
    const good = r.read(path)
    r.put(path, text)
    assert.match(r.stop(), want, text)
    assert.equal(r.stop({ stop_hook_active: true }), 'allow', text)
    assert.match(r.edit('src/add.mjs'), want, text)
    const guide = r.session()
    assert.match(guide, /일하는 법/, text)
    assert.match(guide, want, text)
    const said = r.run('status')
    assert.ok(!said.ok)
    assert.match(said.text, want, text)
    assert.doesNotMatch(said.text, /\n\s+at /, text)
    r.put(path, good)
  }
  assert.match(r.stop(), /전체 테스트 통과 기록이 없다/)
})

test('시작한 커밋이 없어지면 기록을 옮기고 새로 시작하라고 알린다', () => {
  const r = repo()
  approved(r)
  r.put('src/add.mjs', FIXED)
  r.put('.precedent/state/task.json', JSON.stringify({ ...JSON.parse(r.read('.precedent/state/task.json')), base: '1'.repeat(40) }))
  assert.match(r.stop(), /시작한 커밋[\s\S]*옮/)
  assert.match(r.session(), /일하는 법[\s\S]*시작한 커밋/)
  assert.match(r.run('cancel', '그만').text, /시작한 커밋/)
})

test('열린 작업이 없으면 설정이 깨져도 끝낼 때 막지 않는다', () => {
  const r = repo()
  r.put('.precedent/config.json', '{')
  assert.equal(r.stop(), 'allow')
})

test('같은 폴더를 다른 이름으로 적어도 막는다', () => {
  const nfd = '한글 Repo'.normalize('NFD')
  const r = repo({}, nfd)
  for (const name of ['한글 Repo'.normalize('NFC'), '한글 repo'.normalize('NFD'), '한글 repo'.normalize('NFC')]) {
    const other = join(dirname(r.root), name)
    if (!existsSync(other)) continue
    for (const cwd of [r.root, other]) for (const file of ['src/add.mjs', 'src/new/x.mjs', 'SRC/add.mjs']) {
      if (file.startsWith('SRC') && !existsSync(join(other, file))) continue
      assert.match(editFrom(r, cwd, join(other, file)), /열린 작업이 없다/, `${name} ${file}`)
      assert.doesNotMatch(editFrom(r, cwd, join(other, file)), /에서 명령을 돌린다/)
    }
  }
})

test('결정 문서와 파일 이름의 한글 저장 방식이 달라도 찾고 막는다', () => {
  const c = (text) => text.normalize('NFC')
  const d = (text) => text.normalize('NFD')
  const r = repo({ notCode: [c('자료/')] })
  r.put(d('docs/wiki/낱말.md'), doc('유효', [c('src/단어.mjs')], c('낱말은 지우지 않는다')))
  r.put(d('src/단어.mjs'), '1\n')
  assert.match(r.must('search', c('지우지')).normalize('NFC'), /낱말\.md/)
  assert.match(r.must('search', d('지우지')).normalize('NFC'), /낱말\.md/)
  r.put('docs/adr/0002-old.md', d('# 옛것\n\n사라진 기능\n'))
  assert.match(r.must('search', c('사라진')), /0002-old/)
  approved(r)
  assert.match(r.edit(d('src/단어.mjs')).normalize('NFC'), /낱말\.md/)
  r.must('wiki-result', 'clear', '--read', c('낱말'), '--note', '지우지 않는다')
  assert.equal(r.edit(d('src/단어.mjs')), 'allow')
  assert.equal(r.edit(d('자료/a.mjs')), 'allow')
})

test('한글 저장 방식이 달라도 허락한 파일을 고친다', () => {
  const r = repo()
  r.put('src/단어.mjs'.normalize('NFD'), '1\n')
  r.must('quick', '주석 오타', '--files', 'src/단어.mjs'.normalize('NFC'))
  assert.equal(r.edit('src/단어.mjs'.normalize('NFD')), 'allow')
})

test('확장자 없는 파일도 확인하지 않은 문서의 범위면 막는다', () => {
  const r = repo()
  r.put('docs/wiki/image.md', doc('유효', ['Dockerfile'], '이미지는 작게 둔다'))
  approved(r)
  assert.match(r.edit('Dockerfile'), /image\.md/)
})

test('파일을 어떻게 적어도 저장소 기준 경로로 본다', () => {
  const r = repo()
  for (const file of ['./src/add.mjs', 'src/../src/add.mjs', join(r.root, 'src/add.mjs')]) {
    r.must('quick', '주석 오타', '--files', file)
    assert.equal(r.edit('src/add.mjs'), 'allow', file)
    assert.notEqual(r.edit('src/log.mjs'), 'allow', file)
    r.stop()
    assert.match(r.must('search', '--files', file), /범위에 src\/add\.mjs/, file)
  }
  r.must('quick', '새 파일', '--files', './src/new/x.mjs')
  assert.equal(r.edit('src/new/x.mjs'), 'allow')
  r.refused(/저장소 밖/, 'quick', '주석 오타', '--files', '../x.mjs')
})

test('첫 커밋이 없으면 먼저 하라고 알린다', () => {
  const root = plainRepo(outside())
  assert.equal(init(root).status, 0)
  const ran = spawnSync(BIN, ['start', '덧셈', '--kind', '버그'], { cwd: root, encoding: 'utf8' })
  assert.equal(ran.status, 1)
  assert.match(ran.stderr, /첫 커밋/)
  assert.doesNotMatch(ran.stderr, /\n\s+at /)
})

test('준비는 저장소에 설정 · 위키 폴더 · 무시 규칙만 만들고, 다시 해도 있던 것을 지킨다', () => {
  const root = mkdtempSync(join(tmpdir(), 'nh-'))
  execFileSync('git', ['init', '-q'], { cwd: root })
  mkdirSync(join(root, '.claude'))
  writeFileSync(join(root, '.claude/settings.json'), '{"mine":true}')
  assert.equal(init(root).status, 0)
  assert.deepEqual(readdirSync(root).sort(), ['.claude', '.git', '.gitignore', '.precedent', 'docs'])
  assert.deepEqual(readdirSync(join(root, '.precedent')), ['config.json'])
  assert.ok(existsSync(join(root, 'docs/wiki')))
  writeFileSync(join(root, '.precedent/config.json'), '{"test":["true"]}')
  assert.equal(init(root).status, 0)
  assert.equal(readFileSync(join(root, '.precedent/config.json'), 'utf8'), '{"test":["true"]}')
  assert.equal(readFileSync(join(root, '.gitignore'), 'utf8'), '.precedent/state/\n')
  assert.equal(readFileSync(join(root, '.claude/settings.json'), 'utf8'), '{"mine":true}')
})

test('이름을 바꾸기 전에 준비한 저장소는 옛 폴더를 그대로 쓴다', () => {
  const r = repo()
  renameSync(join(r.root, '.precedent'), join(r.root, '.harness'))
  r.put('.gitignore', '.harness/state/\n')
  r.git('add', '-A')
  r.git('commit', '-qm', '옛 이름')
  assert.equal(init(r.root).status, 0)
  assert.equal(r.read('.gitignore'), '.harness/state/\n')
  assert.match(r.edit('src/add.mjs'), /열린 작업이 없다/)
  assert.equal(r.edit('.harness/config.json'), 'allow')
  built(r)
  r.put('.harness/config.json', `${r.read('.harness/config.json')}\n`)
  r.put('docs/wiki/fix-add.md', design({ status: '끝남' }))
  assert.match(r.must('finish'), /\.harness\/state\/done/)
  assert.ok(!existsSync(join(r.root, '.precedent')))
  assert.equal(r.git('status', '--porcelain', '--', '.harness'), ' M .harness/config.json\n')
  r.put('.gitignore', '')
  init(r.root)
  assert.equal(r.read('.gitignore'), '.harness/state/\n')
  r.put('.precedent/config.json', '{"test":["true"]}')
  r.put('.harness/config.json', '{')
  assert.match(r.edit('src/add.mjs'), /열린 작업이 없다/)
})

test('준비하지 않은 저장소에서는 훅이 아무것도 하지 않는다', () => {
  const root = mkdtempSync(join(tmpdir(), 'nh-'))
  execFileSync('git', ['init', '-q'], { cwd: root })
  assert.equal(runHook(root, 'SessionStart', { source: 'startup' }), null)
  assert.equal(runHook(root, 'PreToolUse', { tool_name: 'Edit', tool_input: { file_path: join(root, 'a.mjs') } }), null)
  assert.equal(runHook(root, 'Stop', { stop_hook_active: false }), null)
})

test('플러그인 폴더 이름에 빈칸이 있어도 훅과 명령이 돈다', () => {
  const plugin = join(mkdtempSync(join(tmpdir(), 'nh-')), 'my plugin')
  for (const path of ['bin', 'precedent.mjs', 'messages.mjs', 'english.md', 'session-start.md']) cpSync(join(HERE, path), join(plugin, path), { recursive: true })
  const r = repo()
  assert.match(runHook(r.root, 'SessionStart', { source: 'startup' }, plugin).hookSpecificOutput.additionalContext, /일하는 법/)
  assert.equal(spawnSync(join(plugin, 'bin/precedent'), ['search', '덧셈'], { cwd: r.root }).status, 0)
})

test('안내가 가리키는 스킬과 에이전트와 명령이 모두 있다', () => {
  const skills = readdirSync(join(HERE, 'skills'))
  const agents = readdirSync(join(HERE, 'agents')).map((f) => f.replace('.md', ''))
  const texts = [join(HERE, 'session-start.md'), join(HERE, 'precedent.mjs'), ...skills.map((s) => join(HERE, 'skills', s, 'SKILL.md')), ...agents.map((a) => join(HERE, 'agents', `${a}.md`))].map((p) => readFileSync(p, 'utf8'))
  const names = new Set(texts.flatMap((t) => [...t.matchAll(/precedent:([a-z-]+)/g)].map((m) => m[1])))
  assert.deepEqual([...names].sort(), [...skills, ...agents].sort())
  for (const t of texts) assert.doesNotMatch(t, /\.precedent\/(precedent\.mjs|flow\.md)|\.claude\/skills/)
})
