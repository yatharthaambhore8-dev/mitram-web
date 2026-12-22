import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import en from '@/locales/en'

// To add a language: create src/locales/<code>.ts (TypeScript checks that no key is missing), add it to src/locales/robot.ts and here,
// and extend the `language` list in the backend. Noto Sans has matching fonts for every script below.
export const LANGS = { en: 'English', hi: 'हिन्दी', mr: 'मराठी' } as const
export const PLANNED = ['ગુજરાતી', 'বাংলা', 'தமிழ்', 'తెలుగు', 'ಕನ್ನಡ']
export type Lang = keyof typeof LANGS
export const LOCALE: Record<Lang, string> = { en: 'en-IN', hi: 'hi-IN', mr: 'mr-IN' }
const load: Record<string, () => Promise<{ default: any }>> = { hi: () => import('@/locales/hi'), mr: () => import('@/locales/mr') }

let saved: string | null = null
try { saved = localStorage.getItem('mitram.lang') } catch { /* private mode */ }
export const initial: Lang = (saved && saved in LANGS ? saved : 'en') as Lang

export async function setLang(l: Lang) {
  if (l !== 'en' && !i18n.hasResourceBundle(l, 'translation')) i18n.addResourceBundle(l, 'translation', (await load[l]()).default)
  await i18n.changeLanguage(l); document.documentElement.lang = l
  try { localStorage.setItem('mitram.lang', l) } catch { /* private mode */ }
}
export const ready = i18n.use(initReactI18next).init({ resources: { en: { translation: en } }, lng: 'en', fallbackLng: 'en', returnObjects: true, interpolation: { escapeValue: false } }).then(() => setLang(initial).catch(() => setLang('en')))
export const locale = () => LOCALE[(i18n.language as Lang) in LOCALE ? (i18n.language as Lang) : 'en'] + '-u-nu-latn'
export default i18n
