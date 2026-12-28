import { Res } from 'common/types/responses'

// The SAML request endpoint answers with JSON naming the IdP URL in
// headers.Location; no URL means the organisation has no usable SAML setup.
export const getSamlRedirect = (
  res: Res['samlLoginRequest'] | undefined,
): string | null => res?.headers?.Location || null
