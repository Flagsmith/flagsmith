import { FC, SVGProps } from 'react'

// The 24px frame every generated icon draws its shapes in
const SvgIcon: FC<SVGProps<SVGSVGElement>> = ({
  children,
  height,
  width = 24,
  ...rest
}) => (
  <svg
    width={width}
    height={height ?? width}
    viewBox='0 0 24 24'
    fill='none'
    xmlns='http://www.w3.org/2000/svg'
    {...rest}
    aria-hidden={
      rest['aria-label'] || rest['aria-labelledby'] ? undefined : true
    }
  >
    {children}
  </svg>
)

export default SvgIcon
