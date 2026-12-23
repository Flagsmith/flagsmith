import Utils from 'common/utils/utils'
import isEdgeServerTabVisible from 'components/pages/organisation-settings/tabs/edge-server/isEdgeServerTabVisible'

jest.mock('common/utils/utils', () => ({
  __esModule: true,
  default: {
    getFlagsmithHasFeature: jest.fn(),
    isEnterpriseImage: jest.fn(),
    isSaas: jest.fn(),
  },
}))

type Deployment = {
  enabledFeatures: string[]
  isEnterprise: boolean | undefined
  isSaas: boolean | undefined
}

const givenDeployment = ({
  enabledFeatures,
  isEnterprise,
  isSaas,
}: Deployment) => {
  jest
    .mocked(Utils.getFlagsmithHasFeature)
    .mockImplementation((feature) => enabledFeatures.includes(feature))
  jest.mocked(Utils.isEnterpriseImage).mockReturnValue(isEnterprise)
  jest.mocked(Utils.isSaas).mockReturnValue(isSaas)
}

const selfHostedEnterprise: Deployment = {
  enabledFeatures: ['edge_server_keys'],
  isEnterprise: true,
  isSaas: false,
}

describe('isEdgeServerTabVisible', () => {
  it('shows the tab on self-hosted Enterprise with the feature on', () => {
    // Given
    givenDeployment(selfHostedEnterprise)

    // When
    const isVisible = isEdgeServerTabVisible()

    // Then
    expect(isVisible).toBe(true)
  })

  it.each<[string, Partial<Deployment>]>([
    ['the feature is off', { enabledFeatures: [] }],
    ['the build is open source', { isEnterprise: false }],
    ['the deployment is SaaS', { isSaas: true }],
    ['it is not known whether the deployment is SaaS', { isSaas: undefined }],
    [
      'the version is not known yet',
      { isEnterprise: undefined, isSaas: undefined },
    ],
  ])('hides the tab when %s', (_, difference) => {
    // Given
    givenDeployment({ ...selfHostedEnterprise, ...difference })

    // When
    const isVisible = isEdgeServerTabVisible()

    // Then
    expect(isVisible).toBe(false)
  })
})
