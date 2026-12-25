import { FC } from 'react'
import classNames from 'classnames'
import IconButton from 'components/base/IconButton'
import Icon from 'components/icons/Icon'
import Utils from 'common/utils/utils'
import Row from 'components/base/grid/Row'

type FeatureNameType = {
  copyButtonClassName?: string
  name: string
}

const FeatureName: FC<FeatureNameType> = ({ copyButtonClassName, name }) => {
  const copyFeature = (e: React.MouseEvent) => {
    e.stopPropagation()
    Utils.copyToClipboard(name)
  }
  return (
    <Row
      className='font-weight-medium'
      style={{
        lineHeight: 1,
        wordBreak: 'break-all',
      }}
    >
      <span>{name}</span>
      <IconButton
        variant='ghost'
        size='small'
        aria-label='Copy feature name'
        onClick={copyFeature}
        className={classNames('ms-2 me-2', copyButtonClassName)}
      >
        <Icon width={16} name='copy' />
      </IconButton>
    </Row>
  )
}

export default FeatureName
