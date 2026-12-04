import { createSessionReplayController } from 'common/utils/sessionReplayController'

const now = new Date('2026-12-03T12:00:00Z').getTime()
const newUser = '2026-12-02T12:00:00Z'
const oldUser = '2025-01-01T00:00:00Z'

const setup = (debugMode = false) => {
  const plugin = { start: jest.fn(), stop: jest.fn() }
  let finishSetup = () => {}
  let failSetup = () => {}
  const addPlugin = jest.fn(
    () =>
      new Promise<void>((resolve, reject) => {
        finishSetup = resolve
        failSetup = () => reject(new Error('setup failed'))
      }),
  )
  const createPlugin = jest.fn(() => plugin)
  const update = createSessionReplayController(debugMode, {
    addPlugin,
    createPlugin,
  })
  return {
    addPlugin,
    createPlugin,
    failSetup: async () => {
      failSetup()
      await new Promise((resolve) => setTimeout(resolve))
    },
    finishSetup: async () => {
      finishSetup()
      await new Promise((resolve) => setTimeout(resolve))
    },
    plugin,
    update,
  }
}

describe('createSessionReplayController', () => {
  it('never adds the plugin for a returning user loading on /', () => {
    const { addPlugin, update } = setup()
    update({ dateJoined: undefined, hasToken: true, now, pathname: '/' })
    update({ dateJoined: oldUser, hasToken: true, now, pathname: '/' })
    update({
      dateJoined: oldUser,
      hasToken: true,
      now,
      pathname: '/project/1/environment/a/features',
    })
    expect(addPlugin).not.toHaveBeenCalled()
  })

  it('adds the plugin once for a new user and keeps recording into projects', () => {
    const { addPlugin, plugin, update } = setup()
    update({ dateJoined: undefined, hasToken: false, now, pathname: '/signup' })
    update({
      dateJoined: newUser,
      hasToken: true,
      now,
      pathname: '/getting-started',
    })
    update({
      dateJoined: newUser,
      hasToken: true,
      now,
      pathname: '/project/1/environment/a/features',
    })
    expect(addPlugin).toHaveBeenCalledTimes(1)
    expect(plugin.start).not.toHaveBeenCalled()
    expect(plugin.stop).not.toHaveBeenCalled()
  })

  it('stops after an established user logs in and resumes after logout', () => {
    const { plugin, update } = setup()
    update({ dateJoined: undefined, hasToken: false, now, pathname: '/login' })
    update({
      dateJoined: oldUser,
      hasToken: true,
      now,
      pathname: '/organisation/1/projects',
    })
    expect(plugin.stop).toHaveBeenCalledTimes(1)
    update({ dateJoined: undefined, hasToken: false, now, pathname: '/' })
    expect(plugin.start).toHaveBeenCalledTimes(1)
  })

  it('re-applies a stop that landed before setup finished', async () => {
    const { finishSetup, plugin, update } = setup()
    update({ dateJoined: undefined, hasToken: false, now, pathname: '/login' })
    update({ dateJoined: oldUser, hasToken: true, now, pathname: '/' })
    plugin.stop.mockClear()
    await finishSetup()
    expect(plugin.stop).toHaveBeenCalledTimes(1)
  })

  it('leaves recording on after setup when still wanted', async () => {
    const { createPlugin, finishSetup, plugin, update } = setup(true)
    update({ dateJoined: undefined, hasToken: false, now, pathname: '/signup' })
    await finishSetup()
    expect(plugin.stop).not.toHaveBeenCalled()
    expect(createPlugin).toHaveBeenCalledWith(true)
  })

  it('tries again on the next update when setup fails', async () => {
    const { addPlugin, failSetup, update } = setup()
    update({ dateJoined: undefined, hasToken: false, now, pathname: '/signup' })
    await failSetup()
    update({ dateJoined: undefined, hasToken: false, now, pathname: '/login' })
    expect(addPlugin).toHaveBeenCalledTimes(2)
  })
})
