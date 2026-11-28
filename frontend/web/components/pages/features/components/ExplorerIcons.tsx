import { FC } from 'react'

type IconProps = { width?: number; height?: number }

const svg = {
  fill: 'none' as const,
  stroke: 'currentColor',
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  strokeWidth: 1.75,
  viewBox: '0 0 24 24',
}

export const MaximizeIcon: FC<IconProps> = ({ height = 18, width = 18 }) => (
  <svg {...svg} width={width} height={height} aria-hidden>
    <rect x='5' y='5' width='14' height='14' rx='1.5' />
  </svg>
)

export const RestoreIcon: FC<IconProps> = ({ height = 18, width = 18 }) => (
  <svg {...svg} width={width} height={height} aria-hidden>
    <rect x='7' y='4' width='12' height='12' rx='1' />
    <rect x='4' y='8' width='12' height='12' rx='1' />
  </svg>
)

export const LeftPanelIcon: FC<IconProps> = ({ height = 16, width = 16 }) => (
  <svg {...svg} width={width} height={height} aria-hidden>
    <rect x='4' y='5' width='16' height='14' rx='1.5' />
    <path d='M10 5v14' />
  </svg>
)

export const RightPanelIcon: FC<IconProps> = ({ height = 16, width = 16 }) => (
  <svg {...svg} width={width} height={height} aria-hidden>
    <rect x='4' y='5' width='16' height='14' rx='1.5' />
    <path d='M14 5v14' />
  </svg>
)
