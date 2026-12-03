import { computed, shallowRef, type ComputedRef, type ShallowRef } from 'vue';
import type { ApiClient } from './client.ts';
import type { components } from './schema.ts';

export type WorkspaceDocument = components['schemas']['WorkspaceDocument'];
export type WorkspaceName = components['schemas']['WorkspaceName'];
export type SampleStatus = components['schemas']['SampleStatusDocument'];

export type Workspace = {
  // The engine's document, as last read; null until read.
  document: ShallowRef<WorkspaceDocument | null>;
  // The active workspace; null while unknown, and for an engine that does not
  // say (never taken to mean the user's own workspace, D446).
  active: ComputedRef<WorkspaceName | null>;
  // Whether the engine's document is the one that ships the sample inside the
  // engine (schema_version 2, D468); null while unread. An engine that still
  // builds the sample answers version 1 and is told to update.
  current: ComputedRef<boolean | null>;
  // Whether the shipped sample can be opened; null while unknown or for an
  // engine that does not ship one (D464).
  sampleAvailable: ComputedRef<boolean | null>;
  // The date the sample was prepared, as the engine wrote it; null when unknown.
  builtOn: ComputedRef<string | null>;
  // Reads GET /v1/workspace again.
  load(): Promise<WorkspaceDocument>;
  // Takes the IAN-Workspace header of a response: a change of workspace is
  // read again from the engine (D455).
  noteHeader(value: string | null): void;
  // Makes a fresh copy of the shipped sample and switches to it; opening while
  // it is already active resets it (SW8).
  open(): Promise<WorkspaceDocument>;
  // Switches back to the user's own workspace, discarding the sample's copy.
  leave(): Promise<WorkspaceDocument>;
};

// The one application-wide copy of the active workspace (D455).
export function createWorkspace(
  client: () => Promise<ApiClient>,
  // Called after a switch, so the shared caches of the old workspace go (D457).
  switched: () => void,
): Workspace {
  const document = shallowRef<WorkspaceDocument | null>(null);
  // The workspace the last header named; null when none was readable.
  let headerSeen: string | null = null;
  let reading: Promise<WorkspaceDocument> | null = null;

  function load(): Promise<WorkspaceDocument> {
    reading ??= client()
      .then((api) => api.get('/v1/workspace'))
      .then((result) => {
        document.value = result.data;
        headerSeen = result.data.active;
        return result.data;
      })
      .finally(() => {
        reading = null;
      });
    return reading;
  }

  async function switchTo(kind: WorkspaceName): Promise<WorkspaceDocument> {
    const api = await client();
    const result = await api.post('/v1/workspace', { body: { kind } });
    document.value = result.data;
    headerSeen = result.data.active;
    switched();
    return result.data;
  }

  return {
    document,
    active: computed(() => document.value?.active ?? null),
    current: computed(() =>
      document.value === null
        ? null
        : (document.value.schema_version as number) === 2,
    ),
    sampleAvailable: computed(() => {
      const sample = document.value?.sample as SampleStatus | undefined;
      return sample === undefined ? null : sample.available;
    }),
    builtOn: computed(() => {
      const sample = document.value?.sample as SampleStatus | undefined;
      return sample?.built_on ?? null;
    }),
    load,
    noteHeader(value) {
      if (value === null || value === headerSeen) return;
      headerSeen = value;
      if (document.value !== null && value !== document.value.active)
        void load().catch(() => {});
    },
    open: () => switchTo('sample'),
    leave: () => switchTo('user'),
  };
}
