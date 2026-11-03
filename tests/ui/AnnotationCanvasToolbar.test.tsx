import { useState } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { createDefaultFigureSettings } from '../../src/core/defaults'
import type { AnnotationDefaults, AnnotationTool, MapAnnotation, MapCoordinate } from '../../src/core/types'
import type { AnnotationEditorView, AnnotationPanelView, AnnotationPlacedView } from '../../src/features/annotations/annotationEditorTypes'
import { AnnotationCanvasToolbar } from '../../src/features/annotations/components/AnnotationCanvasToolbar'
import { useManualAnnotationController } from '../../src/features/annotations/useManualAnnotationController'

const first: MapAnnotation = {
  id: 'first', kind: 'text', points: [{ x: 20, y: 20 }], text: 'First label',
  color: '#ee2222', fillColor: '#ffffff', lineWidth: 3, fontSize: 22, rotation: 10,
  dashed: true, background: true,
}
const second: MapAnnotation = { ...first, id: 'second', kind: 'result', text: 'Depth 1.25 ft', color: '#112233', points: [{ x: 30, y: 30 }, { x: 60, y: 60 }] }

function Harness({ onOpen = vi.fn(), ready = true }) {
  const [annotations, setAnnotations] = useState([first, second])
  const [defaults, setDefaults] = useState<AnnotationDefaults>({ ...first, resultField: 'summary' })
  const [panelView, setPanelView] = useState<AnnotationPanelView>('placed')
  const [placedView, setPlacedView] = useState<AnnotationPlacedView>('detail')
  const [editorView, setEditorView] = useState<AnnotationEditorView>('content')
  const [tool, setTool] = useState<AnnotationTool>('select')
  const [selectedId, setSelectedId] = useState<string | null>('first')
  const [start, setStart] = useState<MapCoordinate | null>(null)
  const controller = useManualAnnotationController({
    bounds: { x0: 0, y0: 0, x1: 100, y1: 100 }, settings: createDefaultFigureSettings(),
    sceneReady: ready, annotations, annotationDefaults: defaults, panelView, placedView, editorView,
    tool, drawing: Boolean(start), selectedId, setAnnotations, setAnnotationDefaults: setDefaults,
    setPanelView, setPlacedView, setEditorView, setTool, setAnnotationStart: setStart, setSelectedId,
  })
  return <>
    <AnnotationCanvasToolbar {...controller} onOpenProperties={onOpen} />
    <button onClick={() => controller.actions.selectPlaced(annotations[1])}>Select second label</button>
    <output data-testid="stored-annotations">{JSON.stringify(annotations)}</output>
  </>
}

describe('canvas annotation editing', () => {
  it('copies appearance across labels without changing results or anchors, and supports undo', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.click(screen.getByRole('button', { name: 'Copy annotation style' }))
    await user.click(screen.getByRole('button', { name: 'Select second label' }))
    await user.click(screen.getByRole('button', { name: 'Paste annotation style' }))
    const stored = () => JSON.parse(screen.getByTestId('stored-annotations').textContent!) as MapAnnotation[]
    expect(stored()[1]).toEqual({ ...second, color: first.color })
    expect(stored()[0]).toEqual(first)
    await user.click(screen.getByRole('button', { name: 'Canvas: undo' }))
    expect(stored()[1]).toEqual(second)
    await user.click(screen.getByRole('button', { name: 'Canvas: redo' }))
    expect(stored()[1].color).toEqual(first.color)
  })

  it('opens properties for drawing tools and layers, and blocks tools before model loading', async () => {
    const user = userEvent.setup()
    const onOpen = vi.fn()
    const { unmount } = render(<Harness onOpen={onOpen} />)
    await user.click(screen.getByRole('button', { name: 'Canvas: Text' }))
    expect(screen.getByRole('button', { name: 'Canvas: Text' })).toHaveAttribute('aria-pressed', 'true')
    await user.click(screen.getByRole('button', { name: 'Canvas: layers' }))
    expect(onOpen).toHaveBeenCalledTimes(2)
    unmount()
    render(<Harness ready={false} />)
    expect(screen.getByRole('button', { name: 'Canvas: Text' })).toBeDisabled()
  })
})
