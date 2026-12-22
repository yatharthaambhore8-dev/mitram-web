import { cx } from '@/lib/util'

// The official MITRAM logo as curves, matched to the 3D artwork. Master files: public/brand/logo.svg and symbol.svg. Do not recolour or restretch.
export const PLUM = '#552E47', CORAL = '#F74730', GOLD = '#FFB11B'
export const ARCH_A = 'M171.1 577.5A125.6 125.6 0 1 1 420.9 574.3L415.7 629.6A30.1 30.1 0 0 1 355.8 630L349.4 570.6A53.7 53.7 0 0 0 242.5 571.5L237.3 629.5A30.1 30.1 0 0 1 177.4 630.4Z', ARCH_B = 'M355.1 570.5A123.9 123.9 0 1 1 601.8 569.9L596.6 625.2A29.6 29.6 0 0 1 537.7 625.6L531.2 565.5A53.4 53.4 0 0 0 424.9 566.3L419.5 625.1A29.6 29.6 0 0 1 360.5 625.3Z'
/** m, i, t, r, a, m. The dot of the i is a separate circle */
export const LETTERS = [
  'M663.1 555.5A68.4 68.4 0 1 1 799.7 555.1L796.2 637.2A17.2 17.2 0 0 1 761.8 637.4L757.4 554.2A26 26 0 0 0 705.4 554.4L701.5 637.3A17.2 17.2 0 0 1 667.1 637.3ZM757.6 555.6A68.4 68.4 0 1 1 894.2 554.9L890.9 637.2A17.2 17.2 0 0 1 856.5 637.5L851.9 554.1A26 26 0 0 0 799.9 554.4L796.2 637.3A17.2 17.2 0 0 1 761.8 637.4Z',
  'M980.2 637.3A17 17 0 0 1 946.2 637.3L942.2 505.5A21 21 0 1 1 984.2 505.5Z',
  'M1102.6 654A63.4 63.4 0 0 1 1039.2 591.8L1036.5 451.6A21.5 21.5 0 1 1 1079.5 451.4L1078.2 591A28 28 0 0 0 1104.7 619.3L1111.6 619.6A17.2 17.2 0 0 1 1110.7 654ZM1109.6 484.5A17.4 17.4 0 0 1 1109.6 519.3L1028.5 519.3A17.4 17.4 0 0 1 1028.5 484.5Z',
  'M1162.4 563A74 74 0 0 1 1261 487.9L1270.3 491.2A18.9 18.9 0 0 1 1263.9 527.9L1238.8 527.7A33.8 33.8 0 0 0 1204.7 560.2L1201.8 637.4A17 17 0 0 1 1167.8 638Z',
  'M1299.8 569a81.5 86 0 1 1 163 0a81.5 86 0 1 1 -163 0ZM1341.1 573.4a41.8 44.5 0 1 0 83.6 0a41.8 44.5 0 1 0 -83.6 0ZM1465.8 637.3A17 17 0 0 1 1431.8 637.1L1429.5 502.9A20 20 0 1 1 1469.5 503.2Z',
  'M1513.3 555.5A68.4 68.4 0 1 1 1649.9 555.1L1646.4 637.2A17.2 17.2 0 0 1 1612 637.4L1607.6 554.2A26 26 0 0 0 1555.6 554.4L1551.7 637.3A17.2 17.2 0 0 1 1517.3 637.3ZM1607.8 555.6A68.4 68.4 0 1 1 1744.4 554.9L1741.1 637.2A17.2 17.2 0 0 1 1706.7 637.5L1702.1 554.1A26 26 0 0 0 1650.1 554.4L1646.4 637.3A17.2 17.2 0 0 1 1612 637.4Z',
] as const
const WORD = LETTERS.join('')
export const Symbol = ({ className, label }: { className?: string; label?: string }) => <svg viewBox="168 369 436 290" className={className} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}><Arches /></svg>
export const Logo = ({ className }: { className?: string }) => (
  <svg viewBox="168 369 1579 290" width="196" height="36" className={cx('block h-9 w-auto', className)} role="img" aria-label="MITRAM">
    <Arches /><path fill={PLUM} d={WORD} /><circle cx="963.2" cy="440" r="26.1" fill={GOLD} />
  </svg>
)
const Arches = () => <><path fill={PLUM} d={ARCH_B} /><path fill={CORAL} d={ARCH_A} /><circle cx="386.2" cy="413.7" r="42.6" fill={GOLD} /></>
/** Two people far apart, and what brings them together. The gap closes as the page is scrolled (see .meet in index.css) */
export const Meeting = ({ className }: { className?: string }) => (
  <div aria-hidden className={cx('meet relative mx-auto aspect-[436/290]', className)}>
    <svg viewBox="168 369 436 290" className="meet-b absolute inset-0 h-full w-full overflow-visible"><path fill={PLUM} d={ARCH_B} /></svg>
    <svg viewBox="168 369 436 290" className="meet-a absolute inset-0 h-full w-full overflow-visible"><path fill={CORAL} d={ARCH_A} /></svg>
    <svg viewBox="168 369 436 290" className="meet-ball absolute inset-0 h-full w-full overflow-visible"><circle cx="386.2" cy="413.7" r="42.6" fill={GOLD} /></svg>
  </div>
)
