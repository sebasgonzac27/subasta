import { useCallback, useEffect, useRef, useState } from 'react'
import { apply, initialState, type Action, type State } from './logic'

const KEY = 'subasta.state.v1'
const channel = new BroadcastChannel('subasta')

function load(): State {
  const raw = localStorage.getItem(KEY)
  if (!raw) return initialState()
  try {
    const s = JSON.parse(raw)
    if (Array.isArray(s.rounds) && Array.isArray(s.participants)) return { ...initialState(), ...s }
  } catch { /* handled below */ }
  localStorage.setItem(KEY + '.corrupt', raw) // keep it recoverable instead of overwriting it
  return initialState()
}

/** Shared state. Only the organizer calls dispatch/replace; the projection just listens. */
export function useStore() {
  const [state, setState] = useState(load)
  const [error, setError] = useState('')
  const ref = useRef(state)

  useEffect(() => {
    const onMessage = (e: MessageEvent<State>) => setState((ref.current = e.data))
    channel.addEventListener('message', onMessage)
    return () => channel.removeEventListener('message', onMessage)
  }, [])

  const replace = useCallback((next: State) => {
    setState((ref.current = next))
    channel.postMessage(next)
    try {
      localStorage.setItem(KEY, JSON.stringify(next))
      return true
    } catch {
      setError('No se pudo guardar: el almacenamiento del navegador está lleno.')
      return false
    }
  }, [])

  const dispatch = useCallback((action: Action) => {
    try {
      setError('')
      replace(apply(ref.current, action))
      return true
    } catch (e) {
      setError((e as Error).message)
      return false
    }
  }, [replace])

  return { state, dispatch, replace, error, setError }
}

export function useNow(interval = 200) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), interval)
    return () => clearInterval(timer)
  }, [interval])
  return Math.max(now, Date.now())
}
