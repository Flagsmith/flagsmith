import { createBrowserHistory, createMemoryHistory } from 'history'
import Project from './project'

// One history for the app and the modal roots, so code outside a component,
// such as a store, can navigate without reloading the page
// Jest runs without a DOM, so tests get an in-memory history
const history =
  typeof window === 'undefined'
    ? createMemoryHistory()
    : createBrowserHistory({ basename: Project.basename || '' })

// In-app paths go through the router, anything else loads the page
export const goTo = (url: string) => {
  if (url.startsWith('/')) {
    history.push(url)
  } else {
    document.location.assign(url)
  }
}

export default history
