import { useState } from 'react'
import { nameOf, matchParticipants, repeatedNames, DURATIONS, activeRound, balance, checkBid, expired, groupPrizes, initialState, money, pendingPrizes, prizesOf,
  surplusPrizes, timeLeft, topBill, type Round } from '../logic'
import { demoState } from '../demo'
import { useNow } from '../store'
import { Icon } from '../ui'
import type { Ask, Store } from './Organizer'

type Go = (tab: 'Participantes' | 'Premios' | 'Reglas') => void

export default function Control({ store, ask, go }: { store: Store; ask: Ask; go: Go }) {
  const { state, dispatch } = store
  const round = activeRound(state)

  return (
    <div className="flex flex-col gap-4">
      {state.status === 'setup' ? <Setup store={store} go={go} />
        : state.status === 'finished' ? (
          <div className="card flex flex-wrap items-center gap-4">
            <h2 className="mr-auto text-2xl font-bold">La subasta terminó</h2>
            <button className="btn" onClick={() => dispatch({ type: 'status', status: 'running' })}>Reabrir subasta</button>
          </div>
        ) : (
          <>
            {round ? <Bidding key={round.id} store={store} ask={ask} round={round} /> : <NewRound store={store} />}
            <div className="flex flex-wrap items-center gap-2">
              <button className="btn" onClick={() => dispatch({ type: 'status', status: state.status === 'paused' ? 'running' : 'paused' })}>
                <Icon name={state.status === 'paused' ? 'play' : 'pause'} />{state.status === 'paused' ? 'Reanudar subasta' : 'Pausar subasta'}
              </button>
              <button className="btn" disabled={!!round} onClick={() => ask({ title: '¿Finalizar la subasta?', body: 'La pantalla mostrará el cierre de la noche.', confirm: 'Finalizar', run: () => dispatch({ type: 'status', status: 'finished' }) })}>
                Finalizar subasta
              </button>
              <span className="ml-auto font-semibold">{pendingPrizes(state).length} premios pendientes</span>
            </div>
          </>
        )}
      {state.demo && (
        <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-linea pt-4">
          <p className="mr-auto">Estás en la demostración. Bórrala antes de la subasta real.</p>
          <button className="btn btn-quiet text-rojo" onClick={() => ask({
            title: '¿Borrar la demostración?', body: 'Se eliminan participantes, premios e historial para empezar la subasta real.', confirm: 'Borrar', danger: true,
            run: () => { store.setError(''); store.replace(initialState()) },
          })}>Borrar demostración</button>
        </div>
      )}
    </div>
  )
}

function Setup({ store: { state, dispatch, replace }, go }: { store: Store; go: Go }) {
  const people = state.participants.length
  const prizes = state.prizes.length
  const surplus = surplusPrizes(state)
  const steps = [
    { tab: 'Participantes', done: people > 0, text: people ? `${people} en la lista` : 'Agrega a quienes van a pujar' },
    { tab: 'Premios', done: prizes > 0, text: prizes ? `${prizes} por subastar` : 'Registra lo que se va a subastar' },
    { tab: 'Reglas', done: true, text: `${money(state.rules.initialBalance)} por persona, máximo ${state.rules.maxPrizes} premios. Se bloquean al iniciar.` },
  ] as const
  return (
    <div className="card p-6">
      <h2 className="mb-4 text-2xl font-bold">Antes de empezar</h2>
      <ul className="mb-6 border-t border-linea">
        {steps.map(({ tab, done, text }) => (
          <li key={tab} className="flex items-center gap-4 border-b border-linea py-3">
            <span className={`grid size-8 shrink-0 place-items-center rounded-full border-2 ${done ? 'border-verde bg-verde text-white' : 'border-[#8fa399]'}`}>
              {done && <Icon name="check" />}
            </span>
            <span className="mr-auto"><b className="block text-lg">{tab}</b>{text}</span>
            <button className="btn" aria-label={`${done ? 'Revisar' : 'Agregar'} ${tab.toLowerCase()}`} onClick={() => go(tab)}>{done ? 'Revisar' : 'Agregar'}</button>
          </li>
        ))}
      </ul>
      {people > 0 && surplus > 0 && (
        <p className="mb-6 font-semibold text-rojo">
          {surplus === 1 ? 'Sobrará al menos 1 premio' : `Sobrarán al menos ${surplus} premios`}: con {people} {people === 1 ? 'participante' : 'participantes'} y un máximo de {state.rules.maxPrizes} por persona solo se pueden entregar {people * state.rules.maxPrizes}. Agrega participantes o sube el máximo en Reglas.
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <button className="btn btn-green min-h-14 px-6 text-xl" disabled={!people || !prizes} onClick={() => dispatch({ type: 'status', status: 'running' })}>Iniciar subasta</button>
        {!people && !prizes && <button className="btn min-h-14" onClick={() => replace(demoState())}>Cargar demostración</button>}
      </div>
    </div>
  )
}

function NewRound({ store: { state, dispatch } }: { store: Store }) {
  const [double, setDouble] = useState('')
  const pending = pendingPrizes(state)
  if (!pending.length) return <div className="card text-xl font-bold">Todos los premios fueron entregados. Ya puedes finalizar la subasta.</div>
  const list = state.dynamics.recovery ? [...pending].sort((a, b) => Number(!!b.noBids) - Number(!!a.noBids)) : pending

  return (
    <div className="card">
      <h2 className="mb-4 text-2xl font-bold">Nueva ronda: elige el premio</h2>
      {state.dynamics.double && (
        <label className="mb-3 block">Premio doble, sumar:{' '}
          <select value={double} onChange={(e) => setDouble(e.target.value)}>
            <option value="">Ninguno</option>
            {groupPrizes(pending).map(({ prize: p }) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
      )}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {groupPrizes(list.filter((p) => p.id !== double)).map(({ prize: p, count }) => (
          <button key={p.id} className="btn min-h-20 flex-col items-start gap-0 text-left"
            onClick={() => dispatch({ type: 'prepare', prizeId: p.id, extraPrizeId: double || undefined })}>
            <span className="block text-lg">{p.name}{count > 1 && ` · quedan ${count}`}</span>
            {state.dynamics.recovery && p.noBids && <span className="text-sm font-normal">Sin ofertas antes</span>}
          </button>
        ))}
      </div>
    </div>
  )
}

function Bidding({ store: { state, dispatch, setError }, ask, round }: { store: Store; ask: Ask; round: Round }) {
  const now = useNow()
  const [picked, setWho] = useState<number>()
  const [typed, setTyped] = useState('')
  const [raise, setRaise] = useState<number>()
  const [custom, setCustom] = useState('')
  const matches = matchParticipants(state.participants, typed)
  const who = picked ?? (typed.trim() && matches.length === 1 ? matches[0].n : undefined)
  const prize = state.prizes.find((p) => p.id === round.prizeId)!
  const top = round.bids[round.bids.length - 1]
  const current = top?.amount
  const amount = custom ? Number(custom) : current === undefined ? state.rules.minBid + (raise ?? 0) : raise ? current + raise : undefined
  const open = round.status === 'open'
  const timer = round.timer
  const over = expired(round, now)
  const person = state.participants.find((p) => p.n === who)
  const problem = who !== undefined && amount !== undefined && open ? checkBid(state, who, amount, now) : undefined

  const submit = (value = amount) => {
    if (who === undefined) return setError('Elige quién puja.')
    if (value === undefined) return setError('Elige cuánto sube la oferta.')
    if (dispatch({ type: 'bid', n: who, amount: value })) {
      setWho(undefined); setTyped(''); setRaise(undefined); setCustom('')
    }
  }
  /** With someone chosen it registers at once; otherwise it waits for a name. */
  const choose = (increment = 0) => {
    if (who !== undefined) return submit((current ?? state.rules.minBid) + increment)
    setRaise(increment || undefined); setCustom('')
  }
  // The filter stays as it is, so a second click cannot land on someone else.
  const pick = (n: number) => setWho(n)
  const repeated = repeatedNames(state.participants)

  const lowest = current === undefined ? state.rules.minBid : current + Math.min(...state.rules.increments)

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[1fr_28rem]">
      <form className="card flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); submit() }}>
        <h2 className="text-xl font-bold">1. ¿Quién puja?</h2>
        {repeated.length > 0 && <p className="font-semibold text-rojo">Hay nombres repetidos ({repeated.join(', ')}). Cámbialos en Participantes.</p>}
        <input autoFocus aria-label="Nombre del participante" placeholder="Nombre (Enter registra la oferta)" className="text-2xl"
          value={typed} onChange={(e) => { setTyped(e.target.value); setWho(undefined) }} />
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
          {matches.map((p) => {
            const full = prizesOf(state, p.n).length >= state.rules.maxPrizes
            const out = full || balance(state, p.n) < lowest
            return (
              <button type="button" key={p.n} aria-pressed={who === p.n} onClick={() => pick(p.n)}
                className={`btn min-w-0 flex-col items-start gap-0 px-3 py-1.5 text-left leading-snug ${who === p.n ? 'btn-green' : out ? 'border-dashed bg-transparent' : ''}`}>
                <span className="w-full break-words">{p.name}</span>
                <span className="text-sm font-normal tabular-nums">
                  {top?.n === p.n ? 'Va ganando' : full ? 'Sin cupo de premios' : money(balance(state, p.n))}
                </span>
              </button>
            )
          })}
          {!matches.length && <p className="col-span-full py-4">Nadie coincide con «{typed}».</p>}
        </div>
        {person && (
          <p className="text-lg">{person.name}: <b>{money(balance(state, person.n))}</b> disponibles, {prizesOf(state, person.n).length} de {state.rules.maxPrizes} premios</p>
        )}
      </form>

      <div data-bill={topBill(current ?? state.rules.minBid)} className="flex flex-col gap-3 rounded-xl bg-(--ink) p-5 text-white transition-colors duration-700 lg:sticky lg:top-4">
        <div className="text-lg">Ronda {round.number}: {prize.name}</div>
        <div className="flex items-center justify-between gap-3">
          <div className="text-6xl font-extrabold tracking-tight tabular-nums">{money(current ?? state.rules.minBid)}</div>
          {timer && <div role="timer" className={`rounded-lg px-3 text-5xl font-extrabold tabular-nums ${over ? 'bg-white text-rojo' : 'text-dorado'}`}>{Math.ceil(timeLeft(timer, now) / 1000)}s</div>}
        </div>
        <div className="text-lg">{!top ? 'Sin ofertas todavía' : <>{over ? '¡Tiempo! Ganador provisional: ' : 'Va ganando '}<b>{nameOf(state, top.n)}</b></>}</div>

        {!open ? (
          <button className="btn btn-gold min-h-16 text-2xl font-bold" onClick={() => dispatch({ type: 'open' })}>Abrir subasta</button>
        ) : (
          <>
            <h2 className="mt-2 text-xl font-bold">2. ¿Cuánto {top ? 'sube' : 'ofrece'}?</h2>
            <p>Elige a la persona, toca el valor y queda registrado.</p>
            <div className="grid grid-cols-3 gap-2">
              {!top && <button aria-pressed={!raise && !custom} className={`btn col-span-3 ${!raise && !custom ? '' : 'btn-night'}`} onClick={() => choose()}>Precio inicial {money(state.rules.minBid)}</button>}
              {state.rules.increments.map((inc) => (
                <button key={inc} aria-pressed={raise === inc && !custom} className={`btn min-h-14 px-1 text-xl ${raise === inc && !custom ? '' : 'btn-night'}`} onClick={() => choose(inc)}>
                  +{money(inc)}
                </button>
              ))}
            </div>
            {!top && <input type="number" step={1000} min={state.rules.minBid} placeholder="Otro valor inicial" aria-label="Otro valor inicial" value={custom} onChange={(e) => setCustom(e.target.value)} />}
            <button className={`btn min-h-16 text-xl font-bold ${over && top ? 'btn-night' : 'btn-gold'}`} onClick={() => submit()}>
              3. Registrar{who !== undefined && amount !== undefined ? `: ${nameOf(state, who)} ofrece ${money(amount)}` : ' oferta'}
            </button>
            {problem && <p className="rounded-lg bg-white p-2 font-semibold text-rojo">{problem}</p>}

            <div className="mt-3 flex flex-col gap-2 border-t border-white/25 pt-4">
              <h2 className="font-semibold">Cuenta regresiva</h2>
              <div className="grid grid-cols-4 gap-2">
                {DURATIONS.map((s) => <button key={s} aria-pressed={timer?.duration === s} className={`btn px-1 ${timer?.duration === s ? '' : 'btn-night'}`} onClick={() => dispatch({ type: 'timer', op: 'start', seconds: s })}>{s}s</button>)}
              </div>
              {timer && (
                <div className="flex flex-wrap gap-2">
                  {!over && <button className="btn btn-night grow px-2" onClick={() => dispatch({ type: 'timer', op: timer.endsAt ? 'pause' : 'resume' })}><Icon name={timer.endsAt ? 'pause' : 'play'} />{timer.endsAt ? 'Pausar' : 'Reanudar'}</button>}
                  <button className="btn btn-night grow px-2" onClick={() => dispatch({ type: 'timer', op: 'reset' })}><Icon name="restart" />Reiniciar</button>
                  <button className="btn btn-night grow px-2" onClick={() => dispatch({ type: 'timer', op: 'cancel' })}><Icon name="close" />Quitar</button>
                </div>
              )}
              <button className="btn btn-night min-h-12 text-lg" onClick={() => dispatch({ type: 'timer', op: 'start', seconds: 3 })}><Icon name="sound" />Última oportunidad</button>
            </div>
          </>
        )}

        <div className="grid grid-cols-[3fr_2fr] gap-2 border-t border-white/25 pt-4">
          <button className={`btn min-h-14 text-lg ${over && top ? 'btn-gold font-bold' : 'btn-night'}`} disabled={!top} onClick={() => top && ask({
            title: `¿Adjudicar a ${nameOf(state, top.n)}?`, confirm: 'Sí, adjudicar',
            body: `${nameOf(state, top.n)} se lleva «${prize.name}» por ${money(top.amount)}.`,
            run: () => dispatch({ type: 'award', roundId: round.id }),
          })}><Icon name="check" />Adjudicar premio</button>
          <button className="btn btn-night min-h-14 px-2" onClick={() => ask({ title: '¿Cancelar la ronda?', body: 'No se descuenta dinero.', confirm: 'Cancelar ronda', danger: true, run: () => dispatch({ type: 'cancelRound' }) })}>
            Cancelar ronda
          </button>
        </div>
      </div>
    </div>
  )
}
