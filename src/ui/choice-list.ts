// The open list of a completion, given a place in the tab order once it is drawn: a list longer than
// its box scrolls, so the keyboard may reach it (WCAG 2.1.1). For every editor that completes.
import { completionStatus } from '@codemirror/autocomplete';
import { EditorView } from '@codemirror/view';

const REACH = {
  read: (view: EditorView) => view.dom.querySelector<HTMLElement>('.cm-tooltip-autocomplete > ul'),
  write: (list: HTMLElement | null) => { if (list) list.tabIndex = 0; },
};

export const reachableChoices = EditorView.updateListener.of((u) => { if (completionStatus(u.state) === 'active') u.view.requestMeasure(REACH); });
