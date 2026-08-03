import { useState } from 'react'
import type { MapConfig } from '../types'

const PRESETS: { label: string; width: number; height: number }[] = [
  { label: 'Small (800 x 600)', width: 800, height: 600 },
  { label: 'Medium (1200 x 800)', width: 1200, height: 800 },
  { label: 'Large (1600 x 1000)', width: 1600, height: 1000 },
]

interface StartScreenProps {
  onCreate: (config: MapConfig) => void
}

export default function StartScreen({ onCreate }: StartScreenProps) {
  const [width, setWidth] = useState(PRESETS[1].width)
  const [height, setHeight] = useState(PRESETS[1].height)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    onCreate({ width, height })
  }

  return (
    <div className="start-screen">
      <form className="start-card" onSubmit={handleSubmit}>
        <h1>Medieval Map Maker</h1>
        <p className="subtitle">Choose a canvas size to begin your map.</p>

        <div className="preset-list">
          {PRESETS.map((preset) => (
            <button
              type="button"
              key={preset.label}
              className={
                width === preset.width && height === preset.height
                  ? 'preset selected'
                  : 'preset'
              }
              onClick={() => {
                setWidth(preset.width)
                setHeight(preset.height)
              }}
            >
              {preset.label}
            </button>
          ))}
        </div>

        <div className="custom-size">
          <label>
            Width
            <input
              type="number"
              min={200}
              max={4000}
              value={width}
              onChange={(e) => setWidth(Number(e.target.value))}
            />
          </label>
          <label>
            Height
            <input
              type="number"
              min={200}
              max={4000}
              value={height}
              onChange={(e) => setHeight(Number(e.target.value))}
            />
          </label>
        </div>

        <button type="submit" className="create-button">
          Create Map
        </button>
      </form>
    </div>
  )
}
