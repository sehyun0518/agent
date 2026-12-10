// 저장소 안에 추적되지 않는 다른 git 저장소가 있는지 본다.

/** 중첩된 git 저장소 중 submodule로 선언되지 않은 것. */
export function findUndeclaredNestedRepos(nestedRepoPaths, submodulePaths) {
  const declared = new Set(submodulePaths ?? [])
  return (nestedRepoPaths ?? []).filter((path) => !declared.has(path)).sort()
}

/** `.gitmodules` 본문에서 path 목록을 뽑는다. */
export function submodulePathsFrom(gitmodules) {
  return [...(gitmodules ?? '').matchAll(/^\s*path\s*=\s*(.+?)\s*$/gm)].map((m) => m[1])
}
