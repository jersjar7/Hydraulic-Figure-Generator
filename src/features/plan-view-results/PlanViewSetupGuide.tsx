import { useRef } from 'react'
import { Upload } from 'lucide-react'
import { SmsInputGuide } from '../../components/SmsInputGuide'
import type { HydraulicInputReference } from '../project-lifecycle/workspaceSessionProjectFile'

type Props = {
  onFiles(files: File[]): void
  busy: boolean
  missingSources?: readonly HydraulicInputReference[]
  compact?: boolean
  inputMessage?: string
  overlayCount?: number
  onOverlayFiles?(files: File[]): void | Promise<void>
}

export function PlanViewSetupGuide({ onFiles, onOverlayFiles, busy, missingSources = [], compact, inputMessage, overlayCount }: Props) {
  const input = useRef<HTMLInputElement>(null)
  const overlayInput = useRef<HTMLInputElement>(null)
  const reconnecting = missingSources.length > 0
  const dropFiles = async (files: File[]) => {
    const archives = onOverlayFiles ? files.filter((file) => /\.zip$/i.test(file.name)) : []
    const hydraulic = files.filter((file) => !archives.includes(file))
    if (hydraulic.length) await onFiles(hydraulic)
    if (archives.length) await onOverlayFiles?.(archives)
  }
  const missingFiles = <ul className="plan-view-missing-sources">{missingSources.map((source) => (
    <li key={source.scenarioKey}>
      <strong>{source.scenarioLabel}</strong>
      <ul>{[source.geometryFileName, source.datasetFileName].filter(Boolean).map((name, index) => (
        <li key={index}>{name}</li>
      ))}</ul>
    </li>
  ))}</ul>
  return (
    <section className={compact ? 'plan-view-reconnect-inline' : 'plan-view-setup'}
      aria-label={reconnecting ? 'SMS files needed' : 'Plan-View setup'}
      onDragOver={(event) => { if (event.dataTransfer.types.includes('Files')) event.preventDefault() }}
      onDrop={(event) => {
        event.preventDefault()
        if (!busy && event.dataTransfer.files.length) void dropFiles([...event.dataTransfer.files])
      }}>
      {compact ? (
        <details><summary>SMS files needed</summary>{missingFiles}</details>
      ) : reconnecting ? (
        <>
          <h2>Resume your plan-view maps</h2>
          <p>Select the listed H5 files to restore your maps. Save the project to keep local copies.</p>
          {missingFiles}
        </>
      ) : (
        <>
          <h2>Create a plan-view map</h2>
          <p>Drop the SMS geometry H5 here. For hydraulic results, add its matching datasets H5 too.</p>
        </>
      )}
      <div className="plan-view-upload-actions" data-testid={reconnecting ? 'h5-reconnect-drop' : 'h5-file-drop'}>
        <button className="button primary" type="button" disabled={busy} onClick={() => input.current?.click()}>
          <Upload size={16} aria-hidden="true" />
          {busy ? 'Reading SMS files…' : reconnecting ? 'Reconnect SMS files' : 'Add SMS files'}
        </button>
        <input ref={input} type="file" accept=".h5" multiple hidden disabled={busy} onChange={(event) => {
          const files = Array.from(event.currentTarget.files ?? [])
          event.currentTarget.value = ''
          if (files.length) onFiles(files)
        }} />
        {onOverlayFiles &&
          <button className="button secondary" type="button" disabled={busy} onClick={() => overlayInput.current?.click()}>
            Add zipped shapefiles
          </button>}
      </div>
      {onOverlayFiles && <input ref={overlayInput} type="file" accept=".zip" multiple hidden disabled={busy} onChange={(event) => {
        const files = Array.from(event.currentTarget.files ?? [])
        event.currentTarget.value = ''
        if (files.length) void onOverlayFiles(files)
      }} />}
      {Boolean(overlayCount) && <p role="status">{overlayCount} overlay {overlayCount === 1 ? 'layer' : 'layers'} loaded.</p>}
      {inputMessage && !busy && <p className="plan-view-upload-message" role="alert">{inputMessage}</p>}
      {!reconnecting && <SmsInputGuide kind="model-h5" detailsOnly />}
    </section>
  )
}
