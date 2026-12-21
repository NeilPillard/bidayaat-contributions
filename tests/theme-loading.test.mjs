import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import sharp from 'sharp';
import {appLoadingMarkup} from '../public/app-loading.js';

test('loading renders one accessible logo surface without a competing image source', () => {
  const markup=appLoadingMarkup();
  assert.equal((markup.match(/class="app-loading-logo"/g)||[]).length,1);
  assert.match(markup,/role="img" aria-label="Bidayaat"/);
  assert.doesNotMatch(markup,/<img |src=/);
});

test('loading artwork is transparent and theme-specific', async () => {
  const css=await readFile(new URL('../app/phone-layout.css',import.meta.url),'utf8');
  assert.match(css,/bidayaat-loading-transparent-light\.webp/);
  assert.match(css,/bidayaat-loading-transparent-dark\.webp/);
  assert.doesNotMatch(css,/mix-blend-mode/);
  for(const name of ['light','dark']){
    const metadata=await sharp(fileURLToPath(new URL(`../public/bidayaat-loading-transparent-${name}.webp`,import.meta.url))).metadata();
    assert.equal(metadata.hasAlpha,true,`${name} loading logo should preserve alpha`);
  }
});
