import { createContext, useContext } from 'react'
import type { Lang } from '../lib/i18n'

export interface LanguageState { lang: Lang; setLang: (lang: Lang) => void }
export const LanguageContext = createContext<LanguageState>({ lang: 'it', setLang: () => {} })
export const useLanguage = () => useContext(LanguageContext)
