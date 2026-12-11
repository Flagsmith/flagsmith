import { FC } from 'react'
import Constants from 'common/constants'
import BareButton from 'components/base/forms/BareButton'
import FieldLabel from 'components/base/forms/FieldLabel'
import ColorSwatch from 'components/ColorSwatch'

type TagColoursProps = {
  value: string
  onChange: (color: string) => void
}

const TagColours: FC<TagColoursProps> = ({ onChange, value }) => (
  <div>
    <FieldLabel id='tag-colour-label'>Colour</FieldLabel>
    <div
      role='radiogroup'
      aria-labelledby='tag-colour-label'
      className='d-flex flex-wrap gap-2'
    >
      {Constants.tagColors.map((color) => (
        <BareButton
          key={color}
          role='radio'
          aria-checked={color === value}
          aria-label={color}
          className='tag-colour rounded-circle'
          onClick={() => onChange(color)}
        >
          <ColorSwatch color={color} shape='circle' size='xl' />
        </BareButton>
      ))}
    </div>
  </div>
)

export default TagColours
