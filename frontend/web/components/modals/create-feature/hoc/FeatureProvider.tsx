import React, { Component } from 'react'
import FeatureListStore from 'common/stores/feature-list-store'
import ES6Component from 'common/ES6Component'
import { setModalTitle } from 'components/modals/base/ModalDefault'
import FeatureModalTitle from 'components/feature-summary/FeatureModalTitle'
import Row from 'components/base/grid/Row'

// TODO: Migrate to a custom hook once we move away from Flux stores.
// This class component is necessary because it uses ES6Component/listenTo
// to subscribe to FeatureListStore events, which requires class lifecycle methods.
export default function withFeatureProvider(
  WrappedComponent: React.ComponentType<any>,
) {
  class FeatureProvider extends Component<any, any> {
    constructor(props: any) {
      super(props)
      this.state = {
        ...props,
      }
      ES6Component(this)
    }

    componentDidMount() {
      ES6Component(this)
      this.listenTo(
        FeatureListStore,
        'saved',
        ({ changeRequest, createdFlag, error, isCreate }: any = {}) => {
          if (error?.data?.metadata) {
            error.data.metadata?.forEach((m: any) => {
              if (Object.keys(m).length > 0) {
                toast(m.non_field_errors[0], 'danger')
              }
            })
          } else if (error?.data) {
            toast('Error updating the Flag', 'danger')
            return
          } else if (!changeRequest) {
            // The modal toasts a change request once its dependencies are staged.
            const operation = createdFlag || isCreate ? 'Created' : 'Updated'
            toast(`${operation} Feature`, 'success')
          }
          const envFlags = FeatureListStore.getEnvironmentFlags()

          if (createdFlag) {
            const projectFlag = FeatureListStore.getProjectFlags()?.find?.(
              (flag: any) => flag.name === createdFlag,
            )
            window.history.replaceState(
              {},
              `${document.location.pathname}?feature=${projectFlag.id}`,
            )
            const newEnvironmentFlag = envFlags?.[projectFlag.id] || {}
            setModalTitle(
              <Row noWrap className='align-items-center'>
                <FeatureModalTitle
                  name={projectFlag.name}
                  label='Edit Feature'
                />
              </Row>,
            )
            this.setState({
              environmentFlag: {
                ...this.state.environmentFlag,
                ...(newEnvironmentFlag || {}),
              },
              projectFlag,
              segmentsChanged: false,
              settingsChanged: false,
              valueChanged: false,
            })
          } else if (this.props.projectFlag) {
            const newEnvironmentFlag =
              envFlags?.[this.props.projectFlag.id] || {}
            const newProjectFlag = FeatureListStore.getProjectFlags()?.find?.(
              (flag: any) => flag.id === this.props.projectFlag.id,
            )
            this.setState({
              environmentFlag: {
                ...this.state.environmentFlag,
                ...(newEnvironmentFlag || {}),
              },
              projectFlag: newProjectFlag,
              segmentsChanged: false,
              settingsChanged: false,
              valueChanged: false,
            })
          }
        },
      )
    }

    listenTo: any

    render() {
      return (
        <WrappedComponent
          key={this.state.projectFlag?.id || 'new'}
          {...this.state}
        />
      )
    }
  }

  return FeatureProvider
}
