import { computed, shallowRef, type ComputedRef, type ShallowRef } from 'vue';
import { ApiError, type ApiClient } from './client.ts';
import type { components } from './schema.ts';

export type WorkspacesDocument = components['schemas']['WorkspacesDocument'];
export type WorkspaceKind = components['schemas']['WorkspaceKindName'];
type SampleStatus = components['schemas']['SampleStatusDocument'];

// The name of the user's own workspace, which a request reaches by sending no
// IAN-Workspace header.
export const defaultWorkspaceName = 'default';

// The name of the one sample workspace this application makes. A user may have
// several sample workspaces in the engine; the application offers one (D514).
export const sampleWorkspaceName = 'sample';

export type Workspace = {
  // The engine's list of workspaces, as last read; null until read.
  document: ShallowRef<WorkspacesDocument | null>;
  // The name the application sends in the IAN-Workspace header, or null for
  // the user's own workspace. The engine keeps no current workspace (D514).
  header(): string | null;
  // The kind of the workspace the application works in; null while unknown
  // (never taken to mean the user's own workspace, D446).
  active: ComputedRef<WorkspaceKind | null>;
  // Whether the shipped sample can be copied into a sample workspace; null
  // while unknown (D464).
  sampleAvailable: ComputedRef<boolean | null>;
  // The date the sample was prepared, as the engine wrote it; null when unknown.
  builtOn: ComputedRef<string | null>;
  // Reads GET /v1/workspaces again.
  load(): Promise<WorkspacesDocument>;
  // Goes back to the user's own workspace when the engine does not have the
  // workspace the application works in (D515).
  missing(name: string): void;
  // Makes a fresh copy of the shipped sample and works in it; opening while
  // the sample workspace exists discards it first (SW8).
  open(): Promise<void>;
  // Works in the user's own workspace again and discards the sample workspace.
  leave(): Promise<void>;
};

// The one application-wide record of the workspace in use (D455, D514). The
// choice is kept across restarts through `chosen` and `choose`.
export function createWorkspace(
  client: () => Promise<ApiClient>,
  // The name chosen before the application started; null for the user's own.
  chosen: string | null,
  // Called with each new choice, so it can be kept.
  choose: (name: string | null) => void,
  // Called after the workspace in use changed, so the shared caches of the old
  // workspace go (D457).
  switched: () => void,
): Workspace {
  const document = shallowRef<WorkspacesDocument | null>(null);
  const selected = shallowRef<string | null>(chosen);
  let reading: Promise<WorkspacesDocument> | null = null;

  function select(name: string | null): void {
    selected.value = name;
    choose(name);
  }

  function load(): Promise<WorkspacesDocument> {
    reading ??= client()
      .then((api) => api.get('/v1/workspaces'))
      .then((result) => {
        document.value = result.data;
        const name = selected.value;
        if (name !== null && !result.data.items.some((i) => i.name === name))
          missing(name);
        return result.data;
      })
      .finally(() => {
        reading = null;
      });
    return reading;
  }

  function missing(name: string): void {
    if (selected.value !== name) return;
    select(null);
    switched();
    void load().catch(() => {});
  }

  async function open(): Promise<void> {
    const api = await client();
    const previous = selected.value;
    const listed = (await api.get('/v1/workspaces')).data;
    if (listed.items.some((item) => item.name === sampleWorkspaceName)) {
      select(null);
      try {
        await api.delete('/v1/workspaces/{name}', {
          path: { name: sampleWorkspaceName },
        });
      } catch (problem) {
        select(previous);
        throw problem;
      }
    }
    await api.post('/v1/workspaces', {
      body: { name: sampleWorkspaceName, kind: 'sample' },
    });
    select(sampleWorkspaceName);
    switched();
    await load();
  }

  async function leave(): Promise<void> {
    const api = await client();
    const previous = selected.value;
    select(null);
    try {
      await api.delete('/v1/workspaces/{name}', {
        path: { name: sampleWorkspaceName },
      });
    } catch (problem) {
      // A copy the engine no longer has needs no discarding.
      const gone =
        problem instanceof ApiError &&
        problem.reasonCode === 'workspace_not_found';
      if (!gone) {
        select(previous);
        throw problem;
      }
    }
    switched();
    await load();
  }

  return {
    document,
    header: () => selected.value,
    active: computed(() => {
      const name = selected.value ?? defaultWorkspaceName;
      return (
        document.value?.items.find((item) => item.name === name)?.kind ?? null
      );
    }),
    sampleAvailable: computed(() => {
      const sample = document.value?.sample as SampleStatus | undefined;
      return sample === undefined ? null : sample.available;
    }),
    builtOn: computed(() => document.value?.sample.built_on ?? null),
    load,
    missing,
    open,
    leave,
  };
}
