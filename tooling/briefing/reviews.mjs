// PR의 리뷰 지적 중 답하지 않은 것을 찾는다.

const isBot = (login) => /\[bot\]$/.test(login ?? '')

/**
 * 답하지 않은 봇 지적. 봇이 봇에게 단 답글은 답으로 세지 않는다.
 * @param {Array<{id: number, in_reply_to_id: number|null, user: {login: string}, path?: string, line?: number, html_url?: string}>} comments
 * @returns {Array<{id: number, bot: string, path?: string, line?: number, url?: string}>}
 */
export function findUnansweredReviews(comments) {
  const list = Array.isArray(comments) ? comments : []
  const answered = new Set()
  for (const comment of list) {
    const root = comment?.in_reply_to_id
    if (root && !isBot(comment?.user?.login)) answered.add(root)
  }
  return list
    .filter((c) => c && !c.in_reply_to_id && isBot(c.user?.login) && !answered.has(c.id))
    .map((c) => ({
      id: c.id,
      bot: c.user.login,
      path: c.path,
      line: c.line ?? c.original_line,
      url: c.html_url,
    }))
}

/**
 * 리뷰를 낸 적 있는 이름. 누가 봐야 하는지는 정하지 않는다.
 * @param {Array<{author?: {login?: string}}>} reviews
 */
export function reviewers(reviews) {
  return [...new Set((reviews ?? []).map((r) => r?.author?.login).filter(Boolean))]
}

/**
 * 아직 끝나지 않은 체크의 이름.
 * @param {Array<{name: string, state?: string, conclusion?: string, bucket?: string}>} checks
 */
export function findPendingChecks(checks) {
  return (checks ?? [])
    .filter((c) => {
      const state = (c?.bucket ?? c?.conclusion ?? c?.state ?? '').toLowerCase()
      return state === '' || state === 'pending' || state === 'in_progress' || state === 'queued'
    })
    .map((c) => c?.name)
    .filter(Boolean)
}
