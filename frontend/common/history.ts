import { createBrowserHistory } from 'history'
import Project from './project'

// One history for the app and the modal roots, so code outside a component,
// such as a store, can navigate without reloading the page
const history = createBrowserHistory({ basename: Project.basename || '' })

export default history
