import { useState } from 'react'
import { Copy, Paintbrush, Layers, Redo2, Undo2, Trash2, CopyPlus } from 'lucide-react'
import type { AnnotationAppearance, AnnotationPanelActions, AnnotationPanelModel } from '../annotationEditorTypes'
import { MANUAL_ANNOTATION_TOOLS } from '../annotationTools'

type Props = {
  model: AnnotationPanelModel
  actions: AnnotationPanelActions
  onOpenProperties(): void
}
type Style = Omit<AnnotationAppearance, 'text'>

export function AnnotationCanvasToolbar({ model, actions, onOpenProperties }: Props) {
  const [copiedStyle, setCopiedStyle] = useState<Style | null>(null)
  const [message, setMessage] = useState('')
  const tools = model.tools ?? MANUAL_ANNOTATION_TOOLS
  const selection = model.selected
  const showLayers = () => {
    actions.choosePanelView('placed')
    onOpenProperties()
  }
  const copyStyle = () => {
    const { color, fillColor, lineWidth, fontSize, rotation, dashed, background } = model.editor
    setCopiedStyle({ color, fillColor, lineWidth, fontSize, rotation, dashed, background })
    setMessage('Style copied. Select another annotation to apply it.')
  }
  return (
    <div className="canvas-tools-dock">
      <div className="canvas-tools" role="toolbar" aria-label="Canvas markup tools">
        {tools.map((tool) => {
          const Icon = tool.icon
          return (
            <button key={tool.id} type="button" aria-label={`Canvas: ${tool.label}`}
              title={tool.label} aria-pressed={model.tool === tool.id}
              disabled={tool.requiresScene && !model.sceneReady}
              onClick={() => {
                actions.chooseTool(tool.id)
                onOpenProperties()
                if (tool.id === 'extrema') actions.addExtremaCallouts()
              }}>
              <Icon size={16} aria-hidden="true" />
              <span>{tool.id === 'leader' ? 'Callout' : tool.id === 'result' ? 'Result' : tool.id === 'extrema' ? 'Max/min' : tool.label}</span>
            </button>
          )
        })}
        <span className="canvas-tool-divider" />
        <button type="button" aria-label="Canvas: undo" title={model.undoLabel ? `Undo ${model.undoLabel}` : 'Nothing to undo'} disabled={!model.canUndo} onClick={actions.undo}><Undo2 size={16} /></button>
        <button type="button" aria-label="Canvas: redo" title={model.redoLabel ? `Redo ${model.redoLabel}` : 'Nothing to redo'} disabled={!model.canRedo} onClick={actions.redo}><Redo2 size={16} /></button>
        <button type="button" aria-label="Canvas: layers" title="Manage placed annotations" onClick={showLayers}><Layers size={16} /><span>Layers</span><small>{model.annotations.length}</small></button>
      </div>
      {selection ? (
        <div className="canvas-selection-tools" role="toolbar" aria-label="Selected annotation actions">
          <strong>{selection.kind === 'result' ? 'Result callout' : selection.kind}</strong>
          <button type="button" title="Copy appearance without changing text or result values" aria-label="Copy annotation style" onClick={copyStyle}><Copy size={14} /><span>Copy style</span></button>
          <button type="button" title="Apply copied appearance to selected annotation" aria-label="Paste annotation style" disabled={!copiedStyle} onClick={() => { if (copiedStyle) actions.pasteAppearance(copiedStyle); setMessage('Style applied. Use Undo to restore the previous style.') }}><Paintbrush size={14} /><span>Paste style</span></button>
          <button type="button" aria-label="Canvas: duplicate annotation" title="Duplicate annotation" onClick={actions.duplicateSelected}><CopyPlus size={14} /></button>
          <button type="button" aria-label="Canvas: delete annotation" title="Delete annotation" onClick={actions.deleteSelected}><Trash2 size={14} /></button>
        </div>
      ) : null}
      <span className="visually-hidden" role="status">{message}</span>
    </div>
  )
}
