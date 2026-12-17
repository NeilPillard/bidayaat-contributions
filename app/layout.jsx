import './globals.css';
import './workspace.css';
import './learning.css';
import './theme.css';
import './mobile.css';
import './phone-refresh.css';

export const metadata = {
  title: 'Bidayaat - THE MARKET, YOUR CLASSROOM',
  description: 'Learn investing through real-world case studies, clear explanations, and a virtual practice market.',
  icons: {
    icon: '/favicon.png',
    shortcut: '/favicon.png',
    apple: '/favicon.png',
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script src="/theme.js" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700&display=swap" rel="stylesheet" />
      </head>
      <body>{children}<footer className="site-footer"><div className="container"><p>Bidayaat <span>- THE MARKET, YOUR CLASSROOM</span></p><nav aria-label="About and legal information"><a href="/about/">About us</a><a href="/terms/" target="_blank" rel="noopener noreferrer">Terms and conditions</a><a href="/privacy/" target="_blank" rel="noopener noreferrer">Privacy policy</a></nav><small>Practice money is virtual and has no cash value.</small></div></footer></body>
    </html>
  );
}
