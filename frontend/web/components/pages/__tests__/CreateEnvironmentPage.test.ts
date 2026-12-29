import { createElement, ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import CreateEnvironmentPage from 'components/pages/CreateEnvironmentPage'
import { useHasPermission } from 'common/providers/Permission'
import { useTrackCreateFormOpened } from 'common/hooks/useTrackCreateFormOpened'

// Server rendering doesn't run effects, so these check what the page passes to
// the hook; the hook's own test covers when it sends the event.
jest.mock('common/hooks/useTrackCreateFormOpened', () => ({
  useTrackCreateFormOpened: jest.fn(),
}))
jest.mock('common/providers/Permission', () => ({
  __esModule: true,
  default: ({
    children,
  }: {
    children: (props: { isLoading: boolean; permission: boolean }) => ReactNode
  }) => children({ isLoading: false, permission: false }),
  useHasPermission: jest.fn(),
}))
jest.mock('common/providers/ProjectProvider', () => () => null)
jest.mock('common/providers/ConfigProvider', () => (page: unknown) => page)
jest.mock('common/constants', () => ({
  __esModule: true,
  default: { strings: {} },
}))
jest.mock('common/store', () => ({ getStore: jest.fn() }))
jest.mock('common/stores/account-store', () => ({
  getOrganisation: () => ({ id: 1 }),
  getUser: () => ({ id: 1 }),
}))
jest.mock('common/utils/utils', () => ({ getPlansPermission: () => false }))
jest.mock('common/services/useSupportedContentType', () => ({}))
jest.mock('common/services/useUser', () => ({
  useGetUsersQuery: () => ({ data: [] }),
}))
jest.mock('common/services/useRole', () => ({
  useGetRolesQuery: () => ({}),
}))
jest.mock('common/services/useUserPermissions', () => ({
  useCreateEnvironmentUserPermissionMutation: () => [jest.fn()],
}))
jest.mock('common/services/useRolePermission', () => ({
  useCreateEnvironmentRolePermissionMutation: () => [jest.fn()],
}))
jest.mock('project/api', () => ({ __esModule: true, default: {} }))
jest.mock('react-router-dom', () => ({ useHistory: () => ({}) }))
jest.mock('components/providers/RouteContext', () => ({
  useRouteContext: () => ({ projectId: 7 }),
}))
jest.mock('components/PageTitle', () => () => null)
jest.mock('components/metadata/AddMetadataToEntity', () => () => null)
jest.mock('components/UserSelect', () => () => null)
jest.mock('components/MyRoleSelect', () => () => null)
jest.mock('components/SettingsButton', () => () => null)
jest.mock('components/base/forms/InputGroup', () => () => null)
jest.mock('components/base/forms/Button', () => () => null)

describe('CreateEnvironmentPage', () => {
  it.each([true, false])(
    'tracks the form as opened only with permission to create (%s)',
    (permission) => {
      // Given
      jest
        .mocked(useHasPermission)
        .mockReturnValue({ isLoading: false, isSuccess: true, permission })

      // When
      renderToStaticMarkup(createElement(CreateEnvironmentPage))

      // Then
      expect(useHasPermission).toHaveBeenCalledWith({
        id: 7,
        level: 'project',
        permission: 'CREATE_ENVIRONMENT',
      })
      expect(useTrackCreateFormOpened).toHaveBeenCalledWith(
        'environment',
        permission,
      )
    },
  )
})
