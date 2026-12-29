import { ComparisonTimestepControls } from '../../components/project-data/ComparisonTimestepControls'
import { useCallback, useMemo, useRef, useState } from 'react'
import '../../App.css'
import { LayersWorkspace } from '../../components/project-data/LayersWorkspace'
import { FigureWorkspaceScaffold } from '../../components/editor/FigureWorkspaceScaffold'
import { CrossSectionMapViewPanel } from './CrossSectionMapViewPanel'
import { formatStation } from '../../core/centerlineStationing'
import type { ChartMarkup } from '../../core/chartMarkup'
import { withChartLegendPlacement } from '../../core/chartStyle'
import type { ChartPlotFrame } from '../chart-tools/chartCanvas'
import type { WseAssessmentLine } from '../../core/types'
import { useAssessmentWorkflow } from '../assessment-lines/useAssessmentWorkflow'
import { ChartViewPanel } from '../chart-tools/ChartViewPanel'
import { useChartMarkup } from '../chart-tools/useChartMarkup'
import { useHydraulicProjectWorkspace } from '../project-workspace/useHydraulicProjectWorkspace'
import { getComparisonSourceReview } from '../project-workspace/comparisonSourceReview'
import { HydraulicComparisonInputs, HydraulicComparisonReview } from '../project-workspace/components/HydraulicComparisonSetup'
import { useAssessmentMapLayers } from '../wse-difference/useAssessmentMapLayers'
import { type CrossSectionSettingsSectionKey } from './crossSectionDefinition'
import { crossSectionFigure } from './crossSectionFigure'
import { CrossSectionCanvas } from './CrossSectionCanvas'
import { CrossSectionGuide, type CrossSectionGuideStep } from './CrossSectionGuide'
import { CrossSectionMapTools } from './CrossSectionMapTools'
import { CrossSectionSettingsPanel } from './CrossSectionSettingsPanel'
import { createDefaultCrossSectionSettings } from './crossSectionSettings'
import { useCrossSectionGeneration } from './useCrossSectionGeneration'
import { useCrossSectionRendering } from './useCrossSectionRendering'
import { useCrossSectionSelection } from './useCrossSectionSelection'
import { CROSS_SECTION_FIGURE_TOOLS, CROSS_SECTION_MAP_TOOLS } from './crossSectionSettingsSections'
import { CROSS_SECTION_FRAMES } from './crossSectionRenderer'
import { ReportFigureExportActions } from '../project-workspace/ReportFigureExportActions'
import { useReportFigureSave } from '../project-workspace/useReportFigureSave'
import { createDefaultCrossSectionMapSettings } from './crossSectionWorkspaceDefaults'
import { useCrossSectionWorkspaceUi } from './useCrossSectionWorkspaceUi'
import { useCrossSectionWorkspaceLifecycle } from './useCrossSectionWorkspaceLifecycle'
import { createCrossSectionWorkspaceOutputController } from './crossSectionWorkspaceOutputController'

export function CrossSectionWorkspace() {
  const { projectSession, projectDocument, projectCommands } = useHydraulicProjectWorkspace()
  const {
    engine,
    baselineId,
    comparisonId,
    assessmentId,
    runByScenario,
  } = projectSession
  const { overlays } = projectDocument
  const source = getComparisonSourceReview(projectSession)
  const [reviewedComparison, setReviewedComparison] = useState<string>()
  const [requestedStep, setRequestedStep] = useState<CrossSectionGuideStep | null>(null)
  const [uploadIssue, setUploadIssue] = useState('')
  const ready = Boolean(source.key && source.key === reviewedComparison)
  const [settings, setSettings] = useState(createDefaultCrossSectionSettings)
  const [chartMarkup, setChartMarkup] = useState<ChartMarkup>()
  const [previewZoom, setPreviewZoom] = useState(1)
  const [mapSettings, setMapSettings] = useState(createDefaultCrossSectionMapSettings)
  const [assessmentInterval, setAssessmentInterval] = useState(1)
  const [assessmentRunOverride, setAssessmentRunOverride] = useState<number | null>(null)
  const assessmentWorkflow = useAssessmentWorkflow(assessmentInterval)
  const assessmentState = assessmentWorkflow.state
  const ui = useCrossSectionWorkspaceUi()
  const {
    notices,
    busy,
    rightOpen,
    activeSection,
    setBusy,
    setRightOpen,
    setActiveSection,
    appendNotices,
  } = ui
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const legendBounds = useRef<ChartPlotFrame>(undefined)
  const baselineRun = runByScenario[baselineId] ?? 0
  const comparisonRun = runByScenario[comparisonId] ?? 0
  const assessmentRun = assessmentRunOverride !== null && engine.runOptions(assessmentId)[assessmentRunOverride]
    ? assessmentRunOverride : runByScenario[assessmentId] ?? 0
  const baselineLabel = engine.condition(baselineId)?.label ?? 'Baseline'
  const comparisonLabel = engine.condition(comparisonId)?.label ?? 'Comparison'
  const assessmentCondition = engine.condition(assessmentId)
  const assessmentLayers = useAssessmentMapLayers({
    modelWkt: assessmentCondition?.geometry?.wkt,
    overlays,
    state: assessmentState,
    stationing: mapSettings.centerlineStationing,
    selectedStationLabelId: null,
    setCenterline: assessmentWorkflow.setCenterline,
  })
  const assessmentOptions = useMemo(() => {
    if (!assessmentLayers.stationedAssessmentLines) {
      return assessmentState.collection.lines
    }
    return assessmentLayers.stationedAssessmentLines.items
      .filter((item) => item.status === 'included').map((item) => item.line)
  }, [
    assessmentLayers.stationedAssessmentLines,
    assessmentState.collection.lines,
  ])
  const labelForAssessmentLine = useCallback(
    (line: WseAssessmentLine) => {
      const stationed = assessmentLayers.stationedAssessmentLines?.items.find(
        (item) => item.line.id === line.id,
      )
      return stationed?.selectedIntersection
        ? `Section ${formatStation(stationed.selectedIntersection.stationFeet)}`
        : `${assessmentCondition?.label ?? 'Assessment'} WSE ${line.level.toFixed(2)} ft`
    },
    [assessmentCondition?.label, assessmentLayers.stationedAssessmentLines],
  )
  const selection = useCrossSectionSelection({
    engine,
    baselineId,
    mapReady: ready,
    mapSettings,
    assessmentLines: assessmentOptions,
    labelForAssessmentLine,
    onSectionNameChange: (sectionName) =>
      setSettings((current) => ({ ...current, sectionName })),
  })
  const { selectedLine, selectedAssessmentLineId, drawingStart, drawing } = selection
  const generation = useCrossSectionGeneration({
    engine,
    baselineId,
    baselineRun,
    comparisonId,
    comparisonRun,
    assessmentId,
    assessmentRun,
    assessmentInterval,
    ready,
    selectedLine,
    settings,
    assessmentWorkflow,
    setBusy,
    appendNotices,
  })
  const { mapScene, mapError, chartError } = generation
  const sampled = ready && generation.chartScene?.line === selectedLine ? generation.chartScene : null
  const chartScene = sampled?.samples.some(({ baselineGround }) => baselineGround != null)
    && sampled.samples.some(({ comparisonGround }) => comparisonGround != null) ? sampled : null
  const lineIssue = chartError || (sampled && !chartScene ? 'This line misses at least one mesh. Draw or adjust a line that crosses both models.' : '')
  const requested = requestedStep ?? (ready ? selectedLine ? 'figure' : 'section' : 'inputs')
  const step: CrossSectionGuideStep = !source.canReview ? 'inputs'
    : requested === 'inputs' || requested === 'review' ? requested
    : !ready ? 'review'
    : !selectedLine || lineIssue ? 'section' : requested
  const mapOpen = step === 'section'
  const plotOpen = step === 'figure' || step === 'export'
  const view = mapOpen ? 'map' : 'chart'
  const markup = useChartMarkup({
    enabled: plotOpen && Boolean(chartScene), keyboardEnabled: plotOpen && activeSection === 'annotations',
    frame: CROSS_SECTION_FRAMES[settings.orientation], figureKey: selectedLine?.id,
    markup: chartMarkup, setMarkup: setChartMarkup,
    onOpenProperties: () => { setActiveSection('annotations'); setRightOpen(true) },
    legend: {
      bounds: () => legendBounds.current, onSelect: () => { setActiveSection('display'); setRightOpen(true) },
      onChange: (placement) => setSettings((current) => ({
        ...current, legendPlacements: withChartLegendPlacement(current.legendPlacements, selectedLine?.id, placement),
      })),
    },
  })
  const { mapVisible, mapPainted, mapRenderError } = useCrossSectionRendering({
    canvasRef, legendBounds, legendPreview: markup.legendPreview,
    view,
    chartScene: plotOpen ? chartScene : null,
    mapScene: mapOpen ? mapScene : null,
    engine,
    mapSettings,
    settings,
    overlays,
    assessment: assessmentLayers.displayLayer,
    selectedLine,
    ...markup.renderDocument,
  })
  const lifecycle = useCrossSectionWorkspaceLifecycle({
    reviewedComparison: ready ? reviewedComparison : undefined,
    restoreReview: (key) => { setReviewedComparison(key); setRequestedStep(null) },
    invalidateReview: () => setReviewedComparison(undefined),
    projectSession,
    projectDocument,
    assessmentWorkflow,
    assessmentInterval,
    assessmentRunOverride,
    settings,
    mapSettings,
    chartMarkup,
    selectedLine,
    selectedAssessmentLineId,
    setAssessmentInterval,
    setAssessmentRunOverride,
    setSettings,
    setMapSettings,
    setChartMarkup,
    generation,
    selection,
    ui,
    appendNotices,
  })
  const output = createCrossSectionWorkspaceOutputController({
    scene: chartScene,
    settings,
    annotations: markup.annotations,
    baselineLabel,
    comparisonLabel,
    captureDraft: lifecycle.workspaceDraft.capture,
  })
  const reportActions = useReportFigureSave({
    workspaceId: crossSectionFigure.id, canExport: plotOpen && Boolean(chartScene) && !busy,
    createFigure: output.createExportFigure,
    onSuccess: (text) => appendNotices([{ level: 'success', text }]),
  })
  const openStep = (next: CrossSectionGuideStep) => {
    if ((next === 'review' && !source.canReview) || (next === 'section' && !ready)) return
    if ((next === 'figure' || next === 'export') && (!chartScene || drawing)) return
    if (next !== 'section') selection.cancelDrawing()
    setRequestedStep(next)
    setActiveSection(next === 'section' ? 'section' : next === 'export' ? 'export' : 'display')
    setRightOpen(next === 'export')
  }
  const onFiles = async (files: File[]) => {
    setUploadIssue('')
    const result = await lifecycle.projectInputs.handleH5Files(files)
    setUploadIssue(result.filter(({ level }) => level !== 'success').map(({ text }) => text).join(' '))
  }
  const availableTools = mapOpen ? CROSS_SECTION_MAP_TOOLS : CROSS_SECTION_FIGURE_TOOLS
  const panel = availableTools.some(({ key }) => key === activeSection) ? activeSection : mapOpen ? 'section' : 'display'
  const layers = <LayersWorkspace busy={busy} overlays={overlays} showOverlays={mapSettings.showOverlays}
    onOverlayFiles={lifecycle.projectInputs.handleOverlayFiles}
    onShowOverlaysChange={(showOverlays) => setMapSettings((current) => ({ ...current, showOverlays }))}
    onUpdateOverlay={lifecycle.projectInputs.updateOverlay} onRemoveOverlay={lifecycle.projectInputs.removeOverlay} />
  const changeTimesteps = (timesteps: typeof settings.timesteps) => {
    generation.invalidateFigures()
    setSettings((current) => ({ ...current, timesteps }))
  }
  return (
    <FigureWorkspaceScaffold<CrossSectionSettingsSectionKey>
      savedFigures={{ actions: reportActions, onPasteMarkup: plotOpen && chartScene ? markup.addAnnotations : undefined,
        onReconnect: onFiles }}
      figureLabel={crossSectionFigure.label}
      comparisonDescription={source.canReview ? `${comparisonLabel} vs ${baselineLabel}` : ''}
      inputsCollapsed={false}
      leftPanelOpen={false}
      rightPanelOpen={rightOpen}
      busy={busy}
      notices={notices}
      settingsSections={availableTools}
      activeSettingsSection={panel}
      canvasTools={markup.toolbar}
      onCanvasBackgroundClick={mapOpen || plotOpen ? () => {
        markup.clearSelection()
        if (assessmentState.selectedLineId) assessmentWorkflow.selectLine(null)
      } : undefined}
      showSettingsPanel={mapOpen || plotOpen}
      settingsHeading={mapOpen ? 'Line selection tools' : undefined}
      onOpenLeftPanel={() => openStep('inputs')}
      onOpenRightPanel={() => setRightOpen(true)}
      onCloseMobilePanels={() => setRightOpen(false)}
      onCloseSettingsPanel={() => setRightOpen(false)}
      onSettingsSectionChange={(section) => {
        setActiveSection(section)
        if (!mapOpen) setRequestedStep(section === 'export' ? 'export' : 'figure')
      }}
      projectPanel={null}
      workflowContent={<CrossSectionGuide step={step} canReview={source.canReview} sourcesReviewed={ready}
        canOpenChart={Boolean(chartScene)} mapReady={mapPainted} busy={busy} drawing={drawing}
        drawingStartSet={Boolean(drawingStart)} selectedLine={selectedLine} issue={selection.drawingIssue || (!drawing ? lineIssue : '')}
        onStep={openStep} onDraw={selection.startDrawing}
        onAssessment={() => { selection.cancelDrawing(); setActiveSection('assessment'); setRightOpen(true) }}
        onDownload={plotOpen && chartScene ? output.download : undefined}
        timestepControl={(mapOpen || plotOpen) && <ComparisonTimestepControls baseline={source.baseline} comparison={source.comparison}
          value={settings.timesteps} onChange={changeTimesteps} />} />}
      mapContent={step === 'inputs' ? (
        <HydraulicComparisonInputs variant="cross-section" session={projectSession} projectInputs={lifecycle.projectInputs}
          source={source} busy={busy} uploadIssue={uploadIssue} onFiles={onFiles} onReview={() => openStep('review')}
          onReset={() => projectCommands.confirmWorkspaceReset(() => { setUploadIssue(''); lifecycle.resetProject() })}
          optionalTools={layers} />
      ) : step === 'review' ? (
        <HydraulicComparisonReview variant="cross-section" session={projectSession} projectInputs={lifecycle.projectInputs}
          source={source} busy={busy} timesteps={settings.timesteps} onTimestepsChange={changeTimesteps} onInputs={() => openStep('inputs')}
          onConfirm={() => { if (source.key) { setReviewedComparison(source.key); setRequestedStep('section'); setActiveSection('section') } }} />
      ) : (
        <CrossSectionCanvas
          view={view}
          mapScene={mapVisible ? mapScene : null}
          chartScene={chartScene}
          drawing={drawing}
          mapError={mapError || mapRenderError}
          draggingEndpoint={selection.draggingEndpoint}
          orientation={mapOpen ? mapSettings.orientation : settings.orientation}
          previewZoom={previewZoom}
          canvasRef={canvasRef}
          {...(mapOpen ? {
            onPointerDown: mapPainted ? selection.handleCanvasPointerDown : undefined,
            onPointerMove: mapPainted ? selection.handleCanvasPointerMove : undefined,
            onPointerUp: selection.handleCanvasPointerUp, onPointerCancel: selection.handleCanvasPointerCancel,
          } : markup.canvas)}
        />
      )}
      settingsContent={panel === 'annotations' ? markup.panel : panel === 'view' ? mapOpen ? (
        <CrossSectionMapViewPanel settings={mapSettings} setSettings={setMapSettings} />
      ) : (
        <ChartViewPanel orientation={settings.orientation} zoom={previewZoom}
          onOrientationChange={(orientation) => setSettings((current) => ({ ...current, orientation }))}
          onZoomChange={setPreviewZoom} />
      ) : panel === 'layers' ? layers : panel === 'assessment' ? (
        <CrossSectionMapTools session={projectSession} workflow={assessmentWorkflow} layers={assessmentLayers}
          mapSettings={mapSettings} setMapSettings={setMapSettings} assessmentRun={assessmentRun}
          busy={busy} selectableLines={assessmentOptions}
          onScenarioChange={(id) => { setAssessmentRunOverride(null); lifecycle.projectInputs.changeScenarioRole('assessment', id) }}
          onRunChange={(index) => { setAssessmentRunOverride(index); assessmentWorkflow.clear(assessmentInterval) }}
          onIntervalChange={lifecycle.changeAssessmentInterval} onGenerate={generation.generateAssessmentLines}
          onClear={() => assessmentWorkflow.clear(assessmentInterval)}
          onChooseLine={(id) => { selection.chooseAssessmentLine(id); setActiveSection('section'); setRightOpen(false) }} />
      ) : (
        <CrossSectionSettingsPanel
          section={panel}
          settings={settings}
          assessmentLines={assessmentOptions}
          selectedAssessmentLineId={selectedAssessmentLineId}
          selectedLine={selectedLine}
          drawing={drawing}
          showLineActions={false}
          assessmentLabel={labelForAssessmentLine}
          sources={source}
          canDownload={Boolean(chartScene)}
          onSettingsChange={setSettings}
          onAssessmentLineChange={selection.chooseAssessmentLine}
          onStartDrawing={selection.startDrawing}
          onReverseLine={selection.reverseLine}
          onFlipViewSide={() => {
            setSettings((current) => ({
              ...current,
              downstreamSide:
                current.downstreamSide === 'right' ? 'left' : 'right',
            }))
          }}
          onClearLine={selection.clearSelectedLine}
          onShowMap={() => openStep('section')}
          exportActions={<ReportFigureExportActions actions={reportActions} />}
          onDownload={output.download}
        />
      )}
    />
  )
}
