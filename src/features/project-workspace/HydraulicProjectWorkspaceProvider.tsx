import { useMemo, useState, type ReactNode } from 'react'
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
import { HydraulicProjectWorkspaceContext } from './hydraulicProjectWorkspaceContext'
import { useWorkspaceEditingSession } from './useWorkspaceEditingSession'
import { INITIAL_EDITOR_WORKSPACE_ID } from './initialEditorWorkspace'

export function HydraulicProjectWorkspaceProvider({
  children,
}: {
  children: ReactNode
}) {
  const [activeFigureId, setActiveFigureId] = useState<AppWorkspaceId>(
    INITIAL_EDITOR_WORKSPACE_ID,
  )
  const projectSession = useProjectSession()
  const projectDocument = useHydraulicProjectDocument()
  const reportAssembly = useReportAssembly()
  const hydraulicProfiles = useHydraulicProfileDocument()
  const editingSession = useWorkspaceEditingSession({
    reportDocument: reportAssembly.document,
    projectSession,
    setActiveWorkspace: setActiveFigureId,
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
        setActiveFigureId,
        projectSession,
        projectDocument,
        reportAssembly,
        hydraulicProfiles,
        workspaceDrafts: editingSession.workspaceDrafts,
        reportFigureEditTargets: editingSession.reportFigureEditTargets,
        linkReportFigureEditTarget: editingSession.linkReportFigureEditTarget,
        unlinkReportFigureEditTarget: editingSession.unlinkReportFigureEditTarget,
        openReportFigureDraft: editingSession.openReportFigureDraft,
        projectLifecycle,
        projectCommands,
      }}
    >
      {children}
    </HydraulicProjectWorkspaceContext.Provider>
  )
}
