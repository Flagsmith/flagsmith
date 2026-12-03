import { PureComponent, ReactNode } from 'react'
import ReactSelect, { components, OptionProps } from 'react-select'
import Button from 'components/base/forms/Button'
import Paging from 'components/Paging'
import ToggleChip from 'components/ToggleChip'
import Input from 'components/base/forms/Input'
import InputGroup from 'components/base/forms/InputGroup'
import PanelSearch from 'components/PanelSearch'
import CodeHelp from 'components/CodeHelp'
import Tooltip from 'components/Tooltip'
import Panel from 'components/base/grid/Panel'
import { checkmarkCircle } from 'ionicons/icons'
import { IonIcon } from '@ionic/react'
import FormGroup from 'components/base/grid/FormGroup'
import Row from 'components/base/grid/Row'
import Project from 'common/project'
import Flex from 'components/base/grid/Flex'
import Column from 'components/base/grid/Column'

type LoaderProps = {
  fill?: string
  height?: string
  width?: string
}

// Useful for components used all the time within a project
class Loader extends PureComponent<LoaderProps> {
  static displayName = 'Loader'

  render() {
    const { fill = '#6633ff', height = '40px', width = '40px' } = this.props
    return (
      <svg
        className='loader'
        version='1.1'
        id='loader-1'
        x='0px'
        y='0px'
        width={width}
        height={height}
        viewBox='0 0 50 50'
        enableBackground='0 0 50 50'
      >
        <path
          fill={fill}
          d='M25.251,6.461c-10.318,0-18.683,8.365-18.683,18.683h4.068c0-8.071,6.543-14.615,14.615-14.615V6.461z'
        >
          <animateTransform
            attributeType='xml'
            attributeName='transform'
            type='rotate'
            from='0 25 25'
            to='360 25 25'
            dur='0.6s'
            repeatCount='indefinite'
          />
        </path>
      </svg>
    )
  }
}

type SelectOption = {
  label?: ReactNode
  description?: ReactNode
  isDisabled?: boolean
  value?: unknown
  [key: string]: unknown
}

// Custom Option component to show the tick mark next to selected option in the dropdown
const Option = (props: OptionProps<SelectOption, boolean>) => {
  const { formatOptionLabel } = props.selectProps
  const labelContent = formatOptionLabel ? (
    formatOptionLabel(props.data, {
      context: 'menu',
      inputValue: props.selectProps.inputValue,
      selectValue: props.getValue(),
    })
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

// Everything else is handed straight to react-select.
type SelectProps = {
  autoSelect?: boolean
  className?: string
  components?: Record<string, unknown>
  'data-test'?: string
  dataTest?: (option: SelectOption) => string
  id?: string
  // Callers pass their own option shapes, so these stay loose.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  onChange: (option: any) => void
  options?: SelectOption[]
  size?: string
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  value?: any
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  [key: string]: any
}

class Select extends PureComponent<SelectProps> {
  static displayName = 'Select'

  input: HTMLInputElement | null = null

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
    return E2E ? (
      <div>
        <input
          type='text'
          ref={(input) => {
            this.input = input
          }}
          value={props.value && props.value.value}
          onChange={(e) =>
            props.onChange({ value: Utils.safeParseEventValue(e) })
          }
          id={props.id}
          data-test={props['data-test']}
        />
        {this.props.options &&
          this.props.options.map((option, index) => (
            <a
              key={index}
              onClick={() => props.onChange(option)}
              data-test={
                this.props.dataTest
                  ? this.props.dataTest(option)
                  : `${props['data-test']}-option-${index}`
              }
            >
              {option.label}
            </a>
          ))}
      </div>
    ) : (
      <div
        className={className}
        onClick={(e) => {
          e.stopPropagation()
        }}
      >
        <ReactSelect
          className={`react-select ${props.size ? props.size : ''}`}
          classNamePrefix='react-select'
          {...props}
          components={{ Option, ...(props.components || {}) }}
        />
      </div>
    )
  }
}

Object.assign(window, {
  Button,
  CodeHelp,
  Column,
  Flex,
  FormGroup,
  Input,
  InputGroup,
  Loader,
  Paging,
  Panel,
  PanelSearch,
  Project,
  Row,
  Select,
  ToggleChip,
  Tooltip,
})
