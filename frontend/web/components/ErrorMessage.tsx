import React, { FC } from 'react'
import Icon from './icons/Icon'
import Button from './base/forms/Button'
import Format from 'common/utils/format'
import Constants from 'common/constants'

type ErrorMessageProps = {
  enabledButton?: boolean
  error?: any
  errorMessageClass?: string
  errorStyles?: React.CSSProperties
}

// An Error shows its message, an API body each field's errors, else the value.
const renderErrorContent = (error: any) => {
  if (error instanceof Error) return error.message
  if (typeof error !== 'object') return error
  return (
    <div
      dangerouslySetInnerHTML={{
        __html: Object.keys(error)
          .map(
            (v) =>
              `${Format.camelCase(Format.enumeration.get(v))}: ${error[v]}`,
          )
          .join('<br/>'),
      }}
    />
  )
}

const ErrorMessage: FC<ErrorMessageProps> = ({
  enabledButton,
  error: errorProp,
  errorMessageClass,
  errorStyles,
}) => {
  if (!errorProp) return null

  const errorMessageClassName = `alert alert-danger ${
    errorMessageClass || 'flex-1 align-items-center'
  }`
  const error =
    errorProp?.data?.metadata?.find((item: Record<string, unknown>) =>
      // eslint-disable-next-line no-prototype-builtins
      item.hasOwnProperty('non_field_errors'),
    )?.non_field_errors[0] ||
    errorProp?.data ||
    errorProp?.message ||
    errorProp

  return (
    <div
      className={errorMessageClassName}
      style={{
        display: errorMessageClass ? 'initial' : '',
        ...errorStyles,
      }}
    >
      <span className='icon-alert'>
        <Icon name='close-circle' />
      </span>
      {renderErrorContent(error)}
      {enabledButton && (
        <Button
          className='btn ml-3'
          onClick={() => {
            document.location.replace(Constants.getUpgradeUrl())
          }}
        >
          Upgrade plan
        </Button>
      )}
    </div>
  )
}

export default ErrorMessage
