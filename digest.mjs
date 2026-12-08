const alphabet = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const mintPattern = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const WEEK = 7 * 86_400_000;

export function isAddress(value) {
  if (!mintPattern.test(value ?? '')) return false;
  let number = 0n;
  for (const char of value) number = number * 58n + BigInt(alphabet.indexOf(char));
  const bytes = number === 0n ? 0 : Math.ceil(number.toString(16).length / 2);
  return bytes + (value.match(/^1+/)?.[0].length ?? 0) === 32;
}

function usd(value) {
  return value != null && value !== '' && Number.isFinite(Number(value)) ? Number(value) : null;
}

export async function walletWeek(address, { key, fetcher = fetch, now = Date.now(), rpcUrl } = {}) {
  if (!key) throw new Error('Missing market data configuration');
  const market = async (path) => {
    const response = await fetcher('https://pro-api.coingecko.com/api/v3' + path, {
      headers: { 'x-cg-pro-api-key': key }, signal: AbortSignal.timeout(7000)
    });
    if (!response.ok) throw new Error('CoinGecko request failed');
    return response.json();
  };
  const rpc = async (signatures) => {
    if (!signatures.length) return [];
    const response = await fetcher(rpcUrl || 'https://api.mainnet-beta.solana.com', {
      method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(4500),
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'getSignatureStatuses', params: [signatures, { searchTransactionHistory: true }] })
    });
    if (!response.ok) throw new Error('Solana RPC unavailable');
    const result = (await response.json()).result?.value;
    if (!Array.isArray(result)) throw new Error('Invalid RPC response');
    return result;
  };
  const cutoff = now - WEEK;
  const [balance, history] = await Promise.all([
    market('/onchain/wallets/' + address + '/balances?networks=solana'),
    market('/onchain/networks/solana/wallets/' + address + '/trades?per_page=100')
  ]);
  const holdings = balance.data?.attributes;
  if (!Array.isArray(holdings?.balances) || !Array.isArray(history.data)) throw new Error('Incomplete market data');
  const recent = history.data.map(({attributes}) => attributes).filter((row) => {
    const time = Date.parse(row?.block_timestamp);
    return time >= cutoff && time <= now && /^[1-9A-HJ-NP-Za-km-z]{64,88}$/.test(row.tx_hash);
  });
  // A routed swap may have several legs. Display its largest observed leg once.
  const grouped = new Map();
  for (const row of recent) {
    const size = usd(row.volume_in_usd);
    const prior = grouped.get(row.tx_hash);
    if (!prior || (size ?? -1) > (prior.usd ?? -1)) {
      grouped.set(row.tx_hash, { signature: row.tx_hash, at: row.block_timestamp, dex: row.pool_dex, usd: size });
    }
  }
  const trades = [...grouped.values()].sort((a, b) => (b.usd ?? -1) - (a.usd ?? -1)).slice(0, 8);
  const statuses = await rpc(trades.map(({signature}) => signature)).catch(() => []);
  return {
    address, asOf: new Date(now).toISOString(), since: new Date(cutoff).toISOString(),
    partial: Boolean(history.meta?.next_cursor) && !history.data.some(({attributes}) => Date.parse(attributes?.block_timestamp) < cutoff),
    walletValue: usd(holdings.total_value_usd), count: grouped.size,
    holdings: holdings.balances.map(({symbol, name, balance, value_usd}) => ({
      symbol, name, balance, usd: usd(value_usd)
    })).sort((a, b) => (b.usd ?? -1) - (a.usd ?? -1)).slice(0, 8),
    trades: trades.map((row, i) => ({ ...row, status: statuses[i]?.err ? 'Failed' :
      statuses[i]?.confirmationStatus === 'finalized' ? 'Finalized' :
      statuses[i] ? 'Awaiting finalization' : 'Unverified' }))
  };
}

export async function handle(request) {
  if (request.method !== 'GET') return Response.json({ error: 'Use GET.' }, { status: 405 });
  const address = new URL(request.url).searchParams.get('address')?.trim();
  if (!isAddress(address)) return Response.json({ error: 'Enter a valid public Solana address.' }, { status: 400 });
  try {
    return Response.json(await walletWeek(address, {
      key: process.env.COINGECKO_API_KEY, rpcUrl: process.env.SOLANA_RPC_URL
    }), { headers: { 'cache-control': 'no-store' } });
  } catch {
    return Response.json({ error: 'Wallet data is temporarily unavailable. Try again shortly.' }, { status: 502 });
  }
}
