const el = (id) => document.getElementById(id);
const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const usd = (value) => value == null ? 'Unavailable' : money.format(value);
const date = (value) => new Date(value).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

function row(title, detail, value, link) {
  const li = document.createElement('li');
  const body = document.createElement('div');
  const heading = document.createElement(link ? 'a' : 'b');
  heading.textContent = title;
  if (link) heading.href = link;
  const note = document.createElement('small');
  note.textContent = detail;
  const amount = document.createElement('strong');
  amount.textContent = usd(value);
  body.append(heading, note);
  li.append(body, amount);
  return li;
}

function list(id, items, empty) {
  el(id).replaceChildren(...items);
  if (!items.length) {
    const item = document.createElement('li');
    item.textContent = empty;
    el(id).append(item);
  }
}

function render(data) {
  el('value').textContent = usd(data.walletValue);
  el('period').textContent = date(data.since) + ' to ' + date(data.asOf) + ' · last seven days';
  el('coverage').textContent = data.partial
    ? 'Showing at least ' + data.count + ' indexed swap transactions. Older activity may be missing.'
    : data.count + ' indexed swap transactions in this period.';
  list('holdings', data.holdings.map(({symbol, name, balance, usd: value}) =>
    row(symbol || name || 'Unknown token', String(balance ?? ''), value)), 'No indexed holdings.');
  list('swaps', data.trades.map((trade) => row(trade.dex || 'Swap', date(trade.at) + ' · ' + trade.status,
    trade.usd, 'https://explorer.solana.com/tx/' + trade.signature)), 'No indexed swaps for this period.');
  el('digest').hidden = false;
}

el('lookup').addEventListener('submit', async (event) => {
  event.preventDefault();
  const button = event.currentTarget.querySelector('button');
  button.disabled = true;
  el('digest').hidden = true;
  el('status').textContent = 'Loading wallet activity…';
  try {
    const reply = await fetch('/api/wallet?' + new URLSearchParams({ address: el('address').value.trim() }));
    const data = await reply.json();
    if (!reply.ok) throw new Error(data.error);
    render(data);
    el('status').textContent = 'Wallet activity loaded.';
  } catch (error) {
    el('status').textContent = error.message || 'Unable to load wallet activity.';
  } finally {
    button.disabled = false;
  }
});
