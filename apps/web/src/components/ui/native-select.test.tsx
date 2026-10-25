import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NativeSelect, NativeSelectOption } from './native-select';

// Server checks cover form serialization attributes; client interaction is a separate gate.
test('styled control retains a required named select and the selected default', () => {
  const html = renderToStaticMarkup(
    <form>
      <NativeSelect name="currency" required defaultValue="GBP">
        <option value="INR">Rupees</option>
        <option value="GBP">Pounds</option>
      </NativeSelect>
    </form>,
  );
  assert.match(html, /<select[^>]*name="currency"[^>]*required=""/);
  assert.match(html, /<option value="GBP" selected="">Pounds<\/option>/);
  assert.match(html, /role="combobox"/);
});
test('controlled empty selection stays empty instead of selecting the first real option', () => {
  const html = renderToStaticMarkup(
    <NativeSelect value="" onChange={() => {}}>
      <option value="" disabled>
        Choose
      </option>
      <option value="a">Option A</option>
    </NativeSelect>,
  );
  assert.match(html, /<option value="" disabled="" selected="">Choose<\/option>/);
});
test('disabled controls remain disabled in the native form contract', () => {
  const html = renderToStaticMarkup(
    <NativeSelect disabled name="disabled" defaultValue="a">
      <option value="a">Option A</option>
    </NativeSelect>,
  );
  assert.match(html, /<select[^>]*disabled=""/);
  assert.match(html, /<button[^>]*disabled=""/);
});
test('wrapped option components preserve inferred values', () => {
  const html = renderToStaticMarkup(
    <NativeSelect name="currency" defaultValue="USD">
      <NativeSelectOption>USD</NativeSelectOption>
      <NativeSelectOption>INR</NativeSelectOption>
    </NativeSelect>,
  );
  assert.match(html, /<option selected="">USD<\/option>/);
  assert.match(html, /USD/);
});
