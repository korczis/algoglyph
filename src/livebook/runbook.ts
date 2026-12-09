// A runbook (ADR 0015): a document whose sections are steps run in order, on the same session and
// lab as a livebook and with no more power: every action is a capability, a Rhai cell or another
// livebook, all computations without side effects outside the tab. So a step is idempotent by
// construction and needs no rollback; a retry repeats a computation that was cancelled or whose
// worker failed, and a deterministic refusal fails every attempt alike.
//
// A step: its preconditions (assert cells with role pre) hold, then its actions run, then its
// postconditions (role post) hold. A step with an `approval` waits until the reader approves it in
// this tab; an approval is never part of a document, so an imported runbook cannot approve itself.
// The outcome and the evidence of each step are recorded as the run goes (a checkpoint per step).
import type { Section } from './format';
import type { Evidence, Session } from './session';

export type StepStatus = 'passed' | 'failed' | 'awaiting_approval' | 'not_run';

export interface StepOutcome {
  id: string; title: string; status: StepStatus; attempts: number;
  approval?: string; reason?: string;
}

export interface RunbookReport {
  schema: 'algoglyph.runbook-report/v1';
  runbook: { id: string; title: string };
  outcome: 'passed' | 'failed' | 'awaiting_approval';
  steps: StepOutcome[];
  evidence: Evidence;
}

const roleOf = (s: Section, id: string): 'pre' | 'action' | 'post' => {
  const b = s.blocks.find((x) => x.type === 'cell' && x.id === id);
  return b && b.type === 'cell' && b.role ? b.role : 'action';
};

/** Run a runbook's steps in order until one fails or waits; `onStep` sees each checkpoint. */
export async function runRunbook(session: Session, onStep: (s: StepOutcome) => void = () => {}): Promise<RunbookReport> {
  const doc = session.doc;
  const steps: StepOutcome[] = doc.sections.map((s) => ({ id: s.id, title: s.title, status: 'not_run', attempts: 0, ...(s.step?.approval ? { approval: s.step.approval } : {}) }));
  let outcome: RunbookReport['outcome'] = 'passed';
  for (const [i, s] of doc.sections.entries()) {
    const out = steps[i];
    const ids = session.g.order.filter((id) => session.g.nodes.get(id)!.section.id === s.id);
    if (!ids.length) {
      out.status = 'passed';
      onStep(out);
      continue;
    }
    if (s.step?.approval && !session.approved.has(s.id)) {
      out.status = 'awaiting_approval';
      out.reason = s.step.approval;
      outcome = 'awaiting_approval';
      onStep(out);
      break;
    }
    const phase = (role: 'pre' | 'action' | 'post') => ids.filter((id) => roleOf(s, id) === role);
    const ok = (list: string[]) => list.every((id) => session.states.get(id)?.status === 'evaluated');
    const failing = (list: string[]) => list.filter((id) => session.states.get(id)?.status !== 'evaluated');
    const tries = 1 + Math.max(0, Math.min(5, s.step?.retries ?? 0));
    let passed = false;
    for (let attempt = 1; attempt <= tries && !passed; attempt++) {
      out.attempts = attempt;
      const force = attempt > 1;
      await session.evaluate(phase('pre'), force);
      if (!ok(phase('pre'))) {
        out.reason = `a precondition does not hold: ${failing(phase('pre')).join(', ')}`;
        break;
      }
      await session.evaluate(phase('action'), force);
      if (!ok(phase('action'))) {
        out.reason = `an action did not complete: ${failing(phase('action')).join(', ')}`;
        continue;
      }
      await session.evaluate(phase('post'), force);
      if (!ok(phase('post'))) {
        out.reason = `a postcondition does not hold: ${failing(phase('post')).join(', ')}`;
        continue;
      }
      passed = true;
      delete out.reason;
    }
    out.status = passed ? 'passed' : 'failed';
    onStep(out);
    if (!passed) {
      outcome = 'failed';
      break;
    }
  }
  return {
    schema: 'algoglyph.runbook-report/v1', runbook: { id: doc.id, title: doc.title }, outcome, steps, evidence: session.evidence(),
  };
}

/** The report as Markdown, for a reader or an issue. */
export function reportMarkdown(r: RunbookReport): string {
  const lines = [`# Runbook report: ${r.runbook.title}`, '', `Outcome: **${r.outcome.replace('_', ' ')}**`, '',
    '| Step | Status | Attempts | Note |', '|---|---|---|---|'];
  for (const s of r.steps) lines.push(`| ${s.title} | ${s.status.replace('_', ' ')} | ${s.attempts} | ${(s.reason ?? '').replace(/\|/g, '\\|')} |`);
  const e = r.evidence;
  lines.push('', '## Evidence', '', `Document ${e.document.id} (${e.document.digest}), lab ${e.lab}, at ${e.at}.`, '',
    '| Cell | Kind | Status | Capability | Output digest | Check |', '|---|---|---|---|---|---|');
  for (const c of e.cells) {
    lines.push(`| ${c.id} | ${c.kind} | ${c.status}${c.origin ? ` (${c.origin})` : ''} | ${c.capability ? `${c.capability} v${c.version}` : ''} | ${c.output_digest ? c.output_digest.slice(0, 19) : ''} | ${c.check === undefined || c.check === null ? '' : c.check} |`);
  }
  return `${lines.join('\n')}\n`;
}
