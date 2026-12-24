import { useRef, useState, type ChangeEvent } from 'react'
import { balance, initialState, matchParticipants, money, nameOf, parseBackup, prizesOf, spent, summary, toCsv,
  type Participant, type Prize, type Rules as RulesType, type State } from '../logic'
import { Icon } from '../ui'
import type { Ask, Store } from './Organizer'

type Props = { store: Store; ask: Ask }

export function Participants({ store: { state, dispatch }, ask }: Props) {
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<number>()
  const [form, setForm] = useState<{ name: string; n?: number }>({ name: '' })
  const setup = state.status === 'setup'
  const list = matchParticipants(state.participants, search)
  const person = state.participants.find((p) => p.n === selected)

  const statusOf = (p: Participant) =>
    prizesOf(state, p.n).length >= state.rules.maxPrizes ? 'Límite de premios'
      : balance(state, p.n) < state.rules.minBid ? 'Sin saldo' : 'Activo'

  return (
    <div className="flex flex-col gap-4">
      <p className="text-lg">Escribe cada nombre directamente en la tabla; se guarda al pasar a otra casilla o con Enter.</p>
      <form className="card flex flex-wrap items-center gap-3" onSubmit={(e) => {
        e.preventDefault()
        if (dispatch({ type: 'saveParticipant', ...form })) setForm({ name: '' })
      }}>
        <input required placeholder="Nombre" aria-label="Nombre" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <button className="btn btn-green">{form.n === undefined ? 'Agregar' : 'Guardar cambios'}</button>
      </form>
      {person && <Detail store={{ state } as Store} person={person} />}
      <div className="card overflow-x-auto">
        <input type="search" placeholder="Buscar por nombre" aria-label="Buscar participante" className="mb-3 w-full max-w-sm" value={search} onChange={(e) => setSearch(e.target.value)} />
        <table>
          <thead><tr>{['Nombre', 'Saldo inicial', 'Gastado', 'Disponible', 'Premios', 'Estado', ''].map((h) => <th key={h}>{h}</th>)}</tr></thead>
          <tbody>
            {list.map((p) => (
              <tr key={p.n} className={selected === p.n ? 'bg-crema' : ''}>
                <td>
                  <input key={p.name} defaultValue={p.name} maxLength={30} aria-label={`Nombre de ${p.name}`} className="-ml-2 w-full min-w-40 border-transparent px-2 bg-transparent font-semibold hover:border-[#8fa399] focus:bg-white"
                    onFocus={(e) => e.target.select()}
                    onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                    onBlur={(e) => {
                      const name = e.target.value.trim()
                      if (name === p.name) return
                      if (!dispatch({ type: 'saveParticipant', n: p.n, name })) e.target.value = p.name
                    }} />
                </td>
                <td>{money(state.rules.initialBalance)}</td>
                <td>{money(spent(state, p.n))}</td>
                <td className="font-bold">{money(balance(state, p.n))}</td>
                <td>{prizesOf(state, p.n).length}</td>
                <td>{statusOf(p)}</td>
                <td className="whitespace-nowrap">
                  <button className="btn btn-quiet" aria-label={`Historial de ${p.name}`} title="Historial" onClick={() => setSelected(p.n)}><Icon name="history" /></button>{' '}
                  {setup && (
                    <>
                      <button className="btn btn-quiet" aria-label={`Editar a ${p.name}`} title="Editar" onClick={() => setForm({ n: p.n, name: p.name })}><Icon name="edit" /></button>{' '}
                      <button className="btn btn-quiet text-rojo" onClick={() => ask({ title: `¿Eliminar a ${p.name}?`, confirm: 'Eliminar', danger: true, run: () => { if (dispatch({ type: 'removeParticipant', n: p.n }) && form.n === p.n) setForm({ name: '' }) } })} aria-label={`Eliminar a ${p.name}`} title="Eliminar"><Icon name="trash" /></button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!list.length && <p className="py-6 text-center">{search ? `Nadie coincide con «${search}».` : 'Todavía no hay participantes.'}</p>}
      </div>
    </div>
  )
}

function Detail({ store: { state }, person }: { store: Store; person: Participant }) {
  const events = state.log.filter((e) => e.n === person.n)
  return (
    <div className="card">
      <h2 className="text-xl font-bold">{person.name}</h2>
      <p>Premios: {prizesOf(state, person.n).map((p) => p.name).join(', ') || 'ninguno'}</p>
      <LogList entries={events} />
    </div>
  )
}

const LogList = ({ entries }: { entries: Store['state']['log'] }) => (
  <ul className="mt-2 max-h-96 overflow-auto">
    {[...entries].reverse().map((e) => (
      <li key={e.id} className={`border-b border-linea py-1 ${e.reverted ? 'line-through opacity-50' : ''}`}>
        <time className="mr-3 text-sm opacity-60">{new Date(e.at).toLocaleTimeString('es-CO')}</time>{e.text}
      </li>
    ))}
    {!entries.length && <li>Sin movimientos todavía.</li>}
  </ul>
)

const blank = (): Prize => ({ id: `p${Date.now()}`, name: '' })

export function Prizes({ store: { state, dispatch }, ask }: Props) {
  const [form, setForm] = useState(blank)
  const [quantity, setQuantity] = useState('1')
  const creating = !state.prizes.some((p) => p.id === form.id)
  const edit = (prize: Prize) => { setForm(prize); setQuantity('1') }
  const save = () => {
    if (dispatch({ type: 'savePrize', prize: form, quantity: Number(quantity) })) edit(blank())
  }

  return (
    <div className="flex flex-col gap-4">
      <form className="card grid gap-3 md:grid-cols-3" onSubmit={(e) => { e.preventDefault(); save() }}>
        <input required className="md:col-span-3" placeholder="Nombre del premio" aria-label="Nombre del premio" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        {creating && (
          <label className="flex items-center gap-3 md:col-span-3">Cantidad
            <input type="number" required min={1} max={50} className="w-24" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
          </label>
        )}
        <div className="flex gap-3 md:col-span-3">
          <button className="btn btn-green">Guardar premio</button>
          <button type="button" className="btn" onClick={() => edit(blank())}>Limpiar</button>
        </div>
      </form>
      <div className="card overflow-x-auto">
        <table>
          <thead><tr>{['Premio', 'Estado', ''].map((h) => <th key={h}>{h}</th>)}</tr></thead>
          <tbody>
            {state.prizes.map((p) => (
              <tr key={p.id}>
                <td className="font-semibold">{p.name}</td>
                <td>{p.ownerId !== undefined ? `Entregado a ${nameOf(state, p.ownerId)}` : p.noBids ? 'Sin ofertas' : 'Pendiente'}</td>
                <td className="whitespace-nowrap text-right">
                  <button className="btn btn-quiet" aria-label={`Editar ${p.name}`} title="Editar" onClick={() => edit({ ...p })}><Icon name="edit" /></button>{' '}
                  <button className="btn btn-quiet text-rojo" aria-label={`Eliminar ${p.name}`} title="Eliminar" onClick={() => ask({ title: `¿Eliminar «${p.name}»?`, confirm: 'Eliminar', danger: true, run: () => dispatch({ type: 'removePrize', id: p.id }) })}><Icon name="trash" /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!state.prizes.length && <p className="py-6 text-center">Todavía no hay premios. Registra el primero arriba.</p>}
      </div>
      {state.dynamics.exchange && <Exchange store={{ state, dispatch } as Store} />}
    </div>
  )
}

function Exchange({ store: { state, dispatch } }: { store: Store }) {
  const [a, setA] = useState('')
  const [b, setB] = useState('')
  const options = state.prizes.filter((p) => p.ownerId !== undefined)
    .map((p) => <option key={p.id} value={p.id}>{p.name} ({nameOf(state, p.ownerId)})</option>)
  return (
    <div className="card flex flex-wrap items-center gap-3">
      <b>Intercambio voluntario</b>
      <select aria-label="Primer premio" value={a} onChange={(e) => setA(e.target.value)}><option value="">Premio…</option>{options}</select>
      ⇄
      <select aria-label="Segundo premio" value={b} onChange={(e) => setB(e.target.value)}><option value="">Premio…</option>{options}</select>
      <button className="btn btn-green" disabled={!a || !b} onClick={() => { if (dispatch({ type: 'trade', a, b })) { setA(''); setB('') } }}>Registrar intercambio</button>
    </div>
  )
}

export function History({ store: { state } }: Props) {
  const who = (n?: number) => nameOf(state, n) || '—'
  return (
    <div className="flex flex-col gap-4">
      <div className="card overflow-x-auto">
        <h2 className="text-xl font-bold">Rondas</h2>
        <table>
          <thead><tr>{['Ronda', 'Premio', 'Estado', 'Ganador', 'Valor', 'Ofertas'].map((h) => <th key={h}>{h}</th>)}</tr></thead>
          <tbody>
            {[...state.rounds].reverse().map((r) => (
              <tr key={r.id}>
                <td>{r.number}</td>
                <td>{[r.prizeId, r.extraPrizeId].map((id) => state.prizes.find((p) => p.id === id)?.name).filter(Boolean).join(' + ')}</td>
                <td>{{ preparing: 'Preparando', open: 'Abierta', awarded: 'Adjudicada', cancelled: 'Cancelada' }[r.status]}</td>
                <td>{who(r.winner)}</td>
                <td>{r.amount ? money(r.amount) : '—'}</td>
                <td>{r.bids.map((b) => `${nameOf(state, b.n)}: ${money(b.amount)}`).join(' · ') || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="card"><h2 className="text-xl font-bold">Registro completo</h2><LogList entries={state.log} /></div>
    </div>
  )
}

function download(name: string, type: string, text: string) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([text], { type }))
  link.download = name
  link.click()
  URL.revokeObjectURL(link.href)
}

export function Summary({ store: { state } }: Props) {
  const s = summary(state)
  const stats: [string, string | number][] = [
    ['Premios entregados', s.delivered.length],
    ['Dinero ficticio gastado', money(s.spent)],
    ['Premio más disputado', s.disputed ? `${s.disputed.prize.name} (${s.disputed.bids} ${s.disputed.bids === 1 ? 'oferta' : 'ofertas'})` : '—'],
    ['Mayor oferta de la noche', s.highest ? `${money(s.highest.amount)} · ${nameOf(state, s.highest.n)}` : '—'],
  ]
  const groups: [string, string[]][] = [
    ['Ganaron premios', s.winners.map((p) => `${p.name}: ${prizesOf(state, p.n).map((x) => x.name).join(', ')}`)],
    ['No ganaron premios', s.others.map((p) => p.name)],
    ['Premios pendientes', s.pending.map((p) => p.name)],
  ]
  return (
    <div className="flex flex-col gap-4">
      <button className="btn btn-green self-start" onClick={() => download('subasta-novena.csv', 'text/csv;charset=utf-8', toCsv(state))}><Icon name="download" />Exportar CSV</button>
      <dl className="card">
        {stats.map(([label, value]) => (
          <div key={label} className="flex flex-wrap justify-between gap-x-6 border-b border-linea py-2 text-lg last:border-0">
            <dt>{label}</dt><dd className="font-bold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="grid gap-3 md:grid-cols-3">
        {groups.map(([title, items]) => (
          <div key={title} className="card">
            <h3 className="font-bold">{title} ({items.length})</h3>
            <ul className="mt-2">{items.map((item, i) => <li key={i} className="border-t border-linea py-1.5">{item}</li>)}</ul>
          </div>
        ))}
      </div>
    </div>
  )
}

const DYNAMICS = {
  double: 'Premio doble (dos premios, una oferta)',
  recovery: 'Ronda de recuperación (premios sin ofertas)',
  exchange: 'Intercambio voluntario de premios',
} as const

export function Rules({ store: { state, dispatch, replace, setError }, ask, go }: Props & { go: (tab: 'Subasta') => void }) {
  const r = state.rules
  const [form, setForm] = useState({
    initialBalance: String(r.initialBalance), minBid: String(r.minBid), maxPrizes: String(r.maxPrizes), increments: r.increments.join(', '),
  })
  const locked = state.status !== 'setup'
  const file = useRef<HTMLInputElement>(null)
  // Leaving this tab first drops the form, which still holds the old rules.
  const swap = (next: State) => { go('Subasta'); replace(next) }
  const restore = async (e: ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0]
    e.target.value = '' // so the same file can be picked again
    if (!picked) return
    try {
      setError('')
      const next = parseBackup(await picked.text())
      ask({
        title: '¿Restaurar este respaldo?', confirm: 'Restaurar', danger: true, run: () => swap(next),
        body: `Tiene ${next.participants.length} participantes, ${next.prizes.length} premios y ${next.rounds.length} rondas. Reemplaza todo lo que hay ahora.`,
      })
    } catch (error) {
      setError((error as Error).message)
    }
  }
  const field = (key: keyof typeof form, label: string) => (
    <label className="flex flex-col gap-1">{label}
      <input disabled={locked} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
    </label>
  )
  return (
    <div className="flex flex-col gap-4">
      <form className="card grid gap-3 md:grid-cols-4" onSubmit={(e) => {
        e.preventDefault()
        const rules: RulesType = {
          initialBalance: Number(form.initialBalance), minBid: Number(form.minBid), maxPrizes: Number(form.maxPrizes),
          increments: form.increments.split(',').map((v) => Number(v.trim())),
        }
        dispatch({ type: 'settings', patch: { rules } })
      }}>
        {field('initialBalance', 'Saldo inicial')}
        {field('minBid', 'Oferta mínima')}
        {field('increments', 'Incrementos (separados por coma)')}
        {field('maxPrizes', 'Máximo de premios')}
        {locked ? <p className="md:col-span-4">Las reglas quedaron bloqueadas porque la subasta ya inició.</p>
          : <button className="btn btn-green md:col-span-4 md:justify-self-start">Guardar reglas</button>}
      </form>
      <label className="card flex flex-col gap-1">Nombre del evento
        <input value={state.eventName} onChange={(e) => dispatch({ type: 'settings', patch: { eventName: e.target.value } })} />
      </label>
      <fieldset className="card flex flex-col gap-2">
        <legend className="font-bold">Dinámicas especiales</legend>
        {(Object.keys(DYNAMICS) as (keyof typeof DYNAMICS)[]).map((key) => (
          <label key={key} className="flex items-center gap-3">
            <input type="checkbox" className="size-5" checked={state.dynamics[key]}
              onChange={(e) => dispatch({ type: 'settings', patch: { dynamics: { ...state.dynamics, [key]: e.target.checked } } })} />
            {DYNAMICS[key]}
          </label>
        ))}
      </fieldset>
      <div className="card flex flex-wrap items-center gap-3">
        <p className="mr-auto"><b className="block">Respaldo</b>Guarda la subasta completa en un archivo para recuperarla aquí o en otro computador.</p>
        <button className="btn" onClick={() => download('subasta-novena.json', 'application/json', JSON.stringify(state))}><Icon name="download" />Guardar respaldo</button>
        <button className="btn" onClick={() => file.current?.click()}><Icon name="restart" />Restaurar respaldo</button>
        <input ref={file} type="file" hidden accept=".json,application/json" onChange={restore} />
      </div>
      <button className="btn self-start text-rojo" onClick={() => ask({
        title: '¿Reiniciar toda la subasta?', body: 'Se borran participantes, premios, rondas e historial. No se puede deshacer.', confirm: 'Borrar todo', danger: true,
        run: () => swap(initialState()),
      })}>Reiniciar todo</button>
    </div>
  )
}
