import { apply, initialState, type Action, type State } from './logic'

const PRIZES = [
  'Caja de chocolates',
  'Ancheta navideña',
  'Mug navideño',
  'Bolsa de dulces',
  'Regalo sorpresa',
  'Kit de chocolate',
  'Galletas caseras',
  'Juego de mesa',
  'Cobija navideña',
  'Vela decorativa',
  'Turrones y colaciones',
  'Ancheta especial',
]

export function demoState(now = Date.now()): State {
  let s = initialState()
  const run = (a: Action) => (s = apply(s, a, now))
  run({ type: 'generate', count: 30 })
  PRIZES.forEach((name, i) =>
    run({ type: 'savePrize', prize: { id: `demo-${i}`, name } }))
  run({ type: 'status', status: 'running' })
  const play = (i: number, bids: [number, number][]) => {
    run({ type: 'prepare', prizeId: `demo-${i}` })
    run({ type: 'open' })
    bids.forEach(([n, amount]) => run({ type: 'bid', n, amount }))
    run(bids.length ? { type: 'award', roundId: s.rounds[s.rounds.length - 1].id } : { type: 'cancelRound' })
  }
  play(0, [[3, 2000], [8, 7000], [3, 17000]])
  play(2, [[12, 5000], [21, 10000]])
  play(3, [])
  play(6, [[8, 10000], [15, 20000], [8, 22000], [30, 32000]])
  return { ...s, demo: true, undo: [] }
}
