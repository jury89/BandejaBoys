import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, vi } from 'vitest'
import type {
  VenueId,
  FantasyEntry,
  FantasyRound,
  MatchFeedbackResponse,
  MatchFeedbackSummary,
  MatchReport,
  MemberProfile,
  PadelPoll,
} from '../types'
import type { NotificationDelivery } from '../lib/notificationHistory'
import { repository } from '../lib/repository'
import { slotElementId } from '../lib/slotNavigation'
import { Dashboard } from './Dashboard'
import { SLOT_ADMIN_USER_ID } from '../lib/admin'
import type { Tournament } from '../lib/tournamentTypes'

vi.mock('../InterfaceContext', () => ({ useInterfaceMode: () => 'nuova', clearInterfaceOverride: vi.fn() }))

const dashboardTestState = vi.hoisted(() => {
  const defaultDelivery = {
    id: 'delivery-1',
    eventId: 'event-1',
    kind: 'test',
    title: 'Attenzione fagianotto',
    body: 'Messaggio di prova.',
    userId: 'jury',
    subscriptionId: 'phone',
    sentAt: Date.UTC(2026, 6, 27, 8, 30),
  } satisfies NotificationDelivery
  return {
    userId: 'jury',
    polls: [] as PadelPoll[],
    preferredVenueIds: [] as VenueId[],
    members: [] as MemberProfile[],
    feedbackResponses: [] as MatchFeedbackResponse[],
    feedbackSummaries: [] as MatchFeedbackSummary[],
    reports: [] as MatchReport[],
    fantasyRounds: [] as FantasyRound[],
    fantasyEntries: [] as FantasyEntry[],
    deliveries: [defaultDelivery] as NotificationDelivery[],
    defaultDelivery,
    pollSubscriptionMode: 'success' as 'success' | 'stalled-once' | 'stalled',
    pollSubscriptionCalls: 0,
  }
})

vi.mock('../AuthContext', () => ({
  useAuth: () => ({
    user: {
      id: dashboardTestState.userId,
      displayName: 'Jury',
      email: 'jury@example.test',
      createdAt: 1,
      preferredVenueIds: dashboardTestState.preferredVenueIds,
    },
    signOut: vi.fn(),
    updateProfile: vi.fn(),
  }),
}))

vi.mock('../lib/firebase', () => ({ hasRemoteBackend: true }))

vi.mock('../lib/notifications', () => ({
  notificationStateLabel: () => 'Da attivare',
  usePushNotifications: () => ({
    state: 'prompt',
    busy: false,
    shouldPrompt: false,
    enable: vi.fn(),
    disable: vi.fn(),
    dismiss: vi.fn(),
  }),
}))

vi.mock('../lib/repository', () => ({
  repository: {
    subscribePolls: (listener: (polls: PadelPoll[]) => void) => {
      dashboardTestState.pollSubscriptionCalls += 1
      const shouldRespond = dashboardTestState.pollSubscriptionMode === 'success'
        || (
          dashboardTestState.pollSubscriptionMode === 'stalled-once'
          && dashboardTestState.pollSubscriptionCalls > 1
        )
      if (shouldRespond) listener(dashboardTestState.polls)
      return vi.fn()
    },
    subscribeMembers: (listener: (members: MemberProfile[]) => void) => {
      listener(dashboardTestState.members)
      return vi.fn()
    },
    subscribeMatchFeedbackResponses: (_userId: string, listener: (responses: MatchFeedbackResponse[]) => void) => {
      listener(dashboardTestState.feedbackResponses)
      return vi.fn()
    },
    subscribeMatchFeedbackSummaries: (listener: (summaries: MatchFeedbackSummary[]) => void) => {
      listener(dashboardTestState.feedbackSummaries)
      return vi.fn()
    },
    subscribeMatchReports: (_userId: string, listener: (reports: MatchReport[]) => void) => {
      listener(dashboardTestState.reports)
      return vi.fn()
    },
    subscribeAllMatchReports: (listener: (reports: MatchReport[]) => void) => {
      listener(dashboardTestState.reports)
      return vi.fn()
    },
    subscribeFeedbackRound: vi.fn(),
    dismissMatchFeedbackPrompt: vi.fn(),
    subscribeFantasyRounds: (listener: (rounds: FantasyRound[]) => void) => {
      listener(dashboardTestState.fantasyRounds)
      return vi.fn()
    },
    subscribeFantasyEntry: (
      roundId: string,
      managerId: string,
      listener: (entry: FantasyEntry | undefined) => void,
    ) => {
      listener(dashboardTestState.fantasyEntries.find((entry) => (
        entry.roundId === roundId && entry.managerId === managerId
      )))
      return vi.fn()
    },
    subscribeFantasyRoundEntries: (
      roundId: string,
      listener: (entries: FantasyEntry[]) => void,
    ) => {
      listener(dashboardTestState.fantasyEntries.filter((entry) => entry.roundId === roundId))
      return vi.fn()
    },
    subscribeNotificationDeliveries: (_userId: string, listener: (deliveries: NotificationDelivery[]) => void) => {
      listener(dashboardTestState.deliveries)
      return vi.fn()
    },
    markNotificationDeliveriesRead: vi.fn().mockResolvedValue(undefined),
    saveMatchReport: vi.fn(),
    saveFantasyEntry: vi.fn(),
    subscribeTournaments: (_userId: string, listener: (items: Tournament[]) => void) => {
      listener([])
      return vi.fn()
    },
  },
}))

describe('menu account', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.removeItem('bandeja-boys:seen-feedback')
    vi.mocked(repository.subscribeFeedbackRound).mockImplementation((id, listener) => {
      listener(dashboardTestState.fantasyRounds.find((round) => round.id === id)?.status)
      return vi.fn()
    })
    dashboardTestState.userId = 'jury'
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    dashboardTestState.polls = []
    dashboardTestState.preferredVenueIds = []
    dashboardTestState.members = []
    dashboardTestState.feedbackResponses = []
    dashboardTestState.feedbackSummaries = []
    dashboardTestState.reports = []
    dashboardTestState.fantasyRounds = []
    dashboardTestState.fantasyEntries = []
    dashboardTestState.deliveries = [dashboardTestState.defaultDelivery]
    dashboardTestState.pollSubscriptionMode = 'success'
    dashboardTestState.pollSubscriptionCalls = 0
    window.history.replaceState({}, '', '/')
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  const sharedPoll = (): PadelPoll => ({
    id: 'shared-poll', title: 'Padel', targetWeekStart: '2099-01-05', createdAt: 1, updatedAt: 1,
    createdBy: 'a', createdByName: 'A', status: 'open',
    slots: [
      { id: 'shared-slot', startsAt: '2099-01-05T19:30:00+01:00', durationMinutes: 90, venueId: 'sport-city-mantova', venue: '', signups: [] },
      { id: 'other-slot', startsAt: '2099-01-06T20:30:00+01:00', durationMinutes: 90, venueId: 'tennis-club-mantova', venue: '', signups: [] },
    ],
  })

  it.each([1280, 390])('apre solo lo slot condiviso anche fuori dai preferiti e senza iscrizione a %i px', (width) => {
    const previousWidth = window.innerWidth
    window.innerWidth = width
    dashboardTestState.preferredVenueIds = ['tennis-club-mantova']
    dashboardTestState.polls = [sharedPoll()]
    window.history.replaceState({}, '', '/#slot/shared-poll/shared-slot')
    render(<Dashboard />)
    expect(screen.getByRole('heading', { name: 'Slot condiviso' })).toBeInTheDocument()
    expect(document.querySelectorAll('.slot-card')).toHaveLength(1)
    expect(document.getElementById(slotElementId({ pollId: 'shared-poll', slotId: 'shared-slot' }))).toHaveTextContent('Sport City Mantova')
    expect(screen.getByRole('button', { name: 'Segnati come titolare' })).toBeEnabled()
    expect(window.location.hash).toBe('#slot/shared-poll/shared-slot')
    expect(dashboardTestState.preferredVenueIds).toEqual(['tennis-club-mantova'])
    window.innerWidth = previousWidth
  })

  it('segue link successivi e navigazione Indietro/Avanti con entrambi gli identificativi', async () => {
    const user = userEvent.setup()
    dashboardTestState.polls = [sharedPoll(), { ...sharedPoll(), id: 'another-poll' }]
    window.history.replaceState({}, '', '/#slot/shared-poll/shared-slot')
    render(<Dashboard />)
    act(() => {
      window.history.pushState({}, '', '/#slot/another-poll/other-slot')
      window.dispatchEvent(new HashChangeEvent('hashchange'))
    })
    expect(document.querySelectorAll('.slot-card')).toHaveLength(1)
    expect(document.getElementById(slotElementId({ pollId: 'another-poll', slotId: 'other-slot' }))).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Torna alla bacheca' }))
    expect(window.location.hash).toBe('')
    expect(screen.queryByRole('heading', { name: 'Slot condiviso' })).not.toBeInTheDocument()
    act(() => {
      window.history.replaceState({}, '', '/#slot/shared-poll/shared-slot')
      window.dispatchEvent(new PopStateEvent('popstate'))
    })
    expect(document.querySelectorAll('.slot-card')).toHaveLength(1)
    expect(document.getElementById(slotElementId({ pollId: 'shared-poll', slotId: 'shared-slot' }))).toBeInTheDocument()
  })

  it('mantiene consultabili e condivisibili gli slot passati e archiviati senza riaprire le adesioni', () => {
    const poll = sharedPoll()
    poll.status = 'closed'
    poll.slots[0].startsAt = '2020-01-05T19:30:00+01:00'
    dashboardTestState.polls = [poll]
    window.history.replaceState({}, '', '/#slot/shared-poll/shared-slot')
    render(<Dashboard />)
    expect(screen.getByText(/Slot archiviato/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Condividi slot' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Segnati come titolare' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Modifica lo slot' })).not.toBeInTheDocument()
  })

  function pendingPoll() {
    const pending = sharedPoll()
    pending.id = 'pending-feedback'
    pending.slots = [{ ...pending.slots[0],
      startsAt: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(), bookedAt: 1,
      signups: ['jury', 'a', 'b', 'c'].map((id, index) => ({ id, userId: id, displayName: id, joinedAt: index + 1 })),
    }]
    return pending
  }

  it.each([390, 1280])('salta definitivamente anche riaprendo da push su un altro dispositivo a %i px', async (width) => {
    const previousWidth = window.innerWidth
    window.innerWidth = width
    try {
      dashboardTestState.polls = [pendingPoll()]
      vi.mocked(repository.dismissMatchFeedbackPrompt).mockImplementationOnce(async (prompt) => {
        const { id, pollId, slotId, reviewerId } = prompt
        const response = { id, pollId, slotId, reviewerId, status: 'dismissed' as const, closedAt: Date.now() }
        dashboardTestState.feedbackResponses = [response]
        return response
      })
      const first = render(<Dashboard />)
      await userEvent.setup().click(screen.getByRole('button', { name: 'Salta definitivamente' }))
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      expect(repository.dismissMatchFeedbackPrompt).toHaveBeenCalledOnce()
      first.unmount()
      localStorage.removeItem('bandeja-boys:seen-feedback')
      window.history.replaceState({}, '', '/?feedbackPoll=pending-feedback&feedbackSlot=shared-slot')
      render(<Dashboard />)
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    } finally {
      window.innerWidth = previousWidth
    }
  })

  it('non apre la scheda da una vecchia push prima della verifica o per un turno annullato', () => {
    dashboardTestState.polls = [pendingPoll()]
    window.history.replaceState({}, '', '/?feedbackPoll=pending-feedback&feedbackSlot=shared-slot')
    vi.mocked(repository.subscribeFeedbackRound).mockImplementationOnce(() => vi.fn())
    render(<Dashboard />)
    const [id, receive] = vi.mocked(repository.subscribeFeedbackRound).mock.calls[0]
    expect(id).toBe('pending-feedback__shared-slot')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    act(() => receive('void'))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(localStorage.getItem('bandeja-boys:seen-feedback')).toBeNull()
  })

  it('rimuove la scheda se il round viene annullato mentre è aperta', () => {
    dashboardTestState.polls = [pendingPoll()]
    render(<Dashboard />)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    act(() => vi.mocked(repository.subscribeFeedbackRound).mock.calls[0][1]('void'))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('salta il turno annullato e propone la partita successiva', () => {
    dashboardTestState.polls = [pendingPoll(), { ...pendingPoll(), id: 'second' }]
    vi.mocked(repository.subscribeFeedbackRound).mockImplementationOnce((_, listener) => {
      listener('void')
      return vi.fn()
    })
    render(<Dashboard />)
    expect(vi.mocked(repository.subscribeFeedbackRound).mock.calls.map(([id]) => id))
      .toEqual(['pending-feedback__shared-slot', 'second__shared-slot'])
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('propone una volta per giocatore anche dopo il riavvio senza risposta, salvo apertura esplicita', () => {
    dashboardTestState.polls = [pendingPoll()]
    const first = render(<Dashboard />)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    first.unmount()
    const second = render(<Dashboard />)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    second.unmount()
    window.history.replaceState({}, '', '/?feedbackPoll=pending-feedback&feedbackSlot=shared-slot')
    const explicit = render(<Dashboard />)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(window.location.search).toBe('')
    explicit.unmount()
    dashboardTestState.userId = 'a'
    render(<Dashboard />)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('mostra subito lo slot e rinvia i giudizi pendenti al ritorno in bacheca', async () => {
    const pending = pendingPoll()
    dashboardTestState.polls = [sharedPoll(), pending]
    window.history.replaceState({}, '', '/#slot/shared-poll/shared-slot')
    render(<Dashboard />)
    expect(screen.getByRole('heading', { name: 'Slot condiviso' })).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await userEvent.setup().click(screen.getByRole('button', { name: 'Torna alla bacheca' }))
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it.each([
    ['/#slot/missing/shared-slot', 'Questo slot non è più disponibile.'],
    ['/#slot/shared-poll/missing', 'Questo slot non è più disponibile.'],
    ['/#slot/%E0%A4/shared-slot', 'Il link dello slot non è valido.'],
  ])('gestisce il link non disponibile %s senza mostrare un altro slot', (url, heading) => {
    dashboardTestState.polls = [sharedPoll()]
    window.history.replaceState({}, '', url)
    render(<Dashboard />)
    expect(screen.getByRole('heading', { name: heading })).toBeInTheDocument()
    expect(document.querySelectorAll('.slot-card')).toHaveLength(0)
    expect(screen.getByRole('button', { name: 'Torna alla bacheca' })).toBeInTheDocument()
  })

  it('attende i dati e conserva il link durante il recupero di una connessione lenta', () => {
    vi.useFakeTimers()
    dashboardTestState.pollSubscriptionMode = 'stalled-once'
    dashboardTestState.polls = [sharedPoll()]
    window.history.replaceState({}, '', '/#slot/shared-poll/shared-slot')
    render(<Dashboard />)
    expect(screen.getByText('Apriamo lo slot…')).toBeInTheDocument()
    expect(screen.queryByText('Questo slot non è più disponibile.')).not.toBeInTheDocument()
    act(() => vi.advanceTimersByTime(6_100))
    expect(document.querySelectorAll('.slot-card')).toHaveLength(1)
    expect(window.location.hash).toBe('#slot/shared-poll/shared-slot')
  })

  it('mantiene Tornei nel menu admin e apre la pagina di creazione senza uscire dall’app', async () => {
    dashboardTestState.userId = SLOT_ADMIN_USER_ID
    const user = userEvent.setup()
    render(<Dashboard />)
    await user.click(screen.getByRole('button', { name: 'Apri menu account di Jury' }))
    await user.click(screen.getByRole('link', { name: /Tornei.*Crea e organizza/ }))
    expect(await screen.findByRole('heading', { name: 'I tornei del gruppo' })).toBeInTheDocument()
    expect(window.location.hash).toBe('#tornei')
    expect(screen.getByRole('button', { name: 'Crea torneo' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Torna alla bacheca' }))
    expect(screen.getByRole('heading', { name: /Ci vediamo in campo/ })).toBeInTheDocument()
  })

  it('mostra Tornei anche ai membri e permette di creare un torneo', async () => {
    const user = userEvent.setup()
    render(<Dashboard />)
    await user.click(screen.getByRole('button', { name: 'Apri menu account di Jury' }))
    await user.click(screen.getByRole('link', { name: /Tornei.*Crea e organizza/ }))
    expect(await screen.findByRole('heading', { name: 'I tornei del gruppo' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Crea torneo' })).toBeInTheDocument()
  })

  it('parte dai campi preferiti, permette più circoli o tutti e ripristina il filtro senza salvare il profilo', async () => {
    const user = userEvent.setup()
    dashboardTestState.preferredVenueIds = ['tennis-club-mantova']
    const venueIds: VenueId[] = ['oasi-boschetto', 'tennis-club-mantova', 'sport-city-mantova', 'time-to-padel']
    dashboardTestState.polls = [{ id: 'venues', title: 'Padel', targetWeekStart: '2030-09-09', createdAt: 1, updatedAt: 1, createdBy: 'jury', createdByName: 'Jury', status: 'open', slots: venueIds.map((venueId) => ({ id: venueId, venueId, startsAt: '2030-09-10T18:00:00+02:00', durationMinutes: 90, venue: '', signups: [] })) }]
    render(<Dashboard />)
    const cards = () => Array.from(document.querySelectorAll('.slot-card'))
    expect(cards()).toHaveLength(1)
    expect(cards()[0]).toHaveTextContent('Tennis Club Mantova')
    await user.click(screen.getByText('Scegli i campi'))
    await user.click(screen.getByRole('checkbox', { name: 'Sport City Mantova' }))
    expect(cards()).toHaveLength(2)
    await user.click(screen.getByRole('checkbox', { name: 'Time to Padel' }))
    expect(cards()).toHaveLength(3)
    await user.click(screen.getByRole('button', { name: 'Tutti i campi' }))
    expect(cards()).toHaveLength(4)
    await user.click(screen.getByRole('button', { name: 'Ripristina i preferiti' }))
    expect(cards()).toHaveLength(1)
    expect(dashboardTestState.preferredVenueIds).toEqual(['tennis-club-mantova'])
  })

  it('apre le pagine dei circoli con link diretto e cambia scheda tramite hash', () => {
    window.history.replaceState({}, '', '/#campi/tennis-club-mantova')
    render(<Dashboard />)
    expect(screen.getByRole('heading', { name: 'Tennis Club Mantova' })).toBeInTheDocument()
    expect(screen.getByText(/Tariffe estive 2026/)).toBeInTheDocument()
    act(() => { window.history.replaceState({}, '', '/#campi/sport-city-mantova'); window.dispatchEvent(new HashChangeEvent('hashchange')) })
    expect(screen.getByRole('heading', { name: 'Sport City Mantova' })).toBeInTheDocument()
    expect(screen.getByText(/Da 40 €/)).toBeInTheDocument()
    act(() => { window.history.replaceState({}, '', '/#campi/time-to-padel'); window.dispatchEvent(new HashChangeEvent('hashchange')) })
    expect(screen.getByRole('heading', { name: 'Time to Padel' })).toBeInTheDocument()
    expect(screen.getByText(/Via Premana, 26/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'AnyTimes Time to Padel' })).toHaveAttribute('href', 'https://timetopadel.anytimes.it/')
    expect(screen.getByText(/listino aggiornato non è pubblicato/)).toBeInTheDocument()
    expect(screen.queryByText(/Da 40 €/)).not.toBeInTheDocument()
    act(() => { window.history.replaceState({}, '', '/#campi/beach-stadium'); window.dispatchEvent(new HashChangeEvent('hashchange')) })
    expect(screen.getByRole('heading', { name: 'Beach Stadium' })).toBeInTheDocument()
    expect(screen.getByText(/Via Marco Biagi, 14/)).toBeInTheDocument()
    expect(screen.getByText(/Due campi da padel/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Wansport' })).toHaveAttribute('href', 'https://wansport.com/scarica-la-nuova-app/')
    expect(screen.queryByRole('link', { name: 'Insla' })).not.toBeInTheDocument()
    act(() => { window.history.replaceState({}, '', '/#campi/insla'); window.dispatchEvent(new HashChangeEvent('hashchange')) })
    expect(screen.getByRole('heading', { name: 'I nostri circoli' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Insla' })).not.toBeInTheDocument()
  })

  it('rende le quattro sezioni raggiungibili direttamente e conserva il filtro tornando in bacheca', async () => {
    const user = userEvent.setup()
    render(<Dashboard />)
    const navigation = screen.getByRole('navigation', { name: 'Navigazione principale' })
    expect(navigation.parentElement).toHaveClass('club-navigation-frame')
    expect(navigation.querySelectorAll('button')).toHaveLength(4)
    await user.click(screen.getByRole('button', { name: /Posti liberi/ }))
    await user.click(screen.getByRole('button', { name: 'Partite' }))
    expect(screen.getByRole('button', { name: 'Partite' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('navigation', { name: 'Quali partite' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Gli altri' }))
    expect(window.location.hash).toBe('#gli-altri-match')
    await user.click(screen.getByRole('button', { name: 'Bacheca' }))
    expect(window.location.hash).toBe('')
    expect(screen.getByRole('button', { name: /Posti liberi/ })).toHaveAttribute('aria-pressed', 'true')
  })

  it('su telefono mette Partite prima dei due selettori e ripristina la testata desktop al resize', async () => {
    const originalWidth = window.innerWidth
    const setWidth = (width: number) => {
      Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: width })
      window.dispatchEvent(new Event('resize'))
    }
    try {
      setWidth(390)
      window.history.replaceState({}, '', '/#i-miei-match')
      const user = userEvent.setup()
      render(<Dashboard />)
      const header = screen.getByRole('region', { name: 'Partite' })
      const matchFilter = screen.getByRole('navigation', { name: 'Quali partite' })
      const periodFilter = screen.getByRole('navigation', { name: 'Periodo delle tue partite' })
      expect(within(header).getByRole('heading', { name: 'Partite', level: 1 })).toBeInTheDocument()
      expect(header.compareDocumentPosition(matchFilter) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
      expect(matchFilter.compareDocumentPosition(periodFilter) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
      await user.click(within(matchFilter).getByRole('button', { name: 'Gli altri' }))
      expect(screen.getByRole('region', { name: 'Partite' })).toBeInTheDocument()
      expect(screen.queryByRole('navigation', { name: 'Periodo delle tue partite' })).not.toBeInTheDocument()
      act(() => setWidth(1280))
      expect(screen.queryByRole('region', { name: 'Partite' })).not.toBeInTheDocument()
      expect(screen.getByRole('heading', { name: 'Gli altri match' })).toBeInTheDocument()
      act(() => setWidth(390))
      await user.click(within(screen.getByRole('region', { name: 'Partite' })).getByRole('button', { name: 'Torna alla bacheca' }))
      expect(screen.getByRole('heading', { name: /Ci vediamo in campo/ })).toBeInTheDocument()
    } finally {
      act(() => setWidth(originalWidth))
    }
  })

  it('resta aperto al suo interno e si chiude con un clic esterno o con Escape', async () => {
    const user = userEvent.setup()
    render(<Dashboard />)

    const trigger = screen.getByRole('button', { name: 'Apri menu account di Jury' })
    await user.click(trigger)
    await user.click(screen.getByText('jury@example.test'))
    expect(screen.getByRole('button', { name: /Profilo/ })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Campi e costi.*Circoli/ }))
      .toHaveAttribute('href', '#campi')

    await user.click(screen.getByRole('heading', { name: /Ci vediamo in campo/ }))
    expect(screen.queryByRole('button', { name: /Profilo/ })).not.toBeInTheDocument()

    await user.click(trigger)
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('button', { name: /Profilo/ })).not.toBeInTheDocument()
  })

  it('aggiunge I miei match alla cronologia e torna alla bacheca con la navigazione indietro', async () => {
    const user = userEvent.setup()
    window.history.replaceState({}, '', '/')
    render(<Dashboard />)

    expect(document.querySelector('.pull-refresh')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Apri menu account di Jury' }))
    await user.click(screen.getByRole('button', { name: /I miei match/ }))

    expect(window.location.hash).toBe('#i-miei-match')
    expect(screen.getByRole('heading', { name: 'I miei match' })).toBeInTheDocument()
    expect(document.querySelector('.pull-refresh')).toBeInTheDocument()

    act(() => {
      window.history.replaceState({}, '', '/')
      window.dispatchEvent(new PopStateEvent('popstate'))
    })

    expect(screen.getByRole('heading', { name: /Ci vediamo in campo/ })).toBeInTheDocument()
  })

  it('apre le statistiche sul giocatore corrente e mantiene la route dedicata', async () => {
    const user = userEvent.setup()
    render(<Dashboard />)

    await user.click(screen.getByRole('button', { name: 'Apri menu account di Jury' }))
    await user.click(screen.getByRole('button', { name: 'Statistiche' }))

    expect(window.location.hash).toBe('#statistiche/jury')
    expect(screen.getByRole('heading', { name: 'Jury' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Ancora nessuna partita' })).toBeInTheDocument()
  })

  it('apre Gli altri match e carica soltanto allora le medie aggregate del gruppo', async () => {
    dashboardTestState.members = [
      { id: 'ale', displayName: 'Ale', email: 'ale@example.test', createdAt: 1 },
      { id: 'baru', displayName: 'Baru', email: 'baru@example.test', createdAt: 1 },
      { id: 'luca', displayName: 'Luca', email: 'luca@example.test', createdAt: 1 },
      { id: 'teo', displayName: 'Teo', email: 'teo@example.test', createdAt: 1 },
    ]
    dashboardTestState.polls = [{
      id: 'poll-group',
      title: 'Vecchio titolo',
      targetWeekStart: '2020-07-27',
      createdBy: 'ale',
      createdByName: 'Ale',
      createdAt: 1,
      updatedAt: 1,
      status: 'closed',
      slots: [{
        id: 'slot-group',
        startsAt: '2020-07-29T16:00:00.000Z',
        durationMinutes: 90,
        venue: 'Oasi Boschetto',
        bookedAt: 1,
        signups: dashboardTestState.members.map((member, index) => ({
          id: `signup-${member.id}`,
          userId: member.id,
          displayName: member.displayName,
          joinedAt: index + 1,
        })),
      }],
    }]
    dashboardTestState.feedbackSummaries = [{
      id: 'poll-group__slot-group__ale',
      pollId: 'poll-group',
      slotId: 'slot-group',
      playerId: 'ale',
      scoreUnitsTotal: 30,
      ratingCount: 2,
      lastResponseId: 'response-2',
      updatedAt: 2,
    }]
    const user = userEvent.setup()
    render(<Dashboard />)

    await user.click(screen.getByRole('button', { name: 'Apri menu account di Jury' }))
    await user.click(screen.getByRole('button', { name: /Gli altri match/ }))

    expect(window.location.hash).toBe('#gli-altri-match')
    expect(screen.getByRole('heading', { name: 'Gli altri match' })).toBeInTheDocument()
    expect(screen.getByText('Padel · 27 lug – 2 ago 2020')).toBeInTheDocument()
    expect(screen.getByRole('listitem', {
      name: 'Ale: giudizio medio Pavone gonfiato, calcolato su 2 giudizi ricevuti',
    })).toBeInTheDocument()

    act(() => {
      window.history.replaceState({}, '', '/')
      window.dispatchEvent(new PopStateEvent('popstate'))
    })

    expect(screen.getByRole('heading', { name: /Ci vediamo in campo/ })).toBeInTheDocument()
  })

  it('apre FantaBandeja dal menu account e mantiene la route dedicata', async () => {
    const user = userEvent.setup()
    render(<Dashboard />)

    await user.click(screen.getByRole('button', { name: 'Apri menu account di Jury' }))
    await user.click(screen.getByRole('button', { name: /FantaBandeja/ }))

    expect(window.location.hash).toBe('#fantabandeja')
    expect(screen.getByRole('heading', { name: /FantaBandeja/i })).toBeInTheDocument()
    expect(screen.getByRole('heading', {
      name: 'Il prossimo round nasce con una partita prenotata.',
    })).toBeInTheDocument()
  })

  it('apre l’archivio dall’icona accanto al profilo e torna indietro', async () => {
    const user = userEvent.setup()
    window.history.replaceState({}, '', '/')
    render(<Dashboard />)

    await user.click(await screen.findByRole('button', {
      name: 'Apri le mie notifiche, 1 notifica non letta',
    }))

    expect(window.location.hash).toBe('#notifiche')
    expect(screen.getByRole('heading', { name: 'Le mie notifiche' })).toBeInTheDocument()
    expect(document.querySelector('.pull-refresh')).toBeInTheDocument()
    expect(screen.getByText('Attenzione fagianotto')).toBeInTheDocument()
    expect(screen.getByText('Messaggio di prova.')).toBeInTheDocument()
    await waitFor(() => {
      expect(repository.markNotificationDeliveriesRead).toHaveBeenCalledWith(['delivery-1'])
    })

    act(() => {
      window.history.replaceState({}, '', '/')
      window.dispatchEvent(new PopStateEvent('popstate'))
    })

    expect(screen.getByRole('heading', { name: /Ci vediamo in campo/ })).toBeInTheDocument()
  })

  it('segna come letta la notifica specifica quando l’app viene aperta dalla push', async () => {
    window.history.replaceState({}, '', '/?notificationEvent=event-1')
    render(<Dashboard />)

    await waitFor(() => {
      expect(repository.markNotificationDeliveriesRead).toHaveBeenCalledWith(['delivery-1'])
      expect(window.location.search).toBe('')
    })
  })

  it('non conta né riscrive gli avvisi già letti quando apre normalmente la bacheca', async () => {
    dashboardTestState.deliveries = [{
      ...dashboardTestState.defaultDelivery,
      readAt: Date.UTC(2026, 6, 27, 8, 35),
    }]
    render(<Dashboard />)

    expect(await screen.findByRole('button', {
      name: 'Apri le mie notifiche, 0 notifiche non lette',
    })).toBeInTheDocument()
    expect(repository.markNotificationDeliveriesRead).not.toHaveBeenCalled()
  })

  it('rinnova automaticamente il listener se il primo caricamento resta sospeso', async () => {
    vi.useFakeTimers()
    dashboardTestState.pollSubscriptionMode = 'stalled-once'

    render(<Dashboard />)
    expect(screen.getByText('Prepariamo il campo…')).toBeInTheDocument()
    expect(dashboardTestState.pollSubscriptionCalls).toBe(1)

    await act(async () => {
      await vi.advanceTimersByTimeAsync(6_000)
    })

    expect(dashboardTestState.pollSubscriptionCalls).toBe(2)
    expect(screen.queryByText('Prepariamo il campo…')).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Il campo aspetta voi.' })).toBeInTheDocument()
  })

  it('non lascia lo spinner infinito se Firestore non risponde', async () => {
    vi.useFakeTimers()
    dashboardTestState.pollSubscriptionMode = 'stalled'

    render(<Dashboard />)

    for (let attempt = 0; attempt < 3; attempt += 1) {
      await act(async () => {
        await vi.advanceTimersByTimeAsync(6_000)
      })
    }

    expect(dashboardTestState.pollSubscriptionCalls).toBe(3)
    expect(screen.queryByText('Prepariamo il campo…')).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Aggiorniamo il tabellone.' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Riprova ora' })).toBeInTheDocument()
  })

  it('rinnova silenziosamente i listener quando la PWA torna visibile', () => {
    render(<Dashboard />)
    expect(dashboardTestState.pollSubscriptionCalls).toBe(1)

    act(() => {
      document.dispatchEvent(new Event('visibilitychange'))
    })

    expect(dashboardTestState.pollSubscriptionCalls).toBe(2)
    expect(screen.queryByText('Prepariamo il campo…')).not.toBeInTheDocument()
  })

  it('apre dalla lista match lo slot corretto e ripete lo scroll dopo il ripristino di Safari', async () => {
    dashboardTestState.polls = [{
      id: 'poll-future',
      title: 'Padel futuro',
      targetWeekStart: '2099-01-05',
      createdBy: 'jury',
      createdByName: 'Jury',
      createdAt: 1,
      updatedAt: 1,
      status: 'open',
      slots: [{
        id: 'slot-future',
        startsAt: '2099-01-05T19:30',
        durationMinutes: 90,
        venue: '',
        signups: [
          { id: 'signup-jury', userId: 'jury', displayName: 'Jury', joinedAt: 1, role: 'starter' },
          { id: 'signup-a', userId: 'a', displayName: 'A', joinedAt: 2, role: 'starter' },
          { id: 'signup-b', userId: 'b', displayName: 'B', joinedAt: 3, role: 'starter' },
          { id: 'signup-c', userId: 'c', displayName: 'C', joinedAt: 4, role: 'starter' },
        ],
      }],
    }]
    const scrollIntoView = vi.fn()
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
      configurable: true,
      value: scrollIntoView,
    })
    const user = userEvent.setup()
    window.history.replaceState({}, '', '/')
    render(<Dashboard />)

    await user.selectOptions(screen.getByLabelText('Filtra per prenotazione'), 'booked')
    expect(screen.queryByText('Padel futuro')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Apri menu account di Jury' }))
    await user.click(screen.getByRole('button', { name: /I miei match/ }))
    await user.click(screen.getByRole('button', {
      name: /Apri Padel · 5 gen – 11 gen 2099.*nella bacheca/,
    }))

    act(() => {
      window.history.replaceState({}, '', '/')
      window.dispatchEvent(new PopStateEvent('popstate'))
    })

    const target = document.getElementById(slotElementId({
      pollId: 'poll-future',
      slotId: 'slot-future',
    }))
    expect(target).toBeInTheDocument()
    await waitFor(() => {
      expect(scrollIntoView).toHaveBeenCalledTimes(3)
      expect(scrollIntoView).toHaveBeenLastCalledWith({ behavior: 'smooth', block: 'start' })
      expect(target).toHaveClass('slot-card--highlighted')
    }, { timeout: 1_500 })
  })

  it('usa i nomi profilo correnti e il titolo settimanale nel referto', async () => {
    dashboardTestState.members = [
      { id: 'jury', displayName: 'Jury', email: 'jury@example.test', createdAt: 1 },
      { id: 'luigi', displayName: 'Luigi', email: 'luigi@example.test', createdAt: 1 },
      { id: 'alex', displayName: 'Alex', email: 'alex@example.test', createdAt: 1 },
      { id: 'brescio', displayName: 'Brescio', email: 'brescio@example.test', createdAt: 1 },
    ]
    dashboardTestState.polls = [{
      id: 'poll-past',
      title: 'Padel · prossima settimana',
      targetWeekStart: '2020-07-27',
      createdBy: 'jury',
      createdByName: 'jurydambros',
      createdAt: 1,
      updatedAt: 1,
      status: 'closed',
      slots: [{
        id: 'slot-past',
        startsAt: '2020-07-29T16:00:00.000Z',
        durationMinutes: 90,
        venue: 'Oasi Boschetto',
        bookedAt: 1,
        signups: [
          { id: 'signup-jury', userId: 'jury', displayName: 'jurydambros', joinedAt: 1 },
          { id: 'signup-luigi', userId: 'luigi', displayName: 'larduini03', joinedAt: 2 },
          { id: 'signup-alex', userId: 'alex', displayName: 'Alex', joinedAt: 3 },
          { id: 'signup-brescio', userId: 'brescio', displayName: 'EviNinja', joinedAt: 4 },
        ],
      }],
    }]
    const user = userEvent.setup()
    render(<Dashboard />)

    await user.click(screen.getByRole('button', { name: 'Apri menu account di Jury' }))
    await user.click(screen.getByRole('button', { name: /I miei match/ }))

    await user.click(screen.getByRole('button', { name: /Giocate/ }))
    expect(screen.getByText('Padel · 27 lug – 2 ago 2020')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Aggiungi il referto/ }))

    expect(screen.getByRole('option', {
      name: 'Jury + Luigi — Alex + Brescio',
    })).toBeInTheDocument()
    expect(screen.queryByText(/jurydambros|larduini03|EviNinja/)).not.toBeInTheDocument()
  }, 30_000)

  it('apre direttamente il referto indicato dal deep link per un titolare', async () => {
    dashboardTestState.members = [
      { id: 'jury', displayName: 'Jury', email: 'jury@example.test', createdAt: 1 },
      { id: 'luigi', displayName: 'Luigi', email: 'luigi@example.test', createdAt: 1 },
      { id: 'alex', displayName: 'Alex', email: 'alex@example.test', createdAt: 1 },
      { id: 'brescio', displayName: 'Brescio', email: 'brescio@example.test', createdAt: 1 },
    ]
    dashboardTestState.polls = [{
      id: 'poll-deep-link',
      title: 'Padel · prossima settimana',
      targetWeekStart: '2020-07-27',
      createdBy: 'jury',
      createdByName: 'Jury',
      createdAt: 1,
      updatedAt: 1,
      status: 'closed',
      slots: [{
        id: 'slot-deep-link',
        startsAt: '2020-07-29T16:00:00.000Z',
        durationMinutes: 90,
        venue: 'Oasi Boschetto',
        bookedAt: 1,
        signups: dashboardTestState.members.map((member, index) => ({
          id: `signup-${member.id}`,
          userId: member.id,
          displayName: member.displayName,
          joinedAt: index + 1,
        })),
      }],
    }]
    window.history.replaceState(
      {},
      '',
      '/?reportPoll=poll-deep-link&reportSlot=slot-deep-link#i-miei-match',
    )

    render(<Dashboard />)

    expect(await screen.findByRole('heading', { name: 'Com’è finita?' }))
      .toBeInTheDocument()
    expect(window.location.search).toBe('')
    expect(window.location.hash).toBe('#i-miei-match')
  }, 30_000)
})
