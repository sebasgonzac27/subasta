import { useEffect, useRef, useState } from 'react'
import { expired, lastRound, timeLeft } from '../logic'
import { play } from '../sound'
import { useNow, useStore } from '../store'
import { Icon, Modal, Waves } from '../ui'
import Control from './Control'
import { History, Participants, Prizes, Rules, Summary } from './Tabs'

export type Store = ReturnType<typeof useStore>
export type Ask = (question: { title: string; body?: string; confirm?: string; danger?: boolean; run: () => void }) => void

const TABS = { Subasta: Control, Participantes: Participants, Premios: Prizes, Historial: History, Resumen: Summary, Reglas: Rules }

export const openScreen = () => window.open('?view=screen', 'subasta-screen', 'width=1280,height=720')

/** All sounds come from the organizer's computer, whichever window is projected. */
function useSounds({ state }: Store) {
  const now = useNow()
  const round = lastRound(state)
  const counting = state.sound && round?.status === 'open' && round.timer?.endsAt && !expired(round, now)
  const second = counting ? Math.ceil(timeLeft(round.timer!, now) / 1000) : 0
  const seen = useRef({ bids: 0, status: '', id: '' })

  useEffect(() => {
    const before = seen.current
    seen.current = { bids: round?.bids.length ?? 0, status: round?.status ?? '', id: round?.id ?? '' }
    if (!state.sound || !round || before.id !== round.id) return
    if (round.status === 'awarded' && before.status === 'open') play('award')
    else if (round.status === 'open' && before.status === 'preparing') play('open')
    else if (round.bids.length > before.bids) play('bid')
  }, [round?.id, round?.status, round?.bids.length, state.sound])

  useEffect(() => { if (second) play('tick') }, [second])
}

export default function Organizer() {
  const store = useStore()
  const { state, dispatch, error, setError } = store
  const [tab, setTab] = useState<keyof typeof TABS>('Subasta')
  const [question, setQuestion] = useState<Parameters<Ask>[0]>()
  useSounds(store)
  const View = TABS[tab]
  const lastAction = state.undo.at(-1)?.label
  const go = (name: keyof typeof TABS) => { setTab(name); setError('') }

  return (
    <>
      <header className="relative overflow-hidden bg-noche text-white">
        <Waves className="opacity-10" />
        <div className="relative mx-auto max-w-7xl px-4 pt-4">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <h1 className="mr-auto text-2xl font-bold">
              {state.eventName}
              {state.demo && <span className="ml-3 rounded bg-dorado px-2 py-0.5 align-middle text-sm text-noche">Demostración</span>}
            </h1>
            <button className="btn btn-night" onClick={() => dispatch({ type: 'settings', patch: { sound: !state.sound } })}>
              <Icon name={state.sound ? 'sound' : 'mute'} />{state.sound ? 'Con sonido' : 'En silencio'}
            </button>
            <button className="btn btn-night" title={lastAction} disabled={!lastAction} onClick={() => dispatch({ type: 'undo' })}><Icon name="undo" /><span className="max-w-72 truncate">Deshacer{lastAction && `: ${lastAction}`}</span></button>
            <button className="btn btn-night" onClick={openScreen}><Icon name="screen" />Abrir proyección</button>
          </div>
          <nav className="-mx-3 flex overflow-x-auto">
            {(Object.keys(TABS) as (keyof typeof TABS)[]).map((name) => (
              <button key={name} aria-current={tab === name ? 'page' : undefined} onClick={() => go(name)}
                className="border-b-4 border-transparent px-3 py-2.5 font-semibold text-white/80 -outline-offset-4 hover:text-white aria-[current]:border-dorado aria-[current]:text-white">
                {name}
              </button>
            ))}
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-5">
        {error && (
          <div role="alert" className="sticky top-2 z-10 mb-4 flex items-center gap-3 rounded-lg bg-rojo p-4 text-lg font-semibold text-white">
            <span className="mr-auto">{error}</span>
            <button aria-label="Cerrar aviso" className="p-1" onClick={() => setError('')}><Icon name="close" /></button>
          </div>
        )}
        <View store={store} ask={setQuestion} go={go} />
      </main>
      {question && (
        <Modal title={question.title} confirm={question.confirm} danger={question.danger} onConfirm={question.run} onClose={() => setQuestion(undefined)}>
          {question.body}
        </Modal>
      )}
    </>
  )
}
