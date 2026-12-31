export interface PlateSeen { scrolled: number; draws: boolean; controls: number | null; pictureBottom: number; view: number; marks: string[]; stage: number; picture: number }
export interface FullSeen { entered: boolean; before?: number; full?: number; exit?: { width: number; height: number }; reached?: boolean; left?: boolean }
export interface Box { name: string; left: number; right: number; top: number; bottom: number }
export const DRAWS: readonly string[];
export function judgePlate(m: PlateSeen, view?: number): string[];
export function judgeFull(m: FullSeen, way: string): string[];
export interface PagesSeen { search: { focused: boolean; found?: boolean }; list: { height: number; field: number }; json: number; ide: number; diagram: number; paper: { title: number; broken: string[] }; view: number }
export const ROOM: { json: number; document: number; screens: number; title: number; diagram: number };
export function judgePages(m: PagesSeen): string[];
export const READ: { words: number; px: number };
export function judgeWords(m: { words: readonly Box[]; w: number; h: number }): string[];
export function judgeRead(texts: readonly { words: number; px: number; text: string }[]): string[];
export function overlaps(boxes: readonly Box[]): string[];
