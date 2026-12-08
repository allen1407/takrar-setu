import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'

export type Lang = 'mr' | 'en'
type Ctx = { lang: Lang; setLang: (l: Lang) => void; t: (mr: string, en: string) => string }
const LangCtx = createContext<Ctx>(null as any)
export const useLang = () => useContext(LangCtx)

// The interface defaults to Marathi; an English toggle helps officials and reviewers. Grievances themselves are Marathi-only.
export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => { try { return localStorage.getItem('lang') === 'en' ? 'en' : 'mr' } catch { return 'mr' } })
  useEffect(() => { document.documentElement.lang = lang === 'mr' ? 'mr' : 'en' }, [lang])
  const setLang = useCallback((l: Lang) => { setLangState(l); try { localStorage.setItem('lang', l) } catch { /* ignore */ } }, [])
  const t = useCallback((mr: string, en: string) => (lang === 'mr' ? mr : en), [lang])
  return <LangCtx.Provider value={{ lang, setLang, t }}>{children}</LangCtx.Provider>
}

const MARATHI_DIGITS = '०१२३४५६७८९'
export const mrNum = (n: number | string) => String(n).replace(/\d/g, (d) => MARATHI_DIGITS[Number(d)])
