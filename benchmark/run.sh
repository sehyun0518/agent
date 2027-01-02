#!/bin/bash
# run.sh <output folder> <plain|superpowers|precedent> <task id>
set -eu
here=$(cd "$(dirname "$0")" && pwd)
mkdir -p "$1/work" "$1/log"
out=$(cd "$1" && pwd); tool=$2; task=$3; name=$tool-$task
case $tool in
  plain) plugin=() ;;
  superpowers) dir=$(cd "${SUPERPOWERS_DIR:?folder of the Superpowers plugin}" && pwd); plugin=(--plugin-dir "$dir") ;;
  precedent) plugin=(--plugin-dir "$here/..") ;;
  *) echo "unknown tool: $tool" >&2; exit 1 ;;
esac
[ ! -e "$out/work/$name" ] || { echo "already there: $out/work/$name" >&2; exit 1; }
cp -R "$here/repo" "$out/work/$name"
cd "$out/work/$name"
if [ "$tool" = precedent ]; then
  mkdir .precedent
  echo '{ "language": "en", "test": ["npm test"], "notCode": ["docs/"], "wiki": { "dir": "docs/wiki", "old": ["docs/adr"] } }' > .precedent/config.json
  echo '.precedent/state/' > .gitignore
fi
git init -q -b main
git add -A
git -c user.name=benchmark -c user.email=benchmark@example.com commit -qm init
request=$(node -p 'JSON.parse(require("fs").readFileSync(process.argv[1])).find((t) => t.id === process.argv[2]).request' "$here/tasks.json" "$task")
allowed=(Agent Task Read Grep Glob Edit Write Skill TodoWrite "Bash(precedent:*)")
for command in node npm mkdir cd ls cat head tail wc "sed -n" grep find echo "git status" "git diff" "git log" "git show" "git rev-parse" "git ls-files" "git add" "git commit" "git switch" "git checkout" "git branch" "git worktree"; do allowed+=("Bash($command:*)"); done
claude -p "$request" ${plugin[@]+"${plugin[@]}"} --model "${MODEL:-claude-opus-5-6}" --output-format stream-json --verbose \
  --permission-mode acceptEdits --setting-sources project --strict-mcp-config --max-budget-usd 1.5 \
  --allowedTools "${allowed[@]}" --disallowedTools "Bash(git push:*)" "Bash(gh:*)" WebSearch WebFetch \
  < /dev/null > "$out/log/$name.jsonl"
