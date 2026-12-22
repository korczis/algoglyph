export const CONFIG: string;
export const DATA: string;
export interface LabMember { entry: string; title: string; kernel: string; options?: Record<string, number>; differs?: string }
export interface LabsData { generator: string; labs: { id: string; title: string; members: LabMember[] }[] }
export interface LabsConfig {
  labs: Record<string, { packages?: boolean; differs?: string;
    kernels?: Record<string, { kernel: string; options?: Record<string, number>; differs?: string }> }>;
}
interface Model {
  entries: { id: string; title: string; status: string; labs?: string[] }[];
  labs: { id: string; title: string }[];
  sidecar?: Record<string, { kernel: string }>;
}
export function liveMembers(model: Model, lab: string): Model['entries'];
export function typescriptOnly(root: string, model: Model, lab: string): string[];
export function labTools(labs: { id: string }[], capabilities: object[]): { tools: Map<string, string[]>; errors: string[] };
export function labsData(root: string, model: Model, config: LabsConfig): { data: LabsData; errors: string[] };
export function judgeLabs(labs: { id: string }[], tools: Map<string, string[]>, reasons: Map<string, string>,
  only: (lab: string) => string[]): string[];
