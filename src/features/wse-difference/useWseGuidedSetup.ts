import { useState } from 'react'
import type { getComparisonSourceReview } from '../project-workspace/comparisonSourceReview'

export type WseGuideStep = 'inputs' | 'review' | 'figure' | 'export'

export function useWseGuidedSetup(source: ReturnType<typeof getComparisonSourceReview>) {
  const [reviewedComparison, setReviewedComparison] = useState<string>()
  const [requestedStep, setRequestedStep] = useState<WseGuideStep | null>(null)
  const reviewed = Boolean(source.key && source.key === reviewedComparison)
  const step = !source.canReview ? 'inputs'
    : requestedStep === null ? reviewed ? 'figure' : 'inputs'
    : !reviewed && (requestedStep === 'figure' || requestedStep === 'export') ? 'review'
    : requestedStep

  const open = (next: WseGuideStep) => {
    if (next === 'review' && !source.canReview) return
    if ((next === 'figure' || next === 'export') && !reviewed) return
    setRequestedStep(next)
  }
  const confirm = () => {
    if (!source.key) return
    setReviewedComparison(source.key)
    setRequestedStep('figure')
  }
  const restore = (key?: string) => {
    setReviewedComparison(key)
    setRequestedStep(null)
  }
  const steps = [
    { key: 'inputs', label: 'Inputs' },
    { key: 'review', label: 'Review', locked: !source.canReview },
    { key: 'figure', label: 'Figure', locked: !reviewed },
    { key: 'export', label: 'Export', locked: !reviewed },
  ] as const
  return { step, steps, reviewed, reviewedComparison, open, confirm, restore, invalidate: () => setReviewedComparison(undefined) }
}
