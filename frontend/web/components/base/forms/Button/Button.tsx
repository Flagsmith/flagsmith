import React from 'react'
import cn from 'classnames'
import { ButtonHTMLAttributes, HTMLAttributeAnchorTarget } from 'react'
import Loader from 'components/Loader'
import './Button.scss'

export const themeClassNames = {
  danger: 'ds-button--danger',
  outline: 'ds-button--outline',
  outlineDanger: 'ds-button--outline-danger',
  primary: 'ds-button--primary',
  secondary: 'ds-button--secondary',
  success: 'ds-button--success',
  tertiary: 'ds-button--tertiary',
  text: 'ds-button--text',
}

export const sizeClassNames = {
  default: '',
  large: 'ds-button--large',
  small: 'ds-button--small',
  xSmall: 'ds-button--x-small',
  xxSmall: 'ds-button--xx-small',
}

export type ButtonType = ButtonHTMLAttributes<HTMLButtonElement> & {
  href?: string
  target?: HTMLAttributeAnchorTarget
  theme?: keyof typeof themeClassNames
  size?: keyof typeof sizeClassNames
  isLoading?: boolean
}

export const Button = React.forwardRef<
  HTMLButtonElement | HTMLAnchorElement,
  ButtonType
>(
  (
    {
      children,
      className,
      disabled,
      href,
      isLoading = false,
      onMouseUp,
      size = 'default',
      target,
      theme = 'primary',
      type = 'button',
      ...rest
    },
    ref,
  ) => {
    const classes = cn(
      'ds-button',
      className,
      themeClassNames[theme],
      sizeClassNames[size],
      isLoading && 'd-inline-flex align-items-center gap-2',
    )
    return href ? (
      <a
        onClick={rest.onClick as React.MouseEventHandler}
        className={classes}
        target={target}
        href={href}
        rel='noreferrer'
        ref={ref as React.RefObject<HTMLAnchorElement>}
      >
        {children}
      </a>
    ) : (
      <button
        {...rest}
        disabled={disabled || isLoading}
        type={type}
        onMouseUp={onMouseUp}
        className={classes}
        ref={ref as React.RefObject<HTMLButtonElement>}
      >
        {isLoading && <Loader fill='currentColor' width='15px' height='15px' />}
        {children}
      </button>
    )
  },
)

Button.displayName = 'Button'
export default Button
