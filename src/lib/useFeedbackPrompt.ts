import { useEffect, useState } from 'react'
import type { MatchFeedbackPrompt } from '../types'
import { allowsMatchFeedback, getFantasyRoundId, MATCH_FEEDBACK_PROMPT_EXPIRY_MS } from './domain'
import { repository } from './repository'

const SEEN_KEY = 'bandeja-boys:seen-feedback'

function readSeenPrompts(): Record<string, number> {
  try {
    const stored = JSON.parse(localStorage.getItem(SEEN_KEY) ?? '{}')
    const now = Date.now()
    return Object.fromEntries(Object.entries<number>(stored).filter(([, expires]) => expires > now))
  } catch {
    return {}
  }
}

// A display is not a dismissal. Only explicit actions close the response across devices.
export function rememberShownPrompt(prompt: MatchFeedbackPrompt) {
  try {
    const seen = readSeenPrompts()
    seen[prompt.id] = prompt.dueAt + MATCH_FEEDBACK_PROMPT_EXPIRY_MS
    localStorage.setItem(SEEN_KEY, JSON.stringify(seen))
  } catch {
    // Private browsing may disable storage. Firestore still tracks explicit actions.
  }
}

export function useFeedbackPrompt(
  prompts: MatchFeedbackPrompt[],
  requested: { pollId: string; slotId: string } | null,
) {
  const [seenAtStartup] = useState(readSeenPrompts)
  const [skipped, setSkipped] = useState(() => new Set<string>())
  const [confirmed, setConfirmed] = useState<string | null>(null)

  // A deliberate tap on a push can resume an interrupted, unanswered vote.
  const next = prompts.find((prompt) => !skipped.has(prompt.id)
    && prompt.pollId === requested?.pollId && prompt.slotId === requested.slotId)
    ?? prompts.find((prompt) => !skipped.has(prompt.id) && !seenAtStartup[prompt.id])
  const promptId = next?.id
  const roundId = next && getFantasyRoundId(next.pollId, next.slotId)

  useEffect(() => {
    if (!promptId || !roundId) return
    const skip = () => setSkipped((current) => new Set(current).add(promptId))
    return repository.subscribeFeedbackRound(roundId, (status) => {
      if (allowsMatchFeedback(status)) setConfirmed(promptId)
      else skip()
    }, skip)
  }, [promptId, roundId])

  return next && confirmed === promptId ? next : null
}
