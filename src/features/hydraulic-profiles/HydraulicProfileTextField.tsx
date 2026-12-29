import { useId, useState, type ReactNode } from 'react'
import { FileDrop } from '../../components/FileDrop'
import { SmsInputGuide, type SmsInputKind } from '../../components/SmsInputGuide'

type Props = {
  label: string
  inputKind: SmsInputKind
  value: string
  dropTitle: string
  dropTestId: string
  status: ReactNode
  guidance?: ReactNode
  issue: string | null
  onChange(value: string): void
}

export function HydraulicProfileTextField({
  label,
  inputKind,
  value,
  dropTitle,
  dropTestId,
  status,
  guidance,
  issue,
  onChange,
}: Props) {
  const [error, setError] = useState<string | null>(null)
  const fieldId = useId()

  const importFile = async (files: File[]) => {
    const file = files[0]
    if (!file) return
    try {
      onChange(await file.text())
      setError(null)
    } catch {
      setError(`Could not read ${file.name}.`)
    }
  }

  return (
    <div className="profile-input-stack profile-text-input">
      <label className="profile-source-label" htmlFor={fieldId}>{label}</label>
      {guidance && <div className="profile-station-guidance" id={`${fieldId}-guidance`} aria-live="polite">{guidance}</div>}
      <div className="profile-text-file-drop">
        <FileDrop
          accept=".txt,text/plain"
          multiple={false}
          title={dropTitle}
          description="or click to browse"
          testId={dropTestId}
          onFiles={(files) => { void importFile(files) }}
        />
      </div>
      {error ? <div className="profile-text-file-error" role="alert">{error}</div> : null}
      <textarea
        id={fieldId}
        aria-describedby={guidance ? `${fieldId}-guidance` : undefined}
        className="profile-paste"
        placeholder="Paste the copied SMS text here"
        spellCheck={false}
        value={value}
        onChange={(event) => onChange(event.currentTarget.value)}
      />
      {issue && value.trim() && <p className="field-help profile-source-issue" role="status">{issue}</p>}
      {status}
      <SmsInputGuide kind={inputKind} detailsOnly />
    </div>
  )
}
