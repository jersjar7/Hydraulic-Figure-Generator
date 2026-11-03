import { ArrowRight, FolderOpen, FolderPlus, X } from 'lucide-react'
import { useState } from 'react'
import type { ProjectLifecycleDialog } from './useHydraulicProjectLifecycle'
import { useProjectDialogFocus } from './useProjectDialogFocus'

type Props = {
  mode: ProjectLifecycleDialog
  supported: boolean
  busy: boolean
  error: string
  onNew(): void
  onCreate(projectName: string): Promise<boolean>
  onOpen(): Promise<boolean>
  onContinue(): void
  onBack(): void
}

export function ProjectStartDialog({
  mode,
  supported,
  busy,
  error,
  onNew,
  onCreate,
  onOpen,
  onContinue,
  onBack,
}: Props) {
  const [projectName, setProjectName] = useState('')
  const { dialogRef, onKeyDown } = useProjectDialogFocus(mode, busy, onContinue)
  if (!mode) return null

  return (
    <div className="project-start-backdrop" onClick={(event) => {
      if (event.target === event.currentTarget && !busy) onContinue()
    }}>
      <section
        className="project-start-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="project-start-title"
        aria-describedby="project-start-description"
        ref={dialogRef}
        onKeyDown={onKeyDown}
      >
        <header>
          <div>
            <span className="eyebrow">Local project</span>
            <h2 id="project-start-title">
              {mode === 'new' ? 'Create project' : 'Project setup'}
            </h2>
          </div>
          <button className="icon-button small" type="button" aria-label="Close project window"
            title="Return to canvas" disabled={busy} onClick={onContinue}><X size={16} aria-hidden="true" /></button>
        </header>

        {mode === 'welcome' ? (
          <>
            <p className="project-start-intro" id="project-start-description">
              Open a saved project, create a local project, or continue directly to the canvas.
            </p>
            <div className="project-start-actions">
              <button
                type="button"
                className="project-start-action"
                aria-label="New project"
                disabled={!supported || busy}
                onClick={() => {
                  setProjectName('')
                  onNew()
                }}
              >
                <FolderPlus size={18} aria-hidden="true" />
                <span>New project</span>
                <small>Create a named folder</small>
              </button>
              <button
                type="button"
                className="project-start-action"
                aria-label="Open project"
                disabled={!supported || busy}
                onClick={() => void onOpen()}
              >
                <FolderOpen size={18} aria-hidden="true" />
                <span>Open project</span>
                <small>Resume saved work</small>
              </button>
            </div>
          </>
        ) : (
          <form
            className="project-create-form"
            onSubmit={(event) => {
              event.preventDefault()
              void onCreate(projectName)
            }}
          >
            <p className="project-start-intro" id="project-start-description">Choose a project name and the parent folder where it will be saved.</p>
            <label>
              <span>Project name</span>
              <input
                autoFocus
                value={projectName}
                disabled={busy}
                onChange={(event) => setProjectName(event.currentTarget.value)}
              />
            </label>
            <div className="project-dialog-buttons">
              <button type="button" className="button secondary" disabled={busy} onClick={onBack}>
                Back
              </button>
              <button type="submit" className="button primary" disabled={busy || !projectName.trim()}>
                <FolderPlus size={17} aria-hidden="true" />
                <span>{busy ? 'Creating…' : 'Choose location'}</span>
              </button>
            </div>
          </form>
        )}

        {!supported ? (
          <p className="project-dialog-message error">Folder projects are unavailable in this browser.</p>
        ) : null}
        {error ? <p className="project-dialog-message error" role="alert">{error}</p> : null}
        <button type="button" className={mode === 'welcome' ? 'button primary compact full project-continue-canvas' : 'project-continue-link'}
          aria-label="Continue without a project" disabled={busy} onClick={onContinue}>
          {mode === 'welcome' ? 'Continue to canvas' : 'Return to canvas'}
          <ArrowRight size={14} aria-hidden="true" />
        </button>
      </section>
    </div>
  )
}
