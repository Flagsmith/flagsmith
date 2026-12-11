import { FC } from 'react'
import IconButton from 'components/base/IconButton'
import { BodyText } from 'components/base/typography'
import Icon from 'components/icons/Icon'

type TagFormHeaderProps = {
  title: string
  onBack: () => void
}

const TagFormHeader: FC<TagFormHeaderProps> = ({ onBack, title }) => (
  <div className='d-flex align-items-center gap-1'>
    <IconButton
      variant='ghost'
      size='small'
      aria-label='Back to tags'
      onClick={onBack}
    >
      <Icon name='arrow-left' width={16} />
    </IconButton>
    <BodyText weight='semibold'>{title}</BodyText>
  </div>
)

export default TagFormHeader
