import { Res } from 'common/types/responses'

// Decides for the organisation picked in the switcher, so it reads that
// organisation's role and permissions. useHasPermission would also let in an
// admin of the current organisation.
export const canCreateProjectIn = (
  role: string,
  permissions: Res['permission'] | undefined,
  required: string,
): boolean =>
  role === 'ADMIN' || !!permissions?.ADMIN || !!permissions?.[required]
