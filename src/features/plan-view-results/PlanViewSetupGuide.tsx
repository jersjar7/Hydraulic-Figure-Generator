import { useRef } from 'react'
import { Upload } from 'lucide-react'
import { SmsInputGuide } from '../../components/SmsInputGuide'
import type { HydraulicInputReference } from '../project-lifecycle/workspaceSessionProjectFile'

type Props = {
  onFiles(files: File[]): void
  busy: boolean
  missingSources?: readonly HydraulicInputReference[]
  inputMessage?: string
  onCancelEdit?: () => void
}

export function PlanViewSetupGuide({ onFiles, busy, missingSources, inputMessage, onCancelEdit }: Props) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <section className="plan-view-setup" aria-labelledby="plan-view-setup-title">
      <h2 id="plan-view-setup-title">Create a plan-view map</h2>
      <p>Select the geometry H5. For hydraulic results, select its matching datasets H5 too.</p>
      {missingSources?.length ? (
        <details className="plan-view-missing-sources">
          <summary>Files needed to resume this project</summary>
          <ul>{missingSources.map((source) => (
            <li key={source.scenarioKey}>{source.scenarioLabel}: {
              [source.geometryFileName, source.datasetFileName].filter(Boolean).join(' + ') || 'Geometry and datasets H5'
            }</li>
          ))}</ul>
        </details>
      ) : null}
      <div className="plan-view-upload-actions" data-testid="h5-file-drop">
        <button className="button primary" type="button" disabled={busy} onClick={() => input.current?.click()}>
          <Upload size={16} aria-hidden="true" />
          {busy ? 'Reading SMS files…' : 'Add SMS files'}
        </button>
        <input ref={input} type="file" accept=".h5" multiple hidden disabled={busy} onChange={(event) => {
          const files = Array.from(event.currentTarget.files ?? [])
          event.currentTarget.value = ''
          if (files.length) onFiles(files)
        }} />
        {onCancelEdit && (
          <button className="button secondary" type="button" onClick={onCancelEdit}>Cancel edit &amp; return to saved figure</button>
        )}
      </div>
      {inputMessage && !busy && <p className="plan-view-upload-message" role="alert">{inputMessage}</p>}
      <SmsInputGuide kind="model-h5" detailsOnly />
    </section>
  )
}
