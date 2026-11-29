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
    <polyline points='15 3 21 3 21 9' />
    <polyline points='9 21 3 21 3 15' />
    <line x1='21' y1='3' x2='14' y2='10' />
    <line x1='3' y1='21' x2='10' y2='14' />
  </svg>
)

export const RestoreIcon: FC<IconProps> = ({ height = 18, width = 18 }) => (
  <svg {...svg} width={width} height={height} aria-hidden>
    <polyline points='4 9 9 9 9 4' />
    <polyline points='15 20 15 15 20 15' />
    <line x1='21' y1='3' x2='15' y2='9' />
    <line x1='3' y1='21' x2='9' y2='15' />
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

export const FocusRelationshipsIcon: FC<IconProps> = ({
  height = 16,
  width = 16,
}) => (
  <svg {...svg} width={width} height={height} aria-hidden>
    <path d='M4 8h3M17 8h3M8.5 8h7' />
    <circle cx='8' cy='8' r='3.25' />
    <circle cx='16' cy='8' r='3.25' />
    <path d='M6.5 8h7' opacity='0' />
    <rect x='3' y='3' width='18' height='18' rx='2' strokeDasharray='3 2' />
  </svg>
)
