
'use client'
import { useMemo, useState, useEffect } from 'react'
import { generateTags } from '@/lib/generateTags'

const RANGES = [
  { label: '(1–5)', max: 5 },
  { label: '(5–10)', max: 10 },
  { label: '(10–15)', max: 15 },
  { label: '(15–20)', max: 20 },
  { label: '(20–25)', max: 25 },
  { label: '(25–30)', max: 30 },
  { label: '(30–35)', max: 35 },
  { label: '(35–40)', max: 40 },
]

export default function Page() {
  const [title, setTitle] = useState('')
  const [range, setRange] = useState(RANGES[2].max) // default 15
  const [loading, setLoading] = useState(false)
  const [tags, setTags] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  const csv = useMemo(() => tags.join(', '), [tags])

  async function handleGenerate(e?: React.FormEvent) {
    e?.preventDefault()
    setError(null); setLoading(true); setTags([]); setCopied(false)
    try { setTags(await generateTags({ title, count: range })) }
    catch (e: any) { setError(e?.message || 'Something went wrong') }
    finally { setLoading(false) }
  }

  function copy() {
    if (!tags.length) return
    navigator.clipboard.writeText(csv).then(()=>{
      setCopied(true)
      setTimeout(()=>setCopied(false), 1400)
    })
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-rose-50 via-white to-indigo-50 dark:from-slate-950 dark:via-slate-950 dark:to-slate-900">
      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6 md:py-14">
        {/* Header */}
        <div className="mb-8 flex items-center justify-between gap-4">
          <div>
            <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">
              <span className="bg-gradient-to-r from-rose-600 via-fuchsia-600 to-indigo-600 bg-clip-text text-transparent">YouTube Tag Genie</span>
            </h1>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">Enter a title → get <strong>high‑demand</strong>, <strong>relevant</strong> tags.</p>
          </div>
          <span className="hidden rounded-full border border-slate-200 bg-white/70 px-3 py-1 text-xs font-medium shadow-sm dark:border-slate-800 dark:bg-slate-900 md:inline-block">Powered by Foxside</span>
        </div>

        {/* Input Card */}
        <form onSubmit={handleGenerate} className="rounded-3xl border border-slate-200/70 bg-white/80 p-5 shadow-xl backdrop-blur-lg dark:border-slate-800/70 dark:bg-slate-900/70">
          <label className="block">
            <span className="block text-sm font-medium text-slate-700 dark:text-slate-300">Video Title</span>
            <input
              value={title}
              onChange={(e)=>setTitle(e.target.value)}
              placeholder="e.g. Samsung S25 Ultra vs iPhone 16 camera test"
              className="mt-2 w-full rounded-2xl border border-slate-300 bg-white/90 px-4 py-3 text-base shadow-sm focus:ring-2 focus:ring-indigo-500 dark:border-slate-700 dark:bg-slate-900"
            />
          </label>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="block text-sm font-medium text-slate-700 dark:text-slate-300">How many tags?</span>
              <select
                value={range}
                onChange={(e)=>setRange(Number(e.target.value))}
                className="mt-2 w-full rounded-2xl border border-slate-300 bg-white/90 px-4 py-2 text-base shadow-sm focus:ring-2 focus:ring-indigo-500 dark:border-slate-700 dark:bg-slate-900"
              >
                {RANGES.map(r=>(<option key={r.max} value={r.max}>{r.label}</option>))}
              </select>
              <p className="mt-1 text-xs text-slate-500">We’ll generate the upper end of the selected range (e.g., 15 for (10–15)).</p>
            </label>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button type="submit" disabled={!title||loading} className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-600 to-fuchsia-600 px-5 py-2.5 text-white shadow-lg transition hover:brightness-110 disabled:opacity-50">
              {loading ? 'Generating…' : 'Generate tags'}
            </button>

            {tags.length>0 && (
              <button type="button" onClick={copy} className="inline-flex items-center gap-2 rounded-2xl border border-slate-300 bg-white/80 px-5 py-2.5 text-slate-700 shadow-sm transition hover:bg-white dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-200 dark:hover:bg-slate-900">
                Copy comma-separated
              </button>
            )}
          </div>

          {error && <p className="mt-3 text-sm text-rose-600">{error}</p>}
        </form>

        {/* Results Card */}
        {tags.length>0 && (
          <section className="mt-6 rounded-3xl border border-slate-200/70 bg-white/80 p-5 shadow-inner dark:border-slate-800/70 dark:bg-slate-900/70">
            <div className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Tags</div>
            <div className="flex flex-wrap gap-2">
              {tags.map((t,i)=>(
                <span key={i} className="rounded-full bg-slate-100 px-3 py-1 text-sm text-slate-800 shadow-sm dark:bg-slate-800 dark:text-slate-100">{t}</span>
              ))}
            </div>
            <textarea readOnly value={csv} className="mt-4 w-full rounded-xl border border-slate-300 bg-white/90 p-3 text-sm dark:border-slate-700 dark:bg-slate-900" rows={3}/>
          </section>
        )}

        {/* Toast */}
        <div className={`pointer-events-none fixed inset-x-0 top-4 mx-auto w-fit transition-all ${copied?'opacity-100 translate-y-0':'opacity-0 -translate-y-2'}`}>
          <div className="rounded-full bg-slate-900/90 px-4 py-2 text-xs text-white shadow-lg dark:bg-slate-200/90 dark:text-slate-900">Copied</div>
        </div>
      </main>
    </div>
  )
}
