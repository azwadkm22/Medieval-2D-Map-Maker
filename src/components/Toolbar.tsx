import type { PlaceableKind, RoadStyle, Tool } from '../types'
import { BUILDING_ICONS } from '../lib/buildingIcons'

export type Category = 'select' | 'land' | 'road' | 'water' | 'buildings' | 'nature' | 'wall'

const LAND_COLORS = ['#3f7a3a', '#5c9a52', '#6fa85e', '#4fae9a', '#d9c46a']
const ROAD_COLORS = ['#c9b27c', '#a98c5c', '#8d8d8d']
const WATER_COLORS = ['#3a7ca8', '#2f6690', '#5fa8d3', '#89c2d9', '#1b4965']
const WALL_COLORS = ['#8a8a8a', '#6b6b6b', '#a89878']

const BUILDING_TYPES: { kind: PlaceableKind; label: string }[] = [
  { kind: 'house_cottage', label: 'Cottage' },
  { kind: 'house', label: 'House' },
  { kind: 'castle', label: 'Castle' },
  { kind: 'well', label: 'Well' },
  { kind: 'fountain', label: 'Fountain' },
  { kind: 'bakery', label: 'Bakery' },
  { kind: 'tavern', label: 'Tavern' },
  { kind: 'inn', label: 'Inn' },
  { kind: 'smith', label: 'Blacksmith' },
  { kind: 'mill', label: 'Mill' },
  { kind: 'trader', label: 'Trader' },
  { kind: 'bank', label: 'Bank' },
  { kind: 'herbalist', label: 'Herbalist' },
  { kind: 'chemist', label: 'Chemist' },
  { kind: 'stable', label: 'Stable' },
  { kind: 'barn', label: 'Barn' },
  { kind: 'storage', label: 'Storage' },
  { kind: 'dock', label: 'Dock' },
  { kind: 'bathhouse', label: 'Bathhouse' },
  { kind: 'wizard', label: 'Wizard Tower' },
  { kind: 'training', label: 'Training Grounds' },
  { kind: 'archery_range', label: 'Archery Range' },
  { kind: 'arena', label: 'Arena' },
  { kind: 'barracks_hall', label: 'Barracks' },
  { kind: 'guardhouse', label: 'Guardhouse' },
  { kind: 'watchtower', label: 'Watchtower' },
]

const NATURE_TYPES: { kind: PlaceableKind; label: string }[] = [
  { kind: 'tree', label: 'Tree' },
  { kind: 'large_tree', label: 'Large Tree' },
]

const SWATCH_CLASS: Partial<Record<PlaceableKind, string>> = {
  house_cottage: 'cottage-swatch',
  tree: 'tree-swatch',
  large_tree: 'tree-swatch',
}

interface ToolbarProps {
  category: Category
  onCategoryChange: (c: Category) => void
  tool: Tool
  onToolChange: (t: Tool) => void

  brushColor: string
  onBrushColorChange: (c: string) => void
  brushSize: number
  onBrushSizeChange: (n: number) => void

  roadColor: string
  onRoadColorChange: (c: string) => void
  roadWidth: number
  onRoadWidthChange: (n: number) => void
  roadStyle: RoadStyle
  onRoadStyleChange: (s: RoadStyle) => void
  roadPointCount: number
  onFinishRoad: () => void
  onCancelRoad: () => void

  waterColor: string
  onWaterColorChange: (c: string) => void
  waterWidth: number
  onWaterWidthChange: (n: number) => void
  waterStyle: RoadStyle
  onWaterStyleChange: (s: RoadStyle) => void
  waterPointCount: number
  onFinishWater: () => void
  onCancelWater: () => void

  wallColor: string
  onWallColorChange: (c: string) => void
  wallWidth: number
  onWallWidthChange: (n: number) => void
  wallStyle: RoadStyle
  onWallStyleChange: (s: RoadStyle) => void

  placingKind: PlaceableKind
  onPlacingKindChange: (k: PlaceableKind) => void

  hasSelection: boolean
  onDeleteSelected: () => void
  selectedRotation: number | null
  onResetRotation: () => void
  selectedPathWidth: number | null
  onSelectedPathWidthChange: (n: number) => void
}

export default function Toolbar({
  category,
  onCategoryChange,
  tool,
  onToolChange,
  brushColor,
  onBrushColorChange,
  brushSize,
  onBrushSizeChange,
  roadColor,
  onRoadColorChange,
  roadWidth,
  onRoadWidthChange,
  roadStyle,
  onRoadStyleChange,
  roadPointCount,
  onFinishRoad,
  onCancelRoad,
  waterColor,
  onWaterColorChange,
  waterWidth,
  onWaterWidthChange,
  waterStyle,
  onWaterStyleChange,
  waterPointCount,
  onFinishWater,
  onCancelWater,
  wallColor,
  onWallColorChange,
  wallWidth,
  onWallWidthChange,
  wallStyle,
  onWallStyleChange,
  placingKind,
  onPlacingKindChange,
  hasSelection,
  onDeleteSelected,
  selectedRotation,
  onResetRotation,
  selectedPathWidth,
  onSelectedPathWidthChange,
}: ToolbarProps) {
  const placeableButtons = (items: { kind: PlaceableKind; label: string }[]) => (
    <div className="option-grid">
      {items.map((item) => (
        <button
          key={item.kind}
          type="button"
          className={
            tool === 'house' && placingKind === item.kind ? 'option-button selected' : 'option-button'
          }
          onClick={() => {
            onPlacingKindChange(item.kind)
            onToolChange('house')
          }}
        >
          {BUILDING_ICONS[item.kind] ? (
            <img className="option-icon" src={BUILDING_ICONS[item.kind]} alt="" />
          ) : (
            <span className={SWATCH_CLASS[item.kind]} />
          )}
          {item.label}
        </button>
      ))}
    </div>
  )

  return (
    <div className="sidebar">
      <div className="category-column">
        <CategoryButton
          label="Select"
          active={category === 'select'}
          onClick={() => onCategoryChange('select')}
        />
        <CategoryButton
          label="Buildings"
          active={category === 'buildings'}
          onClick={() => onCategoryChange('buildings')}
        />
        <CategoryButton
          label="Nature"
          active={category === 'nature'}
          onClick={() => onCategoryChange('nature')}
        />
        <CategoryButton
          label="Wall"
          active={category === 'wall'}
          onClick={() => onCategoryChange('wall')}
        />
        <CategoryButton
          label="Road"
          active={category === 'road'}
          onClick={() => onCategoryChange('road')}
        />
        <CategoryButton
          label="Water"
          active={category === 'water'}
          onClick={() => onCategoryChange('water')}
        />
        <CategoryButton
          label="Land"
          active={category === 'land'}
          onClick={() => onCategoryChange('land')}
        />
      </div>

      {category === 'select' && (
        <div className="sub-panel">
          <h3>Select</h3>
          <p className="hint">
            Click an object to select it — drag to move, or drag the handle above it to rotate.
            Click a road, wall, or water body to select it — drag a point to reshape the curve,
            drag the body itself to move it, click it (without dragging) to add a point,
            double-click a point to remove it, or drag one end onto the other to close it into a
            loop (closing water fills it in as a lake).
          </p>
          <button
            type="button"
            className="danger-button"
            disabled={!hasSelection}
            onClick={onDeleteSelected}
          >
            Delete selected
          </button>
          <button
            type="button"
            disabled={!hasSelection || !selectedRotation}
            onClick={onResetRotation}
          >
            Reset rotation
          </button>
          {selectedPathWidth !== null && (
            <label className="slider-label">
              Width
              <input
                type="range"
                min={4}
                max={60}
                value={selectedPathWidth}
                onChange={(e) => onSelectedPathWidthChange(Number(e.target.value))}
              />
            </label>
          )}
        </div>
      )}

      {category === 'buildings' && (
        <div className="sub-panel">
          <h3>Buildings</h3>
          <p className="hint">Pick an object, then click the map to place it.</p>
          {placeableButtons(BUILDING_TYPES)}
        </div>
      )}

      {category === 'nature' && (
        <div className="sub-panel">
          <h3>Nature</h3>
          <p className="hint">Pick an object, then click the map to place it.</p>
          {placeableButtons(NATURE_TYPES)}
        </div>
      )}

      {category === 'wall' && (
        <div className="sub-panel">
          <h3>Wall</h3>
          <p className="hint">
            Click to lay down points, then finish, same as a road. Once finished, switch to Select
            to reshape it.
          </p>

          <div className="option-grid">
            <button
              type="button"
              className={wallStyle === 'curved' ? 'option-button selected' : 'option-button'}
              onClick={() => onWallStyleChange('curved')}
            >
              Curved
            </button>
            <button
              type="button"
              className={wallStyle === 'straight' ? 'option-button selected' : 'option-button'}
              onClick={() => onWallStyleChange('straight')}
            >
              Straight
            </button>
          </div>

          <div className="swatch-row">
            {WALL_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                className={wallColor === c ? 'swatch selected' : 'swatch'}
                style={{ backgroundColor: c }}
                onClick={() => onWallColorChange(c)}
              />
            ))}
          </div>

          <label className="slider-label">
            Width
            <input
              type="range"
              min={6}
              max={40}
              value={wallWidth}
              onChange={(e) => onWallWidthChange(Number(e.target.value))}
            />
          </label>

          <button
            type="button"
            className={tool === 'wall' ? 'option-button selected' : 'option-button'}
            onClick={() => onToolChange('wall')}
          >
            Draw Wall
          </button>

          <div className="road-actions">
            <button type="button" disabled={roadPointCount < 2} onClick={onFinishRoad}>
              Finish Wall
            </button>
            <button type="button" disabled={roadPointCount === 0} onClick={onCancelRoad}>
              Cancel
            </button>
          </div>

          <button
            type="button"
            className={tool === 'gate' ? 'option-button selected' : 'option-button'}
            onClick={() => onToolChange('gate')}
          >
            Place Gate
          </button>
          <p className="hint">
            With Place Gate active, click a spot on an already-built wall to open a gate there —
            click the same spot again to close it back up.
          </p>
        </div>
      )}

      {category === 'road' && (
        <div className="sub-panel">
          <h3>Road</h3>
          <p className="hint">
            Click to lay down points, then finish the road. Points near another road snap and
            join it; points near this road's own start close it into a loop; points past the
            map edge snap to the edge. Once finished, switch to Select to reshape it.
          </p>

          <div className="option-grid">
            <button
              type="button"
              className={roadStyle === 'curved' ? 'option-button selected' : 'option-button'}
              onClick={() => onRoadStyleChange('curved')}
            >
              Curved
            </button>
            <button
              type="button"
              className={roadStyle === 'straight' ? 'option-button selected' : 'option-button'}
              onClick={() => onRoadStyleChange('straight')}
            >
              Straight
            </button>
          </div>

          <div className="swatch-row">
            {ROAD_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                className={roadColor === c ? 'swatch selected' : 'swatch'}
                style={{ backgroundColor: c }}
                onClick={() => onRoadColorChange(c)}
              />
            ))}
          </div>

          <label className="slider-label">
            Width
            <input
              type="range"
              min={4}
              max={40}
              value={roadWidth}
              onChange={(e) => onRoadWidthChange(Number(e.target.value))}
            />
          </label>

          <div className="road-actions">
            <button type="button" disabled={roadPointCount < 2} onClick={onFinishRoad}>
              Finish Road
            </button>
            <button type="button" disabled={roadPointCount === 0} onClick={onCancelRoad}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {category === 'water' && (
        <div className="sub-panel">
          <h3>Water</h3>
          <p className="hint">
            Click to lay down points, then finish. Leave it open for a river, or bring the last
            point back near the start to close it into a filled lake. Points near another water
            body snap and join it. Once finished, switch to Select to reshape it.
          </p>

          <div className="option-grid">
            <button
              type="button"
              className={waterStyle === 'curved' ? 'option-button selected' : 'option-button'}
              onClick={() => onWaterStyleChange('curved')}
            >
              Curved
            </button>
            <button
              type="button"
              className={waterStyle === 'straight' ? 'option-button selected' : 'option-button'}
              onClick={() => onWaterStyleChange('straight')}
            >
              Straight
            </button>
          </div>

          <div className="swatch-row">
            {WATER_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                className={waterColor === c ? 'swatch selected' : 'swatch'}
                style={{ backgroundColor: c }}
                onClick={() => onWaterColorChange(c)}
              />
            ))}
          </div>

          <label className="slider-label">
            Width
            <input
              type="range"
              min={4}
              max={60}
              value={waterWidth}
              onChange={(e) => onWaterWidthChange(Number(e.target.value))}
            />
          </label>

          <div className="road-actions">
            <button type="button" disabled={waterPointCount < 2} onClick={onFinishWater}>
              Finish Water
            </button>
            <button type="button" disabled={waterPointCount === 0} onClick={onCancelWater}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {category === 'land' && (
        <div className="sub-panel">
          <h3>Land</h3>
          <div className="option-grid">
            <button
              type="button"
              className={tool === 'brush' ? 'option-button selected' : 'option-button'}
              onClick={() => onToolChange('brush')}
            >
              Brush
            </button>
            <button
              type="button"
              className={tool === 'bucket' ? 'option-button selected' : 'option-button'}
              onClick={() => onToolChange('bucket')}
            >
              Bucket
            </button>
          </div>

          <div className="swatch-row">
            {LAND_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                className={brushColor === c ? 'swatch selected' : 'swatch'}
                style={{ backgroundColor: c }}
                onClick={() => onBrushColorChange(c)}
              />
            ))}
          </div>

          {tool === 'brush' && (
            <label className="slider-label">
              Brush size
              <input
                type="range"
                min={4}
                max={80}
                value={brushSize}
                onChange={(e) => onBrushSizeChange(Number(e.target.value))}
              />
            </label>
          )}
        </div>
      )}
    </div>
  )
}

function CategoryButton({
  label,
  active,
  onClick,
}: {
  label: string
  active: boolean
  onClick: () => void
}) {
  return (
    <button type="button" className={active ? 'category-button active' : 'category-button'} onClick={onClick}>
      {label}
    </button>
  )
}
