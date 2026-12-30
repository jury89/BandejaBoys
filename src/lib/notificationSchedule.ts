import { slotVenueName } from './venues'
import type {
  FantasyEntry,
  FantasyRound,
  MatchFeedbackResponse,
  NotificationPreferences,
  PadelPoll,
  PadelSlot,
  MatchReport,
} from '../types'
import {
  MAX_STARTERS,
  allowsMatchFeedback,
  getFantasyRoundId,
  getMatchFeedbackDueAt,
  getMatchFeedbackResponseId,
  getStarters,
  isGuestSignup,
  fantasyEntryIsCurrent,
  padelDateTimeToTimestamp,
  FANTASY_MISSING_REPORT_VOID_REASON,
} from './domain'
import { slotWeekTitle } from './format'
import { addPushRefreshParameter, normalizeInternalNotificationUrl } from './notificationUrl'
import {
  type MotherNamesByUserId,
  personalizeMotivationalMessageWithMotherName,
} from './motivationalMessages'
import { normalizeNotificationPreferences } from './notificationPreferences'
import { notificationUrlWithEvent } from './notificationRead'

const HOUR_MS = 60 * 60 * 1000
const DAY_MS = 24 * HOUR_MS
export const NEW_SLOT_NOTIFICATION_WINDOW_MS = HOUR_MS
export const NEW_SLOT_QUIET_PERIOD_MS = 10 * 60 * 1000
export const SLOT_READY_NOTIFICATION_WINDOW_MS = DAY_MS
export const STARTER_SUBSTITUTION_NOTIFICATION_WINDOW_MS = DAY_MS
export const BOOKING_REMINDER_LEAD_MS = 7 * DAY_MS
export const BOOKING_REMINDER_WINDOW_MS = DAY_MS
export const MATCH_FEEDBACK_NOTIFICATION_WINDOW_MS = 30 * 60 * 1000
export const MONDAY_MOTIVATION_WINDOW_MS = HOUR_MS
export const FANTASY_LINEUP_REMINDER_LEAD_MS = HOUR_MS
export const FANTASY_RESULT_NOTIFICATION_WINDOW_MS = 7 * DAY_MS

export function isFantasyResultNotificationWindow(round: FantasyRound, now: number): boolean {
  return (round.status === 'scored' || round.status === 'void')
    && typeof round.settledAt === 'number'
    && now >= round.settledAt
    && now < round.settledAt + FANTASY_RESULT_NOTIFICATION_WINDOW_MS
}

export interface NotificationMatchKey {
  pollId: string
  slotId: string
}

/** Load historical match details only while they can affect delivery or scoring. */
export function planNotificationMatchReads(
  polls: PadelPoll[],
  rounds: FantasyRound[],
  reports: MatchReport[],
  now: number,
) {
  const key = (match: NotificationMatchKey) => JSON.stringify([match.pollId, match.slotId])
  const reportKeys = new Set(reports.map(key))
  const reportMatches = new Map<string, NotificationMatchKey>()
  const feedbackMatches = new Map<string, NotificationMatchKey>()
  const summaryMatches = new Map<string, NotificationMatchKey>()
  const entryRoundIds = new Set<string>()
  polls.forEach((poll) => poll.slots.forEach((slot) => {
    const dueAt = getMatchFeedbackDueAt(slot)
    if (poll.status !== 'open' || !slot.bookedAt || getStarters(slot).length !== MAX_STARTERS
      || now < dueAt || now >= dueAt + MATCH_FEEDBACK_NOTIFICATION_WINDOW_MS) return
    const match = { pollId: poll.id, slotId: slot.id }
    feedbackMatches.set(key(match), match)
  }))
  rounds.forEach((round) => {
    const match = { pollId: round.pollId, slotId: round.slotId }
    const activeMatch = round.status === 'open' && now >= round.locksAt
    const awaitingLateReport = round.status === 'void'
      && round.voidReason === FANTASY_MISSING_REPORT_VOID_REASON
    const hasReport = reportKeys.has(key(match))
    if (activeMatch || awaitingLateReport) reportMatches.set(key(match), match)
    if (activeMatch) feedbackMatches.set(key(match), match)
    if ((activeMatch || awaitingLateReport) && hasReport) summaryMatches.set(key(match), match)
    if (round.status === 'open' || round.status === 'pending'
      || (round.status === 'void' && isFantasyResultNotificationWindow(round, now))
      || (awaitingLateReport && hasReport)) entryRoundIds.add(round.id)
  })
  return {
    reportMatches: [...reportMatches.values()],
    feedbackMatches: [...feedbackMatches.values()],
    summaryMatches: [...summaryMatches.values()],
    entryRoundIds: [...entryRoundIds],
  }
}

export type NotificationKind = 'new-slots' | 'fixed-seat-auto-join' | 'slot-ready' | 'starter-substitution' | 'booking-reminder-7d' | 'reminder-24h' | 'reminder-2h' | 'match-rating' | 'match-mvp' | 'match-feedback' | 'monday-motivation' | 'fantasy-open' | 'fantasy-reminder-1h' | 'fantasy-roster-changed' | 'fantasy-result' | 'test'
export type TestNotificationMode = 'standard' | 'feedback' | 'match-mvp'

const NOTIFICATION_PREFERENCE_BY_KIND = {
  'new-slots': 'newSlots',
  'slot-ready': 'slotReady',
  'starter-substitution': 'starterSubstitution',
  'booking-reminder-7d': 'bookingReminder7d',
  'reminder-24h': 'reminder24h',
  'reminder-2h': 'reminder2h',
  'match-rating': 'matchFeedback',
  'match-mvp': 'matchFeedback',
  'match-feedback': 'matchFeedback',
  'monday-motivation': 'mondayMotivation',
  'fantasy-open': 'fantasy',
  'fantasy-reminder-1h': 'fantasy',
  'fantasy-roster-changed': 'fantasy',
  'fantasy-result': 'fantasy',
} as const satisfies Record<Exclude<NotificationKind, 'test' | 'fixed-seat-auto-join'>, keyof NotificationPreferences>

export function isNotificationKindEnabled(
  kind: NotificationKind,
  preferences?: Partial<NotificationPreferences>,
): boolean {
  if (kind === 'test' || kind === 'fixed-seat-auto-join') return true
  return normalizeNotificationPreferences(preferences)[NOTIFICATION_PREFERENCE_BY_KIND[kind]]
}

export interface MondayMotivationSchedule {
  messages: readonly string[]
  recipientUserIds: readonly string[]
  motherNamesByUserId?: MotherNamesByUserId
}

export interface ScheduledNotification {
  id: string
  kind: NotificationKind
  title: string
  body: string
  url: string
  tag: string
  ttlSeconds: number
  recipientUserIds: string[] | null
  excludedUserIds: string[]
}

export interface NotificationDeliveryData {
  eventId: string
  kind: NotificationKind
  title: string
  body: string
  userId: string
  subscriptionId: string
}

export interface NotificationPushPayload {
  title: string
  body: string
  url: string
  tag: string
  eventId: string
}

export function createNotificationPushPayload(
  notification: ScheduledNotification,
): NotificationPushPayload {
  return {
    title: notification.title,
    body: notification.body,
    url: notificationUrlWithEvent(notification.url, notification.id),
    tag: notification.tag,
    eventId: notification.id,
  }
}

export function createNotificationDelivery(
  notification: ScheduledNotification,
  userId: string,
  subscriptionId: string,
): NotificationDeliveryData {
  return {
    eventId: notification.id,
    kind: notification.kind,
    title: notification.title,
    body: notification.body,
    userId,
    subscriptionId,
  }
}

function formatSession(startsAt: string): string {
  const formatted = new Intl.DateTimeFormat('it-IT', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Europe/Rome',
  }).format(new Date(padelDateTimeToTimestamp(startsAt)))
  return formatted.charAt(0).toUpperCase() + formatted.slice(1)
}

function groupNewSlots(slots: PadelSlot[]): PadelSlot[][] {
  const ordered = [...slots].sort((left, right) => {
    const timeDifference = (left.createdAt ?? 0) - (right.createdAt ?? 0)
    return timeDifference || left.id.localeCompare(right.id)
  })

  return ordered.reduce<PadelSlot[][]>((groups, slot) => {
    const current = groups.at(-1)
    const previous = current?.at(-1)
    if (!current || !previous || (slot.createdAt ?? 0) - (previous.createdAt ?? 0) > NEW_SLOT_QUIET_PERIOD_MS) {
      groups.push([slot])
    } else {
      current.push(slot)
    }
    return groups
  }, [])
}

function collectNewSlotNotifications(poll: PadelPoll, now: number): ScheduledNotification[] {
  if (poll.status !== 'open') return []

  const groups = groupNewSlots(poll.slots.filter((slot) => {
    const createdAt = slot.createdAt
    const startsAt = padelDateTimeToTimestamp(slot.startsAt)
    return typeof createdAt === 'number'
      && Number.isFinite(createdAt)
      && createdAt <= now
      && Number.isFinite(startsAt)
      && startsAt > now
  }))

  return groups.flatMap((group) => {
    const latestCreatedAt = Math.max(...group.map((slot) => slot.createdAt ?? 0))
    if (now - latestCreatedAt > NEW_SLOT_NOTIFICATION_WINDOW_MS) return []
    if (now - latestCreatedAt < NEW_SLOT_QUIET_PERIOD_MS) return []

    const first = group[0]
    const excludedUserIds = Array.from(new Set(
      group.flatMap((slot) => [
        slot.createdBy,
        ...slot.signups
          .filter((signup) => signup.source === 'fixed-seat')
          .map((signup) => signup.userId),
      ]).filter((userId): userId is string => Boolean(userId)),
    ))
    const body = group.length === 1
      ? `C’è un nuovo slot disponibile: ${formatSession(first.startsAt)}. Segna se ci sei.`
      : `Ci sono ${group.length} nuovi slot disponibili per “${slotWeekTitle(first.startsAt)}”. Segna quando ci sei.`

    return [{
      id: `new-slots:${poll.id}:${first.id}`,
      kind: 'new-slots' as const,
      title: 'Sveglia fagianotto!',
      body,
      url: `/?poll=${encodeURIComponent(poll.id)}`,
      tag: `new-slots-${poll.id}-${first.id}`,
      ttlSeconds: 24 * 60 * 60,
      recipientUserIds: null,
      excludedUserIds,
    }]
  })
}

function collectFixedSeatNotifications(poll: PadelPoll, now: number): ScheduledNotification[] {
  if (poll.status !== 'open') return []

  return poll.slots.flatMap((slot) => {
    const createdAt = slot.createdAt
    const startsAt = padelDateTimeToTimestamp(slot.startsAt)
    if (
      typeof createdAt !== 'number'
      || !Number.isFinite(createdAt)
      || createdAt > now
      || now >= createdAt + NEW_SLOT_NOTIFICATION_WINDOW_MS
      || !Number.isFinite(startsAt)
      || startsAt <= now
    ) return []

    return slot.signups
      .filter((signup) => signup.source === 'fixed-seat' && !isGuestSignup(signup))
      .map((signup) => ({
        id: `fixed-seat-auto-join:${poll.id}:${slot.id}:${signup.userId}`,
        kind: 'fixed-seat-auto-join' as const,
        title: 'Posto fisso confermato',
        body: `Ti abbiamo aggiunto automaticamente come titolare per ${formatSession(slot.startsAt)} · ${slotVenueName(slot)}.`,
        url: `/?poll=${encodeURIComponent(poll.id)}`,
        tag: `fixed-seat-auto-join-${poll.id}-${slot.id}-${signup.userId}`,
        ttlSeconds: Math.max(60, Math.floor(
          (createdAt + NEW_SLOT_NOTIFICATION_WINDOW_MS - now) / 1000,
        )),
        recipientUserIds: [signup.userId],
        excludedUserIds: [],
      }))
  })
}

function romeDateTimeParts(now: number): Record<string, string> {
  return Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
    weekday: 'short',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: 'Europe/Rome',
  }).formatToParts(new Date(now)).map(({ type, value }) => [type, value]))
}

export function isMondayMotivationWindow(now = Date.now()): boolean {
  const parts = romeDateTimeParts(now)
  const minuteOfDay = Number(parts.hour) * 60 + Number(parts.minute)
  return parts.weekday === 'Mon'
    && minuteOfDay >= 8 * 60 + 30
    && minuteOfDay < 8 * 60 + 30 + MONDAY_MOTIVATION_WINDOW_MS / 60_000
}

function stableMessageIndex(seed: string, messageCount: number): number {
  let hash = 2_166_136_261
  for (let index = 0; index < seed.length; index += 1) {
    hash ^= seed.charCodeAt(index)
    hash = Math.imul(hash, 16_777_619)
  }
  return (hash >>> 0) % messageCount
}

function collectMondayMotivationNotifications(
  now: number,
  schedule?: MondayMotivationSchedule,
): ScheduledNotification[] {
  if (!schedule || !isMondayMotivationWindow(now)) return []

  const messages = Array.from(new Set(schedule.messages.map((message) => message.trim()).filter(Boolean)))
  const recipientUserIds = Array.from(new Set(
    schedule.recipientUserIds.map((userId) => userId.trim()).filter(Boolean),
  )).sort()
  if (messages.length === 0 || recipientUserIds.length === 0) return []

  const parts = romeDateTimeParts(now)
  const mondayKey = `${parts.year}-${parts.month}-${parts.day}`

  return recipientUserIds.map((userId) => {
    const message = messages[stableMessageIndex(`${mondayKey}:${userId}`, messages.length)]
    return {
      id: `monday-motivation:${mondayKey}`,
      kind: 'monday-motivation',
      title: 'Buon lunedì, bestia!',
      body: personalizeMotivationalMessageWithMotherName(
        message,
        schedule.motherNamesByUserId?.[userId],
      ),
      url: '/',
      tag: `monday-motivation-${mondayKey}`,
      ttlSeconds: 12 * 60 * 60,
      recipientUserIds: [userId],
      excludedUserIds: [],
    }
  })
}

export function createTestNotification(
  userId: string,
  eventId: string,
  message?: string,
  mode: TestNotificationMode = 'standard',
  title?: string,
  url?: string,
): ScheduledNotification {
  const recipient = userId.trim()
  const identifier = eventId.trim()
  const customBody = message?.trim()
  const customTitle = title?.trim()
  const customUrl = normalizeInternalNotificationUrl(url)
  if (!recipient || !identifier) throw new Error('Destinatario o identificativo del test mancante.')
  if (customBody && customBody.length > 240) throw new Error('Il messaggio di test supera i 240 caratteri.')
  if (customTitle && customTitle.length > 80) throw new Error('Il titolo del test supera gli 80 caratteri.')

  const isMatchFeedbackTest = mode === 'feedback' || mode === 'match-mvp'
  const defaultUrl = isMatchFeedbackTest ? '/?feedbackTest=1' : '/'

  return {
    id: `test:${identifier}`,
    kind: 'test',
    title: isMatchFeedbackTest
      ? 'TEST · Apri la voliera'
      : customTitle || (customBody ? 'Bandeja Boys' : 'Test notifiche Bandeja Boys'),
    body: customBody || (isMatchFeedbackTest
      ? 'Tocca per provare i cinque giudizi. Nulla verrà salvato e nessuna partita sarà modificata.'
      : 'Se leggi questo messaggio, le notifiche funzionano correttamente.'),
    url: addPushRefreshParameter(customUrl || defaultUrl, identifier),
    tag: `${isMatchFeedbackTest ? 'test-feedback' : 'test'}-${identifier}`,
    ttlSeconds: 10 * 60,
    recipientUserIds: [recipient],
    excludedUserIds: [],
  }
}

export function collectFantasyNotifications(
  rounds: FantasyRound[],
  entries: FantasyEntry[],
  now = Date.now(),
): ScheduledNotification[] {
  const notifications: ScheduledNotification[] = []

  rounds.forEach((round) => {
    const roundEntries = entries.filter((entry) => entry.roundId === round.id)
    const settledAt = round.settledAt

    if (round.status === 'open' && now < round.locksAt) {
      notifications.push({
        id: `fantasy-open:${round.id}:${round.rosterKey}:${round.locksAt}`,
        kind: 'fantasy-open',
        title: 'FantaBandeja aperto',
        body: `Scegli due titolari e il tuo capitano per ${formatSession(round.slotStartsAt)}. La formazione resta segreta fino all’inizio.`,
        url: '/#fantabandeja',
        tag: `fantasy-open-${round.id}`,
        ttlSeconds: Math.max(60, Math.floor((round.locksAt - now) / 1000)),
        recipientUserIds: null,
        excludedUserIds: round.participantIds,
      })

      if (now >= round.locksAt - FANTASY_LINEUP_REMINDER_LEAD_MS) {
        const currentManagerIds = roundEntries
          .filter((entry) => fantasyEntryIsCurrent(round, entry))
          .map((entry) => entry.managerId)
        notifications.push({
          // One last call per deadline, even if the roster changes during this hour.
          id: `fantasy-reminder-1h:${round.id}:${round.locksAt}`,
          kind: 'fantasy-reminder-1h',
          title: 'Ultima chiamata Fanta!',
          body: `Sveglia fagianotto! Il Fanta per ${formatSession(round.slotStartsAt)} sta per chiudere. Schiera la coppia e il capitano prima dell’inizio.`,
          url: '/#fantabandeja',
          tag: `fantasy-reminder-1h-${round.id}`,
          ttlSeconds: Math.max(1, Math.floor((round.locksAt - now) / 1000)),
          recipientUserIds: null,
          excludedUserIds: Array.from(new Set([...round.participantIds, ...currentManagerIds])),
        })
      }

      const staleManagerIds = Array.from(new Set(
        roundEntries
          .filter((entry) => !fantasyEntryIsCurrent(round, entry))
          .map((entry) => entry.managerId),
      ))
      if (staleManagerIds.length > 0) {
        notifications.push({
          id: `fantasy-roster-changed:${round.id}:${round.rosterKey}`,
          kind: 'fantasy-roster-changed',
          title: 'Formazione cambiata',
          body: 'È cambiato uno dei quattro titolari: aggiorna la tua coppia FantaBandeja prima dell’inizio.',
          url: '/#fantabandeja',
          tag: `fantasy-roster-${round.id}`,
          ttlSeconds: Math.max(60, Math.floor((round.locksAt - now) / 1000)),
          recipientUserIds: staleManagerIds,
          excludedUserIds: [],
        })
      }
      return
    }

    if (round.status === 'scored' && settledAt && isFantasyResultNotificationWindow(round, now)) {
      ;(round.standings ?? []).forEach((standing) => {
        notifications.push({
          id: `fantasy-result:${round.id}:${round.settledAt}`,
          kind: 'fantasy-result',
          title: standing.rank === 1 ? 'Hai vinto il round!' : 'Risultati FantaBandeja',
          body: `Hai chiuso ${standing.rank}º con ${standing.totalScore.toLocaleString('it-IT', {
            maximumFractionDigits: 2,
          })} punti: +${standing.leaguePoints} in classifica.`,
          url: '/#fantabandeja',
          tag: `fantasy-result-${round.id}`,
          ttlSeconds: Math.floor((settledAt + FANTASY_RESULT_NOTIFICATION_WINDOW_MS - now) / 1000),
          recipientUserIds: [standing.managerId],
          excludedUserIds: [],
        })
      })
      return
    }

    if (round.status === 'void' && settledAt && isFantasyResultNotificationWindow(round, now)) {
      Array.from(new Set(roundEntries.map((entry) => entry.managerId))).forEach((managerId) => {
        notifications.push({
          id: `fantasy-result:${round.id}:${round.settledAt}`,
          kind: 'fantasy-result',
          title: 'Round FantaBandeja annullato',
          body: round.voidReason || 'Il round non poteva essere calcolato.',
          url: '/#fantabandeja',
          tag: `fantasy-result-${round.id}`,
          ttlSeconds: Math.floor((settledAt + FANTASY_RESULT_NOTIFICATION_WINDOW_MS - now) / 1000),
          recipientUserIds: [managerId],
          excludedUserIds: [],
        })
      })
    }
  })

  return notifications
}

export function collectScheduledNotifications(
  polls: PadelPoll[],
  now = Date.now(),
  feedbackResponses: MatchFeedbackResponse[] = [],
  mondayMotivation?: MondayMotivationSchedule,
  fantasyRounds: Pick<FantasyRound, 'id' | 'status'>[] = [],
): ScheduledNotification[] {
  const roundStatuses = new Map(fantasyRounds.map((round) => [round.id, round.status]))
  const notifications = collectMondayMotivationNotifications(now, mondayMotivation)
  const closedFeedbackPromptIds = new Set(feedbackResponses.map((response) => response.id))

  for (const poll of polls) {
    notifications.push(...collectFixedSeatNotifications(poll, now))
    notifications.push(...collectNewSlotNotifications(poll, now))

    for (const slot of poll.slots) {
      const startsAt = padelDateTimeToTimestamp(slot.startsAt)
      const starters = getStarters(slot)
      const registeredStarters = starters.filter((signup) => !isGuestSignup(signup))
      const recipientUserIds = Array.from(new Set(
        registeredStarters.map((signup) => signup.userId),
      ))
      const completedAt = starters.length === MAX_STARTERS
        ? starters[MAX_STARTERS - 1].joinedAt
        : undefined

      if (Number.isFinite(startsAt) && startsAt > now) {
        for (const signup of registeredStarters) {
          const substitution = signup.substitutedFor
          if (
            !substitution
            || !Number.isFinite(substitution.at)
            || substitution.at > now
            || now >= substitution.at + STARTER_SUBSTITUTION_NOTIFICATION_WINDOW_MS
          ) continue

          notifications.push({
            id: `starter-substitution:${poll.id}:${slot.id}:${signup.userId}:${substitution.at}`,
            kind: 'starter-substitution',
            title: 'Sei il nuovo titolare!',
            body: `Hai preso il posto di ${substitution.displayName} per ${formatSession(slot.startsAt)}. Sei convocato: ci vediamo in campo!`,
            url: `/?poll=${encodeURIComponent(poll.id)}`,
            tag: `starter-substitution-${poll.id}-${slot.id}-${signup.userId}`,
            ttlSeconds: Math.max(60, Math.floor(
              (substitution.at + STARTER_SUBSTITUTION_NOTIFICATION_WINDOW_MS - now) / 1000,
            )),
            recipientUserIds: [signup.userId],
            excludedUserIds: [],
          })
        }
      }

      if (
        !slot.bookedAt
        && Number.isFinite(startsAt)
        && startsAt > now
        && typeof completedAt === 'number'
        && Number.isFinite(completedAt)
      ) {
        if (
          completedAt <= now
          && now < completedAt + SLOT_READY_NOTIFICATION_WINDOW_MS
        ) {
          const slotReadyRecipientUserIds = registeredStarters
            .filter((signup) => (
              !signup.substitutedFor
              || signup.substitutedFor.at <= completedAt
            ))
            .map((signup) => signup.userId)

          notifications.push({
            id: `slot-ready:${poll.id}:${slot.id}:${completedAt}`,
            kind: 'slot-ready',
            title: 'Slot completo!',
            body: `Siete in quattro per ${formatSession(slot.startsAt)}. Il campo è ancora da prenotare: potete procedere.`,
            url: `/?poll=${encodeURIComponent(poll.id)}`,
            tag: `slot-ready-${poll.id}-${slot.id}`,
            ttlSeconds: Math.max(60, Math.floor(
              (completedAt + SLOT_READY_NOTIFICATION_WINDOW_MS - now) / 1000,
            )),
            recipientUserIds: slotReadyRecipientUserIds,
            excludedUserIds: [],
          })
        }

        const bookingReminderAt = startsAt - BOOKING_REMINDER_LEAD_MS
        if (
          completedAt < bookingReminderAt
          && now >= bookingReminderAt
          && now < bookingReminderAt + BOOKING_REMINDER_WINDOW_MS
        ) {
          notifications.push({
            id: `booking-reminder-7d:${poll.id}:${slot.id}:${slot.startsAt}`,
            kind: 'booking-reminder-7d',
            title: 'Manca solo una settimana!',
            body: `Siete in quattro per ${formatSession(slot.startsAt)}. Ricordatevi di prenotare il campo.`,
            url: `/?poll=${encodeURIComponent(poll.id)}`,
            tag: `booking-reminder-7d-${poll.id}-${slot.id}`,
            ttlSeconds: Math.max(60, Math.floor(
              (bookingReminderAt + BOOKING_REMINDER_WINDOW_MS - now) / 1000,
            )),
            recipientUserIds,
            excludedUserIds: [],
          })
        }
      }

      if (!slot.bookedAt) continue
      const pendingFeedbackRecipientUserIds = recipientUserIds.filter((userId) => !closedFeedbackPromptIds.has(
        getMatchFeedbackResponseId(poll.id, slot.id, userId),
      ))
      const feedbackDueAt = getMatchFeedbackDueAt(slot)

      if (
        starters.length === MAX_STARTERS
        && registeredStarters.length >= 2
        && pendingFeedbackRecipientUserIds.length > 0
        && allowsMatchFeedback(roundStatuses.get(getFantasyRoundId(poll.id, slot.id)))
        && now >= feedbackDueAt
        && now < feedbackDueAt + MATCH_FEEDBACK_NOTIFICATION_WINDOW_MS
      ) {
        notifications.push({
          id: `match-feedback:${poll.id}:${slot.id}:${slot.startsAt}`,
          kind: 'match-feedback',
          title: 'Apri la voliera!',
          body: starters.some(isGuestSignup)
            ? 'La partita è finita: assegna il volatile ai compagni registrati.'
            : 'La partita è finita: assegna a ogni compagno il volatile che si è meritato.',
          url: `/?feedbackPoll=${encodeURIComponent(poll.id)}&feedbackSlot=${encodeURIComponent(slot.id)}`,
          tag: `match-feedback-${poll.id}-${slot.id}`,
          ttlSeconds: Math.floor(MATCH_FEEDBACK_NOTIFICATION_WINDOW_MS / 1000),
          recipientUserIds: pendingFeedbackRecipientUserIds,
          excludedUserIds: [],
        })
      }

      const remaining = startsAt - now
      if (!Number.isFinite(startsAt) || remaining <= 0 || remaining > 24 * HOUR_MS) continue

      if (recipientUserIds.length === 0) continue

      const isTwoHourReminder = remaining <= 2 * HOUR_MS
      const kind: NotificationKind = isTwoHourReminder ? 'reminder-2h' : 'reminder-24h'
      const timing = isTwoHourReminder ? '2h' : '24h'
      notifications.push({
        id: `${kind}:${poll.id}:${slot.id}:${slot.startsAt}`,
        kind,
        title: 'Sveglia fagianotto!',
        body: `${isTwoHourReminder ? 'Guarda che tra 2 ore giochi' : 'Guarda che domani giochi'}: ${formatSession(slot.startsAt)} · ${slotVenueName(slot)}.`,
        url: `/?poll=${encodeURIComponent(poll.id)}`,
        tag: `${timing}-${poll.id}-${slot.id}`,
        ttlSeconds: Math.max(60, Math.floor(remaining / 1000)),
        recipientUserIds,
        excludedUserIds: [],
      })
    }
  }

  return notifications
}
