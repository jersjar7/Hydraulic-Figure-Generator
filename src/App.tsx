import { Suspense } from 'react'
import './App.css'
import { EditorHeaderNavigationProvider } from './components/editor/EditorHeaderNavigation'
import { FigurePicker } from './features/figures/FigurePicker'
import { FIGURE_WORKSPACES } from './features/figures/workspaceRegistry'
import {
  HydraulicProjectWorkspaceProvider,
} from './features/project-workspace/HydraulicProjectWorkspaceProvider'
import { ProjectLifecycleGate } from './features/project-workspace/ProjectLifecycleGate'
import { useHydraulicProjectWorkspace } from './features/project-workspace/useHydraulicProjectWorkspace'
import { ProjectCommandBar } from './features/project-lifecycle/ProjectCommandBar'
import { INITIAL_EDITOR_WORKSPACE_ID } from './features/project-workspace/initialEditorWorkspace'

function ActiveWorkspace() {
  const { activeFigureId, figureRevision } = useHydraulicProjectWorkspace()
  const definition =
    FIGURE_WORKSPACES.find((workspace) => workspace.id === activeFigureId)
      ?? FIGURE_WORKSPACES.find((workspace) => workspace.id === INITIAL_EDITOR_WORKSPACE_ID)
      ?? FIGURE_WORKSPACES[0]
  const Workspace = definition.Workspace
  return (
    <Suspense
      fallback={
        <div className="workspace-loading" role="status">
          Loading figure workspace…
        </div>
      }
    >
      <Workspace key={figureRevision} />
    </Suspense>
  )
}

function ProjectApplication() {
  const { projectLifecycle } = useHydraulicProjectWorkspace()
  return (
    <EditorHeaderNavigationProvider
      workspacePicker={<FigurePicker />}
      actions={<ProjectCommandBar />}
    >
      <div className="project-editor-surface" inert={Boolean(projectLifecycle.dialog)}
        aria-hidden={projectLifecycle.dialog ? true : undefined}>
        <ActiveWorkspace key={projectLifecycle.hydrationRevision} />
      </div>
      <ProjectLifecycleGate />
    </EditorHeaderNavigationProvider>
  )
}

function App() {
  return (
    <HydraulicProjectWorkspaceProvider>
      <ProjectApplication />
    </HydraulicProjectWorkspaceProvider>
  )
}

export default App
