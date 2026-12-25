import {
  getServerKeyStatus,
  shouldAutoCreate,
} from 'components/connect/serverKeyStatus'

const base = {
  autoCreating: false,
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
    inputs                                  | expected
    ${{ listing: true, wanted: false }}     | ${'idle'}
    ${{ checkingPermission: true }}         | ${'loading'}
    ${{ listing: true }}                    | ${'loading'}
    ${{ creating: true }}                   | ${'loading'}
    ${{ autoCreating: true }}               | ${'loading'}
    ${{ permissionFailed: true }}           | ${'error'}
    ${{ listFailed: true }}                 | ${'error'}
    ${{ createFailed: true }}               | ${'error'}
    ${{ key: 'ser.abc', listFailed: true }} | ${'ready'}
    ${{ key: 'ser.abc' }}                   | ${'ready'}
    ${{}}                                   | ${'missing'}
  `('$inputs → $expected', ({ expected, inputs }) => {
    expect(getServerKeyStatus({ ...base, ...inputs })).toBe(expected)
  })
})

describe('shouldAutoCreate', () => {
  it.each`
    listEmpty | createTried | expected
    ${true}   | ${false}    | ${true}
    ${true}   | ${true}     | ${false}
    ${false}  | ${false}    | ${false}
  `(
    'empty $listEmpty, tried $createTried → $expected',
    ({ createTried, expected, listEmpty }) => {
      expect(shouldAutoCreate({ createTried, listEmpty })).toBe(expected)
    },
  )
})
