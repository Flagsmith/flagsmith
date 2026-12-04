import { getMetadataFieldChanges } from 'components/metadata/metadataFieldChanges'

const bound = (id: number, contentType: number, required: boolean) => ({
  content_type: contentType,
  id,
  is_required_for: required ? [{ content_type: 1, object_id: 1 }] : [],
})

describe('getMetadataFieldChanges', () => {
  it('adds each newly picked content type once, keeping its required flag', () => {
    const changes = getMetadataFieldChanges(
      7,
      [bound(1, 10, false), bound(2, 11, false)],
      [
        { label: 'a', value: '10' },
        { label: 'b', value: '11' },
        { isRequired: true, label: 'c', value: '12' },
      ],
    )
    expect(changes).toEqual([
      {
        content_type: 12,
        field: 7,
        id: 0,
        is_required_for: true,
        new: true,
        removed: false,
      },
    ])
  })

  it('updates a content type whose required flag changed', () => {
    expect(
      getMetadataFieldChanges(
        7,
        [bound(1, 10, false)],
        [{ isRequired: true, label: 'a', value: '10' }],
      ),
    ).toEqual([
      {
        content_type: 10,
        field: 7,
        id: 1,
        is_required_for: true,
        new: false,
        removed: false,
      },
    ])
  })

  it('removes a content type that is no longer picked', () => {
    expect(getMetadataFieldChanges(7, [bound(1, 10, true)], [])).toEqual([
      {
        content_type: 10,
        field: 7,
        id: 1,
        is_required_for: true,
        new: false,
        removed: true,
      },
    ])
  })

  it('leaves unchanged content types alone', () => {
    expect(
      getMetadataFieldChanges(
        7,
        [bound(1, 10, true)],
        [{ isRequired: true, label: 'a', value: '10' }],
      ),
    ).toEqual([])
  })
})
