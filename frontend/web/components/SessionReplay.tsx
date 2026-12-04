import { FC, useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { skipToken } from '@reduxjs/toolkit/query'
import Project from 'common/project'
import Utils from 'common/utils/utils'
import { useGetProfileQuery } from 'common/services/useProfile'
import { parseReplayRules } from 'common/utils/sessionReplay'
import {
  amplitudeReplayDeps,
  createSessionReplayController,
} from 'common/utils/sessionReplayController'
import API from 'project/api'

// One controller for the page's lifetime, so a remount never adds the replay
// plugin twice. debugMode logs replay start and stop outside production.
const updateReplay = Project.amplitude
  ? createSessionReplayController(Project.env !== 'prod', amplitudeReplayDeps)
  : undefined

// Starts and stops Amplitude session replays as the page, the logged-in user
// and the session_replay rules change. Mount it only once flags have loaded,
// or a disabled session_replay is ignored. Renders nothing.
const SessionReplay: FC = () => {
  const { pathname } = useLocation()
  const hasToken = !!API.getCookie('t')
  const { data: profile } = useGetProfileQuery(hasToken ? {} : skipToken)
  const dateJoined = profile?.date_joined

  useEffect(() => {
    updateReplay?.({
      dateJoined,
      hasToken,
      pathname,
      rules: parseReplayRules(
        Utils.getFlagsmithJSONValue('session_replay', null),
      ),
    })
  }, [dateJoined, hasToken, pathname])

  return null
}

export default SessionReplay
