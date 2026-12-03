import { Req } from 'common/types/requests'
import { service } from 'common/service'
import { Version } from 'common/types/responses'
import Project from 'common/project'
import { StoreStateType } from 'common/store'
export const defaultVersionTag = 'Unknown'

const isObject = (data: unknown): data is Record<string, unknown> =>
  typeof data === 'object' && data !== null

// The API's version endpoint always answers with this shape.
const isBackendVersion = (data: unknown): data is Version['backend'] =>
  isObject(data) && 'is_saas' in data
export const buildVersionService = service
  .enhanceEndpoints({ addTagTypes: ['BuildVersion'] })
  .injectEndpoints({
    endpoints: (builder) => ({
      getBuildVersion: builder.query<Version, Req['getBuildVersion']>({
        providesTags: () => [{ id: 'BuildVersion', type: 'BuildVersion' }],
        queryFn: async (args, _, _2, baseQuery) => {
          try {
            const backendVersionUrl = Project.apiProxyEnabled
              ? `${document.location.origin}/_backend_version`
              : `${Project.api.replace('api/v1/', '')}version/`
            const [frontendRes, backendRes] = await Promise.all([
              baseQuery(`${document.location.origin}/version`),
              baseQuery(backendVersionUrl),
            ])
            if (backendRes.error) throw backendRes.error

            const frontendData = frontendRes.data
            const frontend: Version['frontend'] = isObject(frontendData)
              ? {
                  ci_commit_sha:
                    `${frontendData.ci_commit_sha ?? ''}` || undefined,
                  image_tag: `${frontendData.image_tag ?? ''}` || undefined,
                }
              : {}
            if (!isBackendVersion(backendRes.data)) {
              throw new Error('Unexpected version response')
            }
            const backend = backendRes.data

            const tag = backend?.image_tag || defaultVersionTag
            const backend_sha = backend?.ci_commit_sha || defaultVersionTag
            const frontend_sha = frontend?.ci_commit_sha || defaultVersionTag

            const result: Version = {
              backend,
              backend_sha,
              frontend,
              frontend_sha,
              tag,
            }

            return { data: result }
          } catch (error) {
            return {
              error: {
                error: error instanceof Error ? error.message : String(error),
                status: 'VERSION_FETCH_ERROR',
              },
            }
          }
        },
      }),
      // END OF ENDPOINTS
    }),
  })

export async function getBuildVersion(
  store: any,
  data: Req['getBuildVersion'],
  options?: Parameters<
    typeof buildVersionService.endpoints.getBuildVersion.initiate
  >[1],
) {
  return store.dispatch(
    buildVersionService.endpoints.getBuildVersion.initiate(data, options),
  )
}
// END OF FUNCTION_EXPORTS

export const selectBuildVersion = (state: StoreStateType) =>
  buildVersionService.endpoints.getBuildVersion.select({})(state)?.data

export const {
  useGetBuildVersionQuery,
  // END OF EXPORTS
} = buildVersionService

/* Usage examples:
const { data, isLoading } = useGetBuildVersionQuery({ id: 2 }, {}) //get hook
const [createBuildVersion, { isLoading, data, isSuccess }] = useCreateBuildVersionMutation() //create hook
buildVersionService.endpoints.getBuildVersion.select({id: 2})(store.getState()) //access data from any function
*/
