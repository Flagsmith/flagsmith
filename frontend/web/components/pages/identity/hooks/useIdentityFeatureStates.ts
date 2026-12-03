import { useMemo } from 'react'
import keyBy from 'lodash/keyBy'
import { useGetIdentityQuery } from 'common/services/useIdentity'
import {
  useGetIdentityFeatureStatesAllQuery,
  useGetIdentityFeatureStatesQuery,
} from 'common/services/useIdentityFeatureState'

// The identity, its own overrides, and what it actually receives once
// segments and overrides are applied
export const useIdentityFeatureStates = (
  environmentId: string,
  identityId: string,
) => {
  const identity = useGetIdentityQuery({ environmentId, id: identityId })
  const overrides = useGetIdentityFeatureStatesQuery({
    environmentId,
    identityId,
  })
  // Segments, traits and environment values all change what an identity
  // resolves to, so read it fresh on each visit.
  const resolved = useGetIdentityFeatureStatesAllQuery(
    { environment: environmentId, user: identityId },
    { refetchOnMountOrArgChange: true },
  )

  const overridesByFeature = useMemo(
    () => overrides.data && keyBy(overrides.data, (v) => v.feature),
    [overrides.data],
  )
  const resolvedByName = useMemo(
    () => resolved.data && keyBy(resolved.data, (v) => v.feature.name),
    [resolved.data],
  )

  return {
    identity: identity.data,
    isError: identity.isError || overrides.isError || resolved.isError,
    overridesByFeature,
    resolvedByName,
  }
}
