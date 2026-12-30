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

declare module 'virtual:formulas' {
  /** Every display formula of the repository's documents: its TeX, and it typeset as MathML. */
  const formulas: Record<string, string>;
  export default formulas;
}

declare module 'virtual:lessons' {
  const lessons: import('./livebook/lessons').LessonFacts[];
  export default lessons;
}
