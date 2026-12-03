import cloneDeep from 'lodash/cloneDeep'
import each from 'lodash/each'
import findIndex from 'lodash/findIndex'
import data from 'common/data/base/_data'
import { getCurrentEnvironment } from 'common/hooks/useCurrentProject'
import { useFeatureList } from 'common/hooks/useFeatureList'
import { mergeChangeSets } from 'common/services/useChangeRequest'

export default (WrappedComponent) => {
  class HOC extends React.Component {
    static displayName = 'withFoo'

    constructor(props) {
      super(props)
      this.state = {}
    }

    componentDidMount() {
      this.getOverrides()
    }

    componentDidUpdate(prevProps, prevState, snapshot) {
      if (
        prevProps.environmentId !== this.props.environmentId ||
        prevProps.featureSavedCount !== this.props.featureSavedCount
      ) {
        this.getOverrides()
      }
    }

    getOverrides = () => {
      if (this.props.projectFlag) {
        //todo: migrate to useSegmentFeatureState
        const projectId = this.props.projectFlag.project
        Promise.all([
          data.get(
            `${Project.api}features/feature-segments/?environment=${
              getCurrentEnvironment(this.props.environmentId)?.id
            }&feature=${this.props.projectFlag.id}`,
          ),
          data.get(
            `${Project.api}features/featurestates/?environment=${
              getCurrentEnvironment(this.props.environmentId)?.id
            }&feature=${this.props.projectFlag.id}`,
          ),
          this.props.changeRequest?.change_sets
            ? data.get(
                `${Project.api}projects/${projectId}/segments/?page_size=1000`,
              )
            : Promise.resolve({ results: [] }),
        ]).then(([res, res2, segmentsRes]) => {
          const results = res.results
          const featureStates = res2.results
          const environmentOverride = res2.results.find(
            (v) => !v.feature_segment && !v.identity,
          )
          each(featureStates, (f) => {
            if (f.feature_segment) {
              const index = findIndex(results, { id: f.feature_segment })
              if (index !== -1) {
                results[index].value = Utils.featureStateToValue(
                  f.feature_state_value,
                )
                results[index].enabled = f.enabled
                results[index].feature_segment_value = f
                const multiVariates =
                  res2 &&
                  res2.results.find(
                    (mv) => mv.feature_segment === f.feature_segment,
                  )
                results[index].multivariate_feature_state_values =
                  (multiVariates &&
                    multiVariates.multivariate_feature_state_values) ||
                  []
                results[index].multivariate_options =
                  f.multivariate_feature_state_values
              }
            }
          })

          let segmentOverrides
          if (this.props.changeRequest?.change_sets) {
            // Add changesets to existing segment overrides
            const mergedFeatureStates = mergeChangeSets(
              this.props.changeRequest.change_sets,
              featureStates,
              this.props.changeRequest.conflicts,
            )

            // Get segment IDs marked for deletion
            const segmentIdsToDelete =
              this.props.changeRequest.change_sets?.flatMap(
                (changeSet) => changeSet.segment_ids_to_delete_overrides || [],
              ) || []

            segmentOverrides = results.map((currentSegmentOverride) => {
              const changedFeatureState = mergedFeatureStates.find(
                (featureState) =>
                  featureState.feature_segment?.segment ===
                  currentSegmentOverride.segment,
              )

              // Any segment_ids_to_delete_overrides should be marked as toRemove
              const toRemove = segmentIdsToDelete.includes(
                currentSegmentOverride.segment,
              )

              if (changedFeatureState) {
                return {
                  ...currentSegmentOverride,
                  ...changedFeatureState,
                  id: changedFeatureState.id || currentSegmentOverride.id,
                  is_feature_specific:
                    changedFeatureState.feature_segment?.is_feature_specific,
                  multivariate_options:
                    changedFeatureState.multivariate_feature_state_values || [],
                  priority: changedFeatureState.feature_segment?.priority || 0,
                  segment: changedFeatureState.feature_segment?.segment,
                  segment_name:
                    changedFeatureState.feature_segment?.segment_name ||
                    currentSegmentOverride.segment_name,
                  toRemove,
                  uuid:
                    changedFeatureState.feature_segment?.uuid ||
                    currentSegmentOverride.uuid,
                  value: Utils.featureStateToValue(
                    changedFeatureState.feature_state_value,
                  ),
                }
              }

              return toRemove
                ? { ...currentSegmentOverride, toRemove }
                : currentSegmentOverride
            })

            // Add any new segment overrides from the changesets
            mergedFeatureStates
              .filter(
                (featureState) =>
                  !!featureState.feature_segment?.segment &&
                  !results.find(
                    (currentOverride) =>
                      currentOverride.segment ===
                      featureState.feature_segment.segment,
                  ),
              )
              .forEach((newFeatureState) => {
                // Look up segment metadata from segments API to get segment name
                const segmentMetadata = segmentsRes.results?.find(
                  (segment) =>
                    segment.id === newFeatureState.feature_segment?.segment,
                )

                segmentOverrides.push({
                  enabled: newFeatureState.enabled,
                  environment: newFeatureState.environment,
                  feature: newFeatureState.feature,
                  id: newFeatureState.id,
                  is_feature_specific:
                    newFeatureState.feature_segment?.is_feature_specific,
                  multivariate_options:
                    newFeatureState.multivariate_feature_state_values || [],
                  priority: newFeatureState.feature_segment?.priority || 0,
                  segment: newFeatureState.feature_segment?.segment,
                  segment_name:
                    newFeatureState.feature_segment?.segment_name ||
                    segmentMetadata?.name ||
                    'Unknown Segment',
                  uuid: newFeatureState.feature_segment?.uuid,
                  value: Utils.featureStateToValue(
                    newFeatureState.feature_state_value,
                  ),
                })
              })
          } else {
            segmentOverrides = results.concat(
              (this.props.newSegmentOverrides || []).map((v, i) => ({
                ...v,
              })),
            )
          }
          // Priorities are kept as stored, as system segment overrides'
          // can't change.
          segmentOverrides = segmentOverrides.map((v, i) => ({
            ...v,
            originalPriority: v.priority ?? i,
            priority: v.priority ?? i,
          }))

          const originalSegmentOverrides = cloneDeep(segmentOverrides)
          this.setState({
            environmentVariations:
              environmentOverride &&
              environmentOverride.multivariate_feature_state_values &&
              environmentOverride.multivariate_feature_state_values,
            originalSegmentOverrides,
            segmentOverrides,
          })
        })
      }
    }

    onEnvironmentVariationsChange = (environmentVariations) => {
      this.setState({ environmentVariations })
    }

    removeMultivariateOption = (id) => {
      this.setState({
        segmentOverrides:
          this.state.segmentOverrides &&
          this.state.segmentOverrides.map((v) => ({
            ...v,
            multivariate_options:
              v.multivariate_options &&
              v.multivariate_options.filter(
                (m) => m.multivariate_feature_option !== id,
              ),
          })),
      })
    }

    updateSegments = (segmentOverrides) => this.setState({ segmentOverrides })

    render() {
      return (
        <WrappedComponent
          updateSegments={this.updateSegments}
          onEnvironmentVariationsChange={this.onEnvironmentVariationsChange}
          removeMultivariateOption={this.removeMultivariateOption}
          {...this.props}
          {...this.state}
        />
      )
    }
  }

  // Reloads the overrides after each feature save.
  const WithFeatureSaves = (props) => {
    const { savedCount } = useFeatureList()
    return <HOC {...props} featureSavedCount={savedCount} />
  }

  return WithFeatureSaves
}
