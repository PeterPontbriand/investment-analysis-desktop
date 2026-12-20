import type { components } from '../api/schema.ts';

export type RunOutcome = components['schemas']['RunOutcome'];
export type RefreshEndState = components['schemas']['RefreshEndState'];
export type Tone = 'positive' | 'caution' | 'negative' | 'neutral';

// The tone of each outcome code. The record is typed by the vendored enum, so
// a new engine outcome fails the type check until it gets an entry here.
export const outcomeTones: Record<RunOutcome, Tone> = {
  completed: 'positive',
  unavailable: 'caution',
  failed: 'negative',
  not_applicable: 'neutral',
};

// A code this application does not know is neutral.
export function toneOf(code: string): Tone {
  return Object.hasOwn(outcomeTones, code)
    ? outcomeTones[code as RunOutcome]
    : 'neutral';
}

// The tone of each refresh end state, shown as a pill beside the outcomes: a
// failed refresh is negative, one that stopped early is a caution.
export const endStateTones: Record<RefreshEndState, Tone> = {
  queued: 'neutral',
  completed: 'positive',
  stopped: 'caution',
  failed: 'negative',
  interrupted: 'caution',
};

export function endStateTone(code: string): Tone {
  return Object.hasOwn(endStateTones, code)
    ? endStateTones[code as RefreshEndState]
    : 'neutral';
}

// The tone of a missed scheduled refresh (D591): one the engine could not
// start is negative, one it reached too late is a caution.
export function dueResultTone(code: string): Tone {
  return code === 'not_started' ? 'negative' : 'caution';
}
