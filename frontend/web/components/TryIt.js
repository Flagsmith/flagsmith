import React, { Component } from 'react'
import Highlight from './Highlight'
import ConfigProvider from 'common/providers/ConfigProvider'
import Constants from 'common/constants'
import Row from './base/grid/Row'
import Flex from './base/grid/Flex'
import FormGroup from './base/grid/FormGroup'
import Button from './base/forms/Button'
import Loader from './Loader'

// Running a test is a real SDK evaluation, which marks the environment as
// integrated (environment.first_evaluated), so by default it waits until the
// project looks genuinely in use. Callers that only show it after the first
// evaluation can pass a lower minFlags.
export const MIN_FLAGS_TO_SHOW_TRY_IT = 3

const TryIt = class extends Component {
  static displayName = 'TryIt'

  constructor(props, context) {
    super(props, context)
    this.state = {}
  }

  request = () => {
    const { environmentId, userId } = this.props
    this.setState({ isLoading: true })
    API.trackEvent(Constants.events.TRY_IT)

    const url = userId
      ? `${Utils.getSDKEndpoint()}identities/?identifier=${encodeURIComponent(
          userId,
        )}`
      : `${Utils.getSDKEndpoint()}flags/`
    const options = {
      headers: { 'X-Environment-Key': environmentId },
    }

    fetch(url, options)
      .then((res) => res.json())
      .then((data) => {
        let res = {}
        if (userId) {
          res.features = {}
          res.traits = {}
        }
        const features = userId ? data.flags : data
        features.map(({ enabled, feature, feature_state_value }) => {
          ;(userId ? res.features : res)[feature.name] = {
            enabled,
            value: feature_state_value,
          }
        })
        if (userId) {
          data.traits.map(({ trait_key, trait_value }) => {
            res.traits[trait_key] = trait_value
          })
        }
        res = JSON.stringify(res, null, 2)
        this.setState({ data: res, isLoading: false })
        toast('Retrieved results')
      })
  }

  render() {
    return Utils.getFlagsmithHasFeature('try_it') &&
      (E2E ||
        (this.props.totalFeatures || 0) >=
          (this.props.minFlags ?? MIN_FLAGS_TO_SHOW_TRY_IT)) ? (
      <div>
        <Row space>
          <Flex className='align-items-start'>
            <h5 className='mb-2'>Try it out</h5>
            <div className='fs-small lh-sm'>{this.props.title}</div>
          </Flex>
          <div>
            <Button
              id='try-it-btn'
              disabled={this.state.isLoading}
              onClick={this.request}
              size='small'
            >
              {this.state.data ? 'Test again' : 'Run test'}{' '}
            </Button>
          </div>
        </Row>
        {this.state.data && (
          <div id={!this.state.isLoading && 'try-it-results'}>
            <FormGroup />
            <div
              style={{ opacity: this.state.isLoading ? 0.5 : 1 }}
              className='fade '
            >
              <Highlight forceExpanded className='json'>
                {this.state.data}
              </Highlight>
            </div>
          </div>
        )}
        {this.state.isLoading && !this.state.data && (
          <div className='text-center'>
            <Loader />
          </div>
        )}
      </div>
    ) : (
      <div />
    )
  }
}

export default ConfigProvider(TryIt)
