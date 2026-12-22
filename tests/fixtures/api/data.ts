// Typed API documents shared by Vitest and Playwright. The types come from the
// vendored API description, so a shape change fails the type check.
import type { components } from '../../../src/api/schema.ts';
import type { WatchlistWithEntries } from '../../../src/api/watchlists.ts';

type Schemas = components['schemas'];

export const coreId = '11111111-1111-4111-8111-111111111111';
export const dividendsId = '22222222-2222-4222-8222-222222222222';
export const emptyId = '33333333-3333-4333-8333-333333333333';

export const info: Schemas['InfoDocument'] = {
  api_versions: ['v1'],
  database_id: '44444444-4444-4444-8444-444444444444',
  engine_version: '4.5.6',
  features: ['users', 'workspaces'],
  locales: [{ tag: 'en', name: 'English' }],
  providers: [
    { id: 'yahoo', name: 'Yahoo Finance' },
    { id: 'sec_edgar', name: 'SEC EDGAR' },
  ],
  schema_version: 8,
  sec_identity_configured: false,
};

// The engine's user (D516): with no name and no email, or with both.
export const userNone: Schemas['UserDocument'] = {
  schema_version: 1,
  user_id: '55555555-5555-4555-8555-555555555555',
  name: null,
  email: null,
  administrator: true,
  sec_identity_configured: false,
};

export const userStored = (
  name: string,
  email: string,
): Schemas['UserDocument'] => ({
  ...userNone,
  name,
  email,
  sec_identity_configured: true,
});

// The sample status the engine ships (D464): available, with the date it was
// prepared, or missing from the installation.
export const sampleStatus = (
  available = true,
): Schemas['SampleStatusDocument'] => ({
  available,
  built_on: available ? '2026-11-30' : null,
  definition_version: available ? 3 : null,
});

// The user's workspaces: the own one first, then the sample workspaces named
// (D514).
export const workspacesDocument = (
  samples: string[] = [],
  available = true,
): Schemas['WorkspacesDocument'] => ({
  schema_version: 1,
  items: [
    { schema_version: 1, name: 'default', kind: 'user' },
    ...samples.map((name) => ({
      schema_version: 1 as const,
      name,
      kind: 'sample' as const,
    })),
  ],
  sample: sampleStatus(available),
});

// The last strategy is made up: no GUI code names it.
export const strategies: Schemas['StrategiesDocument'] = {
  schema_version: 2,
  items: [
    {
      analysis: 'momentum',
      method: 'sma_crossover',
      label: 'Momentum',
      term: 'strategy-momentum',
    },
    {
      analysis: 'graham-number',
      method: 'graham_number',
      label: 'Graham Number',
      term: 'strategy-graham-number',
    },
    {
      analysis: 'quality-screen',
      method: 'quality_screen',
      label: 'Quality Screen',
      term: 'strategy-quality-screen',
    },
  ],
};

export const helpIndex: Schemas['HelpIndexDocument'] = {
  schema_version: 1,
  // The guides of help.ts, in the engine's order.
  documents: [
    {
      id: 'beginner-guide',
      title: "A Beginner's Guide to Investment Analysis in This Project",
    },
    { id: 'finance-math', title: 'Financial Math & Data Conventions' },
  ],
  groups: [
    {
      id: 'outcomes',
      title: 'Outcomes',
      terms: [
        {
          id: 'outcome-completed',
          name: 'Completed',
          definition: 'The analysis finished.',
        },
        {
          id: 'outcome-unavailable',
          name: 'Unavailable',
          definition: 'An input was unavailable.',
        },
        {
          id: 'outcome-not-applicable',
          name: 'Not Applicable',
          definition: 'The strategy does not apply.',
        },
        {
          id: 'outcome-failed',
          name: 'Failed',
          definition: 'The analysis failed.',
        },
      ],
    },
    {
      id: 'statuses',
      title: 'Statuses and reasons',
      terms: [
        { id: 'status-ok', name: 'Calculated', definition: 'A value.' },
        {
          id: 'status-unavailable',
          name: 'Not available',
          definition: 'No value.',
        },
        {
          id: 'status-not-applicable',
          name: 'Does not apply',
          definition: 'The strategy does not apply.',
        },
        {
          id: 'status-input-unavailable',
          name: 'Input not available',
          definition: 'An input was missing.',
        },
        {
          id: 'reason-insufficient-history',
          name: 'Not enough history',
          definition: 'Too few observations.',
        },
        {
          id: 'reason-instrument-kind',
          name: 'Instrument kind does not apply',
          definition: 'The kind of instrument is not covered.',
        },
        {
          id: 'headline-no-result',
          name: 'No result was stored',
          definition: 'The run stored no result.',
        },
        {
          id: 'headline-not-declared',
          name: 'Strategy no longer available',
          definition: 'The engine no longer declares the strategy.',
        },
      ],
    },
    {
      id: 'failures',
      title: 'Failures and provider checks',
      terms: [
        {
          id: 'failure-execution-error',
          name: 'Execution error',
          definition: 'The analysis stopped.',
        },
        {
          id: 'failure-historical-quality',
          name: 'Failure historical quality',
          definition: 'Made-up definition of failure-historical-quality.',
        },
        {
          id: 'status-provider-error',
          name: 'Provider error',
          definition: 'A data provider failed.',
        },
        {
          id: 'provider-unreachable',
          name: 'Provider unreachable',
          definition: 'Made-up definition of provider-unreachable.',
        },
        {
          id: 'provider-rate-limited',
          name: 'Provider rate limited',
          definition: 'Made-up definition of provider-rate-limited.',
        },
        {
          id: 'provider-unexpected-response',
          name: 'Provider unexpected response',
          definition: 'Made-up definition of provider-unexpected-response.',
        },
        {
          id: 'provider-no-data',
          name: 'Provider no data',
          definition: 'Made-up definition of provider-no-data.',
        },
        {
          id: 'failure-configuration-error',
          name: 'Failure configuration error',
          definition: 'Made-up definition of failure-configuration-error.',
        },
        {
          id: 'failure-no-eligible-observations',
          name: 'Failure no eligible observations',
          definition: 'Made-up definition of failure-no-eligible-observations.',
        },
        {
          id: 'status-invalid-input',
          name: 'Status invalid input',
          definition: 'Made-up definition of status-invalid-input.',
        },
        {
          id: 'failure-invalid-parameter',
          name: 'Failure invalid parameter',
          definition: 'Made-up definition of failure-invalid-parameter.',
        },
        {
          id: 'failure-database',
          name: 'Failure database',
          definition: 'Made-up definition of failure-database.',
        },
        {
          id: 'failure-backup',
          name: 'Failure backup',
          definition: 'Made-up definition of failure-backup.',
        },
        {
          id: 'failure-operation-in-progress',
          name: 'Failure operation in progress',
          definition: 'Made-up definition of failure-operation-in-progress.',
        },
        {
          id: 'failure-stored-data-unreadable',
          name: 'Failure stored data unreadable',
          definition: 'Made-up definition of failure-stored-data-unreadable.',
        },
        {
          id: 'failure-unsupported-run-version',
          name: 'Failure unsupported run version',
          definition: 'Made-up definition of failure-unsupported-run-version.',
        },
        {
          id: 'failure-not-found',
          name: 'Failure not found',
          definition: 'Made-up definition of failure-not-found.',
        },
        {
          id: 'failure-watchlist-empty',
          name: 'Failure watchlist empty',
          definition: 'Made-up definition of failure-watchlist-empty.',
        },
        {
          id: 'failure-name-conflict',
          name: 'Failure name conflict',
          definition: 'Made-up definition of failure-name-conflict.',
        },
        {
          id: 'failure-request-refused',
          name: 'Failure request refused',
          definition: 'Made-up definition of failure-request-refused.',
        },
        {
          id: 'failure-refresh-running',
          name: 'Failure refresh running',
          definition: 'Made-up definition of failure-refresh-running.',
        },
        {
          id: 'failure-service-already-running',
          name: 'Failure service already running',
          definition: 'Made-up definition of failure-service-already-running.',
        },
        {
          id: 'failure-service-start-failed',
          name: 'Failure service start failed',
          definition: 'Made-up definition of failure-service-start-failed.',
        },
        {
          id: 'failure-login-start-unavailable',
          name: 'Failure login start unavailable',
          definition: 'Made-up definition of failure-login-start-unavailable.',
        },
        {
          id: 'failure-scope-not-granted',
          name: 'Failure scope not granted',
          definition: 'Made-up definition of failure-scope-not-granted.',
        },
        {
          id: 'failure-user-limit-reached',
          name: 'Failure user limit reached',
          definition: 'Made-up definition of failure-user-limit-reached.',
        },
        {
          id: 'failure-sample-workspace',
          name: 'Failure sample workspace',
          definition: 'Made-up definition of failure-sample-workspace.',
        },
        {
          id: 'failure-port-unavailable',
          name: 'Failure port unavailable',
          definition: 'Made-up definition of failure-port-unavailable.',
        },
        {
          id: 'failure-instrument-profile-not-found',
          name: 'Instrument Profile Not Found',
          definition:
            'No instrument profile is stored for the ticker, so there are no details to show.',
        },
        {
          id: 'failure-company-about-not-found',
          name: 'Company Details Not Found',
          definition:
            'No company details are stored for the ticker, so there is nothing to show.',
        },
        {
          id: 'company-about',
          name: 'About the company',
          definition:
            'Current details about a company: what it does, where it is based and who runs it. They are not part of any analysis.',
        },
        {
          id: 'company-industry',
          name: 'Industry (as the data source describes it)',
          definition:
            "The industry a data source assigns to the company, in the source's own words.",
        },
        {
          id: 'entry-warning-ticker-not-recognized',
          name: 'Ticker Not Recognized',
          definition:
            'When an entry was added, the data providers answered and none of them identified the ticker. The entry was still added.',
        },
        {
          id: 'entry-warning-ticker-not-checked',
          name: 'Ticker Not Checked',
          definition:
            "When an entry was added, the ticker could not be checked, because a data provider or the engine's database was not available. The entry was still added.",
        },
        {
          id: 'entry-warning-ticker-not-in-sec-list',
          name: "Ticker Not in SEC EDGAR's List",
          definition:
            "When an entry was added, the ticker was recognized but is not in SEC EDGAR's ticker list. The entry was still added.",
        },
        {
          id: 'verdict-healthy',
          name: 'Healthy',
          definition: 'The provider answered.',
        },
        {
          id: 'verdict-no-data',
          name: 'No Data',
          definition: 'The provider answered and has nothing.',
        },
        {
          id: 'verdict-unreachable',
          name: 'Unreachable',
          definition: 'The provider did not answer.',
        },
      ],
    },
    {
      id: 'instruments',
      title: 'Instruments',
      terms: [
        {
          id: 'instrument-kind-equity',
          name: 'Equity',
          definition:
            'A share of ownership in a company, such as a common stock.',
        },
        {
          id: 'instrument-kind-etf',
          name: 'ETF',
          definition: 'A fund that trades on an exchange.',
        },
        {
          id: 'instrument-kind-cryptocurrency',
          name: 'Cryptocurrency',
          definition: 'A digital currency.',
        },
        // The listing-venue terms the fixtures use, as the engine serves them
        // at the vendored engine commit (D360).
        {
          id: 'listing-venue',
          name: 'Listing Venue',
          definition:
            "The market where an instrument's shares or units are listed for trading, written as the data provider reports it.",
        },
        {
          id: 'listing-venue-nasdaq',
          name: 'Nasdaq Stock Market',
          definition:
            'The Nasdaq Stock Market, a national securities exchange in the United States, with the market identifier code XNAS.',
        },
        {
          id: 'listing-venue-nyse',
          name: 'New York Stock Exchange',
          definition:
            'The New York Stock Exchange, a national securities exchange in the United States, with the market identifier code XNYS.',
        },
        {
          id: 'listing-venue-tsx',
          name: 'Toronto Stock Exchange',
          definition:
            "The Toronto Stock Exchange, Canada's main exchange for senior companies, with the market identifier code XTSE.",
        },
        {
          id: 'listing-venue-tsxv',
          name: 'TSX Venture Exchange',
          definition:
            'The TSX Venture Exchange, a Canadian exchange for early-stage and smaller companies, with the market identifier code XTSX.',
        },
        {
          id: 'listing-venue-cboe-canada',
          name: 'Cboe Canada',
          definition:
            'Cboe Canada, a Canadian exchange formerly called the NEO Exchange, with the market identifier code NEOE.',
        },
        {
          id: 'listing-venue-cse',
          name: 'Canadian Securities Exchange',
          definition:
            'The Canadian Securities Exchange, a Canadian exchange for smaller and emerging companies, with the market identifier code XCNQ.',
        },
        {
          id: 'unavailable-by-design',
          name: 'Why a Result Can Be Unavailable',
          definition:
            "An analysis gives no number rather than one built on a guess. An unavailable result tells you something about the company's data, and is not a fault.",
        },
      ],
    },
    {
      id: 'concepts',
      title: 'Concepts',
      terms: [
        {
          id: 'as-of-date',
          name: 'As-of Date',
          definition: 'The day the data is read as of.',
        },
        {
          id: 'ticker',
          name: 'Ticker',
          definition: 'The short symbol that identifies a security.',
        },
        {
          id: 'price-lookup',
          name: 'Price Lookup',
          definition:
            'A look at the price of a ticker, current or as of a day, with no analysis.',
        },
        {
          id: 'price-unavailable',
          name: 'Price Unavailable',
          definition: 'The data source gave no price.',
        },
        {
          id: 'price-earlier-session',
          name: 'Earlier Session',
          definition: 'The close is from a session before the day asked for.',
        },
        {
          id: 'quote-expired',
          name: 'Expired Quote',
          definition: 'The price is older than the freshness limit.',
        },
        {
          id: 'quote-recent',
          name: 'Recent Quote',
          definition: 'The price is within the freshness limit.',
        },
        {
          id: 'source-kind',
          name: 'Source of a Value',
          definition: 'Whether a value was fetched or reused.',
        },
        {
          id: 'license-class',
          name: 'License Class',
          definition:
            'What the terms of a data source allow you to do with its data.',
        },
        {
          id: 'license-open',
          name: 'Open Data',
          definition: 'Data you are free to copy and pass on.',
        },
        {
          id: 'license-attribution-required',
          name: 'Attribution Required',
          definition: 'Data you may pass on when you name its source.',
        },
        {
          id: 'license-personal-use-only',
          name: 'Personal Use Only',
          definition: 'Data for you alone, on your own devices.',
        },
        {
          id: 'license-user-supplied',
          name: 'User-Supplied Data',
          definition: 'A value that you entered yourself.',
        },
        {
          id: 'analysis-strategy',
          name: 'Analysis Strategy',
          definition: 'A rule-based way of analyzing a security.',
        },
        {
          id: 'watchlist',
          name: 'Watchlist',
          definition: 'A named, ordered list of entries.',
        },
        {
          id: 'entry',
          name: 'Entry',
          definition: 'One ticker paired with one selection.',
        },
        {
          id: 'analysis-run',
          name: 'Analysis Run',
          definition: 'One saved record of a single analysis attempt.',
        },
        {
          id: 'refresh',
          name: 'Refresh',
          definition: 'A pass that analyzes every entry again.',
        },
        // The terms of a refresh's record (GUI.5j): its end states and the
        // entries that saved no run.
        {
          id: 'refresh-queued',
          name: 'Refresh Queued',
          definition: 'A refresh that waits for the one before it.',
        },
        {
          id: 'refresh-completed',
          name: 'Refresh Completed',
          definition: 'A refresh in which every entry began and ended.',
        },
        {
          id: 'refresh-stopped',
          name: 'Refresh Stopped',
          definition: 'A refresh that ended before every entry began.',
        },
        {
          id: 'refresh-failed',
          name: 'Refresh Failed',
          definition: 'A refresh that ended on a problem of its own.',
        },
        {
          id: 'refresh-interrupted',
          name: 'Refresh Interrupted',
          definition: 'A refresh that the engine stopped running.',
        },
        {
          id: 'refresh-origin-schedule',
          name: 'Started by a Schedule',
          definition: 'A refresh that a watchlist schedule started.',
        },
        {
          id: 'refresh-origin-client',
          name: 'Started by an Application',
          definition: 'A refresh that a registered application started.',
        },
        {
          id: 'refresh-origin-api',
          name: 'Started Through the API',
          definition:
            'A refresh that a caller started with no application name.',
        },
        {
          id: 'refresh-origin-command-line',
          name: 'Started from the Command Line',
          definition: 'A refresh started with the ian command.',
        },
        {
          id: 'schedule-due-started',
          name: 'Scheduled Refresh Started',
          definition: 'A due time at which the refresh started.',
        },
        {
          id: 'schedule-due-skipped-late',
          name: 'Scheduled Refresh Skipped',
          definition: 'A due time reached 24 hours or more late.',
        },
        {
          id: 'schedule-due-not-started',
          name: 'Scheduled Refresh Not Started',
          definition: 'A due time at which the refresh could not start.',
        },
        {
          id: 'entry-not-started',
          name: 'Entry Not Started',
          definition: 'An entry that never began.',
        },
        {
          id: 'entry-unexpected-problem',
          name: 'Entry Stopped on an Unexpected Problem',
          definition: 'An entry that stopped before it had an outcome.',
        },
        {
          id: 'analysis-warning',
          name: 'Analysis Warning',
          definition: 'A note that a result may need care.',
        },
        {
          id: 'cell-max_price',
          name: 'Maximum Price',
          definition: 'The most a value strategy would pay.',
        },
        {
          id: 'analysis-limitation',
          name: 'Analysis Limitation',
          definition: 'A reason a result cannot say more.',
        },
      ],
    },
    {
      id: 'strategies',
      title: 'Strategies',
      terms: [
        {
          id: 'strategy-momentum',
          name: 'Momentum',
          definition: 'A trend strategy.',
        },
        {
          id: 'strategy-graham-number',
          name: 'Graham Number',
          definition: 'A value strategy.',
        },
        {
          id: 'strategy-quality-screen',
          name: 'Quality Screen',
          definition: 'A made-up strategy.',
        },
      ],
    },
  ],
};

export const references: Schemas['HelpReferencesDocument'] = {
  schema_version: 1,
  code_sets: {
    RunOutcome: {
      completed: 'outcome-completed',
      unavailable: 'outcome-unavailable',
      not_applicable: 'outcome-not-applicable',
      failed: 'outcome-failed',
    },
    PriceOutcome: {
      ok: 'price-available',
      unavailable: 'price-unavailable',
    },
    PriceReasonCode: {
      earlier_session: 'price-earlier-session',
    },
    QuoteFreshnessStatus: {
      recent_retrieval: 'quote-recent',
      expired: 'quote-expired',
    },
    SourceKind: {
      cache: 'source-kind',
      provider: 'source-kind',
    },
    RefreshOriginKind: {
      schedule: 'refresh-origin-schedule',
      client: 'refresh-origin-client',
      api: 'refresh-origin-api',
      command_line: 'refresh-origin-command-line',
    },
    DueResultName: {
      started: 'schedule-due-started',
      skipped_late: 'schedule-due-skipped-late',
      not_started: 'schedule-due-not-started',
    },
    RefreshEndState: {
      queued: 'refresh-queued',
      completed: 'refresh-completed',
      stopped: 'refresh-stopped',
      failed: 'refresh-failed',
      interrupted: 'refresh-interrupted',
    },
    CellStatusValue: {
      ok: 'status-ok',
      unavailable: 'status-unavailable',
      not_applicable: 'status-not-applicable',
      input_unavailable: 'status-input-unavailable',
    },
    ReasonCode: {
      insufficient_history: 'reason-insufficient-history',
      instrument_kind_not_applicable: 'reason-instrument-kind',
    },
    // The engine's FAILURE_REASON_CODE_TERMS at the vendored engine commit
    // (D262).
    FailureReasonCode: {
      execution_error: 'failure-execution-error',
      historical_quality: 'failure-historical-quality',
      provider_error: 'status-provider-error',
      provider_unreachable: 'provider-unreachable',
      provider_rate_limited: 'provider-rate-limited',
      provider_unexpected_response: 'provider-unexpected-response',
      provider_no_data: 'provider-no-data',
      configuration_error: 'failure-configuration-error',
      no_eligible_observations: 'failure-no-eligible-observations',
      invalid_input: 'status-invalid-input',
      invalid_parameter: 'failure-invalid-parameter',
      database_upgrade_required: 'failure-database',
      database_incompatible_schema: 'failure-database',
      database_busy: 'failure-database',
      database_permission_denied: 'failure-database',
      database_invalid_file: 'failure-database',
      database_io_error: 'failure-database',
      database_resources_unavailable: 'failure-database',
      database_initialization_failed: 'failure-database',
      database_migration_failed: 'failure-database',
      invalid_stored_run: 'failure-stored-data-unreadable',
      unsupported_run_version: 'failure-unsupported-run-version',
      watchlist_not_found: 'failure-not-found',
      watchlist_entry_not_found: 'failure-not-found',
      watchlist_empty: 'failure-watchlist-empty',
      watchlist_name_conflict: 'failure-name-conflict',
      analysis_run_not_found: 'failure-not-found',
      stored_selection_unreadable: 'failure-stored-data-unreadable',
      unsupported_projection: 'failure-stored-data-unreadable',
      not_authenticated: 'failure-request-refused',
      host_not_allowed: 'failure-request-refused',
      origin_not_allowed: 'failure-request-refused',
      endpoint_not_found: 'failure-not-found',
      refresh_job_not_found: 'failure-not-found',
      refresh_job_running: 'failure-refresh-running',
      service_already_running: 'failure-service-already-running',
      service_start_failed: 'failure-service-start-failed',
      login_start_unavailable: 'failure-login-start-unavailable',
      scope_not_granted: 'failure-scope-not-granted',
      client_not_found: 'failure-not-found',
      workspace_not_found: 'failure-not-found',
      workspace_name_conflict: 'failure-name-conflict',
      user_limit_reached: 'failure-user-limit-reached',
      schedule_not_found: 'failure-not-found',
      sample_unavailable: 'failure-sample-workspace',
      workspace_switch_refused: 'failure-sample-workspace',
      port_unavailable: 'failure-port-unavailable',
      help_term_not_found: 'failure-not-found',
      help_document_not_found: 'failure-not-found',
      instrument_profile_not_found: 'failure-instrument-profile-not-found',
      company_about_not_found: 'failure-company-about-not-found',
      backup_not_found: 'failure-not-found',
      backup_incompatible: 'failure-backup',
      database_backup_failed: 'failure-backup',
      operation_in_progress: 'failure-operation-in-progress',
    },
    // The engine's ENTRY_WARNING_CODE_TERMS and INSTRUMENT_KIND_TERMS at the
    // vendored engine commit (D262, D282).
    EntryWarningCode: {
      ticker_not_recognized: 'entry-warning-ticker-not-recognized',
      ticker_not_checked: 'entry-warning-ticker-not-checked',
      ticker_not_in_sec_list: 'entry-warning-ticker-not-in-sec-list',
    },
    InstrumentKind: {
      equity: 'instrument-kind-equity',
      etf: 'instrument-kind-etf',
      cryptocurrency: 'instrument-kind-cryptocurrency',
    },
    // The engine's LISTING_VENUE_TERMS at the vendored engine commit (D360).
    ListingVenue: {
      nasdaq: 'listing-venue-nasdaq',
      nyse: 'listing-venue-nyse',
      nyse_group: 'listing-venue-nyse-group',
      nyse_arca: 'listing-venue-nyse-arca',
      nyse_american: 'listing-venue-nyse-american',
      cboe: 'listing-venue-cboe',
      cboe_bzx: 'listing-venue-cboe-bzx',
      txse: 'listing-venue-txse',
      otc: 'listing-venue-otc',
      tsx: 'listing-venue-tsx',
      tsxv: 'listing-venue-tsxv',
      cboe_canada: 'listing-venue-cboe-canada',
      cse: 'listing-venue-cse',
    },
    ProviderCheckVerdict: {
      healthy: 'verdict-healthy',
      unreachable: 'verdict-unreachable',
      no_data: 'verdict-no-data',
    },
    HeadlineUnavailable: {
      no_result_stored: 'headline-no-result',
      strategy_not_declared: 'headline-not-declared',
    },
  },
};

export const watchlists: Schemas['WatchlistListDocument'] = {
  schema_version: 3,
  has_more: false,
  items: [
    {
      watchlist_id: coreId,
      display_name: 'Core',
      entry_count: 3,
      created_at: '2026-10-30T17:00:00+00:00',
      updated_at: '2026-11-02T15:00:00+00:00',
      latest_refresh: null,
    },
    {
      watchlist_id: dividendsId,
      display_name: 'Dividends',
      entry_count: 1,
      created_at: '2026-11-01T16:00:00+00:00',
      updated_at: null,
      latest_refresh: null,
    },
    {
      watchlist_id: emptyId,
      display_name: 'Empty',
      entry_count: 0,
      created_at: '2026-11-03T16:00:00+00:00',
      updated_at: null,
      latest_refresh: null,
    },
  ],
};

const momentum = {
  method_id: 'sma_crossover',
  as_of: null,
  use_cache: true,
} as const;

// An entry's stable ID (engine 0.2.0a15): the watchlist's number and the
// entry's own, so each fixture entry has its own.
export const entryId = (watchlist: number, entry: number): string =>
  `e${watchlist}${'0'.repeat(7)}-0000-4000-8000-${String(entry).padStart(12, '0')}`;

// Each watchlist's document with all of its entries. The fake engine serves
// the document alone and the entries a page at a time.
export const watchlistDocuments: Record<string, WatchlistWithEntries> = {
  [coreId]: {
    schema_version: 3,
    watchlist_id: coreId,
    display_name: 'Core',
    entry_count: 3,
    created_at: '2026-10-30T17:00:00+00:00',
    updated_at: '2026-11-02T15:00:00+00:00',
    latest_refresh: null,
    entries: [
      {
        entry_id: entryId(1, 1),
        index: 1,
        ticker: 'ACME',
        selection: momentum,
      },
      {
        entry_id: entryId(1, 2),
        index: 2,
        ticker: 'ACME',
        selection: {
          method_id: 'graham_number',
          as_of: '2025-12-31',
          bvps_override: null,
          eps_override: null,
          quote_override: null,
          use_cache: true,
        },
      },
      {
        entry_id: entryId(1, 3),
        index: 3,
        ticker: 'ZED',
        // A strategy with no GUI code: the type allows only the five known
        // methods, so the made-up one is cast.
        selection: {
          method_id: 'quality_screen',
          as_of: '2026-10-30T18:02:00+00:00',
          use_cache: true,
        } as unknown as Schemas['PiotroskiSelection'],
      },
    ],
  },
  [dividendsId]: {
    schema_version: 3,
    watchlist_id: dividendsId,
    display_name: 'Dividends',
    entry_count: 1,
    created_at: '2026-11-01T16:00:00+00:00',
    updated_at: null,
    latest_refresh: null,
    entries: [
      {
        entry_id: entryId(2, 1),
        index: 1,
        ticker: 'DIVI',
        selection: momentum,
      },
    ],
  },
  [emptyId]: {
    schema_version: 3,
    watchlist_id: emptyId,
    display_name: 'Empty',
    entry_count: 0,
    created_at: '2026-11-03T16:00:00+00:00',
    updated_at: null,
    latest_refresh: null,
    entries: [],
  },
};

// A watchlist's document as the engine serves it, without the entries.
export function summaryOf(
  watchlist: WatchlistWithEntries,
): Schemas['WatchlistDocument'] {
  const document: Partial<WatchlistWithEntries> = { ...watchlist };
  delete document.entries;
  return document as Schemas['WatchlistDocument'];
}

// One page of a watchlist's entries, as GET /v1/watchlists/{id}/entries
// serves it (default 100 rows).
export function entriesPage(
  watchlist: WatchlistWithEntries,
  parameters: URLSearchParams = new URLSearchParams(),
): Schemas['WatchlistEntriesDocument'] {
  const limit = Number(parameters.get('limit') ?? 100);
  const offset = Number(parameters.get('offset') ?? 0);
  return {
    schema_version: 1,
    watchlist: summaryOf(watchlist),
    items: watchlist.entries.slice(offset, offset + limit),
    has_more: offset + limit < watchlist.entries.length,
  };
}

const counts = (
  completed: number,
  unavailable: number,
  notApplicable: number,
  failed: number,
): Schemas['RefreshOutcomeCountsDocument'] => ({
  completed,
  unavailable,
  not_applicable: notApplicable,
  failed,
});

export const refreshes: Schemas['RefreshSummaryItemDocument'][] = [
  {
    refresh_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    watchlist_id: coreId,
    watchlist_name: 'Core (as it was)',
    first_completed_at: '2026-10-30T17:58:00+00:00',
    last_completed_at: '2026-10-30T18:02:00+00:00',
    run_count: 12,
    outcome_counts: counts(9, 2, 0, 1),
    origin: null,
    origin_kind: null,
    started_at: null,
    ended_at: null,
    end_state: null,
    entry_count: null,
    unexpected_problem_count: null,
    not_started_count: null,
  },
  {
    refresh_id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    watchlist_id: null,
    watchlist_name: null,
    first_completed_at: '2026-10-29T13:15:00+00:00',
    last_completed_at: '2026-10-29T13:15:30+00:00',
    run_count: 3,
    outcome_counts: counts(3, 0, 0, 0),
    origin: null,
    origin_kind: null,
    started_at: null,
    ended_at: null,
    end_state: null,
    entry_count: null,
    unexpected_problem_count: null,
    not_started_count: null,
  },
];

const run = (
  n: number,
  ticker: string,
  method: string,
  outcome: Schemas['RunOutcome'],
  completed: string,
  refreshId: string | null = null,
): Schemas['RunSummaryDocument'] => ({
  analysis_run_id: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
  ticker,
  method_id: method,
  outcome,
  completed_at: completed,
  refresh_id: refreshId,
});

// Newest first. The first four are distinct; the rest fill a second page.
export const runs: Schemas['RunSummaryDocument'][] = [
  run(1, 'MSFT', 'graham_number', 'completed', '2026-11-02T14:41:00+00:00'),
  run(2, 'MSFT', 'sma_crossover', 'unavailable', '2026-10-30T18:02:00+00:00'),
  run(
    3,
    'ZED',
    'quality_screen',
    'completed',
    '2026-10-29T18:02:00+00:00',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  ),
  run(4, 'OLD', 'retired_method', 'failed', '2026-10-28T18:02:00+00:00'),
  ...Array.from({ length: 51 }, (_unused, index) =>
    run(
      5 + index,
      'ACME',
      'sma_crossover',
      'completed',
      `2026-10-${String(27 - (index % 20)).padStart(2, '0')}T12:00:00+00:00`,
    ),
  ),
];

// The engine's database status (API.25): ready, with the given number of backups.
export function databaseStatus(
  state: components['schemas']['DatabaseStateName'] = 'ready',
  backupCount = 0,
): components['schemas']['DatabaseStatusDocument'] {
  return {
    schema_version: 3,
    state,
    current_revision: state === 'upgrade_required' ? '0006' : '0016',
    expected_revision: '0016',
    upgrade_needed: state === 'upgrade_required',
    backups: backupCount,
    personal_use_data_stored: false,
    database_id: state === 'missing' ? null : info.database_id,
    saved_runs: null,
    size_bytes: null,
  };
}

// One backup of the user's data, made at the given time.
export function backupDocument(
  kind: components['schemas']['BackupKindName'],
  createdAt: string,
  sizeBytes = 204800,
): components['schemas']['BackupDocument'] {
  return {
    schema_version: 1,
    id: `bk-${createdAt.replace(/[-:]/g, '')}`,
    created_at: createdAt,
    kind,
    engine_version: '0.2.0a15',
    revision: '0010',
    size_bytes: sizeBytes,
  };
}
