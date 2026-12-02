import { useRef, useState } from 'react'
import '../../App.css'
import { FigureWorkspaceScaffold } from '../../components/editor/FigureWorkspaceScaffold'
import type { MapElementBounds, PlanViewResultScene } from '../../core/types'
import { PlanViewProductionNavigation } from './PlanViewProductionNavigation'
import { AnnotationCanvasToolbar } from '../annotations/components/AnnotationCanvasToolbar'
import { useFittedCanvasAspect } from '../figures/useFittedCanvasAspect'
import { useMapElementController } from '../figures/useMapElementController'
import { useHydraulicProjectWorkspace } from '../project-workspace/useHydraulicProjectWorkspace'
import type { PlanViewResultSettingsSectionKey } from './planViewResultDefinition'
import { planViewResultFigure } from './planViewResultFigure'
import { createDefaultPlanViewResultSettings } from './planViewResultSettings'
import {
  PLAN_VIEW_FIGURE_SET_SETTINGS,
  type PlanViewFigureSetSettingsSectionKey,
} from './planViewFigureSetDefinition'
import {
  PLAN_VIEW_FIGURE_DOCUMENT_SETTINGS,
  type PlanViewFigureDocumentSettingsSectionKey,
} from './planViewFigureDocumentDefinition'
import { PLAN_VIEW_RESULT_WORKSPACE_SETTINGS } from './planViewResultSettingsSections'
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
import { usePlanViewSingleFigure } from './usePlanViewSingleFigure'
import { usePlanViewWorkspaceLifecycle } from './usePlanViewWorkspaceLifecycle'
import { createPlanViewWorkspaceOutputController } from './planViewWorkspaceOutputController'
import { usePlanViewBatchProduction } from './usePlanViewBatchProduction'
import type { PlanViewParameterStyleRegistry } from './planViewParameterStyles'
import { PlanViewProjectWorkflowPanel } from './PlanViewProjectWorkflowPanel'
import { PlanViewEditorInspector } from './PlanViewEditorInspector'
import { PlanViewGuidedNavigation } from './PlanViewGuidedNavigation'
import { PlanViewSetupGuide } from './PlanViewSetupGuide'
import { planViewSourceKey } from './PlanViewSourceReview'
import { ReportSourceEditBanner } from '../report-assembly/ReportSourceEditBanner'
import { ReportFigureExportActions } from '../project-workspace/ReportFigureExportActions'
import { useReportFigureSave } from '../project-workspace/useReportFigureSave'
type WorkspaceSettingsSectionKey =
  | PlanViewResultSettingsSectionKey
  | PlanViewFigureSetSettingsSectionKey
  | PlanViewFigureDocumentSettingsSectionKey
export function PlanViewResultWorkspace() {
  const {
    projectSession, projectDocument, reportAssembly, projectCommands,
    reportFigureEditTargets, completePlanFigureEdit,
  } = useHydraulicProjectWorkspace()
  const { engine, scenarios, baselineId, runByScenario } = projectSession
  const { overlays } = projectDocument
  const runIndex = runByScenario[baselineId] ?? 0
  const [settings, setSettings] = useState(createDefaultPlanViewResultSettings)
  const [parameterStyles, setParameterStyles] = useState<PlanViewParameterStyleRegistry>({})
  const [scene, setScene] = useState<PlanViewResultScene | null>(null)
  const [reviewedSource, setReviewedSource] = useState<string>()
  const batchCallerApproval = useRef<string | undefined>(undefined)
  const ui = usePlanViewWorkspaceUi()
  const {
    notices, busy, leftOpen, leftCollapsed, rightOpen,
    productionMode, activeSection, activeElement,
    setBusy, setLeftOpen, setLeftCollapsed, setRightOpen,
    setProductionMode, setActiveSection, setActiveElement, appendNotices,
  } = ui
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const canvasFrameRef = useRef<HTMLDivElement>(null)
  const elementBoundsRef = useRef<MapElementBounds[]>([])
  const stationingSource = useCenterlineStationingSource()
  const displaySize = useFittedCanvasAspect(
    canvasFrameRef,
    settings.orientation === 'landscape' ? 1650 / 1275 : 1275 / 1650,
    16,
    productionMode === 'figure',
  )
  const { resultOptions, selectedResult, ready, waitingForDatasets } = usePlanViewResultSelection({
    engine,
    scenarioId: baselineId,
    runIndex,
    scenarioRevision: scenarios, settings,
    hasMissingDatasets: projectSession.missingInputReferences.some((source) => source.scenarioKey === baselineId && source.datasetFileName),
    parameterStyles,
    setSettings,
  })
  const scenarioLabel = engine.condition(baselineId)?.label ?? 'Scenario'
  const currentScene = scene?.condition.key === baselineId &&
    scene.result.paramName === settings.resultParameter &&
    (scene.selection === null || scene.selection.index === runIndex) ? scene : null
  const sourceKey = currentScene ? planViewSourceKey(currentScene) : undefined
  const reviewed = Boolean(sourceKey && sourceKey === reviewedSource)
  const activeStep = ui.guideStep === 'inputs'
    ? 'inputs'
    : !reviewed && ui.guideStep !== 'review' ? 'review' : ui.guideStep
  const figureTools = reviewed && (activeStep === 'figure' || activeStep === 'export')
  const linkedFigure = reportFigureEditTargets[planViewResultFigure.id]
  const hasScenarios = scenarios.length > 0
  const reviewing = productionMode === 'figure' && activeStep === 'review' && Boolean(currentScene)
  const elements = useMapElementController(
    settings,
    setSettings,
    activeElement,
    productionMode === 'figure' && activeSection === 'elements',
  )
  const stationing = usePlanViewStationing({
    engine,
    scenarioId: baselineId,
    overlays,
    settings,
    setSettings,
    sourceController: stationingSource,
  })
  const mapBounds = engine.commonBounds([baselineId])
  const annotations = usePlanViewAnnotations({
    bounds: mapBounds,
    settings,
    sceneReady: Boolean(scene),
    keyboardEnabled:
      figureTools && productionMode === 'figure' && activeSection === 'annotations',
  })
  const mapInteractions = usePlanViewMapInteractions({
    enabled: figureTools && productionMode === 'figure',
    bounds: mapBounds,
    settings,
    activeSection,
    elementBoundsRef,
    elements,
    annotations,
    stationLayers: stationing.layers,
    setActiveCenterline: stationingSource.setActiveCenterline,
    selectStationLabel: stationing.panelProps.onSelectLabel,
    updateStationOverride: stationing.controller.updateLabelOverride,
    selectElement: setActiveElement,
    openElements: () => {
      setActiveSection('elements')
      setRightOpen(true)
    },
    openAnnotations: () => {
      setActiveSection('annotations')
      setRightOpen(true)
    },
    openStationing: () => {
      setActiveSection('stationing')
      setRightOpen(true)
    },
  })
  const figureSet = usePlanViewFigureSet({
    engine,
    scenarios,
    baselineId,
    overlays,
    stationingSource: stationing.source,
    baseSettings: settings,
    parameterStyles,
    appendNotices,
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
    settings,
    setSettings,
    parameterStyles,
    setParameterStyles,
    setScene,
    figureSet,
    changeRole: projectSession.changeRole,
    changeRun: projectSession.changeRun,
    clearElementHistory: elements.clearHistory,
    showFigure: () => {
      ui.openFigure()
      setActiveSection('frame')
    },
    appendNotices,
  })
  usePlanViewResultRendering({
    canvasRef,
    elementBoundsRef,
    scene,
    engine,
    settings,
    overlays,
    centerlineStationing: stationing.layers,
    annotations: annotations.annotations,
    selectedAnnotationId: annotations.selectedId,
    selectedElementKey:
      activeSection === 'elements' ? activeElement : null,
    enabled: productionMode === 'figure',
    setBusy,
    appendNotices,
    interacting: mapInteractions.dragging,
  })
  const lifecycle = usePlanViewWorkspaceLifecycle({
    projectSession,
    projectDocument,
    settings,
    reviewedSource,
    restoreSourceReview: (key) => {
      setReviewedSource(key)
      if (key) ui.openFigure()
    },
    setSettings,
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
  const output = createPlanViewWorkspaceOutputController({
    canvasRef,
    scene: figureTools && !busy ? currentScene : null,
    engine,
    settings,
    overlays,
    centerlineStationing: stationing.layers,
    annotations: annotations.annotations,
    captureDraft: lifecycle.draftRetention.capture,
    appendNotices,
  })
  const reportActions = useReportFigureSave({
    workspaceId: planViewResultFigure.id,
    canExport: productionMode === 'figure' && figureTools && Boolean(currentScene) && !busy,
    createFigure: output.createExportFigure,
    onSaved: (figure) => completePlanFigureEdit(figure.id),
  })
  const changeMode = (mode: typeof productionMode) => {
    mapInteractions.resetInteractions()
    if (productionMode === 'figure' && singleFigure.editingFigureSetItemId) {
      singleFigure.stopEditingFigureSetItem()
      setReviewedSource(batchCallerApproval.current)
    }
    if (mode === 'figure') ui.openFigure()
    else {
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
  return (
    <FigureWorkspaceScaffold<WorkspaceSettingsSectionKey>
      sourceEditBanner={reportActions.target && <ReportSourceEditBanner actions={reportActions} />}
      figureLabel={productionMode === 'figure' ? planViewResultFigure.label
        : productionMode === 'set' ? 'Batch Figures' : 'Quick Word Export'}
      comparisonDescription={productionMode === 'figure'
        ? hasScenarios ? `${scenarioLabel} · ${selectedResult?.label ?? 'Select map content'}` : ''
        : productionMode === 'set'
          ? `${figureSet.draftCount} figure${figureSet.draftCount === 1 ? '' : 's'} selected`
          : `${figureDocument.pages.length} page${figureDocument.pages.length === 1 ? '' : 's'} assembled`}
      inputsCollapsed={leftCollapsed} leftPanelOpen={leftOpen} rightPanelOpen={rightOpen}
      busy={productionMode === 'figure' && hasScenarios && busy} notices={notices}
      showSettingsPanel={productionMode !== 'figure' || figureTools || reviewing || Boolean(hasScenarios && linkedFigure)}
      settingsSections={productionMode === 'figure' ? figureTools ? PLAN_VIEW_RESULT_WORKSPACE_SETTINGS : []
        : productionMode === 'set' ? PLAN_VIEW_FIGURE_SET_SETTINGS : PLAN_VIEW_FIGURE_DOCUMENT_SETTINGS}
      activeSettingsSection={productionMode === 'figure' ? activeSection : productionMode === 'set' ? 'figure-set' : 'figure-document'}
      onOpenLeftPanel={() => { setRightOpen(false); setLeftCollapsed(false); setLeftOpen(true) }}
      onOpenRightPanel={() => {
        setLeftOpen(false)
        if (!figureTools && productionMode === 'figure') ui.openReview()
        else setRightOpen(true)
      }}
      onCloseMobilePanels={() => { setLeftOpen(false); setRightOpen(false) }} onCloseSettingsPanel={() => setRightOpen(false)}
      onSettingsSectionChange={(section) => { if (section !== 'figure-set' && section !== 'figure-document') setActiveSection(section) }}
      onZoomOut={() => singleFigure.updateSetting('zoom', Math.max(0.35, settings.zoom - 0.1))}
      onZoomIn={() => singleFigure.updateSetting('zoom', Math.min(4, settings.zoom + 0.1))}
      onFitFrame={elements.resetView}
      mapToolbarContent={(productionMode !== 'figure' || figureTools && !linkedFigure) && (
        <PlanViewProductionNavigation value={productionMode} onChange={changeMode} />
      )}
      showMapActions={figureTools && productionMode === 'figure'}
      canvasTools={figureTools && productionMode === 'figure' ?
        <AnnotationCanvasToolbar {...annotations.controller} onOpenProperties={() => {
          setLeftOpen(false)
          setActiveSection('annotations')
          setRightOpen(true)
        }} />
        : null}
      workflowContent={<PlanViewGuidedNavigation ui={ui} active={activeStep}
        mode={productionMode} canReview={Boolean(currentScene)} reviewed={reviewed}
        editingBatch={Boolean(singleFigure.editingFigureSetItemId)}
        onModeChange={changeMode} onDownload={figureTools ? output.download : undefined} busy={busy} />}
      settingsHeading={productionMode === 'figure'
        ? figureTools ? activeStep === 'export' ? 'Export current figure' : 'Figure settings' : 'Source review'
        : productionMode === 'set' ? 'Batch figures' : 'Quick Word Export'}
      projectPanel={hasScenarios && !reviewing ? <PlanViewProjectWorkflowPanel
          mobileOpen={leftOpen} collapsed={leftCollapsed} busy={busy}
          projectSession={projectSession} overlays={overlays}
          settings={settings} resultOptions={resultOptions} waitingForDatasets={waitingForDatasets}
          modelsNavigationRevision={ui.modelsNavigationRevision}
          projectInputs={lifecycle.projectInputs}
          onCollapse={() => setLeftCollapsed(true)}
          onExpand={() => setLeftCollapsed(false)}
          onMobileClose={() => setLeftOpen(false)}
          onReviewSource={currentScene && !reviewed ? ui.openReview : undefined}
          onResultParameterChange={(parameter) => {
            if (settings.resultParameter !== parameter) setReviewedSource(undefined)
            singleFigure.changeResult(parameter)
          }}
          onShowOverlaysChange={(visible) => singleFigure.updateSetting('showOverlays', visible)}
          onReset={() => projectCommands.confirmWorkspaceReset(lifecycle.resetProject)}
      /> : null}
      mapContent={<PlanViewWorkspaceMap
          mode={productionMode} scene={currentScene} hasScenarios={hasScenarios} waitingForDatasets={waitingForDatasets}
          missingGeometry={!engine.condition(baselineId)?.geometryFileName} placeholder={hasScenarios ? null : (
            <PlanViewSetupGuide busy={busy} onFiles={(files) => { ui.openInputs(); void lifecycle.projectInputs.handleH5Files(files) }}
              missingSources={projectSession.missingInputReferences}
              inputMessage={notices.findLast((notice) => notice.level !== 'success')?.text}
            />
          )}
          canvasRef={canvasRef} canvasFrameRef={canvasFrameRef} displaySize={displaySize}
          figureSet={figureSet} figureDocument={figureDocument}
          onOpenFigure={(item) => {
            batchCallerApproval.current = reviewedSource
            try {
              singleFigure.openFigureSetItem(item)
            } catch (error) {
              appendNotices([{ level: 'error', text: error instanceof Error ? error.message : String(error) }])
            }
          }}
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
        scene={currentScene} busy={busy} onInputs={ui.openInputs} onConfirm={confirmSource}
        figure={{
          section: activeSection, settings, resultOptions, velocityAvailable: Boolean(scene?.velocityVectors),
          activeElement, elements, stationing: stationing.panelProps, annotations: annotations.controller,
          onSettingsChange: singleFigure.updateSetting, onCartographyChange: singleFigure.updateCartography,
          onActiveElementChange: setActiveElement,
        }}
        batch={{ engine, scenarios, controller: figureSet }}
        document={{ controller: figureDocument, onManageFigures: () => changeMode('set') }}
        output={output} exportActions={<ReportFigureExportActions actions={reportActions} />}
      />}
      settingsFooter={<PlanViewWorkspaceFooter
        mode={productionMode} figureSet={figureSet} figureDocument={figureDocument}
        onReturnToFigure={figureTools && !linkedFigure && activeSection !== 'frame' ? () => {
          setActiveSection('frame')
          ui.openFigure()
          setRightOpen(false)
        } : undefined}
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
