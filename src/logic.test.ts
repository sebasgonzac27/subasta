import { describe, expect, it } from 'vitest'
import { demoState } from './demo'
import { apply, balance, billsFor, groupPrizes, initialState, matchParticipants, parseBackup, prizesOf, repeatedNames, summary, toCsv, topBill, startingPack, surplusPrizes, type Action, type State } from './logic'

let now = 1000
const run = (s: State, ...actions: Action[]) => actions.reduce((acc, a) => apply(acc, a, now), s)
const prize = (id: string) => ({ type: 'savePrize', prize: { id, name: id } }) as Action
const started = (...extra: Action[]) =>
  run(initialState(), { type: 'generate', count: 3 }, prize('a'), prize('b'), prize('c'), ...extra, { type: 'status', status: 'running' })
const open = (s: State, prizeId: string) => run(s, { type: 'prepare', prizeId }, { type: 'open' })
const award = (s: State) => run(s, { type: 'award', roundId: s.rounds.at(-1)!.id })
const bid = (s: State, n: number, amount: number) => run(s, { type: 'bid', n, amount })

describe('rules', () => {
  it('starting pack adds up to the initial balance', () => {
    expect(startingPack(200000)).toEqual([[2000, 5], [5000, 2], [10000, 1], [20000, 1], [50000, 1], [100000, 1]])
    expect(startingPack(300000)).toEqual([[100000, 3]])
    expect(startingPack(57000)).toEqual([[2000, 1], [5000, 1], [50000, 1]])
    expect(startingPack(200500)).toEqual([])
  })

  it('validates minimum, increments and balance', () => {
    let s = open(started(), 'a')
    expect(() => bid(s, 1, 1000)).toThrow('al menos')
    s = bid(s, 1, 2000)
    expect(() => bid(s, 2, 2000)).toThrow('solo se puede subir')
    expect(() => bid(s, 2, 5000)).toThrow('solo se puede subir')
    expect(bid(s, 2, 12000).rounds[0].bids).toHaveLength(2)
    expect(() => bid(open(started(), 'a'), 1, 202000)).toThrow('solo dispone de $200.000')
  })

  it('charges only on award, once, and blocks a delivered prize', () => {
    const bidding = bid(open(started(), 'a'), 1, 50000)
    expect(balance(bidding, 1)).toBe(200000)
    const s = award(bidding)
    expect(balance(s, 1)).toBe(150000)
    expect(() => award(s)).toThrow('ya fue adjudicada')
    expect(() => run(s, { type: 'prepare', prizeId: 'a' })).toThrow('ya fue entregado')
  })

  it('enforces the prize limit', () => {
    let s = started()
    for (const id of ['a', 'b']) s = award(bid(open(s, id), 1, 2000))
    expect(() => bid(open(s, 'c'), 1, 2000)).toThrow('límite')
  })

  it('cannot award without bids, and cancelling charges nothing', () => {
    const s = open(started(), 'a')
    expect(() => award(s)).toThrow('sin una oferta')
    const cancelled = run(bid(s, 1, 2000), { type: 'cancelRound' })
    expect(balance(cancelled, 1)).toBe(200000)
  })

  it('undoing an award returns money and prize, and keeps a record', () => {
    const s = run(award(bid(open(started(), 'a'), 1, 20000)), { type: 'undo' })
    expect(balance(s, 1)).toBe(200000)
    expect(prizesOf(s, 1)).toHaveLength(0)
    expect(s.rounds[0].status).toBe('open')
    expect(s.log.at(-1)!.type).toBe('correction')
    expect(s.log.find((e) => e.type === 'award')!.reverted).toBe(true)
  })

  it('undoing the last award of a finished auction puts it back in progress', () => {
    const s = run(award(bid(open(started(), 'a'), 1, 2000)), { type: 'status', status: 'finished' }, { type: 'undo' })
    expect(s.rounds[0].status).toBe('open')
    expect(s.status).toBe('running')
  })

  it('each bid restarts the countdown, and bids close when it runs out', () => {
    now = 1000
    let s = run(open(started(), 'a'), { type: 'timer', op: 'start', seconds: 15 })
    now = 11000
    s = bid(s, 1, 2000)
    expect(s.rounds[0].timer!.endsAt).toBe(26000)
    now = 26000
    expect(() => bid(s, 2, 4000)).toThrow('El tiempo terminó')
    now = 1000
  })

  it('a bid during the last call leaves at least 10 seconds to answer', () => {
    now = 1000
    const s = bid(run(open(started(), 'a'), { type: 'timer', op: 'start', seconds: 3 }), 1, 2000)
    expect(s.rounds[0].timer!.endsAt).toBe(11000)
  })

  it('lets a late guest join and bid in the open round', () => {
    const s = run(open(started(), 'a'), { type: 'saveParticipant', name: 'Luis' })
    const late = s.participants.find((p) => p.name === 'Luis')!
    expect(balance(s, late.n)).toBe(200000)
    expect(bid(s, late.n, 2000).rounds[0].bids).toHaveLength(1)
  })

  it('rejects rules that would make every bid fail', () => {
    const save = (patch: object) => () => run(initialState(), { type: 'settings', patch: { rules: { ...initialState().rules, ...patch } } })
    expect(save({ minBid: 2500 })).toThrow('múltiplos de $1.000')
    expect(save({ increments: [2000, 500] })).toThrow('múltiplos de $1.000')
    expect(save({ minBid: 201000 })).toThrow('saldo inicial')
    expect(save({ minBid: 200000, increments: [1000] })).not.toThrow()
  })

  it('the leader cannot outbid themselves', () => {
    const s = bid(open(started(), 'a'), 1, 2000)
    expect(() => bid(s, 1, 4000)).toThrow('ya va ganando')
    expect(bid(bid(s, 2, 4000), 1, 6000).rounds[0].bids).toHaveLength(3)
  })

  it('adds by name, rejects repeated names, renames after the start', () => {
    const s = run(initialState(), { type: 'saveParticipant', name: 'Ana' })
    expect(() => run(s, { type: 'saveParticipant', name: ' ana ' })).toThrow('Ya existe')
    const live = run(started(), { type: 'saveParticipant', n: 1, name: 'Ana' })
    expect(live.participants[0].name).toBe('Ana')
  })

  it('matches by name: exact first, accents ignored', () => {
    const list = [{ n: 1, name: 'Ana María' }, { n: 2, name: 'Ana' }, { n: 3, name: 'Andrés' }]
    expect(matchParticipants(list, 'ana').map((p) => p.n)).toEqual([2])
    expect(matchParticipants(list, 'andres').map((p) => p.n)).toEqual([3])
    expect(matchParticipants(list, 'an')).toHaveLength(3)
  })

  it('prefers the exact name even when typed without accents', () => {
    const list = [{ n: 1, name: 'José' }, { n: 2, name: 'José Luis' }, { n: 3, name: 'Jose' }]
    expect(matchParticipants(list.slice(0, 2), 'jose').map((p) => p.n)).toEqual([1])
    expect(matchParticipants(list, 'jose').map((p) => p.n)).toEqual([3])
  })

  it('reports names repeated in auctions saved before names had to be unique', () => {
    expect(repeatedNames([{ n: 1, name: 'Ana' }, { n: 2, name: 'ana' }, { n: 3, name: 'Luis' }])).toEqual(['ana'])
  })

  it('does not reuse an id that still has history', () => {
    let s = run(initialState(), { type: 'saveParticipant', name: 'Ana' })
    s = { ...s, log: [{ id: 1, at: 0, type: 'info', text: 'x', n: 1 }] }
    s = run(s, { type: 'removeParticipant', n: 1 }, { type: 'saveParticipant', name: 'Luis' })
    expect(s.participants[0].n).toBe(2)
  })

  it('counts the prizes nobody will have room to win', () => {
    const s = run(initialState(), { type: 'generate', count: 1 }, prize('a'), prize('b'))
    expect(surplusPrizes(s)).toBe(0)
    expect(surplusPrizes(run(s, prize('c')))).toBe(1)
  })

  it('rules are locked once the auction starts', () => {
    expect(() => run(started(), { type: 'settings', patch: { rules: initialState().rules } })).toThrow('antes de iniciar')
  })
})

describe('a whole night', () => {
  it('runs from registration to the last prize with consistent balances', () => {
    let s = demoState()
    let turn = 1
    while (summary(s).pending.length) {
      s = open(s, summary(s).pending[0].id)
      while (balance(s, turn) < 2000 || prizesOf(s, turn).length >= 2) turn = (turn % 30) + 1
      s = award(bid(s, turn, 2000))
      turn = (turn % 30) + 1
    }
    const total = s.participants.reduce((t, p) => t + balance(s, p.n), 0)
    expect(total).toBe(30 * 200000 - summary(s).spent)
    expect(summary(s).delivered).toHaveLength(12)
    expect(s.participants.every((p) => balance(s, p.n) >= 0 && prizesOf(s, p.n).length <= 2)).toBe(true)
    expect(s.log.filter((e) => e.type === 'award' && !e.reverted)).toHaveLength(12)
  })

  it('splits amounts into bills and escapes formulas in CSV', () => {
    expect(billsFor(47000).reduce((a, b) => a + b, 0)).toBe(47000)
    expect(billsFor(1000)).toEqual([])
    const s = run(initialState(), { type: 'saveParticipant', name: '=1+1' })
    expect(toCsv(s)).toContain(`"'=1+1"`)
  })
})

describe('optional dynamics', () => {
  const dynamics = { double: true, recovery: false, exchange: true }

  it('are off by default', () => {
    expect(() => run(started(), { type: 'prepare', prizeId: 'a', extraPrizeId: 'b' })).toThrow('desactivada')
  })

  it('double prize awards both for one bid and counts two towards the limit', () => {
    let s = started({ type: 'settings', patch: { dynamics } })
    s = award(bid(run(s, { type: 'prepare', prizeId: 'a', extraPrizeId: 'b' }, { type: 'open' }), 1, 10000))
    expect(prizesOf(s, 1)).toHaveLength(2)
    expect(balance(s, 1)).toBe(190000)
    expect(() => bid(open(s, 'c'), 1, 2000)).toThrow('límite')
  })

  it('exchange swaps prizes without moving money, and can be undone', () => {
    let s = started({ type: 'settings', patch: { dynamics } })
    s = award(bid(open(s, 'a'), 1, 2000))
    s = award(bid(open(s, 'b'), 2, 4000))
    const traded = run(s, { type: 'trade', a: 'a', b: 'b' })
    expect(prizesOf(traded, 1)[0].id).toBe('b')
    expect(balance(traded, 1)).toBe(balance(s, 1))
    expect(prizesOf(run(traded, { type: 'undo' }), 1)[0].id).toBe('a')
  })
})

it('creates one prize per unit and groups them by name', () => {
  const s = run(initialState(), { type: 'savePrize', prize: { id: 'k', name: 'Llavero' }, quantity: 3 }, prize(' llavero '))
  expect(new Set(s.prizes.map((p) => p.id)).size).toBe(4)
  expect(groupPrizes(s.prizes).map((g) => [g.prize.id, g.count])).toEqual([['k', 4]])
})

it('never repeats a prize id when a deleted unit is saved again', () => {
  const save = { type: 'savePrize', prize: { id: 'k', name: 'Llavero' }, quantity: 3 } as Action
  const s = run(initialState(), save, { type: 'removePrize', id: 'k' }, save)
  expect(s.prizes).toHaveLength(5)
  expect(new Set(s.prizes.map((p) => p.id)).size).toBe(5)
})

it('rejects an invalid quantity', () => {
  for (const quantity of [0, 1.5, 51, NaN])
    expect(() => run(initialState(), { type: 'savePrize', prize: { id: 'k', name: 'x' }, quantity })).toThrow('cantidad')
})

it('colors the projection by the largest bill that fits', () => {
  expect([500, 2000, 49000, 50000, 170000].map(topBill)).toEqual([2000, 2000, 20000, 50000, 100000])
})

describe('backup', () => {
  it('restores a saved auction, with its countdown stopped', () => {
    const s = run(bid(open(started(), 'a'), 1, 2000), { type: 'timer', op: 'start', seconds: 15 })
    const restored = parseBackup(JSON.stringify(s))
    expect(restored.rounds[0].timer).toEqual({ duration: 15, remaining: 15000 })
    expect({ ...restored, rounds: [], undo: [] }).toEqual({ ...s, rounds: [], undo: [] })
    expect(run(restored, { type: 'undo' }, { type: 'undo' }).rounds[0].status).toBe('preparing')
  })

  it('undoing after a reload keeps undelivered prizes pending', () => {
    const reloaded = JSON.parse(JSON.stringify(open(started(), 'a'))) as State
    expect(summary(run(reloaded, { type: 'undo' })).pending).toHaveLength(3)
  })

  it('rejects files that are not a usable backup', () => {
    const s = open(started(), 'a')
    const broken = [{}, null, { participants: [], rounds: [{}] }, { ...s, prizes: [] }, { ...s, rules: {} }, { ...s, status: 'x' }, { ...s, participants: [{ n: 1 }] }]
    for (const text of ['not json', ...broken.map((b) => JSON.stringify(b))])
      expect(() => parseBackup(text), text).toThrow('no es un respaldo')
  })
})
