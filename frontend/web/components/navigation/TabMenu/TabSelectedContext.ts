import { createContext } from 'react'

/** Whether the surrounding tab is selected. Tabs mount all of their content, selected or not. */
const TabSelectedContext = createContext(true)

export default TabSelectedContext
