import React, { FC, useCallback } from 'react'
import AccountProvider from 'common/providers/AccountProvider'
import CreateOrganisationModal from 'components/modals/CreateOrganisation'
import { Organisation, User } from 'common/types/responses'
import { SortOrder } from 'common/types/requests'
import Utils from 'common/utils/utils'
import PanelSearch from 'components/PanelSearch'
import ProjectTile from 'components/ProjectTile'
import AppActions from 'common/dispatcher/app-actions'
import { useHistory } from 'react-router-dom'
import ConfigProvider from 'common/providers/ConfigProvider'
import { routes } from 'web/routes'

const OrganisationsPage: FC = () => {
  const history = useHistory()

  const handleCreateOrganisationClick = useCallback(() => {
    openModal('Create Organisation', <CreateOrganisationModal />, 'side-modal')
  }, [])

  const onSave = (id: number) => {
    AppActions.selectOrganisation(id)
    AppActions.getOrganisation(id)
    history.push(Utils.getOrganisationHomePage(id))
  }
  return (
    <AccountProvider onSave={onSave}>
      {({ user }: { user: User & { organisations: Organisation[] } }) => {
        return (
          <div className='app-container container'>
            {Utils.getFlagsmithHasFeature('platform_hub') && (
              <div className='mb-4'>
                <h5 className='mb-3'>Instance Administration</h5>
                <div className='row'>
                  <div className='col-md-6 col-xl-3'>
                    <ProjectTile
                      icon='bar-chart'
                      title='Platform Hub'
                      data-test='admin-dashboard-btn'
                      to={routes['admin-dashboard']}
                    />
                  </div>
                </div>
              </div>
            )}
            <PanelSearch
              id='organisation-list'
              className='no-pad panel-projects'
              listClassName='row mt-n2 gy-3'
              title='Organisations'
              filterRow={(item: Organisation, search: string) =>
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
              header={
                <div className='fs-small mb-2 lh-sm'>
                  Organisations allow you to manage multiple projects within a
                  team.
                </div>
              }
              items={(user?.organisations || []) as Organisation[]}
              renderRow={({ id, name }, i) => {
                return (
                  <>
                    {i === 0 && (
                      <div className='col-md-6 col-xl-3'>
                        {Utils.canCreateOrganisation() && (
                          <ProjectTile
                            icon='plus'
                            title='Create Organisation'
                            data-test='create-organisation-btn'
                            onClick={handleCreateOrganisationClick}
                          />
                        )}
                      </div>
                    )}
                    <div
                      key={id}
                      className='col-md-6 col-xl-3'
                      style={{ minWidth: '190px' }}
                    >
                      <ProjectTile
                        id={`organisation-select-${i}`}
                        title={name}
                        colour={Utils.getProjectColour(i)}
                        onClick={() => {
                          AppActions.selectOrganisation(id)
                          AppActions.getOrganisation(id)
                          history.push(Utils.getOrganisationHomePage())
                        }}
                      />
                    </div>
                  </>
                )
              }}
            />
          </div>
        )
      }}
    </AccountProvider>
  )
}

export default ConfigProvider(OrganisationsPage)
