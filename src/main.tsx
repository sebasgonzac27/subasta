import '@fontsource-variable/bricolage-grotesque/standard.css'
import { createRoot } from 'react-dom/client'
import './index.css'
import Organizer from './views/Organizer'
import Screen from './views/Screen'

const projecting = new URLSearchParams(location.search).get('view') === 'screen'
createRoot(document.getElementById('root')!).render(projecting ? <Screen /> : <Organizer />)
