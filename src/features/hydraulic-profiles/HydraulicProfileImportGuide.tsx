import type { HydraulicProfileView } from '../../core/types'
import { inferHydraulicProfileDatasetCount } from '../../core/hydraulic-profiles/buildHydraulicProfileDataset'
import crossSectionExample from './examples/cross-section-example.png'
import longitudinalExample from './examples/longitudinal-profile-example.png'

export function HydraulicProfileImportGuide({ view }: { view: HydraulicProfileView }) {
  const longitudinal = view === 'longitudinal'
  return (
    <div className="profile-import-guide">
      <figure className="profile-import-example">
        <figcaption>{longitudinal ? 'Example longitudinal profile' : 'Example cross section at Station 12+00'}</figcaption>
        <img
          src={longitudinal ? longitudinalExample : crossSectionExample}
          width={990}
          height={396}
          alt={longitudinal
            ? 'Arc A follows the channel. The profile shows Ground and WSE along that arc.'
            : 'Arc A crosses from bank to bank at Station 12+00. The section plot shows Ground and WSE along that arc.'}
        />
        <ul className="profile-example-legend" aria-label="Example plot legend">
          <li><span className="example-arc" /> Arc A · SMS observation arc</li>
          <li><span className="example-ground" /> Ground</li>
          <li><span className="example-water" /> WSE</li>
        </ul>
      </figure>
      <div className="profile-import-steps">
        <h3>Get the values in SMS</h3>
        <ol>
          <li>
            In an <strong>Observation</strong> coverage, {longitudinal
              ? <>draw one continuous arc <strong>along the channel</strong>, like <strong>Arc A</strong> in the example.</>
              : <>draw one arc <strong>across the channel</strong> per station. <strong>Arc A</strong> is the cut at Station 12+00.</>}
          </li>
          <li>In <strong>Plot Wizard → Observation Profile</strong>, {longitudinal ? 'select that arc' : 'show those arcs together in one plot'}.
            Choose <strong>Ground</strong>, the <strong>WSE</strong> (water-surface elevation) datasets, and the timestep.
            SMS samples both Ground and WSE along the same arc.</li>
          <li>Export the plot as <strong>Text / Data</strong>. Paste or upload the <strong>Distance / Value</strong> pairs in <strong>Profile Values</strong>.</li>
        </ol>
      </div>
    </div>
  )
}

export function profileStationGuidance(view: HydraulicProfileView, stationCount: number) {
  if (!stationCount) return undefined
  if (view === 'longitudinal') {
    return stationCount === 1
      ? 'Use the Summary Table station as a reference marker. Export Profile Values for one arc along the reach.'
      : `Use the ${stationCount} Summary Table stations as reference markers. Export Profile Values for one arc along the reach.`
  }
  return stationCount === 1
    ? 'For the station recognized in the Summary Table, add ground and WSE from the cross-channel arc at that station.'
    : `To plot all ${stationCount} recognized stations, add ground and WSE from an arc at each of those same stations.`
}

export function ProfileValuesColumnCheck({ view, stationCount }: { view: HydraulicProfileView; stationCount: number }) {
  const stationGuidance = profileStationGuidance(view, stationCount)
  return <>
    <p>In the example, <strong>Ground on Arc A</strong> has one Distance / Value pair.
      <strong> WSE on Arc A</strong> has a second pair. Both come from the same observation arc.</p>
    <p>{view === 'longitudinal'
      ? 'A second WSE dataset along Arc A adds a third pair. Summary Table markers add zero pairs.'
      : <>A second section, <strong>Arc B</strong>, adds two more pairs, one for Ground and one for WSE. Keep each arc’s pairs together in the same dataset order.</>}</p>
    {stationGuidance && <p>{stationGuidance}</p>}
  </>
}

export function SummaryTableColumnCheck({ view, pairCount, sectionCount, stationCount }: {
  view: HydraulicProfileView
  pairCount: number
  sectionCount?: number
  stationCount: number
}) {
  const possibleGroupSize = stationCount > 1 ? inferHydraulicProfileDatasetCount(pairCount, stationCount) : null
  return <>
    <p>In SMS, copy the <strong>Summary Table</strong> with its headings and the <strong>Reach, Station, and Z-min</strong> columns.
      Use the same reach as your Profile Values.</p>
    {view === 'longitudinal'
      ? <p>Include one row for each station marker you want along the profile.</p>
      : <p>{sectionCount === undefined
        ? <>Include one station row per cross-section arc. {pairCount > 0 &&
          <>{possibleGroupSize == null ? 'If the export contains several arcs, check ' :
            `If the export covers all ${stationCount} listed stations, set `}
            <strong>Curves per section</strong>{possibleGroupSize != null && ` to ${possibleGroupSize}`} in <strong>Figure → Lines → Dataset roles and grouping</strong>.</>}</>
        : stationCount === sectionCount
          ? <>The station row count matches the {sectionCount === 1 ? 'cross section' : `${sectionCount} cross sections`}. You can check the labels on the plot.</>
          : <>To label {sectionCount === 1 ? 'this cross section' : `all ${sectionCount} cross sections`}, paste <strong>{sectionCount} {sectionCount === 1 ? 'station row' : 'station rows'}</strong> from {sectionCount === 1 ? 'that same station' : 'those same stations'}.</>}</p>}
  </>
}
