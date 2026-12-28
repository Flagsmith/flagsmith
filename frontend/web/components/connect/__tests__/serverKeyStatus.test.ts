import {
  getLoadedServerKey,
  getServerKeyStatus,
  getVisibleServerKey,
} from 'components/connect/serverKeyStatus'

const base = {
  checkingPermission: false,
  createFailed: false,
  creating: false,
  key: null,
  listFailed: false,
  listing: false,
  permissionFailed: false,
  wanted: true,
}

describe('getServerKeyStatus', () => {
  it.each`
    inputs                                        | expected
    ${{ listing: true, wanted: false }}           | ${'idle'}
    ${{ checkingPermission: true }}               | ${'loading'}
    ${{ listing: true }}                          | ${'loading'}
    ${{ creating: true }}                         | ${'loading'}
    ${{ permissionFailed: true }}                 | ${'error'}
    ${{ listFailed: true }}                       | ${'error'}
    ${{ createFailed: true }}                     | ${'error'}
    ${{ key: 'ser.abc', listFailed: true }}       | ${'ready'}
    ${{ key: 'ser.abc', permissionFailed: true }} | ${'error'}
    ${{ key: 'ser.abc' }}                         | ${'ready'}
    ${{}}                                         | ${'missing'}
  `('$inputs → $expected', ({ expected, inputs }) => {
    expect(getServerKeyStatus({ ...base, ...inputs })).toBe(expected)
  })
})

describe('getVisibleServerKey', () => {
  it.each`
    status       | expected
    ${'ready'}   | ${'ser.abc'}
    ${'error'}   | ${null}
    ${'loading'} | ${null}
    ${'missing'} | ${null}
    ${'idle'}    | ${null}
  `('$status: $expected', ({ expected, status }) => {
    expect(getVisibleServerKey(status, 'ser.abc')).toBe(expected)
  })
})

describe('getLoadedServerKey', () => {
  it.each`
    canCreate | keys                    | expected
    ${true}   | ${[{ key: 'ser.abc' }]} | ${'ser.abc'}
    ${true}   | ${[]}                   | ${null}
    ${true}   | ${undefined}            | ${null}
    ${false}  | ${[{ key: 'ser.abc' }]} | ${null}
  `('admin $canCreate, $keys: $expected', ({ canCreate, expected, keys }) => {
    expect(getLoadedServerKey(canCreate, keys)).toBe(expected)
  })
})
