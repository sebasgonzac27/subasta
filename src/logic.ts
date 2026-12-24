// Business rules. Pure: no DOM, no storage. `apply` returns a new state or throws a message for the organizer.

export const BILLS = [2000, 5000, 10000, 20000, 50000, 100000]
const STARTING_PACK: [number, number][] = [[2000, 5], [5000, 2], [10000, 1], [20000, 1], [50000, 1], [100000, 1]]
export const DURATIONS = [3, 10, 15, 30]

export type Participant = { n: number; name: string }
export type Prize = {
  id: string; name: string
  ownerId?: number; noBids?: boolean
}
export type Bid = { n: number; amount: number; at: number }
export type Timer = { duration: number; endsAt?: number; remaining?: number }
export type Round = {
  id: string; number: number; prizeId: string; extraPrizeId?: string
  status: 'preparing' | 'open' | 'awarded' | 'cancelled'
  bids: Bid[]; timer?: Timer
  winner?: number; amount?: number; closedAt?: number
}
export type LogType = 'bid' | 'award' | 'cancel' | 'correction' | 'movement' | 'info'
export type LogEntry = { id: number; at: number; type: LogType; text: string; n?: number; reverted?: boolean }
export type Rules = { initialBalance: number; minBid: number; increments: number[]; maxPrizes: number }
export type Dynamics = { double: boolean; recovery: boolean; exchange: boolean }
type Snapshot = {
  owners: Record<string, [number | undefined, boolean | undefined]>
  rounds: Round[]; logId: number; label: string
}
export type State = {
  eventName: string; demo: boolean; sound: boolean
  status: 'setup' | 'running' | 'paused' | 'finished'
  rules: Rules; dynamics: Dynamics
  participants: Participant[]; prizes: Prize[]; rounds: Round[]
  log: LogEntry[]; undo: Snapshot[]; seq: number
}

export type Action =
  | { type: 'generate'; count: number }
  | { type: 'saveParticipant'; name: string; n?: number }
  | { type: 'removeParticipant'; n: number }
  | { type: 'savePrize'; prize: Prize; quantity?: number }
  | { type: 'removePrize'; id: string }
  | { type: 'settings'; patch: Partial<Pick<State, 'eventName' | 'sound' | 'dynamics' | 'rules'>> }
  | { type: 'status'; status: State['status'] }
  | { type: 'prepare'; prizeId: string; extraPrizeId?: string }
  | { type: 'open' }
  | { type: 'bid'; n: number; amount: number }
  | { type: 'timer'; op: 'start' | 'pause' | 'resume' | 'reset' | 'cancel'; seconds?: number }
  | { type: 'award'; roundId: string }
  | { type: 'cancelRound' }
  | { type: 'trade'; a: string; b: string }
  | { type: 'undo' }

export const initialState = (): State => ({
  eventName: 'Gran Subasta de la Novena', demo: false, sound: true, status: 'setup',
  rules: { initialBalance: 200000, minBid: 2000, increments: [2000, 5000, 10000], maxPrizes: 2 },
  dynamics: { double: false, recovery: false, exchange: false },
  participants: [], prizes: [], rounds: [], log: [], undo: [], seq: 0,
})

export const money = (v: number) => '$' + v.toLocaleString('es-CO')
export const pad = (n: number) => String(n).padStart(2, '0')

export const lastRound = (s: State): Round | undefined => s.rounds[s.rounds.length - 1]
export const activeRound = (s: State) => {
  const r = lastRound(s)
  return r && (r.status === 'preparing' || r.status === 'open') ? r : undefined
}
export const nameOf = (s: State, n?: number) => s.participants.find((p) => p.n === n)?.name ?? ''

const plain = (text: string) => text.trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
/** An exact name wins over partial matches, so "Ana" does not collide with "Ana María". */
export function matchParticipants(list: Participant[], query: string): Participant[] {
  for (const same of [
    (p: Participant) => p.name.toLowerCase() === query.trim().toLowerCase(),
    (p: Participant) => plain(p.name) === plain(query),
  ]) {
    const exact = list.filter(same)
    if (exact.length) return exact
  }
  return list.filter((p) => plain(p.name).includes(plain(query)))
}
export const repeatedNames = (list: Participant[]) =>
  [...new Set(list.map((p) => p.name.toLowerCase()).filter((name, i, all) => all.indexOf(name) !== i))]
export const spent = (s: State, n: number) =>
  s.rounds.reduce((t, r) => (r.status === 'awarded' && r.winner === n ? t + r.amount! : t), 0)
export const balance = (s: State, n: number) => s.rules.initialBalance - spent(s, n)
export const prizesOf = (s: State, n: number) => s.prizes.filter((p) => p.ownerId === n)
export const pendingPrizes = (s: State) => s.prizes.filter((p) => p.ownerId === undefined)
/** Prizes left over even if everyone reaches the limit. */
export const surplusPrizes = (s: State) => Math.max(0, s.prizes.length - s.participants.length * s.rules.maxPrizes)
/** Identical prizes share a name; each group is represented by its first unit. */
export function groupPrizes(list: Prize[]): { prize: Prize; count: number }[] {
  const groups = new Map<string, { prize: Prize; count: number }>()
  for (const prize of list) {
    const key = prize.name.trim().toLowerCase()
    const group = groups.get(key)
    if (group) group.count++
    else groups.set(key, { prize, count: 1 })
  }
  return [...groups.values()]
}
export const timeLeft = (t: Timer, now: number) => Math.max(0, t.endsAt ? t.endsAt - now : (t.remaining ?? 0))
export const expired = (r: Round, now: number) => r.status === 'open' && !!r.timer && timeLeft(r.timer, now) === 0

/** The largest bill that fits in an amount; it decides the color of the projection. */
export const topBill = (amount: number) => BILLS.filter((b) => b <= amount).at(-1) ?? BILLS[0]

/** Splits an amount into the fewest bills; returns [] when it cannot be paid exactly. */
export function billsFor(amount: number): number[] {
  const best: (number[] | undefined)[] = [[]]
  for (let v = 1000; v <= amount; v += 1000) {
    for (const b of BILLS) {
      const rest = b <= v ? best[(v - b) / 1000] : undefined
      if (rest && (!best[v / 1000] || rest.length + 1 < best[v / 1000]!.length)) best[v / 1000] = [b, ...rest]
    }
  }
  return best[amount / 1000] ?? []
}

/** Bills each person starts with, as [value, quantity]; empty when no bills add up to the balance. */
export const startingPack = (amount: number): [number, number][] => {
  if (amount === 200000) return STARTING_PACK
  const bills = billsFor(amount)
  return BILLS.map((b): [number, number] => [b, bills.filter((v) => v === b).length]).filter(([, quantity]) => quantity)
}

export function checkBid(s: State, n: number, amount: number, now: number): string | undefined {
  const r = activeRound(s)
  if (s.status !== 'running') return 'La subasta no está en curso.'
  if (!r || r.status !== 'open') return 'No hay una ronda abierta para recibir ofertas.'
  if (expired(r, now)) return 'El tiempo terminó. Reinicia la cuenta regresiva para aceptar más ofertas.'
  if (!s.participants.some((p) => p.n === n)) return 'No existe ese participante.'
  if (!Number.isInteger(amount) || amount <= 0 || amount % 1000) return 'La oferta debe ser un múltiplo de $1.000.'
  const top = r.bids[r.bids.length - 1]
  if (top?.n === n) return `${nameOf(s, n)} ya va ganando.`
  const current = top?.amount
  if (current === undefined && amount < s.rules.minBid) return `La primera oferta debe ser de al menos ${money(s.rules.minBid)}.`
  if (current !== undefined && !s.rules.increments.includes(amount - current))
    return `Desde ${money(current)} solo se puede subir ${s.rules.increments.map(money).join(', ')}.`
  const wins = prizesOf(s, n).length
  if (wins >= s.rules.maxPrizes) return `${nameOf(s, n)} ya alcanzó el límite de ${s.rules.maxPrizes} premios.`
  if (r.extraPrizeId && wins + 2 > s.rules.maxPrizes)
    return `${nameOf(s, n)} superaría el límite de premios con un premio doble.`
  if (amount > balance(s, n))
    return `${nameOf(s, n)} solo dispone de ${money(balance(s, n))} y no puede realizar una oferta de ${money(amount)}.`
}

const fail = (message: string): never => {
  throw new Error(message)
}

export function apply(state: State, action: Action, now = Date.now()): State {
  if (action.type === 'undo') return undo(state, now)
  const s: State = structuredClone({ ...state, undo: [] })
  s.undo = state.undo

  const log = (type: LogType, text: string, n?: number) => {
    s.log.push({ id: ++s.seq, at: now, type, text, n })
  }
  const remember = (label: string) => {
    s.undo = [...state.undo, {
      owners: Object.fromEntries(state.prizes.map((p) => [p.id, [p.ownerId, p.noBids]])),
      rounds: state.rounds, logId: state.seq, label,
    } satisfies Snapshot].slice(-100)
  }
  const person = (n: number) => s.participants.find((p) => p.n === n) ?? fail('No existe ese participante.')
  const prize = (id: string) => s.prizes.find((p) => p.id === id) ?? fail('El premio no existe.')
  const inSetup = () => { if (s.status !== 'setup') fail('Solo se puede cambiar antes de iniciar la subasta.') }
  const running = () => { if (s.status !== 'running') fail('La subasta no está en curso.') }
  const round = () => activeRound(s) ?? fail('No hay una ronda activa.')
  const openRound = () => {
    const r = round()
    return r.status === 'open' ? r : fail('Primero abre la subasta.')
  }
  const names = (r: Round) => [r.prizeId, r.extraPrizeId].filter(Boolean).map((id) => prize(id!).name).join(' + ')

  switch (action.type) {
    case 'generate': {
      inSetup()
      for (let n = 1; n <= action.count; n++)
        if (!s.participants.some((p) => p.n === n)) s.participants.push({ n, name: `Participante ${pad(n)}` })
      s.participants.sort((a, b) => a.n - b.n)
      break
    }
    case 'saveParticipant': {
      if (action.n !== undefined) person(action.n)
      const name = action.name.trim()
      if (!name) fail('Escribe un nombre.')
      if (s.participants.some((p) => p.n !== action.n && p.name.toLowerCase() === name.toLowerCase()))
        fail(`Ya existe un participante llamado «${name}».`)
      // Past log entries keep their id, so a removed one is never handed out again.
      const n = action.n ?? 1 + Math.max(0, ...s.participants.map((p) => p.n), ...s.log.map((e) => e.n ?? 0))
      s.participants = [...s.participants.filter((p) => p.n !== n), { n, name }].sort((a, b) => a.n - b.n)
      break
    }
    case 'removeParticipant':
      inSetup()
      s.participants = s.participants.filter((p) => p.n !== action.n)
      break
    case 'savePrize': {
      if (!action.prize.name.trim()) fail('El premio necesita un nombre.')
      const i = s.prizes.findIndex((p) => p.id === action.prize.id)
      if (i < 0) {
        const quantity = action.quantity ?? 1
        if (!Number.isInteger(quantity) || quantity < 1 || quantity > 50) fail('La cantidad debe ser un número entre 1 y 50.')
        // A deleted first unit can be saved again while its siblings still exist.
        let id = action.prize.id
        for (let k = 1, suffix = 2; k <= quantity; k++) {
          s.prizes.push({ ...action.prize, id })
          while (s.prizes.some((p) => p.id === id)) id = `${action.prize.id}-${suffix++}`
        }
      }
      else s.prizes[i] = { ...action.prize, ownerId: s.prizes[i].ownerId, noBids: s.prizes[i].noBids }
      break
    }
    case 'removePrize':
      if (s.rounds.some((r) => r.prizeId === action.id || r.extraPrizeId === action.id))
        fail('No se puede eliminar: el premio ya aparece en el historial.')
      s.prizes = s.prizes.filter((p) => p.id !== action.id)
      break
    case 'settings': {
      const { rules } = action.patch
      if (rules) {
        inSetup()
        const positive = [rules.initialBalance, rules.minBid, rules.maxPrizes, ...rules.increments]
        if (!rules.increments.length || positive.some((v) => !Number.isInteger(v) || v <= 0))
          fail('Las reglas necesitan valores enteros positivos.')
        if ([rules.minBid, ...rules.increments].some((v) => v % 1000))
          fail('La oferta mínima y los incrementos deben ser múltiplos de $1.000.')
        if (rules.minBid > rules.initialBalance) fail('La oferta mínima no puede superar el saldo inicial.')
      }
      Object.assign(s, action.patch)
      break
    }
    case 'status': {
      if (action.status === 'running' && (!s.participants.length || !s.prizes.length))
        fail('Registra participantes y premios antes de iniciar.')
      if (action.status === 'finished' && activeRound(s)) fail('Adjudica o cancela la ronda activa antes de finalizar.')
      const r = activeRound(s)
      if (action.status === 'paused' && r?.timer?.endsAt)
        r.timer = { duration: r.timer.duration, remaining: timeLeft(r.timer, now) }
      s.status = action.status
      log('info', { setup: 'Vuelta a preparación', running: 'Subasta en curso', paused: 'Subasta en pausa', finished: 'Subasta finalizada' }[action.status])
      break
    }
    case 'prepare': {
      running()
      if (activeRound(s)) fail('Termina o cancela la ronda actual primero.')
      const ids = [action.prizeId, action.extraPrizeId].filter(Boolean) as string[]
      if (action.extraPrizeId) {
        if (!s.dynamics.double) fail('La dinámica de premio doble está desactivada.')
        if (action.extraPrizeId === action.prizeId) fail('Elige dos premios distintos.')
      }
      for (const id of ids) if (prize(id).ownerId !== undefined) fail('Ese premio ya fue entregado.')
      remember('preparar ronda')
      const number = s.rounds.length + 1
      s.rounds.push({ id: `r${now}-${number}`, number, prizeId: action.prizeId, extraPrizeId: action.extraPrizeId, status: 'preparing', bids: [] })
      log('info', `Ronda ${number}: preparando premio`)
      break
    }
    case 'open': {
      running()
      const r = round()
      if (r.status !== 'preparing') fail('La subasta ya está abierta.')
      remember('abrir subasta')
      r.status = 'open'
      log('info', `Ronda ${r.number}: subasta abierta`)
      break
    }
    case 'bid': {
      const error = checkBid(s, action.n, action.amount, now)
      if (error) fail(error)
      const r = openRound()
      remember(`oferta de ${nameOf(s, action.n)} por ${money(action.amount)}`)
      r.bids.push({ n: action.n, amount: action.amount, at: now })
      if (r.timer) {
        // A bid during the 3-second last call must still leave time to answer.
        const seconds = Math.max(10, r.timer.duration)
        r.timer = { duration: seconds, endsAt: now + seconds * 1000 }
      }
      log('bid', `Ronda ${r.number}: ${person(action.n).name} ofrece ${money(action.amount)}`, action.n)
      break
    }
    case 'timer': {
      running()
      const r = openRound()
      const t = r.timer
      if (action.op === 'cancel') r.timer = undefined
      else if (action.op === 'start') {
        const seconds = action.seconds ?? 10
        r.timer = { duration: seconds, endsAt: now + seconds * 1000 }
      } else if (!t) fail('No hay cuenta regresiva activa.')
      else if (action.op === 'pause') r.timer = { duration: t.duration, remaining: timeLeft(t, now) }
      else if (action.op === 'resume') r.timer = { duration: t.duration, endsAt: now + timeLeft(t, now) }
      else r.timer = { duration: t.duration, endsAt: now + t.duration * 1000 }
      break
    }
    case 'award': {
      running()
      const r = s.rounds.find((x) => x.id === action.roundId) ?? fail('La ronda no existe.')
      if (r.status === 'awarded') fail('Esta ronda ya fue adjudicada.')
      if (r.status !== 'open') fail('La ronda no está abierta.')
      const top = r.bids[r.bids.length - 1] ?? fail('No se puede adjudicar sin una oferta válida.')
      if (top.amount > balance(s, top.n)) fail('El saldo del ganador ya no alcanza.')
      remember(`adjudicación de la ronda ${r.number}`)
      Object.assign(r, { status: 'awarded', winner: top.n, amount: top.amount, closedAt: now, timer: undefined })
      for (const id of [r.prizeId, r.extraPrizeId]) if (id) Object.assign(prize(id), { ownerId: top.n, noBids: false })
      log('award', `Ronda ${r.number}: ${names(r)} para ${person(top.n).name} por ${money(top.amount)}`, top.n)
      log('movement', `${person(top.n).name}: -${money(top.amount)} (ronda ${r.number})`, top.n)
      break
    }
    case 'cancelRound': {
      const r = round()
      remember(`cancelación de la ronda ${r.number}`)
      Object.assign(r, { status: 'cancelled', closedAt: now, timer: undefined })
      if (!r.bids.length)
        for (const id of [r.prizeId, r.extraPrizeId]) if (id) prize(id).noBids = true
      log('cancel', `Ronda ${r.number} cancelada (${names(r)})`)
      break
    }
    case 'trade': {
      if (!s.dynamics.exchange) fail('La dinámica de intercambio está desactivada.')
      const a = prize(action.a)
      const b = prize(action.b)
      if (a.ownerId === undefined || b.ownerId === undefined || a.ownerId === b.ownerId)
        fail('Elige dos premios entregados a personas distintas.')
      remember('intercambio de premios')
      ;[a.ownerId, b.ownerId] = [b.ownerId, a.ownerId]
      log('info', `Intercambio: ${a.name} queda para ${person(a.ownerId!).name} y ${b.name} para ${person(b.ownerId!).name}`)
      break
    }
  }
  return s
}

/** A restored countdown would already be stale, so it comes back stopped. */
function stopTimers(rounds: Round[]) {
  for (const r of rounds)
    if (r.timer) r.timer = { duration: r.timer.duration, remaining: r.timer.duration * 1000 }
}

function undo(state: State, now: number): State {
  const snap = state.undo[state.undo.length - 1] ?? fail('No hay nada para deshacer.')
  const s = structuredClone(state)
  s.undo.pop()
  s.rounds = structuredClone(snap.rounds)
  stopTimers(s.rounds)
  if (s.status === 'finished' && activeRound(s)) s.status = 'running'
  for (const p of s.prizes) {
    // Saved snapshots come back with null instead of undefined, which would read as delivered.
    const [ownerId, noBids] = snap.owners[p.id] ?? [p.ownerId, p.noBids]
    Object.assign(p, { ownerId: ownerId ?? undefined, noBids: noBids ?? undefined })
  }
  for (const e of s.log) if (e.id > snap.logId && e.type !== 'correction') e.reverted = true
  s.log.push({ id: ++s.seq, at: now, type: 'correction', text: `Corrección administrativa: se deshizo ${snap.label}` })
  return s
}

export function summary(s: State) {
  const awarded = s.rounds.filter((r) => r.status === 'awarded')
  const top = [...s.rounds].sort((a, b) => b.bids.length - a.bids.length)[0]
  const bids = s.rounds.flatMap((r) => r.bids.map((b) => ({ ...b, round: r })))
  return {
    delivered: s.prizes.filter((p) => p.ownerId !== undefined),
    pending: pendingPrizes(s),
    spent: awarded.reduce((t, r) => t + r.amount!, 0),
    winners: s.participants.filter((p) => prizesOf(s, p.n).length),
    others: s.participants.filter((p) => !prizesOf(s, p.n).length),
    disputed: top?.bids.length ? { prize: s.prizes.find((p) => p.id === top.prizeId)!, bids: top.bids.length } : undefined,
    highest: bids.sort((a, b) => b.amount - a.amount)[0],
  }
}

/** Checks the whole shape first: a broken state would be saved and leave the app blank on every load. */
export function parseBackup(text: string): State {
  try {
    const s: State = JSON.parse(text)
    const numbers = [s.rules.initialBalance, s.rules.minBid, s.rules.maxPrizes, ...s.rules.increments, s.seq]
    const valid = typeof s.eventName === 'string' && typeof s.dynamics === 'object'
      && ['setup', 'running', 'paused', 'finished'].includes(s.status)
      && numbers.every(Number.isInteger)
      && s.participants.every((p) => Number.isInteger(p.n) && typeof p.name === 'string')
      && s.prizes.every((p) => typeof p.id === 'string' && typeof p.name === 'string')
      && s.rounds.every((r) => s.prizes.some((p) => p.id === r.prizeId) && r.bids.every((b) => Number.isInteger(b.amount)))
      && s.log.every((e) => typeof e.text === 'string') && Array.isArray(s.undo)
    if (!valid) throw new Error()
    stopTimers(s.rounds)
    return s
  } catch {
    return fail('Ese archivo no es un respaldo de la subasta.')
  }
}

const cell = (v: string | number) => {
  // Spreadsheet apps run cells that start with these characters as formulas.
  const text = typeof v === 'string' && /^[=+\-@]/.test(v) ? `'${v}` : String(v)
  return `"${text.replaceAll('"', '""')}"`
}

export function toCsv(s: State): string {
  const prizeName = (id?: string) => s.prizes.find((p) => p.id === id)?.name ?? ''
  const rows: (string | number)[][] = [
    ['Nombre', 'Saldo inicial', 'Gastado', 'Disponible', 'Premios'],
    ...s.participants.map((p) => [p.name, s.rules.initialBalance, spent(s, p.n), balance(s, p.n),
      prizesOf(s, p.n).map((x) => x.name).join(' | ')]),
    [],
    ['Ronda', 'Premio', 'Estado', 'Ganador', 'Valor', 'Ofertas'],
    ...s.rounds.map((r) => [r.number, [prizeName(r.prizeId), prizeName(r.extraPrizeId)].filter(Boolean).join(' + '),
      { preparing: 'Preparando', open: 'Abierta', awarded: 'Adjudicada', cancelled: 'Cancelada' }[r.status],
      nameOf(s, r.winner), r.amount ?? '', r.bids.length]),
    [],
    ['Hora', 'Evento', 'Anulado'],
    ...s.log.map((e) => [new Date(e.at).toLocaleTimeString('es-CO'), e.text, e.reverted ? 'sí' : '']),
  ]
  return '﻿' + rows.map((r) => r.map(cell).join(',')).join('\r\n')
}
