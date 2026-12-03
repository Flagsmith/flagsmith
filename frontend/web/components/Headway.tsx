import React, { FC, useEffect, useState } from 'react'
import Project from 'common/project'
import Utils from 'common/utils/utils'
import Icon from './icons/Icon'
import Tooltip from './Tooltip'
import Row from './base/grid/Row'

// Global set by the Headway widget script once it has loaded.
declare const Headway: {
  init: (config: {
    account: string
    enabled: boolean
    selector: string
  }) => void
  show: () => void
}

type HeadwayWidgetProps = {
  className?: string
}

let prom: Promise<unknown> | undefined

const HeadwayWidget: FC<HeadwayWidgetProps> = ({ className }) => {
  const [ready, setReady] = useState(false)

  useEffect(() => {
    try {
      if (Project.headway) {
        if (!prom) {
          prom = Utils.loadScriptPromise('https://cdn.headwayapp.co/widget.js')
        }
        prom.then(() => {
          setReady(true)
        })
      }
    } catch (e) {}
  }, [])

  // Runs once the #headway element has rendered.
  useEffect(() => {
    if (!ready) return
    Headway.init({
      account: Project.headway,
      enabled: true,
      selector: '#headway',
    })
  }, [ready])

  if (!Project.headway || !ready) {
    return null
  }
  return (
    <Tooltip
      place='bottom'
      title={
        <Row onClick={() => Headway.show()} className={className}>
          <span
            onClick={(e) => {
              e.stopPropagation()
              Headway.show()
            }}
          >
            <Icon name='bell' width={20} fill='#9DA4AE' />
          </span>
          <span id='headway'>
            <span />
          </span>
        </Row>
      }
    >
      Updates
    </Tooltip>
  )
}

export default HeadwayWidget
