import type { LessonFacts } from '../../src/livebook/lessons';
export const LESSONS_SCHEMA: string;
export const LESSONS_FILE: string;
export function loadLessons(root: string): { lessons: LessonFacts[]; errors: string[]; files: string[] };
export function lessonsJson(lessons: LessonFacts[]): string;
