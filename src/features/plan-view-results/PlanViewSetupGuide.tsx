export function PlanViewSetupGuide({ onOpenInputs }: { onOpenInputs(): void }) {
  return (
    <section className="plan-view-setup" aria-labelledby="plan-view-setup-title">
      <h2 id="plan-view-setup-title">Create a plan-view map</h2>
      <p>Start with SMS outputs. Scenario names and available events are detected from your files.</p>
      <ol className="plan-view-setup-steps">
        <li><strong>Add SMS outputs</strong><span>One geometry H5 for topography or mesh. Add its matching datasets H5 for hydraulic results.</span></li>
        <li><strong>Choose an event and map</strong><span>Select WSE, depth, velocity, shear stress, or another available result. The preview updates automatically.</span></li>
        <li><strong>Review, mark up, and export</strong><span>Keep full access to labels, legends, arrows, stationing, and figure styling before export.</span></li>
      </ol>
      <button className="button primary compact" type="button" onClick={onOpenInputs}>Add SMS files</button>
      <p className="plan-view-setup-note">Coverage and export instructions are beside the SMS upload field.</p>
    </section>
  )
}
