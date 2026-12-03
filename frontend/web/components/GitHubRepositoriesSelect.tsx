import Select from './Select'
import { toast } from 'project/toast'
import React, { FC, useEffect } from 'react'
import { Repository } from 'common/types/responses'
import { useCreateGithubRepositoryMutation } from 'common/services/useGithubRepository'

type GitHubRepositoriesSelectType = {
  disabled?: boolean
  repositories: Repository[] | undefined
  organisationId: string
  projectId: string
  githubId: string
}

type repoSelectValue = {
  value: string
}

const GitHubRepositoriesSelect: FC<GitHubRepositoriesSelectType> = ({
  disabled,
  githubId,
  organisationId,
  projectId,
  repositories,
}) => {
  const [
    createGithubRepository,
    { isSuccess: isSuccessCreatedGithubRepository },
  ] = useCreateGithubRepositoryMutation()

  useEffect(() => {
    if (isSuccessCreatedGithubRepository) {
      toast('Repository linked with the Project correctly')
    }
  }, [isSuccessCreatedGithubRepository])

  return (
    <div style={{ width: '100%' }}>
      <Select
        size='select-md'
        placeholder={'Repositories'}
        disabled={disabled}
        onChange={(r: repoSelectValue) => {
          const repoData = r.value.split('/')
          createGithubRepository({
            body: {
              project: Number(projectId),
              repository_name: repoData[1],
              repository_owner: repoData[0],
            },
            github_id: Number(githubId),
            organisation_id: Number(organisationId),
          })
        }}
        options={repositories?.map((r: Repository) => {
          return {
            label: `${r.full_name}`,
            value: r.full_name,
          }
        })}
      />
    </div>
  )
}

export default GitHubRepositoriesSelect
