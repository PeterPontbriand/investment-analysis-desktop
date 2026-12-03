// A mock engine that keeps what the real one keeps between requests: the SEC
// identity, the active workspace and the shipped sample (GUI.5b5). A test
// changes the `World` it passes in, and the handler answers from it.
import type { components } from '../../src/api/schema.ts';
import {
  info,
  secIdentityNone,
  secIdentityStored,
} from '../fixtures/api/data.ts';
import { failure, ok, type Reply } from '../fixtures/api/server.ts';
import type { Handler } from './engine-mock.ts';

type Schemas = components['schemas'];

export type World = {
  identity: string | null;
  workspace: 'user' | 'sample';
  // The identity the environment supplies, which is never shown.
  fromEnvironment: boolean;
  // Whether the engine ships a prebuilt sample (D464).
  sampleAvailable: boolean;
  // An older engine answers the workspace with schema version 1 (D468).
  schemaVersion: number;
  // A refresh is running, so the engine refuses a workspace switch.
  refreshRunning: boolean;
};

export const newWorld = (world: Partial<World> = {}): World => ({
  identity: null,
  workspace: 'user',
  fromEnvironment: false,
  sampleAvailable: true,
  schemaVersion: 2,
  refreshRunning: false,
  ...world,
});

export function engineWorld(world: World): Handler {
  const identity = (): Schemas['SecIdentityDocument'] =>
    world.identity !== null
      ? secIdentityStored(world.identity)
      : world.fromEnvironment
        ? { ...secIdentityNone, configured: true, source: 'environment' }
        : secIdentityNone;
  return (url, request): Reply | undefined => {
    const { method } = request;
    switch (url.pathname) {
      case '/v1/info':
        return ok({
          ...info,
          sec_identity_configured: identity().configured,
          sec_identity_source: identity().source,
          workspace: world.workspace,
        });
      case '/v1/sec-identity':
        if (method === 'PUT') {
          const text = (request.body as { identity: string }).identity.trim();
          if (text === 'bad')
            return failure(
              400,
              'invalid_parameter',
              'The identity must not have line breaks.',
            );
          world.identity = text;
        }
        if (method === 'DELETE') world.identity = null;
        return ok(identity());
      case '/v1/workspace':
        if (method === 'POST') {
          const kind = (request.body as { kind: 'user' | 'sample' }).kind;
          if (world.refreshRunning)
            return failure(
              409,
              'workspace_switch_refused',
              'A refresh is running.',
            );
          if (kind === 'sample' && !world.sampleAvailable)
            return failure(
              409,
              'sample_unavailable',
              'This engine has no sample.',
            );
          world.workspace = kind;
        }
        return ok({
          schema_version: world.schemaVersion,
          active: world.workspace,
          sample: {
            available: world.sampleAvailable,
            built_on: world.sampleAvailable ? '2026-11-30' : null,
            definition_version: world.sampleAvailable ? 3 : null,
          },
        });
      default:
        return undefined;
    }
  };
}
