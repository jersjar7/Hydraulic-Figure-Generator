import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { createReportAssemblyDocument } from '../../application/report-assembly/reportAssembly'
import { useHydraulicProjectDocument } from '../project-document/useHydraulicProjectDocument'
import { useProjectSession } from '../project-session/useProjectSession'
import { useReportAssembly } from '../report-assembly/useReportAssembly'
import {
  useHydraulicProfileDocument,
} from '../hydraulic-profiles/useHydraulicProfileDocument'
import { createInitialHydraulicProfileDocument } from '../hydraulic-profiles/hydraulicProfileDocument'
import { hydraulicProfileFolderAdapter } from '../project-lifecycle/hydraulicProfileFolderAdapter'
import { bindProjectWorkspace } from '../project-lifecycle/projectWorkspaceFolderAdapter'
import { reportAssemblyFolderAdapter } from '../project-lifecycle/reportAssemblyFolderAdapter'
import { useHydraulicProjectLifecycle } from '../project-lifecycle/useHydraulicProjectLifecycle'
import { useHydraulicProjectCommands } from '../project-lifecycle/useHydraulicProjectCommands'
import {
  FIGURE_WORKSPACES,
} from '../figures/workspaceRegistry'
import type { AppWorkspaceId } from './hydraulicProjectWorkspaceContext'
import type { WorkspaceDraftSnapshot } from '../../core/types'
import { HYDRAULIC_PROFILES_FIGURE_ID } from '../../core/figureIds'
import { createWorkspaceDraftSnapshot } from '../figures/workspaceDraftRepository'
import { hydraulicProfileWorkspaceDraft } from '../hydraulic-profiles/hydraulicProfileWorkspaceDraft'
import { REPORT_ASSEMBLY_WORKSPACE_ID } from '../report-assembly/reportAssemblyWorkspaceId'
import { HydraulicProjectWorkspaceContext } from './hydraulicProjectWorkspaceContext'
import { useWorkspaceEditingSession } from './useWorkspaceEditingSession'
import { INITIAL_EDITOR_WORKSPACE_ID } from './initialEditorWorkspace'

export function HydraulicProjectWorkspaceProvider({
  children,
}: {
  children: ReactNode
}) {
  const [activeFigureId, setWorkspace] = useState<AppWorkspaceId>(
    INITIAL_EDITOR_WORKSPACE_ID,
  )
  const [lastFigureWorkspaceId, setLastFigureWorkspaceId] = useState(INITIAL_EDITOR_WORKSPACE_ID as Exclude<AppWorkspaceId, 'report-assembly'>)
  const setActiveFigureId = useCallback((workspaceId: AppWorkspaceId) => {
    if (workspaceId !== REPORT_ASSEMBLY_WORKSPACE_ID) setLastFigureWorkspaceId(workspaceId)
    setWorkspace(workspaceId)
  }, [])
  const projectSession = useProjectSession()
  const projectDocument = useHydraulicProjectDocument()
  const reportAssembly = useReportAssembly()
  const hydraulicProfiles = useHydraulicProfileDocument()
  const restoreProfile = hydraulicProfiles.hydrate
  const restorePortableDraft = useCallback((workspaceId: string, draft?: WorkspaceDraftSnapshot) => {
    if (workspaceId !== HYDRAULIC_PROFILES_FIGURE_ID) return
    restoreProfile(draft
      ? hydraulicProfileWorkspaceDraft.parseDraft(draft.source)
      : createInitialHydraulicProfileDocument())
  }, [restoreProfile])
  const editingSession = useWorkspaceEditingSession({
    reportDocument: reportAssembly.document,
    projectSession,
    resetProjectDocument: projectDocument.resetDocument,
    setActiveWorkspace: setActiveFigureId,
    getPortableDraft: (id) => id === HYDRAULIC_PROFILES_FIGURE_ID
      ? createWorkspaceDraftSnapshot(hydraulicProfileWorkspaceDraft, hydraulicProfiles.snapshot)
      : undefined,
    restorePortableDraft,
  })
  const persistedWorkspaces = useMemo(() => [
    bindProjectWorkspace({
      adapter: hydraulicProfileFolderAdapter,
      state: hydraulicProfiles.snapshot,
      hydrate: hydraulicProfiles.hydrate,
      createInitialState: createInitialHydraulicProfileDocument,
    }),
    bindProjectWorkspace({
      adapter: reportAssemblyFolderAdapter,
      state: reportAssembly.document,
      hydrate: reportAssembly.load,
      createInitialState: createReportAssemblyDocument,
    }),
    editingSession.folderBinding,
  ], [
    editingSession.folderBinding,
    hydraulicProfiles.hydrate,
    hydraulicProfiles.snapshot,
    reportAssembly.document,
    reportAssembly.load,
  ])
  const projectLifecycle = useHydraulicProjectLifecycle({
    workspaces: persistedWorkspaces,
    availableWorkspaceIds: [
      INITIAL_EDITOR_WORKSPACE_ID,
      ...FIGURE_WORKSPACES.filter((workspace) => workspace.id !== INITIAL_EDITOR_WORKSPACE_ID).map((workspace) => workspace.id),
      'report-assembly',
    ],
    newProjectWorkspaceId: INITIAL_EDITOR_WORKSPACE_ID,
    activeWorkspaceId: activeFigureId,
    setActiveWorkspace: setActiveFigureId,
  })
  const projectCommands = useHydraulicProjectCommands(projectLifecycle)
  return (
    <HydraulicProjectWorkspaceContext.Provider
      value={{
        activeFigureId,
        lastFigureWorkspaceId,
        setActiveFigureId,
        projectSession,
        projectDocument,
        reportAssembly,
        hydraulicProfiles,
        workspaceDrafts: editingSession.workspaceDrafts,
        reportFigureEditTargets: editingSession.reportFigureEditTargets,
        reportSourceEdit: editingSession.reportSourceEdit,
        finishReportSourceEdit: editingSession.finishReportSourceEdit,
        openReportFigureDraft: editingSession.openReportFigureDraft,
        completePlanFigureEdit: editingSession.completePlanFigureEdit,
        collectionSelection: editingSession.collectionSelection,
        setCollectionSelection: editingSession.setCollectionSelection,
        projectLifecycle,
        projectCommands,
      }}
    >
      {children}
    </HydraulicProjectWorkspaceContext.Provider>
  )
}
