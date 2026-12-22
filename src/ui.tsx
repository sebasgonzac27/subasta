import { memo, useEffect, useRef, type ReactNode } from 'react'
import { money } from './logic'

export const bill = (value: number) => `${import.meta.env.BASE_URL}bills/${value}.jpeg`

export const Bill = ({ value, className = '' }: { value: number; className?: string }) => (
  <img src={bill(value)} alt={`Billete de ${money(value)}`} className={`rounded-md object-cover ${className}`} />
)

const ICONS = {
  sound: 'M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7M10 20h4',
  mute: 'M6 9a6 6 0 0 1 10-4.5M18 10c0 5 2 6 2 6H8M6 10c0 5-2 6-2 6M10 20h4M4 3l16 18',
  undo: 'M8 5 4 9l4 4M4 9h10a5 5 0 0 1 0 10h-3',
  screen: 'M3 5h18v11H3zM8 20h8M12 16v4',
  pause: 'M8 5v14M16 5v14',
  play: 'M7 5l12 7-12 7z',
  restart: 'M5 12a7 7 0 1 0 2-5M7 3v4h4',
  close: 'M6 6l12 12M18 6 6 18',
  check: 'M5 13l4 4L19 7',
  download: 'M12 4v11M7 11l5 5 5-5M5 20h14',
  history: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 7v5l3 2',
  edit: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5',
}
export const Icon = ({ name }: { name: keyof typeof ICONS }) => (
  <svg aria-hidden viewBox="0 0 24 24" className="size-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d={ICONS[name]} />
  </svg>
)

const curve = (steps: number, point: (t: number) => [number, number]) =>
  'M' + Array.from({ length: steps + 1 }, (_, i) => point(i / steps).map((v) => v.toFixed(1)).join(' ')).join('L')

/** Security-print rosette: each round (seed) draws its own shape and each bid engraves one more ring. */
export const Rosette = memo(({ seed, rings, className = '' }: { seed: number; rings: number; className?: string }) => (
  <svg aria-hidden viewBox="-200 -200 400 400" fill="none" stroke="currentColor" strokeWidth="1.1" className={className}>
    {Array.from({ length: rings }, (_, ring) => {
      const lobes = 7 + ((seed * 5) % 9) + ring * 2
      return (
        <g key={ring} className="animate-engrave">
          {Array.from({ length: 5 }, (_, i) => (
            <path key={i} d={curve(240, (t) => {
              const angle = t * 2 * Math.PI
              const radius = 116 + ring * 11 + 15 * Math.cos(lobes * angle + (i * 2 * Math.PI) / 5)
              return [radius * Math.cos(angle), radius * Math.sin(angle)]
            })} />
          ))}
        </g>
      )
    })}
  </svg>
))

/** Wavy background lines, like the paper of a bill. */
export const Waves = memo(({ className = '' }: { className?: string }) => (
  <svg aria-hidden viewBox="0 0 800 400" preserveAspectRatio="none" fill="none" stroke="currentColor" className={`pointer-events-none absolute inset-0 size-full ${className}`}>
    {Array.from({ length: 26 }, (_, i) => (
      <path key={i} vectorEffect="non-scaling-stroke" d={curve(80, (t) => [t * 800, i * 16 + 26 * Math.sin(t * 9 + i * 0.22)])} />
    ))}
  </svg>
))

/** In-app dialog: a native confirm() would freeze the projection window's countdown too. */
export function Modal({ title, children, confirm = 'Confirmar', danger, onConfirm, onClose }: {
  title: string; children?: ReactNode; confirm?: string; danger?: boolean; onConfirm: () => void; onClose: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => ref.current?.showModal(), [])
  return (
    <dialog ref={ref} onClose={onClose} className="m-auto w-[min(30rem,92vw)] rounded-xl bg-white p-6 text-noche backdrop:bg-noche/70">
      <h2 className="mb-2 text-2xl font-bold">{title}</h2>
      <div className="mb-6 text-lg">{children}</div>
      <div className="flex justify-end gap-3">
        <button className="btn" onClick={onClose}>Volver</button>
        <button className={`btn ${danger ? 'btn-red' : 'btn-green'}`} onClick={() => { onConfirm(); onClose() }}>{confirm}</button>
      </div>
    </dialog>
  )
}
