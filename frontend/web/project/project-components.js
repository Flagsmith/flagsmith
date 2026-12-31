import { PureComponent } from 'react'
import Select, { components } from 'react-select'
import AccountStore from 'common/stores/account-store'
import ProjectProvider from 'common/providers/ProjectProvider'
import AccountProvider from 'common/providers/AccountProvider'
import OrganisationProvider from 'common/providers/OrganisationProvider'
import { checkmarkCircle } from 'ionicons/icons'
import { IonIcon } from '@ionic/react'
import AppActions from 'common/dispatcher/app-actions'
import Actions from 'common/dispatcher/action-constants'
import ES6Component from 'common/ES6Component'
import FeatureListProvider from 'common/providers/FeatureListProvider'

window.AppActions = AppActions
window.Actions = Actions
window.ES6Component = ES6Component

window.AccountProvider = AccountProvider
window.AccountStore = AccountStore
window.FeatureListProvider = FeatureListProvider
window.OrganisationProvider = OrganisationProvider
window.ProjectProvider = ProjectProvider

// Custom Option component to show the tick mark next to selected option in the dropdown
const Option = (props) => {
  const { formatOptionLabel } = props.selectProps
  const labelContent = formatOptionLabel ? (
    formatOptionLabel(props.data, { context: 'menu' })
  ) : (
    <>
      {props.data.label}
      <div className='text-small'>{props.data.description}</div>
    </>
  )
  return (
    <components.Option {...props}>
      <div
        className={`d-flex justify-content-between align-items-center ${
          props.data.isDisabled ? 'text-muted cursor-not-allowed' : ''
        }`}
      >
        <div>{labelContent}</div>
        {props.isSelected && (
          <IonIcon icon={checkmarkCircle} className='icon-action' />
        )}
      </div>
    </components.Option>
  )
}

global.Select = class extends PureComponent {
  static displayName = 'Select'

  componentDidUpdate() {
    if (
      this.props.autoSelect &&
      this.props.options?.length &&
      !this.props.value
    ) {
      this.props.onChange(this.props.options[0])
    }
  }

  render() {
    const { className, ...props } = this.props
    return (
      <div
        className={className}
        onClick={(e) => {
          e.stopPropagation()
        }}
      >
        <Select
          className={`react-select ${props.size ? props.size : ''}`}
          classNamePrefix='react-select'
          {...props}
          components={{ Option, ...(props.components || {}) }}
        />
      </div>
    )
  }
}
