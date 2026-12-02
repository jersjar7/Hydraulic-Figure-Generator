import type { ComponentProps, ReactNode } from 'react'
import type { PlanViewResultScene } from '../../core/types'
import type { FigureProductionMode } from '../figure-sets/FigureProductionModeSwitcher'
import { PlanViewFigureDocumentPanel } from './PlanViewFigureDocumentPanel'
import { PlanViewFigureSetPanel } from './PlanViewFigureSetPanel'
import { PlanViewFigureSetGallery } from './PlanViewFigureSetGallery'
import type { PlanViewFigureSetItem } from './planViewFigureSet'
import { PlanViewResultSettingsPanel } from './PlanViewResultSettingsPanel'
import { PlanViewSourceReview } from './PlanViewSourceReview'
import type { createPlanViewWorkspaceOutputController } from './planViewWorkspaceOutputController'

type Props = {
  mode: FigureProductionMode
  figureTools: boolean
  reviewOpen: boolean
  scene: PlanViewResultScene | null
  busy: boolean
  onInputs(): void
  onConfirm(): void
  figure: Omit<ComponentProps<typeof PlanViewResultSettingsPanel>, 'exportActions' | 'canDownload' | 'onDownload'>
  batch: ComponentProps<typeof PlanViewFigureSetPanel>
  batchPanel: 'scope' | 'review' | 'figure'
  onOpenBatchItem(item: PlanViewFigureSetItem): void
  document: ComponentProps<typeof PlanViewFigureDocumentPanel>
  output: ReturnType<typeof createPlanViewWorkspaceOutputController>
  exportActions: ReactNode
}

export function PlanViewEditorInspector({
  mode, figureTools, reviewOpen, scene, busy, onInputs, onConfirm, figure, batch, batchPanel,
  onOpenBatchItem, document, output, exportActions,
}: Props) {
  if (mode === 'document') return <PlanViewFigureDocumentPanel {...document} />
  if (mode === 'set' && batchPanel === 'review') {
    const { figureSet, draftIds, runtime, draftCount, toggleIncluded } = batch.controller
    return <PlanViewFigureSetGallery
      figureSet={{ ...figureSet, items: figureSet.items.filter(item => draftIds.has(item.id)) }}
      runtime={runtime} draftCount={draftCount} hasScenarios={batch.scenarios.length > 0}
      onOpen={onOpenBatchItem} onToggleIncluded={toggleIncluded} />
  }
  if (mode === 'set' && (batchPanel === 'scope' || !figureTools)) return <PlanViewFigureSetPanel {...batch} />
  if (figureTools) {
    return (
      <PlanViewResultSettingsPanel
        {...figure}
        canDownload={Boolean(scene && !busy)}
        onDownload={output.download}
        exportActions={exportActions}
      />
    )
  }
  if (scene && reviewOpen) {
    return <PlanViewSourceReview scene={scene} onConfirm={onConfirm} onChangeInputs={onInputs} busy={busy} />
  }
  return (
    <section className="plan-view-source-review">
      <p>{scene
        ? 'Check the detected SMS source before editing or exporting.'
        : 'Add SMS outputs to review the source for this map.'}</p>
      {!scene && (
        <button className="button primary full" type="button" onClick={onInputs}>Open SMS inputs</button>
      )}
    </section>
  )
}
