import type { ReportFigureArtifact } from '../../core/types'

export type ReportFigureSaveAction = 'added' | 'updated' | 'duplicated'

export function reportFigureSaveMessage(
  figure: Pick<ReportFigureArtifact, 'title'>,
  action: ReportFigureSaveAction,
) {
  return action === 'updated'
    ? `${figure.title} was updated in Saved figures.`
    : `${figure.title} was added to Saved figures.`
}
