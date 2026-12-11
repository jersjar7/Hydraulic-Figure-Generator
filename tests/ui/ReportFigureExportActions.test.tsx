import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { useEffect, useState } from 'react'
import { describe, expect, it } from 'vitest'
import { flattenReportFigures } from '../../src/application/report-assembly/reportAssembly'
import type { NewReportFigure } from '../../src/core/types'
import { ReportFigureExportActions } from '../../src/features/project-workspace/ReportFigureExportActions'
import { useReportFigureSave } from '../../src/features/project-workspace/useReportFigureSave'
import { SavedFiguresRail } from '../../src/features/project-workspace/SavedFiguresRail'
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
  const { reportAssembly, setActiveFigureId } = useHydraulicProjectWorkspace()
  useEffect(() => { setActiveFigureId(WORKSPACE_ID) }, [setActiveFigureId])
  const [version, setVersion] = useState(1)
  const [ready, setReady] = useState(true)
  const figures = flattenReportFigures(reportAssembly.document)
  const actions = useReportFigureSave({ workspaceId: WORKSPACE_ID, canExport: ready, createFigure: () => figure(version) })
  return (
    <>
      <button type="button" onClick={() => setVersion(2)}>Change figure</button>
      <button type="button" onClick={() => setReady(!ready)}>Toggle figure readiness</button>
      <SavedFiguresRail actions={actions} id="rail" onClose={() => undefined} />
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

    fireEvent.click(screen.getByRole('button', { name: 'Add current figure' }))
    await waitFor(() => expect(screen.getByLabelText('Figure count')).toHaveTextContent('1'))
    expect(screen.getByLabelText('Figure titles')).toHaveTextContent('Profile version 1')

    fireEvent.click(screen.getByRole('button', { name: 'Open Profile version 1' }))
    const banner = await screen.findByRole('complementary', { name: 'Saved figures' })
    const update = within(banner).getByRole('button', { name: 'Update saved figure' })
    expect(screen.getAllByRole('button', { name: 'Update saved figure' })).toHaveLength(1)
    expect(screen.queryByRole('button', { name: 'Add current figure' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Toggle figure readiness' }))
    expect(update).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: 'Toggle figure readiness' }))
    fireEvent.click(screen.getByRole('button', { name: 'Change figure' }))
    fireEvent.click(update)
    await waitFor(() => expect(screen.getByLabelText('Figure titles')).toHaveTextContent('Profile version 2'))
    expect(screen.getByLabelText('Figure count')).toHaveTextContent('1')
    expect(screen.getByLabelText('Figure titles')).toHaveTextContent('Profile version 2')

    fireEvent.click(await screen.findByRole('button', { name: 'Save as new figure' }))
    await waitFor(() => expect(screen.getByLabelText('Figure count')).toHaveTextContent('2'))
    expect(screen.getByLabelText('Figure titles')).toHaveTextContent(
      'Profile version 2|Profile version 2',
    )

    fireEvent.click(await screen.findByRole('button', { name: 'Return to working figure' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Add current figure' })).toBeVisible())
  })
})
