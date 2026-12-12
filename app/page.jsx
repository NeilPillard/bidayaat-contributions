import Script from 'next/script';
import AppLoading from './app-loading';

export default function HomePage() {
  return (
    <>
      <div id="app">
        <AppLoading />
      </div>
      <Script src="/bidayaat-app.js" type="module" strategy="afterInteractive" />
    </>
  );
}
