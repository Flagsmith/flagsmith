import { readQuery } from 'common/utils/readQuery'
import Loader from './Loader'
import Flex from './base/grid/Flex'
import Row from './base/grid/Row'
import { openConfirm, openModal } from './modals/base/Modal'
import React, { FC, useEffect, useState } from 'react'
import { useAppDispatch } from 'common/hooks/useAppDispatch'
import {
  integrationService,
  useDeleteIntegrationMutation,
} from 'common/services/useIntegration'
import {
  getCurrentEnvironment,
  getCurrentEnvironments,
} from 'common/hooks/useCurrentProject'
import ConfigProvider from 'common/providers/ConfigProvider'
import { getGithubIntegration } from 'common/services/useGithubIntegration'
import { useCurrentOrganisation } from 'common/hooks/useCurrentOrganisation'
import CreateEditIntegration from './modals/CreateEditIntegrationModal'
import Project from 'common/project'
import { ActiveIntegration, IntegrationData } from 'common/types/responses'
import map from 'lodash/map'
import Button from './base/forms/Button'
import DropdownMenu, { DropdownMenuItem } from './base/DropdownMenu'
import { configuredActionsLabel } from './integrations/configuredActionsLabel'
import Icon from './icons/Icon'
import { IonIcon } from '@ionic/react'
import { close as closeIcon } from 'ionicons/icons'
import Utils from 'common/utils/utils'
import { Link, useHistory } from 'react-router-dom'
import each from 'lodash/each'
import { useGetProjectQuery } from 'common/services/useProject'
import API from 'project/api'
import Constants from 'common/constants'

type IntegrationAction = {
  label: string
  onClick: () => void
  dataTest?: string
  disabled?: boolean
  tooltip?: string
  primary?: boolean
  requiresOrgAdmin?: boolean
}

const GITHUB_INSTALLATION_SETUP = 'install'

// The flag value is parsed JSON, so only trust it when it is an object.
const isIntegrationMap = (
  value: unknown,
): value is Record<string, IntegrationData> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const getIntegrationList = () => {
  const data = Utils.getIntegrationData()
  return isIntegrationMap(data) ? data : null
}

type IntegrationProps = {
  integration: IntegrationData
  activeIntegrations: ActiveIntegration[]
  id: string
  addIntegration: (
    integration: IntegrationData,
    id: string,
    installationId?: any,
    githubId?: any,
  ) => void
  removeIntegration: (integration: ActiveIntegration, id: string) => void
  editIntegration: (
    integration: IntegrationData,
    id: string,
    data: ActiveIntegration,
  ) => void
  organisationId?: string
  projectId?: string
  isOrgAdmin?: boolean
  githubMeta: {
    githubId: number
    hasIntegrationWithGithub: boolean
    installationId: string
  }
  lastSaved?: { projectId: string; isCreate: boolean }
  onDismissLastSaved?: () => void
}

const Integration: FC<IntegrationProps> = (props) => {
  const dispatch = useAppDispatch()
  const organisation = useCurrentOrganisation()
  const history = useHistory()
  const [reFetchgithubId, setReFetchgithubId] = useState<string>('')
  const [windowInstallationId, setWindowInstallationId] = useState<string>('')
  const { data: lastSavedProject } = useGetProjectQuery(
    { id: Number(props.lastSaved?.projectId) },
    { skip: !props.lastSaved?.projectId },
  )

  const add = () => {
    const isGithubIntegration =
      props.githubMeta.githubId && props.integration.isExternalInstallation
    if (isGithubIntegration) {
      props.addIntegration(
        props.integration,
        props.id,
        props.githubMeta.installationId,
        props.githubMeta.githubId,
      )
    } else if (windowInstallationId) {
      props.addIntegration(
        props.integration,
        props.id,
        windowInstallationId,
        reFetchgithubId,
      )
    } else {
      props.addIntegration(props.integration, props.id)
    }
  }

  const openChildWin = () => {
    const childWindow = window.open(
      `${Project.githubAppURL}`,
      '_blank',
      'height=700%,width=800%,status=yes,toolbar=no,menubar=no,addressbar=no',
    )

    childWindow?.localStorage.setItem(
      'githubIntegrationSetupFromFlagsmith',
      GITHUB_INSTALLATION_SETUP,
    )
    window.addEventListener('message', (event) => {
      if (
        event.source === childWindow &&
        event.data &&
        'installationId' in event.data
      ) {
        setWindowInstallationId(event.data.installationId)
        localStorage.removeItem('githubIntegrationSetupFromFlagsmith')
        childWindow?.close()
        if (!organisation) return
        getGithubIntegration(
          { dispatch },
          {
            organisation_id: organisation.id,
          },
          // Installed in another window, which no tag can report.
          { forceRefetch: true },
        ).then((res) => {
          setReFetchgithubId(res?.data?.results[0]?.id)
          add()
        })
      }
    })
  }

  const remove = (integration: ActiveIntegration) => {
    props.removeIntegration(integration, props.id)
  }

  const edit = (integration: ActiveIntegration) => {
    props.editIntegration(props.integration, props.id, integration)
  }

  const {
    description,
    docs,
    external,
    image,
    isExternalInstallation,
    organisation: isOrganisationLevel,
    perEnvironment,
    project: isProjectLevel,
    title,
  } = props.integration
  const activeIntegrations = props.activeIntegrations
  const showAdd = !(
    !perEnvironment &&
    activeIntegrations &&
    activeIntegrations.length
  )
  const isOrgPage = !!props.organisationId
  // Org-only: shown on project page but must be configured at org level
  const isOrgOnlyOnProjectPage =
    !isOrgPage && !!isOrganisationLevel && !isProjectLevel
  // Dual-level: can be configured at both project and org level
  const isDualLevelOnProjectPage =
    !isOrgPage && !!isOrganisationLevel && !!isProjectLevel
  // Project-only integration surfaced on the org page (read-only, informational)
  const isProjectOnlyOnOrgPage = isOrgPage && !isOrganisationLevel
  const orgIntegrationsHref = `/organisation/${organisation?.id}/integrations`
  const isConnectedAtOrg = !!props.githubMeta.hasIntegrationWithGithub
  const hasActiveConfig = !!activeIntegrations?.length
  const isEditing = hasActiveConfig && !perEnvironment
  const scopeLabel = isOrgPage ? 'organisation' : 'project'
  const addCtaLabel = isEditing
    ? `Edit ${scopeLabel} integration`
    : `Add to ${scopeLabel}`
  const addCtaTheme = isEditing ? 'secondary' : 'primary'

  const orgLinkAction: IntegrationAction = {
    dataTest: 'org-level-integration-cta',
    disabled: !props.isOrgAdmin,
    label: isConnectedAtOrg
      ? 'Edit organisation integration'
      : 'Add to organisation',
    onClick: () => history.push(orgIntegrationsHref),
    requiresOrgAdmin: true,
    tooltip: !props.isOrgAdmin
      ? 'Organisation admin permission is required. Please contact your organisation administrator.'
      : undefined,
  }

  const getPrimaryCta = (): { label: string; onClick: () => void } => {
    if (external && !isExternalInstallation) {
      return {
        label: addCtaLabel,
        onClick: () => window.open(docs, '_blank', 'noreferrer'),
      }
    }
    if (
      external &&
      isExternalInstallation &&
      (windowInstallationId || props.githubMeta.hasIntegrationWithGithub)
    ) {
      return { label: 'Manage Integration', onClick: add }
    }
    if (external && isExternalInstallation) {
      return { label: addCtaLabel, onClick: openChildWin }
    }
    return { label: addCtaLabel, onClick: add }
  }

  const actions: IntegrationAction[] = []
  if (isProjectOnlyOnOrgPage) {
    actions.push({
      dataTest: 'show-create-segment-btn',
      disabled: !props.isOrgAdmin,
      label: 'Add to project',
      onClick: add,
      primary: true,
      requiresOrgAdmin: true,
    })
  } else if (isOrgOnlyOnProjectPage) {
    actions.push(orgLinkAction)
    if (isConnectedAtOrg) {
      actions.push({
        dataTest: 'show-create-segment-btn',
        label: 'Manage Repositories',
        onClick: add,
        primary: true,
      })
    }
  } else {
    if (isDualLevelOnProjectPage && showAdd) {
      actions.push(orgLinkAction)
    }
    if (showAdd) {
      const cta = getPrimaryCta()
      actions.push({
        dataTest: 'show-create-segment-btn',
        label: cta.label,
        onClick: cta.onClick,
        primary: true,
      })
    }
  }

  const renderActions = () => {
    if (actions.length === 0) return null
    if (actions.length === 1) {
      const action = actions[0]
      const button = (
        <Button
          theme={action.primary ? addCtaTheme : 'secondary'}
          onClick={action.onClick}
          disabled={action.disabled}
          data-test={action.dataTest}
          id={`integration-setup-${props.id}`}
          size='xSmall'
          title={action.tooltip}
        >
          {action.label}
        </Button>
      )
      if (action.requiresOrgAdmin) {
        return Utils.renderWithPermission(
          !!props.isOrgAdmin,
          'Organisation admin permission is required to manage organisation integrations.',
          button,
        )
      }
      return button
    }
    return (
      <DropdownMenu
        aria-label={configuredActionsLabel(props.integration.title, 0, 1)}
      >
        {actions.map((action) => (
          <DropdownMenuItem
            key={action.label}
            disabled={action.disabled}
            description={action.disabled ? action.tooltip : undefined}
            onSelect={action.onClick}
          >
            {action.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenu>
    )
  }

  return (
    <div className='panel panel-integrations p-4 mb-3'>
      <div className='d-flex align-items-center gap-4'>
        <img src={image} alt='Integration' />
        <div className='flex-1 flex-column'>
          <h4 className='mb-0'>{title}</h4>
          <div className='subtitle'>
            {description}{' '}
            {docs && (
              <Button
                theme='text'
                href={docs}
                target='_blank'
                className='fw-normal'
              >
                View docs
              </Button>
            )}
          </div>
        </div>
        <div className='d-flex align-items-center'>{renderActions()}</div>
      </div>

      {isProjectOnlyOnOrgPage && props.lastSaved && (
        <div className='alert alert-success d-flex align-items-center gap-2 mt-3 mb-0'>
          <Icon fill='#27AB95' name='checkmark-circle' />
          <span className='flex-1 text-white'>
            {`Integration ${
              props.lastSaved.isCreate ? 'added to' : 'saved to'
            } ${lastSavedProject?.name ?? 'your project'}.\u00A0`}
            <Link
              to={`/project/${props.lastSaved.projectId}/integrations`}
              data-test='view-project-integrations-link'
              className='text-action'
            >
              Manage in project integrations
            </Link>
          </span>
          {props.onDismissLastSaved && (
            <a
              onClick={props.onDismissLastSaved}
              className='ml-auto text-white d-flex align-items-center'
              style={{ cursor: 'pointer' }}
              aria-label='Dismiss'
            >
              <IonIcon icon={closeIcon} />
            </a>
          )}
        </div>
      )}

      {activeIntegrations &&
        activeIntegrations.map((integration, index) => (
          <div
            key={integration.id}
            className='list-integrations clickable p-3 mt-3'
            onClick={() => edit(integration)}
          >
            <Row space>
              <Flex>
                <CreateEditIntegration
                  readOnly
                  organisationId={props.organisationId}
                  projectId={props.projectId}
                  data={integration}
                  integration={props.integration}
                />
              </Flex>
              <DropdownMenu
                aria-label={configuredActionsLabel(
                  props.integration.title,
                  index,
                  activeIntegrations.length,
                )}
              >
                <DropdownMenuItem onSelect={() => edit(integration)}>
                  Edit
                </DropdownMenuItem>
                <DropdownMenuItem
                  destructive
                  onSelect={() => remove(integration)}
                >
                  Delete
                </DropdownMenuItem>
              </DropdownMenu>
            </Row>
          </div>
        ))}
    </div>
  )
}

interface IntegrationListProps {
  integrations: string[]
  projectId?: string
  organisationId?: string
  isOrgAdmin?: boolean
}
const IntegrationList: FC<IntegrationListProps> = (props) => {
  const dispatch = useAppDispatch()
  const [deleteIntegration] = useDeleteIntegrationMutation()
  const loadIntegration = (args: {
    integrationId: string
    organisationId?: string
    projectId?: string
    environmentApiKey?: string
  }) =>
    readQuery(
      dispatch(integrationService.endpoints.getIntegration.initiate(args)),
    ).catch(() => undefined)
  const organisation = useCurrentOrganisation()
  const [githubId, setGithubId] = useState<number>(0)
  const [hasIntegrationWithGithub, setHasIntegrationWithGithub] =
    useState<boolean>(false)
  const [installationId, setInstallationId] = useState<string>('')
  const [isLoading, setIsLoading] = useState<boolean>(true)
  const [activeIntegrations, setActiveIntegrations] = useState<any[]>([])
  const [lastSavedByIntegration, setLastSavedByIntegration] = useState<
    Record<string, { projectId: string; isCreate: boolean }>
  >({})
  const history = useHistory()

  const organisationId = props.organisationId

  useEffect(() => {
    fetch()
    fetchGithubIntegration()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const fetchGithubIntegration = () => {
    if (!organisation) return
    getGithubIntegration(
      { dispatch },
      {
        organisation_id: organisation.id,
      },
      // Installed in another window, which no tag can report.
      { forceRefetch: true },
    ).then((res) => {
      setGithubId(res?.data?.results[0]?.id)
      setHasIntegrationWithGithub(!!res?.data?.results?.length)
      setInstallationId(res?.data?.results[0]?.installation_id)
    })
  }

  const fetch = () => {
    const integrationList = getIntegrationList()
    setIsLoading(true)
    Promise.all(
      props.integrations.map((key) => {
        const integration = integrationList?.[key]
        if (integration) {
          if (props.organisationId) {
            return loadIntegration({
              integrationId: key,
              organisationId: `${organisationId}`,
            })
          } else if (integration.perEnvironment) {
            return Promise.all(
              (getCurrentEnvironments() || []).map((env) =>
                loadIntegration({
                  environmentApiKey: env.api_key,
                  integrationId: key,
                }),
              ),
            ).then((res) => {
              let allItems: any[] = []
              each(res, (envIntegrations, index) => {
                if (envIntegrations && envIntegrations.length) {
                  allItems = allItems.concat(
                    envIntegrations.map((integration: any) => ({
                      ...integration,
                      flagsmithEnvironment:
                        getCurrentEnvironments()?.[index]?.api_key,
                    })),
                  )
                }
              })
              return allItems
            })
          }
          if (key !== 'github') {
            return loadIntegration({
              integrationId: key,
              projectId: `${props.projectId}`,
            })
          }
        }
      }),
    ).then((res) => {
      setActiveIntegrations(
        map(res, (item) => (!!item && item.length ? item : [])),
      )
      setIsLoading(false)
    })
    const params = Utils.fromParam()
    if (params?.configure && props.integrations.includes(params.configure)) {
      const integrationList = getIntegrationList()

      if (integrationList && integrationList[params.configure]) {
        setTimeout(() => {
          addIntegration(integrationList[params.configure], params.configure)
          history.replace(document.location.pathname)
        }, 500)
      }
    }
  }

  const removeIntegration = (integration: any, id: string) => {
    const env = integration.flagsmithEnvironment
      ? getCurrentEnvironment(integration.flagsmithEnvironment)
      : null
    const name = env?.name
    openConfirm({
      body: (
        <span>
          This will remove your integration from the{' '}
          {integration.flagsmithEnvironment ? 'environment ' : 'project'}
          {name ? <strong>{name}</strong> : ''}, it will no longer receive data.
          Are you sure?
        </span>
      ),
      destructive: true,
      onYes: () => {
        deleteIntegration({
          environmentApiKey: organisationId
            ? undefined
            : integration.flagsmithEnvironment || undefined,
          id: integration.id,
          integrationId: id,
          organisationId: organisationId ? `${organisationId}` : undefined,
          projectId: `${props.projectId}`,
        })
          .unwrap()
          .then(fetch)
      },
      title: 'Delete integration',
      yesText: 'Confirm',
    })
  }

  const addIntegration = (
    integration: any,
    id: string,
    installationId: any = undefined,
    githubId: any = undefined,
  ) => {
    const params = Utils.fromParam()
    API.trackEvent(Constants.events.VIEW_INTEGRATION(id))
    // On the org page, a project-level-only integration cannot be saved
    // against the organisation — the user must pick a project in the modal.
    const requiresProjectSelection =
      !!props.organisationId && !integration.organisation
    openModal(
      `${integration.title} Integration`,
      <CreateEditIntegration
        id={id}
        modal
        organisationId={
          requiresProjectSelection ? undefined : props.organisationId
        }
        integration={integration}
        data={
          params.environment
            ? {
                flagsmithEnvironment: params.environment,
              }
            : null
        }
        githubMeta={{ githubId: githubId, installationId: installationId }}
        projectId={params.project || props.projectId}
        requiresProjectSelection={requiresProjectSelection}
        onComplete={(result) => {
          if (requiresProjectSelection && result?.projectId) {
            setLastSavedByIntegration((prev) => ({
              ...prev,
              [id]: {
                isCreate: !!result.isCreate,
                projectId: result.projectId!,
              },
            }))
          }
          if (githubId) {
            fetchGithubIntegration()
          } else {
            fetch()
          }
        }}
      />,
      'side-modal',
    )
  }

  const editIntegration = (integration: any, id: string, data: any) => {
    openModal(
      `${integration.title} Integration`,
      <CreateEditIntegration
        id={id}
        modal
        integration={integration}
        data={data}
        organisationId={props.organisationId}
        projectId={props.projectId}
        onComplete={fetch}
      />,
      'p-0',
    )
  }

  const integrationList = getIntegrationList()

  return (
    <div>
      <div
        onFocus={() => {
          fetchGithubIntegration()
        }}
      >
        {props.integrations &&
        !isLoading &&
        activeIntegrations &&
        integrationList ? (
          props.integrations.map((i, index) => (
            <Integration
              addIntegration={addIntegration}
              editIntegration={editIntegration}
              removeIntegration={removeIntegration}
              projectId={props.projectId}
              organisationId={props.organisationId}
              isOrgAdmin={props.isOrgAdmin}
              id={i}
              key={i}
              githubMeta={{
                githubId: githubId,
                hasIntegrationWithGithub: hasIntegrationWithGithub,
                installationId: installationId,
              }}
              activeIntegrations={activeIntegrations[index]}
              integration={integrationList[i]}
              lastSaved={lastSavedByIntegration[i]}
              onDismissLastSaved={() =>
                setLastSavedByIntegration((prev) => {
                  const next = { ...prev }
                  delete next[i]
                  return next
                })
              }
            />
          ))
        ) : (
          <div className='text-center'>
            <Loader />
          </div>
        )}
      </div>
    </div>
  )
}

export default ConfigProvider(IntegrationList)
