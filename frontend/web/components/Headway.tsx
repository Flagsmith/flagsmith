import React, { FC, useEffect } from 'react'
import Icon from './icons/Icon'
import Tooltip from './Tooltip'
import Row from './base/grid/Row'
import Project from 'common/project'
import { useScript } from 'common/hooks/useScript'

// Set by the Headway widget script once it loads
declare const Headway: {
  init: (config: {
    account: string
    enabled: boolean
    selector: string
  }) => void
  show: () => void
}

const HEADWAY_SCRIPT_URL = 'https://cdn.headwayapp.co/widget.js'

type HeadwayProps = {
  className?: string
}

const HeadwayWidget: FC<HeadwayProps> = ({ className }) => {
  const { ready } = useScript(HEADWAY_SCRIPT_URL)

  // The widget needs its #headway target mounted first
  useEffect(() => {
    if (!ready) return
    Headway.init({
      account: Project.headway,
      enabled: true,
      selector: '#headway',
    })
  }, [ready])

  if (!ready) {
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

// No account configured: don't load the script at all
const HeadwayLauncher: FC<HeadwayProps> = (props) =>
  Project.headway ? <HeadwayWidget {...props} /> : null

export default HeadwayLauncher
