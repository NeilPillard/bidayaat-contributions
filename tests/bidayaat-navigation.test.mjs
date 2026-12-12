import assert from 'node:assert/strict';
import test from 'node:test';
import { emailReturnDestination, isGuestRoute, requiresAccount, readRoute, routeURL } from '../public/bidayaat-navigation.js';

test('case URLs preserve the selected case and preview when followed or reloaded', () => {
  const route = {view: 'case', item: 'diversification-first', preview: 'student'};
  const url = routeURL('https://bidayaat.example/?source=school#for-schools', route);
  assert.deepEqual(readRoute(url), route);
  assert.equal(url.searchParams.get('source'), 'school');
  assert.equal(url.hash, '');
  assert.equal(routeURL(url, {view: 'landing'}).href, 'https://bidayaat.example/?source=school');
});

test('unknown views and preview roles do not become application routes', () => {
  const url = new URL('https://bidayaat.example/?view=unknown&preview=admin');
  assert.deepEqual(readRoute(url), {view: 'landing', item: '', preview: ''});
});

test('legacy account-creation links open sign-in instead', () => {
  const route = readRoute(new URL('https://bidayaat.example/?view=signup'));
  assert.equal(route.view, 'login');
  assert.equal(isGuestRoute(route), true);
});

test('retired name and extra-challenge links return to the homepage', () => {
  for (const view of ['demo-name', 'hook']) {
    const route = readRoute(new URL(`https://bidayaat.example/?view=${view}`));
    assert.equal(route.view, 'landing');
    assert.equal(isGuestRoute(route), true);
  }
});

test('financial literacy and account creation preserve their public preview routes', () => {
  for (const view of ['level', 'demo-signup']) {
    const route = {view, item: '', preview: 'student'};
    const url = routeURL('https://bidayaat.example/', route);
    assert.deepEqual(readRoute(url), route);
    assert.equal(isGuestRoute(route), true);
  }
});

test('email returns preserve a safe destination and clean up authentication parameters', () => {
  assert.equal(emailReturnDestination(new URL('https://bidayaat.example/?view=email-link&item=reveal')), 'reveal');
  assert.equal(emailReturnDestination(new URL('https://bidayaat.example/?view=email-link&item=path')), 'path');
  assert.equal(emailReturnDestination(new URL('https://bidayaat.example/?view=reveal#access_token=test')), 'reveal');
  assert.equal(emailReturnDestination(new URL('https://bidayaat.example/?view=reveal')), '');
  assert.equal(routeURL('https://bidayaat.example/?view=email-link&item=reveal&code=test', {view:'reveal'}).search, '?view=reveal');
});

test('classroom links are public while practice and account features remain gated', () => {
 for(const view of ['profile','path','case','market','reveal','content']){
  assert.equal(requiresAccount(view),true);
  assert.equal(isGuestRoute({view,preview:'student'}),false);
 }
 assert.equal(requiresAccount('classrooms'),false);
 assert.equal(requiresAccount('join'),false);
 for(const view of ['landing','investment','level','demo-signup','login','educator','classrooms']){
  assert.equal(requiresAccount(view),false);
  assert.equal(isGuestRoute({view}),true);
 }
});
