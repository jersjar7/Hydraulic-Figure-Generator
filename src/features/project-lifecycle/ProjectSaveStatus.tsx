import { CircleCheck, CircleDotDashed } from 'lucide-react'

type Props = {
  projectName: string
  dirty: boolean
  saving?: boolean
  error?: string
  notice?: string
}

export function ProjectSaveStatus({
  projectName,
  dirty,
  saving,
  error = '',
  notice = '',
}: Props) {
  const label = error
    ? 'Project error'
    : saving ? 'Saving…' : dirty
      ? projectName ? 'Unsaved changes' : 'Unsaved work'
      : projectName ? 'Saved' : 'No project'
  return (
    <div
      className={`project-save-status${dirty ? ' is-dirty' : ''}${error ? ' has-error' : ''}`}
      title={error || notice || `${projectName || 'No project'} · ${label}`}
      aria-label={`${projectName || 'No project'}: ${label}`}
    >
      {dirty || saving || error
        ? <CircleDotDashed size={15} aria-hidden="true" />
        : <CircleCheck size={15} aria-hidden="true" />}
      <span className="project-save-name">{projectName || 'No project'}</span>
      <span className="project-save-label">{label}</span>
    </div>
  )
}
