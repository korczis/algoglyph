// The one highlighter of every editor, code block and paper. Lezer's classHighlighter gives a
// called or defined function the class of a plain variable, so its colour in app.css never showed;
// this one adds the function to it.
import { classHighlighter, tagHighlighter, tags, type Highlighter } from '@lezer/highlight';

const functions = tagHighlighter([
  { tag: [tags.function(tags.variableName), tags.function(tags.propertyName)], class: 'tok-variableName tok-function' },
]);

export const siteHighlighter: Highlighter = {
  style: (tag) => functions.style(tag) ?? classHighlighter.style(tag),
};
