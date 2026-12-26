declare module 'virtual:catalogue' {
  const model: unknown;
  export default model;
}

declare module 'virtual:pacing' {
  const model: unknown;
  export default model;
}

declare module 'virtual:code-docs' {
  const facts: import('./ide/links').CodeDocsFacts;
  export default facts;
}

declare module 'virtual:lessons' {
  const lessons: import('./livebook/lessons').LessonFacts[];
  export default lessons;
}
