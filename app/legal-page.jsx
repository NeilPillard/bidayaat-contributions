import {renderAboutContent} from '../public/about-content.js';
import {renderLegalContent} from '../public/legal-content.js';
export default function LegalPage({kind}){
 return <><header className="legal-topbar"><a className="brand" href="/" aria-label="Bidayaat home"><img className="brand-light" src="/bidayaat-logo.webp" alt="Bidayaat" width="600" height="600" /><img className="brand-dark" src="/bidayaat-logo-dark.png" alt="Bidayaat" width="2000" height="2000" /></a><a className="btn btn-outline btn-small" href="/">Back to Bidayaat</a></header><main className="workspace legal-page"><div className="container" dangerouslySetInnerHTML={{__html:kind==='about'?renderAboutContent():renderLegalContent(kind)}} /></main></>;
}
