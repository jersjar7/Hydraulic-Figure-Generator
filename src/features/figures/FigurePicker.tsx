import { useHydraulicProjectWorkspace } from '../project-workspace/useHydraulicProjectWorkspace'
import {
  FIGURE_WORKSPACES,
} from './workspaceRegistry'
import type { AppWorkspaceId } from '../project-workspace/hydraulicProjectWorkspaceContext'

export function FigurePicker() {
  const { activeFigureId, setActiveFigureId } =
    useHydraulicProjectWorkspace()
  const options = FIGURE_WORKSPACES.map((workspace) => ({
      id: workspace.id,
      label: workspace.figure.label,
    })).sort((left, right) => left.label.localeCompare(right.label))
  return (
    <label className="figure-picker">
      <span className="visually-hidden">Workspace</span>
      <select
        aria-label="Workspace"
        value={activeFigureId}
        onChange={(event) => {
          const workspaceId = event.currentTarget.value
          if (workspaceId) setActiveFigureId(workspaceId as AppWorkspaceId)
        }}
      >
        <option value="" disabled>Choose a workspace…</option>
        {options.map((option) => (
          <option value={option.id} key={option.id}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  )
}
