const views = new Set(['profile', 'classrooms', 'investment', 'market', 'login', 'email-link', 'admin', 'demo-signup', 'reveal', 'level', 'path', 'case', 'join', 'educator', 'content']);

const guestViews = new Set(['landing', 'login', 'demo-signup', 'hook', 'investment', 'level', 'educator']);

export function isGuestRoute({view, preview}) {
  return guestViews.has(view);
}

export function readRoute(url) {
  const view = url.searchParams.get('view');
  const preview = url.searchParams.get('preview');
  return {
    view: view === 'signup' ? 'login' : views.has(view) ? view : 'landing',
    item: url.searchParams.get('item') || '',
    preview: preview === 'student' || preview === 'educator' ? preview : '',
  };
}

export function routeURL(current, {view, item, preview}) {
  const url = new URL(current);
  if (emailReturnDestination(url)) {
    for (const key of ['code', 'error', 'error_code', 'error_description']) url.searchParams.delete(key);
  }
  url.hash = '';
  for (const key of ['view', 'item', 'preview']) url.searchParams.delete(key);
  if (view !== 'landing') url.searchParams.set('view', view);
  if (item) url.searchParams.set('item', item);
  if (preview) url.searchParams.set('preview', preview);
  return url;
}

export function emailReturnDestination(url) {
  const {view, item} = readRoute(url);
  if (view === 'email-link') return item === 'reveal' ? 'reveal' : 'path';
  const fragment = new URLSearchParams(url.hash.slice(1));
  const callbackKeys = ['code', 'access_token', 'error', 'error_code'];
  const hasCallback = callbackKeys.some(key => url.searchParams.has(key) || fragment.has(key));
  return hasCallback && ['reveal', 'path'].includes(view) ? view : '';
}

// Preview query parameters never unlock student practice or trading.
export function requiresAccount(view){return ['profile','path','case','market','reveal','classrooms','join','content'].includes(view);}
