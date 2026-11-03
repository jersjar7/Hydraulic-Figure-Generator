import type { usePlanViewWorkspaceUi } from './usePlanViewWorkspaceUi'

type Props = {
  ui: Pick<ReturnType<typeof usePlanViewWorkspaceUi>,
    'guideStep' | 'openInputs' | 'openReview' | 'openExport'>
  canReview: boolean
}

export function PlanViewGuidedNavigation({ ui, canReview }: Props) {
  const active = canReview ? ui.guideStep : 'inputs'
  return (
    <nav className="plan-view-guide-nav" aria-label="Figure setup steps">
      <button type="button" aria-current={active === 'inputs' ? 'step' : undefined} onClick={ui.openInputs}>
        <span aria-hidden="true">1</span> SMS inputs
      </button>
      <button type="button" aria-current={active === 'review' ? 'step' : undefined} disabled={!canReview} onClick={ui.openReview}>
        <span aria-hidden="true">2</span> Review &amp; markup
      </button>
      <button type="button" aria-current={active === 'export' ? 'step' : undefined} disabled={!canReview} onClick={ui.openExport}>
        <span aria-hidden="true">3</span> Export
      </button>
    </nav>
  )
}
