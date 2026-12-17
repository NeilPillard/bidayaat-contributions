export default function AppLoading({
  heading = 'Getting your learning space ready',
  message = 'Loading your lessons and practice market…',
}) {
  return (
    <main className="app-loading" role="status" aria-live="polite" aria-busy="true">
      <section className="app-loading-card" aria-labelledby="app-loading-heading">
        <span className="app-loading-logo" role="img" aria-label="Bidayaat" />
        <h1 id="app-loading-heading">{heading}</h1>
        <p className="app-loading-message">{message}</p>
        <span className="app-loading-spinner" aria-hidden="true" />
      </section>
    </main>
  );
}
