import type { Building, PlaceableKind } from '../types'
import { BUILDING_ICONS, BUILDING_PLATE_COLORS } from '../lib/buildingIcons'
import { darkenHex } from '../lib/color'

interface HouseProps {
  building: Building
  selected: boolean
  interactive: boolean
  onPointerDown: (e: React.PointerEvent<HTMLDivElement>, id: string) => void
  onRotateHandleDown: (e: React.PointerEvent<HTMLDivElement>, id: string) => void
}

export function getFootprint(kind: PlaceableKind, size: number): { width: number; height: number } {
  return kind === 'barracks' ? { width: size * 1.6, height: size } : { width: size, height: size }
}

export default function House({ building, selected, interactive, onPointerDown, onRotateHandleDown }: HouseProps) {
  const { width, height } = getFootprint(building.kind, building.size)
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

      {building.kind === 'house_cottage' && (
        <div className={`cottage${selectedClass}`} {...shapeProps}>
          <div className="cottage-roof" />
          <div className="cottage-body" />
        </div>
      )}

      {(building.kind === 'tree' || building.kind === 'large_tree') && (
        <div className={`tree${selectedClass}`} {...shapeProps} />
      )}

      {building.kind === 'well' && (
        <div className={`well${selectedClass}`} {...shapeProps}>
          <div className="well-hole" />
        </div>
      )}

      {building.kind === 'fountain' && (
        <div className={`fountain${selectedClass}`} {...shapeProps}>
          <div className="fountain-pool">
            <div className="fountain-spout" />
          </div>
        </div>
      )}

      {building.kind === 'watchtower' && <div className={`watchtower${selectedClass}`} {...shapeProps} />}

      {building.kind === 'barracks' && <div className={`barracks${selectedClass}`} {...shapeProps} />}

      {selected && interactive && (
        <>
          <div className="rotate-line" />
          <div className="rotate-handle" onPointerDown={(e) => onRotateHandleDown(e, building.id)} />
        </>
      )}
    </div>
  )
}
