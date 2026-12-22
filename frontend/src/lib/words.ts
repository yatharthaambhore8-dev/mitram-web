import { useTranslation } from 'react-i18next'
import i18n, { type Lang } from './i18n'
import en, { type Words } from '@/locales/en'
import { ApiError } from './api'

export { fill } from '@/locales/robot'
/** The whole dictionary of the current language, fully typed. */
export function useWords(): Words { const { i18n: i } = useTranslation(); return (i.getResourceBundle(i.language, 'translation') as Words) ?? en }
export const useLang = () => useTranslation().i18n.language as Lang
/** A message a person can act on. Server messages are already written that way (in English). */
export function explain(e: unknown) {
  const w = (i18n.getResourceBundle(i18n.language, 'translation') as Words) ?? en
  if (e instanceof ApiError) return e.status === 0 ? w.err.offline : e.status >= 500 && e.message === 'server' ? w.err.server : e.message
  return w.err.generic
}
