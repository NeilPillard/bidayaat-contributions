import Script from 'next/script';
import AppLoading from '../app-loading';

export const metadata = {
  title: 'Admin | Bidayaat',
  robots: {index: false, follow: false},
};

export default function AdminPage() {
  return (
    <>
      <div id="app">
        <AppLoading />
      </div>
      <Script src="/bidayaat-app.js" type="module" strategy="afterInteractive" />
    </>
  );
}
