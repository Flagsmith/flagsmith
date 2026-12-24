import { EdgeServerKey } from 'common/types/responses'
import getCreatedByName, {
  EdgeServerKeyCreator,
} from 'components/pages/organisation-settings/tabs/edge-server/getCreatedByName'

const organisationUsers: EdgeServerKeyCreator[] = [
  { email: 'sam@example.com', first_name: 'Sam', id: 1, last_name: 'Taylor' },
  { email: 'alex@example.com', first_name: '', id: 2, last_name: '' },
]

const edgeServerKeyCreatedBy = (
  creator: Partial<
    Pick<EdgeServerKey, 'created_by_user' | 'created_by_master_api_key'>
  >,
): EdgeServerKey => ({
  created: '2026-12-02T10:00:00Z',
  created_by_master_api_key: null,
  created_by_user: null,
  expiry_date: null,
  has_expired: false,
  name: 'eu-west-1 servers',
  prefix: 'k9Xb2mQe',
  revoked: false,
  ...creator,
})

describe('getCreatedByName', () => {
  it.each([
    ['a user with a name', { created_by_user: 1 }, 'Sam Taylor'],
    ['a user without a name', { created_by_user: 2 }, 'alex@example.com'],
    [
      'a Management API key',
      { created_by_master_api_key: 'mgmtKey1.hash' },
      'API key',
    ],
    ['a user who left the organisation', { created_by_user: 3 }, undefined],
    ['nobody on record', {}, undefined],
  ])('names the creator of a key created by %s', (_, creator, expected) => {
    // Given
    const edgeServerKey = edgeServerKeyCreatedBy(creator)

    // When
    const createdByName = getCreatedByName(edgeServerKey, organisationUsers)

    // Then
    expect(createdByName).toBe(expected)
  })

  it('leaves the creator blank until the organisation users have loaded', () => {
    // Given
    const edgeServerKey = edgeServerKeyCreatedBy({ created_by_user: 1 })

    // When
    const createdByName = getCreatedByName(edgeServerKey, undefined)

    // Then
    expect(createdByName).toBeUndefined()
  })
})
