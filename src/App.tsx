import { useState } from 'react'
import StartScreen from './components/StartScreen'
import MapEditor from './components/MapEditor'
import type { MapConfig } from './types'
import './App.css'

function App() {
  const [mapConfig, setMapConfig] = useState<MapConfig | null>(null)

  if (!mapConfig) {
    return <StartScreen onCreate={setMapConfig} />
  }

  return <MapEditor mapConfig={mapConfig} onReset={() => setMapConfig(null)} />
}

export default App
