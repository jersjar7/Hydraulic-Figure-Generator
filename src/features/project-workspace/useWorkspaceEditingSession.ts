import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { flattenReportFigures } from '../../application/report-assembly/reportAssembly'
import type {
  ReportAssemblyDocument,
  ReportFigureArtifact,
  WorkspaceDraftSnapshot,
} from '../../core/types'
import { PLAN_VIEW_RESULTS_FIGURE_ID } from '../../core/figureIds'
import { HydraulicEngine, type HydraulicSourceIdentity } from '../../core/hydraulicEngine'
import { REPORT_ASSEMBLY_WORKSPACE_ID } from '../report-assembly/reportAssemblyWorkspaceId'
import { createWorkspaceDraftRepository } from '../figures/workspaceDraftRepository'
import { figureWorkspaceById, type FigureId } from '../figures/workspaceRegistry'
import type { useProjectSession } from '../project-session/useProjectSession'
import { bindProjectWorkspace } from '../project-lifecycle/projectWorkspaceFolderAdapter'
import { createWorkspaceSessionFolderState, savedSmsInputs, workspaceSessionFolderAdapter } from '../project-lifecycle/workspaceSessionFolderAdapter'
import type { SavedReportSourceEdit } from '../project-lifecycle/workspaceSessionProjectFile'
import { stageReportFigureDraft } from './stageReportFigureDraft'
import type { AppWorkspaceId } from './hydraulicProjectWorkspaceContext'

type Options = {
  reportDocument: ReportAssemblyDocument
  projectSession: ReturnType<typeof useProjectSession>
  resetProjectDocument(): void
  setActiveWorkspace(workspaceId: AppWorkspaceId): void
  getPortableDraft(workspaceId: string): WorkspaceDraftSnapshot | undefined
  restorePortableDraft(workspaceId: string, draft?: WorkspaceDraftSnapshot): void
}

export type ReportSourceEdit = SavedReportSourceEdit & { workspaceId: FigureId }

export function useWorkspaceEditingSession({
  reportDocument,
  projectSession,
  resetProjectDocument,
  setActiveWorkspace,
  getPortableDraft,
  restorePortableDraft,
}: Options) {
  const [draftRevision, setDraftRevision] = useState(0)
  const [workspaceDrafts] = useState(() => createWorkspaceDraftRepository(
    [],
    () => setDraftRevision((revision) => revision + 1),
  ))
  const [reportSourceEdit, setReportSourceEdit] = useState<ReportSourceEdit>()
  const opening = useRef(false)
  const reportFigureEditTargets: Readonly<Record<string, string>> = useMemo(
    () => reportSourceEdit ? { [reportSourceEdit.workspaceId]: reportSourceEdit.figureId } : {},
    [reportSourceEdit],
  )
  const [collectionSelection, setCollectionSelection] = useState<string | null>(null)
  const {
    inputReferences,
    smsFiles,
    loadInputReferences,
    reset: resetProjectSession,
  } = projectSession

  const folderBinding = useMemo(() => {
    void draftRevision
    return bindProjectWorkspace({
      adapter: workspaceSessionFolderAdapter,
      state: {
        project: {
          drafts: workspaceDrafts.entries(),
          reportFigureEditTargets,
          hydraulicInputs: inputReferences,
          ...(reportSourceEdit ? { reportSourceEdit } : {}),
        },
        smsFiles,
      },
      prepare: async (state) => {
        const { project: session, smsFiles: savedFiles } = state
        if (savedFiles.size === 0) return state
        const restoredEngine = new HydraulicEngine()
        const expectedSources = new Map<File, HydraulicSourceIdentity>()
        for (const source of savedSmsInputs(session)) {
          const file = savedFiles.get(source.copyId)
          if (file) expectedSources.set(file, source)
        }
        const crsOverrides = Object.fromEntries(session.hydraulicInputs.flatMap(({ scenarioKey, crsOverride }) =>
          crsOverride ? [[scenarioKey, crsOverride]] : []))
        try {
          await restoredEngine.ingest([...expectedSources.keys()], crsOverrides, expectedSources)
        } catch {
          // Reopen with the saved references so the user can still access the project.
          restoredEngine.reset()
        }
        for (const { scenarioKey, scenarioLabel } of session.hydraulicInputs) {
          restoredEngine.renameCondition(scenarioKey, scenarioLabel)
        }
        return { ...state, restoredEngine }
      },
      hydrate: ({ project: session, restoredEngine }) => {
        const saved = session.reportSourceEdit
        const workspace = saved ? figureWorkspaceById(saved.workspaceId) : null
        setReportSourceEdit(saved && workspace ? { ...saved, workspaceId: workspace.id } : undefined)
        setCollectionSelection(null)
        resetProjectSession()
        resetProjectDocument()
        workspaceDrafts.replace(session.drafts)
        loadInputReferences(session.hydraulicInputs, restoredEngine)
      },
      createInitialState: createWorkspaceSessionFolderState,
    })
  }, [
    draftRevision,
    inputReferences,
    smsFiles,
    loadInputReferences,
    reportFigureEditTargets,
    reportSourceEdit,
    resetProjectSession,
    resetProjectDocument,
    workspaceDrafts,
  ])

  const restorePrevious = useCallback((edit: ReportSourceEdit) => {
    const otherDrafts = workspaceDrafts.entries().filter((draft) => draft.workspaceId !== edit.workspaceId)
    workspaceDrafts.replace(edit.previousDraft ? [...otherDrafts, edit.previousDraft] : otherDrafts)
    restorePortableDraft(edit.workspaceId, edit.previousDraft)
    setReportSourceEdit(undefined)
  }, [restorePortableDraft, workspaceDrafts])

  const openReportFigureDraft = async (figure: ReportFigureArtifact, signal?: AbortSignal) => {
    if (reportSourceEdit) {
      if (reportSourceEdit.figureId !== figure.id) throw new Error('Finish or cancel the source edit already in progress.')
      setActiveWorkspace(reportSourceEdit.workspaceId)
      return
    }
    if (opening.current) return
    opening.current = true
    try {
      const previousDraft = getPortableDraft(figure.workspaceId)
        ?? workspaceDrafts.entries().find((draft) => draft.workspaceId === figure.workspaceId)
      const workspaceId = await stageReportFigureDraft(figure, workspaceDrafts, signal)
      setReportSourceEdit({ figureId: figure.id, workspaceId, previousDraft })
      setActiveWorkspace(workspaceId)
    } finally {
      opening.current = false
    }
  }

  const finishReportSourceEdit = (savedFigureId?: string) => {
    if (!reportSourceEdit) return
    restorePrevious(reportSourceEdit)
    setCollectionSelection(savedFigureId ?? reportSourceEdit.figureId)
    setActiveWorkspace(REPORT_ASSEMBLY_WORKSPACE_ID)
  }

  const completePlanFigureEdit = (figureId: string, discard = false) => {
    if (reportSourceEdit?.workspaceId === PLAN_VIEW_RESULTS_FIGURE_ID) {
      finishReportSourceEdit(discard ? undefined : figureId)
    } else {
      setCollectionSelection(figureId)
      setActiveWorkspace(REPORT_ASSEMBLY_WORKSPACE_ID)
    }
  }

  useEffect(() => {
    if (reportSourceEdit && !flattenReportFigures(reportDocument).some(({ id }) => id === reportSourceEdit.figureId)) {
      restorePrevious(reportSourceEdit)
    }
  }, [reportDocument, reportSourceEdit, restorePrevious])

  return {
    workspaceDrafts,
    reportFigureEditTargets,
    reportSourceEdit,
    finishReportSourceEdit,
    openReportFigureDraft,
    completePlanFigureEdit,
    collectionSelection,
    setCollectionSelection,
    folderBinding,
  }
}
