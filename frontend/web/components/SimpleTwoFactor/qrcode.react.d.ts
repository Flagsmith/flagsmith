// qrcode.react 1.x ships no types
declare module 'qrcode.react' {
  import { FC } from 'react'

  const QRCode: FC<{
    value: string
    size?: number
    renderAs?: 'svg' | 'canvas'
  }>
  export default QRCode
}
