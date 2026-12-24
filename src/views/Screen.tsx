// Projection view. Read-only on purpose: it never calls dispatch.
import { useEffect, useState, type ReactNode } from 'react'
import { nameOf, BILLS, billsFor, expired, lastRound, money, pad, pendingPrizes, spent, startingPack, summary, timeLeft, topBill,
  type Prize, type Round, type State } from '../logic'
import { useNow, useStore } from '../store'
import { Bill, bill, Rosette, Waves } from '../ui'

const CELEBRATION_MS = 12000
const fit = () => Math.min(innerWidth / 1280, innerHeight / 720)

export default function Screen() {
  const { state } = useStore()
  const now = useNow()
  const [scale, setScale] = useState(fit)
  const [full, setFull] = useState(false)

  useEffect(() => {
    const onResize = () => { setScale(fit()); setFull(!!document.fullscreenElement) }
    addEventListener('resize', onResize)
    return () => removeEventListener('resize', onResize)
  }, [])

  return (
    <main className="grid h-screen place-items-center overflow-hidden bg-noche text-crema">
      {/* Designed once at 1280×720 and scaled, so 720p and 1080p look identical. */}
      <div className="absolute h-[720px] w-[1280px] overflow-hidden" style={{ transform: `scale(${scale})` }}>
        <Stage state={state} now={now} />
      </div>
      {!full && (
        <button className="btn fixed top-3 right-3 text-sm" onClick={() => document.documentElement.requestFullscreen()}>
          Pantalla completa
        </button>
      )}
    </main>
  )
}

function Stage({ state, now }: { state: State; now: number }) {
  const round = lastRound(state)
  const find = (id?: string) => state.prizes.find((p) => p.id === id)
  const prize = find(round?.prizeId)
  const recent = !!round?.closedAt && now - round.closedAt < CELEBRATION_MS

  if (state.status === 'finished') return <Final state={state} />
  if (!round || !prize || (round.status === 'cancelled' && !recent) || (round.status === 'awarded' && !recent))
    return <Welcome state={state} />
  if (round.status === 'awarded') return <Winner state={state} round={round} />
  const extra = find(round.extraPrizeId)
  return <Live state={state} now={now} round={round} prize={prize} extra={extra} />
}

/** Shrinks with its length and wraps long names in two lines, so nobody's name is cut. */
const Fit = ({ text, max, width, className = '' }: { text: string; max: number; width: number; className?: string }) => {
  const long = text.length > 16
  return (
    <div className={`line-clamp-2 leading-[1.12] font-extrabold text-balance ${className}`}
      style={{ maxWidth: width, fontSize: long ? Math.min(max * 0.58, width / (text.length * 0.45)) : Math.min(max, width / (text.length * 0.66)) }}>{text}</div>
  )
}

/** Amounts read like the face value of a bill: "17 MIL PESOS". */
function FaceValue({ amount, size, width }: { amount: number; size: number; width: number }) {
  const digits = (amount / 1000).toLocaleString('es-CO')
  const fontSize = Math.min(size, width / (digits.length * 0.6 + 0.85))
  return (
    <div className="flex items-center gap-[0.07em] font-extrabold" style={{ fontSize }} role="img" aria-label={money(amount)}>
      <span className="leading-[0.8] tracking-[-0.03em] tabular-nums">{digits}</span>
      <span className="text-[0.27em] leading-[0.95]">MIL<br />PESOS</span>
    </div>
  )
}

/** The whole stage is a bill: paper on the left, colored band with the rosette on the right. */
function Note({ amount, seed, rings, left, center, right }: {
  amount: number; seed: number; rings: number; left: ReactNode; center: ReactNode; right?: ReactNode
}) {
  return (
    <div data-bill={topBill(amount)} className="flex h-full bg-(--paper) text-(--ink) transition-colors duration-700">
      <section className="relative w-[810px] shrink-0">
        <Waves className="text-(--field) opacity-25 transition-colors duration-700" />
        <div className="relative flex h-full flex-col px-14 py-10">{left}</div>
      </section>
      <section className={`relative flex min-w-0 flex-1 flex-col items-center bg-(--field) text-white transition-colors duration-700 ${right ? 'pt-14' : 'justify-center'}`}>
        <div className="relative grid size-[430px] place-items-center">
          <Rosette key={seed} seed={seed} rings={rings} className="absolute inset-0 text-(--paper)" />
          <div className="relative">{center}</div>
        </div>
        {right}
      </section>
    </div>
  )
}

// The prize stays secret, even after it is awarded.
const Gift = ({ mark = '?' }: { mark?: string }) => (
  <svg aria-hidden viewBox="0 0 200 200" className="size-[190px]" strokeLinejoin="round">
    <g stroke="var(--ink)" strokeWidth="5">
      <path d="M100 62C70 10 28 24 44 50c8 13 34 14 56 12 22 2 48 1 56-12 16-26-26-40-56 12z" fill="#f2c14e" />
      <path d="M28 92h144v88H28z" fill="var(--paper)" />
      <path d="M18 62h164v32H18z" fill="#fff" />
      <path d="M88 62h24v32H88z" fill="#f2c14e" />
    </g>
    <text x="100" y="168" textAnchor="middle" fontSize="80" fontWeight="800" fill="var(--ink)">{mark}</text>
  </svg>
)

const Hand = ({ bills }: { bills: number[] }) => (
  <div className="flex h-[112px] items-end">
    {bills.map((value, i) => (
      <div key={`${i}-${value}`} className="animate-deal not-first:-ml-[92px]" style={{ animationDelay: `${i * 70}ms` }}>
        <div style={{ rotate: `${((i * 5) % 9) - 4}deg` }}>
          <Bill value={value} className="h-[92px] w-[184px] shadow-[0_6px_14px_rgb(0_0_0/0.3)]" />
        </div>
      </div>
    ))}
  </div>
)

const remainingText = (state: State) => {
  const remaining = pendingPrizes(state).length
  return remaining === 1 ? 'Queda 1 premio' : `Quedan ${remaining} premios`
}

const Issuer = ({ state }: { state: State }) => (
  <footer className="mt-auto flex items-center gap-5 text-2xl font-bold">
    <span className="max-w-[460px] truncate bg-(--ink) px-4 py-1.5 text-(--paper) transition-colors duration-700">{state.eventName}</span>
    <span>{remainingText(state)}</span>
  </footer>
)

function Welcome({ state }: { state: State }) {
  return (
    <Note amount={100000} seed={state.rounds.length + 1} rings={7} center={<Gift />}
      left={
        <>
          <h1 className="text-[92px] leading-[0.95] font-extrabold tracking-[-0.03em] text-balance"
            style={{ fontSize: Math.min(92, 2100 / state.eventName.length) }}>{state.eventName}</h1>
          <p className="mt-5 text-4xl font-semibold">
            {state.status === 'paused' ? 'Hacemos una pausa. Ya volvemos.' : '¡Prepárense para la siguiente sorpresa!'}
          </p>
          <div className="mt-auto mb-9">
            <p className="mb-5 text-2xl font-semibold">Cada participante empieza con {money(state.rules.initialBalance)}</p>
            <div className="flex">
              {startingPack(state.rules.initialBalance).map(([value, qty], i) => (
                <figure key={value} className="not-first:-ml-10" style={{ rotate: `${i % 2 ? 2 : -2}deg` }}>
                  <Bill value={value} className="h-[75px] w-[150px] shadow-[0_6px_14px_rgb(0_0_0/0.3)]" />
                  <figcaption className="mt-1 text-2xl font-extrabold">×{qty}</figcaption>
                </figure>
              ))}
            </div>
          </div>
          <p className="text-3xl font-extrabold">{remainingText(state)}</p>
        </>
      } />
  )
}

function Winner({ state, round }: { state: State; round: Round }) {
  const name = nameOf(state, round.winner)
  return (
    <div data-bill={topBill(round.amount!)} className="relative grid h-full place-items-center bg-(--field)">
      {Array.from({ length: 48 }, (_, i) => (
        <span key={i} aria-hidden className="absolute top-0 h-5 w-3 animate-fall motion-reduce:hidden"
          style={{ left: (i * 137) % 1270, background: ['#f2c14e', '#ffffff', 'var(--ink)'][i % 3], animationDelay: `-${(i * 0.37) % 5}s` }} />
      ))}
      {[...BILLS, ...BILLS].map((value, i) => (
        <img key={i} aria-hidden alt="" src={bill(value)} className="absolute top-0 h-16 w-32 animate-fall rounded motion-reduce:hidden"
          style={{ left: (i * 211) % 1150, animationDelay: `-${(i * 0.71) % 5}s` }} />
      ))}
      <div className="relative h-[500px] w-[1120px] animate-print">
        <div className="relative flex h-full -rotate-2 flex-col justify-between overflow-hidden bg-(--paper) px-14 py-10 text-(--ink)">
          <Waves className="text-(--field) opacity-25" />
          <Rosette seed={round.number} rings={7} className="absolute -right-16 -bottom-24 size-[460px] text-(--field) opacity-35" />
          <h1 className="relative text-6xl font-extrabold">¡Tenemos ganador!</h1>
          <Fit text={name} max={150} width={1000} className="relative tracking-[-0.02em]" />
          <div className="relative"><FaceValue amount={round.amount!} size={150} width={640} /></div>
        </div>
      </div>
    </div>
  )
}

function Live({ state, now, round, prize, extra }: { state: State; now: number; round: Round; prize: Prize; extra?: Prize }) {
  const top = round.bids.at(-1)
  const timer = round.timer
  const seconds = timer ? Math.ceil(timeLeft(timer, now) / 1000) : undefined
  const over = expired(round, now)
  const amount = top?.amount ?? state.rules.minBid
  const status = round.status === 'cancelled' ? 'Ronda cancelada'
    : state.status === 'paused' ? 'En pausa'
    : round.status === 'preparing' ? 'Preparando premio'
    : over ? '¡Tiempo!'
    : timer ? 'Cuenta regresiva' : 'Subasta abierta'
  const note = [state.dynamics.recovery && prize.noBids && 'Ronda de recuperación', extra && 'Premio doble'].filter(Boolean).join(' · ')

  if (timer?.endsAt && !over && seconds! <= 3) return <LastCall seconds={seconds!} amount={amount} name={top && nameOf(state, top.n)} />
  return (
    <Note amount={amount} seed={round.number} rings={Math.min(3 + round.bids.length, 7)}
      center={seconds !== undefined && !over
        ? <div role="timer" className="text-[170px] leading-none font-extrabold tabular-nums">{seconds}</div>
        : <Gift mark={extra ? '×2' : '?'} />}
      right={
        <div className="w-full px-12 pt-6 text-2xl">
          {note && <p className="mb-2 text-center font-extrabold">{note}</p>}
          {round.bids.length > 1 && <p className="mb-1 font-semibold">Antes ofrecieron</p>}
          {round.bids.slice(note ? -3 : -4, -1).reverse().map((b) => (
            <p key={b.amount} className="flex justify-between gap-4 border-t border-white/35 py-1.5">
              <span className="truncate">{nameOf(state, b.n)}</span><b>{money(b.amount)}</b>
            </p>
          ))}
        </div>
      }
      left={
        <>
          <header className="flex items-center justify-between text-3xl font-extrabold">
            <span>{status}</span>
            <span className="tabular-nums">Ronda {pad(round.number)}</span>
          </header>
          <p className="mt-4 mb-2 text-2xl font-semibold">{top ? 'Oferta actual' : 'Precio inicial'}</p>
          <div key={amount} className="origin-left animate-pop"><FaceValue amount={amount} size={230} width={690} /></div>
          <div className="mt-5">
            {top ? (
              <>
                <p className="text-2xl font-semibold">{over ? 'Ganador provisional' : 'Va ganando'}</p>
                <Fit text={nameOf(state, top.n)} max={92} width={700} className="tracking-[-0.02em]" />
              </>
            ) : <Fit text={over ? 'Sin ofertas' : round.status === 'open' ? '¿Quién abre la puja?' : 'Ya casi empezamos'} max={68} width={700} />}
          </div>
          <div className="mt-1">{top && <Hand key={top.amount} bills={billsFor(top.amount)} />}</div>
          <Issuer state={state} />
        </>
      } />
  )
}

/** The last three seconds take over the whole screen. */
function LastCall({ seconds, amount, name }: { seconds: number; amount: number; name?: string }) {
  return (
    <div data-bill={topBill(amount)} className="relative grid h-full grid-cols-[600px_1fr] gap-28 items-center bg-(--ink) text-(--paper)">
      <Rosette seed={seconds} rings={7} className="absolute top-[-20px] left-[-80px] size-[760px] opacity-60" />
      <div key={seconds} role="timer" className="relative animate-pop text-center text-[440px] leading-none font-extrabold">{seconds}</div>
      <div className="relative flex flex-col gap-6 pr-14">
        <p className="text-5xl font-extrabold text-dorado">¡Última oportunidad!</p>
        <Fit text={name ?? 'Nadie ha ofertado'} max={100} width={510} />
        <FaceValue amount={amount} size={170} width={510} />
      </div>
    </div>
  )
}

function Final({ state }: { state: State }) {
  const { delivered, winners, spent: total, highest } = summary(state)
  const columns = winners.length > 15 ? 5 : winners.length > 8 ? 4 : winners.length > 4 ? 3 : 2
  const width = (1168 - (columns - 1) * 14) / columns
  return (
    <div data-bill="10000" className="relative flex h-full flex-col bg-(--field) px-14 py-10 text-white">
      <Waves className="text-(--paper) opacity-25" />
      <h1 className="relative text-[92px] leading-none font-extrabold tracking-[-0.03em]">¡Feliz Navidad!</h1>
      <p className="relative mt-4 text-2xl font-semibold">
        {delivered.length} premios entregados por {money(total)}
        {highest && <>. La mayor oferta: {money(highest.amount)}, de {nameOf(state, highest.n)}</>}
      </p>
      <ul className="relative my-auto grid gap-3.5" style={{ gridTemplateColumns: `repeat(${columns}, 1fr)` }}>
        {winners.map((p) => (
          <li key={p.n} data-bill={topBill(spent(state, p.n))} className={`min-w-0 bg-(--paper) px-5 text-(--ink) ${winners.length > 15 ? 'py-1' : 'py-4'}`}>
            <Fit text={p.name} max={winners.length > 15 ? 26 : 44} width={width - 40} />
            <div className={`font-semibold ${winners.length > 15 ? 'text-lg' : 'text-2xl'}`}>{money(spent(state, p.n))}</div>
          </li>
        ))}
      </ul>
    </div>
  )
}
