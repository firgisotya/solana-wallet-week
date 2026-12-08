import test from 'node:test';
import assert from 'node:assert/strict';
import { handle, isAddress, walletWeek } from './digest.mjs';

const wallet = '11111111111111111111111111111111';
test('rejects invalid input before using a provider', async () => {
  assert.equal(isAddress(wallet), true);
  assert.equal(isAddress(wallet + '1'), false);
  const reply = await handle(new Request('https://localhost/api/wallet?address=invalid'));
  assert.equal(reply.status, 400);
});

test('deduplicates route legs and labels an incomplete, unverified history', async () => {
  const now = Date.parse('2026-12-08T00:00:00Z');
  const signature = '1'.repeat(64);
  const trade = { tx_hash: signature, block_timestamp: '2026-12-07T00:00:00Z', pool_dex: 'Demo' };
  const fetcher = async (url) => {
    if (url.includes('/balances?')) return Response.json({ data: { attributes: { balances: [], total_value_usd: '0' } } });
    if (url.includes('/trades?')) return Response.json({ data: [
      { attributes: { ...trade, volume_in_usd: '12' } }, { attributes: { ...trade, volume_in_usd: '22' } }
    ], meta: { next_cursor: 'page-2' } });
    return new Response(null, { status: 503 });
  };
  const result = await walletWeek(wallet, { key: 'test', fetcher, now });
  assert.equal(result.count, 1);
  assert.equal(result.partial, true);
  assert.equal(result.walletValue, 0);
  assert.equal(result.trades[0].usd, 22);
  assert.equal(result.trades[0].status, 'Unverified');
});
