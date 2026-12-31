export interface PlateSeen { scrolled: number; draws: boolean; controls: number | null; pictureBottom: number; view: number; marks: string[]; stage: number; picture: number }
export interface FullSeen { entered: boolean; before?: number; full?: number; exit?: { width: number; height: number }; reached?: boolean; left?: boolean }
export interface Box { name: string; left: number; right: number; top: number; bottom: number }
export const DRAWS: readonly string[];
export function judgePlate(m: PlateSeen, view?: number): string[];
export function judgeFull(m: FullSeen, way: string): string[];
export function overlaps(boxes: readonly Box[]): string[];
