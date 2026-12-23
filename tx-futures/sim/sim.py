#!/usr/bin/env python3
"""台指期模擬交易：回測候選策略，挑勝率前三名，用假帳戶從開始日往後跑。

只用 Python 標準函式庫。全部是模擬，不連任何券商、不下真單。

  python3 tx-futures/sim/sim.py fetch      下載／更新台指期日資料到 data/tx_daily.csv
  python3 tx-futures/sim/sim.py run        回測＋模擬帳戶，輸出 backtest.json、state.json
  python3 tx-futures/sim/sim.py all        fetch 後 run（GitHub Actions 每天跑這個）

資料：期交所「期貨每日交易行情」下載（一般交易時段、近月＝當日成交量最大的單月契約），
取不到時改用 FinMind 的 TaiwanFuturesDaily。只用日線（開高低收），所以策略都是
「以前一天收盤以前的資訊決定，在開盤或收盤成交」，或當沖用當日高低判斷停利是否碰到。
"""
import csv, io, json, math, os, sys, time, urllib.parse, urllib.request
from datetime import date, datetime, timedelta, timezone

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, 'data', 'tx_daily.csv')
CONFIG = os.path.join(HERE, 'config.json')
TZ = timezone(timedelta(hours=8))
HIST_START = date(2020, 1, 1)
FIELDS = ['date', 'contract', 'open', 'high', 'low', 'close', 'volume', 'prev_close']

# ---------------------------------------------------------------- 下載

def http(url, data=None, timeout=30):
    req = urllib.request.Request(url, data=data, headers={
        'User-Agent': 'Mozilla/5.0 (tx-futures-sim)', 'Referer': 'https://www.taifex.com.tw/cht/3/futDataDown'})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()

def num(s):
    try:
        v = float(str(s).replace(',', '').strip())
        return v if math.isfinite(v) else None
    except (TypeError, ValueError):
        return None

def taifex_month(d0, d1):
    """期交所一次最多查一個月。回傳 [(date, contract, o, h, l, c, vol)]，只留一般時段的單月契約。"""
    body = urllib.parse.urlencode({'down_type': '1', 'commodity_id': 'TX', 'commodity_id2': '',
        'queryStartDate': d0.strftime('%Y/%m/%d'), 'queryEndDate': d1.strftime('%Y/%m/%d')}).encode()
    raw = http('https://www.taifex.com.tw/cht/3/futDataDown', body)
    text = raw.decode('cp950', errors='replace')
    rows = list(csv.reader(io.StringIO(text)))
    if not rows or '交易日期' not in rows[0][0]:
        if '查無資料' in text or not text.strip():
            return []
        raise RuntimeError('期交所回應格式不符：' + text[:80].replace('\n', ' '))
    head = [h.strip() for h in rows[0]]
    ix = {k: i for i, k in enumerate(head)}
    sess_i = next((i for k, i in ix.items() if '交易時段' in k), None)
    mon_i = next(i for k, i in ix.items() if k.startswith('到期月份'))
    out = []
    for r in rows[1:]:
        if len(r) < len(head) - 1:
            continue
        if sess_i is not None and r[sess_i].strip() not in ('一般', ''):
            continue
        mon = r[mon_i].strip()
        if not (len(mon) == 6 and mon.isdigit()):
            continue  # 跳過價差單、週契約
        o, h, l, c, v = (num(r[ix['開盤價']]), num(r[ix['最高價']]), num(r[ix['最低價']]), num(r[ix['收盤價']]), num(r[ix['成交量']]))
        if None in (o, h, l, c):
            continue
        out.append((r[ix['交易日期']].strip().replace('/', '-'), mon, o, h, l, c, v or 0))
    return out

def finmind(d0, d1):
    q = urllib.parse.urlencode({'dataset': 'TaiwanFuturesDaily', 'data_id': 'TX',
        'start_date': d0.isoformat(), 'end_date': d1.isoformat()})
    j = json.loads(http('https://api.finmindtrade.com/api/v4/data?' + q))
    if j.get('status') not in (200, None):
        raise RuntimeError('FinMind：' + str(j.get('msg')))
    out = []
    for r in j.get('data', []):
        if r.get('trading_session', 'position') != 'position':
            continue
        mon = str(r.get('contract_date', '')).strip()
        if not (len(mon) == 6 and mon.isdigit()):
            continue
        o, h, l, c = num(r.get('open')), num(r.get('max')), num(r.get('min')), num(r.get('close'))
        if not all(x for x in (o, h, l, c)):
            continue
        out.append((r['date'], mon, o, h, l, c, num(r.get('volume')) or 0))
    return out

def months(d0, d1):
    cur = d0
    while cur <= d1:
        nxt = (cur.replace(day=1) + timedelta(days=32)).replace(day=1)
        yield cur, min(d1, nxt - timedelta(days=1))
        cur = nxt

def build_series(raw):
    """raw: 各契約日資料 → 每天選成交量最大的單月契約（近月），並附上同一契約前一交易日收盤。"""
    by_day, last_close = {}, {}
    for d, mon, o, h, l, c, v in raw:
        by_day.setdefault(d, []).append((mon, o, h, l, c, v))
    out = []
    for d in sorted(by_day):
        rows = by_day[d]
        mon, o, h, l, c, v = max(rows, key=lambda r: (r[5], -int(r[0])))
        pc = last_close.get(mon)
        out.append({'date': d, 'contract': mon, 'open': o, 'high': h, 'low': l, 'close': c, 'volume': v, 'prev_close': pc})
        for r in rows:
            last_close[r[0]] = r[4]
    return [r for r in out if r['prev_close'] is not None]

def load_series():
    if not os.path.exists(DATA):
        return []
    with open(DATA, newline='', encoding='utf-8') as f:
        return [{k: (r[k] if k in ('date', 'contract') else float(r[k])) for k in FIELDS} for r in csv.DictReader(f)]

def save_series(rows):
    os.makedirs(os.path.dirname(DATA), exist_ok=True)
    with open(DATA, 'w', newline='', encoding='utf-8') as f:
        w = csv.DictWriter(f, FIELDS, lineterminator='\n')
        w.writeheader()
        for r in rows:
            w.writerow({k: (r[k] if k in ('date', 'contract') else ('%g' % r[k])) for k in FIELDS})

def fetch():
    old = load_series()
    today = datetime.now(TZ).date()
    # 既有資料就只補最後 40 天（重抓幾天以確保前一日收盤接得上）
    start = date.fromisoformat(old[-1]['date']) - timedelta(days=40) if old else HIST_START
    raw, src, errs = [], None, []
    for name, fn in (('期交所', taifex_month), ('FinMind', None)):
        try:
            if fn:
                for a, b in months(start, today):
                    raw += fn(a, b)
                    time.sleep(0.4)
            else:
                raw = finmind(start, today)
            src = name
            break
        except Exception as e:  # 換下一個來源
            errs.append(f'{name}：{e}')
            raw = []
    if not raw:
        raise SystemExit('取不到資料：' + '；'.join(errs))
    new = build_series(raw)
    keep = {r['date']: r for r in old}
    for r in new:
        keep[r['date']] = r
    rows = [keep[d] for d in sorted(keep)]
    save_series(rows)
    print(f'資料來源 {src}，共 {len(rows)} 個交易日，最後 {rows[-1]["date"]} 收 {rows[-1]["close"]:g}'
          + (('（略過：' + '；'.join(errs) + '）') if errs else ''))

# ---------------------------------------------------------------- 指標

def adjusted(rows):
    """換月後價格不連續：用同一契約的日變動串成連續序列，指標與損益點數都用這個。"""
    out, a = [], None
    for r in rows:
        base = r['prev_close'] if a is None else a
        k = base - r['prev_close']
        a = r['close'] + k
        out.append({'date': r['date'], 'o': r['open'] + k, 'h': r['high'] + k, 'l': r['low'] + k, 'c': a,
                    'pc': base, 'real': r['close'], 'contract': r['contract']})
    return out

def sma(xs, n, i):
    return sum(xs[i - n + 1:i + 1]) / n if i >= n - 1 else None

def rsi_series(cs, n):
    out, ag, al = [None] * len(cs), None, None
    for i in range(1, len(cs)):
        ch = cs[i] - cs[i - 1]
        g, l = max(ch, 0), max(-ch, 0)
        if i < n:
            continue
        if ag is None:
            ag = sum(max(cs[j] - cs[j - 1], 0) for j in range(1, n + 1)) / n
            al = sum(max(cs[j - 1] - cs[j], 0) for j in range(1, n + 1)) / n
        else:
            ag, al = (ag * (n - 1) + g) / n, (al * (n - 1) + l) / n
        out[i] = 100.0 if al == 0 else 100 - 100 / (1 + ag / al)
    return out

def std(xs, n, i):
    m = sma(xs, n, i)
    return None if m is None else math.sqrt(sum((x - m) ** 2 for x in xs[i - n + 1:i + 1]) / n)

# ---------------------------------------------------------------- 策略
# 每個策略是 step(i, bars, ind, pos) → 動作清單。
# 動作：('enter', side, price, note) 以 price 進場；('exit', price, note) 以 price 平倉。
# 同一根 K 棒內先處理開盤動作再處理盤中／收盤動作。pos 為 None 或 {'side','entry','i'}。
# 規則只能用到第 i 天的開盤價與 i-1 天以前的完整資料；當沖的停利用當天高低判斷（只有一個目標價，不會有先後順序問題）。

def S_gap_fade(i, b, ind, pos):
    """跳空回補（當沖）：開盤跳空超過前收 0.3%，反向進場；回到前收停利，否則收盤平倉。"""
    x = b[i]; g = x['o'] - x['pc']
    if abs(g) < x['pc'] * 0.003:
        return []
    side = -1 if g > 0 else 1
    hit = (x['l'] <= x['pc']) if side < 0 else (x['h'] >= x['pc'])
    return [('enter', side, x['o'], '跳空%+.0f點' % g), ('exit', x['pc'] if hit else x['c'], '回補停利' if hit else '收盤平倉')]

def S_open_tp(i, b, ind, pos):
    """開盤做多小停利（當沖）：開盤買進，漲 0.3% 停利，否則收盤平倉。"""
    x = b[i]; t = x['o'] * 1.003
    hit = x['h'] >= t
    return [('enter', 1, x['o'], '開盤買'), ('exit', t if hit else x['c'], '停利' if hit else '收盤平倉')]

def S_prev_high_break(i, b, ind, pos):
    """突破前日高點做多（當沖）：價格超過昨天最高價就買，收盤平倉。"""
    x, p = b[i], b[i - 1]
    if x['h'] < p['h']:
        return []
    return [('enter', 1, max(x['o'], p['h']), '突破昨高'), ('exit', x['c'], '收盤平倉')]

def swing(entry_rule, exit_rule, max_hold=None):
    """波段：第 i-1 天收盤出訊號，第 i 天開盤成交。"""
    def step(i, b, ind, pos):
        j = i - 1
        if pos:
            why = exit_rule(j, b, ind, pos)
            if not why and max_hold and j - pos['i'] + 1 >= max_hold:
                why = '持有滿%d天' % max_hold
            return [('exit', b[i]['o'], why)] if why else []
        sig = entry_rule(j, b, ind)
        return [('enter', sig[0], b[i]['o'], sig[1])] if sig else []
    return step

def e_rsi2_long(j, b, ind):
    r, m = ind['rsi2'][j], ind['ma200'][j]
    return (1, 'RSI2=%.0f' % r) if r is not None and m is not None and r < 10 and b[j]['c'] > m else None
def x_above_ma5(j, b, ind, pos):
    return '收在5日線上' if b[j]['c'] > ind['ma5'][j] else None

def e_rsi2_short(j, b, ind):
    r, m = ind['rsi2'][j], ind['ma200'][j]
    return (-1, 'RSI2=%.0f' % r) if r is not None and m is not None and r > 90 and b[j]['c'] < m else None
def x_below_ma5(j, b, ind, pos):
    return '收在5日線下' if b[j]['c'] < ind['ma5'][j] else None

def e_three_down(j, b, ind):
    return (1, '連跌三天') if j >= 3 and all(b[k]['c'] < b[k - 1]['c'] for k in (j, j - 1, j - 2)) else None
def x_up_close(j, b, ind, pos):
    return '收紅' if b[j]['c'] > b[j - 1]['c'] else None

def e_bb_low(j, b, ind):
    m, s = ind['ma20'][j], ind['sd20'][j]
    return (1, '跌破布林下緣') if m is not None and b[j]['c'] < m - 2 * s else None
def x_ma20(j, b, ind, pos):
    return '回到20日線' if b[j]['c'] > ind['ma20'][j] else None

def e_ma_cross(j, b, ind):
    a, c, pa, pc = ind['ma5'][j], ind['ma20'][j], ind['ma5'][j - 1], ind['ma20'][j - 1]
    return (1, '5日線上穿20日線') if None not in (a, c, pa, pc) and a > c and pa <= pc else None
def x_ma_cross(j, b, ind, pos):
    return '5日線跌破20日線' if ind['ma5'][j] < ind['ma20'][j] else None

def e_donchian(j, b, ind):
    return (1, '創20日新高') if j >= 20 and b[j]['c'] > max(x['h'] for x in b[j - 20:j]) else None
def x_donchian(j, b, ind, pos):
    return '跌破10日低點' if b[j]['c'] < min(x['l'] for x in b[j - 10:j]) else None

STRATS = [
    ('gap_fade', '跳空回補（當沖）', S_gap_fade),
    ('open_tp', '開盤做多＋0.3%停利（當沖）', S_open_tp),
    ('prev_high', '突破昨高做多（當沖）', S_prev_high_break),
    ('rsi2_long', 'RSI(2) 超賣做多（波段）', swing(e_rsi2_long, x_above_ma5, 10)),
    ('rsi2_short', 'RSI(2) 超買做空（波段）', swing(e_rsi2_short, x_below_ma5, 10)),
    ('three_down', '連跌三天買進（波段）', swing(e_three_down, x_up_close, 10)),
    ('bb_low', '布林下緣買進（波段）', swing(e_bb_low, x_ma20, 10)),
    ('ma_cross', '5／20日均線黃金交叉（波段）', swing(e_ma_cross, x_ma_cross)),
    ('donchian', '20日新高突破（波段）', swing(e_donchian, x_donchian)),
]
RULES = {
    'gap_fade': '開盤跳空超過前一天收盤 0.3% 時反向進場；回到前一天收盤價停利，沒回到就收盤平倉。',
    'open_tp': '每天開盤買 1 口，漲 0.3% 就停利，沒漲到就收盤平倉。',
    'prev_high': '價格超過前一天最高價就買進，收盤平倉。',
    'rsi2_long': '2 日 RSI 低於 10 且在 200 日均線上，隔天開盤買；收在 5 日均線上就隔天開盤賣，最多抱 10 天。',
    'rsi2_short': '2 日 RSI 高於 90 且在 200 日均線下，隔天開盤放空；收在 5 日均線下就隔天開盤回補，最多 10 天。',
    'three_down': '連續三天收黑，隔天開盤買；第一次收紅就隔天開盤賣，最多抱 10 天。',
    'bb_low': '收盤跌破布林通道下緣（20 日、2 倍標準差），隔天開盤買；收回 20 日均線上就賣，最多 10 天。',
    'ma_cross': '5 日均線由下往上穿過 20 日均線，隔天開盤買；5 日均線跌破 20 日均線就賣。',
    'donchian': '收盤創 20 日新高，隔天開盤買；收盤跌破 10 日低點就賣。',
}

def indicators(b):
    cs = [x['c'] for x in b]
    n = len(cs)
    return {'ma5': [sma(cs, 5, i) for i in range(n)], 'ma20': [sma(cs, 20, i) for i in range(n)],
            'ma200': [sma(cs, 200, i) for i in range(n)], 'sd20': [std(cs, 20, i) for i in range(n)],
            'rsi2': rsi_series(cs, 2)}

# ---------------------------------------------------------------- 成本與帳戶

COST = {  # 微型臺指期貨 TMF；保證金取自期交所保證金一覽表（2026-12 查詢時）
    'contract': '微型臺指期貨（TMF）', 'point_value': 10, 'initial_margin': 35050, 'maintenance_margin': 26900,
    'fee_per_side': 15, 'tax_rate': 0.00002, 'slippage_points': 1,
}

def side_cost(real_price, lots):
    """單邊成本（元）：手續費＋期交稅＋1 點滑價。"""
    c = COST
    return lots * (c['fee_per_side'] + real_price * c['point_value'] * c['tax_rate'] + c['slippage_points'] * c['point_value'])

def simulate(key, step, b, ind, i0, i1, capital=None):
    """從第 i0 根跑到 i1（含）。capital 為 None 時每筆固定 1 口（回測統計用）；
    有本金時每次進場口數＝帳戶淨值可付的原始保證金口數，並逐日以收盤計算帳戶價值。"""
    pos, trades, curve = None, [], []
    cash = capital or 0.0
    off = lambda i: b[i]['real'] - b[i]['c']  # 調整價 → 當天實際價格
    for i in range(i0, i1 + 1):
        for act in step(i, b, ind, pos):
            if act[0] == 'enter' and pos is None:
                _, side, px, note = act
                eq = cash
                lots = 1 if capital is None else int(eq // COST['initial_margin'])
                if lots < 1:
                    continue
                cost = side_cost(px + off(i), lots)
                cash -= cost
                pos = {'side': side, 'entry': px, 'i': i, 'lots': lots, 'note': note, 'cost': cost,
                       'date': b[i]['date'], 'real_entry': px + off(i)}
            elif act[0] == 'exit' and pos is not None:
                _, px, why = act
                pts = (px - pos['entry']) * pos['side']
                cost = side_cost(px + off(i), pos['lots'])
                money = pts * COST['point_value'] * pos['lots'] - pos['cost'] - cost
                cash += pts * COST['point_value'] * pos['lots'] - cost
                trades.append({'in': pos['date'], 'out': b[i]['date'], 'side': '多' if pos['side'] > 0 else '空',
                               'lots': pos['lots'], 'entry': round(pos['real_entry']), 'exit': round(px + off(i)),
                               'points': round(pts, 1), 'pnl': round(money), 'why_in': pos['note'], 'why_out': why or ''})
                pos = None
        unreal = 0 if pos is None else (b[i]['c'] - pos['entry']) * pos['side'] * COST['point_value'] * pos['lots']
        curve.append({'date': b[i]['date'], 'close': round(b[i]['real']), 'equity': round(cash + unreal)})
    open_pos = None
    if pos:
        open_pos = {'side': '多' if pos['side'] > 0 else '空', 'lots': pos['lots'], 'since': pos['date'],
                    'entry': round(pos['real_entry']), 'why_in': pos['note'],
                    'unrealized': round((b[i1]['c'] - pos['entry']) * pos['side'] * COST['point_value'] * pos['lots'])}
    return trades, curve, open_pos

def stats(trades):
    n = len(trades)
    pts = [t['points'] for t in trades]
    money = [t['pnl'] for t in trades]
    wins = [m for m in money if m > 0]
    loss = [-m for m in money if m <= 0]
    eq = peak = dd = 0
    for m in money:
        eq += m; peak = max(peak, eq); dd = max(dd, peak - eq)
    return {'trades': n, 'win_rate': round(len(wins) / n * 100, 1) if n else None,
            'avg_points': round(sum(pts) / n, 1) if n else None,
            'total_pnl_1lot': round(sum(money)), 'avg_win': round(sum(wins) / len(wins)) if wins else 0,
            'avg_loss': round(sum(loss) / len(loss)) if loss else 0,
            'profit_factor': round(sum(wins) / sum(loss), 2) if loss and sum(loss) else None,
            'max_drawdown_1lot': round(dd)}

# ---------------------------------------------------------------- 主流程

def run():
    cfg = json.load(open(CONFIG, encoding='utf-8'))
    rows = load_series()
    if len(rows) < 260:
        raise SystemExit('資料不足（%d 天），先執行 fetch' % len(rows))
    b = adjusted(rows)
    ind = indicators(b)
    start = cfg['start_date']
    # 回測只用開始日以前的資料，開始後不再重挑
    i_bt_end = max(i for i, x in enumerate(b) if x['date'] < start)
    i_bt0 = 201  # 讓 200 日均線先有值
    bt = []
    for key, name, step in STRATS:
        tr, _, _ = simulate(key, step, b, ind, i_bt0, i_bt_end)
        s = stats(tr)
        bt.append({'key': key, 'name': name, 'rule': RULES[key], **s})
    elig = [x for x in bt if x['trades'] >= cfg['min_trades']]
    elig.sort(key=lambda x: (-x['win_rate'], -x['total_pnl_1lot']))
    if not cfg.get('picked'):
        cfg['picked'] = [x['key'] for x in elig[:3]]
        cfg['picked_at'] = datetime.now(TZ).isoformat(timespec='minutes')
        json.dump(cfg, open(CONFIG, 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
        open(CONFIG, 'a').write('\n')
    for x in bt:
        x['picked'] = x['key'] in cfg['picked']
    bt.sort(key=lambda x: (x['win_rate'] is None, -(x['win_rate'] or 0)))
    json.dump({'generated': datetime.now(TZ).isoformat(timespec='minutes'),
               'period': [b[i_bt0]['date'], b[i_bt_end]['date']], 'cost': COST,
               'min_trades': cfg['min_trades'], 'strategies': bt},
              open(os.path.join(HERE, 'backtest.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)

    fwd = [i for i, x in enumerate(b) if start <= x['date'] <= cfg['end_date']]
    accounts = []
    for key in cfg['picked']:
        name, step = next((n, s) for k, n, s in STRATS if k == key)
        if fwd:
            tr, curve, op = simulate(key, step, b, ind, fwd[0], fwd[-1], cfg['capital'])
        else:
            tr, curve, op = [], [], None
        eq = curve[-1]['equity'] if curve else cfg['capital']
        warn = None
        if op and eq < COST['maintenance_margin'] * op['lots']:
            warn = '帳戶價值低於維持保證金，真實帳戶會被追繳'
        accounts.append({'key': key, 'name': name, 'rule': RULES[key], 'equity': eq,
                         'return_pct': round((eq / cfg['capital'] - 1) * 100, 2), 'trades': tr, 'curve': curve,
                         'open_position': op, 'warning': warn,
                         'backtest': next(x for x in bt if x['key'] == key)})
    ranked = sorted(accounts, key=lambda a: -a['equity'])
    last = b[fwd[-1]]['date'] if fwd else None
    # 結束日若遇休市（例如國定假日）就拿不到那天的資料：過了結束日也算比賽結束
    done = last is not None and (last >= cfg['end_date'] or datetime.now(TZ).date().isoformat() > cfg['end_date'])
    json.dump({'generated': datetime.now(TZ).isoformat(timespec='minutes'), 'start_date': start,
               'end_date': cfg['end_date'], 'last_data_date': last or b[-1]['date'], 'finished': done,
               'capital': cfg['capital'], 'cost': COST, 'leader': ranked[0]['key'] if fwd else None,
               'accounts': accounts},
              open(os.path.join(HERE, 'state.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print('回測期間 %s～%s' % (b[i_bt0]['date'], b[i_bt_end]['date']))
    for x in bt:
        print('%s %-28s 筆數 %4d 勝率 %5s%% 平均 %6s 點 總損益(1口) %8d PF %s' % (
            '★' if x['picked'] else ' ', x['name'], x['trades'], x['win_rate'], x['avg_points'],
            x['total_pnl_1lot'], x['profit_factor']))
    print('模擬帳戶（%s 起，資料到 %s）：' % (start, last))
    for a in ranked:
        print('  %-28s %8d 元（%+.2f%%） 交易 %d 筆%s' % (a['name'], a['equity'], a['return_pct'], len(a['trades']),
              '，持有中' if a['open_position'] else ''))

def finished():
    try:
        st = json.load(open(os.path.join(HERE, 'state.json'), encoding='utf-8'))
        return bool(st.get('finished'))
    except (OSError, ValueError):
        return False

if __name__ == '__main__':
    cmd = sys.argv[1] if len(sys.argv) > 1 else 'all'
    if cmd == 'all' and finished():
        print('這一輪模擬已經結束，不再更新（要重跑請改 config.json 的日期並清空 picked）')
        sys.exit(0)
    if cmd in ('fetch', 'all'):
        fetch()
    if cmd in ('run', 'all'):
        run()
