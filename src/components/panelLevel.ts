import type { InjectionKey } from 'vue';

// Set inside a titled panel (PanelSection), so that a table there draws no
// panel of its own.
export const inTitledPanelKey: InjectionKey<boolean> = Symbol('inTitledPanel');
