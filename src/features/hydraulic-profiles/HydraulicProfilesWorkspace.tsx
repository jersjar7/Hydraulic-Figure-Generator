import { useMemo, useRef, useState } from 'react'
import '../../App.css'
import { FigureWorkspaceScaffold } from '../../components/editor/FigureWorkspaceScaffold'
import type { HydraulicProfileView } from '../../core/types'
import { useHydraulicProjectWorkspace } from '../project-workspace/useHydraulicProjectWorkspace'
import { useWorkspaceDraftRetention } from '../project-workspace/useWorkspaceDraftRetention'
import { HydraulicProfileCanvas } from './HydraulicProfileCanvas'
import type { HydraulicProfileSettingsSectionKey } from './hydraulicProfileDefinition'
import { hydraulicProfileFigure } from './hydraulicProfileFigure'
import { HydraulicProfileInputPanel } from './HydraulicProfileInputPanel'
import { HydraulicProfileSettingsPanel } from './HydraulicProfileSettingsPanel'
import { HYDRAULIC_PROFILE_WORKSPACE_SETTINGS } from './hydraulicProfileSettingsSections'
import { hydraulicProfileWorkspaceDraft } from './hydraulicProfileWorkspaceDraft'
import { createHydraulicProfileOutputController } from './hydraulicProfileOutputController'
import { ReportFigureExportActions } from '../project-workspace/ReportFigureExportActions'
import { useReportFigureSave } from '../project-workspace/useReportFigureSave'
import { ReportSourceEditBanner } from '../report-assembly/ReportSourceEditBanner'
import { useHydraulicProfileAnalysis } from './useHydraulicProfileAnalysis'
import { useHydraulicProfileGeneration } from './useHydraulicProfileGeneration'
import { useHydraulicProfileRendering } from './useHydraulicProfileRendering'
import { useHydraulicProfilesWorkspaceUi } from './useHydraulicProfilesWorkspaceUi'
import type { LongitudinalStationLabelBounds } from '../chart-tools/longitudinalStationLabels'
import { useLongitudinalStationLabelInteractions } from '../chart-tools/useLongitudinalStationLabelInteractions'
import { HydraulicProfileGuideNavigation, type ProfileGuideStep } from './HydraulicProfileGuideNavigation'
import { checkHydraulicProfileSources } from './hydraulicProfileSourceReview'
import { parseHydraulicProfileProject } from './hydraulicProfileProjectFile'

export function HydraulicProfilesWorkspace() {
  const { reportAssembly, hydraulicProfiles, projectCommands } = useHydraulicProjectWorkspace()
  const {
    snapshot: {
      conditionLabel,
      summaryText,
      profileText,
      longitudinalProfileText,
      view,
      datasetConfiguration,
      longitudinalDatasetConfiguration,
      reviewedSources,
      selectedSectionId,
      crossSectionCulverts,
      longitudinalCulverts,
      settings,
    },
    setConditionLabel,
    setSummaryText,
    setProfileText,
    setLongitudinalProfileText,
    setView,
    setDatasetConfiguration,
    setLongitudinalDatasetConfiguration,
    confirmSourceReview,
    setSelectedSectionId,
    setCrossSectionCulverts,
    setLongitudinalCulverts,
    setSettings,
    reset: resetDocument,
  } = hydraulicProfiles
  useWorkspaceDraftRetention({
    module: hydraulicProfileWorkspaceDraft,
    snapshot: hydraulicProfiles.snapshot,
    hydrate: hydraulicProfiles.hydrate,
  })
  const ui = useHydraulicProfilesWorkspaceUi()
  const {
    runtimeNotices,
    rightOpen,
    activeSection,
    setRightOpen,
    setActiveSection,
    appendNotices,
    resetForProject,
  } = ui
  const [requestedStep, setRequestedStep] = useState<ProfileGuideStep | null>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const longitudinalLabelBoundsRef = useRef<LongitudinalStationLabelBounds[]>([])

  const analysis = useHydraulicProfileAnalysis({
    conditionLabel,
    summaryText,
    profileText,
    longitudinalProfileText,
    datasetConfiguration,
    longitudinalDatasetConfiguration,
    selectedSectionId,
    crossSectionCulverts,
    longitudinalCulverts,
    longitudinalInitialStation: settings.longitudinalStationing.initialStation,
  })
  const {
    parsedSummary,
    dataset,
    selectedSection,
    currentCrossSectionCulvert,
    longitudinalCandidate,
  } = analysis
  const source = checkHydraulicProfileSources(view, analysis)
  const reviewed = Boolean(reviewedSources?.[view] && !source.reviewIssue)
  const step = source.inputIssue ? 'inputs'
    : requestedStep === null ? reviewed ? 'figure' : 'inputs'
    : (requestedStep === 'figure' || requestedStep === 'export') && !reviewed ? 'review' : requestedStep
  const figureOpen = step === 'figure' || step === 'export'
  const changeConfiguration = view === 'longitudinal' ? setLongitudinalDatasetConfiguration : setDatasetConfiguration
  const generation = useHydraulicProfileGeneration({
    conditionLabel,
    dataset,
    selectedSectionId,
    setSelectedSectionId,
    currentCrossSectionCulvert,
    longitudinalCandidate,
  })
  const { scenes, scene, longitudinalScene } = figureOpen
    ? generation : { scenes: [], scene: null, longitudinalScene: null }
  useHydraulicProfileRendering({
    canvasRef,
    longitudinalLabelBoundsRef,
    view,
    scene,
    longitudinalScene,
    settings,
  })
  const longitudinalLabelInteractions = useLongitudinalStationLabelInteractions({
    enabled: view === 'longitudinal' && Boolean(longitudinalScene),
    boundsRef: longitudinalLabelBoundsRef,
    positions: settings.longitudinalStationing.labelPositions,
    onChange: (labelPositions) => setSettings((current) => ({
      ...current,
      longitudinalStationing: {
        ...current.longitudinalStationing,
        labelPositions,
      },
    })),
  })
  const notices = useMemo(
    () => [...analysis.notices, ...runtimeNotices],
    [analysis.notices, runtimeNotices],
  )
  const output = createHydraulicProfileOutputController({
    snapshot: hydraulicProfiles.snapshot,
    settings,
    scene,
    longitudinalScene,
    scenes,
    addFigure: reportAssembly.addFigure,
    appendNotices,
  })
  const reportActions = useReportFigureSave({
    workspaceId: hydraulicProfileFigure.id,
    canExport: view === 'longitudinal' ? Boolean(longitudinalScene) : Boolean(scene),
    createFigure: output.createExportFigure,
    validateUpdate: (target) => {
      if (target.workspaceDraft && parseHydraulicProfileProject(target.workspaceDraft.source).view !== view) {
        throw new Error('This is a different profile type. Use Save as new figure to keep both.')
      }
    },
    onSuccess: (text) => appendNotices([{ level: 'success', text }]),
  })

  const reset = () => {
    projectCommands.confirmWorkspaceReset(() => {
      resetDocument()
      resetForProject()
      setRequestedStep(null)
    })
  }

  const changeView = (nextView: HydraulicProfileView) => {
    if (view === nextView) return
    setRequestedStep(null)
    setActiveSection('layout')
    setView(nextView)
    setSettings((current) => ({
      ...current,
      title: current.title === 'Hydraulic Cross Section' || current.title === 'Longitudinal Hydraulic Profile'
        ? nextView === 'longitudinal' ? 'Longitudinal Hydraulic Profile' : 'Hydraulic Cross Section'
        : current.title,
      xAxisLabel: current.xAxisLabel === 'Distance (feet)' || current.xAxisLabel === 'Station (feet)'
        ? nextView === 'longitudinal' ? 'Station (feet)' : 'Distance (feet)'
        : current.xAxisLabel,
    }))
  }

  const updateCrossSectionCulvert = (culvert: typeof currentCrossSectionCulvert) => {
    if (!selectedSection) return
    setCrossSectionCulverts((current) => culvert
      ? [...current.filter(({ sectionId }) => sectionId !== selectedSection.id), culvert]
      : current.filter(({ sectionId }) => sectionId !== selectedSection.id))
  }
  const navigate = (next: ProfileGuideStep) => {
    if (next === 'review' && source.inputIssue) return
    if ((next === 'figure' || next === 'export') && !reviewed) return
    setRequestedStep(next)
    if (next === 'export') setActiveSection('export')
    if (next === 'figure') setActiveSection('layout')
    setRightOpen(next === 'export')
  }
  const confirmSource = () => {
    if (source.reviewIssue) return
    confirmSourceReview(view)
    setRequestedStep('figure')
    setActiveSection('layout')
  }

  return (
    <FigureWorkspaceScaffold<HydraulicProfileSettingsSectionKey>
      sourceEditBanner={reportActions.target && <ReportSourceEditBanner actions={reportActions} />}
      figureLabel={hydraulicProfileFigure.label}
      comparisonDescription={[
        conditionLabel.trim(),
        view === 'longitudinal' ? 'Longitudinal profile' : selectedSection ? `Station ${selectedSection.stationLabel}` : 'SMS Summary Table + Profile Values',
      ].filter(Boolean).join(' | ')}
      inputsCollapsed={false}
      leftPanelOpen={false}
      rightPanelOpen={rightOpen}
      busy={false}
      notices={notices}
      settingsSections={HYDRAULIC_PROFILE_WORKSPACE_SETTINGS}
      activeSettingsSection={activeSection}
      showSettingsPanel={figureOpen}
      showMapActions={false}
      onOpenLeftPanel={() => navigate('inputs')}
      onOpenRightPanel={() => setRightOpen(true)}
      onCloseMobilePanels={() => setRightOpen(false)}
      onCloseSettingsPanel={() => setRightOpen(false)}
      onSettingsSectionChange={(section) => {
        setRequestedStep(section === 'export' ? 'export' : 'figure')
        setActiveSection(section)
      }}
      onZoomOut={() => undefined}
      onZoomIn={() => undefined}
      onFitFrame={() => undefined}
      projectPanel={null}
      workflowContent={<HydraulicProfileGuideNavigation
        view={view} step={step} canReview={!source.inputIssue} reviewed={reviewed}
        onStep={navigate} onView={changeView} onDownload={figureOpen ? output.download : undefined}
      />}
      mapContent={figureOpen
        ? <HydraulicProfileCanvas scene={scene} longitudinalScene={longitudinalScene} view={view} scenes={scenes} selectedSectionId={scene?.section.id ?? selectedSectionId} orientation={settings.orientation} canvasRef={canvasRef} onStationSelect={setSelectedSectionId} {...longitudinalLabelInteractions} />
        : (
        <HydraulicProfileInputPanel
          key={`${view}-${step}`}
          mobileOpen={false}
          collapsed={false}
          conditionLabel={conditionLabel}
          summaryText={summaryText}
          profileText={profileText}
          longitudinalProfileText={longitudinalProfileText}
          longitudinalSeriesCount={analysis.parsedLongitudinal.value.length}
          dataset={view === 'longitudinal' ? { ...dataset, configuration: source.configuration } : dataset}
          summaryRows={parsedSummary.value}
          selectedSectionId={selectedSectionId}
          onConditionLabelChange={setConditionLabel}
          onSummaryTextChange={setSummaryText}
          onProfileTextChange={setProfileText}
          onLongitudinalProfileTextChange={setLongitudinalProfileText}
          onSelectedSectionChange={setSelectedSectionId}
          onDatasetConfigurationChange={changeConfiguration}
          onCollapse={() => undefined}
          onExpand={() => undefined}
          onMobileClose={() => undefined}
          onReset={reset}
          guided={{
            view, step,
            issue: step === 'inputs' ? source.inputIssue : source.reviewIssue,
            inputIssues: source.inputIssues,
            initialStation: settings.longitudinalStationing.initialStation,
            onInitialStationChange: (initialStation) => setSettings((current) => ({
              ...current, longitudinalStationing: { ...current.longitudinalStationing, initialStation },
            })),
            onNext: step === 'inputs' ? () => navigate('review') : confirmSource,
            onInputs: () => navigate('inputs'),
          }}
        />
      )}
      settingsContent={
        <HydraulicProfileSettingsPanel
          section={activeSection}
          settings={settings}
          profileSection={selectedSection}
          canDownload={view === 'longitudinal' ? Boolean(longitudinalScene) : Boolean(scene)}
          view={view}
          longitudinalScene={longitudinalScene ?? longitudinalCandidate}
          crossSectionCulvert={currentCrossSectionCulvert}
          longitudinalCulverts={longitudinalCulverts}
          onSettingsChange={setSettings}
          onCrossSectionCulvertChange={updateCrossSectionCulvert}
          onLongitudinalCulvertsChange={setLongitudinalCulverts}
          exportActions={<ReportFigureExportActions actions={reportActions}
            addVariant={view === 'cross-sections' && scenes.length > 1 ? 'secondary' : 'primary'} />}
          generatedCount={view === 'cross-sections' && !reportActions.target ? scenes.length : 0}
          onAddAllToExport={output.addAllToExport}
          onDownload={output.download}
        />
      }
    />
  )
}
