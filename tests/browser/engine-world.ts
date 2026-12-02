// A mock engine that keeps what the real one keeps between requests: the SEC
// identity, the active workspace and the sample's build (GUI.5b). A test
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
  sample: Schemas['SampleStateName'];
  // Steps a running build has done; each read of the sample adds one.
  buildDone: number;
  buildTotal: number;
  // Why the last build failed, when it did.
  buildFailure: string | null;
  // Whether a build ends ready, or failed, once it has run its steps.
  buildEndsIn: 'ready' | 'failed';
};

export const newWorld = (world: Partial<World> = {}): World => ({
  identity: null,
  workspace: 'user',
  fromEnvironment: false,
  sample: 'absent',
  buildDone: 0,
  buildTotal: 4,
  buildFailure: null,
  buildEndsIn: 'ready',
  ...world,
});

const sampleDocument = (world: World): Schemas['SampleDocument'] => ({
  schema_version: 1,
  state: world.sample,
  definition_version: world.sample === 'absent' ? null : 1,
  current_definition_version: world.sample === 'outdated' ? 2 : 1,
  build:
    world.sample === 'building'
      ? {
          state: 'running',
          completed_steps: world.buildDone,
          total_steps: world.buildTotal,
          failure: null,
        }
      : world.sample === 'failed'
        ? {
            state: 'failed',
            completed_steps: world.buildDone,
            total_steps: world.buildTotal,
            failure: {
              ...(failure(409, 'sample_build_failed', world.buildFailure ?? '')
                .body as Schemas['FailureEnvelope']),
            },
          }
        : null,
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
      case '/v1/sample':
        if (method === 'POST') {
          if (world.sample === 'building')
            return failure(409, 'sample_build_running', 'A build is running.');
          world.sample = 'building';
          world.buildDone = 0;
          return { ...ok(sampleDocument(world)), status: 202 };
        }
        if (method === 'DELETE') {
          if (world.workspace === 'sample')
            return failure(409, 'sample_active', 'The sample is open.');
          world.sample = 'absent';
          return ok(sampleDocument(world));
        }
        if (world.sample === 'building') {
          // Each read of a running build finds it one step further.
          world.buildDone += 1;
          if (world.buildDone >= world.buildTotal) {
            world.sample = world.buildEndsIn;
            if (world.buildEndsIn === 'failed')
              world.buildFailure ??= 'The build could not read its data.';
          }
        }
        return ok(sampleDocument(world));
      case '/v1/workspace':
        if (method === 'POST') {
          const kind = (request.body as { kind: 'user' | 'sample' }).kind;
          if (world.sample === 'building')
            return failure(
              409,
              'workspace_switch_refused',
              'A build is running.',
            );
          if (
            kind === 'sample' &&
            world.sample !== 'ready' &&
            world.sample !== 'outdated'
          )
            return failure(409, 'sample_not_built', 'The sample is not built.');
          world.workspace = kind;
        }
        return ok({
          schema_version: 1,
          active: world.workspace,
          sample: sampleDocument(world),
        });
      default:
        return undefined;
    }
  };
}
