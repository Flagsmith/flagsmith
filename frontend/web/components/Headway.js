import React from 'react'
import Icon from './icons/Icon'
import Tooltip from './Tooltip'
import Row from './base/grid/Row'

let prom
class _Headway extends React.Component {
  state = {
    ready: false,
  }
  componentDidMount() {
    try {
      if (Project.headway) {
        if (!prom) {
          prom = Utils.loadScriptPromise('https://cdn.headwayapp.co/widget.js')
        }
        prom.then(() => {
          this.setState({ ready: true }, () => {
            Headway.init({
              account: Project.headway,
              enabled: true,
              selector: '#headway',
            })
          })
        })
      }
    } catch (e) {}
  }

  render() {
    if (!Project.headway || !this.state.ready) {
      return null
    }
    return (
      <Tooltip
        place='bottom'
        title={
          <Row onClick={() => Headway.show()} className={this.props.className}>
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
}

export default _Headway
