import type { components } from '../api/schema.ts';

export type LicenseClass = components['schemas']['LicenseClass'];

// The classes in the order the engine lists them (the order its class type
// declares them). The application never ranks them itself: this order only
// puts a union of several documents' classes in the order one document has.
export const licenseClassOrder: readonly LicenseClass[] = [
  'open',
  'attribution_required',
  'personal_use_only',
  'user_supplied',
];

// What the application shows for each class, and the engine term that
// explains it (D626). The term ids are the engine's.
export const licenseClassLabels = {
  open: { term: 'license-open', message: 'dataTerms.open' },
  attribution_required: {
    term: 'license-attribution-required',
    message: 'dataTerms.attributionRequired',
  },
  personal_use_only: {
    term: 'license-personal-use-only',
    message: 'dataTerms.personalUseOnly',
  },
  user_supplied: {
    term: 'license-user-supplied',
    message: 'dataTerms.userSupplied',
  },
} as const satisfies Record<
  LicenseClass,
  { term: string; message: `dataTerms.${string}` }
>;

// The classes of everything on one screen: the union of the lists, in the
// engine's order (D628). A missing list adds nothing, and a class the
// application does not know is dropped rather than guessed (D627).
export function mergeLicenseClasses(
  ...lists: readonly (readonly string[] | null | undefined)[]
): LicenseClass[] {
  const present = new Set(lists.flatMap((list) => list ?? []));
  return licenseClassOrder.filter((item) => present.has(item));
}

// The provider ids of several lists, each once, in the order first seen.
export function mergeProviderIds(
  ...lists: readonly (readonly string[] | null | undefined)[]
): string[] {
  return [...new Set(lists.flatMap((list) => list ?? []))];
}
