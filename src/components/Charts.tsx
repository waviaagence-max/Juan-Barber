import { useState } from 'react'

export type Bucket = { key: string; label: string; value: number; tip?: string }

function niceMax(v: number, integer = false) {
  if (integer) return v <= 2 ? 2 : v <= 4 ? 4 : v <= 6 ? 6 : v <= 10 ? 10 : Math.ceil(v / 10) * 10
  if (v <= 0) return 1
  const p = Math.pow(10, Math.floor(Math.log10(v)))
  const n = v / p
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p
}

export function Bars({ data, fmt, height = 176, minMax = 1, integer = false, empty = 'Sin datos en este periodo.' }: { data: Bucket[]; fmt: (v: number) => string; height?: number; minMax?: number; integer?: boolean; empty?: string }) {
  const [hover, setHover] = useState<number | null>(null)
  const top = niceMax(Math.max(minMax, ...data.map((d) => d.value)), integer)
  const total = data.reduce((s, d) => s + d.value, 0)
  const step = data.length <= 14 ? 1 : data.length <= 31 ? 5 : Math.ceil(data.length / 6)
  const showLabel = (i: number) => step === 1 || i === 0 || (i + 1) % step === 0
  const h = hover != null ? data[hover] : null

  return (
    <div>
      <div className="flex gap-2">
        <div className="relative w-9 shrink-0 text-right text-[11px] tabular-nums text-zinc-500" style={{ height }} aria-hidden>
          <span className="absolute right-0 top-0 -translate-y-1/2">{fmt(top)}</span>
          <span className="absolute right-0 top-1/2 -translate-y-1/2">{fmt(top / 2)}</span>
          <span className="absolute bottom-0 right-0 translate-y-1/2">0</span>
        </div>
        <div className="relative min-w-0 flex-1" style={{ height }} onPointerLeave={() => setHover(null)}>
          <div className="pointer-events-none absolute inset-x-0 top-0 border-t border-dashed border-white/[0.07]" />
          <div className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-dashed border-white/[0.07]" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 border-t border-white/[0.14]" />
          {total === 0 && <p className="absolute inset-0 flex items-center justify-center text-sm text-zinc-500">{empty}</p>}
          <div className="absolute inset-0 flex items-end gap-[2px]">
            {data.map((d, i) => (
              <button
                key={d.key}
                type="button"
                tabIndex={d.value ? 0 : -1}
                aria-label={`${d.tip ?? d.label}: ${fmt(d.value)}`}
                onPointerEnter={() => setHover(i)}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
                onClick={() => setHover(i)}
                className="flex h-full min-w-0 flex-1 cursor-default items-end justify-center !rounded-none !outline-none"
              >
                {d.value > 0 && (
                  <span
                    className="bar-grow block w-full max-w-[28px] rounded-t-[4px] bg-accent transition-opacity duration-150"
                    style={{ height: `${Math.max(2, (d.value / top) * 100)}%`, opacity: hover == null || hover === i ? 1 : 0.4, animationDelay: `${Math.min(i * 18, 400)}ms` }}
                  />
                )}
              </button>
            ))}
          </div>
          {h && hover != null && (
            <div
              className="pointer-events-none absolute z-10 -translate-x-1/2 whitespace-nowrap rounded-xl border border-white/10 bg-ink-700 px-3 py-2 text-center shadow-2xl"
              style={{ left: `${Math.min(88, Math.max(12, ((hover + 0.5) / data.length) * 100))}%`, bottom: `calc(${Math.max(2, (h.value / top) * 100)}% + 8px)` }}
              role="status"
            >
              <span className="block text-[11px] text-zinc-400">{h.tip ?? h.label}</span>
              <span className="block text-[15px] font-bold tabular-nums text-white">{fmt(h.value)}</span>
            </div>
          )}
        </div>
      </div>
      <div className="ml-11 mt-1.5 flex gap-[2px]" aria-hidden>
        {data.map((d, i) => (
          <span key={d.key} className={`min-w-0 flex-1 overflow-visible whitespace-nowrap text-center text-[11px] ${hover === i ? 'text-white' : 'text-zinc-500'}`}>
            {showLabel(i) ? d.label : ''}
          </span>
        ))}
      </div>
      <table className="sr-only">
        <tbody>
          {data.map((d) => (
            <tr key={d.key}>
              <th scope="row">{d.tip ?? d.label}</th>
              <td>{fmt(d.value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function RankBars({ data, fmt, empty = 'Sin datos en este periodo.' }: { data: { key: string; label: string; value: number; note?: string }[]; fmt: (v: number) => string; empty?: string }) {
  const top = Math.max(1, ...data.map((d) => d.value))
  if (!data.length) return <p className="text-sm text-zinc-500">{empty}</p>
  return (
    <ul className="space-y-3">
      {data.map((d, i) => (
        <li key={d.key}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate">
              {d.label} {d.note && <span className="text-zinc-500">{d.note}</span>}
            </span>
            <span className="shrink-0 font-semibold tabular-nums">{fmt(d.value)}</span>
          </div>
          <div className="mt-1.5 h-2 rounded-full bg-white/[0.06]">
            <div className="bar-grow-x h-full rounded-full bg-accent" style={{ width: `${Math.max(2, (d.value / top) * 100)}%`, animationDelay: `${i * 60}ms` }} />
          </div>
        </li>
      ))}
    </ul>
  )
}
