import type { FantasyEntry, FantasyRound, PadelPoll, PadelSlot, Signup } from '../types'
import {
  BOOKING_REMINDER_LEAD_MS,
  BOOKING_REMINDER_WINDOW_MS,
  FANTASY_LINEUP_REMINDER_LEAD_MS,
  MATCH_FEEDBACK_NOTIFICATION_WINDOW_MS,
  NEW_SLOT_NOTIFICATION_WINDOW_MS,
  NEW_SLOT_QUIET_PERIOD_MS,
  SLOT_READY_NOTIFICATION_WINDOW_MS,
  STARTER_SUBSTITUTION_NOTIFICATION_WINDOW_MS,
  collectFantasyNotifications,
  collectScheduledNotifications,
  createNotificationDelivery,
  createNotificationPushPayload,
  createTestNotification,
  isNotificationKindEnabled,
  isMondayMotivationWindow,
} from './notificationSchedule'

const NOW = Date.parse('2026-07-20T18:00:00.000Z')

describe('preferenze notifiche', () => {
  it('mantiene tutti gli avvisi attivi per i profili esistenti', () => {
    expect(isNotificationKindEnabled('monday-motivation')).toBe(true)
    expect(isNotificationKindEnabled('new-slots')).toBe(true)
    expect(isNotificationKindEnabled('fixed-seat-auto-join')).toBe(true)
    expect(isNotificationKindEnabled('slot-ready')).toBe(true)
    expect(isNotificationKindEnabled('starter-substitution')).toBe(true)
    expect(isNotificationKindEnabled('booking-reminder-7d')).toBe(true)
    expect(isNotificationKindEnabled('reminder-24h')).toBe(true)
    expect(isNotificationKindEnabled('reminder-2h')).toBe(true)
    expect(isNotificationKindEnabled('match-mvp')).toBe(true)
    expect(isNotificationKindEnabled('match-feedback')).toBe(true)
    expect(isNotificationKindEnabled('fantasy-open')).toBe(true)
    expect(isNotificationKindEnabled('fantasy-reminder-1h')).toBe(true)
  })

  it('disattiva soltanto le categorie scelte e lascia passare i test manuali', () => {
    const preferences = {
      mondayMotivation: false,
      newSlots: true,
      slotReady: false,
      starterSubstitution: false,
      bookingReminder7d: true,
      reminder24h: false,
      reminder2h: true,
      matchFeedback: false,
      fantasy: false,
    }

    expect(isNotificationKindEnabled('monday-motivation', preferences)).toBe(false)
    expect(isNotificationKindEnabled('new-slots', preferences)).toBe(true)
    expect(isNotificationKindEnabled('slot-ready', preferences)).toBe(false)
    expect(isNotificationKindEnabled('starter-substitution', preferences)).toBe(false)
    expect(isNotificationKindEnabled('booking-reminder-7d', preferences)).toBe(true)
    expect(isNotificationKindEnabled('reminder-24h', preferences)).toBe(false)
    expect(isNotificationKindEnabled('reminder-2h', preferences)).toBe(true)
    expect(isNotificationKindEnabled('match-mvp', preferences)).toBe(false)
    expect(isNotificationKindEnabled('match-feedback', preferences)).toBe(false)
    expect(isNotificationKindEnabled('fantasy-result', preferences)).toBe(false)
    expect(isNotificationKindEnabled('fantasy-reminder-1h', preferences)).toBe(false)
    expect(isNotificationKindEnabled('fixed-seat-auto-join', preferences)).toBe(true)
    expect(isNotificationKindEnabled('test', preferences)).toBe(true)
  })
})

const signup = (userId: string, joinedAt: number, source?: Signup['source']): Signup => ({
  id: `signup-${userId}`,
  userId,
  displayName: userId.toUpperCase(),
  joinedAt,
  ...(source ? { source } : {}),
})

const slot = (
  startsAt: string,
  signups: Signup[],
  booked = true,
  creation?: { at: number; by: string },
): PadelSlot => ({
  id: 'slot-1',
  startsAt,
  durationMinutes: 90,
  createdAt: creation?.at,
  createdBy: creation?.by,
  createdByName: creation?.by.toUpperCase(),
  venue: booked ? 'Oasi Boschetto' : '',
  bookedAt: booked ? NOW - 1000 : undefined,
  bookedBy: booked ? 'jury' : undefined,
  bookedByName: booked ? 'Jury' : undefined,
  signups,
})

const poll = (
  slots: PadelSlot[],
  createdAt = NOW - 3 * 24 * 60 * 60 * 1000,
  status: PadelPoll['status'] = 'open',
): PadelPoll => ({
  id: 'poll-1',
  title: 'Padel · prossima settimana',
  targetWeekStart: '2026-07-27',
  createdBy: 'jury',
  createdByName: 'Jury',
  createdAt,
  updatedAt: createdAt,
  status,
  slots,
})

describe('ricevuta di consegna', () => {
  it('conserva titolo e testo esatti della notifica inviata', () => {
    const notification = createTestNotification('jury', 'manuale-1', 'Sveglia fagianotto!')

    expect(createNotificationDelivery(notification, 'jury', 'subscription-1')).toEqual({
      eventId: 'test:manuale-1',
      kind: 'test',
      title: 'Bandeja Boys',
      body: 'Sveglia fagianotto!',
      userId: 'jury',
      subscriptionId: 'subscription-1',
    })
  })

  it('inserisce l’identificativo nel payload e nel deep link della push', () => {
    const notification = createTestNotification('jury', 'manuale-2', 'Aprimi')

    expect(createNotificationPushPayload(notification)).toEqual({
      title: 'Bandeja Boys',
      body: 'Aprimi',
      url: '/?_pushRefresh=manuale-2&notificationEvent=test%3Amanuale-2',
      tag: 'test-manuale-2',
      eventId: 'test:manuale-2',
    })
  })
})

describe('pianificazione notifiche', () => {
  it('crea una notifica di test destinata a un solo utente', () => {
    expect(createTestNotification(' jury ', 'run-42')).toMatchObject({
      id: 'test:run-42',
      kind: 'test',
      recipientUserIds: ['jury'],
      excludedUserIds: [],
      title: 'Test notifiche Bandeja Boys',
      url: '/?_pushRefresh=run-42',
    })
  })

  it('accetta un messaggio manuale personalizzato e ne limita la lunghezza', () => {
    expect(createTestNotification(
      'michele',
      'run-43',
      '  Sveglia fagianotto  ',
      'standard',
      '  Forza Michele  ',
    )).toMatchObject({
      recipientUserIds: ['michele'],
      title: 'Forza Michele',
      body: 'Sveglia fagianotto',
    })
    expect(() => createTestNotification('michele', 'run-44', 'x'.repeat(241)))
      .toThrow('Il messaggio di test supera i 240 caratteri.')
    expect(() => createTestNotification(
      'michele',
      'run-44-title',
      'Messaggio',
      'standard',
      'x'.repeat(81),
    )).toThrow('Il titolo del test supera gli 80 caratteri.')
  })

  it('crea una vera push di collaudo che apre i giudizi senza dati partita', () => {
    expect(createTestNotification('jury', 'run-45', undefined, 'feedback')).toMatchObject({
      id: 'test:run-45',
      kind: 'test',
      title: 'TEST · Apri la voliera',
      body: 'Tocca per provare i cinque giudizi. Nulla verrà salvato e nessuna partita sarà modificata.',
      url: '/?feedbackTest=1&_pushRefresh=run-45',
      tag: 'test-feedback-run-45',
      recipientUserIds: ['jury'],
    })
  })

  it('mantiene il deep link dei giudizi anche con un messaggio di test personalizzato', () => {
    expect(createTestNotification('jury', 'run-46', 'Apri il test', 'feedback')).toMatchObject({
      title: 'TEST · Apri la voliera',
      body: 'Apri il test',
      url: '/?feedbackTest=1&_pushRefresh=run-46',
    })
  })

  it('mantiene un deep link operativo personalizzato e gli aggiunge il refresh univoco', () => {
    expect(createTestNotification(
      'jury',
      'run-47',
      'Inserisci il risultato',
      'standard',
      'Referto mancante',
      '/?reportPoll=poll-1&reportSlot=slot-1#i-miei-match',
    )).toMatchObject({
      title: 'Referto mancante',
      body: 'Inserisci il risultato',
      url: '/?reportPoll=poll-1&reportSlot=slot-1&_pushRefresh=run-47#i-miei-match',
    })
  })

  it('manda una frase motivazionale personale il lunedì mattina a ogni utente', () => {
    const mondayMorning = Date.parse('2026-07-27T06:33:00.000Z')
    const schedule = {
      messages: ['Spacca tutto.', 'Sei una roccia.', 'Vai fortissimo.'],
      recipientUserIds: [' jury ', 'ale', 'jury', ''],
    }

    const first = collectScheduledNotifications([], mondayMorning, [], schedule)
    const retry = collectScheduledNotifications([], mondayMorning + 10 * 60 * 1000, [], schedule)

    expect(first).toHaveLength(2)
    expect(first.map((notification) => notification.recipientUserIds)).toEqual([['ale'], ['jury']])
    expect(first.every((notification) => schedule.messages.includes(notification.body))).toBe(true)
    expect(first[0]).toMatchObject({
      id: 'monday-motivation:2026-07-27',
      kind: 'monday-motivation',
      title: 'Buon lunedì, bestia!',
      url: '/',
      tag: 'monday-motivation-2026-07-27',
      ttlSeconds: 12 * 60 * 60,
      excludedUserIds: [],
    })
    expect(retry).toEqual(first)
  })

  it('personalizza tua madre per i destinatari configurati e mantiene il fallback', () => {
    const mondayMorning = Date.parse('2026-07-27T06:33:00.000Z')
    const message = 'Spacca tutto: tua madre ha bisogno di una prova.'
    const notifications = collectScheduledNotifications([], mondayMorning, [], {
      messages: [message],
      recipientUserIds: ['player-1', 'player-2'],
      motherNamesByUserId: {
        'player-1': 'Giulia',
      },
    })

    expect(notifications.map((notification) => notification.body)).toEqual([
      'Spacca tutto: la Giulia ha bisogno di una prova.',
      message,
    ])
  })

  it('rispetta le 08:30 di Roma sia in ora legale sia in ora solare', () => {
    expect(isMondayMotivationWindow(Date.parse('2026-07-27T06:29:00.000Z'))).toBe(false)
    expect(isMondayMotivationWindow(Date.parse('2026-07-27T06:30:00.000Z'))).toBe(true)
    expect(isMondayMotivationWindow(Date.parse('2026-07-27T07:29:00.000Z'))).toBe(true)
    expect(isMondayMotivationWindow(Date.parse('2026-07-27T07:30:00.000Z'))).toBe(false)
    expect(isMondayMotivationWindow(Date.parse('2026-01-05T07:30:00.000Z'))).toBe(true)
    expect(isMondayMotivationWindow(Date.parse('2026-07-28T06:30:00.000Z'))).toBe(false)
  })

  it('non pianifica la motivazione senza frasi o destinatari validi', () => {
    const mondayMorning = Date.parse('2026-07-27T06:33:00.000Z')

    expect(collectScheduledNotifications([], mondayMorning, [], {
      messages: [],
      recipientUserIds: ['jury'],
    })).toHaveLength(0)
    expect(collectScheduledNotifications([], mondayMorning, [], {
      messages: ['Forza!'],
      recipientUserIds: ['  '],
    })).toHaveLength(0)
  })

  it('raggruppa cinque slot creati insieme in una sola notifica', () => {
    const createdAt = NOW - 15 * 60 * 1000
    const slots = Array.from({ length: 5 }, (_, index) => ({
      ...slot(
        new Date(NOW + (index + 1) * 24 * 60 * 60 * 1000).toISOString(),
        [],
        false,
        { at: createdAt, by: 'jury' },
      ),
      id: `slot-${index + 1}`,
    }))
    const notifications = collectScheduledNotifications([poll(slots, createdAt)], NOW)

    expect(notifications).toHaveLength(1)
    expect(notifications[0]).toMatchObject({
      id: 'new-slots:poll-1:slot-1',
      kind: 'new-slots',
      recipientUserIds: null,
      excludedUserIds: ['jury'],
      title: 'Sveglia fagianotto!',
      body: 'Ci sono 5 nuovi slot disponibili per “Padel · 20 lug – 26 lug 2026”. Segna quando ci sei.',
    })
  })

  it('avvisa chi è stato aggiunto col posto fisso e gli evita il doppione generico', () => {
    const createdAt = NOW - 15 * 60 * 1000
    const future = new Date(NOW + 7 * 24 * 60 * 60 * 1000).toISOString()
    const notifications = collectScheduledNotifications([
      poll([{ ...slot(
        future,
        [signup('fisso', createdAt, 'fixed-seat')],
        false,
        { at: createdAt, by: 'jury' },
      ), venueId: 'sport-city-mantova' }], createdAt),
    ], NOW)

    expect(notifications).toHaveLength(2)
    expect(notifications[0]).toMatchObject({
      id: 'fixed-seat-auto-join:poll-1:slot-1:fisso',
      kind: 'fixed-seat-auto-join',
      recipientUserIds: ['fisso'],
      title: 'Posto fisso confermato',
      body: expect.stringContaining('Sport City Mantova'),
    })
    expect(notifications[1]).toMatchObject({
      kind: 'new-slots',
      excludedUserIds: ['jury', 'fisso'],
    })
  })

  it('attende dieci minuti di quiete e raggruppa aggiunte ravvicinate', () => {
    const future = new Date(NOW + 7 * 24 * 60 * 60 * 1000).toISOString()
    const first = slot(future, [], false, { at: NOW - 18 * 60 * 1000, by: 'jury' })
    const second = {
      ...slot(future, [], false, { at: NOW - 9 * 60 * 1000, by: 'ale' }),
      id: 'slot-2',
      startsAt: new Date(NOW + 8 * 24 * 60 * 60 * 1000).toISOString(),
    }

    expect(collectScheduledNotifications([poll([first, second])], NOW)).toHaveLength(0)

    const notifications = collectScheduledNotifications(
      [poll([first, second])],
      NOW + 2 * 60 * 1000,
    )
    expect(notifications).toHaveLength(1)
    expect(notifications[0]).toMatchObject({
      id: 'new-slots:poll-1:slot-1',
      excludedUserIds: ['jury', 'ale'],
    })
  })

  it('crea una nuova notifica per uno slot aggiunto dopo la finestra di raggruppamento', () => {
    const first = slot(
      new Date(NOW + 7 * 24 * 60 * 60 * 1000).toISOString(),
      [],
      false,
      { at: NOW - 40 * 60 * 1000, by: 'jury' },
    )
    const second = {
      ...slot(
        new Date(NOW + 8 * 24 * 60 * 60 * 1000).toISOString(),
        [],
        false,
        { at: NOW - 15 * 60 * 1000, by: 'ale' },
      ),
      id: 'slot-2',
    }
    const notifications = collectScheduledNotifications([poll([first, second])], NOW)

    expect(notifications).toHaveLength(2)
    expect(notifications.map((item) => item.id)).toEqual([
      'new-slots:poll-1:slot-1',
      'new-slots:poll-1:slot-2',
    ])
    expect(notifications[1].body).toContain('C’è un nuovo slot disponibile')
  })

  it('mantiene stabile il gruppo quando il primo slot supera la finestra di invio', () => {
    const future = new Date(NOW + 7 * 24 * 60 * 60 * 1000).toISOString()
    const first = slot(future, [], false, {
      at: NOW - NEW_SLOT_NOTIFICATION_WINDOW_MS - 5 * 60 * 1000,
      by: 'jury',
    })
    const second = {
      ...slot(future, [], false, {
        at: NOW - NEW_SLOT_NOTIFICATION_WINDOW_MS + 4 * 60 * 1000,
        by: 'jury',
      }),
      id: 'slot-2',
      startsAt: new Date(NOW + 8 * 24 * 60 * 60 * 1000).toISOString(),
    }

    const notifications = collectScheduledNotifications([poll([first, second])], NOW)

    expect(notifications).toHaveLength(1)
    expect(notifications[0]).toMatchObject({
      id: 'new-slots:poll-1:slot-1',
      body: 'Ci sono 2 nuovi slot disponibili per “Padel · 27 lug – 2 ago 2026”. Segna quando ci sei.',
    })
  })

  it('non invia come nuovi gruppi rimasti fermi per oltre un’ora', () => {
    const createdAt = NOW - NEW_SLOT_NOTIFICATION_WINDOW_MS - 1
    const future = new Date(NOW + 7 * 24 * 60 * 60 * 1000).toISOString()

    expect(collectScheduledNotifications([
      poll([slot(future, [], false, { at: createdAt, by: 'jury' })]),
    ], NOW)).toHaveLength(0)
  })

  it('non notifica gli slot storici privi dei metadati di creazione', () => {
    const future = new Date(NOW + 7 * 24 * 60 * 60 * 1000).toISOString()
    const legacySlot = slot(future, [], false)

    expect(collectScheduledNotifications([poll([legacySlot])], NOW)).toHaveLength(0)
  })

  it('avvisa i quattro titolari quando lo slot diventa completo e il campo è da prenotare', () => {
    const future = new Date(NOW + 8 * 24 * 60 * 60 * 1000).toISOString()
    const players = [
      signup('d', NOW - 60 * 1000),
      signup('b', NOW - 3 * 60 * 1000),
      signup('a', NOW - 4 * 60 * 1000),
      signup('c', NOW - 2 * 60 * 1000),
      { ...signup('reserve', NOW - 5 * 60 * 1000), role: 'reserve' as const },
    ]
    const notifications = collectScheduledNotifications([
      poll([slot(future, players, false)]),
    ], NOW)

    expect(notifications).toHaveLength(1)
    expect(notifications[0]).toMatchObject({
      id: `slot-ready:poll-1:slot-1:${NOW - 60 * 1000}`,
      kind: 'slot-ready',
      title: 'Slot completo!',
      recipientUserIds: ['a', 'b', 'c', 'd'],
      excludedUserIds: [],
      url: '/?poll=poll-1',
    })
    expect(notifications[0].body).toContain('Il campo è ancora da prenotare')
  })

  it('considera completo uno slot con un ospite ma notifica solo i membri registrati', () => {
    const future = new Date(NOW + 8 * 24 * 60 * 60 * 1000).toISOString()
    const players = [
      signup('a', NOW - 4 * 60 * 1000),
      signup('b', NOW - 3 * 60 * 1000),
      signup('c', NOW - 2 * 60 * 1000),
      {
        ...signup('guest_ciccio', NOW - 60 * 1000),
        displayName: 'Ciccio',
        isGuest: true,
      },
    ]
    const notifications = collectScheduledNotifications([
      poll([slot(future, players, false)]),
    ], NOW)

    expect(notifications).toHaveLength(1)
    expect(notifications[0]).toMatchObject({
      kind: 'slot-ready',
      recipientUserIds: ['a', 'b', 'c'],
    })
  })

  it('non avvisa se il campo è già prenotato o manca il quarto titolare', () => {
    const future = new Date(NOW + 8 * 24 * 60 * 60 * 1000).toISOString()
    const players = ['a', 'b', 'c', 'd'].map((id, index) => signup(
      id,
      NOW - (4 - index) * 60 * 1000,
    ))
    const incomplete = [
      ...players.slice(0, 3),
      { ...signup('reserve', NOW - 30 * 1000), role: 'reserve' as const },
    ]

    expect(collectScheduledNotifications([poll([slot(future, players)])], NOW)).toHaveLength(0)
    expect(collectScheduledNotifications([
      poll([slot(future, incomplete, false)]),
    ], NOW)).toHaveLength(0)
  })

  it('avvisa soltanto il sostituto quando diventa il nuovo titolare', () => {
    const future = new Date(NOW + 8 * 24 * 60 * 60 * 1000).toISOString()
    const substitutedAt = NOW - 3 * 60 * 1000
    const players = [
      signup('jury', NOW - 5 * 60 * 1000),
      signup('baru', NOW - 4 * 60 * 1000),
      signup('brescio', NOW - 3 * 60 * 1000),
      {
        ...signup('dade', NOW - 2 * 60 * 1000),
        substitutedFor: {
          userId: 'tommy',
          displayName: 'Tommy',
          at: substitutedAt,
        },
      },
    ]

    const notifications = collectScheduledNotifications([
      poll([slot(future, players)]),
    ], NOW)

    expect(notifications).toHaveLength(1)
    expect(notifications[0]).toMatchObject({
      id: `starter-substitution:poll-1:slot-1:dade:${substitutedAt}`,
      kind: 'starter-substitution',
      title: 'Sei il nuovo titolare!',
      body: expect.stringContaining('Hai preso il posto di Tommy'),
      recipientUserIds: ['dade'],
      excludedUserIds: [],
      url: '/?poll=poll-1',
    })
    expect(notifications[0].body).toContain('Sei convocato: ci vediamo in campo!')
  })

  it('non duplica al sostituto l’avviso di una formazione già completa', () => {
    const future = new Date(NOW + 8 * 24 * 60 * 60 * 1000).toISOString()
    const completedAt = NOW - 5 * 60 * 1000
    const substitutedAt = NOW - 60 * 1000
    const players = [
      signup('jury', NOW - 8 * 60 * 1000),
      signup('baru', NOW - 7 * 60 * 1000),
      signup('brescio', NOW - 6 * 60 * 1000),
      {
        ...signup('dade', completedAt),
        substitutedFor: {
          userId: 'tommy',
          displayName: 'Tommy',
          at: substitutedAt,
        },
      },
    ]

    const notifications = collectScheduledNotifications([
      poll([slot(future, players, false)]),
    ], NOW)
    const substitution = notifications.find((item) => item.kind === 'starter-substitution')
    const formationReady = notifications.find((item) => item.kind === 'slot-ready')

    expect(substitution?.recipientUserIds).toEqual(['dade'])
    expect(formationReady?.recipientUserIds).toEqual(['jury', 'baru', 'brescio'])
  })

  it('non recupera sostituzioni vecchie o relative a slot già iniziati', () => {
    const oldSubstitution = {
      ...signup('dade', NOW - 2 * 60 * 1000),
      substitutedFor: {
        userId: 'tommy',
        displayName: 'Tommy',
        at: NOW - STARTER_SUBSTITUTION_NOTIFICATION_WINDOW_MS,
      },
    }
    const future = new Date(NOW + 8 * 24 * 60 * 60 * 1000).toISOString()
    const past = new Date(NOW - 60 * 1000).toISOString()

    expect(collectScheduledNotifications([
      poll([slot(future, [oldSubstitution])]),
    ], NOW)).toHaveLength(0)
    expect(collectScheduledNotifications([
      poll([slot(past, [{
        ...oldSubstitution,
        substitutedFor: {
          ...oldSubstitution.substitutedFor,
          at: NOW - 60 * 1000,
        },
      }])]),
    ], NOW)).toHaveLength(0)
  })

  it('non invia notifiche retroattive oltre la finestra e cambia identità alla nuova formazione', () => {
    const future = new Date(NOW + 8 * 24 * 60 * 60 * 1000).toISOString()
    const oldPlayers = ['a', 'b', 'c', 'd'].map((id, index) => signup(
      id,
      NOW - SLOT_READY_NOTIFICATION_WINDOW_MS - (4 - index) * 60 * 1000,
    ))
    expect(collectScheduledNotifications([
      poll([slot(future, oldPlayers, false)]),
    ], NOW)).toHaveLength(0)

    const recentPlayers = [
      ...oldPlayers.slice(0, 3),
      signup('e', NOW - 60 * 1000),
    ]
    const first = collectScheduledNotifications([poll([slot(future, recentPlayers, false)])], NOW)
    const second = collectScheduledNotifications([poll([slot(future, recentPlayers, false)])], NOW)

    expect(first[0].id).toBe(`slot-ready:poll-1:slot-1:${NOW - 60 * 1000}`)
    expect(second[0].id).toBe(first[0].id)
  })

  it('a sette giorni ricorda ai quattro titolari di prenotare il campo', () => {
    const startsAt = new Date(NOW + BOOKING_REMINDER_LEAD_MS).toISOString()
    const players = [
      signup('d', NOW - SLOT_READY_NOTIFICATION_WINDOW_MS - 60 * 1000),
      signup('b', NOW - SLOT_READY_NOTIFICATION_WINDOW_MS - 3 * 60 * 1000),
      signup('a', NOW - SLOT_READY_NOTIFICATION_WINDOW_MS - 4 * 60 * 1000),
      signup('c', NOW - SLOT_READY_NOTIFICATION_WINDOW_MS - 2 * 60 * 1000),
      { ...signup('reserve', NOW - 30 * 60 * 1000), role: 'reserve' as const },
    ]
    const notifications = collectScheduledNotifications([
      poll([slot(startsAt, players, false)]),
    ], NOW)

    expect(notifications).toHaveLength(1)
    expect(notifications[0]).toMatchObject({
      id: `booking-reminder-7d:poll-1:slot-1:${startsAt}`,
      kind: 'booking-reminder-7d',
      title: 'Manca solo una settimana!',
      body: expect.stringContaining('Ricordatevi di prenotare il campo'),
      recipientUserIds: ['a', 'b', 'c', 'd'],
      excludedUserIds: [],
      url: '/?poll=poll-1',
    })
  })

  it('non ricorda la prenotazione se il campo è prenotato o la formazione è tardiva o incompleta', () => {
    const startsAt = new Date(NOW + BOOKING_REMINDER_LEAD_MS).toISOString()
    const earlyPlayers = ['a', 'b', 'c', 'd'].map((id, index) => signup(
      id,
      NOW - SLOT_READY_NOTIFICATION_WINDOW_MS - (4 - index) * 60 * 1000,
    ))
    const latePlayers = [
      ...earlyPlayers.slice(0, 3),
      signup('e', NOW),
    ]

    const notifications = collectScheduledNotifications([
      poll([
        slot(startsAt, earlyPlayers),
        { ...slot(startsAt, latePlayers, false), id: 'slot-2' },
        { ...slot(startsAt, earlyPlayers.slice(0, 3), false), id: 'slot-3' },
      ]),
    ], NOW)

    expect(notifications.filter((item) => item.kind === 'booking-reminder-7d')).toHaveLength(0)
  })

  it('emette il reminder soltanto nella finestra dopo la soglia dei sette giorni', () => {
    const startsAt = new Date(NOW + BOOKING_REMINDER_LEAD_MS).toISOString()
    const players = ['a', 'b', 'c', 'd'].map((id, index) => signup(
      id,
      NOW - SLOT_READY_NOTIFICATION_WINDOW_MS - (4 - index) * 60 * 1000,
    ))
    const game = poll([slot(startsAt, players, false)])

    expect(collectScheduledNotifications([game], NOW - 1)
      .filter((item) => item.kind === 'booking-reminder-7d')).toHaveLength(0)
    expect(collectScheduledNotifications([game], NOW + BOOKING_REMINDER_WINDOW_MS)
      .filter((item) => item.kind === 'booking-reminder-7d')).toHaveLength(0)
  })

  it('crea una nuova identità del reminder prenotazione quando lo slot viene spostato', () => {
    const firstStartsAt = new Date(NOW + BOOKING_REMINDER_LEAD_MS).toISOString()
    const movedStartsAt = new Date(NOW + BOOKING_REMINDER_LEAD_MS + 24 * 60 * 60 * 1000).toISOString()
    const players = ['a', 'b', 'c', 'd'].map((id, index) => signup(
      id,
      NOW - SLOT_READY_NOTIFICATION_WINDOW_MS - (4 - index) * 60 * 1000,
    ))
    const first = collectScheduledNotifications([
      poll([slot(firstStartsAt, players, false)]),
    ], NOW).find((item) => item.kind === 'booking-reminder-7d')
    const moved = collectScheduledNotifications([
      poll([slot(movedStartsAt, players, false)]),
    ], NOW + 24 * 60 * 60 * 1000).find((item) => item.kind === 'booking-reminder-7d')

    expect(first?.id).toBe(`booking-reminder-7d:poll-1:slot-1:${firstStartsAt}`)
    expect(moved?.id).toBe(`booking-reminder-7d:poll-1:slot-1:${movedStartsAt}`)
    expect(moved?.id).not.toBe(first?.id)
  })

  it('manda il reminder 24h soltanto ai primi quattro del campo prenotato', () => {
    const startsAt = new Date(NOW + 23 * 60 * 60 * 1000).toISOString()
    const signups = [
      signup('e', 5),
      signup('a', 1),
      signup('d', 4),
      signup('b', 2),
      signup('c', 3),
    ]
    const notifications = collectScheduledNotifications([poll([slot(startsAt, signups)])], NOW)

    expect(notifications).toHaveLength(1)
    expect(notifications[0]).toMatchObject({
      kind: 'reminder-24h',
      recipientUserIds: ['a', 'b', 'c', 'd'],
      title: 'Sveglia fagianotto!',
    })
    expect(notifications[0].body).toContain('Guarda che domani giochi')
    expect(notifications[0].body).toContain('Oasi Boschetto')
  })

  it('passa al reminder 2h e ignora slot non prenotati o già iniziati', () => {
    const players = ['a', 'b', 'c', 'd'].map((id, index) => signup(id, index))
    const inNinetyMinutes = new Date(NOW + 90 * 60 * 1000).toISOString()
    const yesterday = new Date(NOW - 24 * 60 * 60 * 1000).toISOString()
    const notifications = collectScheduledNotifications([
      poll([
        slot(inNinetyMinutes, players),
        { ...slot(inNinetyMinutes, players, false), id: 'slot-2' },
        { ...slot(yesterday, players), id: 'slot-3' },
      ]),
    ], NOW)

    expect(notifications).toHaveLength(1)
    expect(notifications[0].kind).toBe('reminder-2h')
    expect(notifications[0].title).toBe('Sveglia fagianotto!')
    expect(notifications[0].body).toContain('Guarda che tra 2 ore giochi')
  })

  it('trenta minuti dopo il match invita tutti e quattro i titolari ad aprire la voliera', () => {
    const players = ['a', 'b', 'c', 'd'].map((id, index) => signup(id, index))
    const finishedSlot = slot('2026-07-20T18:30', players)
    const notifications = collectScheduledNotifications([poll([finishedSlot])], NOW + 30 * 60 * 1000)

    expect(notifications).toHaveLength(1)
    expect(notifications[0]).toMatchObject({
      kind: 'match-feedback',
      title: 'Apri la voliera!',
      recipientUserIds: ['a', 'b', 'c', 'd'],
      url: '/?feedbackPoll=poll-1&feedbackSlot=slot-1',
    })
  })

  it('non invia giudizi per un turno annullato senza bloccare gli altri slot', () => {
    const players = ['a', 'b', 'c', 'd'].map((id, index) => signup(id, index))
    const finished = slot('2026-07-20T18:30', players)
    const result = collectScheduledNotifications(
      [poll([finished, { ...finished, id: 'other' }])], NOW + 30 * 60 * 1000, [], undefined,
      [{ id: 'poll-1__slot-1', status: 'void' }],
    )
    expect(result.map((item) => item.url)).toEqual(['/?feedbackPoll=poll-1&feedbackSlot=other'])
  })

  it('non invia la richiesta voti prima della scadenza, a formazione incompleta o troppo tardi', () => {
    const players = ['a', 'b', 'c', 'd'].map((id, index) => signup(id, index))
    const finishedSlot = slot('2026-07-20T18:30', players)

    expect(collectScheduledNotifications([poll([finishedSlot])], NOW + 30 * 60 * 1000 - 1)).toHaveLength(0)
    expect(collectScheduledNotifications([
      poll([{ ...finishedSlot, signups: players.slice(0, 3) }]),
    ], NOW + 30 * 60 * 1000)).toHaveLength(0)
    expect(collectScheduledNotifications(
      [poll([finishedSlot])],
      NOW + 30 * 60 * 1000 + MATCH_FEEDBACK_NOTIFICATION_WINDOW_MS,
    )).toHaveLength(0)
  })

  it('esclude dalla notifica chi ha già salvato o chiuso i giudizi', () => {
    const players = ['a', 'b', 'c', 'd'].map((id, index) => signup(id, index))
    const finishedSlot = slot('2026-07-20T18:30', players)
    const notifications = collectScheduledNotifications([poll([finishedSlot])], NOW + 30 * 60 * 1000, [{
      id: 'poll-1__slot-1__a',
      pollId: 'poll-1',
      slotId: 'slot-1',
      reviewerId: 'a',
      status: 'dismissed',
      closedAt: NOW,
    }])

    expect(notifications[0].recipientUserIds).toEqual(['b', 'c', 'd'])
  })

  it('crea una nuova identità del reminder quando lo slot viene spostato', () => {
    const players = ['a', 'b', 'c', 'd'].map((id, index) => signup(id, index))
    const first = new Date(NOW + 20 * 60 * 60 * 1000).toISOString()
    const moved = new Date(NOW + 21 * 60 * 60 * 1000).toISOString()

    const firstId = collectScheduledNotifications([poll([slot(first, players)])], NOW)[0].id
    const movedId = collectScheduledNotifications([poll([slot(moved, players)])], NOW)[0].id

    expect(movedId).not.toBe(firstId)
  })

  it('mantiene i reminder per le partite prenotate anche dopo l’archiviazione', () => {
    const players = ['a', 'b', 'c', 'd'].map((id, index) => signup(id, index))
    const startsAt = new Date(NOW + 20 * 60 * 60 * 1000).toISOString()
    const notifications = collectScheduledNotifications([
      poll([slot(startsAt, players)], NOW - 60 * 60 * 1000, 'closed'),
    ], NOW)

    expect(notifications).toHaveLength(1)
    expect(notifications[0]).toMatchObject({
      kind: 'reminder-24h',
      recipientUserIds: ['a', 'b', 'c', 'd'],
    })
  })

  it('non annuncia nuovi slot di un sondaggio archiviato', () => {
    const createdAt = NOW - NEW_SLOT_QUIET_PERIOD_MS - 1
    const future = new Date(NOW + 7 * 24 * 60 * 60 * 1000).toISOString()
    const notifications = collectScheduledNotifications([
      poll([slot(future, [], false, { at: createdAt, by: 'jury' })], createdAt, 'closed'),
    ], NOW)

    expect(notifications).toHaveLength(0)
  })
})

describe('notifiche FantaBandeja', () => {
  const fantasyRound: FantasyRound = {
    id: 'poll-1__slot-1',
    pollId: 'poll-1',
    pollTitle: 'Padel · 27 lug – 2 ago 2026',
    slotId: 'slot-1',
    slotStartsAt: '2026-07-27T20:00',
    slotEndsAt: NOW + 3 * 60 * 60 * 1000,
    locksAt: NOW + 90 * 60 * 1000,
    settlesAt: NOW + 51 * 60 * 60 * 1000,
    participantIds: ['a', 'b', 'c', 'd'],
    participants: ['a', 'b', 'c', 'd'].map((userId) => ({
      userId,
      displayName: userId.toUpperCase(),
    })),
    rosterKey: '["a","b","c","d"]',
    status: 'open',
    createdAt: NOW,
    updatedAt: NOW,
  }
  const fantasyEntry: FantasyEntry = {
    id: 'manager',
    roundId: fantasyRound.id,
    pollId: fantasyRound.pollId,
    slotId: fantasyRound.slotId,
    managerId: 'manager',
    managerName: 'Manager',
    playerIds: ['a', 'b'],
    captainId: 'a',
    rosterKey: fantasyRound.rosterKey,
    locksAt: fantasyRound.locksAt,
    createdAt: NOW,
    updatedAt: NOW,
  }

  it('apre il round a tutti tranne i quattro titolari', () => {
    expect(collectFantasyNotifications([fantasyRound], [], NOW)[0]).toMatchObject({
      kind: 'fantasy-open',
      recipientUserIds: null,
      excludedUserIds: ['a', 'b', 'c', 'd'],
      url: '/#fantabandeja',
    })
  })

  it.each([
    [FANTASY_LINEUP_REMINDER_LEAD_MS + 1, false],
    [FANTASY_LINEUP_REMINDER_LEAD_MS, true],
    [40 * 60 * 1000, true],
    [1, true],
    [0, false],
    [-1, false],
  ])('ultimo richiamo con %i ms alla scadenza: %s', (remaining, expected) => {
    const reminder = collectFantasyNotifications(
      [fantasyRound], [], fantasyRound.locksAt - remaining,
    ).find((notification) => notification.kind === 'fantasy-reminder-1h')

    expect(Boolean(reminder)).toBe(expected)
    if (reminder) {
      expect(reminder).toMatchObject({
        recipientUserIds: null,
        excludedUserIds: fantasyRound.participantIds,
        url: '/#fantabandeja',
        title: 'Ultima chiamata Fanta!',
        ttlSeconds: Math.max(1, Math.floor(remaining / 1000)),
      })
      expect(reminder.body).toContain('Sveglia fagianotto!')
    }
  })

  it('esclude chi ha già una formazione valida ma richiama le giocate obsolete o incomplete', () => {
    const entries = [
      fantasyEntry,
      { ...fantasyEntry, managerId: 'stale', rosterKey: 'old-roster' },
      { ...fantasyEntry, managerId: 'incomplete', captainId: 'c' },
      { ...fantasyEntry, managerId: 'other-round', roundId: 'another-round' },
    ]
    const reminder = collectFantasyNotifications(
      [fantasyRound], entries, fantasyRound.locksAt - FANTASY_LINEUP_REMINDER_LEAD_MS,
    ).find((notification) => notification.kind === 'fantasy-reminder-1h')

    expect(reminder?.excludedUserIds).toEqual(['a', 'b', 'c', 'd', 'manager'])
  })

  it('rivaluta le formazioni salvate dopo la soglia ed evita duplicati nei retry', () => {
    const dueAt = fantasyRound.locksAt - FANTASY_LINEUP_REMINDER_LEAD_MS
    const before = collectFantasyNotifications([fantasyRound], [], dueAt)
      .find((notification) => notification.kind === 'fantasy-reminder-1h')!
    const after = collectFantasyNotifications([fantasyRound], [fantasyEntry], dueAt + 10 * 60 * 1000)
      .find((notification) => notification.kind === 'fantasy-reminder-1h')!

    expect(before.excludedUserIds).not.toContain('manager')
    expect(after.excludedUserIds).toContain('manager')
    expect(after.id).toBe(before.id)
    expect(before.id).toBe(`fantasy-reminder-1h:${fantasyRound.id}:${fantasyRound.locksAt}`)
    expect(before.id).not.toBe(collectFantasyNotifications([fantasyRound], [], dueAt)[0].id)
  })

  it('segue lo spostamento della scadenza e conserva valide le giocate quando cambia solo l’orario', () => {
    const moved = { ...fantasyRound, locksAt: fantasyRound.locksAt + 2 * 60 * 60 * 1000 }
    const original = collectFantasyNotifications([fantasyRound], [], fantasyRound.locksAt - 60_000)
      .find((notification) => notification.kind === 'fantasy-reminder-1h')!

    expect(collectFantasyNotifications([moved], [], fantasyRound.locksAt - 60_000)
      .some((notification) => notification.kind === 'fantasy-reminder-1h')).toBe(false)
    const reminder = collectFantasyNotifications([moved], [fantasyEntry], moved.locksAt - 60_000)
      .find((notification) => notification.kind === 'fantasy-reminder-1h')!
    expect(reminder.id).not.toBe(original.id)
    expect(reminder.excludedUserIds).toContain('manager')
  })

  it.each(['pending', 'scored', 'void'] as const)('non richiama un round %s', (status) => {
    expect(collectFantasyNotifications(
      [{ ...fantasyRound, status }], [], fantasyRound.locksAt - 60_000,
    ).some((notification) => notification.kind === 'fantasy-reminder-1h')).toBe(false)
  })

  it('avvisa il manager quando la formazione salvata non è più valida', () => {
    const changed = {
      ...fantasyRound,
      participantIds: ['a', 'b', 'c', 'e'],
      participants: fantasyRound.participants.map((player) => (
        player.userId === 'd' ? { userId: 'e', displayName: 'E' } : player
      )),
      rosterKey: '["a","b","c","e"]',
    }
    const notifications = collectFantasyNotifications([changed], [fantasyEntry], NOW)

    expect(notifications.find((notification) => notification.kind === 'fantasy-roster-changed'))
      .toMatchObject({
        id: `fantasy-roster-changed:${changed.id}:${changed.rosterKey}`,
        recipientUserIds: ['manager'],
      })
  })

  it('non segnala un cambio titolari quando cambia soltanto l’orario', () => {
    const moved = {
      ...fantasyRound,
      slotStartsAt: '2026-07-27T20:30',
      slotEndsAt: fantasyRound.slotEndsAt + 30 * 60 * 1000,
      locksAt: fantasyRound.locksAt + 30 * 60 * 1000,
      settlesAt: fantasyRound.settlesAt + 30 * 60 * 1000,
    }
    const notifications = collectFantasyNotifications([moved], [fantasyEntry], NOW)

    expect(notifications.find((notification) => notification.kind === 'fantasy-roster-changed'))
      .toBeUndefined()
  })

  it('non apre né segnala cambi rosa mentre il round è sospeso', () => {
    expect(collectFantasyNotifications(
      [{ ...fantasyRound, status: 'pending' }],
      [{ ...fantasyEntry, rosterKey: 'stale-roster' }],
      NOW,
    )).toEqual([])
  })

  it('manda il piazzamento personale quando il round è calcolato', () => {
    const scored: FantasyRound = {
      ...fantasyRound,
      status: 'scored',
      settledAt: NOW,
      standings: [{
        managerId: 'manager',
        managerName: 'Manager',
        playerIds: ['a', 'b'],
        captainId: 'a',
        totalScore: 24.5,
        captainRating: 8,
        baseRatingTotal: 15,
        rank: 1,
        leaguePoints: 5,
      }],
    }

    expect(collectFantasyNotifications([scored], [fantasyEntry], NOW)[0]).toMatchObject({
      kind: 'fantasy-result',
      title: 'Hai vinto il round!',
      recipientUserIds: ['manager'],
    })
  })
})
