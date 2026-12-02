import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { createReportAssemblyDocument } from '../src/application/report-assembly/reportAssembly'
import type {
  ProjectDirectoryReference,
  ProjectFolderStoragePort,
} from '../src/application/ports/projectFolderStorage'
import type { ReportAssemblyDocument } from '../src/core/types'
import { createDefaultHydraulicProfileSettings } from '../src/features/hydraulic-profiles/hydraulicProfileSettings'
import type { HydraulicProfileProjectState } from '../src/features/hydraulic-profiles/hydraulicProfileProjectFile'
import {
  createHydraulicProjectFolder,
  openHydraulicProjectFolder,
  saveHydraulicProjectFolder,
} from '../src/features/project-lifecycle/hydraulicProjectFolder'
import { hydraulicProfileFolderAdapter } from '../src/features/project-lifecycle/hydraulicProfileFolderAdapter'
import { bindProjectWorkspace } from '../src/features/project-lifecycle/projectWorkspaceFolderAdapter'
import { reportAssemblyFolderAdapter } from '../src/features/project-lifecycle/reportAssemblyFolderAdapter'
import { createWorkspaceSessionFolderState, workspaceSessionFolderAdapter } from '../src/features/project-lifecycle/workspaceSessionFolderAdapter'
import {
  createWorkspaceSessionProjectState,
  type WorkspaceSessionProjectState,
} from '../src/features/project-lifecycle/workspaceSessionProjectFile'

type MemoryDirectory = {
  name: string
  files: Map<string, string | Blob>
  children: Map<string, MemoryDirectory>
}

function reference(directory: MemoryDirectory): ProjectDirectoryReference {
  return { name: directory.name, handle: directory }
}

function memoryStorage() {
  const root: MemoryDirectory = { name: 'Projects', files: new Map(), children: new Map() }
  const writes: string[] = []
  const port: ProjectFolderStoragePort = {
    isSupported: () => true,
    pickDirectory: async () => reference(root),
    directoryExists: async (parent, name) =>
      (parent.handle as MemoryDirectory).children.has(name),
    createDirectory: async (parent, name) => {
      const child: MemoryDirectory = { name, files: new Map(), children: new Map() }
      ;(parent.handle as MemoryDirectory).children.set(name, child)
      return reference(child)
    },
    readText: async (directory, path) => {
      const value = (directory.handle as MemoryDirectory).files.get(path)
      if (typeof value !== 'string') throw new DOMException(`Missing ${path}`, 'NotFoundError')
      return value
    },
    writeText: async (directory, path, contents) => {
      writes.push(path)
      ;(directory.handle as MemoryDirectory).files.set(path, contents)
    },
    readFile: async (directory, path) => {
      const value = (directory.handle as MemoryDirectory).files.get(path)
      if (!(value instanceof Blob)) throw new DOMException(`Missing ${path}`, 'NotFoundError')
      return new File([value], path.split('/').at(-1)!)
    },
    writeFile: async (directory, path, contents) => {
      writes.push(path)
      ;(directory.handle as MemoryDirectory).files.set(path, contents)
    },
  }
  return { port, root: reference(root), writes }
}

function profile(conditionLabel = 'Existing Conditions'): HydraulicProfileProjectState {
  return {
    conditionLabel,
    summaryText: 'Reach\tStation\tMin\nSite 6\t100\t25',
    profileText: 'Distance\tValue\n0\t25',
    longitudinalProfileText: 'Distance\tValue\n0\t25',
    view: 'cross-sections',
    selectedSectionId: 'profile-section-1',
    crossSectionCulverts: [],
    longitudinalCulverts: [],
    datasetConfiguration: null,
    settings: createDefaultHydraulicProfileSettings(),
  }
}

function report(title = 'Site 6 Report'): ReportAssemblyDocument {
  return {
    version: 2,
    title,
    groups: [{
      workspaceId: 'hydraulic-profiles-sections',
      workspaceLabel: 'Hydraulic Profiles & Sections',
      figures: [{
        id: 'figure-1',
        workspaceId: 'hydraulic-profiles-sections',
        workspaceLabel: 'Hydraulic Profiles & Sections',
        title: 'Station 1+00',
        caption: 'Existing-condition cross section.',
        imageDataUrl: 'data:image/png;base64,AA==',
        widthPx: 1200,
        heightPx: 900,
        createdAt: '2026-08-06T08:00:00.000Z',
        workspaceDraft: null,
      }],
    }],
  }
}

function bindings({
  profileState = profile(),
  reportState = report(),
  hydrateProfile = () => undefined,
  hydrateReport = () => undefined,
  sessionState = createWorkspaceSessionProjectState(),
  smsFiles = new Map<string, File>(),
  hydrateSession = () => undefined,
}: {
  profileState?: HydraulicProfileProjectState
  reportState?: ReportAssemblyDocument
  hydrateProfile?: (state: HydraulicProfileProjectState) => void
  hydrateReport?: (state: ReportAssemblyDocument) => void
  sessionState?: WorkspaceSessionProjectState
  smsFiles?: ReadonlyMap<string, File>
  hydrateSession?: (state: WorkspaceSessionProjectState) => void
} = {}) {
  return [
    bindProjectWorkspace({
      adapter: hydraulicProfileFolderAdapter,
      state: profileState,
      hydrate: hydrateProfile,
      createInitialState: () => profile(),
    }),
    bindProjectWorkspace({
      adapter: reportAssemblyFolderAdapter,
      state: reportState,
      hydrate: hydrateReport,
      createInitialState: createReportAssemblyDocument,
    }),
    bindProjectWorkspace({
      adapter: workspaceSessionFolderAdapter,
      state: { project: sessionState, smsFiles },
      hydrate: (state) => hydrateSession(state.project),
      createInitialState: createWorkspaceSessionFolderState,
    }),
  ]
}

describe('multi-workspace hydraulic project folders', () => {
  it('explains how to recover when the parent folder is selected', async () => {
    const storage = memoryStorage()
    await assert.rejects(openHydraulicProjectFolder({
      storage: storage.port,
      directory: storage.root,
      workspaces: bindings(),
    }), /Choose the named project folder that contains project\.hfg\.json/)
  })

  it('writes every registered workspace before the manifest', async () => {
    const storage = memoryStorage()
    const opened = await createHydraulicProjectFolder({
      storage: storage.port,
      parent: storage.root,
      projectName: 'Site 6 FRA',
      workspaces: bindings(),
      activeWorkspaceId: 'report-assembly',
      timestamp: '2026-08-06T08:00:00.000Z',
    })

    assert.deepEqual(storage.writes, [
      'inputs/profiles/summary-table.txt',
      'inputs/profiles/profile-values.txt',
      'inputs/profiles/longitudinal-profile-values.txt',
      'workspaces/hydraulic-profiles.hydfig.json',
      'workspaces/export-collection.hydreport.json',
      'workspaces/workspace-session.hfg.json',
      'project.hfg.json',
    ])
    assert.equal(opened.manifest.activeWorkspaceId, 'report-assembly')
    assert.deepEqual(Object.keys(opened.manifest.workspaces), [
      'hydraulic-profiles-sections',
      'report-assembly',
      'workspace-session',
    ])
  })

  it('restores profile inputs and the Export Collection together', async () => {
    const storage = memoryStorage()
    const created = await createHydraulicProjectFolder({
      storage: storage.port,
      parent: storage.root,
      projectName: 'Site 6 FRA',
      workspaces: bindings(),
      activeWorkspaceId: 'hydraulic-profiles-sections',
      timestamp: '2026-08-06T08:00:00.000Z',
    })
    let loadedProfile: HydraulicProfileProjectState | null = null
    let loadedReport: ReportAssemblyDocument | null = null
    let loadedSession: WorkspaceSessionProjectState | null = null
    const opened = await openHydraulicProjectFolder({
      storage: storage.port,
      directory: created.directory,
      workspaces: bindings({
        profileState: profile('Temporary Conditions'),
        reportState: report('Temporary Report'),
        hydrateProfile: (state) => { loadedProfile = state },
        hydrateReport: (state) => { loadedReport = state },
        sessionState: {
          drafts: [],
          reportFigureEditTargets: {},
          hydraulicInputs: [{
            scenarioKey: 'EX',
            scenarioLabel: 'Existing',
            geometryFileName: 'EX-Geo.h5',
            datasetFileName: 'EX-Datasets.h5',
          }],
        },
        hydrateSession: (state) => { loadedSession = state },
      }),
    })
    opened.hydrations.forEach((item) => item.apply())

    assert.equal(loadedProfile?.conditionLabel, 'Existing Conditions')
    assert.equal(loadedReport?.title, 'Site 6 Report')
    assert.equal(loadedReport?.groups[0].figures[0].caption, 'Existing-condition cross section.')
    assert.deepEqual(loadedSession, createWorkspaceSessionProjectState())
  })

  it('preserves unknown manifest workspaces while saving known workspaces', async () => {
    const storage = memoryStorage()
    const created = await createHydraulicProjectFolder({
      storage: storage.port,
      parent: storage.root,
      projectName: 'Site 6 FRA',
      workspaces: bindings(),
      activeWorkspaceId: 'hydraulic-profiles-sections',
      timestamp: '2026-08-06T08:00:00.000Z',
    })
    created.manifest.workspaces['future-workspace'] = {
      documentPath: 'workspaces/future.json',
      inputPaths: {},
    }
    const manifest = await saveHydraulicProjectFolder({
      storage: storage.port,
      directory: created.directory,
      manifest: created.manifest,
      workspaces: bindings({ reportState: report('Updated Report') }),
      activeWorkspaceId: 'report-assembly',
      timestamp: '2026-08-06T09:00:00.000Z',
    })

    assert.equal(manifest.workspaces['future-workspace'].documentPath, 'workspaces/future.json')
    assert.equal(manifest.activeWorkspaceId, 'report-assembly')
  })

  it('reuses saved SMS copies and keeps the previous input references if a replacement fails', async () => {
    const storage = memoryStorage()
    const copyId = '00000000-0000-4000-8000-000000000001'
    const replacementId = '00000000-0000-4000-8000-000000000002'
    const filename = 'EX-Geo.h5'
    const copyPath = `inputs/sms/${copyId}.h5`
    const sessionPath = 'workspaces/workspace-session.hfg.json'
    const original = new File([new Uint8Array([137, 72, 68, 70, 255, 0])], filename)
    const sessionState = {
      ...createWorkspaceSessionProjectState(),
      hydraulicInputs: [{
        scenarioKey: 'EX',
        scenarioLabel: 'Existing',
        geometryFileName: filename,
        datasetFileName: '',
        geometryCopyId: copyId,
      }],
    }
    const workspaces = bindings({ sessionState, smsFiles: new Map([[copyId, original]]) })
    const activeWorkspaceId = 'plan-view-hydraulic-results'
    const timestamp = '2026-08-06T08:00:00.000Z'
    const opened = await createHydraulicProjectFolder({
      storage: storage.port, parent: storage.root, projectName: 'SMS project',
      workspaces, activeWorkspaceId, timestamp,
    })
    const { directory, manifest } = opened
    assert.ok(storage.writes.indexOf(copyPath) < storage.writes.indexOf(sessionPath))
    const savedCopy = await storage.port.readFile(directory, copyPath)
    assert.deepEqual(await savedCopy.bytes(), await original.bytes())

    const save = { storage: storage.port, directory, manifest, activeWorkspaceId, timestamp }
    await saveHydraulicProjectFolder({ ...save, workspaces })
    assert.equal(storage.writes.filter(path => path === copyPath).length, 1)
    const savedSession = await storage.port.readText(directory, sessionPath)
    const replacementWorkspaces = bindings({
      sessionState: {
        ...sessionState,
        hydraulicInputs: [{ ...sessionState.hydraulicInputs[0], geometryCopyId: replacementId }],
      },
      smsFiles: new Map([[replacementId, new File(['different binary contents'], filename)]]),
    })
    storage.port.writeFile = async () => { throw new Error('Disk write interrupted') }
    await assert.rejects(saveHydraulicProjectFolder({ ...save, workspaces: replacementWorkspaces }), /Could not save the local copy of EX-Geo.h5/)
    assert.equal(await storage.port.readText(directory, sessionPath), savedSession)
    assert.deepEqual(await (await storage.port.readFile(directory, copyPath)).bytes(), await original.bytes())
  })

  it('resets newly registered workspaces when opening an older project', async () => {
    const storage = memoryStorage()
    const created = await createHydraulicProjectFolder({
      storage: storage.port,
      parent: storage.root,
      projectName: 'Legacy Profile Project',
      workspaces: bindings().slice(0, 1),
      activeWorkspaceId: 'hydraulic-profiles-sections',
      timestamp: '2026-08-06T08:00:00.000Z',
    })
    let loadedReport: ReportAssemblyDocument | null = null
    const opened = await openHydraulicProjectFolder({
      storage: storage.port,
      directory: created.directory,
      workspaces: bindings({
        reportState: report('Unsaved Report'),
        hydrateReport: (state) => { loadedReport = state },
      }),
    })
    opened.hydrations.forEach((item) => item.apply())

    assert.equal(loadedReport?.title, 'Hydraulic Figure Report')
    assert.deepEqual(loadedReport?.groups, [])
  })
})
