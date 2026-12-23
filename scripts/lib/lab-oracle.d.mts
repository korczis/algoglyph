export interface LabCase { valid: any; changed: any; invalid: any; refusal: [string, string]; judge(req: any, out: any): string[] }
export const LAB_CASES: Record<string, LabCase>;
