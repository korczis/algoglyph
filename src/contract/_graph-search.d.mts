export interface GraphInput { vertices: number; edges: number[][] }
export const pieces: (input: GraphInput, gone?: { edge?: number; vertex?: number }) => number[];
export const countPieces: (piece: readonly number[]) => number;
