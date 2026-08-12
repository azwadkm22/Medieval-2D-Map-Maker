import type { Building } from '../types'
import { BUILDING_ICONS, BUILDING_PLATE_COLORS } from '../lib/buildingIcons'
import { darkenHex } from '../lib/color'

interface HouseProps {
  building: Building
  selected: boolean
  interactive: boolean
  // Only true when this is the sole selected building — rotating/resizing a multi-selection as a
  // group isn't supported, so the handles only appear for a single selection.
  rotatable: boolean
  onPointerDown: (e: React.PointerEvent<HTMLDivElement>, id: string) => void
  onRotateHandleDown: (e: React.PointerEvent<HTMLDivElement>, id: string) => void
  onResizeHandleDown: (e: React.PointerEvent<HTMLDivElement>, id: string) => void
}

export function getFootprint(size: number): { width: number; height: number } {
  return { width: size, height: size }
}

export default function House({
  building,
  selected,
  interactive,
  rotatable,
  onPointerDown,
  onRotateHandleDown,
  onResizeHandleDown,
}: HouseProps) {
  const { width, height } = getFootprint(building.size)
  const selectedClass = selected ? ' selected' : ''
  const icon = BUILDING_ICONS[building.kind]
  const plateColor = BUILDING_PLATE_COLORS[building.kind]
  const shapeProps = {
    style: { pointerEvents: interactive ? ('auto' as const) : ('none' as const) },
    onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => onPointerDown(e, building.id),
  }
  const plateProps = {
    style: {
      pointerEvents: shapeProps.style.pointerEvents,
      ...(plateColor && {
        background: plateColor.bg,
        borderColor: plateColor.border ?? darkenHex(plateColor.bg, 0.3),
      }),
    },
    onPointerDown: shapeProps.onPointerDown,
  }

  return (
    <div
      className="house-group"
      style={{
        left: building.x - width / 2,
        top: building.y - height / 2,
        width,
        height,
        transform: `rotate(${building.rotation}deg)`,
      }}
    >
      {icon && (
        <div className={`icon-building${selectedClass}`} {...plateProps}>
          <img src={icon} alt="" draggable={false} />
        </div>
      )}

      {(building.kind === 'tree' || building.kind === 'large_tree') && (
        <div className={`tree${selectedClass}`} {...shapeProps} />
      )}

      {selected && interactive && rotatable && (
        <>
          <div className="rotate-line" />
          <div className="rotate-handle" onPointerDown={(e) => onRotateHandleDown(e, building.id)} />
          <div className="resize-handle" onPointerDown={(e) => onResizeHandleDown(e, building.id)} />
        </>
      )}
    </div>
  )
}
