import { canCreateProjectIn } from 'components/navigation/OrganisationProjectSwitcher/utils/createProjectPermission'

describe('canCreateProjectIn', () => {
  it.each`
    role       | permissions                                | expected
    ${'ADMIN'} | ${undefined}                               | ${true}
    ${'USER'}  | ${undefined}                               | ${false}
    ${'USER'}  | ${{ ADMIN: true }}                         | ${true}
    ${'USER'}  | ${{ ADMIN: false, CREATE_PROJECT: true }}  | ${true}
    ${'USER'}  | ${{ ADMIN: false, CREATE_PROJECT: false }} | ${false}
  `(
    'role $role with $permissions: $expected',
    ({ expected, permissions, role }) => {
      expect(canCreateProjectIn(role, permissions, 'CREATE_PROJECT')).toBe(
        expected,
      )
    },
  )
})
