import React, { FC, useEffect, useState } from 'react'
import Icon from './icons/Icon'
import Tooltip from './Tooltip'
import Row from './base/grid/Row'
import Project from 'common/project'
import Utils from 'common/utils/utils'

// Set by the Headway widget script once it loads
declare const Headway: {
  init: (config: {
    account: string
    enabled: boolean
    selector: string
  }) => void
  show: () => void
}

type HeadwayProps = {
  className?: string
}

// Shared, so the widget script loads once however many times this mounts
let prom: Promise<unknown> | undefined

const HeadwayWidget: FC<HeadwayProps> = ({ className }) => {
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (!Project.headway) return
    try {
      if (!prom) {
        prom = Utils.loadScriptPromise('https://cdn.headwayapp.co/widget.js')
      }
      prom.then(() => setReady(true))
    } catch (e) {}
  }, [])

  // The widget needs its #headway target mounted first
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
