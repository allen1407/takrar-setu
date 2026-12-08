import { ArrowUpRight, AudioLines, CheckCheck, FileText, Lock, Mic, Search, Volume2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Eyebrow, Pill } from '../components/Chrome'
import { useLang, mrNum } from '../lib/lang'

export default function Home() {
  const { t, lang } = useLang()
  const n = (x: number) => (lang === 'mr' ? mrNum(x) : String(x))
  const features = [
    [Mic, t('मराठीत बोला. समजून घेतले जाईल.', 'Speak Marathi. Be understood.'), t('तुमचा आवाज Sarvam AI द्वारे मराठी मजकुरात बदलतो. गावाकडच्या बोलीतही.', 'Your voice becomes Marathi text through Sarvam AI, including everyday village speech.')],
    [FileText, t('नोंदवण्याआधी तपासा.', 'Check before you submit.'), t('आम्ही काय ऐकले ते तुम्हाला दिसते. चूक असेल तर तुम्ही दुरुस्त करता, मगच तक्रार नोंदवली जाते.', 'You see what we heard and fix any mistake before the grievance is registered.')],
    [Volume2, t('क्रमांक, मराठीत वाचून.', 'Your number, read aloud.'), t('तक्रार क्रमांकाचे अंक मराठी शब्दांत बोलून दाखवले जातात, म्हणजे एकही अंक चुकत नाही.', 'The grievance number is spoken in Marathi words, so one wrong digit never slips through.')],
    [Lock, t('खाजगी आणि संमतीने.', 'Private and with consent.'), t('आधी संमती घेतो. तुमचा आवाज फक्त संबंधित अधिकाऱ्यांना ऐकता येतो आणि मोबाईल क्रमांक लपवलेला दिसतो.', 'We ask consent first. Only the concerned officers can hear your voice, and your number is shown masked.')],
  ] as const
  const steps = [[t('बोला', 'Speak'), t('माइक दाबा आणि मराठीत तक्रार सांगा.', 'Press the mic and tell your grievance in Marathi.')], [t('समजून घेतो', 'Understand'), t('आवाज मराठी मजकुरात बदलतो.', 'Your voice becomes Marathi text.')], [t('तपासा', 'Check'), t('मजकूर वाचा, हवे तर दुरुस्त करा.', 'Read the text and correct it if needed.')], [t('नोंद', 'Register'), t('श्रेणी, विभाग आणि तातडी ठरते; क्रमांक मिळतो.', 'Category, department and urgency are set; you get a number.')]]

  return (
    <>
      <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 pb-10 pt-32 sm:px-6 lg:grid-cols-2 lg:pt-36">
        <div className="rise">
          <Eyebrow>{t('फक्त मराठी · आवाजातून नोंद', 'Marathi only · voice in, record out')}</Eyebrow>
          <h1 className="mt-5 text-[40px] font-extrabold leading-[1.1] tracking-tight sm:text-6xl">
            {t('तुमची तक्रार, तुमच्या ', 'Your grievance, in the ')}<span className="grad">{t('भाषेत.', 'language you speak.')}</span>
          </h1>
          <p className="mt-5 max-w-xl text-lg text-muted">{t('बोला आणि तक्रार नोंदवा. तुमचा आवाज मराठी मजकुरात बदलतो, तुम्ही तो तपासता, आणि तुमची तक्रार योग्य विभागासाठी नोंदवली जाते.', 'Speak, and your grievance is recorded. Your voice becomes Marathi text, you check it, and the grievance is registered for the right department.')}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/report" className="btn-saffron flex items-center gap-3 rounded-full py-3 pl-6 pr-3 text-[15px] font-bold text-white">{t('तक्रार नोंदवा', 'Report a grievance')}<span className="grid size-8 place-items-center rounded-full bg-white/25"><ArrowUpRight className="size-4" /></span></Link>
            <a href="#how" className="btn-soft flex items-center gap-3 rounded-full bg-black/[.05] py-3 pl-6 pr-3 text-[15px] font-bold hover:bg-black/[.08]">{t('कसे चालते', 'See how it works')}<span className="grid size-8 place-items-center rounded-full bg-black/[.06]"><ArrowUpRight className="size-4" /></span></a>
          </div>
          <dl className="mt-10 grid max-w-lg grid-cols-3 gap-4 text-sm">
            {[[t('मराठी', 'Marathi'), t('फक्त मराठीत बोला', 'Speak in Marathi only')], [t('संमती', 'Consent'), t('आधी संमती, मग नोंद', 'Consent first, then record')], [t('क्रमांक', 'Number'), t('मराठीत वाचून दाखवतो', 'Read back in Marathi')]].map(([a, b]) => (
              <div key={a}><dt className="text-lg font-extrabold">{a}</dt><dd className="text-muted">{b}</dd></div>))}
          </dl>
        </div>

        <div className="rise relative mx-auto w-full max-w-md [animation-delay:.12s]" aria-label={t('उदाहरण', 'Illustration')}>
          <div className="rounded-[32px] border border-white bg-white p-5 shadow-pop">
            <div className="flex items-center gap-3"><span className="btn-saffron grid size-10 place-items-center rounded-full text-white"><Mic className="size-4" /></span>
              <div className="flex h-8 flex-1 items-center gap-[3px]" aria-hidden>{Array.from({ length: 30 }, (_, i) => <span key={i} className="wave-bar w-[3px] flex-1 rounded-full bg-saffron" style={{ height: `${30 + ((i * 37) % 70)}%`, animationDelay: `${(i % 7) * 0.12}s` }} />)}</div></div>
            <p className="mt-4 rounded-2xl rounded-tr-md bg-ink px-4 py-3 text-[15px] font-semibold text-white" lang="mr">आमच्या गावात पाच दिवसांपासून पिण्याचे पाणी येत नाही.</p>
            <div className="mt-3 space-y-2.5 rounded-2xl bg-black/[.035] p-4">
              <div className="flex flex-wrap items-center gap-2"><Pill tone="saffron">{t('पाणीपुरवठा', 'Water supply')}</Pill><Pill tone="warn">{t('तातडीचे', 'High')}</Pill></div>
              <p className="text-[14px]" lang="mr">{t('गावात पाच दिवस पाणी नाही; पाणीपुरवठा सुरू करण्याची मागणी.', 'No water for five days; asks for supply to be restored.')}</p>
              <p className="flex items-center gap-1.5 text-xs font-semibold text-ok"><CheckCheck className="size-3.5" />{t('पाणीपुरवठा विभागाकडे नोंद', 'Registered for the Water Supply Department')}</p>
            </div>
          </div>
          <p className="mt-2 text-center text-xs text-faint">{t('उदाहरण, खरी तक्रार नाही', 'Illustration, not a real grievance')}</p>
        </div>
      </section>

      <section id="how" className="mx-auto mt-16 max-w-6xl scroll-mt-24 px-4 sm:px-6">
        <Eyebrow>{t('कसे चालते', 'How it works')}</Eyebrow>
        <h2 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">{t('चार पायऱ्या, एक संभाषण.', 'Four steps, one conversation.')}</h2>
        <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map(([a, b], i) => (
            <li key={a} className="rounded-3xl border border-line bg-white p-6 shadow-soft"><span className="btn-saffron grid size-10 place-items-center rounded-full text-lg font-extrabold text-white">{n(i + 1)}</span><h3 className="mt-4 text-lg font-extrabold">{a}</h3><p className="mt-1 text-[15px] text-muted">{b}</p></li>))}
        </ol>
      </section>

      <section className="mx-auto mt-16 max-w-6xl px-4 sm:px-6">
        <Eyebrow>{t('काय करते', 'What it does')}</Eyebrow>
        <h2 className="mt-4 max-w-2xl text-3xl font-extrabold tracking-tight sm:text-4xl">{t('फक्त मराठी. फक्त तुमच्यासाठी.', 'Marathi only. Built for you.')}</h2>
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          {features.map(([I, a, b]) => (
            <div key={a} className="flex gap-4 rounded-3xl border border-line bg-white p-6 shadow-soft"><span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-saffron-soft text-saffron-ink"><I className="size-5" /></span><div><h3 className="text-lg font-extrabold">{a}</h3><p className="mt-1 text-[15px] text-muted">{b}</p></div></div>))}
        </div>
      </section>

      <section className="mx-auto mt-16 max-w-6xl px-4 sm:px-6">
        <div className="flex flex-col items-start justify-between gap-5 rounded-[32px] bg-ink p-8 text-white sm:flex-row sm:items-center sm:p-10">
          <div><AudioLines className="size-7 text-saffron" /><h2 className="mt-3 text-2xl font-extrabold sm:text-3xl">{t('तुमची पहिली तक्रार मराठीत सांगा.', 'Tell your first grievance in Marathi.')}</h2></div>
          <Link to="/report" className="btn-saffron flex items-center gap-3 rounded-full py-3 pl-6 pr-3 font-bold text-white">{t('तक्रार नोंदवा', 'Report a grievance')}<span className="grid size-8 place-items-center rounded-full bg-white/25"><ArrowUpRight className="size-4" /></span></Link>
        </div>
      </section>
    </>
  )
}
