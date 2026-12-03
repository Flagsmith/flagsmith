import React from 'react'
import Icon from 'components/icons/Icon'
import Button from 'components/base/forms/Button'
import Format from 'common/utils/format'
import Constants from 'common/constants'

interface ErrorMessageProps {
  error?: any
  errorMessageClass?: string
  errorStyles?: React.CSSProperties
  enabledButton?: boolean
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

const ErrorMessage: React.FC<ErrorMessageProps> = ({
  enabledButton,
  error,
  errorMessageClass,
  errorStyles,
}) => {
  const errorMessageClassName = `alert alert-danger ${
    errorMessageClass || 'flex-1 align-items-center'
  }`

  const resolvedError =
    error?.data?.metadata?.find((item: any) =>
      Object.prototype.hasOwnProperty.call(item, 'non_field_errors'),
    )?.non_field_errors?.[0] ??
    error?.data ??
    error?.message ??
    error

  if (!error) return null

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
      {renderErrorContent(resolvedError)}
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

ErrorMessage.displayName = 'ErrorMessage'

export default ErrorMessage
