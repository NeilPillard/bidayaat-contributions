import Script from 'next/script';

export const metadata = {
  title: 'Admin | Bidayaat',
  robots: {index: false, follow: false},
};

export default function AdminPage() {
  return (
    <>
      <div id="app" aria-live="polite">
        <main className="app-loading">Bidayaat admin is loading…</main>
      </div>
      <Script src="/bidayaat-app.js" type="module" strategy="afterInteractive" />
    </>
  );
}
