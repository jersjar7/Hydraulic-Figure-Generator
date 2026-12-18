import { useEffect, useRef, useState } from 'react'
import '../../App.css'
import { FigureWorkspaceScaffold } from '../../components/editor/FigureWorkspaceScaffold'
import type { MapAnnotation, MapElementBounds, PlanViewResultScene, PlanViewResultSettings } from '../../core/types'
import { PlanViewProductionNavigation } from './PlanViewProductionNavigation'
import { PlanViewBatchNavigation } from './PlanViewBatchNavigation'
import { usePlanViewBatchPreview } from './usePlanViewBatchPreview'
import { AnnotationCanvasToolbar } from '../annotations/components/AnnotationCanvasToolbar'
import { useFittedCanvasAspect } from '../figures/useFittedCanvasAspect'
import { useMapElementController } from '../figures/useMapElementController'
import { useHydraulicProjectWorkspace } from '../project-workspace/useHydraulicProjectWorkspace'
import type { PlanViewResultSettingsSectionKey } from './planViewResultDefinition'
import { planViewResultFigure } from './planViewResultFigure'
import { usePlanViewSiteSettings } from './usePlanViewSiteSettings'
import { planViewInspectorTabs, type PlanViewFigureSetSettingsSectionKey } from './planViewFigureSetDefinition'
import type { PlanViewFigureDocumentSettingsSectionKey } from './planViewFigureDocumentDefinition'
import { usePlanViewResultRendering } from './usePlanViewResultRendering'
import { usePlanViewFigureSet } from './usePlanViewFigureSet'
import { usePlanViewFigureDocument } from './usePlanViewFigureDocument'
import { PlanViewWorkspaceFooter } from './PlanViewWorkspaceFooter'
import { PlanViewWorkspaceMap } from './PlanViewWorkspaceMap'
import { usePlanViewStationing } from './usePlanViewStationing'
import { useCenterlineStationingSource } from '../stationing/useCenterlineStationingSource'
import { usePlanViewResultSelection } from './usePlanViewResultSelection'
import { usePlanViewAnnotations } from './usePlanViewAnnotations'
import { usePlanViewMapInteractions } from './usePlanViewMapInteractions'
import { usePlanViewWorkspaceUi } from './usePlanViewWorkspaceUi'
import { planViewWorkspaceHeading } from './planViewWorkspaceUi'
import { usePlanViewSingleFigure } from './usePlanViewSingleFigure'
import { usePlanViewWorkspaceLifecycle } from './usePlanViewWorkspaceLifecycle'
import { createPlanViewWorkspaceOutputController } from './planViewWorkspaceOutputController'
import { usePlanViewBatchProduction } from './usePlanViewBatchProduction'
import { withPlanViewSiteLayout, type PlanViewParameterStyleRegistry } from './planViewParameterStyles'
import { buildPlanViewOverlayCallouts } from './planViewOverlayCallouts'
import { PlanViewProjectWorkflowPanel } from './PlanViewProjectWorkflowPanel'
import { PlanViewEditorInspector } from './PlanViewEditorInspector'
import { PlanViewGuidedNavigation } from './PlanViewGuidedNavigation'
import { PlanViewSetupGuide } from './PlanViewSetupGuide'
import { planViewSourceKey } from './planViewSourceKey'
import { PlanViewTimestepControl } from './PlanViewTimestepControl'
import { PlanViewBatchThumbnails } from './PlanViewBatchThumbnails'
import { ReportFigureExportActions } from '../project-workspace/ReportFigureExportActions'
import { useReportFigureSave } from '../project-workspace/useReportFigureSave'
type WorkspaceSettingsSectionKey =
  | PlanViewResultSettingsSectionKey
  | PlanViewFigureSetSettingsSectionKey
  | PlanViewFigureDocumentSettingsSectionKey
export function PlanViewResultWorkspace() {
  const { projectSession, projectDocument, reportAssembly, projectCommands, reportFigureEditTargets } = useHydraulicProjectWorkspace()
  const { engine, scenarios, baselineId, runByScenario } = projectSession
  const { overlays } = projectDocument
  const runIndex = runByScenario[baselineId] ?? 0
  const [singleSettings, setSingleSettings] = usePlanViewSiteSettings(engine, scenarios)
  const [siteAnnotations, setSiteAnnotations] = useState<MapAnnotation[]>([])
  const [parameterStyles, setParameterStyles] = useState<PlanViewParameterStyleRegistry>({})
  const [scene, setScene] = useState<PlanViewResultScene | null>(null)
  const [reviewedSource, setReviewedSource] = useState<string>()
  const ui = usePlanViewWorkspaceUi()
  const {
    notices, busy, leftOpen, leftCollapsed, rightOpen,
    activeSection, activeElement, batchPanel, setBatchPanel,
    setBusy, setLeftOpen, setLeftCollapsed, setRightOpen,
    setProductionMode, setActiveSection, setActiveElement, appendNotices,
  } = ui
  const linkedFigure = reportFigureEditTargets[planViewResultFigure.id]
  const productionMode = linkedFigure ? 'figure' : ui.productionMode
  const inBatch = productionMode === 'set'
  const figureSet = usePlanViewFigureSet({
    engine, scenarios, baselineId, overlays, baseSettings: singleSettings, parameterStyles, appendNotices,
    missingInputs: projectSession.missingInputReferences, siteAnnotations,
  })
  const updateSite = (next: PlanViewResultSettings) => setSingleSettings((current) => withPlanViewSiteLayout(current, next))
  const batch = usePlanViewBatchPreview(engine, scenarios, figureSet, inBatch, updateSite)
  const settings = batch.item?.settings ?? singleSettings
  const setSettings = batch.item ? batch.updateSettings : setSingleSettings
  const editorScenarioId = batch.item?.selection.scenarioId ?? baselineId
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const canvasFrameRef = useRef<HTMLDivElement>(null)
  const elementBoundsRef = useRef<MapElementBounds[]>([])
  const stationingSource = useCenterlineStationingSource()
  const { markStale } = figureSet
  useEffect(() => { markStale() }, [markStale, overlays, singleSettings, siteAnnotations, stationingSource.state])
  const displaySize = useFittedCanvasAspect(
    canvasFrameRef,
    settings.orientation === 'landscape' ? 1650 / 1275 : 1275 / 1650,
    16,
    productionMode !== 'document',
  )
  const { resultOptions, selectedResult, ready, waitingForDatasets } = usePlanViewResultSelection({
    engine, scenarioId: baselineId, runIndex, scenarioRevision: scenarios, settings: singleSettings,
    hasMissingDatasets: projectSession.missingInputReferences.some((source) => source.scenarioKey === baselineId && source.datasetFileName),
    parameterStyles,
    setSettings: setSingleSettings,
  })
  const scenarioLabel = engine.condition(baselineId)?.label ?? 'Scenario'
  const currentScene = scene?.condition.key === baselineId &&
    scene.result.paramName === singleSettings.resultParameter &&
    (scene.selection === null || scene.selection.index === runIndex &&
      (scene.selection.timestep ?? 'final') === (singleSettings.timestep ?? 'final')) ? scene : null
  const sourceKey = currentScene ? planViewSourceKey(currentScene) : undefined
  const reviewed = Boolean(sourceKey && reviewedSource)
  const activeStep = ui.guideStep === 'inputs'
    ? 'inputs'
    : !reviewed && ui.guideStep !== 'review' ? 'review' : ui.guideStep
  const figureTools = inBatch ? Boolean(batch.scene) : reviewed && (activeStep === 'figure' || activeStep === 'export')
  const renderScene = inBatch && batch.item ? batch.scene : currentScene
  const hasScenarios = scenarios.length > 0
  const reviewing = productionMode === 'figure' && activeStep === 'review' && Boolean(currentScene)
  const elements = useMapElementController(
    settings,
    setSettings,
    ui.elementSelected ? activeElement : null,
    figureTools && productionMode !== 'document' && activeSection === 'elements',
  )
  const { clearHistory } = elements
  useEffect(() => { clearHistory() }, [batch.item?.id, clearHistory])
  const stationing = usePlanViewStationing({
    engine,
    scenarioId: editorScenarioId,
    overlays,
    settings,
    setSettings,
    sourceController: stationingSource,
  })
  const mapBounds = settings.siteBounds ?? engine.commonBounds()
  const annotations = usePlanViewAnnotations({
    bounds: mapBounds,
    settings,
    sceneReady: Boolean(renderScene),
    keyboardEnabled: figureTools && productionMode !== 'document' && activeSection === 'annotations',
    annotations: siteAnnotations, setAnnotations: setSiteAnnotations,
  })
  const openTool = (section: PlanViewResultSettingsSectionKey) => {
    setBatchPanel('figure')
    setActiveSection(section)
    setLeftOpen(false)
    setRightOpen(true)
  }
  const mapInteractions = usePlanViewMapInteractions({
    enabled: figureTools && productionMode !== 'document',
    bounds: mapBounds,
    settings,
    elementBoundsRef,
    elements,
    annotations,
    stationLayers: stationing.layers,
    setActiveCenterline: stationingSource.setActiveCenterline,
    selectStationLabel: stationing.panelProps.onSelectLabel,
    updateStationOverride: stationing.controller.updateLabelOverride,
    selectElement: setActiveElement,
    clearElementSelection: ui.clearElementSelection,
    openElements: () => openTool('elements'),
    openAnnotations: () => openTool('annotations'),
    openStationing: () => openTool('stationing'),
  })
  const figureDocument = usePlanViewFigureDocument({
    engine,
    overlays,
    stationingSource: stationing.source,
    figureSet,
    appendNotices,
  })
  const singleFigure = usePlanViewSingleFigure({
    engine,
    scenarioId: baselineId,
    runIndex,
    scenarioRevision: scenarios,
    ready,
    resultOptions,
    settings: singleSettings,
    setSettings: setSingleSettings,
    editorSettings: settings,
    setEditorSettings: setSettings,
    parameterStyles,
    setParameterStyles,
    setScene,
    figureSet,
    appendNotices,
  })
  usePlanViewResultRendering({
    canvasRef,
    elementBoundsRef,
    scene: renderScene,
    engine,
    settings,
    overlays,
    centerlineStationing: stationing.layers,
    annotations: annotations.annotations,
    selectedAnnotationId: annotations.selectedId,
    selectedElementKey: activeSection === 'elements' && ui.elementSelected ? activeElement : null,
    enabled: productionMode !== 'document',
    setBusy,
    appendNotices,
    interacting: mapInteractions.dragging,
  })
  const lifecycle = usePlanViewWorkspaceLifecycle({
    mode: productionMode === 'figure' ? 'figure' : 'set',
    projectSession,
    projectDocument,
    settings: singleSettings,
    reviewedSource,
    restoreSourceReview: (key, mode) => {
      setReviewedSource(key)
      if (key && (linkedFigure || mode === 'figure')) ui.openFigure()
      else if (mode === 'figure' || linkedFigure) ui.openInputs()
      else if (mode) setProductionMode(mode)
    },
    setSettings: setSingleSettings,
    parameterStyles,
    setParameterStyles,
    setScene,
    figureSet,
    figureDocument,
    stationingSource,
    stationing,
    annotations,
    elements,
    singleFigure,
    ui,
    elementBoundsRef,
    resetMapInteractions: mapInteractions.resetInteractions,
    appendNotices,
  })
  const batchReportExport = usePlanViewBatchProduction({
    projectSession,
    projectDocument,
    reportAssembly,
    figureSet,
    figureDocument,
    stationingSource,
    renderStationingSource: stationing.source,
    annotations,
    parameterStyles,
    appendNotices,
  })
  const batchItem = batch.item
  const output = createPlanViewWorkspaceOutputController({
    scene: figureTools && !busy ? renderScene : null,
    engine,
    settings,
    overlays,
    centerlineStationing: stationing.layers,
    annotations: annotations.annotations,
    captureDraft: batchItem ? () => batchReportExport.createDraft(batchItem) : lifecycle.draftRetention.capture,
    appendNotices,
  })
  const reportActions = useReportFigureSave({
    workspaceId: planViewResultFigure.id,
    canExport: productionMode !== 'document' && figureTools && Boolean(renderScene) && !busy,
    createFigure: output.createExportFigure,
  })
  const changeMode = (mode: typeof productionMode) => {
    mapInteractions.resetInteractions()
    if (mode === 'figure') {
      if (reviewed) ui.openFigure()
      else ui.openInputs()
    } else {
      setLeftOpen(false)
      setRightOpen(true)
      setProductionMode(mode)
    }
  }
  const confirmSource = () => {
    if (!sourceKey || busy) return
    setReviewedSource(sourceKey)
    ui.openFigure()
  }
  const editBatchPreview = (id?: string) => {
    if (id) batch.select(id)
    mapInteractions.resetInteractions()
    openTool('frame')
  }
  const inspector = planViewInspectorTabs(productionMode, batchPanel, activeSection, figureTools)
  const editorResults = batch.item ? engine.planViewResultOptions(editorScenarioId,
    batch.item.selection.kind === 'scalar' ? batch.item.selection.runIndex : 0) : resultOptions
  const showInlineReconnect = Boolean(renderScene) || productionMode === 'document'
  const inputMessage = notices.findLast((notice) => notice.level !== 'success')?.text
  const setup = <PlanViewSetupGuide busy={busy} inputMessage={inputMessage} overlayCount={overlays.length}
    onFiles={lifecycle.projectInputs.handleH5Files} onOverlayFiles={lifecycle.projectInputs.handleOverlayFiles} />
  const missingSources = projectSession.missingInputReferences
  const reconnect = missingSources.length > 0 ? <PlanViewSetupGuide busy={busy}
    onFiles={lifecycle.projectInputs.handleH5Files} inputMessage={inputMessage}
    missingSources={missingSources} compact={showInlineReconnect} /> : null
  const workflow = inBatch ? <PlanViewBatchNavigation items={figureSet.draftItems}
    selectedId={batch.item?.id} onSelect={(id) => editBatchPreview(id)} onEdit={() => editBatchPreview()} />
    : <PlanViewGuidedNavigation ui={ui} active={activeStep}
    mode={productionMode} canReview={Boolean(currentScene)} reviewed={reviewed}
    onGenerate={currentScene && !reviewed && activeStep === 'inputs' ? confirmSource : undefined}
    timestepControl={<PlanViewTimestepControl run={engine.runOptions(baselineId)[runIndex]?.run} settings={singleSettings} setSettings={setSingleSettings} />}
    onModeChange={changeMode} onDownload={figureTools && activeStep !== 'export' ? output.download : undefined} busy={busy} />
  return (
    <FigureWorkspaceScaffold<WorkspaceSettingsSectionKey>
      savedFigures={{ actions: reportActions, onPasteMarkup: figureTools && Boolean(renderScene) ? annotations.controller.addAnnotations : undefined,
        onReconnect: async (files) => { await lifecycle.projectInputs.handleH5Files(files) } }}
      {...planViewWorkspaceHeading(productionMode, planViewResultFigure.label,
        hasScenarios ? `${scenarioLabel} · ${selectedResult?.label ?? 'Select map content'}` : '',
        figureSet.draftCount, figureDocument.pages.length)}
      inputsCollapsed={leftCollapsed} leftPanelOpen={leftOpen} rightPanelOpen={rightOpen}
      busy={productionMode !== 'document' && hasScenarios && busy} notices={notices}
      showSettingsPanel={inBatch ? hasScenarios : productionMode === 'document' || figureTools || reviewing || Boolean(hasScenarios && linkedFigure)}
      settingsSections={inspector.sections} activeSettingsSection={inspector.active}
      onOpenLeftPanel={() => { setRightOpen(false); setLeftCollapsed(false); setLeftOpen(true) }}
      onOpenRightPanel={() => {
        setLeftOpen(false)
        if (!figureTools && productionMode === 'figure') ui.openReview()
        else setRightOpen(true)
      }}
      onCloseMobilePanels={() => { setLeftOpen(false); setRightOpen(false) }} onCloseSettingsPanel={() => setRightOpen(false)}
      onSettingsSectionChange={(section) => {
        if (section === 'figure-set') setBatchPanel('scope')
        else if (section === 'batch-review') setBatchPanel('review')
        else if (section !== 'figure-document') {
          setBatchPanel('figure')
          setActiveSection(section)
        }
      }}
      mapToolbarContent={!linkedFigure && (
        <PlanViewProductionNavigation value={productionMode} onChange={changeMode} />
      )}
      canvasTools={figureTools && productionMode !== 'document' ?
        <AnnotationCanvasToolbar {...annotations.controller} onOpenProperties={() => openTool('annotations')} />
        : null}
      onCanvasBackgroundClick={mapInteractions.clearSelection}
      workflowContent={workflow || (showInlineReconnect && reconnect) ? <div>{workflow}{showInlineReconnect && reconnect}</div> : null}
      settingsHeading={productionMode === 'figure'
        ? figureTools ? activeStep === 'export' ? 'Export current figure' : 'Figure settings' : 'Source review'
        : productionMode === 'set' ? 'Batch figures' : 'Quick Word Export'}
      projectPanel={hasScenarios && !reviewing ? <PlanViewProjectWorkflowPanel
          mobileOpen={leftOpen} collapsed={leftCollapsed} busy={busy}
          projectSession={projectSession} overlays={overlays}
          batchMode={inBatch}
          settings={settings} resultOptions={resultOptions} waitingForDatasets={waitingForDatasets}
          modelsNavigationRevision={ui.modelsNavigationRevision}
          projectInputs={lifecycle.projectInputs}
          onCollapse={() => setLeftCollapsed(true)}
          onExpand={() => setLeftCollapsed(false)}
          onMobileClose={() => setLeftOpen(false)}
          onResultParameterChange={singleFigure.changeResult}
          strokeRanges={renderScene ? { candidates: stationing.candidates, entries: stationingSource.state.centerlines,
            onChange: stationingSource.setStrokeRange, onOpenStationing: () => { if (!inBatch && !reviewed) confirmSource(); openTool('stationing') } } : undefined}
          onAddOverlayCallouts={renderScene ? (overlay) => {
            if (!inBatch && !reviewed) confirmSource()
            const created = buildPlanViewOverlayCallouts(overlay, siteAnnotations, annotations.annotationDefaults, mapBounds, settings)
            if (created.length) annotations.controller.addAnnotations(created, 'add shapefile callouts')
            annotations.controller.actions.choosePanelView('placed')
            openTool('annotations')
          } : undefined}
          onShowOverlaysChange={(visible) => singleFigure.updateSetting('showOverlays', visible)}
          onReset={() => projectCommands.confirmWorkspaceReset(lifecycle.resetProject)}
      /> : null}
      mapContent={<PlanViewWorkspaceMap
          mode={productionMode} scene={renderScene} waitingForDatasets={waitingForDatasets}
          missingGeometry={!engine.condition(editorScenarioId)?.geometryFileName} placeholder={reconnect ?? (batch.error ? (
            <p className="plan-view-preview-hint" role="alert">{batch.error}</p>
          ) : hasScenarios ? null : (
            setup
          ))}
          canvasRef={canvasRef} canvasFrameRef={canvasFrameRef} displaySize={displaySize}
          figureDocument={figureDocument}
          thumbnails={inBatch && <PlanViewBatchThumbnails items={figureSet.draftItems}
            runtime={figureSet.runtime} selectedId={batch.item?.id} onSelect={editBatchPreview} />}
          stationLabelDragging={mapInteractions.stationLabelDragging}
          elementDragging={mapInteractions.elementDragging}
          hoveredElement={mapInteractions.hoveredElement}
          annotationTool={annotations.tool}
          onPointerDown={mapInteractions.handlePointerDown}
          onPointerMove={mapInteractions.handlePointerMove}
          onPointerUp={mapInteractions.handlePointerUp}
          onPointerCancel={mapInteractions.handlePointerCancel}
          onPointerLeave={mapInteractions.handlePointerLeave}
      />}
      settingsContent={<PlanViewEditorInspector
        mode={productionMode} figureTools={figureTools} reviewOpen={activeStep === 'review'}
        scene={renderScene} busy={busy} onInputs={ui.openInputs} onConfirm={confirmSource}
        figure={{
          section: activeSection, settings, resultOptions: editorResults, velocityAvailable: Boolean(renderScene?.velocityVectors), batchMode: inBatch,
          activeElement, elements, stationing: stationing.panelProps, annotations: annotations.controller,
          onSettingsChange: singleFigure.updateSetting, onCartographyChange: singleFigure.updateCartography,
          onActiveElementChange: setActiveElement,
        }}
        batch={{ engine, scenarios, controller: figureSet }}
        batchPanel={batchPanel} onOpenBatchItem={(item) => editBatchPreview(item.id)}
        document={{ controller: figureDocument, onManageFigures: () => changeMode('set') }}
        output={output} exportActions={!inBatch && <ReportFigureExportActions actions={reportActions} />}
      />}
      settingsFooter={<PlanViewWorkspaceFooter
        mode={productionMode} figureSet={figureSet} figureDocument={figureDocument}
        onGenerateBatch={() => { setBatchPanel('review'); void figureSet.generate(stationing.source) }}
        batchExport={{
          includedCount: batchReportExport.includedCount, adding: batchReportExport.adding,
          progress: batchReportExport.progress,
          onAdd: () => void batchReportExport.addIncluded(),
          onCancel: batchReportExport.cancel,
          onQuickWord: () => changeMode('document'),
        }}
      />}
    />
  )
}
