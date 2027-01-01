import type { MessageKey } from '../i18n/index.ts';
import type { EngineConnection } from '../platform/index.ts';
import { ApiError } from './client.ts';

// The codes of a database that cannot be used as it is; each has its own
// message (D484). The update screen handles database_upgrade_required.
const databaseCodeMessages: Record<string, MessageKey> = {
  database_upgrade_required: 'dataCare.failure.upgradeRequired',
  database_incompatible_schema: 'dataCare.failure.newerVersion',
  database_initialization_failed: 'dataCare.failure.notPrepared',
  database_migration_failed: 'dataCare.failure.updateFailed',
  database_backup_failed: 'dataCare.failure.backupFailed',
  database_permission_denied: 'dataCare.failure.permission',
};

// The catalog message for a database_* code at launch, or null for any other code.
function databaseMessage(code: string | null): MessageKey | null {
  if (code === null) return null;
  if (code === 'database_incompatible_schema')
    return 'engine.state.databaseNewer';
  if (
    code === 'database_upgrade_required' ||
    code === 'database_initialization_failed' ||
    code === 'database_migration_failed'
  )
    return 'engine.state.databaseSetup';
  if (code === 'database_busy') return 'engine.state.databaseBusy';
  if (code.startsWith('database_')) return 'engine.state.databaseOther';
  return null;
}

// The catalog message for an engine that did not start: chosen by state and,
// for a launch failure, by reason code. The engine's own reason text is never shown.
export function connectionMessage(
  connection: Exclude<EngineConnection, { state: 'ready' }>,
): MessageKey {
  switch (connection.state) {
    case 'no_engine':
      return 'engine.noEngine';
    case 'not_found':
      return 'engine.state.notFound';
    case 'stopped':
      return 'engineCare.stopped.heading';
    case 'timed_out':
      return 'engine.state.timedOut';
    case 'launch_failed':
      return (
        databaseMessage(connection.reasonCode) ?? 'engine.state.launchFailed'
      );
  }
}

// Failures whose reason message the API words for a person: shown as given.
// They are failures about one stored thing, about an action's request, or about
// a provider that could not answer a lookup (D300).
const reasonShownCodes = new Set([
  'watchlist_not_found',
  'watchlist_name_conflict',
  'watchlist_empty',
  'watchlist_entry_not_found',
  'analysis_run_not_found',
  'stored_selection_unreadable',
  'unsupported_run_version',
  'invalid_stored_run',
  'unsupported_projection',
  // The sample workspace's failures, worded for a person by the API.
  'sample_unavailable',
  'workspace_switch_refused',
  // A lookup that no provider could answer; the engine names the provider.
  'provider_no_data',
  'provider_unreachable',
  'provider_rate_limited',
  'provider_unexpected_response',
]);

// What a screen shows for a request that failed.
export type FailureView =
  // The API's reason message, in the language the response says.
  | { kind: 'reason'; text: string; lang: string | null }
  | { kind: 'message'; key: MessageKey; retry: boolean };

export function failureView(error: unknown): FailureView {
  if (error instanceof ApiError) {
    if (error.kind === 'engine_exited')
      return { kind: 'message', key: 'engine.state.exited', retry: false };
    if (error.kind === 'unreachable')
      return { kind: 'message', key: 'engine.unreachable', retry: false };
    const code = error.reasonCode;
    if (code !== null && reasonShownCodes.has(code) && error.reason)
      return {
        kind: 'reason',
        text: error.reason,
        lang: error.contentLanguage,
      };
    // The engine's text for this failure names a raw refresh identifier.
    if (code === 'refresh_job_running')
      return { kind: 'message', key: 'actions.refreshRunning', retry: false };
    // The care of the user's data has its own messages, worded by the
    // application from the code alone (D484).
    if (code === 'operation_in_progress')
      return {
        kind: 'message',
        key: 'dataCare.failure.inProgress',
        retry: true,
      };
    if (code === 'backup_not_found')
      return {
        kind: 'message',
        key: 'dataCare.failure.notFound',
        retry: false,
      };
    if (code === 'backup_incompatible')
      return {
        kind: 'message',
        key: 'dataCare.failure.incompatible',
        retry: false,
      };
    // A request that fails on the database has its own messages: the launch
    // messages tell the reader to restart the application (H1).
    if (code !== null && code in databaseCodeMessages)
      return {
        kind: 'message',
        key: databaseCodeMessages[code] as MessageKey,
        retry: false,
      };
    if (code === 'database_busy')
      return { kind: 'message', key: 'state.databaseBusy', retry: true };
    if (code?.startsWith('database_'))
      return { kind: 'message', key: 'state.databaseOther', retry: false };
  }
  return { kind: 'message', key: 'state.defect', retry: false };
}
