import React, { FC, useCallback, useEffect, useMemo } from 'react'
import { useHistory, useLocation } from 'react-router-dom'

import Utils from 'common/utils/utils'
import Constants from 'common/constants'
import AccountStore from 'common/stores/account-store'
import { useHasPermission } from 'common/providers/Permission'
import ConfigProvider from 'common/providers/ConfigProvider'
import { useGetOrganisationsQuery } from 'common/services/useOrganisation'
import OrganisationProvider from 'common/providers/OrganisationProvider'
import { Project } from 'common/types/responses'
import { SortOrder } from 'common/types/requests'
import PanelSearch from './PanelSearch'
import ProjectTile from './ProjectTile'
import AppActions from 'common/dispatcher/app-actions'
import CreateProjectModal from './modals/CreateProject'
import FormGroup from './base/grid/FormGroup'
import Loader from './Loader'

type SegmentsPageType = {
  organisationId: number | null
}

const ProjectManageWidget: FC<SegmentsPageType> = ({ organisationId }) => {
  const history = useHistory()
  const location = useLocation()
  const isAdmin = AccountStore.isAdmin()
  const create = Utils.fromParam()?.create
  const { data: organisations } = useGetOrganisationsQuery({})

  const organisation = useMemo(
    // TODO: FIX organisationId is not a number
    () => organisations?.results?.find((v) => v.id === organisationId),
    [organisations, organisationId],
  )

  const { permission: canCreateProject } = useHasPermission({
    id: organisationId,
    level: 'organisation',
    permission: Utils.getCreateProjectPermission(organisation),
  })

  useEffect(() => {
    if (create && canCreateProject && organisation) {
      handleCreateProjectClick()
    }
    //eslint-disable-next-line
  }, [organisationId, organisation, canCreateProject, create])
  const handleCreateProjectClick = useCallback(() => {
    openModal(
      'Create Project',
      <CreateProjectModal history={history} />,
      'p-0 side-modal',
    )
  }, [history])

  useEffect(() => {
    const { state } = location as { state: { create?: boolean } }
    if (state && state.create) {
      handleCreateProjectClick()
    }
  }, [handleCreateProjectClick, location])
  useEffect(() => {
    if (organisationId) {
      AppActions.getOrganisation(organisationId)
    }
  }, [organisationId])
  return (
    <OrganisationProvider
      id={organisationId}
      onRemoveProject={() => {
        toast('Your project has been removed')
      }}
    >
      {({ isLoading, projects }) => (
        <div data-test='project-manage-widget' id='project-manage-widget'>
          <div>
            {(projects && projects.length) || isLoading ? (
              <div className='flex-row pl-0 pr-0'></div>
            ) : (
              isAdmin && (
                <div className='container-mw-700 mb-4'>
                  <h5 className='mb-2'>
                    Great! Now you can create your first project.
                  </h5>
                  <p className='fs-small lh-sm mb-0'>
                    When you create a project we'll also generate a{' '}
                    <strong>development</strong> and <strong>production</strong>{' '}
                    environment for you.
                  </p>
                  <p className='fs-small lh-sm mb-0'>
                    You can create features for your project, then enable and
                    configure them per environment.
                  </p>
                </div>
              )
            )}
            {(isLoading || !projects) && (
              <div className='centered-container'>
                <Loader />
              </div>
            )}
            {!isLoading && (
              <div>
                <FormGroup>
                  <PanelSearch
                    id='projects-list'
                    className='no-pad panel-projects'
                    listClassName='row mt-n2 gy-3'
                    title='Projects'
                    header={
                      <div className='fs-small mb-2 lh-sm'>
                        Projects let you create and manage a set of features and
                        configure them between multiple app environments.
                      </div>
                    }
                    items={projects}
                    renderRow={({ id, name }, i) => {
                      return (
                        <>
                          {i === 0 && (
                            <div className='col-md-6 col-xl-3'>
                              {Utils.renderWithPermission(
                                canCreateProject,
                                Constants.organisationPermissions(
                                  Utils.getCreateProjectPermission(
                                    AccountStore.getOrganisation(),
                                  ),
                                ),
                                <ProjectTile
                                  icon='plus'
                                  title='Create Project'
                                  disabled={!canCreateProject}
                                  onClick={handleCreateProjectClick}
                                />,
                              )}
                            </div>
                          )}
                          <div
                            key={id}
                            className='col-md-6 col-xl-3'
                            style={{ minWidth: '190px' }}
                          >
                            <ProjectTile
                              id={`project-select-${i}`}
                              data-test={`project-${Utils.toKebabCase(name)}`}
                              to={`/project/${id}`}
                              title={name}
                              colour={Utils.getProjectColour(i)}
                            />
                          </div>
                        </>
                      )
                    }}
                    renderNoResults={
                      <div>
                        {!canCreateProject && (
                          <>
                            <h5 className='mt-4 mb-2'>Projects</h5>
                            <div className='container-mw-700 mb-4'>
                              <p className='fs-small lh-sm mb-0'>
                                You do not have access to any projects within
                                this Organisation. If this is unexpected please
                                contact a member of the Project who has
                                Administrator privileges. Users can be added to
                                Projects from the Project settings menu.
                              </p>
                            </div>
                          </>
                        )}
                        {Utils.renderWithPermission(
                          canCreateProject,
                          Constants.organisationPermissions(
                            Utils.getCreateProjectPermission(organisation),
                          ),
                          <div className='col-md-6 col-xl-3'>
                            <ProjectTile
                              icon='plus'
                              title='Create Project'
                              disabled={!canCreateProject}
                              onClick={handleCreateProjectClick}
                              data-test='create-first-project-btn'
                              id='create-first-project-btn'
                            />
                          </div>,
                        )}
                      </div>
                    }
                    filterRow={(item: Project, search: string) =>
                      item.name.toLowerCase().indexOf(search) > -1
                    }
                    sorting={[
                      {
                        default: true,
                        label: 'Name',
                        order: SortOrder.ASC,
                        value: 'name',
                      },
                    ]}
                  />
                </FormGroup>
              </div>
            )}
          </div>
        </div>
      )}
    </OrganisationProvider>
  )
}

export default ConfigProvider(ProjectManageWidget)
