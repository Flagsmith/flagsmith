import Flex from 'components/base/grid/Flex'
import React, { FC, ReactNode, useEffect, useState } from 'react'
import { useHistory, useLocation } from 'react-router-dom'
import { useCurrentUser } from 'common/hooks/useCurrentUser'
import { useCurrentOrganisation } from 'common/hooks/useCurrentOrganisation'
import EnvironmentAside from './EnvironmentAside'
import { useCurrentProject } from 'common/hooks/useCurrentProject'
import AsyncStorage from 'common/utils/asyncStorage'
import ProjectNavbar from './navbars/ProjectNavbar'
import OrganisationNavbar from './navbars/OrganisationNavbar'
import TopNavbar from './navbars/TopNavbar'
import { appLevelPaths } from './constants'

type NavType = {
  environmentId: string | undefined
  projectId?: number
  header?: ReactNode
  children?: ReactNode
}

const Nav: FC<NavType> = ({ children, environmentId, header, projectId }) => {
  const user = useCurrentUser()
  const organisation = useCurrentOrganisation()
  const activeProject = useCurrentProject()
  const [lastEnvironmentId, setLastEnvironmentId] = useState()
  const [lastProjectId, setLastProjectId] = useState()

  const isAppLevelPage = appLevelPaths.includes(document.location.pathname)
  const history = useHistory()
  const location = useLocation()
  const pathname = location.pathname

  useEffect(() => {
    const updateLastViewed = () => {
      AsyncStorage.getItem('lastEnv').then((res: string | null) => {
        if (res) {
          const lastEnv = JSON.parse(res)
          setLastEnvironmentId(lastEnv.environmentId)
          setLastProjectId(lastEnv.projectId)
        }
      })
    }
    const unlisten = history.listen(updateLastViewed)
    updateLastViewed()
    return () => unlisten()
  }, [history])

  const isCreateEnvironment = environmentId === 'create'
  const isHomepage =
    pathname === '/' ||
    pathname === '/login' ||
    pathname === '/signup' ||
    pathname === '/github-setup' ||
    pathname.includes('/invite')

  // Check if we're on a persona view page where nav should be hidden
  const isPersonaViewPage =
    pathname.includes('/release-manager') ||
    pathname.includes('/executive-view') ||
    pathname.includes('/dev-view') ||
    /\/project\/\d+\/flag\/\d+\/environments/.test(pathname)

  const showNav = !isAppLevelPage && !isPersonaViewPage && !!organisation?.id

  return (
    <div className='fs-small'>
      <div>
        {!isHomepage && (
          <div className='d-flex bg-faint pt-1 py-0'>
            <Flex className='flex-row px-2 '>
              {!!user && (
                <TopNavbar
                  activeProject={activeProject}
                  projectId={projectId}
                />
              )}
            </Flex>
          </div>
        )}
        {showNav && (
          <>
            {activeProject ? (
              <ProjectNavbar
                projectId={projectId || lastProjectId}
                environmentId={environmentId || lastEnvironmentId}
              />
            ) : (
              <OrganisationNavbar />
            )}
          </>
        )}
        <hr className='my-0 py-0' />
        {environmentId && !isCreateEnvironment ? (
          <>
            <div className='d-block d-md-none'>{header}</div>
            <div className='d-md-flex'>
              <div>
                <EnvironmentAside
                  history={history}
                  environmentId={environmentId}
                  projectId={projectId}
                />
              </div>
              <div className='aside-container'>
                <div className='d-none d-md-block'>{header}</div>
                {children}
              </div>
            </div>
          </>
        ) : (
          <div>
            <div>{header}</div>
            {children}
          </div>
        )}
      </div>
    </div>
  )
}

export default Nav
