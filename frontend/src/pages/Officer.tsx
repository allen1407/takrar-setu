import { AlertTriangle, Loader2, Lock, Pause, Play, RefreshCw } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Eyebrow, Pill } from '../components/Chrome'
import { errorText, officerAudio, officerList, type Grievance } from '../lib/api'
import { useLang } from '../lib/lang'

const prio: Record<string, 'bad' | 'warn' | 'saffron' | 'neutral'> = { critical: 'bad', high: 'warn', medium: 'saffron', low: 'neutral' }

/** Minimal officer view: the key is checked by the server on every request. */
export default function Officer() {
  const { t, lang } = useLang()
  const [key, setKey] = useState(() => { try { return sessionStorage.getItem('officer-key') ?? '' } catch { return '' } })
  const [input, setInput] = useState('')
  const [rows, setRows] = useState<Grievance[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [playing, setPlaying] = useState<string | null>(null)
  const audio = useRef<HTMLAudioElement | null>(null)

  const load = useCallback(async (k: string) => {
    setLoading(true); setError(null)
    try { setRows(await officerList(k)); try { sessionStorage.setItem('officer-key', k) } catch { /* ignore */ } setKey(k) }
    catch (e) { setError(errorText(e, lang)); setRows(null); setKey(''); try { sessionStorage.removeItem('officer-key') } catch { /* ignore */ } }
    finally { setLoading(false) }
  }, [lang])
  useEffect(() => { if (key) load(key) /* eslint-disable-next-line */ }, [])

  const play = async (id: string) => {
    if (playing === id) { audio.current?.pause(); setPlaying(null); return }
    try {
      const url = URL.createObjectURL(await officerAudio(id, key))
      audio.current?.pause(); const a = new Audio(url); audio.current = a; a.onended = () => setPlaying(null); await a.play(); setPlaying(id)
    } catch (e) { setError(errorText(e, lang)) }
  }

  return (
    <div className="mx-auto max-w-5xl px-4 pb-6 pt-28 sm:px-6 sm:pt-32">
      <Eyebrow>{t('अधिकारी दृश्य', 'Officer view')}</Eyebrow>
      <h1 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">{t('नोंदवलेल्या तक्रारी', 'Registered grievances')}</h1>
      {!rows ? (
        <form className="mt-6 max-w-sm space-y-3" onSubmit={(e) => { e.preventDefault(); load(input) }}>
          <label className="block text-[13px] font-bold text-muted">{t('अधिकारी किल्ली', 'Officer key')}
            <div className="relative mt-1.5"><Lock className="absolute left-4 top-1/2 size-4 -translate-y-1/2 text-faint" /><input type="password" value={input} onChange={(e) => setInput(e.target.value)} className="h-12 w-full rounded-2xl border border-line bg-white pl-11 pr-4 text-[16px] focus:border-saffron focus:outline-none focus:ring-4 focus:ring-saffron/15" autoComplete="off" /></div></label>
          {error && <p role="alert" className="flex items-center gap-2 text-[14px] font-semibold text-bad"><AlertTriangle className="size-4" />{error}</p>}
          <button disabled={!input || loading} className="btn-saffron flex h-12 w-full items-center justify-center gap-2 rounded-full font-bold text-white disabled:opacity-50">{loading && <Loader2 className="size-4 animate-spin" />}{t('उघडा', 'Open')}</button>
        </form>
      ) : (
        <>
          <div className="mt-4 flex items-center justify-between"><p className="text-muted">{rows.length} {t('तक्रारी', 'grievances')}</p><button onClick={() => load(key)} className="btn-soft flex items-center gap-2 rounded-full bg-black/[.05] px-4 py-2 text-sm font-bold"><RefreshCw className={loading ? 'size-4 animate-spin' : 'size-4'} />{t('रिफ्रेश', 'Refresh')}</button></div>
          {error && <p role="alert" className="mt-3 text-[14px] font-semibold text-bad">{error}</p>}
          <ul className="mt-4 space-y-3">
            {rows.length === 0 && <li className="rounded-3xl border border-line bg-white p-8 text-center text-muted">{t('अजून कोणतीही तक्रार नाही.', 'No grievances yet.')}</li>}
            {rows.map((g) => (
              <li key={g.grievance_id} className="rounded-3xl border border-line bg-white p-5 shadow-soft">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2"><span className="font-mono text-lg font-extrabold">{g.grievance_id}</span><Pill tone="saffron">{lang === 'mr' ? g.category.mr : g.category.en}</Pill><Pill tone={prio[g.priority.key] ?? 'neutral'}>{lang === 'mr' ? g.priority.mr : g.priority.en}</Pill>{g.analysis_mode === 'manual-review' && <Pill tone="warn">{t('हातून तपासा', 'Manual review')}</Pill>}</div>
                  {g.has_audio && <button onClick={() => play(g.grievance_id)} className="btn-soft flex items-center gap-2 rounded-full border border-line px-4 py-2 text-sm font-bold">{playing === g.grievance_id ? <Pause className="size-4" /> : <Play className="size-4" />}{t('आवाज ऐका', 'Play voice')}</button>}
                </div>
                <p className="mt-2 text-[13px] text-muted"><span lang="mr">{g.name}</span> · {g.phone} {g.village && <>· <span lang="mr">{g.village}</span></>} · {new Date(g.submitted_at).toLocaleString('en-IN')}</p>
                <p className="mt-3 text-[16px] font-semibold" lang="mr">{g.summary_mr}</p>
                <details className="mt-2 text-[14px]"><summary className="cursor-pointer font-bold text-saffron-ink">{t('पूर्ण मजकूर आणि इंग्रजी', 'Full text and English')}</summary>
                  <p className="mt-2 leading-relaxed" lang="mr">{g.transcript}</p><p className="mt-2 text-muted">{g.transcript_english}</p>
                  <p className="mt-2 text-muted">{t('विभाग', 'Department')}: {lang === 'mr' ? g.department.mr : g.department.en} · {t('ठिकाण', 'Location')}: <span lang="mr">{g.location}</span> · {t('कालावधी', 'Duration')}: <span lang="mr">{g.duration}</span></p></details>
              </li>))}
          </ul>
        </>
      )}
    </div>
  )
}
