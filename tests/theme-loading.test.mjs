import test from 'node:test';
import assert from 'node:assert/strict';
import {appLoadingMarkup} from '../public/app-loading.js';

test('loading renders one accessible logo surface without a competing image source', () => {
  const markup=appLoadingMarkup();
  assert.equal((markup.match(/class="app-loading-logo"/g)||[]).length,1);
  assert.match(markup,/role="img" aria-label="Bidayaat"/);
  assert.doesNotMatch(markup,/<img |src=/);
});
