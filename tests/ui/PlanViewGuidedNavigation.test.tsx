import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { PlanViewGuidedNavigation } from '../../src/features/plan-view-results/PlanViewGuidedNavigation'
import { PlanViewSetupGuide } from '../../src/features/plan-view-results/PlanViewSetupGuide'
import { usePlanViewWorkspaceUi } from '../../src/features/plan-view-results/usePlanViewWorkspaceUi'

function Harness({ ready = false }: { ready?: boolean }) {
  const ui = usePlanViewWorkspaceUi()
  return <>
    <PlanViewGuidedNavigation ui={ui} canReview={ready} />
    {!ready && <PlanViewSetupGuide onOpenInputs={ui.openInputs} />}
    {ui.leftOpen && <div>SMS file controls</div>}
    {ui.rightOpen && <div>{ui.activeSection === 'annotations' ? 'Markup controls' : 'PNG and collection controls'}</div>}
  </>
}

describe('Plan-View guided setup', () => {
  it('opens the input controls from the empty preview and blocks premature review or export', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    const steps = within(screen.getByRole('navigation', { name: 'Figure setup steps' }))
    expect(steps.getByRole('button', { name: 'Review & markup' })).toBeDisabled()
    expect(steps.getByRole('button', { name: 'Export' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Add SMS files' }))
    expect(screen.getByText('SMS file controls')).toBeVisible()
    expect(steps.getByRole('button', { name: 'SMS inputs' })).toHaveAttribute('aria-current', 'step')
  })

  it('routes keyboard-accessible steps to markup and export, and permits returning to inputs', async () => {
    const user = userEvent.setup()
    const { rerender } = render(<Harness ready />)
    const steps = within(screen.getByRole('navigation', { name: 'Figure setup steps' }))
    const review = steps.getByRole('button', { name: 'Review & markup' })
    review.focus()
    await user.keyboard('{Enter}')
    expect(screen.getByText('Markup controls')).toBeVisible()
    expect(review).toHaveAttribute('aria-current', 'step')
    await user.click(steps.getByRole('button', { name: 'Export' }))
    expect(screen.getByText('PNG and collection controls')).toBeVisible()
    await user.click(steps.getByRole('button', { name: 'SMS inputs' }))
    expect(screen.getByText('SMS file controls')).toBeVisible()
    expect(screen.queryByText('PNG and collection controls')).not.toBeInTheDocument()
    rerender(<Harness ready={false} />)
    expect(steps.getByRole('button', { name: 'Export' })).toBeDisabled()
  })
})
