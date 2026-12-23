import { ComponentType, createElement, Fragment, ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import ExperimentsPage from 'components/pages/ExperimentsPage'
import MetricsPage from 'components/pages/MetricsPage'

const mockUseGetExperiments = jest.fn()
const mockUseGetMetrics = jest.fn()
const mockUseGetMetric = jest.fn()
const mockUseGetWarehouseConnections = jest.fn()

jest.mock('common/hooks/useExperimentationEnabled', () => ({
  useExperimentationEnabled: () => ({ enabled: true, isLoading: false }),
}))
jest.mock('common/utils/utils', () => ({}))
jest.mock('common/services/useExperiment', () => ({
  useGetExperimentsQuery: () => mockUseGetExperiments(),
}))
jest.mock('common/services/useMetric', () => ({
  useCreateMetricMutation: () => [jest.fn(), {}],
  useDeleteMetricMutation: () => [jest.fn()],
  useGetMetricQuery: () => mockUseGetMetric(),
  useGetMetricsQuery: () => mockUseGetMetrics(),
  useUpdateMetricMutation: () => [jest.fn(), {}],
}))
jest.mock('common/services/useWarehouseConnection', () => ({
  useGetWarehouseConnectionsQuery: () => mockUseGetWarehouseConnections(),
}))
jest.mock('components/experiments/CreateExperimentWizard', () => () => null)
jest.mock('components/experiments/CreateMetricForm', () => () => null)
jest.mock(
  'components/experiments/CreateMetricForm/CreateMetricFormSkeleton',
  () => () => null,
)
jest.mock('components/experiments/ExperimentsListControls', () => () => null)
jest.mock('components/experiments/ExperimentsTable', () => () => null)
jest.mock('components/experiments/MetricsTable/MetricsTable', () => () => null)
jest.mock(
  'components/icons/Icon',
  () =>
    ({ name }: { name: string }) =>
      createElement('span', { 'data-icon': name }),
)
jest.mock('components/Paging', () => () => null)
jest.mock('components/providers/RouteContext', () => ({
  useRouteContext: () => ({ environmentId: 'production', projectId: 1 }),
}))
jest.mock(
  'components/PageTitle',
  () =>
    ({ cta, title }: { cta?: ReactNode; title: ReactNode }) =>
      createElement(Fragment, null, title, cta),
)
jest.mock('components/pages/MetricsPage.scss', () => ({}))

const forbidden = {
  error: {
    data: { detail: 'You do not have permission to perform this action.' },
    status: 403,
  },
  isLoading: false,
}
const emptyList = { data: { count: 0, results: [] }, isLoading: false }
const noWarehouse = { data: [], isLoading: false }
const configuredWarehouse = {
  data: [{ id: 1, warehouse_type: 'postgres' }],
  isLoading: false,
}
const permissionMessage = 'You do not have permission to view this page'
const environmentPath = '/project/1/environment/production'

const renderPage = (page: ComponentType, path: string) =>
  renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: [`${environmentPath}${path}`] },
      createElement(page),
    ),
  )

describe('Experiments page', () => {
  it.each([
    ['both requests are denied', forbidden, forbidden],
    ['the warehouse connection list is denied', emptyList, forbidden],
    ['the experiment list is denied', forbidden, configuredWarehouse],
  ])('shows the permission message when %s', (_, experiments, warehouse) => {
    // Given
    mockUseGetExperiments.mockReturnValue(experiments)
    mockUseGetWarehouseConnections.mockReturnValue(warehouse)

    // When
    const html = renderPage(ExperimentsPage, '/experiments')

    // Then
    expect(html).toContain(permissionMessage)
    expect(html).toContain('data-icon="lock"')
    expect(html).not.toMatch(
      /Data warehouse not configured|No experiments yet|Configure Warehouse|Connect Warehouse|Create Experiment/,
    )
  })

  it('offers warehouse setup when no warehouse exists', () => {
    // Given
    mockUseGetExperiments.mockReturnValue(emptyList)
    mockUseGetWarehouseConnections.mockReturnValue(noWarehouse)

    // When
    const html = renderPage(ExperimentsPage, '/experiments')

    // Then
    expect(html).toContain('Data warehouse not configured')
    expect(html).toContain('Configure Warehouse')
  })

  it('offers experiment creation when a warehouse is configured', () => {
    // Given
    mockUseGetExperiments.mockReturnValue(emptyList)
    mockUseGetWarehouseConnections.mockReturnValue(configuredWarehouse)

    // When
    const html = renderPage(ExperimentsPage, '/experiments')

    // Then
    expect(html).toContain('No experiments yet')
    expect(html).toContain('Create Experiment')
  })
})

describe('Metrics page', () => {
  beforeEach(() => {
    mockUseGetMetric.mockReturnValue({})
    mockUseGetMetrics.mockReturnValue(emptyList)
    mockUseGetWarehouseConnections.mockReturnValue(configuredWarehouse)
  })

  it.each([
    ['both requests are denied', forbidden, forbidden],
    ['the metric list is denied', forbidden, configuredWarehouse],
    ['the warehouse connection list is denied', emptyList, forbidden],
  ])('shows the permission message when %s', (_, metrics, warehouse) => {
    // Given
    mockUseGetMetrics.mockReturnValue(metrics)
    mockUseGetWarehouseConnections.mockReturnValue(warehouse)

    // When
    const html = renderPage(MetricsPage, '/metrics')

    // Then
    expect(html).toContain(permissionMessage)
    expect(html).toContain('data-icon="lock"')
    expect(html).not.toMatch(/No metrics yet|Create Metric/)
  })

  it('shows the permission message when the saved edit URL is denied', () => {
    // Given
    mockUseGetMetric.mockReturnValue(forbidden)

    // When
    const html = renderPage(MetricsPage, '/metrics?edit=7')

    // Then
    expect(html).toContain(permissionMessage)
    expect(html).toContain('data-icon="lock"')
    expect(html).not.toMatch(/Metric not found|Edit Metric/)
  })

  it('shows the permission message on the create URL when access is denied', () => {
    // Given
    mockUseGetMetrics.mockReturnValue(forbidden)
    mockUseGetWarehouseConnections.mockReturnValue(forbidden)

    // When
    const html = renderPage(MetricsPage, '/metrics?create=true')

    // Then
    expect(html).toContain(permissionMessage)
    expect(html).toContain('data-icon="lock"')
    expect(html).not.toContain('Create Metric')
  })

  it('offers metric creation when the list is empty', () => {
    // Given / When
    const html = renderPage(MetricsPage, '/metrics')

    // Then
    expect(html).toContain('No metrics yet')
    expect(html).toContain('Create Metric')
  })

  it('shows that the metric is missing when the saved edit URL returns 404', () => {
    // Given
    mockUseGetMetric.mockReturnValue({
      error: { status: 404 },
      isFetching: false,
    })

    // When
    const html = renderPage(MetricsPage, '/metrics?edit=7')

    // Then
    expect(html).toContain('Metric not found.')
    expect(html).not.toContain(permissionMessage)
  })
})
