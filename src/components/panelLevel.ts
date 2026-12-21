import type { InjectionKey } from 'vue';

// The heading level of a panel's title: 2 on a screen, 3 inside a group that
// has a title of its own.
export const panelLevelKey: InjectionKey<number> = Symbol('panelLevel');
