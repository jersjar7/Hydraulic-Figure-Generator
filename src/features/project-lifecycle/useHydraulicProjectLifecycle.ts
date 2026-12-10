import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ProjectFolderStoragePort } from '../../application/ports/projectFolderStorage'
import { browserProjectFolderStoragePort } from '../../infrastructure/browser/browserProjectFolderStoragePort'
import type { AppWorkspaceId } from '../project-workspace/hydraulicProjectWorkspaceContext'
import {
  createHydraulicProjectFolder,
  openHydraulicProjectFolder,
  saveHydraulicProjectFolder,
  type OpenedHydraulicProject,
} from './hydraulicProjectFolder'
import {
  projectWorkspaceFingerprint,
  type ProjectWorkspaceFolderBinding,
} from './projectWorkspaceFolderAdapter'

export type ProjectLifecycleDialog = 'welcome' | 'new' | 'first-save' | 'replace' | 'open' | null
type Replacement = 'new' | 'open'

type Options = {
  workspaces: ProjectWorkspaceFolderBinding[]
  availableWorkspaceIds: readonly AppWorkspaceId[]
  newProjectWorkspaceId: AppWorkspaceId
  activeWorkspaceId: AppWorkspaceId
  setActiveWorkspace(workspaceId: AppWorkspaceId): void
  storage?: ProjectFolderStoragePort
  now?: () => string
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error)
}

function persistedActiveWorkspace(
  availableWorkspaceIds: readonly AppWorkspaceId[],
  requested: string,
) {
  return availableWorkspaceIds.includes(requested as AppWorkspaceId)
    ? requested
    : availableWorkspaceIds[0] ?? requested
}

function projectFingerprint(
  workspaces: Pick<ProjectWorkspaceFolderBinding, 'workspaceId' | 'fingerprint'>[],
  activeWorkspaceId: string,
) {
  return JSON.stringify({
    activeWorkspaceId,
    workspaces: projectWorkspaceFingerprint(workspaces),
  })
}

export function useHydraulicProjectLifecycle({
  workspaces,
  availableWorkspaceIds,
  newProjectWorkspaceId,
  activeWorkspaceId,
  setActiveWorkspace,
  storage = browserProjectFolderStoragePort,
  now = () => new Date().toISOString(),
}: Options) {
  const fingerprint = useMemo(
    () => projectFingerprint(workspaces, activeWorkspaceId),
    [activeWorkspaceId, workspaces],
  )
  const initialFingerprint = useRef(fingerprint)
  const [project, setProject] = useState<OpenedHydraulicProject | null>(null)
  const [savedFingerprint, setSavedFingerprint] = useState(initialFingerprint.current)
  const [dialog, setDialog] = useState<ProjectLifecycleDialog>('welcome')
  const [replacement, setReplacement] = useState<Replacement | null>(null)
  const [busy, setBusy] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [hydrationRevision, setHydrationRevision] = useState(0)
  const [initialSetup, setInitialSetup] = useState(true)
  const isDirty = !initialSetup && fingerprint !== savedFingerprint

  useEffect(() => {
    if (!isDirty) return undefined
    const warnBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', warnBeforeUnload)
    return () => window.removeEventListener('beforeunload', warnBeforeUnload)
  }, [isDirty])

  const confirmDiscard = useCallback(() =>
    !isDirty || window.confirm('This project has unsaved changes. Continue without saving them?'),
  [isDirty])

  const requestNewProject = useCallback(() => {
    setError('')
    setReplacement(isDirty ? 'new' : null)
    setDialog(isDirty ? 'replace' : 'new')
  }, [isDirty])

  const createProject = useCallback(async (projectName: string) => {
    setBusy(true)
    setError('')
    try {
      const parent = await storage.pickDirectory({
        id: 'hfg-new-project',
        mode: 'readwrite',
      })
      if (!parent) return false
      const firstSave = dialog === 'first-save'
      const initialWorkspaceId = persistedActiveWorkspace(
        availableWorkspaceIds,
        firstSave ? activeWorkspaceId : newProjectWorkspaceId,
      )
      const resets = firstSave ? [] : workspaces.map((workspace) => workspace.reset())
      const folderWorkspaces = firstSave ? workspaces : workspaces.map((workspace, index) => ({
        ...workspace,
        fingerprint: resets[index].fingerprint,
        write: resets[index].write,
      }))
      const opened = await createHydraulicProjectFolder({
        storage,
        parent,
        projectName,
        workspaces: folderWorkspaces,
        activeWorkspaceId: initialWorkspaceId,
        timestamp: now(),
      })
      setProject(opened)
      setInitialSetup(false)
      setSavedFingerprint(projectFingerprint(folderWorkspaces, initialWorkspaceId))
      if (!firstSave) {
        resets.forEach((reset) => reset.apply())
        setHydrationRevision((revision) => revision + 1)
        setActiveWorkspace(initialWorkspaceId as AppWorkspaceId)
      }
      setReplacement(null)
      setDialog(firstSave ? replacement : null)
      return true
    } catch (caught) {
      setError(errorMessage(caught))
      return false
    } finally {
      setBusy(false)
    }
  }, [activeWorkspaceId, availableWorkspaceIds, dialog, newProjectWorkspaceId, now, replacement, setActiveWorkspace, storage, workspaces])

  const openProject = useCallback(async () => {
    if (isDirty && dialog !== 'open') {
      setError('')
      setReplacement('open')
      setDialog('replace')
      return false
    }
    setBusy(true)
    setError('')
    try {
      const directory = await storage.pickDirectory({
        id: 'hfg-open-project',
        mode: 'readwrite',
      })
      if (!directory) return false
      const opened = await openHydraulicProjectFolder({ storage, directory, workspaces })
      opened.hydrations.forEach((hydration) => hydration.apply())
      setHydrationRevision((revision) => revision + 1)
      setProject({ directory: opened.directory, manifest: opened.manifest })
      setInitialSetup(false)
      const workspaceId = persistedActiveWorkspace(
        availableWorkspaceIds,
        opened.manifest.activeWorkspaceId,
      ) as AppWorkspaceId
      setSavedFingerprint(projectFingerprint(opened.hydrations, workspaceId))
      setActiveWorkspace(workspaceId)
      setReplacement(null)
      setDialog(null)
      return true
    } catch (caught) {
      setError(errorMessage(caught))
      setDialog('open')
      return false
    } finally {
      setBusy(false)
    }
  }, [availableWorkspaceIds, dialog, isDirty, setActiveWorkspace, storage, workspaces])

  const saveProject = useCallback(async () => {
    if (!project) {
      setDialog('first-save')
      return false
    }
    setBusy(true)
    setSaving(true)
    setError('')
    try {
      const manifest = await saveHydraulicProjectFolder({
        storage,
        directory: project.directory,
        manifest: project.manifest,
        workspaces,
        activeWorkspaceId: persistedActiveWorkspace(
          availableWorkspaceIds,
          activeWorkspaceId,
        ),
        timestamp: now(),
      })
      setProject({ ...project, manifest })
      setSavedFingerprint(fingerprint)
      return true
    } catch (caught) {
      setError(errorMessage(caught))
      throw caught
    } finally {
      setSaving(false)
      setBusy(false)
    }
  }, [activeWorkspaceId, availableWorkspaceIds, fingerprint, now, project, storage, workspaces])

  const proceedWithReplacement = () => {
    setDialog(replacement)
    setReplacement(null)
  }

  const saveBeforeReplacement = async () => {
    try {
      if (await saveProject()) proceedWithReplacement()
    } catch {
      // Keep the decision open. saveProject records the error for retry.
    }
  }

  return {
    project,
    projectName: project?.manifest.projectName ?? '',
    isDirty,
    isSupported: storage.isSupported(),
    dialog,
    replacement,
    proceedWithReplacement,
    saveBeforeReplacement,
    busy,
    saving,
    error,
    hydrationRevision,
    requestNewProject,
    openProject,
    createProject,
    saveProject,
    dismissDialog: () => {
      // Mounting the initial canvas records its default draft. It is the
      // starting baseline, rather than an unsaved edit made by the engineer.
      if (initialSetup) setSavedFingerprint(fingerprint)
      setInitialSetup(false)
      setError('')
      setReplacement(null)
      setDialog(null)
    },
    showWelcome: () => { setError(''); setDialog('welcome') },
    backToWelcome: () => { setError(''); setDialog('welcome') },
    confirmDiscard,
  }
}
