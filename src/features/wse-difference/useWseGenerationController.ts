import type {
  Dispatch,
  SetStateAction,
} from 'react'
import { useEffect, useRef } from 'react'
import type { HydraulicEngine } from '../../core/hydraulicEngine'
import type {
  ConditionKey,
  FigureSettings,
  IngestNotice,
  WseAssessmentLineCollection,
  WseDifferenceScene,
} from '../../core/types'
import { generateWseAssessmentLines } from '../../application/hydraulics/generateWseAssessmentLines'
import { wseDifferenceFigure } from './wseDifferenceFigure'

type WseGenerationControllerOptions = {
  engine: HydraulicEngine
  ready: boolean
  baselineId: ConditionKey
  baselineRun: number
  comparisonId: ConditionKey
  comparisonRun: number
  assessmentId: ConditionKey
  assessmentRun: number
  assessmentLabel: string
  settings: FigureSettings
  scene: WseDifferenceScene | null
  setScene: Dispatch<SetStateAction<WseDifferenceScene | null>>
  setAssessmentCollection: (
    collection: WseAssessmentLineCollection,
  ) => void
  setBusy: (busy: boolean) => void
  appendNotices: (notices: IngestNotice[]) => void
}

export function useWseGenerationController({
  engine,
  ready,
  baselineId,
  baselineRun,
  comparisonId,
  comparisonRun,
  assessmentId,
  assessmentRun,
  assessmentLabel,
  settings,
  scene,
  setScene,
  setAssessmentCollection,
  setBusy,
  appendNotices,
}: WseGenerationControllerOptions) {
  const mapErrorRef = useRef('')

  useEffect(() => {
    setScene(null)
  }, [
    baselineId,
    baselineRun,
    comparisonId,
    comparisonRun,
    engine,
    setScene,
    settings.dryDepth,
  ])

  useEffect(() => {
    if (!ready) {
      setScene(null)
      mapErrorRef.current = ''
      return
    }
    if (scene) return

    const timeout = window.setTimeout(() => {
      try {
        setScene(wseDifferenceFigure.buildScene({
          engine,
          baselineId,
          baselineRun,
          comparisonId,
          comparisonRun,
          dryDepth: settings.dryDepth,
        }))
        mapErrorRef.current = ''
      } catch (error) {
        const text = error instanceof Error ? error.message : String(error)
        if (mapErrorRef.current !== text) {
          mapErrorRef.current = text
          appendNotices([{ level: 'error', text }])
        }
      }
    }, 75)

    return () => window.clearTimeout(timeout)
  }, [
    appendNotices,
    baselineId,
    baselineRun,
    comparisonId,
    comparisonRun,
    engine,
    ready,
    scene,
    setScene,
    settings.dryDepth,
  ])

  const generateAssessmentLines = () => {
    setBusy(true)
    try {
      const collection = generateWseAssessmentLines(engine, {
        scenarioId: assessmentId,
        run: assessmentRun,
        dryDepth: settings.dryDepth,
        interval: settings.assessmentLineInterval,
      })
      if (collection.lines.length === 0) {
        throw new Error(
          `No ${assessmentLabel} WSE assessment lines were found at this interval and dry-depth threshold.`,
        )
      }
      setAssessmentCollection(collection)
      appendNotices([
        {
          level: 'success',
          text: `Generated ${collection.lines.length.toLocaleString()} ${assessmentLabel} WSE assessment lines across ${collection.levelCount.toLocaleString()} elevation levels.`,
        },
      ])
      return collection
    } catch (error) {
      appendNotices([
        {
          level: 'error',
          text: error instanceof Error ? error.message : String(error),
        },
      ])
      return null
    } finally {
      setBusy(false)
    }
  }

  return { generateAssessmentLines }
}
