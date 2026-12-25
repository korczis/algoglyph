import type { Server } from 'node:http';

export function serveDist(dir: string): Promise<{ server: Server; base: string }>;
