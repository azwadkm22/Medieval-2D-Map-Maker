export type Tool = 'select' | 'brush' | 'bucket' | 'road' | 'house' | 'water' | 'wall' | 'gate'

export type PlaceableKind =
  | 'tree'
  | 'large_tree'
  | 'well'
  | 'fountain'
  | 'watchtower'
  | 'archery_range'
  | 'bakery'
  | 'barracks_hall'
  | 'herbalist'
  | 'mill'
  | 'smith'
  | 'stable'
  | 'tavern'
  | 'trader'
  | 'training'
  | 'wizard'
  | 'arena'
  | 'bank'
  | 'barn'
  | 'bathhouse'
  | 'castle'
  | 'chemist'
  | 'dock'
  | 'guardhouse'
  | 'guild'
  | 'house'
  | 'inn'
  | 'shrine'
  | 'storage'

export type RoadStyle = 'curved' | 'straight'

export interface MapConfig {
  width: number
  height: number
}

export interface Building {
  id: string
  kind: PlaceableKind
  x: number
  y: number
  size: number
  rotation: number
}

export interface Point {
  x: number
  y: number
}

export interface Road {
  id: string
  points: Point[]
  closed: boolean
  style: RoadStyle
  color: string
  width: number
  /** 'wall' shares every mechanic with 'road' (placement, editing, merging) — just a different default palette. */
  kind: 'road' | 'wall'
  /** Indices of segments (between points[i] and points[i+1], wrapping if closed) rendered as an open gate. Only ever populated for walls. */
  gateSegments: number[]
}

/** Shaped identically to Road: an open path renders as a river, a closed one fills in as a lake. */
export interface Water {
  id: string
  points: Point[]
  closed: boolean
  style: RoadStyle
  color: string
  width: number
}
