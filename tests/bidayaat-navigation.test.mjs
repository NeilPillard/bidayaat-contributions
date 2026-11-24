import assert from 'node:assert/strict';
import test from 'node:test';
import { emailReturnDestination, isGuestRoute, readRoute, routeURL } from '../public/bidayaat-navigation.js';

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

test('demo onboarding is a public history entry before any student preview exists', () => {
  const url = routeURL('https://bidayaat.example/?view=path&preview=student', {view: 'demo-name'});
  assert.equal(url.href, 'https://bidayaat.example/?view=demo-name');
  assert.deepEqual(readRoute(url), {view: 'demo-name', item: '', preview: ''});
});

test('email returns preserve a safe destination and clean up authentication parameters', () => {
  assert.equal(emailReturnDestination(new URL('https://bidayaat.example/?view=email-link&item=reveal')), 'reveal');
  assert.equal(emailReturnDestination(new URL('https://bidayaat.example/?view=email-link&item=path')), 'path');
  assert.equal(emailReturnDestination(new URL('https://bidayaat.example/?view=reveal#access_token=test')), 'reveal');
  assert.equal(emailReturnDestination(new URL('https://bidayaat.example/?view=reveal')), '');
  assert.equal(routeURL('https://bidayaat.example/?view=email-link&item=reveal&code=test', {view:'reveal'}).search, '?view=reveal');
});

test('guest routes include every demo stage without intercepting signed-in case links', () => {
  for (const location of ['/', '/?view=login', '/?view=demo-name', '/?view=demo-signup', '/?view=hook', '/?view=case&preview=student']) {
    assert.equal(isGuestRoute(readRoute(new URL(location, 'https://bidayaat.example'))), true);
  }
  for (const location of ['/?view=path', '/?view=case&item=one-company', '/?view=reveal', '/?view=educator']) {
    assert.equal(isGuestRoute(readRoute(new URL(location, 'https://bidayaat.example'))), false);
  }
});
