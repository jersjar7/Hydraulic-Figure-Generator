import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ComponentProps } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { buildHydraulicProfileDataset } from '../../src/core/hydraulic-profiles/buildHydraulicProfileDataset'
import { HydraulicProfileInputPanel } from '../../src/features/hydraulic-profiles/HydraulicProfileInputPanel'
import { createHydraulicProfilePresetConfiguration } from '../../src/features/hydraulic-profiles/hydraulicProfilePresets'

const series = [
  { id: 'line-1', sourceIndex: 0, distances: [0, 10], elevations: [28, 28] },
  { id: 'line-2', sourceIndex: 1, distances: [0, 10], elevations: [27, 25] },
  { id: 'line-3', sourceIndex: 2, distances: [0, 10], elevations: [29, 29] },
  { id: 'line-4', sourceIndex: 3, distances: [0, 10], elevations: [30, 30] },
]
const summaryRows = [{ reach: 'Site', station: 44, zMinimum: 25 }]

function panelProps(overrides: Partial<ComponentProps<typeof HydraulicProfileInputPanel>> = {}) {
  return {
    step: 'inputs' as const,
    view: 'cross-sections' as const,
    condition: 'proposed' as const,
    conditionLabel: '',
    configuration: null,
    summaryText: '',
    profileText: '',
    longitudinalProfileText: '',
    comparisonReview: null,
    longitudinalSeries: [],
    dataset: buildHydraulicProfileDataset([], [], {}),
    summaryRows: [],
    selectedSectionId: '',
    issue: null,
    inputIssues: { summary: null, values: null, comparison: null },
    initialStation: null,
    onPresetChange: vi.fn(),
    onConditionLabelChange: vi.fn(),
    onSummaryTextChange: vi.fn(),
    onProfileTextChange: vi.fn(),
    onLongitudinalProfileTextChange: vi.fn(),
    onLongitudinalComparisonChange: vi.fn(),
    onComparisonCurveSetChange: vi.fn(),
    onSelectedSectionChange: vi.fn(),
    onDatasetConfigurationChange: vi.fn(),
    onInitialStationChange: vi.fn(),
    onNext: vi.fn(),
    onReset: vi.fn(),
    ...overrides,
  }
}

function setupProps() {
  const configuration = createHydraulicProfilePresetConfiguration('existing')
  return panelProps({
    step: 'setup',
    condition: 'existing',
    configuration,
    dataset: buildHydraulicProfileDataset(series, summaryRows, { datasetConfiguration: configuration }),
    summaryRows,
    selectedSectionId: 'profile-section-1',
  })
}

describe('HydraulicProfileInputPanel', () => {
  it('accepts the profile file before the optional Summary Table', async () => {
    const user = userEvent.setup()
    const props = panelProps({ issue: 'Add SMS Profile Values.' })
    render(<HydraulicProfileInputPanel {...props} />)
    expect(screen.getByLabelText('SMS Summary Table')).toBeVisible()
    expect(screen.getByLabelText('SMS Profile Values')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Next · Open figure' })).toBeDisabled()

    const profileFile = new File(['Distance\tValue\n0\t25'], 'ProfileValues.txt', { type: 'text/plain' })
    fireEvent.drop(screen.getByTestId('profile-text-file-drop'), { dataTransfer: { files: [profileFile] } })
    await waitFor(() => expect(props.onProfileTextChange).toHaveBeenCalledWith('Distance\tValue\n0\t25'))

    const summaryFile = new File(['Reach\tStation\tMin\nSite\t100\t25'], 'SummaryTable.txt', { type: 'text/plain' })
    await user.upload(screen.getByTestId('summary-text-file-drop').querySelector('input')!, summaryFile)
    await waitFor(() => expect(props.onSummaryTextChange).toHaveBeenCalledWith('Reach\tStation\tMin\nSite\t100\t25'))
  })

  it('keeps the Summary Table optional for longitudinal imports', async () => {
    const user = userEvent.setup()
    const props = panelProps({ view: 'longitudinal' })
    render(<HydraulicProfileInputPanel {...props} />)
    expect(screen.queryByTestId('profile-text-file-drop')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Next · Open figure' })).toBeEnabled()
    expect(screen.getByLabelText('SMS Summary Table')).toBeVisible()
    expect(screen.getByText('Optional. Adds station markers along the profile.')).toBeVisible()
    expect(screen.queryByTestId('comparison-profile-text-file-drop')).not.toBeInTheDocument()
    const file = new File(['Distance\tValue\n0\t25'], 'Centerline.txt', { type: 'text/plain' })
    await user.upload(screen.getByTestId('longitudinal-profile-text-file-drop').querySelector('input')!, file)
    await waitFor(() => expect(props.onLongitudinalProfileTextChange).toHaveBeenCalledWith('Distance\tValue\n0\t25'))
  })

  it('switches the figure example and explains what the recognized stations are used for', () => {
    const stations = Array.from({ length: 6 }, (_, index) => ({ reach: 'Site', station: 100 + index * 10, zMinimum: 25 }))
    const props = panelProps({ summaryRows: stations })
    const { rerender } = render(<HydraulicProfileInputPanel {...props} />)
    expect(screen.getByText('Example cross section at Station 12+00')).toBeVisible()
    expect(screen.getByRole('img', { name: /crosses from bank to bank/ })).toBeVisible()
    expect(screen.getByLabelText('SMS Profile Values')).toHaveAccessibleDescription(
      /all 6 recognized stations.*each of those same stations/,
    )
    expect(screen.getByLabelText('SMS Profile Values')).toHaveAccessibleDescription(
      /Ground on Arc A.*WSE on Arc A.*same observation arc.*Arc B.*two more pairs/,
    )

    rerender(<HydraulicProfileInputPanel {...props} view="longitudinal" />)
    expect(screen.getByText('Example longitudinal profile')).toBeVisible()
    expect(screen.getByRole('img', { name: /follows the channel/ })).toBeVisible()
    expect(screen.getByLabelText('Longitudinal SMS Profile Values')).toHaveAccessibleDescription(
      /6 Summary Table stations as reference markers.*one arc along the reach/,
    )
    expect(screen.getByLabelText('Longitudinal SMS Profile Values')).toHaveAccessibleDescription(
      /second WSE dataset along Arc A adds a third pair/,
    )

    rerender(<HydraulicProfileInputPanel {...props} view="longitudinal" step="setup" />)
    expect(screen.getByText('Example longitudinal profile')).toBeVisible()
    expect(screen.getByLabelText('Dataset preset')).toBeVisible()
  })

  it('filters presets by condition and keeps custom controls inside Dataset options', async () => {
    const user = userEvent.setup()
    const props = setupProps()
    render(<HydraulicProfileInputPanel {...props} />)
    expect(screen.queryByLabelText('Initial station (ft)')).not.toBeInTheDocument()
    const preset = screen.getByRole('combobox', { name: 'Dataset preset' })
    expect(preset).toHaveValue('existing')
    expect(screen.queryByRole('option', { name: /2080/ })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Proposed Conditions' }))
    expect(props.onPresetChange).toHaveBeenLastCalledWith('proposed')
    expect(screen.getByLabelText('Dataset 2 type')).not.toBeVisible()
    await user.click(screen.getByText('Dataset options', { exact: true }))
    await user.selectOptions(screen.getByRole('combobox', { name: 'Dataset 2 type' }), 'ground')
    expect(props.onDatasetConfigurationChange).toHaveBeenLastCalledWith(expect.objectContaining({
      definitions: expect.arrayContaining([expect.objectContaining({ slot: 1, kind: 'ground' })]),
    }))
    await user.click(screen.getByRole('button', { name: 'Add dataset' }))
    expect(props.onDatasetConfigurationChange).toHaveBeenLastCalledWith(expect.objectContaining({
      datasetsPerSection: 5,
    }))
  })

  it('offers the lowest profile as an explicit station-ground correction', async () => {
    const user = userEvent.setup()
    const props = setupProps()
    render(<HydraulicProfileInputPanel {...props} />)
    await user.click(screen.getByText('Dataset options', { exact: true }))
    expect(screen.getByLabelText('Station-order ground')).toHaveValue('')
    await user.click(screen.getByRole('button', { name: 'Use Dataset 2 as station ground' }))
    expect(props.onDatasetConfigurationChange).toHaveBeenCalledWith(expect.objectContaining({
      stationReferenceSlot: 1,
      definitions: [
        expect.objectContaining({ slot: 0, name: 'Dataset 1', kind: 'wse' }),
        expect.objectContaining({ slot: 1, name: 'Existing Ground', kind: 'ground' }),
        expect.objectContaining({ slot: 2, name: '100-year', kind: 'wse' }),
        expect.objectContaining({ slot: 3, name: '500-year', kind: 'wse' }),
      ],
    }))
  })
})
