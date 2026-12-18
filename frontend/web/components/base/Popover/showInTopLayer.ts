// Shows a popover='manual' element in the browser's top layer, above every
// modal, so it needs no z-index. Closing stays with Floating UI
const showInTopLayer = (node: HTMLElement | null) => {
  // jsdom has no popover support
  if (!node?.showPopover || node.matches(':popover-open')) return
  node.showPopover()
}

export default showInTopLayer
