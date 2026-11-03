import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import type { HydraulicProfileLine, HydraulicProfileSection } from '../../src/core/types'
import { HydraulicProfileSettingsPanel } from '../../src/features/hydraulic-profiles/HydraulicProfileSettingsPanel'
import {
  createDefaultHydraulicProfileSettings,
  type HydraulicProfileFigureSettings,
} from '../../src/features/hydraulic-profiles/hydraulicProfileSettings'

function line(
  datasetSlot: number,
  name: string,
  kind: HydraulicProfileLine['kind'],
): HydraulicProfileLine {
  return {
    id: `line-${datasetSlot}`,
    sourceIndex: datasetSlot,
    datasetSlot,
    name,
    kind,
    distances: [0, 10],
    elevations: [20 + datasetSlot, 20 + datasetSlot],
  }
}

const existingGround = line(0, 'Existing Ground', 'ground')
const proposedGround = line(1, 'Proposed Ground', 'ground')
const wse = line(2, '100-year', 'wse')
const profileSection: HydraulicProfileSection = {
  id: 'section-1',
  sourceIndex: 0,
  station: 100,
  stationLabel: '1+00',
  summaryZMinimum: 20,
  thalweg: 20,
  sourceSeries: [existingGround, proposedGround, wse],
  lines: [existingGround, proposedGround, wse],
  grounds: [existingGround, proposedGround],
  surfaces: [wse],
  otherLines: [],
  primaryGround: existingGround,
  stationReferenceLine: existingGround,
}

function Panel({ view = 'cross-sections' }: { view?: 'cross-sections' | 'longitudinal' }) {
  const [settings, setSettings] = useState<HydraulicProfileFigureSettings>(
    createDefaultHydraulicProfileSettings,
  )
  return <HydraulicProfileSettingsPanel
    section="layout"
    settings={settings}
    profileSection={profileSection}
    canDownload={false}
    datasetConfiguration={null}
    view={view}
    longitudinalScene={null}
    crossSectionCulvert={null}
    longitudinalCulverts={[]}
    exportActions={null}
    onSettingsChange={setSettings}
    onDatasetConfigurationChange={vi.fn()}
    onCrossSectionCulvertChange={vi.fn()}
    onLongitudinalCulvertsChange={vi.fn()}
    generatedCount={2}
    onAddAllToExport={vi.fn()}
    onDownload={vi.fn()}
  />
}

function AxesPanel() {
  const [settings, setSettings] = useState<HydraulicProfileFigureSettings>(
    createDefaultHydraulicProfileSettings,
  )
  return <HydraulicProfileSettingsPanel
    section="axes"
    settings={settings}
    profileSection={profileSection}
    canDownload={false}
    datasetConfiguration={null}
    view="cross-sections"
    longitudinalScene={null}
    crossSectionCulvert={null}
    longitudinalCulverts={[]}
    exportActions={null}
    onSettingsChange={setSettings}
    onDatasetConfigurationChange={vi.fn()}
    onCrossSectionCulvertChange={vi.fn()}
    onLongitudinalCulvertsChange={vi.fn()}
    generatedCount={2}
    onAddAllToExport={vi.fn()}
    onDownload={vi.fn()}
  />
}

function LongitudinalAxesPanel() {
  const [settings, setSettings] = useState<HydraulicProfileFigureSettings>(
    createDefaultHydraulicProfileSettings,
  )
  return <HydraulicProfileSettingsPanel
    section="axes"
    settings={settings}
    profileSection={null}
    canDownload={false}
    datasetConfiguration={null}
    view="longitudinal"
    longitudinalScene={null}
    crossSectionCulvert={null}
    longitudinalCulverts={[]}
    exportActions={null}
    onSettingsChange={setSettings}
    onDatasetConfigurationChange={vi.fn()}
    onCrossSectionCulvertChange={vi.fn()}
    onLongitudinalCulvertsChange={vi.fn()}
    generatedCount={0}
    onAddAllToExport={vi.fn()}
    onDownload={vi.fn()}
  />
}

describe('HydraulicProfileSettingsPanel', () => {
  it('keeps horizontal reversal independent for cross sections and longitudinal profiles', async () => {
    const user = userEvent.setup()
    const { rerender } = render(<Panel />)
    await user.click(screen.getByLabelText('Reverse horizontal axis'))
    expect(screen.getByLabelText('Reverse horizontal axis')).toBeChecked()
    expect(screen.getByLabelText('Looking direction')).toHaveValue('downstream')

    rerender(<Panel view="longitudinal" />)
    expect(screen.getByLabelText('Reverse horizontal axis')).not.toBeChecked()
    await user.click(screen.getByLabelText('Reverse horizontal axis'))
    expect(screen.getByLabelText('Reverse horizontal axis')).toBeChecked()

    rerender(<Panel />)
    expect(screen.getByLabelText('Reverse horizontal axis')).toBeChecked()
    await user.click(screen.getByLabelText('Reverse horizontal axis'))
    expect(screen.getByLabelText('Reverse horizontal axis')).not.toBeChecked()
    rerender(<Panel view="longitudinal" />)
    expect(screen.getByLabelText('Reverse horizontal axis')).toBeChecked()
  })

  it('defaults to clipping WSEs and exposes raw SMS extents as a reversible mode', async () => {
    const user = userEvent.setup()
    render(<Panel />)

    expect(screen.getByLabelText('WSE extent')).toHaveValue('clip')
    expect(screen.getByLabelText('WSE clipping ground')).toHaveValue('0')

    await user.selectOptions(screen.getByLabelText('WSE clipping ground'), '1')
    expect(screen.getByLabelText('WSE clipping ground')).toHaveValue('1')

    await user.selectOptions(screen.getByLabelText('WSE extent'), 'raw')
    expect(screen.getByLabelText('WSE extent')).toHaveValue('raw')
    expect(screen.queryByLabelText('WSE clipping ground')).not.toBeInTheDocument()
  })

  it('sets independent horizontal and vertical grid spacing', async () => {
    const user = userEvent.setup()
    render(<AxesPanel />)

    await user.type(screen.getByLabelText('Horizontal grid spacing'), '25')
    await user.type(screen.getByLabelText('Vertical grid spacing'), '2')

    expect(screen.getByLabelText('Horizontal grid spacing')).toHaveValue(25)
    expect(screen.getByLabelText('Vertical grid spacing')).toHaveValue(2)
  })

  it('configures longitudinal station origin and collision-aware labels', async () => {
    const user = userEvent.setup()
    render(<LongitudinalAxesPanel />)

    const station = screen.getByLabelText('Initial station (ft)')
    await user.type(station, '1000')
    await user.selectOptions(screen.getByLabelText('Station-label placement'), 'top')
    await user.click(screen.getByLabelText('Prevent station-label overlap'))
    await user.click(screen.getByLabelText('Stagger labels left/right'))

    expect(station).toHaveValue(1000)
    expect(screen.getByLabelText('Station-label placement')).toHaveValue('top')
    expect(screen.getByLabelText('Prevent station-label overlap')).not.toBeChecked()
    expect(screen.getByLabelText('Stagger labels left/right')).not.toBeChecked()
  })
})
