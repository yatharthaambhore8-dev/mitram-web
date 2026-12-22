// Every page is its own download. The router waits for it before it changes the view, so nothing flashes empty in between.
type Load = () => Promise<{ default: React.ComponentType }>
const auth: Load = () => import('@/pages/Auth')
export const PAGES: Record<string, Load> = {
  '/': () => import('@/pages/site/Home'), '/about': () => import('@/pages/site/About'), '/robot': () => import('@/pages/site/RobotPage'), '/care-connect': () => import('@/pages/site/Care'),
  '/how-it-works': () => import('@/pages/site/How'), '/technology': () => import('@/pages/site/Technology'), '/demonstration': () => import('@/pages/site/Demo'), '/team': () => import('@/pages/site/Team'), '/privacy': () => import('@/pages/site/Privacy'),
  '/login': auth, '/register': auth, '/forgot-password': auth, '/reset-password': auth, '/app/*': () => import('@/pages/app/App'), '/device': () => import('@/device/Device'),
}
/** Fetches a page early, when someone points at its link */
export const warm = (path: string) => { PAGES[path]?.().catch(() => {}) }
