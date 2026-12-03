import { isMobile as isMobileDevice } from 'react-device-detect'

// A phone, or a window as narrow as one.
export const isMobile = isMobileDevice || window.innerWidth <= 576
