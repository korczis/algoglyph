import type { Plugin } from 'vite';

export const HOST_ENTRY: string;
export const INSTALL_TEMPLATE: string;
/** The host as one ES module for Node, built from src/mcp/cli.ts. */
export function bundleHost(opts: { root: string; revision: string }): Promise<Buffer>;
/** install.sh, the host and its manifest, as { fileName: bytes }. */
export function channelFiles(opts: {
  revision: string;
  site: string;
  host: Buffer;
  lab: Buffer;
  labUrl: string;
  template: string;
  reference: unknown;
}): Record<string, Buffer>;
/** The reference request of the self-test's capability, from the lab's own manifest. */
export function labReference(lab: Buffer): unknown;
/** Emits the install channel into the site's build output. */
export function installChannel(opts: { revision: () => string; site?: string }): Plugin;
