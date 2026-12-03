import Select from 'components/Select'
import Tooltip from 'components/Tooltip'
import Flex from 'components/base/grid/Flex'
import FormGroup from 'components/base/grid/FormGroup'
import Row from 'components/base/grid/Row'
import { openConfirm, openModal } from 'components/modals/base/Modal'
import { toast } from 'project/toast'
import { useAppDispatch } from 'common/hooks/useAppDispatch'
import React, { FC, useEffect, useState } from 'react'
import IconButton from 'components/base/IconButton'
import { Link, useRouteMatch, withRouter } from 'react-router-dom'
import { useHasPermission } from 'common/providers/Permission'
import ConfigProvider from 'common/providers/ConfigProvider'

import Constants from 'common/constants'
import {
  deleteIdentity,
  useGetIdentitiesQuery,
} from 'common/services/useIdentity'
import useDebouncedSearch from 'common/useDebouncedSearch'
import { Req } from 'common/types/requests'
import CreateUserModal from 'components/modals/CreateUser'
import PanelSearch from 'components/PanelSearch'
import Button from 'components/base/forms/Button'
import JSONReference from 'components/JSONReference'
import Utils from 'common/utils/utils'
import Icon from 'components/icons/Icon'
import PageTitle from 'components/PageTitle'
import IdentifierString from 'components/IdentifierString'
import CodeHelp from 'components/CodeHelp'
import { AppDispatch } from 'common/store'
import { useRouteContext } from 'components/providers/RouteContext'
import { EnvironmentPermission } from 'common/types/permissions.types'

interface RouteParams {
  environmentId: string
  projectId: string
}

const searchTypes = [
  { label: 'ID', value: 'id' },
  { label: 'Alias', value: 'alias' },
]

export const removeIdentity = (
  dispatch: AppDispatch,
  id: string,
  identifier: string,
  environmentId: string,
  onYes?: () => void,
) => {
  openConfirm({
    body: (
      <div>
        <div className='mb-2'>
          {'Are you sure you want to delete '}
          <strong>{identifier}</strong>?
        </div>
        Deleting this identity will delete all of their stored traits, and any
        identity overrides that you have configured.
      </div>
    ),
    destructive: true,
    onYes: () => {
      onYes?.()
      deleteIdentity(
        { dispatch },
        {
          environmentId,
          id,
          isEdge: Utils.getIsEdge(),
        },
      ).then((res) => {
        // @ts-ignore
        if (res.error) {
          toast('Identity could not be removed', 'danger')
        } else {
          toast('Identity successfully removed')
        }
      })
    },
    title: 'Delete Identity',
    yesText: 'Confirm',
  })
}

const IdentitiesPage: FC<{ props: any }> = (props) => {
  const dispatch = useAppDispatch()
  const { projectId } = useRouteContext()
  const match = useRouteMatch<RouteParams>()
  const [page, setPage] = useState<{
    number: number
    pageType: Req['getIdentities']['pageType']
    pages: Req['getIdentities']['pages']
  }>({ number: 1, pageType: undefined, pages: undefined })

  const { search, searchInput, setSearchInput } = useDebouncedSearch('')
  const isEdge = Utils.getIsEdge()
  const showAliases = isEdge

  const [searchType, setSearchType] = useState<'id' | 'alias'>(() => {
    if (!showAliases) return 'id'
    return localStorage.getItem('identity_search_type') === 'alias'
      ? 'alias'
      : 'id'
  })
  useEffect(() => {
    localStorage.setItem('identity_search_type', searchType)
  }, [searchType])
  const { data: identities, isLoading } = useGetIdentitiesQuery({
    dashboard_alias: searchType === 'alias' ? search?.toLowerCase() : undefined,
    environmentId: match?.params?.environmentId,
    isEdge,
    page: page.number,
    pageType: page.pageType,
    page_size: 10,
    pages: page.pages,
    q: searchType === 'alias' ? undefined : search,
  })

  const environmentId = match?.params?.environmentId

  const { permission } = useHasPermission({
    id: environmentId,
    level: 'environment',
    permission: EnvironmentPermission.VIEW_IDENTITIES,
  })

  const newUser = () => {
    openModal(
      'New Identities',
      <CreateUserModal environmentId={environmentId} />,
      'side-modal',
    )
  }

  return (
    <div className='app-container container'>
      <PageTitle
        cta={
          <>
            {permission ? (
              <FormGroup className='float-end'>
                <Button
                  className='float-end'
                  data-test='show-create-identity-btn'
                  id='show-create-feature-btn'
                  onClick={newUser}
                >
                  Create Identities
                </Button>
              </FormGroup>
            ) : (
              <Tooltip
                title={
                  <Button
                    disabled
                    data-test='show-create-identity-btn'
                    id='show-create-identity-btn'
                    onClick={newUser}
                  >
                    Create Identities
                  </Button>
                }
                place='right'
              >
                {Constants.environmentPermissions(EnvironmentPermission.ADMIN)}
              </Tooltip>
            )}
          </>
        }
        title={'Identities'}
      >
        View and manage features states for individual identities. This will
        override individual default feature settings for your selected
        environment.{' '}
        <Button
          theme='text'
          target='_blank'
          href='https://docs.flagsmith.com/basic-features/managing-identities'
          className='fw-normal'
        >
          Learn more.
        </Button>
      </PageTitle>
      <div>
        <FormGroup>
          <PanelSearch
            renderSearchWithNoResults
            header={
              permission && (
                <Row className='table-header'>
                  <Flex className='table-column px-3'>Identifier</Flex>
                  <div className='table-column'></div>
                </Row>
              )
            }
            filterRowContent={
              showAliases && (
                <div className='ms-2' style={{ width: 100 }}>
                  <Select
                    options={searchTypes}
                    value={searchTypes.find((v) => v.value === searchType)}
                    onChange={(v: { value: 'id' | 'alias' }) => {
                      setSearchType(v.value)
                    }}
                  />
                </div>
              )
            }
            renderFooter={() => (
              <JSONReference
                className='mx-2 mt-4'
                title={'Identities'}
                json={identities?.results}
              />
            )}
            id='users-list'
            title='Identities'
            className='no-pad'
            isLoading={isLoading}
            items={identities?.results}
            paging={identities}
            nextPage={() => {
              setPage({
                number: page.number + 1,
                pageType: 'NEXT',
                pages: identities?.last_evaluated_key
                  ? (page.pages || []).concat([identities?.last_evaluated_key])
                  : undefined,
              })
            }}
            prevPage={() => {
              setPage({
                number: page.number - 1,
                pageType: 'PREVIOUS',
                pages: page.pages
                  ? Utils.removeElementFromArray(
                      page.pages,
                      page.pages.length - 1,
                    )
                  : undefined,
              })
            }}
            goToPage={(newPage: number) => {
              setPage({
                number: newPage,
                pageType: undefined,
                pages: undefined,
              })
            }}
            renderRow={(
              { dashboard_alias, id, identifier, identity_uuid },
              index,
            ) =>
              permission ? (
                <Row
                  space
                  className='list-item clickable list-item-sm'
                  key={id}
                  data-test={`user-item-${index}`}
                >
                  <Link
                    to={`/project/${projectId}/environment/${
                      props.match.params.environmentId
                    }/identities/${encodeURIComponent(identifier)}/${id}`}
                    className='flex-row flex flex-1 table-column'
                  >
                    <div>
                      <div className='font-weight-medium'>
                        <IdentifierString value={identifier} />
                      </div>
                      {!!showAliases && !!dashboard_alias && (
                        <div className={'list-item-subtitle mt-1'}>
                          {dashboard_alias ? `${dashboard_alias}` : ''}
                        </div>
                      )}
                    </div>
                  </Link>
                  <div className='table-column'>
                    <IconButton
                      variant='secondary'
                      size='large'
                      aria-label={`Delete identity ${identifier}`}
                      id='remove-feature'
                      onClick={() => {
                        if (id) {
                          removeIdentity(
                            dispatch,
                            id,
                            identifier,
                            environmentId,
                          )
                        } else if (identity_uuid) {
                          removeIdentity(
                            dispatch,
                            identity_uuid,
                            identifier,
                            environmentId,
                          )
                        }
                      }}
                    >
                      <Icon width={20} name='trash-2' />
                    </IconButton>
                  </div>
                </Row>
              ) : (
                <Row
                  space
                  className='list-item'
                  key={id}
                  data-test={`user-item-${index}`}
                >
                  {identifier}
                </Row>
              )
            }
            renderNoResults={
              !permission ? (
                <div
                  className='list-item p-3 text-center'
                  data-test={`missing-view-identities`}
                >
                  To view the list of identities feature you will need the
                  <i> View Identities</i> permission for this environment.
                  <br />
                  Please contact a member of this environment who has
                  administrator privileges.
                </div>
              ) : (
                <Row className='list-item p-3'>
                  <>
                    {' '}
                    You have no identities in this environment
                    {search ? (
                      <span>
                        {' '}
                        for <strong>"{search}"</strong>
                      </span>
                    ) : (
                      ''
                    )}
                    .
                  </>
                </Row>
              )
            }
            filterRow={() => true}
            search={searchInput}
            onChange={(e) => {
              setSearchInput(Utils.safeParseEventValue(e))
            }}
          />
        </FormGroup>
        <FormGroup>
          <p className='text-muted col-md-8 fs-small lh-sm mt-4'>
            Identities are created for your environment automatically when
            calling identify/get flags from any of the SDKs. We've created{' '}
            <strong>user_123456</strong> for you so you always have an example
            identity to test with on your environments.
          </p>
          <div className='row'>
            <div className='col-md-12'>
              <CodeHelp
                showInitially
                title='Creating identities and getting their feature settings'
                snippets={Constants.codeHelp.CREATE_USER(
                  match.params.environmentId,
                  identities?.results?.[0]?.identifier,
                )}
              />
            </div>
          </div>
        </FormGroup>
      </div>
    </div>
  )
}

export default withRouter(ConfigProvider(IdentitiesPage))
