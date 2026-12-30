import { beforeEach, describe, expect, it, vi } from 'vitest'
import type {
  FantasyRound,
  MatchFeedbackPrompt,
  PadelPoll,
  PlayerMatch,
  SessionUser,
} from '../types'
import { SLOT_ADMIN_USER_ID } from './admin'

const firestoreMocks = vi.hoisted(() => {
  const batch = {
    set: vi.fn(),
    commit: vi.fn<() => Promise<void>>(),
  }
  const transaction = {
    get: vi.fn(),
    set: vi.fn(),
    update: vi.fn(),
  }
  return {
    batch,
    transaction,
    collection: vi.fn((_database: unknown, ...segments: string[]) => segments.join('/')),
    doc: vi.fn((databaseOrCollection: unknown, ...segments: string[]) => (
      segments.length === 0 && typeof databaseOrCollection === 'string'
        ? `${databaseOrCollection}/generated`
        : segments.join('/')
    )),
    runTransaction: vi.fn((_database: unknown, operation: (current: typeof transaction) => unknown) => (
      operation(transaction)
    )),
    setDoc: vi.fn(),
    onSnapshot: vi.fn(),
    writeBatch: vi.fn(() => batch),
  }
})

vi.mock('./firebase', () => ({
  firestore: {},
  hasRemoteBackend: true,
}))

vi.mock('firebase/firestore', async (importOriginal) => {
  const original = await importOriginal<typeof import('firebase/firestore')>()
  return {
    ...original,
    collection: firestoreMocks.collection,
    doc: firestoreMocks.doc,
    runTransaction: firestoreMocks.runTransaction,
    setDoc: firestoreMocks.setDoc,
    onSnapshot: firestoreMocks.onSnapshot,
    query: (collection: string) => collection,
    writeBatch: firestoreMocks.writeBatch,
  }
})

import { repository } from './repository'

const voter: SessionUser = {
  id: 'jury',
  displayName: 'Jury',
  email: 'jury@example.test',
  createdAt: 1,
}

const admin: SessionUser = {
  ...voter,
  id: SLOT_ADMIN_USER_ID,
}

const prompt: MatchFeedbackPrompt = {
  id: 'poll-1__slot-1__jury',
  pollId: 'poll-1',
  pollTitle: 'Padel del lunedì',
  slotId: 'slot-1',
  sessionStartsAt: '2026-07-27T18:30',
  sessionEndedAt: 100,
  dueAt: 200,
  reviewerId: voter.id,
  candidates: [
    { userId: 'ale', displayName: 'Ale' },
    { userId: 'luca', displayName: 'Luca' },
    { userId: 'teo', displayName: 'Teo' },
  ],
}

const playedMatch: PlayerMatch = {
  pollId: 'poll-1',
  pollTitle: 'Padel del lunedì',
  slot: {
    id: 'slot-1',
    startsAt: '2026-07-27T18:30:00.000Z',
    durationMinutes: 90,
    venue: 'Oasi Boschetto',
    bookedAt: 1,
    signups: [
      { id: 'a', userId: 'jury', displayName: 'Jury', joinedAt: 1 },
      { id: 'b', userId: 'ale', displayName: 'Ale', joinedAt: 2 },
      { id: 'c', userId: 'luca', displayName: 'Luca', joinedAt: 3 },
      { id: 'd', userId: 'teo', displayName: 'Teo', joinedAt: 4 },
    ],
  },
}

function futureRosterPoll(): PadelPoll {
  return {
    id: 'poll-1',
    title: 'Padel · 24 ago – 30 ago 2099',
    targetWeekStart: '2099-08-24',
    createdBy: 'ale',
    createdByName: 'Ale',
    createdAt: 1,
    updatedAt: 1,
    status: 'open',
    slots: [{
      id: 'slot-1',
      startsAt: '2099-08-30T07:30:00.000Z',
      durationMinutes: 90,
      venue: 'Oasi Boschetto',
      bookedAt: 1,
      bookedBy: 'ale',
      bookedByName: 'Ale',
      signups: [
        { id: 'a', userId: 'jury', displayName: 'Jury', joinedAt: 1 },
        { id: 'b', userId: 'ale', displayName: 'Ale', joinedAt: 2 },
        { id: 'c', userId: 'luca', displayName: 'Luca', joinedAt: 3 },
        { id: 'd', userId: 'teo', displayName: 'Teo', joinedAt: 4 },
        {
          id: 'e',
          userId: 'reserve',
          displayName: 'Riserva',
          joinedAt: 5,
          role: 'reserve',
        },
      ],
    }],
  }
}

function futureFantasyRound(): FantasyRound {
  const locksAt = Date.parse('2099-08-30T07:30:00.000Z')
  return {
    id: 'poll-1__slot-1',
    pollId: 'poll-1',
    pollTitle: 'Padel · 24 ago – 30 ago 2099',
    slotId: 'slot-1',
    slotStartsAt: '2099-08-30T07:30:00.000Z',
    slotEndsAt: locksAt + 90 * 60_000,
    locksAt,
    settlesAt: locksAt + 49.5 * 60 * 60_000,
    participantIds: ['jury', 'ale', 'luca', 'teo'],
    participants: ['jury', 'ale', 'luca', 'teo'].map((userId) => ({
      userId,
      displayName: userId,
    })),
    rosterKey: JSON.stringify(['jury', 'ale', 'luca', 'teo']),
    status: 'open',
    createdAt: 1,
    updatedAt: 1,
  }
}

describe('repository remoto della scelta MVP', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    firestoreMocks.batch.commit.mockResolvedValue(undefined)
    firestoreMocks.transaction.get.mockResolvedValue({
      exists: () => false,
    })
  })

  it('crea documenti di slot senza salvare una settimana', async () => {
    await repository.createPoll({
      slots: [{ startsAt: '2026-08-18T18:30', durationMinutes: 90 }],
    }, voter)

    const pollWrite = firestoreMocks.transaction.set.mock.calls.find(([reference]) => (
      reference === 'polls/generated'
    ))
    expect(pollWrite).toBeDefined()
    expect(pollWrite?.[1]).toEqual(expect.objectContaining({
      createdBy: voter.id,
      slots: [expect.objectContaining({ startsAt: '2026-08-18T16:30:00.000Z' })],
    }))
    expect(pollWrite?.[1]).not.toHaveProperty('targetWeekStart')
    expect(pollWrite?.[1]).not.toHaveProperty('title')
    expect(firestoreMocks.runTransaction).toHaveBeenCalledOnce()
  })

  it('aggiunge come titolari i profili con un posto fisso che copre tutto lo slot', async () => {
    firestoreMocks.transaction.get.mockImplementation(async (reference: string) => {
      if (reference.startsWith('fixedSeatBuckets/')) {
        return {
          exists: () => true,
          data: () => ({ members: { 'fixed-player': true } }),
        }
      }
      if (reference === 'users/fixed-player') {
        return {
          exists: () => true,
          data: () => ({
            displayName: 'Fisso',
            email: 'fisso@example.test',
            createdAt: 2,
            fixedSeatPreference: { weekday: 2, startMinutes: 18 * 60, endMinutes: 21 * 60 },
          }),
        }
      }
      return { exists: () => false }
    })

    await repository.createPoll({
      slots: [{ startsAt: '2026-08-18T18:30', durationMinutes: 90 }],
    }, voter)

    const pollWrite = firestoreMocks.transaction.set.mock.calls.find(([reference]) => (
      reference === 'polls/generated'
    ))
    expect(pollWrite?.[1].slots[0].signups).toEqual([
      expect.objectContaining({
        userId: 'fixed-player',
        displayName: 'Fisso',
        source: 'fixed-seat',
      }),
    ])
    expect(firestoreMocks.transaction.set).toHaveBeenCalledWith(
      expect.stringContaining('activityEvents/'),
      expect.objectContaining({
        type: 'fixed_seat_auto_joined',
        details: expect.objectContaining({ targetUserId: 'fixed-player' }),
      }),
    )
  })

  it('salta senza leggere il documento inesistente né modificare aggregati', async () => {
    const response = await repository.dismissMatchFeedbackPrompt(prompt)
    expect(firestoreMocks.runTransaction).not.toHaveBeenCalled()
    expect(firestoreMocks.setDoc).toHaveBeenCalledExactlyOnceWith(
      'matchFeedbackResponses/poll-1__slot-1__jury', response,
    )
    expect(response).toMatchObject({ id: prompt.id, reviewerId: voter.id, status: 'dismissed' })
    expect(response).not.toHaveProperty('ratings')
  })

  it('attende tutte le fonti server anche se la cache e le risposte storiche arrivano prima', () => {
    const receive = vi.fn()
    const stop = vi.fn()
    firestoreMocks.onSnapshot.mockReturnValue(stop)
    const unsubscribe = repository.subscribeMatchFeedbackResponses(voter.id, receive, vi.fn())
    const [current, mvp, ratings] = firestoreMocks.onSnapshot.mock.calls.map((call) => call[2])
    current({ metadata: { fromCache: true }, docs: [] })
    mvp({ metadata: { fromCache: false }, docs: [] })
    ratings({ metadata: { fromCache: false }, docs: [] })
    expect(receive).not.toHaveBeenCalled()
    current({ metadata: { fromCache: false }, docs: [
      { id: prompt.id, data: () => ({ status: 'dismissed' }) },
    ] })
    expect(receive).toHaveBeenCalledExactlyOnceWith([{ id: prompt.id, status: 'dismissed' }])
    unsubscribe()
    expect(stop).toHaveBeenCalledTimes(3)
  })

  it('verifica solo il turno richiesto e ignora la cache prima della conferma del server', () => {
    const receive = vi.fn()
    repository.subscribeFeedbackRound('poll-1__slot-1', receive, vi.fn())
    const [reference, options, snapshot] = firestoreMocks.onSnapshot.mock.calls[0]
    expect(reference).toBe('fantasyRounds/poll-1__slot-1')
    expect(options).toEqual({ includeMetadataChanges: true })
    snapshot({ metadata: { fromCache: true }, data: () => undefined })
    expect(receive).not.toHaveBeenCalled()
    snapshot({ metadata: { fromCache: false }, data: () => ({ status: 'void' }) })
    expect(receive).toHaveBeenCalledExactlyOnceWith('void')
  })

  it('salva risposta e tre aggregati dei giudizi in un batch atomico senza letture transazionali', async () => {
    const response = await repository.submitMatchFeedback(prompt, voter, [
      { playerId: 'ale', level: 5 },
      { playerId: 'luca', level: 3 },
      { playerId: 'teo', level: 1 },
    ])

    expect(firestoreMocks.runTransaction).not.toHaveBeenCalled()
    expect(firestoreMocks.writeBatch).toHaveBeenCalledOnce()
    expect(firestoreMocks.batch.set).toHaveBeenCalledTimes(4)
    expect(firestoreMocks.batch.set).toHaveBeenCalledWith(
      'matchFeedbackSummaries/poll-1__slot-1__ale',
      expect.objectContaining({
        id: 'poll-1__slot-1__ale',
        pollId: 'poll-1',
        slotId: 'slot-1',
        playerId: 'ale',
        scoreUnitsTotal: expect.anything(),
        ratingCount: expect.anything(),
        lastResponseId: 'poll-1__slot-1__jury',
      }),
      { merge: true },
    )
    expect(firestoreMocks.batch.set).toHaveBeenLastCalledWith(
      'matchFeedbackResponses/poll-1__slot-1__jury',
      response,
    )
    expect(firestoreMocks.batch.commit).toHaveBeenCalledOnce()
    expect(response).toMatchObject({
      id: prompt.id,
      reviewerId: voter.id,
      status: 'submitted',
      ratings: [
        expect.objectContaining({ playerId: 'ale', level: 5, scoreUnits: 18 }),
        expect.objectContaining({ playerId: 'luca', level: 3, scoreUnits: 12 }),
        expect.objectContaining({ playerId: 'teo', level: 1, scoreUnits: 8 }),
      ],
    })
  })

  it('crea il referto della partita in una transazione modificabile dai partecipanti', async () => {
    const report = await repository.saveMatchReport(playedMatch, voter, [
      { teamAUserIds: ['jury', 'ale'], scoreA: 6, scoreB: 4 },
      { teamAUserIds: ['jury', 'luca'], scoreA: 3, scoreB: 6 },
    ])

    expect(firestoreMocks.runTransaction).toHaveBeenCalledOnce()
    expect(firestoreMocks.transaction.get).toHaveBeenCalledWith('matchReports/poll-1__slot-1')
    expect(firestoreMocks.transaction.set).toHaveBeenCalledWith(
      'matchReports/poll-1__slot-1',
      report,
    )
    expect(report).toMatchObject({
      id: 'poll-1__slot-1',
      participantIds: ['jury', 'ale', 'luca', 'teo'],
      createdBy: 'jury',
      updatedBy: 'jury',
      sets: [
        { scoreA: 6, scoreB: 4 },
        { scoreA: 3, scoreB: 6 },
      ],
    })
  })

  it('persiste soltanto lo slot modificato senza una settimana strutturale', async () => {
    const poll: PadelPoll = {
      id: 'poll-1',
      title: 'Padel · 31 ago – 6 set 2026',
      targetWeekStart: '2026-08-31',
      createdBy: voter.id,
      createdByName: voter.displayName,
      createdAt: 1,
      updatedAt: 1,
      status: 'open',
      slots: [{
        id: 'slot-1',
        startsAt: '2026-09-01T16:30:00.000Z',
        durationMinutes: 90,
        venue: '',
        signups: [],
      }],
    }
    firestoreMocks.transaction.get.mockResolvedValue({
      exists: () => true,
      id: poll.id,
      data: () => poll,
    })

    await repository.rescheduleSlot(poll.id, poll.slots[0].id, '2026-08-25T18:30', voter)

    expect(firestoreMocks.transaction.update).toHaveBeenCalledOnce()
    const update = firestoreMocks.transaction.update.mock.calls[0][1]
    expect(update).toEqual(expect.objectContaining({
      slots: [expect.objectContaining({ startsAt: '2026-08-25T16:30:00.000Z' })],
    }))
    expect(update).not.toHaveProperty('targetWeekStart')
    expect(update).not.toHaveProperty('title')

    await repository.rescheduleSlot(poll.id, poll.slots[0].id, '2026-09-01T18:30', voter, 'tennis-club-mantova')
    expect(firestoreMocks.transaction.update.mock.calls[1][1]).toEqual(expect.objectContaining({
      slots: [expect.objectContaining({ venueId: 'tennis-club-mantova' })],
    }))
  })

  it('applica la gestione amministrativa della formazione nella transazione del sondaggio', async () => {
    firestoreMocks.transaction.get.mockResolvedValue({
      exists: () => true,
      id: playedMatch.pollId,
      data: () => playedMatch.slot
        ? {
          id: playedMatch.pollId,
          title: playedMatch.pollTitle,
          targetWeekStart: '2026-07-27',
          createdBy: 'ale',
          createdByName: 'Ale',
          createdAt: 1,
          updatedAt: 1,
          status: 'open',
          slots: [playedMatch.slot],
        }
        : undefined,
    })

    await repository.adminUpdateSlotRoster(playedMatch.pollId, playedMatch.slot.id, admin, {
      kind: 'add',
      member: { id: 'reserve', displayName: 'Riserva' },
      role: 'reserve',
    })

    expect(firestoreMocks.transaction.update).toHaveBeenCalledWith(
      `polls/${playedMatch.pollId}`,
      expect.objectContaining({
        slots: [expect.objectContaining({
          signups: expect.arrayContaining([
            expect.objectContaining({ userId: 'reserve', role: 'reserve' }),
          ]),
        })],
      }),
    )
    expect(firestoreMocks.transaction.set).toHaveBeenCalledWith(
      'activityEvents/generated',
      expect.objectContaining({
        type: 'slot_roster_admin_updated',
        actorId: admin.id,
        details: expect.objectContaining({ action: 'added', targetName: 'Riserva' }),
      }),
    )
  })

  it('promuove la propria riserva e sincronizza il Fanta in una sola transazione con audit', async () => {
    const poll = futureRosterPoll()
    poll.slots[0].signups = poll.slots[0].signups.slice(0, 4).map(signup => (
      signup.userId === voter.id ? { ...signup, role: 'reserve' as const } : signup
    ))
    const round = { ...futureFantasyRound(), status: 'pending' }
    firestoreMocks.transaction.get.mockImplementation(async (reference: string) => {
      if (reference === `polls/${poll.id}`) return { exists: () => true, id: poll.id, data: () => poll }
      if (reference === `fantasyRounds/${round.id}`) return { exists: () => true, id: round.id, data: () => round }
      return { exists: () => false }
    })
    const updated = await repository.takeStarterPlace(poll.id, poll.slots[0].id, voter)
    expect(updated.slots[0].signups[0]).toEqual({ ...poll.slots[0].signups[0], role: 'starter' })
    expect(firestoreMocks.runTransaction).toHaveBeenCalledOnce()
    expect(firestoreMocks.transaction.set).toHaveBeenCalledWith(`fantasyRounds/${round.id}`,
      expect.objectContaining({ status: 'open', participantIds: ['jury', 'ale', 'luca', 'teo'] }))
    expect(firestoreMocks.transaction.set).toHaveBeenCalledWith('activityEvents/generated',
      expect.objectContaining({ actorId: voter.id, type: 'signup_joined', details: { role: 'starter', previousRole: 'reserve' } }))
    const lastRead = Math.max(...firestoreMocks.transaction.get.mock.invocationCallOrder)
    expect(lastRead).toBeLessThan(Math.min(...firestoreMocks.transaction.update.mock.invocationCallOrder, ...firestoreMocks.transaction.set.mock.invocationCallOrder))
  })

  it('non scrive se una promozione concorrente ha già riempito lo slot', async () => {
    const poll = futureRosterPoll()
    firestoreMocks.transaction.get.mockResolvedValue({ exists: () => true, id: poll.id, data: () => poll })
    await expect(repository.takeStarterPlace(poll.id, poll.slots[0].id, { ...voter, id: 'reserve' })).rejects.toThrow('Rimani in riserva')
    expect(firestoreMocks.transaction.update).not.toHaveBeenCalled()
    expect(firestoreMocks.transaction.set).not.toHaveBeenCalled()
  })

  it('riallinea il round fantasy nella stessa transazione quando cambia un titolare', async () => {
    const poll = futureRosterPoll()
    const round = futureFantasyRound()
    firestoreMocks.transaction.get.mockImplementation(async (reference: string) => {
      if (reference === `polls/${poll.id}`) {
        return { exists: () => true, id: poll.id, data: () => poll }
      }
      if (reference === `fantasyRounds/${round.id}`) {
        return { exists: () => true, id: round.id, data: () => round }
      }
      return { exists: () => false }
    })

    const updated = await repository.leaveSlot(poll.id, poll.slots[0].id, voter)

    expect(firestoreMocks.transaction.get).toHaveBeenCalledWith(`polls/${poll.id}`)
    expect(firestoreMocks.transaction.get).toHaveBeenCalledWith(`fantasyRounds/${round.id}`)
    const roundWrite = firestoreMocks.transaction.set.mock.calls.find(([reference]) => (
      reference === `fantasyRounds/${round.id}`
    ))
    expect(roundWrite?.[1]).toMatchObject({
      participantIds: ['ale', 'luca', 'teo', 'reserve'],
      status: 'open',
      updatedAt: updated.updatedAt,
    })
    expect(updated.slots[0].signups.find((signup) => signup.userId === 'reserve')).toMatchObject({
      role: 'starter',
    })

    const lastReadOrder = Math.max(...firestoreMocks.transaction.get.mock.invocationCallOrder)
    const firstWriteOrder = Math.min(
      ...firestoreMocks.transaction.update.mock.invocationCallOrder,
      ...firestoreMocks.transaction.set.mock.invocationCallOrder,
    )
    expect(lastReadOrder).toBeLessThan(firstWriteOrder)
  })

  it('non salva dati parziali se la lettura del round fantasy fallisce', async () => {
    const poll = futureRosterPoll()
    const round = futureFantasyRound()
    firestoreMocks.transaction.get.mockImplementation(async (reference: string) => {
      if (reference === `polls/${poll.id}`) {
        return { exists: () => true, id: poll.id, data: () => poll }
      }
      if (reference === `fantasyRounds/${round.id}`) {
        throw new Error('Round non disponibile')
      }
      return { exists: () => false }
    })

    await expect(repository.leaveSlot(poll.id, poll.slots[0].id, voter))
      .rejects.toThrow('Round non disponibile')
    expect(firestoreMocks.transaction.update).not.toHaveBeenCalled()
    expect(firestoreMocks.transaction.set).not.toHaveBeenCalled()
  })

  it('salva la formazione fantasy leggendo round e giocata nella stessa transazione', async () => {
    const locksAt = Date.now() + 60 * 60 * 1000
    const round: FantasyRound = {
      id: 'poll-1__slot-1',
      pollId: 'poll-1',
      pollTitle: 'Padel · 27 lug – 2 ago 2026',
      slotId: 'slot-1',
      slotStartsAt: '2026-07-27T18:30',
      slotEndsAt: locksAt + 90 * 60_000,
      locksAt,
      settlesAt: locksAt + 49.5 * 60 * 60_000,
      participantIds: ['ale', 'luca', 'teo', 'baru'],
      participants: ['ale', 'luca', 'teo', 'baru'].map((userId) => ({
        userId,
        displayName: userId.toUpperCase(),
      })),
      rosterKey: '["ale","luca","teo","baru"]',
      status: 'open',
      createdAt: 1,
      updatedAt: 1,
    }
    firestoreMocks.transaction.get.mockImplementation(async (reference: string) => (
      reference === 'fantasyRounds/poll-1__slot-1'
        ? { exists: () => true, id: round.id, data: () => round }
        : { exists: () => false }
    ))

    const saved = await repository.saveFantasyEntry(round.id, voter, {
      playerIds: ['ale', 'baru'],
      captainId: 'baru',
    })

    expect(firestoreMocks.transaction.get).toHaveBeenCalledWith(
      'fantasyRounds/poll-1__slot-1',
    )
    expect(firestoreMocks.transaction.get).toHaveBeenCalledWith(
      'fantasyRounds/poll-1__slot-1/entries/jury',
    )
    expect(firestoreMocks.transaction.set).toHaveBeenCalledWith(
      'fantasyRounds/poll-1__slot-1/entries/jury',
      saved,
    )
    expect(saved).toMatchObject({
      managerId: 'jury',
      playerIds: ['ale', 'baru'],
      captainId: 'baru',
      rosterKey: round.rosterKey,
    })
  })
})
