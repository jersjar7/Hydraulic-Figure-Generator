import { ArrowRight, FolderOpen, FolderPlus, X } from 'lucide-react'
import { useState } from 'react'
import type { ProjectLifecycleDialog } from './useHydraulicProjectLifecycle'
import { useProjectDialogFocus } from './useProjectDialogFocus'

type Props = {
  mode: ProjectLifecycleDialog
  supported: boolean
  busy: boolean
  error: string
  replacement?: 'new' | 'open' | null
  onSaveBeforeReplacement?(): Promise<void>
  onDiscardBeforeReplacement?(): void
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
  replacement,
  onSaveBeforeReplacement,
  onDiscardBeforeReplacement,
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
              {mode === 'new' ? 'Create project'
                : mode === 'first-save' ? 'Save current project'
                : mode === 'replace' ? 'Unsaved project changes'
                : mode === 'open' ? 'Open saved project'
                : 'Project setup'}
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
        ) : mode === 'replace' ? (
          <>
            <p className="project-start-intro" id="project-start-description">
              {replacement === 'open' ? 'Opening another project' : 'Creating a new project'} will replace the current work.
            </p>
            <div className="project-dialog-buttons">
              <button type="button" className="button secondary" disabled={busy} onClick={onContinue}>Cancel</button>
              <button type="button" className="button secondary" disabled={busy} onClick={onDiscardBeforeReplacement}>Discard changes</button>
              <button type="button" className="button primary" disabled={!supported || busy} onClick={() => void onSaveBeforeReplacement?.()}>Save changes</button>
            </div>
          </>
        ) : mode === 'open' ? (
          <>
            <p className="project-start-intro" id="project-start-description">Choose the folder of the project you want to open.</p>
            <button type="button" className="button primary" disabled={!supported || busy} onClick={() => void onOpen()}>Choose project folder</button>
          </>
        ) : (
          <form
            className="project-create-form"
            onSubmit={(event) => {
              event.preventDefault()
              void onCreate(projectName)
            }}
          >
            <p className="project-start-intro" id="project-start-description">
              {mode === 'first-save' ? 'Save your current figures and settings to a named folder.'
                : 'Choose a name and location for an empty project.'}
            </p>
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
              <button type="submit" className="button primary" disabled={!supported || busy || !projectName.trim()}>
                <FolderPlus size={17} aria-hidden="true" />
                <span>{busy ? 'Saving…' : 'Choose location'}</span>
              </button>
            </div>
          </form>
        )}

        {!supported ? (
          <p className="project-dialog-message error">Folder projects are unavailable in this browser.</p>
        ) : null}
        {error ? <p className="project-dialog-message error" role="alert">{error}</p> : null}
        {mode !== 'replace' && <button type="button" className={mode === 'welcome' ? 'button primary compact full project-continue-canvas' : 'project-continue-link'}
          aria-label="Continue without a project" disabled={busy} onClick={onContinue}>
          {mode === 'welcome' ? 'Continue to canvas' : 'Return to canvas'}
          <ArrowRight size={14} aria-hidden="true" />
        </button>}
      </section>
    </div>
  )
}
