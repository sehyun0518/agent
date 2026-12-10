// 디렉터리를 재귀로 걷는다. 검증기와 브리핑이 같은 것을 찾아야 하므로 한 곳에 둔다.

import { readdirSync, existsSync, lstatSync } from 'node:fs'
import { join } from 'node:path'

export /** 디렉터리를 재귀 순회하며 조건에 맞는 파일 경로를 모은다. */
function walk(dir, match, found = []) {
  if (!existsSync(dir)) return found
  for (const entry of readdirSync(dir)) {
    if (entry === 'node_modules' || entry.startsWith('.')) continue
    const path = join(dir, entry)
    // lstat이라 심볼릭 링크로 들어가지 않는다 — 링크가 조상을 가리키면 무한히 돈다.
    if (lstatSync(path).isDirectory()) walk(path, match, found)
    else if (match(path)) found.push(path)
  }
  return found
}
