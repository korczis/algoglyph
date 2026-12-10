/** A site glob pattern over algorithm folders (scripts/lib/shipped-bytes.mjs). */
export interface FolderGlob { suffix: string; eager: boolean; from: string }
export function folderGlobs(root: string, srcDir?: string): FolderGlob[];
export function ships(g: FolderGlob): boolean;
export function shippedFiles(folder: string, globs: FolderGlob[]): string[];
export function shippedBytes(folder: string, globs: FolderGlob[]): number;
