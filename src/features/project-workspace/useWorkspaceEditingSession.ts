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
import { HydraulicEngine, type HydraulicSourceIdentity } from '../../core/hydraulicEngine'
import { createWorkspaceDraftRepository } from '../figures/workspaceDraftRepository'
import { figureWorkspaceById, type FigureId } from '../figures/workspaceRegistry'
import type { useProjectSession } from '../project-session/useProjectSession'
import { bindProjectWorkspace } from '../project-lifecycle/projectWorkspaceFolderAdapter'
import { createWorkspaceSessionFolderState, savedSmsInputs, workspaceSessionFolderAdapter } from '../project-lifecycle/workspaceSessionFolderAdapter'
import type { SavedReportSourceEdit } from '../project-lifecycle/workspaceSessionProjectFile'
import { readReportFigureDraft } from './stageReportFigureDraft'
import type { SavedFigureMarkup } from './savedFigureMarkup'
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
  const [figureRevision, setFigureRevision] = useState(0)
  const [savedFigureDrafts, setSavedFigureDrafts] = useState<Record<string, WorkspaceDraftSnapshot>>({})
  const [markupClipboard, setMarkupClipboard] = useState<SavedFigureMarkup>()
  const opening = useRef(false)
  const portableDraft = useRef(getPortableDraft)
  portableDraft.current = getPortableDraft
  const reportFigureEditTargets: Readonly<Record<string, string>> = useMemo(
    () => reportSourceEdit ? { [reportSourceEdit.workspaceId]: reportSourceEdit.figureId } : {},
    [reportSourceEdit],
  )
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
          savedFigureDrafts,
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
        setMarkupClipboard(undefined)
        setSavedFigureDrafts({ ...session.savedFigureDrafts })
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
    savedFigureDrafts,
    resetProjectSession,
    resetProjectDocument,
    workspaceDrafts,
  ])

  const forgetFigureDraft = (figureId: string) => {
    setSavedFigureDrafts((current) => {
      if (!Object.hasOwn(current, figureId)) return current
      const next = { ...current }
      delete next[figureId]
      return next
    })
  }

  const rememberEdit = (edit: ReportSourceEdit) => {
    const draft = portableDraft.current(edit.workspaceId)
      ?? workspaceDrafts.entries().find(({ workspaceId }) => workspaceId === edit.workspaceId)
    const saved = flattenReportFigures(reportDocument).find(({ id }) => id === edit.figureId)
    if (draft && draft.source !== saved?.workspaceDraft?.source) {
      setSavedFigureDrafts((current) => ({ ...current, [edit.figureId]: draft }))
    } else {
      forgetFigureDraft(edit.figureId)
    }
  }

  const restorePrevious = useCallback((edit: ReportSourceEdit) => {
    const otherDrafts = workspaceDrafts.entries().filter((draft) => draft.workspaceId !== edit.workspaceId)
    workspaceDrafts.replace(edit.previousDraft ? [...otherDrafts, edit.previousDraft] : otherDrafts)
    restorePortableDraft(edit.workspaceId, edit.previousDraft)
    setReportSourceEdit(undefined)
    setFigureRevision((revision) => revision + 1)
  }, [restorePortableDraft, workspaceDrafts])

  const openReportFigureDraft = async (figure: ReportFigureArtifact, signal?: AbortSignal) => {
    if (reportSourceEdit?.figureId === figure.id || opening.current) return
    const workspace = figureWorkspaceById(figure.workspaceId)
    if (!workspace) throw new Error('This figure workspace is unavailable.')
    opening.current = true
    try {
      const generation = workspaceDrafts.replacementGeneration()
      const pending = Object.hasOwn(savedFigureDrafts, figure.id) ? savedFigureDrafts[figure.id] : undefined
      const incoming = await readReportFigureDraft(figure, pending ?? figure.workspaceDraft)
      signal?.throwIfAborted()
      if (generation !== workspaceDrafts.replacementGeneration()) {
        throw new Error('The project changed while the figure was opening.')
      }
      const entries = workspaceDrafts.entries()
      const previousDraft = reportSourceEdit?.workspaceId === workspace.id
        ? reportSourceEdit.previousDraft
        : portableDraft.current(workspace.id) ?? entries.find(({ workspaceId }) => workspaceId === workspace.id)
      const next = entries.filter(({ workspaceId }) =>
        workspaceId !== workspace.id && workspaceId !== reportSourceEdit?.workspaceId)
      if (reportSourceEdit) {
        rememberEdit(reportSourceEdit)
        if (reportSourceEdit.workspaceId !== workspace.id) {
          if (reportSourceEdit.previousDraft) next.push(reportSourceEdit.previousDraft)
          restorePortableDraft(reportSourceEdit.workspaceId, reportSourceEdit.previousDraft)
        }
      }
      workspaceDrafts.replace([...next, incoming])
      restorePortableDraft(workspace.id, incoming)
      setReportSourceEdit({ figureId: figure.id, workspaceId: workspace.id, previousDraft })
      setActiveWorkspace(workspace.id)
      setFigureRevision((revision) => revision + 1)
    } finally {
      opening.current = false
    }
  }

  const finishReportSourceEdit = () => {
    if (!reportSourceEdit) return
    rememberEdit(reportSourceEdit)
    restorePrevious(reportSourceEdit)
  }

  const commitReportSourceEdit = (figureId: string) => {
    if (!reportSourceEdit) return
    forgetFigureDraft(reportSourceEdit.figureId)
    if (figureId !== reportSourceEdit.figureId) {
      setReportSourceEdit({ ...reportSourceEdit, figureId })
    }
  }

  useEffect(() => {
    if (reportSourceEdit && !flattenReportFigures(reportDocument).some(({ id }) => id === reportSourceEdit.figureId)) {
      restorePrevious(reportSourceEdit)
    }
  }, [reportDocument, reportSourceEdit, restorePrevious])

  return {
    workspaceDrafts,
    figureRevision,
    markupClipboard,
    setMarkupClipboard,
    savedFigureDrafts,
    forgetFigureDraft,
    commitReportSourceEdit,
    reportFigureEditTargets,
    finishReportSourceEdit,
    openReportFigureDraft,
    folderBinding,
  }
}
