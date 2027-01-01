import React from 'react'
import cn from 'classnames'
import { ButtonHTMLAttributes, HTMLAttributeAnchorTarget } from 'react'
import Loader from 'components/Loader'
import './Button.scss'

export const buttonVariants = [
  'primary',
  'secondary',
  'tertiary',
  'success',
  'danger',
  'outline',
  'outlineDanger',
  'text',
] as const
export type ButtonVariant = (typeof buttonVariants)[number]

export const buttonSizes = [
  'default',
  'large',
  'small',
  'xSmall',
  'xxSmall',
] as const
export type ButtonSize = (typeof buttonSizes)[number]

const variantClassNames: Record<ButtonVariant, string> = {
  danger: 'ds-button--danger',
  outline: 'ds-button--outline',
  outlineDanger: 'ds-button--outline-danger',
  primary: 'ds-button--primary',
  secondary: 'ds-button--secondary',
  success: 'ds-button--success',
  tertiary: 'ds-button--tertiary',
  text: 'ds-button--text',
}

const sizeClassNames: Record<ButtonSize, string> = {
  default: '',
  large: 'ds-button--large',
  small: 'ds-button--small',
  xSmall: 'ds-button--x-small',
  xxSmall: 'ds-button--xx-small',
}

export type ButtonType = ButtonHTMLAttributes<HTMLButtonElement> & {
  href?: string
  target?: HTMLAttributeAnchorTarget
  variant?: ButtonVariant
  size?: ButtonSize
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
      type = 'button',
      variant = 'primary',
      ...rest
    },
    ref,
  ) => {
    const classes = cn(
      'ds-button',
      className,
      variantClassNames[variant],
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
