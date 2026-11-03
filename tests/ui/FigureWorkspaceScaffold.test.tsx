import { fireEvent, render, screen, within } from '@testing-library/react'
import { SlidersHorizontal, Palette } from 'lucide-react'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { FigureWorkspaceScaffold } from '../../src/components/editor/FigureWorkspaceScaffold'
import { EditorHeaderNavigationProvider } from '../../src/components/editor/EditorHeaderNavigation'

const sections = [
  {
    key: 'calculation',
    label: 'Calculation',
    title: 'Map calculation',
    icon: SlidersHorizontal,
  },
  {
    key: 'legend',
    label: 'Legend',
    title: 'Legend and colors',
    icon: Palette,
  },
] as const

function Harness() {
  const [active, setActive] =
    useState<(typeof sections)[number]['key']>('calculation')

  return (
    <EditorHeaderNavigationProvider
      workspacePicker={
        <select aria-label="Workspace" defaultValue="test">
          <option value="test">Test figure</option>
        </select>
      }
      actions={<button type="button">Export Collection (0)</button>}
    >
      <FigureWorkspaceScaffold
      figureLabel="Test figure"
      comparisonDescription="Comparison minus Baseline"
      inputsCollapsed={false}
      leftPanelOpen={false}
      rightPanelOpen={false}
      busy={false}
      notices={[]}
      settingsSections={sections}
      activeSettingsSection={active}
      projectPanel={<aside>Project panel</aside>}
      mapContent={<canvas aria-label="Test map" />}
      settingsContent={<div>{active} controls</div>}
      onOpenLeftPanel={() => undefined}
      onOpenRightPanel={() => undefined}
      onCloseMobilePanels={() => undefined}
      onCloseSettingsPanel={() => undefined}
      onSettingsSectionChange={setActive}
      onZoomOut={() => undefined}
      onZoomIn={() => undefined}
      onFitFrame={() => undefined}
      />
    </EditorHeaderNavigationProvider>
  )
}

function GridHarness() {
  const gridSections = [
    ...sections,
    { key: 'frame', label: 'View', title: 'Page and map view', icon: SlidersHorizontal },
    { key: 'elements', label: 'Elements', title: 'Figure elements', icon: Palette },
    { key: 'vectors', label: 'Vectors', title: 'Velocity vectors', icon: SlidersHorizontal },
    { key: 'stationing', label: 'Stationing', title: 'Centerline stationing', icon: Palette },
    { key: 'callouts', label: 'Callouts', title: 'Annotations and callouts', icon: SlidersHorizontal },
    { key: 'export', label: 'Export', title: 'Export figure', icon: Palette },
  ] as const
  const [active, setActive] = useState<(typeof gridSections)[number]['key']>(
    'calculation',
  )

  return (
    <EditorHeaderNavigationProvider
      workspacePicker={<span>Workspace</span>}
      actions={<span>Actions</span>}
    >
      <FigureWorkspaceScaffold
        figureLabel="Test figure"
        comparisonDescription="Comparison minus Baseline"
        inputsCollapsed={false}
        leftPanelOpen={false}
        rightPanelOpen={false}
        busy={false}
        notices={[]}
        settingsSections={gridSections}
        activeSettingsSection={active}
        projectPanel={<aside>Project panel</aside>}
        mapContent={<canvas aria-label="Test map" />}
        settingsContent={<div>{active} controls</div>}
        onOpenLeftPanel={() => undefined}
        onOpenRightPanel={() => undefined}
        onCloseMobilePanels={() => undefined}
        onCloseSettingsPanel={() => undefined}
        onSettingsSectionChange={setActive}
        onZoomOut={() => undefined}
        onZoomIn={() => undefined}
        onFitFrame={() => undefined}
      />
    </EditorHeaderNavigationProvider>
  )
}

describe('FigureWorkspaceScaffold', () => {
  it('composes project, canvas, and settings regions', () => {
    render(<Harness />)

    expect(screen.getByText('Project panel')).toBeInTheDocument()
    expect(screen.getByLabelText('Test map')).toBeInTheDocument()
    expect(screen.getByText('calculation controls')).toBeInTheDocument()
    const brand = screen
      .getByRole('heading', { name: 'Hydraulic Figure Generator' })
      .closest('.brand')
    expect(brand).not.toBeNull()
    expect(within(brand!).getByLabelText('Workspace')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Export Collection (0)' })).toBeInTheDocument()
  })

  it('provides reusable keyboard navigation for settings sections', () => {
    render(<Harness />)

    const calculation = screen.getByRole('tab', {
      name: 'Calculation',
    })
    calculation.focus()
    fireEvent.keyDown(calculation, { key: 'ArrowRight' })

    expect(screen.getByRole('tab', { name: 'Legend' })).toHaveFocus()
    expect(screen.getByText('legend controls')).toBeInTheDocument()
  })

  it('supports vertical keyboard navigation for the labeled tool rail', () => {
    render(<GridHarness />)

    const calculation = screen.getByRole('tab', { name: 'Calculation' })
    calculation.focus()
    fireEvent.keyDown(calculation, { key: 'ArrowDown' })

    expect(screen.getByRole('tablist', { name: 'Figure settings sections' })).toHaveAttribute('aria-orientation', 'vertical')
    expect(screen.getByRole('tab', { name: 'Legend' })).toHaveFocus()
    expect(screen.getByText('legend controls')).toBeInTheDocument()
  })
})
