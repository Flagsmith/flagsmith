export type SetupResource =
  | 'environment'
  | 'experiment'
  | 'feature'
  | 'identity'
  | 'integration'
  | 'master_api_key'
  | 'metric'
  | 'organisation'
  | 'project'
  | 'release_pipeline'
  | 'role'
  | 'segment'
  | 'server_side_key'

export type CopiedKeyType =
  | 'client_side'
  | 'organisation_api_key'
  | 'server_side'

export type KeyCopyLocation = 'api_key_modal' | 'sdk_keys_page'
