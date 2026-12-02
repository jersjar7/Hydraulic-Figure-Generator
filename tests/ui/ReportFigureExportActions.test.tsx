import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { flattenReportFigures } from '../../src/application/report-assembly/reportAssembly'
import type { NewReportFigure } from '../../src/core/types'
import { ReportFigureExportActions } from '../../src/features/project-workspace/ReportFigureExportActions'
import { useReportFigureSave } from '../../src/features/project-workspace/useReportFigureSave'
import { ReportSourceEditBanner } from '../../src/features/report-assembly/ReportSourceEditBanner'
import { HydraulicProjectWorkspaceProvider } from '../../src/features/project-workspace/HydraulicProjectWorkspaceProvider'
import { useHydraulicProjectWorkspace } from '../../src/features/project-workspace/useHydraulicProjectWorkspace'
import { createWorkspaceDraftSnapshot } from '../../src/features/figures/workspaceDraftRepository'
import { hydraulicProfileWorkspaceDraft } from '../../src/features/hydraulic-profiles/hydraulicProfileWorkspaceDraft'

const WORKSPACE_ID = 'hydraulic-profiles-sections'

function figure(version: number): NewReportFigure {
  return {
    workspaceId: WORKSPACE_ID,
    workspaceLabel: 'Hydraulic Profiles & Sections',
    title: `Profile version ${version}`,
    caption: `Profile caption ${version}`,
    imageDataUrl: `data:image/png;base64,${version === 1 ? 'AA==' : 'AQ=='}`,
    widthPx: 1200,
    heightPx: 900,
    workspaceDraft: createWorkspaceDraftSnapshot(hydraulicProfileWorkspaceDraft, hydraulicProfileWorkspaceDraft.createInitialDraft()),
  }
}

function Harness() {
  const { reportAssembly, openReportFigureDraft } = useHydraulicProjectWorkspace()
  const [version, setVersion] = useState(1)
  const [ready, setReady] = useState(true)
  const figures = flattenReportFigures(reportAssembly.document)
  const actions = useReportFigureSave({ workspaceId: WORKSPACE_ID, canExport: ready, createFigure: () => figure(version) })
  return (
    <>
      <button type="button" onClick={() => setVersion(2)}>Change figure</button>
      <button type="button" onClick={() => setReady(!ready)}>Toggle figure readiness</button>
      {figures[0] && <button type="button" onClick={() => { void openReportFigureDraft(figures[0]) }}>Edit first saved figure</button>}
      {actions.target && <ReportSourceEditBanner actions={actions} />}
      <ReportFigureExportActions actions={actions} />
      <output aria-label="Figure count">{figures.length}</output>
      <output aria-label="Figure titles">
        {figures.map((item) => item.title).join('|')}
      </output>
    </>
  )
}

describe('ReportFigureExportActions', () => {
  it('updates a linked artifact or saves an independent copy explicitly', async () => {
    render(
      <HydraulicProjectWorkspaceProvider>
        <Harness />
      </HydraulicProjectWorkspaceProvider>,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Add to Export Collection' }))
    await waitFor(() => expect(screen.getByLabelText('Figure count')).toHaveTextContent('1'))
    expect(screen.getByLabelText('Figure titles')).toHaveTextContent('Profile version 1')

    fireEvent.click(screen.getByRole('button', { name: 'Edit first saved figure' }))
    const banner = await screen.findByRole('complementary', { name: 'Saved figure source edit' })
    const update = within(banner).getByRole('button', { name: 'Update saved figure' })
    expect(screen.getAllByRole('button', { name: 'Update saved figure' })).toHaveLength(1)
    expect(screen.queryByRole('button', { name: 'Add to Export Collection' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Toggle figure readiness' }))
    expect(update).toBeDisabled()
    expect(update).toHaveAccessibleDescription('Load any missing inputs and open the figure to update it.')
    fireEvent.click(screen.getByRole('button', { name: 'Toggle figure readiness' }))
    fireEvent.click(screen.getByRole('button', { name: 'Change figure' }))
    fireEvent.click(update)
    await waitFor(() => expect(screen.getByLabelText('Figure titles')).toHaveTextContent('Profile version 2'))
    expect(screen.getByLabelText('Figure count')).toHaveTextContent('1')
    expect(screen.getByLabelText('Figure titles')).toHaveTextContent('Profile version 2')

    fireEvent.click(screen.getByRole('button', { name: 'Edit first saved figure' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Save as new figure' }))
    await waitFor(() => expect(screen.getByLabelText('Figure count')).toHaveTextContent('2'))
    expect(screen.getByLabelText('Figure titles')).toHaveTextContent(
      'Profile version 2|Profile version 2',
    )

    fireEvent.click(screen.getByRole('button', { name: 'Edit first saved figure' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Cancel source edit' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Add to Export Collection' })).toBeVisible())
  })
})
