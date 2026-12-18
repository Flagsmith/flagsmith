import React, { FC, useMemo, useState } from 'react'
import { ExternalResource, GithubResource, Res } from 'common/types/responses'
import Utils from 'common/utils/utils'
import useInfiniteScroll from 'common/useInfiniteScroll'
import { Req } from 'common/types/requests'
import { useGetGithubResourcesQuery } from 'common/services/useGithub'
import Constants from 'common/constants'
import MyRepositoriesSelect from './MyRepositoriesSelect'
import InlinePillToggle from './base/forms/InlinePillToggle'

type GitHubResourcesSelectType = {
  onChange: (value: string) => void
  linkedExternalResources: ExternalResource[] | undefined
  orgId: string
  githubId: string
  resourceType: string
  value: string[] | undefined // an array of resource URLs
  setResourceType: (value: string) => void
}

type GitHubResourcesValueType = {
  value: string
}
const GitHubResourcesSelect: FC<GitHubResourcesSelectType> = ({
  githubId,
  onChange,
  orgId,
  resourceType,
  setResourceType,
  value,
}) => {
  const githubTypes = Object.values(Constants.resourceTypes).filter(
    (v) => v.type === 'GITHUB',
  )
  const [repo, setRepo] = useState('')
  const { repoName, repoOwner } = useMemo(() => {
    if (!repo) {
      return {}
    }
    const [repoName, repoOwner] = repo.split('/')
    return { repoName, repoOwner }
  }, [repo])

  const { data, isFetching, isLoading, searchItems } = useInfiniteScroll<
    Req['getGithubResources'],
    Res['githubResources']
  >(
    useGetGithubResourcesQuery,
    {
      github_resource: resourceType,
      organisation_id: orgId,
      page_size: 100,
      repo_name: `${repoName}`,
      repo_owner: `${repoOwner}`,
    },
    100,
    { skip: !resourceType || !orgId || !repoName || !repoOwner },
  )

  const [selectedOption, setSelectedOption] =
    useState<GitHubResourcesValueType | null>(null)
  const [searchText, setSearchText] = React.useState('')

  return (
    <>
      <label className='cols-sm-2 control-label'>
        Link new Issue / Pull Request
      </label>
      <div className='d-flex gap-2 mb-2'>
        <MyRepositoriesSelect
          githubId={githubId}
          orgId={orgId}
          value={repo}
          onChange={setRepo}
        />
        <InlinePillToggle
          aria-label='Link type'
          options={githubTypes.map(({ label, resourceType }) => ({
            label,
            value: resourceType,
          }))}
          value={resourceType}
          onChange={setResourceType}
        />
      </div>
      {!!repoName && !!repoOwner && (
        <div>
          <Select
            filterOption={(options: any[]) => {
              return options
            }}
            value={null}
            size='select-md'
            placeholder={'Select Your Resource'}
            onChange={(v: GitHubResourcesValueType) => {
              setSelectedOption(null)
              onChange(v?.value)
            }}
            options={data?.results
              .filter((v) => !value?.includes(v.html_url))
              .map((i: GithubResource) => {
                return {
                  label: `${i.title} #${i.number}`,
                  value: i,
                }
              })}
            noOptionsMessage={() =>
              isLoading || isFetching ? (
                <div className='py-2'>
                  <Loader />
                </div>
              ) : (
                'No Results found'
              )
            }
            onInputChange={(e: any) => {
              setSearchText(e)
              searchItems(Utils.safeParseEventValue(e))
            }}
            data={{ searchText }}
          />
        </div>
      )}
    </>
  )
}

export default GitHubResourcesSelect
