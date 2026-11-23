import Script from 'next/script';

export default function HomePage() {
  return (
    <>
      <div id="app" aria-live="polite">
        <main className="app-loading">Bidayaat is loading…</main>
      </div>
      <Script src="/bidayaat-app.js" type="module" strategy="afterInteractive" />
    </>
  );
}
