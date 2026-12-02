import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { PlanViewGuidedNavigation } from '../../src/features/plan-view-results/PlanViewGuidedNavigation'
import { PlanViewSetupGuide } from '../../src/features/plan-view-results/PlanViewSetupGuide'
import { usePlanViewWorkspaceUi } from '../../src/features/plan-view-results/usePlanViewWorkspaceUi'

function Harness({ ready = false, reviewed = false }: { ready?: boolean; reviewed?: boolean }) {
  const ui = usePlanViewWorkspaceUi()
  return <>
    <PlanViewGuidedNavigation
      ui={ui} active={ui.guideStep} canReview={ready} reviewed={ready && reviewed}
      mode="figure" editingBatch={false} busy={false} onModeChange={ui.setProductionMode}
    />
    {ui.leftOpen && <div>SMS file controls</div>}
    {ui.rightOpen && <div>{{
      inputs: '',
      review: 'SMS source details',
      figure: 'Figure settings',
      export: 'PNG and collection controls',
    }[ui.guideStep]}</div>}
  </>
}

describe('Plan-View guided setup', () => {
  it('opens the native file input from the canvas and blocks premature review or export', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    render(<PlanViewSetupGuide onFiles={vi.fn()} busy={false} />)
    const steps = within(screen.getByRole('navigation', { name: 'Figure setup steps' }))
    expect(steps.getByRole('button', { name: 'Review' })).toBeDisabled()
    expect(steps.getByRole('button', { name: 'Figure' })).toBeDisabled()
    expect(steps.getByRole('button', { name: 'Export' })).toBeDisabled()
    const input = screen.getByTestId('h5-file-drop').querySelector('input')!
    const openPicker = vi.spyOn(input, 'click')
    await user.click(screen.getByRole('button', { name: 'Add SMS files' }))
    expect(openPicker).toHaveBeenCalledOnce()
    expect(steps.getByRole('button', { name: 'Inputs' })).toHaveAttribute('aria-current', 'step')
  })

  it('requires a source review before routing to figure settings or export', async () => {
    const user = userEvent.setup()
    const { rerender } = render(<Harness ready />)
    const steps = within(screen.getByRole('navigation', { name: 'Figure setup steps' }))
    const review = steps.getByRole('button', { name: 'Review' })
    review.focus()
    await user.keyboard('{Enter}')
    expect(screen.getByText('SMS source details')).toBeVisible()
    expect(review).toHaveAttribute('aria-current', 'step')
    expect(steps.getByRole('button', { name: 'Figure' })).toBeDisabled()
    expect(steps.getByRole('button', { name: 'Export' })).toBeDisabled()
    rerender(<Harness ready reviewed />)
    await user.click(steps.getByRole('button', { name: 'Figure' }))
    expect(screen.getByText('Figure settings')).toBeVisible()
    await user.click(steps.getByRole('button', { name: 'Export' }))
    expect(screen.getByText('PNG and collection controls')).toBeVisible()
    await user.click(steps.getByRole('button', { name: 'Inputs' }))
    expect(screen.getByText('SMS file controls')).toBeVisible()
    expect(screen.queryByText('PNG and collection controls')).not.toBeInTheDocument()
    rerender(<Harness ready={false} />)
    expect(steps.getByRole('button', { name: 'Export' })).toBeDisabled()
  })
})
