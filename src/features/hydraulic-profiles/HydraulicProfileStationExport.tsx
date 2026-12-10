import { FileOutput, Images } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { HydraulicProfileScene } from '../../core/types'

type Props = {
  scenes: readonly HydraulicProfileScene[]
  onAddAll(): void
  onDownload(ids: ReadonlySet<string>, signal: AbortSignal, onProgress: (completed: number) => void): Promise<void>
}

export function HydraulicProfileStationExport({ scenes, onAddAll, onDownload }: Props) {
  const [excluded, setExcluded] = useState<ReadonlySet<string>>(new Set())
  const [progress, setProgress] = useState<number>()
  const [message, setMessage] = useState('')
  const request = useRef<AbortController | null>(null)
  useEffect(() => () => { request.current?.abort() }, [])
  const included = new Set(scenes.map(({ section }) => section.id).filter((id) => !excluded.has(id)))
  const busy = progress !== undefined
  const download = async () => {
    if (request.current || !included.size) return
    const next = new AbortController()
    request.current = next
    setProgress(0)
    setMessage('')
    try {
      await onDownload(included, next.signal, setProgress)
      if (!next.signal.aborted) setMessage(`Exported ${included.size} ${included.size === 1 ? 'station' : 'stations'} to Word.`)
    } catch (error) {
      if (!next.signal.aborted) setMessage(`Word export failed. ${error instanceof Error ? error.message : String(error)}`)
    } finally {
      if (request.current === next) {
        request.current = null
        setProgress(undefined)
      }
    }
  }

  return (
    <>
      <details className="profile-export-stations">
        <summary>Choose stations for Word ({included.size} of {scenes.length})</summary>
        <fieldset disabled={busy}>
          <legend className="sr-only">Stations to include</legend>
          {scenes.map(({ section }) => <label key={section.id}>
            <input type="checkbox" checked={included.has(section.id)} onChange={(event) => {
              const checked = event.currentTarget.checked
              setExcluded((current) => {
                const next = new Set(current)
                if (checked) next.delete(section.id)
                else next.add(section.id)
                return next
              })
            }} />
            {section.station == null ? section.stationLabel : `Station ${section.stationLabel}`}
          </label>)}
        </fieldset>
      </details>
      <button className="button primary full" type="button" disabled={!included.size || busy} onClick={() => void download()}>
        <FileOutput size={17} aria-hidden="true" /> {busy ? `Exporting ${progress}/${included.size}` :
          included.size === scenes.length ? `Download all ${scenes.length} stations Word` : `Download selected stations Word (${included.size})`}
      </button>
      {busy && <button className="button secondary full" type="button" onClick={() => {
        request.current?.abort()
        setMessage('Word export canceled.')
      }}>Cancel Word export</button>}
      {message && <p className="field-help" role="status">{message}</p>}
      <button className="button secondary full" type="button" disabled={busy} onClick={onAddAll}>
        <Images size={17} aria-hidden="true" /> Add all {scenes.length} stations to Export Collection
      </button>
    </>
  )
}
