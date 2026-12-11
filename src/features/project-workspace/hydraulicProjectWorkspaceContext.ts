import { createContext } from 'react'
import type { FigureId } from '../figures/workspaceRegistry'
import type { useHydraulicProjectDocument } from '../project-document/useHydraulicProjectDocument'
import type { useProjectSession } from '../project-session/useProjectSession'
import type { useReportAssembly } from '../report-assembly/useReportAssembly'
import type { useHydraulicProfileDocument } from '../hydraulic-profiles/useHydraulicProfileDocument'
import type { useHydraulicProjectLifecycle } from '../project-lifecycle/useHydraulicProjectLifecycle'
import type { useHydraulicProjectCommands } from '../project-lifecycle/useHydraulicProjectCommands'
import type { WorkspaceDraftRepository } from '../figures/workspaceDraftRepository'
import type { ReportFigureArtifact, WorkspaceDraftSnapshot } from '../../core/types'
import type { ReportFigureEditTargets } from '../../application/report-assembly/reportFigureEditSession'
import type { SavedFigureMarkup } from './savedFigureMarkup'

export type AppWorkspaceId = FigureId

export type HydraulicProjectWorkspaceValue = {
  activeFigureId: AppWorkspaceId
  setActiveFigureId: (figureId: AppWorkspaceId) => void
  projectSession: ReturnType<typeof useProjectSession>
  projectDocument: ReturnType<typeof useHydraulicProjectDocument>
  reportAssembly: ReturnType<typeof useReportAssembly>
  hydraulicProfiles: ReturnType<typeof useHydraulicProfileDocument>
  workspaceDrafts: WorkspaceDraftRepository
  reportFigureEditTargets: ReportFigureEditTargets
  figureRevision: number
  markupClipboard?: SavedFigureMarkup
  setMarkupClipboard(markup?: SavedFigureMarkup): void
  railWorkspace?: AppWorkspaceId
  setRailWorkspace(workspaceId?: AppWorkspaceId): void
  savedFigureDrafts: Readonly<Record<string, WorkspaceDraftSnapshot>>
  forgetFigureDraft(figureId: string): void
  commitReportSourceEdit(figureId: string): void
  finishReportSourceEdit(): void
  openReportFigureDraft(figure: ReportFigureArtifact, signal?: AbortSignal): Promise<void>
  projectLifecycle: ReturnType<typeof useHydraulicProjectLifecycle>
  projectCommands: ReturnType<typeof useHydraulicProjectCommands>
}

export const HydraulicProjectWorkspaceContext =
  createContext<HydraulicProjectWorkspaceValue | null>(null)
