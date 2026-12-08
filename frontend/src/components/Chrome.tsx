import { ArrowUpRight, Loader2, Mic, Volume2 } from 'lucide-react'
import { useRef, useState, type ReactNode } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { useLang } from '../lib/lang'

export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(' ')

export function Backdrop() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="absolute -left-40 -top-40 size-[640px] rounded-full bg-[radial-gradient(closest-side,#ffe7cf,transparent)] opacity-80" />
      <div className="diamonds absolute inset-0" />
    </div>
  )
}

export const Logo = ({ className = 'size-10' }: { className?: string }) => (
  <span className={cx('btn-saffron grid shrink-0 place-items-center rounded-xl text-white', className)}><Mic className="size-1/2" strokeWidth={2.4} /></span>
)

function LangToggle() {
  const { lang, setLang } = useLang()
  return (
    <div className="flex rounded-full bg-black/[.05] p-1 text-[13px] font-bold" role="group" aria-label="Language">
      {(['en', 'mr'] as const).map((l) => (
        <button key={l} onClick={() => setLang(l)} aria-pressed={lang === l} className={cx('rounded-full px-3 py-1 transition', lang === l ? 'bg-white text-ink shadow-sm' : 'text-muted hover:text-ink')}>{l === 'en' ? 'EN' : 'मराठी'}</button>
      ))}
    </div>
  )
}

export function Nav() {
  const { t } = useLang()
  const link = ({ isActive }: { isActive: boolean }) => cx('rounded-full px-3.5 py-1.5 text-sm font-semibold transition', isActive ? 'bg-black/[.06] text-ink' : 'text-muted hover:text-ink')
  return (
    <header className="fixed left-1/2 top-3 z-40 w-[calc(100%-1.5rem)] max-w-5xl -translate-x-1/2">
      <div className="flex items-center justify-between gap-3 rounded-full border border-white/70 bg-white/80 py-2 pl-2.5 pr-2.5 shadow-soft backdrop-blur-xl">
        <Link to="/" className="flex items-center gap-2.5" aria-label="Takrar Setu home">
          <Logo />
          <span className="leading-tight"><span className="block text-[15px] font-extrabold">{t('तक्रार सेतू', 'Takrar Setu')}</span><span className="hidden text-xs text-muted sm:block">{t('मराठी आवाजातून तक्रार', 'Marathi voice grievances')}</span></span>
        </Link>
        <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
          <NavLink to="/" end className={link}>{t('मुख्यपृष्ठ', 'Home')}</NavLink>
          <NavLink to="/report" className={link}>{t('तक्रार नोंदवा', 'Report')}</NavLink>
        </nav>
        <div className="flex items-center gap-2">
          <LangToggle />
          <Link to="/report" className="btn-saffron hidden items-center gap-2 rounded-full py-2 pl-4 pr-2 text-sm font-bold text-white sm:flex">{t('तक्रार नोंदवा', 'Report now')}<span className="grid size-7 place-items-center rounded-full bg-white/25"><ArrowUpRight className="size-4" /></span></Link>
        </div>
      </div>
    </header>
  )
}

export function Footer() {
  const { t } = useLang()
  return (
    <footer className="mt-20 border-t border-line py-8 text-center text-[13px] text-muted">
      <p>{t('प्रोटोटाइप. हे अधिकृत शासकीय तक्रार माध्यम नाही; येथे दिलेला सर्व डेटा नमुना आहे.', 'Prototype. This is not an official government channel; all data shown is sample data.')}</p>
      <p className="mt-1"><Link to="/officer" className="font-semibold text-saffron-ink hover:underline">{t('अधिकारी प्रवेश', 'Officer access')}</Link></p>
    </footer>
  )
}

export function Eyebrow({ children }: { children: ReactNode }) {
  return <span className="inline-flex items-center gap-2 rounded-full bg-saffron-soft px-3.5 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.12em] text-saffron-ink"><span className="size-1.5 rounded-full bg-saffron" />{children}</span>
}

/** Speaker button: plays a server-generated Marathi voice prompt (Sarvam text-to-speech). */
export function Speaker({ src, label }: { src: string; label?: string }) {
  const { t } = useLang()
  const [state, setState] = useState<'idle' | 'loading' | 'playing' | 'error'>('idle')
  const audio = useRef<HTMLAudioElement | null>(null)
  const toggle = async () => {
    if (state === 'playing') { audio.current?.pause(); setState('idle'); return }
    setState('loading')
    try {
      const a = new Audio(src)
      audio.current = a
      a.onended = () => setState('idle')
      a.onerror = () => setState('error')
      await a.play()
      setState('playing')
    } catch { setState('error') }
  }
  return (
    <button type="button" onClick={toggle} aria-label={label ?? t('मराठीत ऐका', 'Listen in Marathi')} title={state === 'error' ? t('आवाज उपलब्ध नाही', 'Voice unavailable') : label ?? t('मराठीत ऐका', 'Listen in Marathi')}
      className={cx('btn-soft grid size-10 shrink-0 place-items-center rounded-full border border-line bg-white shadow-sm', state === 'error' ? 'text-bad' : 'text-saffron-ink hover:bg-saffron-soft')}>
      {state === 'loading' ? <Loader2 className="size-4 animate-spin" /> : <Volume2 className={cx('size-4', state === 'playing' && 'animate-pulse')} />}
    </button>
  )
}

export function Pill({ tone, children }: { tone: 'ok' | 'warn' | 'bad' | 'saffron' | 'neutral'; children: ReactNode }) {
  const m = { ok: 'bg-ok-soft text-ok', warn: 'bg-warn-soft text-warn', bad: 'bg-bad-soft text-bad', saffron: 'bg-saffron-soft text-saffron-ink', neutral: 'bg-black/[.05] text-muted' }[tone]
  return <span className={cx('inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[13px] font-bold', m)}>{children}</span>
}
