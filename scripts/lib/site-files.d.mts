import type { Read } from './production-fetch.mjs';

export interface SiteModel {
  entries: { id: string; status: string }[];
  nodes: { key: string; title: string; summary?: string }[];
  roots: string[];
  labs: { id: string; title: string; summary: string }[];
  facets: { id: string; title: string; summary: string }[];
  collections: { id: string; title: string; summary: string }[];
  chapters: { collection: string; figures: { routed: boolean }[] }[];
}
export interface Build { files: string[]; model: SiteModel; html: string; site?: string }
export const ROBOTS: string;
export const SITEMAP: string;
export const LLMS: string;
export const NOT_FOUND: string;
export const SITE_FILES: string[];
export const REPOSITORY: string;
export const ABOUT: Record<string, string>;
export const FORWARD: string;
export function pageAddress(file: string): string;
export function pages(files: string[]): string[];
export function routeHeads(model: SiteModel): string[];
export function mainRoutes(html: string): { route: string; title: string }[];
export function routeResolves(route: string, model: SiteModel): boolean;
export function robots(site?: string): string;
export function sitemap(files: string[], site?: string): string;
export function llms(build: Build): string;
export function notFound(build: Build): string;
export function siteFiles(build: Build): Record<string, string>;
export function addresses(name: string, text: string, site?: string): string[];
export function addressFile(address: string, site?: string): string;
export function judge(built: { texts: Record<string, string | undefined>; files: string[]; model: SiteModel; site?: string; complete?: boolean; unread?: string[] }): string[];
export function judgeServed(site: { base: string; model: SiteModel; read: Read; site?: string }): Promise<{ asked: number; findings: string[] }>;
export function sample(): { files: string[]; model: SiteModel; html: string };
export function controls(): { what: string; ok: boolean }[];
