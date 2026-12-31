import * as amplitude from '@amplitude/analytics-browser'
import Project from 'common/project'
import { setAmplitudeOrganisation } from 'common/utils/amplitudeOrganisation'

jest.mock('@amplitude/analytics-browser', () => ({
  setGroup: jest.fn(),
}))
jest.mock('common/project', () => ({}))

describe('setAmplitudeOrganisation', () => {
  beforeEach(() => {
    jest.mocked(amplitude.setGroup).mockClear()
  })

  it('counts the user in the organisation on screen', () => {
    // Given
    Object.assign(Project, { amplitude: 'amplitude-key' })

    // When
    setAmplitudeOrganisation(42)

    // Then
    expect(amplitude.setGroup).toHaveBeenCalledWith('organisation', '42')
  })

  it('sends nothing when Amplitude is not configured', () => {
    // Given
    Object.assign(Project, { amplitude: undefined })

    // When
    setAmplitudeOrganisation(42)

    // Then
    expect(amplitude.setGroup).not.toHaveBeenCalled()
  })
})
