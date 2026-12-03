import Utils from 'common/utils/utils'
import Project from 'common/project'

type FirstPromoterTracking = { tid?: string } | undefined

let initialised = false

if (Project.fpr) {
  // Load first promoter: queue calls until fpr.js replaces this stub.
  if (!window.fpr) {
    const queue: IArguments[] = []
    window.fpr = Object.assign(
      function () {
        // eslint-disable-next-line prefer-rest-params
        const args = arguments
        if (args[0] === 'set') {
          queue.unshift(args)
        } else {
          queue.push(args)
        }
      },
      { q: queue },
    )
  }
  window.fpr('init', { cid: Project.fpr })
}

export default function () {
  if (initialised) {
    return
  }
  initialised = true
  const track = (fprom: FirstPromoterTracking) => {
    // Pass First Promoter tid to chargebee as a custom field
    if (typeof fprom !== 'undefined') {
      const tid = fprom.tid
      let chargebeeInstance
      try {
        chargebeeInstance = Chargebee.getInstance()
      } catch (err) {}
      if (tid && chargebeeInstance) {
        const cart = chargebeeInstance.getCart()
        cart.setCustomer({ cf_tid: tid })
      }
    }
  }
  if (window.fpr) {
    window.fpr('onReady', track)
    Utils.loadScriptPromise('https://cdn.firstpromoter.com/fpr.js')
  }
}
