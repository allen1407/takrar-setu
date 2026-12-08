import { AlertTriangle, ArrowRight, Check, CheckCircle2, Copy, Loader2, Mic, RotateCcw, ShieldCheck, Square } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Eyebrow, Pill, Speaker, cx } from '../components/Chrome'
import { MAX_SECONDS, useRecorder, type Rec } from '../components/useRecorder'
import { ApiError, errorText, register, transcribe, type Grievance } from '../lib/api'
import { mrNum, useLang } from '../lib/lang'

const NA = 'नमूद नाही'
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

const Field = ({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) => (
  <label className="block"><span className="mb-1.5 block text-[13px] font-bold text-muted">{label}</span>{children}
    {error && <span role="alert" className="mt-1.5 flex items-center gap-1.5 text-[13px] font-semibold text-bad"><AlertTriangle className="size-3.5" />{error}</span>}</label>
)
const inputCls = 'h-12 w-full rounded-2xl border border-line bg-white px-4 text-[16px] font-semibold placeholder:font-normal placeholder:text-faint transition focus:border-saffron focus:outline-none focus:ring-4 focus:ring-saffron/15'

function Banner({ audio, children }: { audio: string; children: React.ReactNode }) {
  return <div className="flex items-center gap-3 rounded-2xl bg-saffron-soft px-4 py-3.5"><p className="flex-1 text-[15px] font-semibold text-saffron-ink">{children}</p><Speaker src={`/api/speak/${audio}`} /></div>
}

export default function Report() {
  const { t, lang } = useLang()
  const [step, setStep] = useState(0)
  const [consent, setConsent] = useState(false)
  const [name, setName] = useState(''); const [phone, setPhone] = useState(''); const [village, setVillage] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [rec, setRec] = useState<Rec | null>(null)
  const [recError, setRecError] = useState<string | null>(null)
  const [working, setWorking] = useState<null | 'transcribing' | 'registering'>(null)
  const [transcript, setTranscript] = useState('')
  const [audioId, setAudioId] = useState(''); const [confidence, setConfidence] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<Grievance | null>(null)
  const [copied, setCopied] = useState(false)
  const top = useRef<HTMLDivElement>(null)

  useEffect(() => { top.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }, [step])

  const onDone = useCallback((r: Rec) => { setRec((o) => { if (o) URL.revokeObjectURL(o.url); return r }); setRecError(null) }, [])
  const onRecError = useCallback((c: string) => setRecError(({
    unsupported: t('या ब्राउझरमध्ये आवाज रेकॉर्ड होत नाही. Chrome, Edge किंवा Safari वापरा.', 'Voice recording is not supported in this browser. Use Chrome, Edge or Safari.'),
    blocked: t('माइकची परवानगी बंद आहे. ब्राउझर सेटिंगमध्ये परवानगी द्या आणि पुन्हा प्रयत्न करा.', 'Microphone access is blocked. Allow it in your browser settings and try again.'),
    nomic: t('या उपकरणावर माइक सापडला नाही.', 'No microphone was found on this device.'),
    busy: t('माइक सुरू करता आला नाही. दुसरे अॅप माइक वापरत नाही ना ते पाहा.', 'The microphone could not be started. Check that no other app is using it.'),
    short: t('रेकॉर्डिंग खूप लहान आहे. थोडे सविस्तर सांगा.', 'That recording was too short. Please say a little more.'),
    unreadable: t('रेकॉर्डिंग वाचता आले नाही. पुन्हा प्रयत्न करा.', 'The recording could not be read. Please try again.'),
  } as Record<string, string>)[c]), [t])
  const r = useRecorder(onDone, onRecError)

  const stepsMeta = [[t('माहिती', 'Details'), t('नाव आणि संमती', 'Name and consent')], [t('बोला', 'Speak'), t('मराठीत सांगा', 'Say it in Marathi')], [t('तपासा', 'Check'), t('मजकूर पाहा', 'Review the text')], [t('नोंद', 'Done'), t('क्रमांक मिळवा', 'Get your number')]]
  const num = (i: number) => (lang === 'mr' ? mrNum(i + 1) : String(i + 1))

  const next1 = () => {
    const e: Record<string, string> = {}
    if (name.trim().length < 2) e.name = t('तुमचे पूर्ण नाव टाका.', 'Enter your full name.')
    const d = phone.replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '')
    if (!/^[6-9]\d{9}$/.test(d)) e.phone = t('१० अंकी वैध मोबाईल क्रमांक टाका.', 'Enter a valid 10-digit mobile number.')
    if (!consent) e.consent = t('पुढे जाण्यासाठी संमती द्या.', 'Please give consent to continue.')
    setErrors(e)
    if (!Object.keys(e).length) setStep(1)
  }

  const goReview = async () => {
    if (!rec) return
    setError(null); setWorking('transcribing')
    try {
      const res = await transcribe(rec.blob)
      setTranscript(res.transcript); setConfidence(res.confidence); setStep(2)
    } catch (e) { setError(errorText(e, lang)) } finally { setWorking(null) }
  }

  const submit = async () => {
    setError(null); setWorking('registering')
    try {
      const g = await register({ name: name.trim(), phone, village: village.trim(), transcript: transcript.trim(), audio: rec?.blob ?? null, confidence, consent })
      setResult(g); setStep(3)
    } catch (e) {
      const field = e instanceof ApiError ? e.field : undefined
      if (field === 'name' || field === 'phone') { setErrors({ [field]: errorText(e, lang) }); setStep(0) } else setError(errorText(e, lang))
    } finally { setWorking(null) }
  }

  const reset = () => {
    if (rec) URL.revokeObjectURL(rec.url)
    setRec(null); setTranscript(''); setAudioId(''); setResult(null); setError(null); setRecError(null); setName(''); setPhone(''); setVillage(''); setConsent(false); setErrors({}); setStep(0)
  }

  const tips = [t('समस्या काय आहे', 'What the problem is'), t('कुठे आहे (गाव / वाडी)', 'Where (village / area)'), t('किती दिवसांपासून', 'Since when'), t('तुम्हाला काय हवे', 'What you want done')]
  const prio: Record<string, 'bad' | 'warn' | 'saffron' | 'neutral'> = { critical: 'bad', high: 'warn', medium: 'saffron', low: 'neutral' }

  return (
    <div className="mx-auto max-w-6xl px-4 pb-6 pt-28 sm:px-6 sm:pt-32">
      <Eyebrow>{t('मार्गदर्शित नोंद · ४ पायऱ्या', 'Guided · 4 steps')}</Eyebrow>
      <h1 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-5xl">{t('चला, तुमची तक्रार नोंदवूया.', "Let's register your grievance.")}</h1>
      <p className="mt-3 max-w-2xl text-lg text-muted">{t('पायऱ्या पाळा. प्रत्येक सूचनेसाठी स्पीकर बटण आहे, वाचण्याऐवजी मराठीत ऐका.', 'Follow the steps. Every instruction has a speaker button, so you can listen in Marathi instead of reading.')}</p>

      <div ref={top} className="mt-8 grid scroll-mt-24 gap-5 lg:grid-cols-[260px_1fr]">
        <ol className="flex gap-2 overflow-x-auto lg:flex-col lg:overflow-visible" aria-label={t('पायऱ्या', 'Steps')}>
          {stepsMeta.map(([a, b], i) => (
            <li key={a} aria-current={i === step ? 'step' : undefined} className={cx('flex min-w-[170px] items-center gap-3 rounded-2xl border bg-white p-3.5 transition lg:min-w-0', i === step ? 'border-saffron/60 shadow-soft' : 'border-line opacity-80')}>
              <span className={cx('grid size-10 shrink-0 place-items-center rounded-full text-base font-extrabold', i < step ? 'bg-ok text-white' : i === step ? 'btn-saffron text-white' : 'bg-black/[.06] text-muted')}>{i < step ? <Check className="size-4" /> : num(i)}</span>
              <span className="leading-tight"><span className="block font-extrabold">{a}</span><span className="text-[13px] text-muted">{b}</span></span>
            </li>))}
        </ol>

        <section className="min-w-0 rounded-[28px] border border-line bg-white p-5 shadow-soft sm:p-7">
          {/* ---------- 1: details & consent ---------- */}
          {step === 0 && (
            <div className="space-y-5 rise">
              <Banner audio="intro">{t('तुमचे नाव आणि मोबाईल क्रमांक टाका, आणि संमती द्या.', 'Enter your name and mobile number, and give consent.')}</Banner>
              <div className="flex items-start gap-3 rounded-2xl border border-line p-4">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-ok-soft text-ok"><ShieldCheck className="size-5" /></span>
                <div className="flex-1"><p className="font-extrabold">{t('सुरू करण्यापूर्वी', 'Before you start')}</p><p className="mt-0.5 text-[14px] text-muted">{t('तुमचा आवाज फक्त तुमची तक्रार नोंदवण्यासाठी वापरला जातो. तो फक्त संबंधित अधिकाऱ्यांना ऐकता येतो.', 'Your voice is used only to register your grievance. Only the concerned officers can hear it.')}</p></div>
                <Speaker src="/api/speak/consent" />
              </div>
              <button type="button" role="checkbox" aria-checked={consent} onClick={() => setConsent(!consent)}
                className={cx('flex w-full items-center gap-3 rounded-2xl border p-4 text-left font-extrabold transition', consent ? 'border-ok/40 bg-ok-soft text-ok' : 'border-line bg-white hover:bg-black/[.02]')}>
                <span className={cx('grid size-6 place-items-center rounded-lg border-2', consent ? 'border-ok bg-ok text-white' : 'border-faint')}>{consent && <Check className="size-4" strokeWidth={3} />}</span>
                {t('मी सहमत आहे', 'I agree')}
              </button>
              {errors.consent && <p role="alert" className="-mt-2 flex items-center gap-1.5 text-[13px] font-semibold text-bad"><AlertTriangle className="size-3.5" />{errors.consent}</p>}
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label={t('पूर्ण नाव *', 'Full name *')} error={errors.name}><input className={inputCls} lang="mr" value={name} onChange={(e) => setName(e.target.value)} placeholder={t('तुमचे नाव', 'Your name')} autoComplete="name" maxLength={80} /></Field>
                <Field label={t('मोबाईल क्रमांक *', 'Mobile number *')} error={errors.phone}><input className={inputCls} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="98765 43210" type="tel" inputMode="tel" autoComplete="tel" maxLength={16} /></Field>
              </div>
              <Field label={t('गाव / वाडी (ऐच्छिक)', 'Village / area (optional)')}><input className={inputCls} lang="mr" value={village} onChange={(e) => setVillage(e.target.value)} maxLength={80} /></Field>
              <button onClick={next1} className="btn-saffron flex h-14 w-full items-center justify-center gap-2 rounded-full text-[16px] font-bold text-white">{t('पुढे: तक्रार बोला', 'Next: speak your grievance')}<ArrowRight className="size-5" /></button>
            </div>
          )}

          {/* ---------- 2: record ---------- */}
          {step === 1 && (
            <div className="space-y-5 rise">
              <Banner audio="record">{t('मोठ्या माइक बटणावर दाबा आणि तुमची तक्रार मराठीत सांगा. सांगून झाल्यावर पुन्हा दाबा.', 'Press the big microphone and tell your grievance in Marathi. Press it again when you finish.')}</Banner>
              <div className="flex flex-col items-center gap-4 rounded-3xl bg-black/[.025] px-4 py-8">
                {!rec || r.recording ? (
                  <>
                    <div className="relative">
                      {r.recording && <span className="mic-ring absolute inset-0 rounded-full bg-saffron" />}
                      <button onClick={r.recording ? r.stop : r.start} disabled={r.busy || working !== null} aria-label={r.recording ? t('रेकॉर्डिंग थांबवा', 'Stop recording') : t('रेकॉर्डिंग सुरू करा', 'Start recording')}
                        className={cx('btn-saffron relative grid size-28 place-items-center rounded-full text-white shadow-pop disabled:opacity-60', r.recording && '!bg-none bg-bad')}>
                        {r.busy ? <Loader2 className="size-10 animate-spin" /> : r.recording ? <Square className="size-9 fill-white" /> : <Mic className="size-12" />}
                      </button>
                    </div>
                    <div className="flex h-10 items-center gap-[3px]" aria-hidden>{r.levels.map((l, i) => <span key={i} className={cx('w-[4px] rounded-full transition-[height]', r.recording ? 'bg-saffron' : 'bg-black/[.12]')} style={{ height: `${Math.round(l * 100)}%`, minHeight: 4 }} />)}</div>
                    <p className="text-[15px] font-extrabold" role="status">{r.busy ? t('रेकॉर्डिंग तयार करत आहोत…', 'Preparing your recording…') : r.recording ? `${t('रेकॉर्ड होत आहे', 'Recording')}… ${mmss(r.seconds)} / ${mmss(MAX_SECONDS)}` : t('सुरू करण्यासाठी माइक दाबा', 'Press the microphone to start')}</p>
                  </>
                ) : (
                  <div className="w-full max-w-md space-y-4 text-center">
                    <p className="flex items-center justify-center gap-2 font-extrabold text-ok"><CheckCircle2 className="size-5" />{t('रेकॉर्डिंग तयार', 'Recording ready')} · {mmss(rec.duration)}</p>
                    <audio controls src={rec.url} className="w-full" aria-label={t('तुमचे रेकॉर्डिंग ऐका', 'Listen to your recording')} />
                  </div>
                )}
              </div>
              {!rec && !r.recording && (
                <div><p className="mb-2 text-[13px] font-bold text-muted">{t('बोलताना सांगा:', 'While speaking, mention:')}</p><div className="flex flex-wrap gap-2">{tips.map((x) => <span key={x} className="rounded-full bg-black/[.05] px-3.5 py-1.5 text-[14px] font-semibold">{x}</span>)}</div></div>
              )}
              {recError && <p role="alert" className="flex items-start gap-2 rounded-2xl bg-bad-soft px-4 py-3 text-[14px] font-semibold text-bad"><AlertTriangle className="mt-0.5 size-4 shrink-0" />{recError}</p>}
              {error && <p role="alert" className="flex items-start gap-2 rounded-2xl bg-bad-soft px-4 py-3 text-[14px] font-semibold text-bad"><AlertTriangle className="mt-0.5 size-4 shrink-0" />{error}</p>}
              <div className="flex flex-wrap gap-3">
                <button onClick={() => { setStep(0); setError(null) }} className="btn-soft h-14 rounded-full bg-black/[.05] px-6 font-bold hover:bg-black/[.08]">{t('मागे', 'Back')}</button>
                {rec && !r.recording && <button onClick={() => { URL.revokeObjectURL(rec.url); setRec(null); setError(null) }} className="btn-soft flex h-14 items-center gap-2 rounded-full bg-black/[.05] px-6 font-bold hover:bg-black/[.08]"><RotateCcw className="size-4" />{t('पुन्हा रेकॉर्ड करा', 'Record again')}</button>}
                <button onClick={goReview} disabled={!rec || r.recording || working !== null} className="btn-saffron flex h-14 min-w-[200px] flex-1 items-center justify-center gap-2 rounded-full font-bold text-white disabled:opacity-50">
                  {working === 'transcribing' ? <><Loader2 className="size-5 animate-spin" />{t('मजकुरात बदलत आहोत…', 'Turning it into text…')}</> : <>{t('पुढे: मजकूर तपासा', 'Next: check the text')}<ArrowRight className="size-5" /></>}
                </button>
              </div>
            </div>
          )}

          {/* ---------- 3: review ---------- */}
          {step === 2 && (
            <div className="space-y-5 rise">
              <Banner audio="review">{t('आम्ही तुमचे बोलणे असे समजलो. चूक असल्यास दुरुस्त करा, मग तक्रार नोंदवा.', 'This is what we understood. Fix any mistake, then register your grievance.')}</Banner>
              <Field label={t('तुम्ही असे म्हणालात', 'What you said')}>
                <textarea lang="mr" rows={7} value={transcript} onChange={(e) => setTranscript(e.target.value)} maxLength={4000}
                  className="w-full resize-y rounded-2xl border border-line bg-white px-4 py-3.5 text-[17px] leading-relaxed transition focus:border-saffron focus:outline-none focus:ring-4 focus:ring-saffron/15" />
              </Field>
              <p className="text-[13px] text-muted">{t('हा मजकूर मराठीतच हवा. शब्द चुकले असतील तर इथे बदला.', 'The text must stay in Marathi. Change any wrong words here.')}</p>
              <dl className="grid gap-2 rounded-2xl bg-black/[.03] p-4 text-[14px] sm:grid-cols-3">
                <div><dt className="text-muted">{t('नाव', 'Name')}</dt><dd className="font-extrabold" lang="mr">{name}</dd></div>
                <div><dt className="text-muted">{t('मोबाईल', 'Mobile')}</dt><dd className="font-extrabold">+91 XXXXX {phone.replace(/\D/g, '').slice(-5)}</dd></div>
                <div><dt className="text-muted">{t('गाव / वाडी', 'Village / area')}</dt><dd className="font-extrabold" lang="mr">{village || '—'}</dd></div>
              </dl>
              {error && <p role="alert" className="flex items-start gap-2 rounded-2xl bg-bad-soft px-4 py-3 text-[14px] font-semibold text-bad"><AlertTriangle className="mt-0.5 size-4 shrink-0" />{error}</p>}
              <div className="flex flex-wrap gap-3">
                <button onClick={() => { setStep(1); setError(null) }} className="btn-soft h-14 rounded-full bg-black/[.05] px-6 font-bold hover:bg-black/[.08]">{t('पुन्हा बोला', 'Speak again')}</button>
                <button onClick={submit} disabled={working !== null || transcript.trim().length < 10} className="btn-saffron flex h-14 min-w-[200px] flex-1 items-center justify-center gap-2 rounded-full font-bold text-white disabled:opacity-50">
                  {working === 'registering' ? <><Loader2 className="size-5 animate-spin" />{t('तक्रार नोंदवत आहोत…', 'Registering…')}</> : <>{t('तक्रार नोंदवा', 'Register grievance')}<Check className="size-5" /></>}
                </button>
              </div>
            </div>
          )}

          {/* ---------- 4: done ---------- */}
          {step === 3 && result && (
            <div className="space-y-5 rise">
              <div className="rounded-3xl bg-ok-soft p-5">
                <p className="flex items-center gap-2 font-extrabold text-ok"><CheckCircle2 className="size-5" />{t('तुमची तक्रार नोंदवली गेली आहे', 'Your grievance has been registered')}</p>
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <p className="font-mono text-3xl font-extrabold tracking-tight sm:text-4xl">{result.grievance_id}</p>
                  <Speaker src={`/api/grievances/${result.grievance_id}/speak`} label={t('क्रमांक मराठीत ऐका', 'Hear the number in Marathi')} />
                  <button onClick={() => { navigator.clipboard?.writeText(result.grievance_id); setCopied(true); setTimeout(() => setCopied(false), 1800) }} className="btn-soft flex h-10 items-center gap-1.5 rounded-full border border-line bg-white px-3.5 text-[13px] font-bold">
                    {copied ? <Check className="size-4 text-ok" /> : <Copy className="size-4" />}{copied ? t('कॉपी झाले', 'Copied') : t('कॉपी', 'Copy')}</button>
                </div>
                <p className="mt-2 text-[14px] text-ok/90">{t('हा क्रमांक लिहून ठेवा. तुम्हाला ', 'Keep this number safe. We will contact you on ')}{result.phone_masked}{t(' वर संपर्क केला जाईल.', '.')}</p>
              </div>

              {result.analysis_mode === 'manual-review' && <p role="status" className="rounded-2xl bg-warn-soft px-4 py-3 text-[14px] font-semibold text-warn">{t('स्वयंचलित विश्लेषण सध्या उपलब्ध नव्हते; तुमची तक्रार जतन झाली आहे आणि अधिकारी ती स्वतः तपासतील.', 'Automatic analysis was unavailable; your grievance is saved and an officer will review it manually.')}</p>}

              <div className="rounded-3xl border border-line p-5">
                <div className="flex flex-wrap items-center gap-2"><Pill tone="saffron">{lang === 'mr' ? result.category.mr : result.category.en}</Pill><Pill tone={prio[result.priority.key] ?? 'neutral'}>{lang === 'mr' ? result.priority.mr : result.priority.en}</Pill></div>
                <p className="mt-3 text-[17px] font-semibold leading-relaxed" lang="mr">{result.summary_mr}</p>
                <dl className="mt-4 grid gap-3 text-[14px] sm:grid-cols-2">
                  {([[t('विभाग', 'Department'), lang === 'mr' ? result.department.mr : result.department.en], [t('ठिकाण', 'Location'), result.location], [t('कालावधी', 'Duration'), result.duration], [t('अपेक्षित कारवाई', 'Action requested'), result.requested_action]] as [string, string][]).map(([k, v]) => (
                    <div key={k} className="rounded-2xl bg-black/[.03] px-4 py-3"><dt className="text-[12px] font-bold text-muted">{k}</dt><dd className={cx('mt-0.5 font-extrabold', v === NA && 'font-semibold text-faint')} lang="mr">{v === NA ? t(NA, 'Not stated') : v}</dd></div>))}
                </dl>
                <details className="mt-4 text-[14px]"><summary className="cursor-pointer font-bold text-saffron-ink">{t('इंग्रजी भाषांतर (अधिकाऱ्यांसाठी)', 'English translation (for officers)')}</summary><p className="mt-2 text-muted">{result.summary_en !== NA ? result.summary_en : ''} {result.transcript_english !== NA ? result.transcript_english : ''}</p></details>
              </div>
              <button onClick={reset} className="btn-soft flex h-14 items-center gap-2 rounded-full bg-black/[.05] px-7 font-bold hover:bg-black/[.08]"><RotateCcw className="size-4" />{t('नवीन तक्रार नोंदवा', 'Register another grievance')}</button>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
