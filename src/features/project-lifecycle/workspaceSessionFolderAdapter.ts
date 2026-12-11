import type { HydraulicEngine, HydraulicSourceIdentity } from '../../core/hydraulicEngine'
import type { WorkspaceDraftSnapshot } from '../../core/types'
import {
  createWorkspaceSessionProjectState,
  parseWorkspaceSessionProject,
  serializeWorkspaceSessionProject,
  type WorkspaceSessionProjectState,
} from './workspaceSessionProjectFile'
import type { ProjectWorkspaceFolderAdapter } from './projectWorkspaceFolderAdapter'

export const WORKSPACE_SESSION_ID = 'workspace-session'

export type WorkspaceSessionFolderState = Readonly<{
  project: WorkspaceSessionProjectState
  smsFiles: ReadonlyMap<string, File>
  restoredEngine?: HydraulicEngine
}>

export function createWorkspaceSessionFolderState(): WorkspaceSessionFolderState {
  return { project: createWorkspaceSessionProjectState(), smsFiles: new Map() }
}

function smsCopyPath(copyId: string) {
  return `inputs/sms/${copyId}.h5`
}

function draftFingerprint(draft: WorkspaceDraftSnapshot) {
  const { workspaceId, schemaVersion, source } = draft
  try {
    return { workspaceId, schemaVersion, document: JSON.parse(source) as unknown }
  } catch {
    return draft
  }
}

function orderFingerprintProperties(_key: string, value: unknown) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return value
  const properties = value as Record<string, unknown>
  return Object.fromEntries(Object.keys(properties).sort().map((key) => [key, properties[key]]))
}

function sessionFingerprint({ project, smsFiles }: WorkspaceSessionFolderState) {
  const edit = project.reportSourceEdit
  // Hydration can reconstruct the same settings in a different property order.
  // Preserve array order and local copy availability in the comparison.
  return JSON.stringify({
    ...project,
    drafts: project.drafts.map(draftFingerprint),
    savedFigureDrafts: Object.fromEntries(Object.entries(project.savedFigureDrafts ?? {})
      .map(([id, draft]) => [id, draftFingerprint(draft)])),
    reportSourceEdit: edit?.previousDraft ? { ...edit, previousDraft: draftFingerprint(edit.previousDraft) } : edit,
    attachedCopies: [...smsFiles.keys()].sort(),
  }, orderFingerprintProperties)
}

export function savedSmsInputs(project: WorkspaceSessionProjectState) {
  const inputs: Array<HydraulicSourceIdentity & { fileName: string }> = []
  for (const input of project.hydraulicInputs) {
    const { scenarioKey, geometryCopyId, geometryFileName, datasetCopyId, datasetFileName } = input
    if (geometryCopyId) {
      inputs.push({ scenarioKey, kind: 'geometry', copyId: geometryCopyId, fileName: geometryFileName })
    }
    if (datasetCopyId) {
      inputs.push({ scenarioKey, kind: 'datasets', copyId: datasetCopyId, fileName: datasetFileName })
    }
  }
  return inputs
}

export const workspaceSessionFolderAdapter:
  ProjectWorkspaceFolderAdapter<WorkspaceSessionFolderState> = {
    workspaceId: WORKSPACE_SESSION_ID,
    defaultEntry: {
      documentPath: 'workspaces/workspace-session.hfg.json',
      inputPaths: {},
    },
    fingerprint: sessionFingerprint,
    write: async ({ storage, directory, entry, state }) => {
      // Write new copies before recording their IDs. A failed copy leaves the
      // previous session document pointing to its original files.
      for (const [copyId, file] of state.smsFiles) {
        const path = smsCopyPath(copyId)
        try {
          const existing = await storage.readFile(directory, path)
          if (existing.size === file.size) continue
        } catch (error) {
          if (!(error instanceof Error && error.name === 'NotFoundError')) throw error
        }
        try {
          await storage.writeFile(directory, path, file)
        } catch (error) {
          throw new Error(`Could not save the local copy of ${file.name}.`, { cause: error })
        }
      }
      await storage.writeText(
        directory,
        entry.documentPath,
        serializeWorkspaceSessionProject(state.project),
      )
    },
    read: async ({ storage, directory, entry }) => {
      const project = parseWorkspaceSessionProject(
        await storage.readText(directory, entry.documentPath),
      )
      const smsFiles = new Map<string, File>()
      for (const { copyId, fileName } of savedSmsInputs(project)) {
        try {
          const copy = await storage.readFile(directory, smsCopyPath(copyId))
          // SMS scenario detection uses the original export name.
          smsFiles.set(copyId, new File([copy], fileName))
        } catch (error) {
          if (!(error instanceof Error && [
            'NotFoundError', 'NotReadableError', 'NotAllowedError', 'TypeMismatchError', 'SecurityError',
          ].includes(error.name))) throw error
        }
      }
      return { project, smsFiles }
    },
  }
