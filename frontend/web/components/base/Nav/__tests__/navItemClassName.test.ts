import { getNavItemClassName } from 'components/base/Nav/navItemClassName'

describe('getNavItemClassName', () => {
  it.each`
    size         | active       | disabled     | className    | expected
    ${undefined} | ${undefined} | ${undefined} | ${undefined} | ${'ds-nav-item ds-nav-item--default'}
    ${'compact'} | ${false}     | ${false}     | ${undefined} | ${'ds-nav-item ds-nav-item--compact'}
    ${'default'} | ${true}      | ${false}     | ${undefined} | ${'ds-nav-item ds-nav-item--default ds-nav-item--active'}
    ${'compact'} | ${false}     | ${true}      | ${'x'}       | ${'ds-nav-item ds-nav-item--compact ds-nav-item--disabled x'}
  `(
    '$size, active $active, disabled $disabled → $expected',
    ({ active, className, disabled, expected, size }) => {
      expect(getNavItemClassName({ active, className, disabled, size })).toBe(
        expected,
      )
    },
  )
})
