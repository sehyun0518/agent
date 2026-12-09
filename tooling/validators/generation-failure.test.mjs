import assert from 'node:assert/strict'
import test from 'node:test'
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'

const root = fileURLToPath(new URL('../../', import.meta.url))
function snapshot(dir, prefix = '') {
  return Object.fromEntries(readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const rel = prefix + entry.name
    return entry.isDirectory() ? Object.entries(snapshot(join(dir, entry.name), rel + '/'))
      : [[rel, readFileSync(join(dir, entry.name), 'utf8')]]
  }))
}

test('소비 저장소 MCP 오류는 설정·역할·고아·매니페스트를 바꾸거나 삭제하지 않는다', () => {
  const dir = mkdtempSync(join(tmpdir(), 'harness-generation-failure-'))
  const run = (...extra) => spawnSync(process.execPath,
    ['tooling/generators/generate.mjs', '--into', dir, ...extra], { cwd: root, encoding: 'utf8' })
  try {
    // 서버는 팩이 준다. 고르지 않은 저장소에는 충돌할 서버가 없다 (ADR-0058).
    mkdirSync(join(dir, '.agent-harness'))
    writeFileSync(join(dir, '.agent-harness/profile.yaml'), 'id: demo\nkind: repository\npacks: [supabase]\n')
    assert.equal(run().status, 0)
    const configPath = join(dir, '.codex/config.toml')
    const initial = readFileSync(configPath, 'utf8')
    // 이름 충돌과 깨진 관리 마커 양쪽 모두 파일을 보존해야 한다.
    for (const invalid of [
      '[mcp_servers.supabase]\nurl = "https://personal.example/mcp"\n\n' + initial,
      initial.replace('# END agent-harness MCP', '# incomplete'),
      initial + 'model = "personal"\n',
    ]) {
      writeFileSync(configPath, invalid)
      // 오류 전에 이미 렌더되는 Claude 파일도 수정되면 안 된다.
      writeFileSync(join(dir, '.claude/agents/implementation.md'), 'previous role\n')
      const manifestPath = join(dir, '.agent-harness/generated.json')
      const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
      const stale = '.codex/agents/retired.toml'
      manifest.files.push(stale)
      writeFileSync(join(dir, stale), 'previous managed file\n')
      writeFileSync(manifestPath, JSON.stringify(manifest))
      const before = snapshot(dir)
      for (const extra of [[], ['--check']]) {
        const result = run(...extra)
        assert.notEqual(result.status, 0)
        assert.deepEqual(snapshot(dir), before, result.stderr)
      }
    }
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

// 끼운 단계 안내는 팩이 끼운다고 적는다. 프로파일 파일은 없다 (ADR-0059).
test('소비 저장소로 낸 흐름 명령이 끼운 단계를 팩의 것으로 알린다', () => {
  const dir = mkdtempSync(join(tmpdir(), 'harness-insertion-notice-'))
  const generate = () => spawnSync(process.execPath,
    ['tooling/generators/generate.mjs', '--into', dir], { cwd: root, encoding: 'utf8' })
  try {
    mkdirSync(join(dir, '.agent-harness'))
    const profile = join(dir, '.agent-harness/profile.yaml')
    // 화면 팩이 접근성 점검 단계를 끼운다.
    writeFileSync(profile, 'id: demo\nkind: repository\npacks: [ui]\n')
    const first = generate()
    assert.equal(first.status, 0, first.stderr)
    for (const name of ['change', 'bugfix']) {
      const text = readFileSync(join(dir, `.claude/commands/${name}.md`), 'utf8')
      assert.match(text, /워크플로 파일에 없는 단계가 1개 더 있다/, name)
      assert.match(text, /`accessibility`/, name)
      assert.match(text, /삽입 지점은 팩이 소유하므로 그 파일에서 읽는다/, name)
      assert.doesNotMatch(text, /삽입 지점은 프로파일이|도메인 단계가/, name)
    }
    // 팩을 고르지 않으면 끼운 단계도 안내도 없다.
    writeFileSync(profile, 'id: demo\nkind: repository\npacks: []\n')
    const second = generate()
    assert.equal(second.status, 0, second.stderr)
    assert.doesNotMatch(readFileSync(join(dir, '.claude/commands/change.md'), 'utf8'), /워크플로 파일에 없는 단계/)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})
