import { computed, shallowRef, type ComputedRef, type ShallowRef } from 'vue';
import type { ApiClient } from './client.ts';
import type { components } from './schema.ts';

export type UserDocument = components['schemas']['UserDocument'];

export type SecIdentity = {
  // The engine's user, as last read or returned by a change; null until read.
  document: ShallowRef<UserDocument | null>;
  // Whether the user has a name and an email, so the engine can send them to
  // the SEC; null while unknown.
  configured: ComputedRef<boolean | null>;
  // Reads the user again.
  load(): Promise<UserDocument>;
  // Stores the name and the email and returns what the engine stored (D451).
  save(name: string, email: string): Promise<UserDocument>;
};

// The SEC identity is the name and the email of the engine's user (D341, D452):
// the application sends what the person types, and afterwards shows what the
// engine answers. It keeps the answer in memory, never in preferences or
// storage. The engine has no operation that clears them (D516).
export function createSecIdentity(
  client: () => Promise<ApiClient>,
): SecIdentity {
  const document = shallowRef<UserDocument | null>(null);

  async function take(
    send: (api: ApiClient) => Promise<{ data: UserDocument }>,
  ): Promise<UserDocument> {
    const result = await send(await client());
    document.value = result.data;
    return result.data;
  }

  return {
    document,
    configured: computed(() => document.value?.sec_identity_configured ?? null),
    load: () => take((api) => api.get('/v1/users/me')),
    save: (name, email) =>
      take((api) => api.put('/v1/users/me', { body: { name, email } })),
  };
}
