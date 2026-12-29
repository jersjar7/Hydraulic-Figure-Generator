import { ComparisonTimestepControls } from '../../components/project-data/ComparisonTimestepControls'
import { useRef, useState } from 'react'
import { AnnotationCanvasToolbar } from '../annotations/components/AnnotationCanvasToolbar'
import '../../App.css'
import { FigureWorkspaceScaffold } from '../../components/editor/FigureWorkspaceScaffold'
import { LayersWorkspace } from '../../components/project-data/LayersWorkspace'
import { useHydraulicProjectWorkspace } from '../project-workspace/useHydraulicProjectWorkspace'
import { wseDifferenceFigure } from './wseDifferenceFigure'
import type { WseDifferenceScene } from '../../core/types'
import type { SettingsSectionKey } from './workspaceConfiguration'
import { useFittedCanvasSize } from './useFittedCanvasSize'
import { useWseEditorUi } from './useWseEditorUi'
import { useWseMapRendering } from './useWseMapRendering'
import { useWseFigureDocument } from './useWseFigureDocument'
import { useWseAnnotationController } from './useWseAnnotationController'
import { useWseFigureElementController } from './useWseFigureElementController'
import { WSE_SETTINGS_SECTIONS } from './wseSettingsSections'
import { WseMapCanvas } from './components/WseMapCanvas'
import { WseSettingsContent } from './components/WseSettingsContent'
import { CalculationSettingsPanel } from './components/CalculationSettingsPanel'
import { useWseGenerationController } from './useWseGenerationController'
import { createWseScenarioContext } from './wseScenarioContext'
import { ReportFigureExportActions } from '../project-workspace/ReportFigureExportActions'
import { useReportFigureSave } from '../project-workspace/useReportFigureSave'
import { useWseWorkspaceLifecycle } from './useWseWorkspaceLifecycle'
import { createWseWorkspaceOutputController } from './wseWorkspaceOutputController'
import { useWseAssessmentComposition } from './useWseAssessmentComposition'
import { useWseWorkspaceMapInteractions } from './useWseWorkspaceMapInteractions'
import { ComparisonGuideNavigation, HydraulicComparisonInputs, HydraulicComparisonReview } from '../project-workspace/components/HydraulicComparisonSetup'
import { getComparisonSourceReview } from '../project-workspace/comparisonSourceReview'
import { useWseGuidedSetup, type WseGuideStep } from './useWseGuidedSetup'
const ACTIVE_FIGURE = wseDifferenceFigure
export function WseDifferenceWorkspace() {
  const {
    projectSession,
    projectDocument,
    projectCommands,
  } = useHydraulicProjectWorkspace()
  const source = getComparisonSourceReview(projectSession)
  const guide = useWseGuidedSetup(source)
  const figureOpen = guide.step === 'figure' || guide.step === 'export'
  const [uploadIssue, setUploadIssue] = useState('')
  const figureDocument = useWseFigureDocument()
  const editorUi = useWseEditorUi()
  const {
    settings,
    annotations,
    annotationDefaults,
    setSettings,
    updateSetting,
    updateCartography,
    setAnnotations,
    setAnnotationDefaults,
  } = figureDocument
  const { overlays } = projectDocument
  const {
    engine,
    baselineId: baselineScenarioId,
    comparisonId: comparisonScenarioId,
    assessmentId: assessmentScenarioId,
    baselineRun,
    comparisonRun,
    assessmentRun,
    assessmentCondition,
    baselineLabel,
    comparisonLabel,
    assessmentLabel,
  } = createWseScenarioContext(projectSession, settings)
  const {
    annotationTool,
    annotationPanelView,
    annotationPlacedView,
    annotationEditorView,
    selectedAnnotationId,
    annotationStart,
    annotationDragging,
    assessmentCalloutDragging,
    stationLabelDragging,
    notices,
    busy,
    rightOpen,
    activeSettingsSection,
    activeElement,
    selectedStationLabelId,
    hoveredElement,
    elementDragging,
    setAnnotationTool,
    setAnnotationPanelView,
    setAnnotationPlacedView,
    setAnnotationEditorView,
    setSelectedAnnotationId,
    setAnnotationStart,
    setBusy,
    setRightOpen,
    setActiveSettingsSection,
    setActiveElement,
    setSelectedStationLabelId,
    setHoveredElement,
    appendNotices,
  } = editorUi
  const [scene, setScene] = useState<WseDifferenceScene | null>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const canvasFrameRef = useRef<HTMLDivElement>(null)
  const canvasDisplaySize = useFittedCanvasSize(
    canvasFrameRef,
    settings.orientation,
    figureOpen,
  )
  const assessment = useWseAssessmentComposition({
    modelWkt: assessmentCondition?.geometry?.wkt,
    overlays,
    settings,
    selectedStationLabelId,
  })
  const {
    centerlineCandidates,
    selectedCenterline,
    centerlineStationTicks,
    centerlineStationLayer,
    activeCenterlineEntry,
    stationedAssessmentLines,
    exportLayer: assessmentExportLayer,
    displayLayer: assessmentDisplayLayer,
  } = assessment
  const figureElements = useWseFigureElementController({
    engine,
    settings,
    stationingLayer: centerlineStationLayer,
    selectedStationLabelId,
    selectedElement: editorUi.elementSelected ? activeElement : null,
    keyboardEnabled: activeSettingsSection === 'elements',
    setSettings,
    setSelectedStationLabelId,
  })
  const annotationController = useWseAnnotationController({
    scene,
    engine,
    settings,
    annotations,
    annotationDefaults,
    baselineLabel,
    comparisonLabel,
    panelView: annotationPanelView,
    placedView: annotationPlacedView,
    editorView: annotationEditorView,
    tool: annotationTool,
    drawing: Boolean(annotationStart),
    selectedId: selectedAnnotationId,
    keyboardEnabled: activeSettingsSection === 'annotations',
    setAnnotations,
    setAnnotationDefaults,
    setPanelView: setAnnotationPanelView,
    setPlacedView: setAnnotationPlacedView,
    setEditorView: setAnnotationEditorView,
    setTool: setAnnotationTool,
    setAnnotationStart,
    setSelectedId: setSelectedAnnotationId,
    appendNotices,
  })

  const generation = useWseGenerationController({
    engine,
    ready: guide.reviewed,
    baselineId: baselineScenarioId,
    baselineRun,
    comparisonId: comparisonScenarioId,
    comparisonRun,
    assessmentId: assessmentScenarioId,
    assessmentRun,
    assessmentLabel,
    settings,
    scene,
    setScene,
    setAssessmentCollection: assessment.workflow.setCollection,
    setBusy,
    appendNotices,
  })

  const { elementBoundsRef, paintedScene } = useWseMapRendering({
    canvasRef,
    scene: figureOpen ? scene : null,
    engine,
    settings,
    overlays,
    assessment: assessmentDisplayLayer,
    annotations,
    selectedAnnotationId,
    selectedElementKey:
      activeSettingsSection === 'elements' && editorUi.elementSelected ? activeElement : null,
    interacting:
      annotationDragging ||
      assessmentCalloutDragging ||
      stationLabelDragging ||
      elementDragging,
    setBusy,
    appendNotices,
  })

  const openAnnotations = () => { guide.open('figure'); setActiveSettingsSection('annotations'); setRightOpen(true) }
  const mapInteractions = useWseWorkspaceMapInteractions({
    scene,
    engine,
    settings,
    elementBoundsRef,
    editorUi,
    figureDocument,
    annotationController,
    figureElements,
    assessment,
    openAnnotations,
  })

  const lifecycle = useWseWorkspaceLifecycle({
    reviewedComparison: guide.reviewed ? guide.reviewedComparison : undefined,
    restoreReview: guide.restore,
    invalidateReview: guide.invalidate,
    projectSession,
    projectDocument,
    figureDocument,
    editorUi,
    assessmentWorkflow: assessment.workflow,
    stationingSource: assessment.stationingSource,
    figureElements,
    settings,
    setScene,
    elementBoundsRef,
    resetMapInteractions: mapInteractions.resetInteractions,
    appendNotices,
  })
  const output = createWseWorkspaceOutputController({
    scene,
    engine,
    settings,
    overlays,
    assessment: assessmentExportLayer,
    annotations,
    captureDraft: lifecycle.workspaceDraft.capture,
    setBusy,
    appendNotices,
  })
  const exportReady = Boolean(figureOpen && scene && paintedScene === scene && !busy)
  const reportActions = useReportFigureSave({
    workspaceId: ACTIVE_FIGURE.id, canExport: exportReady, createFigure: output.createExportFigure,
    onSuccess: (text) => appendNotices([{ level: 'success', text }]),
  })
  const openStep = (step: WseGuideStep) => {
    guide.open(step)
    if (step === 'export') setActiveSettingsSection('export')
    if (step === 'figure' && activeSettingsSection === 'export') setActiveSettingsSection('frame')
    setRightOpen(step === 'export')
  }
  const onFiles = async (files: File[]) => {
    setUploadIssue('')
    const results = await lifecycle.projectInputs.handleH5Files(files)
    const problems = results.filter(({ level }) => level === 'error' || level === 'warning')
    setUploadIssue(problems.map(({ text }) => text).join(' '))
  }
  const layers = <LayersWorkspace
    busy={busy} overlays={overlays} showOverlays={settings.showOverlays}
    onOverlayFiles={lifecycle.projectInputs.handleOverlayFiles}
    onShowOverlaysChange={(visible) => updateSetting('showOverlays', visible)}
    onUpdateOverlay={lifecycle.projectInputs.updateOverlay}
    onRemoveOverlay={lifecycle.projectInputs.removeOverlay}
  />

  const changeTimesteps = (timesteps: typeof settings.timesteps) => {
    setScene(null)
    updateSetting('timesteps', timesteps)
  }
  return (
    <FigureWorkspaceScaffold<SettingsSectionKey>
      savedFigures={{ actions: reportActions, onPasteMarkup: figureOpen && scene ? annotationController.addAnnotations : undefined,
        onReconnect: onFiles }}
      figureLabel={ACTIVE_FIGURE.label}
      comparisonDescription={source.canReview ? `${comparisonLabel} minus ${baselineLabel}` : ''}
      inputsCollapsed={false}
      leftPanelOpen={false}
      rightPanelOpen={rightOpen}
      busy={busy}
      notices={notices}
      settingsSections={WSE_SETTINGS_SECTIONS}
      activeSettingsSection={activeSettingsSection}
      showSettingsPanel={figureOpen}
      onOpenLeftPanel={() => openStep('inputs')}
      onOpenRightPanel={() => setRightOpen(true)}
      onCloseMobilePanels={() => setRightOpen(false)}
      onCloseSettingsPanel={() => setRightOpen(false)}
      onSettingsSectionChange={(section) => { guide.open(section === 'export' ? 'export' : 'figure'); setActiveSettingsSection(section) }}
      canvasTools={figureOpen && scene ? <AnnotationCanvasToolbar {...annotationController} onOpenProperties={openAnnotations} /> : undefined}
      onCanvasBackgroundClick={figureOpen && scene ? mapInteractions.clearSelection : undefined}
      projectPanel={null}
      workflowContent={<ComparisonGuideNavigation step={guide.step} steps={guide.steps} busy={busy} onStep={openStep}
        onDownload={exportReady ? output.downloadMap : undefined}
        timestepControl={figureOpen && <ComparisonTimestepControls baseline={source.baseline} comparison={source.comparison}
          value={settings.timesteps} onChange={changeTimesteps} />} />}
      mapContent={guide.step === 'inputs' ? (
        <HydraulicComparisonInputs session={projectSession} projectInputs={lifecycle.projectInputs} source={source}
          busy={busy} uploadIssue={uploadIssue} onFiles={onFiles} onReview={() => openStep('review')}
          onReset={() => projectCommands.confirmWorkspaceReset(() => { setUploadIssue(''); lifecycle.resetProject() })}
          optionalTools={<><CalculationSettingsPanel settings={settings} onSettingsChange={updateSetting}
            onDryDepthChange={lifecycle.changeDryDepth} />{layers}</>}
        />
      ) : guide.step === 'review' ? (
        <HydraulicComparisonReview session={projectSession} projectInputs={lifecycle.projectInputs} source={source} busy={busy}
          timesteps={settings.timesteps} onTimestepsChange={changeTimesteps}
          onInputs={() => openStep('inputs')}
          onConfirm={() => { guide.confirm(); setActiveSettingsSection('frame') }} />
      ) : (
        <WseMapCanvas
          scene={scene}
          buildError={generation.error}
          onReview={() => openStep('review')}
          canvasRef={canvasRef}
          canvasFrameRef={canvasFrameRef}
          displaySize={canvasDisplaySize}
          annotationTool={annotationTool}
          annotationDragging={annotationDragging}
          assessmentCalloutDragging={assessmentCalloutDragging}
          stationLabelDragging={stationLabelDragging}
          hoveredElement={hoveredElement}
          elementDragging={elementDragging}
          onPointerDown={mapInteractions.handlePointerDown}
          onPointerMove={mapInteractions.handlePointerMove}
          onPointerUp={mapInteractions.handlePointerUp}
          onPointerCancel={mapInteractions.handlePointerCancel}
          onPointerLeave={() => {
            if (!elementDragging) setHoveredElement(null)
          }}
        />
      )}
      settingsContent={
        <WseSettingsContent
          activeSection={activeSettingsSection}
          settings={settings}
          assessmentBusy={busy}
          assessmentScenarios={projectSession.scenarios}
          assessmentSourceId={assessmentScenarioId}
          assessmentRun={assessmentRun}
          assessmentRuns={engine.runOptions(assessmentScenarioId)}
          assessmentWorkflow={assessment.workflow}
          stationedAssessmentLines={stationedAssessmentLines}
          activeElement={activeElement}
          selectedStationLabelId={selectedStationLabelId}
          centerlineStationTicks={centerlineStationTicks}
          hasCenterline={Boolean(selectedCenterline)}
          centerlineCandidates={centerlineCandidates}
          centerlineId={assessment.stationingSource.state.activeCenterlineId}
          selectedCenterlineIds={assessment.stationingSource.state.centerlines.map(
            (entry) => entry.centerlineId,
          )}
          centerlineDirection={activeCenterlineEntry?.direction ?? 'a-to-b'}
          startStation={activeCenterlineEntry?.startStation ?? 0}
          sceneReady={exportReady}
          figureElements={figureElements}
          annotationController={annotationController}
          updateSettings={updateSetting}
          onCartographyChange={updateCartography}
          onActiveElementChange={setActiveElement}
          onStationLabelSelect={setSelectedStationLabelId}
          onCenterlineChange={
            lifecycle.stationingSourceActions.changeActiveCenterline
          }
          onCenterlineToggle={
            lifecycle.stationingSourceActions.toggleCenterline
          }
          onCenterlineDirectionChange={
            lifecycle.stationingSourceActions.changeDirection
          }
          onStartStationChange={
            lifecycle.stationingSourceActions.changeStartStation
          }
          onDryDepthChange={lifecycle.changeDryDepth}
          onAssessmentSourceChange={lifecycle.changeAssessmentSource}
          onAssessmentRunChange={lifecycle.changeAssessmentRun}
          onAssessmentIntervalChange={lifecycle.changeAssessmentInterval}
          onGenerateAssessmentLines={generation.generateAssessmentLines}
          onClearAssessmentLines={() =>
            assessment.workflow.clear(settings.assessmentLineInterval)
          }
          onAssessmentCenterlineChange={
            lifecycle.stationingSourceActions.selectCenterline
          }
          layers={layers}
          exportActions={<ReportFigureExportActions actions={reportActions} />}
          onDownload={output.downloadMap}
        />
      }
    />
  )
}
