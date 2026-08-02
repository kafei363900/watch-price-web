const $ = (id) => document.getElementById(id);
const state = { product: null, price: null };

function showMessage(type, text) {
  const error = $('errorBox');
  const status = $('statusBox');
  error.classList.add('hidden'); status.classList.add('hidden');
  if (!text) return;
  const target = type === 'error' ? error : status;
  target.textContent = text; target.classList.remove('hidden');
}

function setPreview(inputId, previewId, key) {
  $(inputId).addEventListener('change', (event) => {
    const file = event.target.files?.[0] || null;
    state[key] = file;
    const box = $(previewId);
    box.innerHTML = '';
    if (!file) { box.innerHTML = '<span>点击选择图片</span>'; return; }
    const image = document.createElement('img');
    image.src = URL.createObjectURL(file);
    image.alt = '图片预览';
    box.appendChild(image);
  });
}

async function compressImage(file) {
  const image = await createImageBitmap(file);
  const maxSide = 1600;
  const scale = Math.min(1, maxSide / Math.max(image.width, image.height));
  const width = Math.max(1, Math.round(image.width * scale));
  const height = Math.max(1, Math.round(image.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  const context = canvas.getContext('2d', { alpha: false });
  context.fillStyle = '#ffffff'; context.fillRect(0, 0, width, height);
  context.drawImage(image, 0, 0, width, height);
  image.close();
  return canvas.toDataURL('image/jpeg', 0.82);
}

function money(value) {
  const number = Number(value);
  if (value === null || value === undefined || !Number.isFinite(number)) return '未识别';
  return `¥${Number.isInteger(number) ? number : number.toFixed(2)}`;
}

function fillList(id, items, emptyText) {
  const list = $(id); list.innerHTML = '';
  const values = Array.isArray(items) && items.length ? items : [emptyText];
  values.forEach((item) => { const li = document.createElement('li'); li.textContent = item; list.appendChild(li); });
}

function renderChart(points) {
  const wrap = $('chartWrap'); wrap.innerHTML = '';
  const rows = (Array.isArray(points) ? points : []).filter((p) => Number.isFinite(Number(p.price)));
  if (rows.length < 2) { wrap.textContent = '可读价格节点不足，无法绘制趋势图。'; return; }
  const width = 900, height = 300, left = 52, right = 24, top = 32, bottom = 48;
  const values = rows.map((p) => Number(p.price));
  const min = Math.min(...values), max = Math.max(...values), pad = Math.max((max - min) * .18, 4);
  const low = min - pad, high = max + pad;
  const x = (i) => left + i * (width - left - right) / (rows.length - 1);
  const y = (v) => top + (high - v) * (height - top - bottom) / (high - low || 1);
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  for (let i = 0; i < 5; i++) {
    const yy = top + i * (height - top - bottom) / 4;
    const line = document.createElementNS(svg.namespaceURI, 'line');
    line.setAttribute('x1', left); line.setAttribute('x2', width - right); line.setAttribute('y1', yy); line.setAttribute('y2', yy); line.setAttribute('class', 'chart-grid'); svg.appendChild(line);
  }
  const path = document.createElementNS(svg.namespaceURI, 'path');
  path.setAttribute('d', rows.map((p, i) => `${i ? 'L' : 'M'} ${x(i)} ${y(Number(p.price))}`).join(' '));
  path.setAttribute('class', 'chart-line'); svg.appendChild(path);
  rows.forEach((p, i) => {
    const circle = document.createElementNS(svg.namespaceURI, 'circle');
    circle.setAttribute('cx', x(i)); circle.setAttribute('cy', y(Number(p.price))); circle.setAttribute('r', 5); circle.setAttribute('class', 'chart-dot'); svg.appendChild(circle);
    const value = document.createElementNS(svg.namespaceURI, 'text');
    value.setAttribute('x', x(i)); value.setAttribute('y', y(Number(p.price)) - 11); value.setAttribute('text-anchor', 'middle'); value.setAttribute('class', 'chart-value'); value.textContent = Number(p.price); svg.appendChild(value);
    const label = document.createElementNS(svg.namespaceURI, 'text');
    label.setAttribute('x', x(i)); label.setAttribute('y', height - 18); label.setAttribute('text-anchor', 'middle'); label.setAttribute('class', 'chart-label'); label.textContent = p.label || String(i + 1); svg.appendChild(label);
  });
  wrap.appendChild(svg);
}

function renderResult(data) {
  $('modelName').textContent = data.model || data.series || '未识别具体型号';
  $('productTitle').textContent = data.product_title || '未识别商品标题';
  $('confidenceValue').textContent = Number.isFinite(Number(data.model_confidence)) ? `${Math.round(Number(data.model_confidence) * 100)}%` : '未知';
  $('brandValue').textContent = data.brand || '未识别';
  $('listedPrice').textContent = money(data.listed_price);
  $('averagePrice').textContent = money(data.current_average_price);
  $('highPrice').textContent = money(data.thirty_day_high);
  $('lowPrice').textContent = money(data.thirty_day_low);
  $('priceStage').textContent = data.price_stage || '未知';
  $('trendSummary').textContent = data.trend_summary || '暂无分析';
  $('buyingAdvice').textContent = data.buying_advice || '暂无建议';
  $('approxBadge').classList.toggle('hidden', !data.approximate);
  fillList('evidenceList', data.model_evidence, '截图中没有足够清晰的型号依据。');
  fillList('warningsList', data.warnings, '未发现额外注意事项。');
  renderChart(data.price_points);
  $('resultSection').classList.remove('hidden');
  $('resultSection').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

async function analyze() {
  if (!state.product || !state.price) { showMessage('error', '请先选择商品详情截图和近30天价格截图。'); return; }
  const button = $('analyzeButton');
  button.disabled = true; button.textContent = '正在压缩图片…';
  $('resultSection').classList.add('hidden'); showMessage('status', '正在处理图片，请稍候。');
  try {
    const [productImage, priceImage] = await Promise.all([compressImage(state.product), compressImage(state.price)]);
    button.textContent = 'AI 正在分析…'; showMessage('status', '正在识别型号并读取价格曲线，通常需要十几秒。');
    const response = await fetch('/api/analyze', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ productImage, priceImage })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || `请求失败（${response.status}）`);
    renderResult(data); showMessage('', '');
  } catch (error) {
    showMessage('error', error?.message || '分析失败，请稍后重试。');
  } finally {
    button.disabled = false; button.textContent = '开始分析';
  }
}

setPreview('productInput', 'productPreview', 'product');
setPreview('priceInput', 'pricePreview', 'price');
$('analyzeButton').addEventListener('click', analyze);
