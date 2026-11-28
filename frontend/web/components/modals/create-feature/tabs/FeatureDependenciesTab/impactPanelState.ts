import { DependencyImpactPath } from 'common/types/responses'

export function dependentIdsToHighlight(
  rows: DependencyImpactPath[],
  exploreDisabled: boolean,
): Set<number> {
  if (!exploreDisabled) {
    return new Set<number>()
  }
  return new Set(rows.map((row) => row.dependent.id))
}

export function exploreDisableButtonLabel(
  featureName: string,
  exploreDisabled: boolean,
): string {
  return exploreDisabled
    ? 'Hide disable impact'
    : `Explore if ${featureName} were disabled`
}