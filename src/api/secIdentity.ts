import { computed, shallowRef, type ComputedRef, type ShallowRef } from 'vue';
import type { ApiClient } from './client.ts';
import type { components } from './schema.ts';

export type SecIdentityDocument = components['schemas']['SecIdentityDocument'];

export type SecIdentity = {
  // The engine's answer, as last read or returned by a change; null until read.
  document: ShallowRef<SecIdentityDocument | null>;
  // Whether an SEC identity is in use, from any source; null while unknown.
  configured: ComputedRef<boolean | null>;
  // Reads the engine's answer again.
  load(): Promise<SecIdentityDocument>;
  // Stores the identity and returns what the engine stored (D451).
  save(identity: string): Promise<SecIdentityDocument>;
  // Removes the stored identity.
  clear(): Promise<SecIdentityDocument>;
};

// The SEC identity lives in the engine only (D341, D452): the application
// sends what the user types, and afterwards shows what the engine answers.
// It keeps the answer in memory, never in preferences or storage.
export function createSecIdentity(
  client: () => Promise<ApiClient>,
): SecIdentity {
  const document = shallowRef<SecIdentityDocument | null>(null);

  async function take(
    send: (api: ApiClient) => Promise<{ data: SecIdentityDocument }>,
  ): Promise<SecIdentityDocument> {
    const result = await send(await client());
    document.value = result.data;
    return result.data;
  }

  return {
    document,
    configured: computed(() => document.value?.configured ?? null),
    load: () => take((api) => api.get('/v1/sec-identity')),
    save: (identity) =>
      take((api) => api.put('/v1/sec-identity', { body: { identity } })),
    clear: () => take((api) => api.delete('/v1/sec-identity')),
  };
}
