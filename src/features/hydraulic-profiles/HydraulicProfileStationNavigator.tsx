import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from 'lucide-react'
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { chartAnnotations, type ChartMarkup } from '../../core/chartMarkup'
import type { HydraulicProfileScene } from '../../core/types'
import { hydraulicProfileSectionAnnotationKey } from './hydraulicProfileAnnotationKey'
import { renderHydraulicProfileDocument } from './hydraulicProfileRenderer'
import type { HydraulicProfileFigureSettings } from './hydraulicProfileSettings'

type Props = {
  scenes: HydraulicProfileScene[]
  selectedSectionId: string
  settings: HydraulicProfileFigureSettings
  chartMarkup?: ChartMarkup
  collapsed: boolean
  onCollapseChange(value: boolean): void
  onSelect(sectionId: string): void
}

function StationThumbnail({ scene, settings, chartMarkup }: Pick<Props, 'settings' | 'chartMarkup'> & { scene: HydraulicProfileScene }) {
  const imageRef = useRef<HTMLCanvasElement>(null)
  const [visible, setVisible] = useState(false)
  const annotations = chartAnnotations(chartMarkup, hydraulicProfileSectionAnnotationKey(scene.section))
  useEffect(() => {
    const image = imageRef.current
    if (!image) return
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting))
    observer.observe(image)
    return () => observer.disconnect()
  }, [])
  useEffect(() => {
    const image = imageRef.current
    if (!image || !visible) return
    const frame = requestAnimationFrame(() => {
      const output = document.createElement('canvas')
      renderHydraulicProfileDocument(output, { scene, settings, annotations })
      image.width = 160
      image.height = Math.round(160 * output.height / output.width)
      image.getContext('2d')?.drawImage(output, 0, 0, image.width, image.height)
    })
    return () => cancelAnimationFrame(frame)
  }, [annotations, scene, settings, visible])
  return <canvas ref={imageRef} width={160} height={96} aria-hidden="true" />
}

export function HydraulicProfileStationNavigator({
  scenes,
  selectedSectionId,
  settings,
  chartMarkup,
  collapsed,
  onCollapseChange,
  onSelect,
}: Props) {
  const selectedIndex = Math.max(
    0,
    scenes.findIndex(({ section }) => section.id === selectedSectionId),
  )
  const selectOffset = (offset: number) => {
    const next = scenes[selectedIndex + offset]
    if (next) onSelect(next.section.id)
  }
  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const target = event.key === 'ArrowLeft' ? index - 1 : event.key === 'ArrowRight' ? index + 1
      : event.key === 'Home' ? 0 : event.key === 'End' ? scenes.length - 1 : null
    if (target === null || !scenes[target]) return
    event.preventDefault()
    onSelect(scenes[target].section.id)
    event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role=tab]')[target]?.focus()
  }

  return (
    <nav className={`profile-station-navigator${collapsed ? ' is-collapsed' : ''}`} aria-label="Generated cross sections">
      <button className="icon-button" type="button" title="Previous station" aria-label="Previous station" disabled={selectedIndex === 0} onClick={() => selectOffset(-1)}><ChevronLeft size={17} /></button>
      {!collapsed && <div className="profile-station-tabs" role="tablist" aria-label="Cross-section stations">
        {scenes.map((scene, index) => (
          <button
            className={index === selectedIndex ? 'active' : ''}
            type="button"
            role="tab"
            aria-label={scene.section.stationLabel}
            aria-selected={index === selectedIndex}
            tabIndex={index === selectedIndex ? 0 : -1}
            key={scene.section.id}
            onClick={() => onSelect(scene.section.id)}
            onKeyDown={(event) => onKeyDown(event, index)}
          >
            <StationThumbnail scene={scene} settings={settings} chartMarkup={chartMarkup} />
            <span>{scene.section.station != null ? 'Station ' : ''}{scene.section.stationLabel}{scene.conditionLabel ? ` · ${scene.conditionLabel}` : ''}</span>
          </button>
        ))}
      </div>}
      {collapsed && <span>{scenes[selectedIndex]?.section.stationLabel}</span>}
      <span className="profile-station-count">{selectedIndex + 1} of {scenes.length}</span>
      <button className="icon-button" type="button" title="Next station" aria-label="Next station" disabled={selectedIndex >= scenes.length - 1} onClick={() => selectOffset(1)}><ChevronRight size={17} /></button>
      <button className="icon-button" type="button" aria-label={collapsed ? 'Expand station thumbnails' : 'Collapse station thumbnails'}
        aria-expanded={!collapsed} onClick={() => onCollapseChange(!collapsed)}>
        {collapsed ? <ChevronUp size={17} /> : <ChevronDown size={17} />}
      </button>
    </nav>
  )
}
