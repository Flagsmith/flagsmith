import { MetadataFieldModelField } from 'common/types/responses'
import { SelectContentTypesType } from './SupportedContentTypesSelect'

// One content type to bind, update or unbind for an edited custom field.
export type MetadataFieldChange = {
  id: number
  content_type: number
  field: number
  is_required_for: boolean
  new: boolean
  removed: boolean
}

// Compares the content types picked in the form with those already bound.
export const getMetadataFieldChanges = (
  fieldId: number,
  existing: MetadataFieldModelField[],
  selected: SelectContentTypesType[],
): MetadataFieldChange[] => {
  const changes: MetadataFieldChange[] = []
  existing.forEach((bound) => {
    const match = selected.find(
      (s) => s.value === bound.content_type.toString(),
    )
    const wasRequired = !!bound.is_required_for.length
    if (!match) {
      changes.push({
        content_type: bound.content_type,
        field: fieldId,
        id: bound.id,
        is_required_for: wasRequired,
        new: false,
        removed: true,
      })
      return
    }
    const isRequired = !!match.isRequired
    if (isRequired !== wasRequired) {
      changes.push({
        content_type: bound.content_type,
        field: fieldId,
        id: bound.id,
        is_required_for: isRequired,
        new: false,
        removed: false,
      })
    }
  })
  selected.forEach((s) => {
    if (!existing.some((bound) => bound.content_type.toString() === s.value)) {
      changes.push({
        content_type: Number(s.value),
        field: fieldId,
        id: 0,
        is_required_for: !!s.isRequired,
        new: true,
        removed: false,
      })
    }
  })
  return changes
}
