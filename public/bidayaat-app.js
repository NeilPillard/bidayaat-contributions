import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from './supabase-config.js';
import { createMarketChart, bindMarketChartEvents } from './market-chart.js';
import { marketSurprises, pickSurprise, nextSurpriseRound } from './market-surprises.js';
import { emailReturnDestination, isGuestRoute, readRoute, routeURL } from './bidayaat-navigation.js';

const $ = (selector, root = document) => root.querySelector(selector);
const app = $('#app');
const STORAGE = 'bidayaat-demo-v1';
const ADMIN_DEMO_STORAGE = 'bidayaat-admin-demo-v1';
const ADMIN_DEMO_SESSION = 'bidayaat-admin-demo-session';
const ADMIN_DEMO_EMAIL = 'admin@bidayaat.local';
const ADMIN_DEMO_PASSWORD = 'BidayaatDemo!2026';
const PENDING = 'bidayaat-pending-signup-v2';
const DEMO_SIGNUP = 'bidayaat-demo-signup';
const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const percent = value => `${Number(value) > 0 ? '+' : ''}${Number(value || 0)}%`;
const seedCases = [
  {slug:'diversification-first',title:'One company or three?',topic:'Diversification',difficulty:'beginner',order_index:1,is_published:true,content:{minutes:4,story:'A new materials company has a promising product, while a bank and a telecom provider have different sources of revenue. You have QAR 1,000 for this practice round. A fictional shipping delay now affects the materials company.',prompt:'How would you spread your practice investment?',companies:[{name:'Dune Materials',symbol:'DMT',sector:'Materials',price:'QAR 12.40',change:-12,chart:[38,48,43,58,51,67,52,38]},{name:'Harbor Bank',symbol:'HBK',sector:'Banking',price:'QAR 18.20',change:4,chart:[32,38,36,41,44,43,48,50]},{name:'Sail Telecom',symbol:'STL',sector:'Telecom',price:'QAR 9.75',change:2,chart:[34,36,39,38,42,44,45,48]}],data:[['Starting balance','QAR 1,000'],['Market event','Shipping delay'],['Company sectors','3 different sectors']],choices:[{id:'one',title:'Put it all into Dune Materials',detail:'One company, one set of risks.',value:820,explanation:'The fictional shipping delay reduced the materials company’s value. Holding one company meant your whole practice balance followed that move.',alternative:'If you had spread the QAR 1,000 across the bank, telecom, and materials companies, the other two fictional prices softened the drop.'},{id:'spread',title:'Spread it across all three',detail:'Each company has a different business.',value:972,explanation:'The shipping delay still affected Dune Materials, but the fictional bank and telecom prices moved differently. Spreading the investment changed how much of your practice balance followed one event.',alternative:'If all QAR 1,000 had gone into Dune Materials, the same fictional delay would have affected the full balance.'}] }},
  {slug:'sector-signals',title:'A sector can move together',topic:'Sectors and market events',difficulty:'intermediate',order_index:2,is_published:true,content:{minutes:5,story:'A new regulation raises operating costs for Qatar’s fictional transport sector. You already hold shares in two transport companies. A third company in the same sector is available in the practice market.',prompt:'What would you do before adding another transport company?',companies:[{name:'Gulf Transit',symbol:'GTR',sector:'Transport',price:'QAR 16.10',change:-7,chart:[57,53,61,56,49,54,43,39]},{name:'Coast Cargo',symbol:'CCG',sector:'Transport',price:'QAR 8.65',change:-5,chart:[62,55,58,51,53,45,43,40]},{name:'Palm Foods',symbol:'PFD',sector:'Consumer goods',price:'QAR 11.30',change:1,chart:[33,36,34,40,38,43,44,46]}],data:[['Current holdings','2 transport companies'],['New information','Higher sector costs'],['Practice cash','QAR 500']],choices:[{id:'add-sector',title:'Add the third transport company',detail:'All three holdings now share this sector exposure.',value:460,explanation:'In this fictional case, the same cost change affected several transport companies. Owning different company names did not remove the shared sector exposure.',alternative:'A company from another sector followed a different fictional price path in this scenario.'},{id:'compare-sectors',title:'Compare companies in another sector',detail:'Look at the business exposure before choosing.',value:510,explanation:'The fictional consumer company was not directly affected by the transport cost change. Comparing sectors made the shared exposure in the existing holdings easier to see.',alternative:'Adding another transport company would have kept more of the practice portfolio tied to the same sector event.'}] }},
  {slug:'conflicting-signals',title:'Strong sales, rising costs',topic:'Reading company information',difficulty:'advanced',order_index:3,is_published:true,content:{minutes:7,story:'A listed company reports higher revenue, but its operating costs and borrowing expenses have risen too. The wider fictional market is uncertain. You have QAR 2,000 in virtual cash and one afternoon to decide what to do.',prompt:'Which action fits the evidence you have?',companies:[{name:'Northstar Devices',symbol:'NSD',sector:'Technology',price:'QAR 24.80',change:-3,chart:[42,48,54,58,52,62,55,51]},{name:'Regional benchmark',symbol:'RBX',sector:'Benchmark',price:'QAR 103.20',change:-1,chart:[44,46,43,48,46,49,47,46]}],data:[['Revenue growth','+14%'],['Operating costs','+19%'],['Borrowing costs','Rising'],['Virtual cash','QAR 2,000']],choices:[{id:'buy',title:'Buy now',detail:'Revenue is growing, but costs are growing faster.',value:1880,explanation:'In this predefined fictional path, higher costs and borrowing expenses outweighed the revenue increase. Revenue growth alone did not describe the full financial picture.',alternative:'Waiting would have kept the virtual cash available while the case revealed more information.'},{id:'wait',title:'Wait for the next report',detail:'Keep the virtual cash while you compare the signals.',value:2000,explanation:'The case has not established that the company will grow profitably. Waiting kept your virtual cash unchanged while leaving the decision open for more evidence.',alternative:'Buying now would have exposed the virtual balance to the fictional price path that followed the report.'},{id:'benchmark',title:'Compare with the benchmark',detail:'Check whether the move is company-specific or wider.',value:1980,explanation:'The benchmark added context: some of the movement reflected the broader fictional market, while the company’s rising costs remained specific evidence to weigh.',alternative:'Focusing only on the company could miss that the wider market was also moving.'}] }},
];

let supabase = null;
const supabaseReady = import('https://esm.sh/@supabase/supabase-js@2').then(({createClient}) => {
  supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
}).catch(error => {
  console.warn('Supabase client unavailable; student and educator previews remain available.', error);
});

const state = {screen:'landing',authMode:'signup',passwordSignIn:false,user:null,session:null,profile:null,membership:null,institution:null,role:null,canEditContent:false,cases:structuredClone(seedCases),progress:[],learner:{},surprise:null,surpriseRound:[],selectedChoice:'',activeCase:null,authError:'',authNotice:'',demo:false,toastTimer:0,codes:[],roster:[],editorCase:null,editorOpen:false};
let cloudLoading=false, cloudLoadedUserId='';
let emailReturn = '';
let emailCode = null;

function demoStore() { try { return JSON.parse(localStorage.getItem(STORAGE) || 'null'); } catch { return null; } }
function adminDemoStore() { try { return JSON.parse(localStorage.getItem(ADMIN_DEMO_STORAGE) || 'null'); } catch { return null; } }
function isAdminPath() { return location.pathname.replace(/\/+$/, '') === '/admin'; }
function isLocalHost() { return ['localhost','127.0.0.1','::1'].includes(location.hostname); }
function saveDemo() {
  if (!state.demo) return;
  if (state.role === 'content_admin') {
    localStorage.setItem(ADMIN_DEMO_STORAGE, JSON.stringify({cases:state.cases}));
    return;
  }
  const learnerName = state.role === 'student' ? state.profile.display_name : demoStore()?.learnerName;
  localStorage.setItem(STORAGE, JSON.stringify({learnerName,surprise:state.surprise,role:state.role,institution:state.institution,learner:state.learner,progress:state.progress,cases:state.cases}));
}
function toast(message) {
  let el = $('.toast');
  if (!el) { el = document.createElement('div'); el.className = 'toast'; el.setAttribute('role','status'); document.body.append(el); }
  el.textContent = message; clearTimeout(state.toastTimer); state.toastTimer = setTimeout(()=>el.remove(),3500);
}
const logo = '<img src="/bidayaat-logo.webp" alt="Bidayaat · بدايات" width="600" height="600">';
function brand() { return `<a class="brand" href="/" data-action="home" aria-label="Bidayaat home">${logo}</a>`; }

function header() {
  const signed = state.session || state.demo;
  const name = state.profile?.display_name || 'Learner';
  const links = [];
  if (state.screen === 'landing') links.push('<a class="nav-link" href="#how-it-works">How it works</a>', '<a class="nav-link" href="#for-schools">For schools</a>');
  if (signed && state.role === 'student') links.push('<button class="nav-link" data-action="path">Learning path</button>');
  if (state.session && state.role === 'student' && state.learner.hook_choice) {
    links.push('<button class="nav-link" data-action="market-surprises">Market surprises</button>');
  }
  if (signed && ['educator', 'institution_admin'].includes(state.role)) links.push('<button class="nav-link" data-action="educator">Institution</button>');
  if (signed && state.canEditContent) links.push('<button class="nav-link" data-action="content">Case library</button>');
  if (signed && !state.role) links.push('<button class="nav-link" data-action="join">Join institution</button>');
  return `<header class="topbar ${state.screen === 'landing' ? 'landing-nav' : ''}">
    ${brand()}
    ${links.length ? `<nav class="topnav" aria-label="Main navigation">${links.join('')}</nav>` : ''}
    <div class="topbar-end">${signed
      ? `<div class="user-chip"><span class="user-dot" aria-hidden="true">${esc(([...name.trim()][0] || 'B').toUpperCase())}</span><span>${esc(name)}</span></div><button class="btn btn-small btn-quiet" data-action="signout">Sign out</button>`
      : '<button class="btn btn-small btn-quiet" data-action="login">Sign in</button><button class="btn btn-small btn-primary" data-action="demo-student">Explore the demo</button>'}</div>
  </header>`;
}
function shell(content, className='page-wrap') { app.innerHTML = `${header()}<main class="${className}">${content}</main>`; }
function landing() {
  const example = seedCases[0];
  app.innerHTML = `${header()}<main class="landing">
    <section class="landing-hero" id="top">
      <div class="container">
        <h1>Make the decision.<br>See what follows.</h1>
        <p>A safe place for students to explore markets, try a choice, and understand how the story changes.</p>
        <button class="btn btn-citrus" data-action="demo-student">Explore the demo</button>
      </div>
    </section>
    <section class="container market-preview" aria-labelledby="market-preview-title">
      <div class="market-preview-heading">
        <div><p>Fictional market case</p><h2 id="market-preview-title">${esc(example.title)}</h2></div>
        <span>Starting balance <strong>${esc(example.content.data[0][1])}</strong></span>
      </div>
      ${createMarketChart(example.content.companies)}
      <div class="market-preview-foot">
        <p>A shipping delay affects the materials sector. How would you spread your practice investment?</p>
        <button class="btn btn-outline" data-action="demo-student">Open the learning demo</button>
      </div>
    </section>
    <section class="container landing-section" id="how-it-works" aria-labelledby="learning-title">
      <div class="landing-section-heading">
        <h2 id="learning-title">Learn by making<br>the decision.</h2>
        <p>Read a fictional financial situation, make a choice, and think through what changed. You’ll use virtual money and receive feedback without grades.</p>
      </div>
      <ol class="learning-steps">
        <li><span aria-hidden="true">1</span><h3>Read the situation</h3><p>Start with a fictional company, a market event, and the information available.</p></li>
        <li><span aria-hidden="true">2</span><h3>Choose what to do</h3><p>Pick a path based on the evidence you have and the risks you’re comfortable taking.</p></li>
        <li><span aria-hidden="true">3</span><h3>Explore what changed</h3><p>See the outcome, compare another path, and learn from the trade-offs.</p></li>
      </ol>
    </section>
    <section class="landing-schools" id="for-schools" aria-labelledby="schools-title">
      <div class="container landing-section-heading">
        <div>
          <h2 id="schools-title">Make progress visible.</h2>
          <p>Educators can see participation and case completion across their institution. Student decisions stay theirs to explore.</p>
          <button class="btn btn-primary" data-action="educator-preview">View the educator preview</button>
        </div>
        <dl class="school-details">
          <div><dt>Give students a place to practise</dt><dd>Each learner works through cases at their own starting level.</dd></div>
          <div><dt>See who has taken part</dt><dd>Follow case completion from the educator workspace.</dd></div>
          <div><dt>Bring your class in</dt><dd>Share an institution invite code with your students.</dd></div>
        </dl>
      </div>
    </section>
    <section class="landing-end" aria-labelledby="start-title">
      <div class="container">
        <h2 id="start-title">Curiosity is a good<br>place to begin.</h2>
        <button class="btn btn-citrus" data-action="demo-student">Explore the demo</button>
      </div>
    </section>
    <footer class="landing-footer">
      <div class="container">
        ${brand()}
        <nav aria-label="Footer navigation"><a href="#how-it-works">How it works</a><a href="#for-schools">For schools</a><a href="/admin/">Admin</a></nav>
        <p>Fictional cases and virtual money.<br>Made in Qatar.</p>
      </div>
    </footer>
  </main>`;
}
function authView() {
  const signup = state.authMode === 'signup';
  const emailOnly = signup || !state.passwordSignIn;
  const role = $('#role-choice')?.value || 'student';
  const staffMode = $('#staff-mode')?.value || 'create';
  const staffFields = role === 'staff'
    ? `<div class="field"><label for="staff-mode">Institution access</label><select id="staff-mode" name="staff_mode"><option value="create" ${staffMode === 'create' ? 'selected' : ''}>Create a new institution</option><option value="join" ${staffMode === 'join' ? 'selected' : ''}>Join an existing institution</option></select></div>${staffMode === 'create' ? '<div class="field"><label for="institution-name">School or university</label><input id="institution-name" name="institution_name" maxlength="120" required placeholder="Institution name"></div>' : '<div class="field"><label for="join-code">Educator invite code</label><input id="join-code" name="join_code" maxlength="32" required placeholder="Enter the code from your admin"></div>'}`
    : '<div class="field"><label for="join-code">School invite code</label><input id="join-code" name="join_code" maxlength="32" required placeholder="Enter the code from your educator"></div>';
  const signupFields = signup
    ? `<div class="field"><label for="display-name">Your name</label><input id="display-name" name="display_name" autocomplete="name" maxlength="100" required placeholder="Enter your name"></div><div class="role-options"><button type="button" class="role-choice" data-action="choose-role" data-value="student" aria-pressed="${role === 'student'}"><strong>I'm a learner</strong>Join your school with a code</button><button type="button" class="role-choice" data-action="choose-role" data-value="staff" aria-pressed="${role === 'staff'}"><strong>I work at a school</strong>Set up or join an institution</button></div><input id="role-choice" type="hidden" name="account_role" value="${esc(role)}">${staffFields}`
    : '';
  const message = signup ? 'Enter your name and email. We’ll send a verification code to finish creating your account.'
    : emailOnly ? 'Use the email you signed up with. We’ll email you a one-time sign-in code.'
    : 'Sign in with the email and password for your account.';
  const submitLabel = emailOnly ? 'Email me a code' : 'Sign in';
  const passwordField = emailOnly ? '' : `<div class="field"><label for="password">Password</label><input id="password" name="password" type="password" autocomplete="current-password" minlength="8" required placeholder="At least 8 characters"></div>`;
  const options = signup ? 'A parent, educator, or school should share the correct invite code with you.'
    : emailOnly ? '<button type="button" data-action="login-method" data-value="password">Use a password instead</button>'
    : '<button type="button" data-action="login-method" data-value="email">Use an email code instead</button>';
  shell(`<div class="auth-shell"><aside class="auth-side"><div><div class="eyebrow">Learn by deciding</div><h1>Practice first.<br>Understand why.</h1><p>Your guided cases are built around choices and consequences. They use virtual money and fictional market events.</p></div><div class="fine">For schools and universities</div></aside><section class="auth-panel" aria-labelledby="auth-title"><div class="form-card"><div class="segmented"><button type="button" data-action="auth-mode" data-value="signup" aria-pressed="${signup}">Create account</button><button type="button" data-action="auth-mode" data-value="login" aria-pressed="${!signup}">Sign in</button></div><h2 id="auth-title">${signup ? 'Create your account' : 'Welcome back'}</h2><p>${message}</p>${state.authError ? `<div class="form-error" role="alert">${esc(state.authError)}</div>` : ''}${state.authNotice ? `<div class="form-success" role="status">${esc(state.authNotice)}</div>` : ''}<form data-form="auth">${signupFields}<div class="field"><label for="email">Email address</label><input id="email" name="email" type="email" autocomplete="email" required placeholder="you@example.com"></div>${passwordField}<p class="form-error hidden" role="alert" data-code-error></p><button class="btn btn-primary btn-block" type="submit">${submitLabel}</button></form><div class="form-note">${options}</div><div class="form-note"><button data-action="demo-student">Try the student preview</button> · <button data-action="educator-preview">View educator preview</button></div></div></section></div>`);
}
function refreshAuth(control) {
  const fields = ['#display-name', '#email', '#password', '#admin-email'];
  const values = fields.map(selector => $(selector)?.value);
  render();
  fields.forEach((selector, index) => {
    const field = $(selector);
    if (field && values[index] !== undefined) field.value = values[index];
  });
  $(control)?.focus({preventScroll:true});
}
function emailCodeForm() {
  return `<form class="demo-name-form" data-form="email-code">
    <p>Enter the one-time code sent to <strong>${esc(emailCode.email)}</strong>.</p>
    <div class="field"><label for="email-code">Email verification code</label>
      <input id="email-code" name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6,10}" maxlength="10" required>
    </div>
    <p class="form-error hidden" role="alert" data-code-error></p>
    <p class="form-success hidden" role="status" data-code-notice></p>
    <button class="btn btn-primary btn-block" type="submit">Verify code</button>
    <button class="btn btn-outline btn-block" type="submit" value="resend" formnovalidate>Send a new code</button>
    <button class="btn btn-outline btn-block" type="button" data-action="edit-code-email">Change email</button>
  </form>`;
}

function demoNameView() {
  shell(`<section class="level-shell"><div class="container">
    <div class="level-box">
      <h1>What’s your name?</h1>
      <p>We’ll use your name throughout the demo.</p>
      <form class="demo-name-form" data-form="demo-name">
        <div class="field">
          <label for="demo-name">Your name</label>
          <input id="demo-name" name="name" autocomplete="given-name" maxlength="100" required value="${esc(demoStore()?.learnerName || '')}">
        </div>
        <button class="btn btn-primary btn-block" type="submit">Continue to the demo</button>
      </form>
    </div>
  </div></section>`);
}

function hookView() {
  const name = state.profile?.display_name || 'Learner';
  const previousChoice = state.demo && state.learner.hook_completed ? state.learner.hook_choice : '';
  const options = [
    {id:'a', name:'Crescent Coffee', price:'$24', trend:[10,17,15,24,20,28,21,15]},
    {id:'b', name:'Orbit Bicycles', price:'$18', trend:[9,15,13,20,25,19,26,31]},
  ];
  shell(`<section class="hook-shell"><div class="container hook-wrap">
    <div class="hook-heading"><div class="eyebrow">Fictional market challenge</div><h1>Hey, ${esc(name)}. You have $100.</h1>
      <p>${previousChoice ? 'Revisit your surprise or pick a different company’s graph.' : 'Choose a company by selecting its graph to see what happens to your $100.'}</p>
    </div>
    <div class="hook-card"><div class="hook-choices">
      ${options.map(option => `<button type="button" class="hook-option" data-action="hook-choice" data-value="${option.id}">
        <span class="hook-option-head"><b>${option.name}</b><span class="company-tag">Sample price ${option.price}</span></span>
        <svg class="hook-graph" viewBox="0 0 180 50" aria-hidden="true"><path d="M5 15H175 M5 30H175 M5 45H175" stroke="var(--line)" fill="none"/>${chartPath(option.trend,180,50,option.id==='a'?'var(--leaf)':'var(--ink)')}</svg>
        <span class="hook-graph-action">${previousChoice === option.id ? 'Revisit your surprise' : 'Choose ' + option.name}</span>
      </button>`).join('')}
    </div></div>
  </div></section>`);
}
function revealView() {
  const replay = state.surpriseRound.at(-1);
  const choice = replay?.choice || state.learner.hook_choice;
  const selected = choice === 'a' ? 'Crescent Coffee' : 'Orbit Bicycles';
  const alternate = choice === 'a' ? 'Orbit Bicycles' : 'Crescent Coffee';
  const loss = choice === 'a' ? 18 : 12;
  const gain = choice === 'a' ? 11 : 16;
  const event = marketSurprises[choice][replay?.index ?? state.surprise] || marketSurprises[choice][0];
  const ready = state.learner.level;
  shell(`<section class="story-reveal"><div class="reveal-content">
    <div class="reveal-symbol" aria-hidden="true">${logo}</div>
    <div class="eyebrow">Fictional market surprise${replay ? ' · ' + state.surpriseRound.length + ' of 10' : ''}</div>
    <h1>${esc(event.title)}</h1><p>${esc(event.story)}</p>
    <p>${replay ? 'A' : 'Your'} $100 investment in ${selected} ends at <strong>$${100-loss}</strong>. In the alternative scenario, $100 in ${alternate} ends at <strong>$${100+gain}</strong>.</p>
    <p>${esc(event.lesson)} The prices and outcomes in this story are fictional.</p>
    <div class="level-actions">
      ${state.demo
        ? '<button class="btn btn-citrus" data-action="demo-signup">Sign up for Bidayaat</button>'
        : `<button class="btn btn-citrus" data-action="${ready ? 'path' : 'change-level'}">${ready ? 'Open my case studies' : 'Choose your starting point'}</button>
           <button class="btn btn-outline reveal-replay" data-action="another-surprise">${state.surpriseRound.length === 10 ? 'Replay the surprises' : 'Try another surprise'}</button>`}
    </div>
  </div></section>`);
}

function levelView() {
  const rating = Number(state.learner.familiarity ?? 2);
  const level=levelFor(rating);
  shell(`<section class="level-shell"><div class="container"><div class="level-box"><div class="eyebrow">Choose your own starting point</div><h1>How familiar are you with investing?</h1><p>This is a self-rating, not a test. Pick the level that feels comfortable today. You can change your mind later.</p><div class="slider-value" id="slider-value">${rating}</div><input class="range" type="range" min="0" max="10" value="${rating}" id="familiarity" aria-label="Choose your investing familiarity from 0 to 10"><div class="range-labels"><span>I know nothing yet</span><span>I know a lot</span></div><div class="level-bands"><div class="level-band ${level==='beginner'?'active':''}" data-level="beginner"><b>New to investing</b><span>Simple cases. One decision at a time.</span></div><div class="level-band ${level==='intermediate'?'active':''}" data-level="intermediate"><b>Some familiarity</b><span>Compare a few signals and risks.</span></div><div class="level-band ${level==='advanced'?'active':''}" data-level="advanced"><b>Confident</b><span>More data and competing signals.</span></div></div><div class="level-actions"><button class="btn btn-primary" data-action="save-level">Start my learning path</button></div></div></div></section>`);
}
function demoSignupView() {
  shell(`<section class="level-shell"><div class="container"><div class="level-box">
    <h1>Sign up for Bidayaat</h1>
    <p>Confirm your email to unlock all ten market surprises and your case studies.</p>
    <form class="demo-name-form" data-form="demo-signup">
      <div class="field"><label for="demo-signup-name">Your name</label>
        <input id="demo-signup-name" name="name" autocomplete="name" maxlength="100" required value="${esc(state.profile?.display_name || '')}">
      </div>
      <div class="field"><label for="demo-signup-path">Your learning path</label>
        <input id="demo-signup-path" readonly value="${esc(levelLabel(state.learner.level))}">
        <span class="fine">Your familiarity rating is ${esc(state.learner.familiarity)} out of 10.</span>
        <button class="btn btn-outline btn-small" type="button" data-action="change-level">Change starting point</button>
      </div>
      <div class="field"><label for="demo-signup-email">Email address</label>
        <input id="demo-signup-email" name="email" type="email" autocomplete="email" required>
      </div>
      <p class="form-error hidden" role="alert" data-code-error></p>
      <button class="btn btn-primary btn-block" type="submit">Email me a code</button>
    </form>
  </div></div></section>`);
}

function levelFor(value) { return value <= 3 ? 'beginner' : value <= 6 ? 'intermediate' : 'advanced'; }
function levelLabel(level) { return ({beginner:'New to investing',intermediate:'Some familiarity',advanced:'Confident'})[level] || 'New to investing'; }
function learnerCases(level = state.learner.level || 'beginner') { return state.cases.filter(c=>c.is_published && c.difficulty===level).sort((a,b)=>a.order_index-b.order_index); }
function progressFor(slug) { return state.progress.find(p=>p.case_slug===slug || p.case_id===slug); }
function nextCase() { const cases=learnerCases(); return cases.find(c=>!progressFor(c.slug)) || cases[0]; }
function pathView() {
  const cases=learnerCases(); const done=cases.filter(c=>progressFor(c.slug)?.is_completed).length;
  const current=nextCase(); const level=state.learner.level||'beginner';
  shell(`<section class="learn-shell"><div class="container"><div class="learn-head"><div><div class="eyebrow">Your learning path · ${esc(levelLabel(level))}</div><h1>${cases.length&&done===cases.length?'You’ve reached the end of this path.':'Ready for your next decision?'}</h1><p>Your choices are for practice. Progress shows which cases you’ve completed, not how well you answered.</p></div><button class="btn btn-outline btn-small" data-action="change-level">Change starting point</button></div><div class="learn-grid"><section class="lesson-main"><div class="panel"><div class="panel-head"><h2>Case studies</h2><span class="pill">${done} of ${cases.length} completed</span></div>${current?`<div class="content-row"><div><span class="pill pill-citrus">${esc(current.topic)}</span><b style="margin-top:8px">${esc(current.title)}</b><small>${esc(current.content.minutes||5)} minute case · ${esc(levelLabel(current.difficulty))}</small></div><button class="btn btn-primary btn-small" data-action="open-case" data-value="${esc(current.slug)}">${done===cases.length?'Review case':done?'Resume case':'Start case'}</button></div>`:`<div class="empty-state"><h2>Your case studies are ready</h2><p>No published cases are available for this level yet.</p></div>`}</div><div class="panel" style="margin-top:13px"><div class="panel-head"><h2>Cases in this path</h2><span class="fine">${esc(cases.length)} guided cases</span></div><div class="content-list">${cases.map((c,i)=>{const p=progressFor(c.slug);return `<div class="content-row"><div><b>${i+1}. ${esc(c.title)}</b><small>${esc(c.topic)} · ${p?.is_completed?'Completed':'Ready when you are'}</small></div><button class="btn btn-small ${p?.is_completed?'btn-outline':'btn-quiet'}" data-action="open-case" data-value="${esc(c.slug)}">${p?.is_completed?'Review':'Open'}</button></div>`}).join('')}</div></div></section><aside class="lesson-rail"><div class="rail-head"><b>Your path</b><span class="pill pill-citrus">No grades</span></div><div class="rail-list">${cases.map((c,i)=>`<div class="rail-item ${progressFor(c.slug)?.is_completed?'done':''} ${c.slug===current?.slug?'current':''}"><span class="rail-num">${progressFor(c.slug)?.is_completed?'✓':i+1}</span><span><b>${esc(c.title)}</b><small>${esc(c.topic)}</small></span></div>`).join('')}</div><div class="rail-progress"><span style="width:${cases.length?Math.round(done/cases.length*100):0}%"></span></div><div class="rail-note">Choose a case, make a decision, and review what follows. No points or pass marks.</div></aside></div></div></section>`);
}
function chartPath(points,width=280,height=100,color='var(--leaf)') {
  const vals=points?.length?points.map(Number):[20,30,24,35,33,40,36,48]; const min=Math.min(...vals),max=Math.max(...vals),range=max-min||1; const pad=5;
  const path=vals.map((v,i)=>`${i?'L':'M'}${pad+i*(width-2*pad)/(vals.length-1)} ${height-pad-(v-min)/range*(height-2*pad)}`).join(' ');
  return `<path d="${path}" fill="none" stroke="${color}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`;
}
function contentOf(item) { return item.content || {}; }
function openCase(slug) {
  state.activeCase=state.cases.find(c=>c.slug===slug) || null;
  if(!state.activeCase){toast('That case is not available.');return}
  const record=progressFor(slug);
  state.selectedChoice=record?.selected_choice_id||'';
  show('case');
}
function caseView() {
  const item=state.activeCase; if(!item){state.screen='path';return pathView()}
  const c=contentOf(item),p=progressFor(item.slug),selectedId=state.selectedChoice||p?.selected_choice_id||'';
  const isDone=!!p?.is_completed; const chosen=(c.choices||[]).find(x=>x.id===selectedId);
  const companies=c.companies||[]; const cases=learnerCases(item.difficulty); const index=cases.findIndex(x=>x.slug===item.slug); const progress=Math.round((cases.filter(x=>progressFor(x.slug)?.is_completed).length/(cases.length||1))*100);
  shell(`<section class="learn-shell"><div class="container"><div class="learn-head"><div><div class="eyebrow">${esc(levelLabel(item.difficulty))} · ${esc(item.topic)}</div><h1>${esc(item.title)}</h1><p>Read the situation, review the figures, and choose what you would do.</p></div><button class="btn btn-outline btn-small" data-action="path">Back to path</button></div><div class="learn-grid"><section class="lesson-main"><div class="case-layout"><div class="case-story case-intro"><div class="case-meta"><span class="pill pill-citrus">FICTIONAL CASE</span><span class="fine">Case ${Math.max(index+1,1)} of ${cases.length}</span><span class="fine">· ${esc(c.minutes||5)} min</span></div><p class="case-narrative">${esc(c.story||'Read the case and use the information to decide what to do.')}</p></div><aside class="case-data"><div class="data-head"><div><h3>Market information</h3><p>Case figures · Fictional</p></div><span class="pill">VIRTUAL</span></div><div class="chart-box"><svg viewBox="0 0 280 100" role="img" aria-label="Illustrative fictional price chart"><path d="M5 22 H275 M5 49 H275 M5 76 H275" stroke="var(--line)" stroke-width="1"/>${chartPath(companies[0]?.chart,280,100,Number(companies[0]?.change||0)<0?'var(--coral)':'var(--leaf)')}</svg><div class="chart-caption"><span>Earlier</span><span>After the case event</span></div></div><div class="company-list">${companies.map(co=>`<div class="company-row"><b>${esc(co.name)} <span class="muted">${esc(co.symbol||'')}</span></b><strong style="color:${Number(co.change)<0?'var(--coral)':'var(--leaf)'}">${percent(co.change)}</strong><small>${esc(co.sector||'Company')} · ${esc(co.price||'Virtual price')}</small></div>`).join('')}</div><div class="data-points">${(c.data||[]).map(([label,value])=>`<div class="data-point"><small>${esc(label)}</small><b>${esc(value)}</b></div>`).join('')}</div><p class="source-note">Fictional learning data for this case. No live market prices or orders.</p></aside><div class="case-story case-decision"><p class="case-prompt">${esc(c.prompt||'What would you do?')}</p>${isDone && chosen?`<div class="result-bar"><span>Your practice choice</span><strong>${esc(chosen.title)}</strong></div><div class="result-bar"><span>Virtual balance after the case</span><strong>QAR ${esc(chosen.value)}</strong></div><div class="feedback"><h2 id="case-outcome" tabindex="-1">What happened in this case</h2><p>${esc(chosen.explanation)}</p><div class="counterfactual"><b>Another path:</b> ${esc(chosen.alternative||'A different choice would have followed a different fictional path.')}</div></div><div class="case-footer"><span class="fine">This outcome is defined by the fictional case.</span><button class="btn btn-primary" data-action="next-case" data-value="${esc(cases[index+1]?.slug||'')}">${cases[index+1]?'Continue to next case':'Return to your path'}</button></div>`:`<div class="choice-list">${(c.choices||[]).map(ch=>`<button class="choice" data-action="choose" data-value="${esc(ch.id)}" aria-pressed="${selectedId===ch.id}"><span class="choice-radio" aria-hidden="true"></span><span><b>${esc(ch.title)}</b><small>${esc(ch.detail||'')}</small></span></button>`).join('')}</div><button class="btn btn-primary submit-choice" data-action="submit-choice" ${selectedId?'':'disabled'}>See what happens</button><p class="scenario-disclaimer">All company names, prices, charts, and events in this case are fictional. Your choice is not scored.</p>`}</div></div></section><aside class="lesson-rail"><div class="rail-head"><b>Case sequence</b><span class="pill">${progress}%</span></div><div class="rail-list">${cases.map((x,i)=>`<button class="rail-item ${progressFor(x.slug)?.is_completed?'done':''} ${x.slug===item.slug?'current':''}" data-action="open-case" data-value="${esc(x.slug)}"><span class="rail-num">${progressFor(x.slug)?.is_completed?'✓':i+1}</span><span><b>${esc(x.title)}</b><small>${esc(x.topic)}</small></span></button>`).join('')}</div><div class="rail-progress"><span style="width:${progress}%"></span></div><div class="rail-note">Progress is completion only. Bidayaat does not grade your decisions.</div></aside></div></div></section>`);
}

function educatorView() {
  const members=state.roster||[]; const studentCount=members.filter(m=>m.role==='student').length; const completed=members.reduce((n,m)=>n+(m.completed||0),0);
  const codeFor=role=>state.codes.find(c=>c.target_role===role)?.code||'';
  const preview=state.demo;
  shell(`<section class="staff-shell"><div class="container"><div class="staff-head"><div><div class="eyebrow">${esc(state.institution?.name||'School workspace')}</div><h1>Learning at a glance</h1><p>See who has started and completed cases. Student decisions are not graded or ranked.</p></div><div class="topbar-end">${state.canEditContent||preview?`<button class="btn btn-outline btn-small" data-action="content">Manage case studies</button>`:''}<button class="btn btn-primary btn-small" data-action="rotate-codes">${preview?'Preview invite codes':'Refresh invite codes'}</button></div></div><div class="staff-layout"><section class="panel"><div class="stat-row"><div class="stat"><small>Students</small><b>${studentCount}</b></div><div class="stat"><small>Students with completions</small><b>${members.filter(m=>m.completed>0).length}</b></div><div class="stat"><small>Cases completed</small><b>${completed}</b></div></div><div class="panel-head"><h2>Student participation</h2><span class="pill">No grades or answer scores</span></div><div style="overflow-x:auto"><table class="learner-table"><thead><tr><th>Student</th><th>Path</th><th>Cases completed</th></tr></thead><tbody>${members.filter(m=>m.role==='student').map(m=>`<tr><td class="learner-name">${esc(m.display_name)}</td><td>${esc(m.level||'Not started')}</td><td>${m.completed||0}</td></tr>`).join('')||`<tr><td colspan="3" class="muted">No students have joined yet.</td></tr>`}</tbody></table></div></section><aside class="panel"><div class="panel-head"><h2>Invite your community</h2></div><p class="fine">Share the learner code with students. Staff can join with the educator code.</p><div class="code-box"><small>Student invite code</small><strong>${esc(codeFor('student')||'••••••••')}</strong><div class="code-actions"><button class="btn btn-small btn-outline" data-action="copy-code" data-value="student" ${codeFor('student')?'':'disabled'}>Copy code</button></div></div><div class="code-box"><small>Educator invite code</small><strong>${esc(codeFor('educator')||'••••••••')}</strong><div class="code-actions"><button class="btn btn-small btn-outline" data-action="copy-code" data-value="educator" ${codeFor('educator')?'':'disabled'}>Copy code</button></div></div><p class="fine">Invite codes add members to this institution only. Do not post them publicly.</p>${preview?'<button class="btn btn-outline btn-small" data-action="demo-student">Review the learner preview</button>':''}</aside></div></div></section>`);
}
function adminAccessView() {
  const localDemo = isLocalHost();
  const signedAs = state.session?.user?.email;
  const password = state.passwordSignIn;
  const signInForm = `<form data-form="admin" class="admin-login-form">
    <div class="field"><label for="admin-email">Admin email</label>
      <input id="admin-email" name="email" type="email" autocomplete="username" required maxlength="254" placeholder="name@company.com">
    </div>
    ${password ? `<div class="field"><label for="admin-password">Password</label>
      <input id="admin-password" name="password" type="password" autocomplete="current-password" required minlength="8">
    </div>` : ''}
    <p class="form-error hidden" role="alert" data-code-error></p>
    <button class="btn btn-primary btn-block" type="submit">${password ? 'Sign in with password' : 'Email me a code'}</button>
    <button class="btn btn-outline btn-block" type="button" data-action="login-method" data-value="${password ? 'email' : 'password'}">${password ? 'Use an email code instead' : 'Use a password instead'}</button>
  </form>`;
  app.innerHTML = `<header class="topbar admin-topbar">${brand()}<a class="nav-link" href="/">Back to Bidayaat</a></header>
    <main class="admin-gate"><section class="admin-gate-card">
      <div class="admin-gate-mark" aria-hidden="true">B</div>
      <p class="eyebrow">Bidayaat content team</p><h1>Admin sign in</h1>
      ${signedAs && !state.canEditContent ? `<div class="form-error" role="status">${esc(signedAs)} is signed in but does not have content-admin access.</div>` : ''}
      ${state.authError ? `<div class="form-error" role="alert">${esc(state.authError)}</div>` : ''}
      ${emailCode?.screen === 'admin' ? emailCodeForm() : signInForm}
      ${localDemo ? `<aside class="admin-demo-note"><b>Local demo credentials</b><span>Email: <code>${ADMIN_DEMO_EMAIL}</code></span><span>Password: <code>${ADMIN_DEMO_PASSWORD}</code></span><small>Choose “Use a password instead” to enter the local demo. Demo cases stay in this browser.</small></aside>` : ''}
    </section></main>`;
}
function caseInput(label,name,value='',options={}) {
  const {type='text',required=true,maxLength,min,max,step,placeholder=''}=options;
  const limits=[maxLength?`maxlength="${maxLength}"`:'',min!=null?`min="${min}"`:'',max!=null?`max="${max}"`:'',step?`step="${step}"`:''].filter(Boolean).join(' ');
  return `<div class="field"><label for="${name}">${label}</label><input id="${name}" name="${name}" type="${type}" ${required?'required':''} ${limits} ${placeholder?`placeholder="${esc(placeholder)}"`:''} value="${esc(value)}"></div>`;
}
function caseTextarea(label,name,value='',options={}) {
  const {required=true,maxLength,placeholder=''}=options;
  return `<div class="field wide"><label for="${name}">${label}</label><textarea id="${name}" name="${name}" ${required?'required':''} ${maxLength?`maxlength="${maxLength}"`:''} ${placeholder?`placeholder="${esc(placeholder)}"`:''}>${esc(value)}</textarea></div>`;
}
function caseEditorForm() {
  const item=state.editorCase,content=item?.content||{},companies=content.companies||[],data=content.data||[],choices=content.choices||[];
  const a=companies[0]||{},b=companies[1]||{},choiceA=choices[0]||{},choiceB=choices[1]||{};
  return `<section class="panel case-editor-panel"><div class="panel-head"><div><h2>${item?'Edit case details':'Case study details'}</h2><p>Fill in the situation, fictional market information, choices, and learning outcomes.</p></div></div><form data-form="case" class="case-editor-form">
    <section class="case-editor-section"><div class="case-editor-section-heading"><h3>Overview</h3><p>Set the title, topic, level, and the story students will read.</p></div><div class="case-editor-fields">
      ${caseInput('Case title','title',item?.title||'',{maxLength:100})}${caseInput('Topic','topic',item?.topic||'',{maxLength:80})}
      <div class="field"><label for="difficulty">Starting level</label><select id="difficulty" name="difficulty"><option value="beginner" ${item?.difficulty==='beginner'||!item?'selected':''}>Beginner</option><option value="intermediate" ${item?.difficulty==='intermediate'?'selected':''}>Intermediate</option><option value="advanced" ${item?.difficulty==='advanced'?'selected':''}>Advanced</option></select></div>
      ${caseInput('Estimated minutes','minutes',content.minutes??5,{type:'number',min:1,max:60,step:1})}
      ${caseTextarea('Situation','story',content.story||'',{maxLength:2400,placeholder:'Describe the fictional event and the information available to the learner.'})}
      ${caseTextarea('Decision prompt','prompt',content.prompt||'',{maxLength:240,placeholder:'What would you do? Why?'})}
    </div></section>
    <section class="case-editor-section"><div class="case-editor-section-heading"><h3>Fictional companies</h3><p>Add the market details and chart values learners will compare. Enter chart values as comma-separated numbers.</p></div>
      <div class="case-editor-company-grid"><div class="case-editor-block"><h4>Company A</h4><div class="case-editor-fields">${caseInput('Company name','company_a',a.name||'',{maxLength:80})}${caseInput('Symbol','symbol_a',a.symbol||'A',{required:false,maxLength:16})}${caseInput('Sector','sector_a',a.sector||'',{maxLength:80})}${caseInput('Fictional price','price_a',a.price||'',{maxLength:40})}${caseInput('Change (%)','change_a',a.change??-4,{type:'number',min:-100,max:1000,step:0.1})}${caseInput('Chart values','chart_a',(a.chart||[12,16,14,18,17,22]).join(','),{maxLength:120,placeholder:'12, 16, 14, 18, 17, 22'})}</div></div>
      <div class="case-editor-block"><h4>Company B</h4><div class="case-editor-fields">${caseInput('Company name','company_b',b.name||'',{maxLength:80})}${caseInput('Symbol','symbol_b',b.symbol||'B',{required:false,maxLength:16})}${caseInput('Sector','sector_b',b.sector||'',{maxLength:80})}${caseInput('Fictional price','price_b',b.price||'',{maxLength:40})}${caseInput('Change (%)','change_b',b.change??2,{type:'number',min:-100,max:1000,step:0.1})}${caseInput('Chart values','chart_b',(b.chart||[18,16,19,15,14,16]).join(','),{maxLength:120,placeholder:'18, 16, 19, 15, 14, 16'})}</div></div></div>
    </section>
    <section class="case-editor-section"><div class="case-editor-section-heading"><h3>Information to consider</h3><p>Give learners a few facts to help them compare the fictional situation.</p></div><div class="case-editor-fields">
      ${caseInput('Fact 1 label','data_label_a',data[0]?.[0]||'Starting balance',{maxLength:60})}${caseInput('Fact 1 value','data_value_a',data[0]?.[1]||'QAR 1,000',{maxLength:120})}
      ${caseInput('Fact 2 label','data_label_b',data[1]?.[0]||'Market event',{maxLength:60})}${caseInput('Fact 2 value','data_value_b',data[1]?.[1]||'Fictional event',{maxLength:120})}
    </div></section>
    <section class="case-editor-section"><div class="case-editor-section-heading"><h3>Student choices and outcomes</h3><p>Describe two possible decisions and what each one teaches. These are not scores or grades.</p></div>
      <div class="case-editor-company-grid"><div class="case-editor-block"><h4>Choice A</h4><div class="case-editor-fields">${caseInput('Choice title','choice_a',choiceA.title||'',{maxLength:120})}${caseInput('Choice detail','detail_a',choiceA.detail||'A possible path through this fictional case.',{maxLength:500})}${caseInput('Virtual outcome (QAR)','outcome_a',choiceA.value??900,{type:'number',min:0,max:10000000,step:1})}${caseTextarea('What happens','explanation_a',choiceA.explanation||'',{maxLength:1200,placeholder:'Explain the fictional outcome and the evidence behind it.'})}${caseTextarea('Another possible path','alternative_a',choiceA.alternative||'',{maxLength:800,placeholder:'Describe what a different choice could have changed.'})}</div></div>
      <div class="case-editor-block"><h4>Choice B</h4><div class="case-editor-fields">${caseInput('Choice title','choice_b',choiceB.title||'',{maxLength:120})}${caseInput('Choice detail','detail_b',choiceB.detail||'Another possible path through this fictional case.',{maxLength:500})}${caseInput('Virtual outcome (QAR)','outcome_b',choiceB.value??1050,{type:'number',min:0,max:10000000,step:1})}${caseTextarea('What happens','explanation_b',choiceB.explanation||'',{maxLength:1200,placeholder:'Explain the fictional outcome and the evidence behind it.'})}${caseTextarea('Another possible path','alternative_b',choiceB.alternative||'',{maxLength:800,placeholder:'Describe what a different choice could have changed.'})}</div></div></div>
    </section>
    <div class="case-editor-actions"><button type="button" class="btn btn-outline" data-action="cancel-case-form">Cancel</button><button class="btn btn-primary" type="submit">${item?'Save changes':'Save as draft'}</button></div>
    </form><p class="fine">Cases are saved as drafts until you publish them. Keep outcomes explanatory; do not add scores, pass marks, or learner rankings.</p></section>`;
}
function contentView() {
  const cases=state.cases;
  const adminActions=state.role==='content_admin'?(isAdminPath()?'<a class="btn btn-outline btn-small" href="/">Open website</a>':'<button class="btn btn-outline btn-small" data-action="home">Home</button>'):'<button class="btn btn-outline btn-small" data-action="educator">Back to institution</button>';
  if(state.editorOpen){
    shell(`<section class="staff-shell"><div class="container"><div class="staff-head"><div><div class="eyebrow">Case study editor</div><h1 id="case-editor-title">${state.editorCase?'Edit case study':'Upload case study'}</h1><p>Enter the content students will use in their learning case.</p></div><button class="btn btn-outline btn-small" data-action="cancel-case-form">Back to case studies</button></div>${caseEditorForm()}</div></section>`);
    if(state.editorCase)$('#difficulty').value=state.editorCase.difficulty;
    return;
  }
  shell(`<section class="staff-shell"><div class="container"><div class="staff-head"><div><div class="eyebrow">Bidayaat team</div><h1>Case study library</h1><p>Write, review, and publish the fictional cases used in learner practice.</p></div><div class="topbar-end">${adminActions}${state.canEditContent||state.role==='content_admin'?'<button class="btn btn-primary btn-small" data-action="upload-case">Upload case study</button>':''}</div></div><section class="panel"><div class="panel-head"><div><h2>Published and draft cases</h2><p class="fine">${cases.length} ${cases.length===1?'case':'cases'} in the library</p></div></div><div class="content-list">${cases.map(c=>`<div class="content-row"><div><b>${esc(c.title)}</b><small>${esc(c.topic)} · ${esc(c.difficulty)} · ${c.is_published?'Published':'Draft'}</small></div><span class="content-row-actions"><button class="btn btn-small btn-outline" data-action="edit-case" data-value="${esc(c.slug)}">Edit</button><button class="btn btn-small ${c.is_published?'btn-quiet':'btn-citrus'}" data-action="publish-case" data-value="${esc(c.slug)}">${c.is_published?'Unpublish':'Publish'}</button></span></div>`).join('')||'<div class="case-library-empty"><h3>No case studies yet</h3><p>Start with the case form and save your first draft.</p><button class="btn btn-primary btn-small" data-action="upload-case">Upload case study</button></div>'}</div></section></div></section>`);
}
function joinView() {
  shell(`<section class="level-shell"><div class="container"><div class="level-box"><div class="eyebrow">Connect to your institution</div><h1>Enter your invite code</h1><p>Your school or university shares a code so your learning and participation stay with the right institution.</p>${state.authError?`<div class="form-error" role="alert">${esc(state.authError)}</div>`:''}<form data-form="join"><div class="field" style="max-width:360px;margin:24px auto"><label for="join-code">School or educator code</label><input id="join-code" name="join_code" required maxlength="32" placeholder="Enter your code"></div><button class="btn btn-primary" type="submit">Join institution</button></form><div class="form-note">Need a code? Ask your teacher or school administrator.</div></div></div></section>`);
}

function render() {
  if(state.screen==='landing') return landing();
  if(state.screen==='admin') return adminAccessView();
  if(emailCode?.screen === state.screen) return shell(`<section class="level-shell"><div class="container"><div class="level-box"><h1>Check your email</h1>${emailCodeForm()}</div></div></section>`);
  if(state.screen==='auth') return authView();
  if(state.screen==='demo-name') return demoNameView();
  if(state.screen==='demo-signup') return demoSignupView();
  if(state.screen==='hook') return hookView();
  if(state.screen==='reveal') return revealView();
  if(state.screen==='level') return levelView();
  if(state.screen==='path') return pathView();
  if(state.screen==='case') return caseView();
  if(state.screen==='educator') return educatorView();
  if(state.screen==='content') return contentView();
  if(state.screen==='join') return joinView();
  return landing();
}
function workspace() {
  if (state.role === 'student') {
    if (state.session) return 'path';
    return state.learner.hook_completed ? (state.learner.level ? (state.demo ? 'demo-signup' : 'path') : 'level') : 'hook';
  }
  if (state.role === 'educator' || state.role === 'institution_admin') return 'educator';
  return state.canEditContent ? 'content' : 'join';
}

function screenRoute() {
  const screen = state.screen;
  const view = screen === 'auth' ? state.authMode : screen;
  const item = screen === 'case' ? state.activeCase?.slug : screen === 'content' ? state.editorCase?.slug : '';
  const preview = state.demo && !['landing', 'auth', 'demo-name'].includes(screen)
    ? (state.role === 'student' ? 'student' : state.role === 'content_admin' ? '' : 'educator') : '';
  return {view, item: item || '', preview};
}

function paintScreen({focus = true} = {}) {
  render();
  if (focus) {
    const heading = $(state.screen === 'auth' ? '#auth-title' : 'main h1');
    if (heading) {
      heading.tabIndex = -1;
      heading.focus({preventScroll: true});
    }
  }
}

function show(screen, {replace = false} = {}) {
  emailCode = null;
  if (state.session && isGuestRoute({view:screen === 'auth' ? state.authMode : screen})) {
    screen = workspace();
    replace = true;
  }
  if (state.demo && state.role === 'student' && ['path', 'case'].includes(screen)) screen = workspace();
  state.screen = screen;
  const url = routeURL(location.href, screenRoute());
  if (url.href !== location.href) history[replace ? 'replaceState' : 'pushState'](null, '', url);
  paintScreen();
  window.scrollTo(0, 0);
}

function finishEmailReturn() {
  emailReturn = '';
  state.authError = '';
  state.authNotice = '';
  return show(workspace(), {replace:true});
}

async function restoreLocation(initial = false) {
  if (isAdminPath()) {
    if ((state.demo && state.role === 'content_admin') || (state.session && state.canEditContent)) return show('content', {replace: true});
    state.screen='admin';state.authError='';return paintScreen({focus:!initial});
  }
  const url = new URL(location.href);
  const destination = emailReturnDestination(url) || (initial ? emailReturn : '');
  if (destination) {
    if (state.session) return finishEmailReturn();
    emailReturn = '';
    state.authMode = 'login';
    state.passwordSignIn = false;
    state.authError = 'That email link is no longer valid. Request a new sign-in code.';
    return show('auth', {replace:true});
  }
  const route = readRoute(url);
  if (state.session && isGuestRoute(route)) return show(workspace(), {replace:true});
  const current = screenRoute();
  if (!initial && route.view === current.view && route.item === current.item && route.preview === current.preview) return;
  emailCode = null;
  if (route.view === 'demo-name') {
    state.screen = 'demo-name';
    return paintScreen({focus: !initial});
  }
  if (route.preview) {
    const saved = demoStore();
    if (route.preview === 'student' && !saved?.learnerName) return show('demo-name', {replace: true});
    if (!saved) return show('landing', {replace: true});
    const role = route.preview === 'student' ? 'student' : 'institution_admin';
    if (!state.demo || state.role !== role) loadDemo(role);
  } else if (state.demo && !['landing', 'login', 'signup', 'demo-signup'].includes(route.view)) {
    state.demo = false;
    state.role = null;
    await supabaseReady;
    state.session = await currentSession();
    if (state.session) return loadCloud(true);
  }

  const {view, item} = route;
  if (view === 'demo-signup' || (state.demo && state.role === 'student' && ['path', 'case'].includes(view))) {
    if (view === 'demo-signup' && state.demo && workspace() === 'demo-signup') {
      state.screen = view;
      return paintScreen({focus: !initial});
    }
    return show(state.demo || state.session ? workspace() : 'demo-name', {replace: true});
  }
  const signed = state.demo || state.session;
  const canTeach = state.role === 'educator' || state.role === 'institution_admin';
  const needsStudent = ['hook', 'reveal', 'level', 'path', 'case'].includes(view);
  if (!['landing', 'login', 'signup'].includes(view) && !signed) {
    state.authMode = 'login';
    return show('auth', {replace: true});
  }
  if ((needsStudent && state.role !== 'student') || (view === 'educator' && !canTeach)
    || (view === 'content' && !state.canEditContent && !(canTeach && state.demo)) || (view === 'join' && state.role)) {
    return show(workspace(), {replace: true});
  }
  if (view === 'case') {
    state.activeCase = state.cases.find(entry => entry.is_published && entry.slug === item);
    if (!state.activeCase) return show('path', {replace: true});
    state.selectedChoice = progressFor(item)?.selected_choice_id || '';
  }
  if (view === 'content') {
    state.editorCase = state.cases.find(entry => entry.slug === item) || null;
    state.editorOpen = Boolean(state.editorCase);
  }
  if (view === 'reveal') {
    if (!state.learner.hook_choice) return show('hook', {replace: true});
    if (!state.demo && !state.surpriseRound.length) state.surpriseRound = nextSurpriseRound([]);
  }
  if (view === 'login' || view === 'signup') {
    state.authMode = view;
    state.passwordSignIn = false;
    state.authError = '';
    state.authNotice = '';
    state.screen = 'auth';
  } else {
    state.screen = view;
  }
  paintScreen({focus: !initial});
  if (view === 'landing' && location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
}

function loadDemo(role, learnerName) {
  const saved=role==='content_admin'?adminDemoStore():demoStore();
  state.demo=true;state.user=null;state.session=null;state.role=role;state.canEditContent=role==='content_admin';
  state.surpriseRound = [];
  state.surprise = saved?.surprise ?? null;
  state.membership = null;
  cloudLoadedUserId = '';
  state.profile={display_name:role === 'student' ? (learnerName ?? saved.learnerName) : 'Amina Al-Kuwari'};
  state.institution={id:'demo-institution',name:role==='student'?'Doha Learning Centre':'Doha Learning Centre'};
  state.cases=saved?.cases?.length?saved.cases:structuredClone(seedCases);
  state.progress=saved?.progress||[];
  state.learner=saved?.learner||{hook_completed:false,hook_choice:'',familiarity:2,level:null};
  if(role==='institution_admin'||role==='educator'){
    state.roster=[{display_name:'Amira Hassan',role:'student',level:'Beginner',completed:2},{display_name:'Omar Ali',role:'student',level:'Some familiarity',completed:1},{display_name:'Lina Noor',role:'student',level:'New to investing',completed:0}];
    state.codes=[{target_role:'student',code:'BIDAYAAT-LEARN'},{target_role:'educator',code:'BIDAYAAT-TEAM'}];
  }
  saveDemo();
}
function caseDataFromRow(row) { return {slug:row.slug,title:row.title,topic:row.topic,difficulty:row.difficulty,order_index:row.order_index,is_published:row.is_published,content:row.content,id:row.id}; }
async function currentSession() {
  if(!supabase)return null;
  const {data,error}=await supabase.auth.getSession();if(error)throw error;
  return data.session?.user.is_anonymous ? null : data.session;
}
async function loadCloud(restore = false) {
  if(!supabase || !state.session?.user || cloudLoading) return;
  const loadingUser=state.session.user.id;
  if(cloudLoadedUserId===loadingUser && state.role)return;
  cloudLoading=true;
  try {
    await loadCloudData();
    if (restore) await restoreLocation(true);
    else show(workspace());
  } finally { cloudLoading=false; }
}
async function loadCloudData() {
  state.demo=false;state.user=state.session.user;state.profile=null;state.membership=null;state.institution=null;state.progress=[];state.roster=[];state.codes=[];
  state.canEditContent=state.user.app_metadata?.role==='content_admin';
  const userId=state.user.id;
  const [profileResult,membershipResult]=await Promise.all([
    supabase.from('bidayaat_profiles').select('display_name').eq('user_id',userId).maybeSingle(),
    supabase.from('bidayaat_institution_members').select('institution_id,role').eq('user_id',userId).order('created_at',{ascending:true})
  ]);
  if(profileResult.error)throw profileResult.error;
  if(membershipResult.error)throw membershipResult.error;
  state.profile=profileResult.data||{display_name:state.user.user_metadata?.display_name||'Learner'};
  let memberships=membershipResult.data||[];
  const intent = JSON.parse(sessionStorage.getItem(PENDING) || 'null');
  if (intent && intent.email === state.user.email?.toLowerCase()) {
    const {error} = intent.kind === 'create-institution'
      ? await supabase.rpc('bidayaat_create_institution', {p_name: intent.name})
      : await supabase.rpc('bidayaat_join_institution', {p_code: intent.code});
    if (error && error.code !== 'P0001') throw error;
    sessionStorage.removeItem(PENDING);
    if (error) state.authError = error.message;
    else memberships = await reloadMemberships(userId);
  }
  if(!memberships.length && state.canEditContent){
    const result=await supabase.from('bidayaat_case_studies').select('id,slug,title,topic,difficulty,order_index,is_published,content').order('order_index');
    if(result.error)throw result.error;state.cases=(result.data||[]).map(caseDataFromRow);state.role='content_admin';state.institution={name:'Bidayaat content team'};cloudLoadedUserId=userId;return;
  }
  if (!memberships.length) {
    const {data, error} = await supabase.from('bidayaat_learner_state').select('independent').eq('user_id', userId).maybeSingle();
    if (error) throw error;
    const localSignup = JSON.parse(localStorage.getItem(DEMO_SIGNUP) || 'null');
    const matching = localSignup && localSignup.email === state.user.email?.toLowerCase() && localSignup.expires > Date.now();
    const {familiarity, hook_choice: choice} = (matching ? localSignup : state.user.user_metadata?.bidayaat_onboarding) || {};
    let independent = data?.independent;
    if (!independent && Number.isInteger(familiarity) && familiarity >= 0 && familiarity <= 10 && ['a', 'b'].includes(choice)) {
      const {error: enrollmentError} = await supabase.rpc('bidayaat_start_independent_learning', {
        p_familiarity: familiarity, p_hook_choice: choice,
      });
      if (enrollmentError) throw enrollmentError;
      independent = true;
    }
    if (matching) localStorage.removeItem(DEMO_SIGNUP);
    if (independent) {
      state.role = 'student';
      await loadStudentData();
      cloudLoadedUserId = userId;
      return;
    }
  }
  if(!memberships.length){state.role=null;state.membership=null;state.institution=null;cloudLoadedUserId=userId;return}
  state.membership=memberships[0];state.role=state.membership.role;
  const institutionResult=await supabase.from('bidayaat_institutions').select('id,name').eq('id',state.membership.institution_id).single();
  if(institutionResult.error)throw institutionResult.error;
  state.institution=institutionResult.data;
  if(state.role==='student'){
    await loadStudentData();
  } else {
    await loadInstitutionData();
  }
  cloudLoadedUserId=userId;
}
async function reloadMemberships(userId) {
  const {data,error}=await supabase.from('bidayaat_institution_members').select('institution_id,role').eq('user_id',userId).order('created_at',{ascending:true});
  if(error)throw error;return data||[];
}
async function loadStudentData() {
  const [learnerResult,casesResult,progressResult]=await Promise.all([
    supabase.from('bidayaat_learner_state').select('hook_completed,hook_choice,familiarity,level,current_case').eq('user_id',state.user.id).maybeSingle(),
    supabase.from('bidayaat_case_studies').select('id,slug,title,topic,difficulty,order_index,is_published,content').eq('is_published',true).order('order_index'),
    supabase.from('bidayaat_case_progress').select('case_id,selected_choice_id,is_completed,completed_at,bidayaat_case_studies!inner(slug)').eq('user_id',state.user.id)
  ]);
  for(const result of [learnerResult,casesResult,progressResult])if(result.error)throw result.error;
  state.learner=learnerResult.data||{hook_completed:false,hook_choice:null,familiarity:2,level:null,current_case:null};
  state.cases=(casesResult.data||[]).map(caseDataFromRow);
  state.progress=(progressResult.data||[]).map(p=>({case_id:p.case_id,case_slug:p.bidayaat_case_studies.slug,selected_choice_id:p.selected_choice_id,is_completed:p.is_completed}));
  if(!learnerResult.data){const {error}=await supabase.from('bidayaat_learner_state').insert({user_id:state.user.id});if(error)throw error}
}
async function loadInstitutionData() {
  const institutionId=state.membership.institution_id;
  const [roster, invites] = await Promise.all([
    supabase.rpc('bidayaat_institution_roster', {p_institution_id: institutionId}),
    supabase.from('bidayaat_institution_invites').select('target_role,code').eq('institution_id', institutionId),
  ]);
  if (roster.error) throw roster.error;
  if (invites.error) throw invites.error;
  state.roster = (roster.data || []).map(member => ({
    display_name: member.display_name,
    role: 'student',
    level: 'Learning path',
    completed: Number(member.completed),
  }));
  state.codes = invites.data || [];
  if(state.canEditContent){
    const cases=await supabase.from('bidayaat_case_studies').select('id,slug,title,topic,difficulty,order_index,is_published,content').order('order_index');
    if(!cases.error)state.cases=(cases.data||[]).map(caseDataFromRow);
  }
}
async function loadAdminWorkspace(session) {
  const user=session.user;
  state.demo=false;state.session=session;state.user=user;state.role='content_admin';state.canEditContent=true;
  state.profile={display_name:user.user_metadata?.display_name||user.email?.split('@')[0]||'Bidayaat admin'};
  state.membership=null;state.institution={name:'Bidayaat content team'};state.progress=[];state.roster=[];state.codes=[];
  const {data,error}=await supabase.from('bidayaat_case_studies').select('id,slug,title,topic,difficulty,order_index,is_published,content').order('order_index');
  if(error)throw error;
  state.cases=(data||[]).map(caseDataFromRow);cloudLoadedUserId=user.id;
}

async function signOut() {
  if (state.demo) {
    if(state.role==='content_admin')sessionStorage.removeItem(ADMIN_DEMO_SESSION);
    else localStorage.removeItem(STORAGE);
  } else if (supabase) {
    const {error} = await supabase.auth.signOut();
    if (error) return toast(error.message);
  }
  Object.assign(state, {demo:false, user:null, session:null, role:null, canEditContent:false,
    profile:null, membership:null, institution:null, progress:[], learner:{}, editorCase:null, editorOpen:false, activeCase:null});
  cloudLoadedUserId = '';
  show(isAdminPath()?'admin':'landing', {replace: true});
}
async function submitAdminLogin(form) {
  state.authError='';state.authNotice='';
  const values=new FormData(form),email=String(values.get('email')||'').trim(),password=String(values.get('password')||'');
  if(email.toLowerCase()===ADMIN_DEMO_EMAIL){
    if(isLocalHost()&&password===ADMIN_DEMO_PASSWORD){
      if(state.session&&supabase)await supabase.auth.signOut();
      sessionStorage.setItem(ADMIN_DEMO_SESSION,'1');loadDemo('content_admin');state.importPreview=null;return show('content',{replace:true});
    }
    state.authError=isLocalHost()?'The local demo password is incorrect.':'Local demo credentials are available only on this computer.';
    return render();
  }
  if(!supabase){state.authError='Supabase sign in is not configured. On this computer, use the local demo credentials below.';return render()}
  try{
    const {data,error}=await supabase.auth.signInWithPassword({email,password});if(error)throw error;
    await finishAdminSignIn(data.session);
  }catch(error){state.authError=error.message||'Sign in failed. Check the email and password, then try again.';render()}
}
async function finishAdminSignIn(session) {
  if (session?.user?.app_metadata?.role !== 'content_admin') {
    await supabase.auth.signOut({scope:'local'});
    state.session = null;
    state.user = null;
    throw new Error('This account is not approved for content-admin access.');
  }
  await loadAdminWorkspace(session);
  state.importPreview = null;
  show('content', {replace:true});
}

async function submitAuth(form) {
  if (state.authMode === 'signup' || !state.passwordSignIn) return requestEmailCode(form);
  const {email, password} = Object.fromEntries(new FormData(form));
  state.authError = '';
  try {
    if (!supabase) throw new Error('Sign-in is unavailable right now. Please try again.');
    const {data,error} = await supabase.auth.signInWithPassword({email:email.trim(),password});
    if (error) throw error;
    state.session = data.session;
    await loadCloud();
  } catch(error) {
    state.authError = error.message || 'Could not sign in.';
    refreshAuth('#email');
  }
}

function institutionSignup(fields) {
  const name = fields.display_name.trim();
  if (!name) throw new Error('Enter your name to continue.');
  if (fields.account_role === 'staff' && fields.staff_mode === 'create') {
    const institution = fields.institution_name.trim();
    if (institution.length < 2) throw new Error('Enter your school or university name.');
    return {name, intent:{kind:'create-institution',name:institution}};
  }
  const code = fields.join_code.trim().toUpperCase();
  if (!code) throw new Error('Enter your institution invite code.');
  return {name, intent:{kind:'join-institution',code}};
}

async function deliverEmailCode({email, options}) {
  await supabaseReady;
  if (!supabase) throw new Error('Email sign-in is unavailable right now. Please try again.');
  const {error} = await supabase.auth.signInWithOtp({email, options});
  if (error) throw error;
}

async function requestEmailCode(form) {
  const field = form.elements.namedItem('email');
  if (!field.reportValidity()) return;
  const buttons = [...form.querySelectorAll('button[type="submit"]')];
  if (buttons.some(button => button.disabled)) return;
  const feedback = $('[data-code-error]', form);
  feedback.classList.add('hidden');
  buttons.forEach(button => {button.disabled = true;});
  const email = field.value.trim().toLowerCase();
  const challenge = {email, form, screen:state.screen, options:{shouldCreateUser:false}};
  try {
    if (form.dataset.form === 'demo-signup') {
      const name = form.elements.namedItem('name').value.trim();
      if (!name) throw new Error('Enter your name to continue.');
      const {familiarity, hook_choice} = state.learner;
      challenge.onboarding = {familiarity, hook_choice};
      challenge.options = {shouldCreateUser:true, data:{display_name:name,bidayaat_onboarding:challenge.onboarding}};
    } else if (form.dataset.form === 'auth' && state.authMode === 'signup') {
      const {name, intent} = institutionSignup(Object.fromEntries(new FormData(form)));
      challenge.intent = intent;
      challenge.options = {shouldCreateUser:true, data:{display_name:name}};
    }
    await deliverEmailCode(challenge);
    if (!form.isConnected) return;
    emailCode = challenge;
    state.authError = '';
    state.authNotice = '';
    render();
    $('#email-code').focus();
  } catch (error) {
    feedback.textContent = error.message || 'Could not send a verification code.';
    feedback.classList.remove('hidden');
  } finally {
    buttons.forEach(button => {button.disabled = false;});
  }
}

async function submitEmailCode(form, resend) {
  const challenge = emailCode;
  const buttons = [...form.querySelectorAll('button')];
  if (!challenge || buttons.some(button => button.disabled)) return;
  const field = form.elements.namedItem('code');
  const {email, screen, intent, onboarding, options} = challenge;
  const feedback = $('[data-code-error]', form);
  const notice = $('[data-code-notice]', form);
  feedback.classList.add('hidden');
  notice.classList.add('hidden');
  buttons.forEach(button => {button.disabled = true;});
  try {
    if (resend) {
      await deliverEmailCode(challenge);
      field.value = '';
      notice.textContent = 'A new code was sent. Use the most recent email.';
      notice.classList.remove('hidden');
      field.focus();
      return;
    }
    const {data,error} = await supabase.auth.verifyOtp({email,token:field.value.trim(),type:'email'});
    if (error) throw error;
    if (!data.session?.user) throw new Error('Could not start a signed-in session.');
    emailCode = null;
    if (screen === 'admin') {
      await finishAdminSignIn(data.session);
      return;
    }
    if (intent) sessionStorage.setItem(PENDING, JSON.stringify({...intent,email}));
    if (onboarding) {
      localStorage.setItem(DEMO_SIGNUP, JSON.stringify({...onboarding,email,expires:Date.now()+86400000}));
      if (state.demo && state.profile) {
        state.profile.display_name = options.data.display_name;
        saveDemo();
      }
    }
    state.session = data.session;
    await loadCloud();
  } catch (error) {
    const message = error.code === 'otp_expired'
      ? 'That code is invalid or has expired. Try again or request a new code.'
      : error.message || 'Could not verify your email.';
    if (emailCode) {
      feedback.textContent = message;
      feedback.classList.remove('hidden');
    } else {
      state.authError = message;
      if (state.session && screen !== 'admin') show('join', {replace:true});
      else render();
    }
  } finally {
    buttons.forEach(button => {button.disabled = false;});
  }
}

async function joinInstitution(form) {
  const code=String(new FormData(form).get('join_code')||'').trim().toUpperCase();if(!code)return;
  if(state.demo){toast('Invite codes are not connected in preview mode.');return}
  state.authError='';
  try{const {error}=await supabase.rpc('bidayaat_join_institution',{p_code:code});if(error)throw error;await loadCloud()}
  catch(error){state.authError=error.message||'That code could not be used. Check it with your school.';render()}
}
async function updateLearner(values) {
  const learner = {...state.learner, ...values};
  if (!state.demo) {
    const {error} = await supabase.from('bidayaat_learner_state').upsert({user_id:state.user.id, ...learner}, {onConflict:'user_id'});
    if (error) throw error;
  }
  state.learner = learner;
  if (state.demo) saveDemo();
}
async function markCaseComplete(caseItem,choice) {
  const record={case_id:caseItem.id,case_slug:caseItem.slug,selected_choice_id:choice.id,is_completed:true};
  if(state.demo){const idx=state.progress.findIndex(p=>p.case_slug===caseItem.slug);if(idx>=0)state.progress[idx]=record;else state.progress.push(record);saveDemo();return}
  const {error}=await supabase.from('bidayaat_case_progress').upsert({user_id:state.user.id,case_id:caseItem.id,selected_choice_id:choice.id,is_completed:true,completed_at:new Date().toISOString()},{onConflict:'user_id,case_id'});
  if(error)throw error;
  const idx=state.progress.findIndex(p=>p.case_slug===caseItem.slug);if(idx>=0)state.progress[idx]=record;else state.progress.push(record);
}
function levelSave() {
  const familiarity=Number($('#familiarity')?.value||2),level=levelFor(familiarity);
  updateLearner({familiarity,level}).then(()=>show('path')).catch(error=>toast(error.message||'Your starting point could not be saved.'));
}
function editCase(slug) {
  state.editorCase = state.cases.find(c => c.slug === slug) || null;
  state.editorOpen = Boolean(state.editorCase);
  show('content');
  const heading = $('#case-editor-title');
  heading?.focus({preventScroll: true});
  heading?.scrollIntoView({block: 'start'});
}
function chartValues(raw, label) {
  const values=String(raw||'').split(',').map(value=>Number(value.trim()));
  if(values.length<2||values.length>12||values.some(value=>!Number.isFinite(value)||value<0||value>1000000))throw new Error(`${label} needs 2 to 12 numbers between 0 and 1,000,000.`);
  return values;
}
function makeRichCase(form) {
  const fd=new FormData(form),get=name=>String(fd.get(name)||'').trim(),num=name=>Number(fd.get(name));
  const title=get('title'),topic=get('topic'),difficulty=get('difficulty'),story=get('story'),prompt=get('prompt');
  const suffix=(crypto.randomUUID?.()||`${Date.now()}-${Math.random()}`).slice(0,8);
  const titleSlug=title.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/(^-|-$)/g,'');
  const slug=(state.editorCase?.slug||`${titleSlug||'case'}-${suffix}`).slice(0,96);
  const previous = state.editorCase?.content || {};
  const existingChoices = previous.choices || [];
  const existingCompanies = previous.companies || [];
  const choices=[{id:existingChoices[0]?.id || 'choice-a',title:get('choice_a'),detail:get('detail_a'),value:num('outcome_a'),explanation:get('explanation_a'),alternative:get('alternative_a')},{id:existingChoices[1]?.id || 'choice-b',title:get('choice_b'),detail:get('detail_b'),value:num('outcome_b'),explanation:get('explanation_b'),alternative:get('alternative_b')}];
  if(choices.some(choice=>!choice.title||!choice.explanation||!choice.alternative||!Number.isFinite(choice.value)||choice.value<0||choice.value>10000000))throw new Error('Complete both choices, explanations, and virtual outcomes.');
  choices.push(...existingChoices.slice(2));
  const companies=[{name:get('company_a'),symbol:get('symbol_a')||'A',sector:get('sector_a'),price:get('price_a'),change:num('change_a'),chart:chartValues(get('chart_a'),'Company A chart')},{name:get('company_b'),symbol:get('symbol_b')||'B',sector:get('sector_b'),price:get('price_b'),change:num('change_b'),chart:chartValues(get('chart_b'),'Company B chart')}];
  if(companies.some(company=>!company.name||!company.sector||!company.price||!Number.isFinite(company.change)||company.change < -100||company.change>1000))throw new Error('Complete both fictional companies and their changes.');
  const data=[[get('data_label_a'),get('data_value_a')],[get('data_label_b'),get('data_value_b')]];
  if(data.some(point=>!point[0]||!point[1]))throw new Error('Complete both case data points.');
  companies.push(...existingCompanies.slice(2));
  data.push(...(previous.data || []).slice(2));
  const minutes=num('minutes');if(!Number.isInteger(minutes)||minutes<1||minutes>60)throw new Error('Estimated minutes must be a whole number from 1 to 60.');
  const item={...(state.editorCase||{}),slug,title,topic,difficulty,order_index:state.editorCase?.order_index??state.cases.length+1,is_published:state.editorCase?.is_published||false,content:{...previous,minutes,story,prompt,companies,data,choices}};
  const wasPublished=Boolean(state.editorCase?.is_published),savedMessage=state.editorCase?(wasPublished?'Case updated.':'Draft updated.'):'Draft saved in this browser.';
  if(state.demo){const i=state.cases.findIndex(c=>c.slug===slug);if(i>=0)state.cases[i]=item;else state.cases.push(item);state.editorCase=null;state.editorOpen=false;saveDemo();show('content');toast(savedMessage);return}
  const payload={slug,title,topic,difficulty,order_index:item.order_index,is_published:item.is_published,content:item.content};
  const request=state.editorCase?supabase.from('bidayaat_case_studies').update(payload).eq('id',state.editorCase.id):supabase.from('bidayaat_case_studies').insert({...payload,created_by:state.user.id});
  request.select('id,slug,title,topic,difficulty,order_index,is_published,content').single().then(({data,error})=>{if(error)throw error;const idx=state.cases.findIndex(c=>c.slug===slug);if(idx>=0)state.cases[idx]=caseDataFromRow(data);else state.cases.push(caseDataFromRow(data));state.editorCase=null;state.editorOpen=false;show('content');toast(wasPublished?'Case updated.':'Draft saved.');}).catch(error=>toast(error.message||'The case could not be saved.'));
}
async function publishCase(slug) {
  const item=state.cases.find(c=>c.slug===slug);if(!item)return;
  const publish=!item.is_published;
  if(state.demo){item.is_published=publish;saveDemo();render();toast(publish?'Case published in this browser.':'Case moved back to draft.');return}
  const {data,error}=await supabase.from('bidayaat_case_studies').update({is_published:publish}).eq('id',item.id).select('id').maybeSingle();
  if(error)throw error;if(!data){toast('The case could not be changed.');return}item.is_published=publish;render();toast(publish?'Case published.':'Case moved back to draft.');
}
async function rotateCodes() {
  if(state.demo){toast('Preview invite codes: BIDAYAAT-LEARN and BIDAYAAT-TEAM.');return}
  if(state.role!=='institution_admin'){toast('Ask your institution admin to refresh invite codes.');return}
  const result=await supabase.rpc('bidayaat_rotate_invites',{p_institution_id:state.membership.institution_id});
  if(result.error){toast(result.error.message);return}
  await loadInstitutionData();render();toast('Invite codes refreshed.');
}
async function saveCaseProgress() {
  const item=state.activeCase,choice=(contentOf(item).choices||[]).find(x=>x.id===state.selectedChoice);if(!choice)return;
  try {
    await markCaseComplete(item, choice);
    if (state.screen !== 'case' || state.activeCase !== item) return;
    render();
    const outcome = $('#case-outcome');
    outcome?.focus({preventScroll:true});
    outcome?.scrollIntoView({block:'start'});
  }
  catch(error){toast(error.message||'Your progress could not be saved.');}
}

app.addEventListener('click',async event=>{
  const button=event.target.closest('[data-action]');if(!button)return;const action=button.dataset.action,value=button.dataset.value;
  try{
    if(action==='home'){event.preventDefault();return show('landing')}
    if(action==='signup'){state.authMode='signup';state.authError='';state.authNotice='';return show('auth')}
    if(action==='login'){state.authMode='login';state.passwordSignIn=false;state.authError='';state.authNotice='';return show('auth')}
    if(action==='auth-mode'){state.authMode=value;state.passwordSignIn=false;state.authError='';state.authNotice='';return show('auth')}
    if(action==='choose-role'){const input=$('#role-choice');if(input)input.value=value;state.authError='';return refreshAuth('[data-action="choose-role"][aria-pressed="true"]')}
    if(action==='login-method'){state.passwordSignIn=value==='password';state.authError='';state.authNotice='';return refreshAuth(isAdminPath()?'#admin-email':'#email')}
    if(action==='edit-code-email' && emailCode){
      const {form, email} = emailCode;
      emailCode = null;
      render();
      $(`form[data-form="${form.dataset.form}"]`).replaceWith(form);
      const field = form.elements.namedItem('email');
      field.value = email;
      field.focus();
      return;
    }
    if(action==='demo-student')return show('demo-name');
    if(action==='educator-preview'){if(!state.session)loadDemo('institution_admin');return show(workspace())}
    if(action==='join'){return show('join')}
    if(action==='signout'){return signOut()}
    if(action==='hook-choice'){
      if (state.demo && state.learner.hook_completed && state.learner.hook_choice === value) return show('reveal');
      if (!marketSurprises[value]) return;
      button.disabled = true;
      try {
        state.surpriseRound = [];
        state.surprise = pickSurprise(value, state.surprise);
        await updateLearner({hook_choice:value, hook_completed:true});
        return show('reveal');
      } finally {
        button.disabled = false;
      }
    }
    if(action==='demo-signup'){
      const familiarity = state.learner.familiarity ?? 2;
      await updateLearner({familiarity, level:state.learner.level ?? levelFor(familiarity)});
      return show('demo-signup');
    }
    if(action==='another-surprise'){
      if (!state.session || state.demo) return;
      state.surpriseRound = nextSurpriseRound(state.surpriseRound);
      render();
      $('[data-action="another-surprise"]')?.focus({preventScroll:true});
      return;
    }
    if(action==='save-level'){return levelSave()}
    if(action==='change-level'){return show('level')}
    if(action==='path'){return show('path')}
    if(action==='market-surprises'){
      if (!state.session || state.role !== 'student' || !state.learner.hook_choice) return;
      if (!state.surpriseRound.length) state.surpriseRound = nextSurpriseRound([]);
      return show('reveal');
    }
    if(action==='open-case'){return openCase(value)}
    if(action==='choose'){
      if(progressFor(state.activeCase.slug)?.is_completed)return;
      state.selectedChoice=value;
      render();
      $('.choice[aria-pressed="true"]')?.focus({preventScroll:true});
      return;
    }
    if(action==='submit-choice'){if(!state.selectedChoice)return;return saveCaseProgress()}
    if(action==='next-case'){if(value)return openCase(value);return show('path')}
    if(action==='educator'){if(state.role==='student'){toast('This view is for school staff.');return}return show('educator')}
    if(action==='content'){if(!state.demo&&!state.canEditContent){toast('Content editor access is managed by Bidayaat.');return}state.editorCase=null;state.editorOpen=false;return show('content')}
    if(action==='upload-case'){
      if(!state.canEditContent&&state.role!=='content_admin'){toast('Content editor access is managed by Bidayaat.');return}
      state.editorCase=null;state.editorOpen=true;show('content');$('#case-editor-title')?.focus({preventScroll:true});return;
    }
    if(action==='cancel-case-form'){state.editorCase=null;state.editorOpen=false;return show('content')}
    if(action==='edit-case'){return editCase(value)}
    if(action==='publish-case'){return publishCase(value)}
    if(action==='rotate-codes'){return rotateCodes()}
    if(action==='copy-code'){const code=state.codes.find(c=>c.target_role===value)?.code;if(code)await navigator.clipboard.writeText(code);toast(code?'Invite code copied.':'No code available.');return}
  } catch(error) { console.error(error);toast(error.message||'That action could not be completed.'); }
});
bindMarketChartEvents(app);
app.addEventListener('submit',event=>{
  const form=event.target.closest('[data-form]');if(!form)return;event.preventDefault();
  if (state.session && ['demo-name', 'demo-signup'].includes(form.dataset.form)) return show(workspace(), {replace:true});
  if(form.dataset.form==='demo-name'){
    const field = form.elements.namedItem('name');
    const name = field.value.trim();
    if (!name) {
      field.setCustomValidity('Enter your name to continue.');
      field.reportValidity();
      return;
    }
    loadDemo('student', name);
    return show('hook');
  }
  if(form.dataset.form==='demo-signup')return requestEmailCode(form);
  if(form.dataset.form==='admin')return state.passwordSignIn ? submitAdminLogin(form) : requestEmailCode(form);
  if(form.dataset.form==='auth')return submitAuth(form);
  if(form.dataset.form==='email-code')return submitEmailCode(form, event.submitter?.value==='resend');
  if(form.dataset.form==='join')return joinInstitution(form);
  if(form.dataset.form==='case'){try{return makeRichCase(form)}catch(error){toast(error.message||'Check the case details and try again.')}}
});
app.addEventListener('input',event=>{
  if(event.target.id==='demo-name')event.target.setCustomValidity('');
  if(event.target.id==='familiarity'){
    const value=Number(event.target.value),level=levelFor(value);const label=$('#slider-value');if(label)label.textContent=value;
    document.querySelectorAll('.level-band').forEach(el=>el.classList.toggle('active',el.dataset.level===level));
  }
});
app.addEventListener('change',event=>{
  if(event.target.id==='staff-mode')refreshAuth('#staff-mode');
});

window.addEventListener('popstate', () => {
  restoreLocation().catch(error => toast(error.message || 'This page could not be restored.'));
});

async function init() {
  const initialURL = new URL(location.href);
  emailReturn = emailReturnDestination(initialURL);
  const confirmingSignup = initialURL.searchParams.has('code')
    || initialURL.hash.includes('access_token=') || Boolean(sessionStorage.getItem(PENDING));
  const initialRoute = readRoute(initialURL);
  const adminRoute=isAdminPath();
  await supabaseReady;
  if(adminRoute){
    const localSession=isLocalHost()&&sessionStorage.getItem(ADMIN_DEMO_SESSION)==='1'&&adminDemoStore();
    if(localSession){loadDemo('content_admin');return show('content',{replace:true})}
    if(supabase){
      try{
        state.session=await currentSession();
        if(state.session?.user?.app_metadata?.role==='content_admin'){
          await loadAdminWorkspace(state.session);return show('content',{replace:true});
        }
      }catch(error){state.authError=error.message||'The admin account could not be loaded.'}
    }
    state.screen='admin';return render();
  }
  if (supabase) {
    try {
      state.session = await currentSession();
      if (state.session) await loadCloud(Boolean(emailReturn) || initialRoute.view === 'reveal' || !confirmingSignup);
    } catch (error) {
      state.authError = error.message || 'Your account could not be loaded.';
      console.error('Bidayaat connection unavailable:', state.authError);
      if (state.session) return show('join', {replace: true});
    }
    supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'INITIAL_SESSION') return;
      const hadSession = Boolean(state.session);
      state.session = session?.user.is_anonymous ? null : session;
      if (state.session) {
        setTimeout(() => loadCloud(Boolean(emailReturn)).catch(error => {
          state.authError = error.message || 'Your account could not be loaded.';
          show('join', {replace: true});
        }), 0);
      } else if (event === 'SIGNED_OUT' && hadSession) {
        state.user = null;
        state.role = null;
        state.canEditContent = false;
        state.profile = null;
        cloudLoadedUserId = '';
        show('landing', {replace: true});
      }
    });
    if (state.session) return;
  }
  await restoreLocation(true);
}
init();
