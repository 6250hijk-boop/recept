import { recognizeReceipt } from './ocr.js';
import { geminiPrompt, parseGeminiReceipt } from './receipt-import.js';

const el = id => document.getElementById(id);
function node(tag, value, className) {
  const item = document.createElement(tag);
  if (value != null) item.textContent = value;
  if (className) item.className = className;
  return item;
}
function button(label, callback) {
  const item = node('button', label, 'outline');
  item.type = 'button';
  item.addEventListener('click', callback);
  return item;
}

const money = new Intl.NumberFormat('ko-KR');
const calendar = new Intl.DateTimeFormat('ko-KR', { dateStyle: 'medium', timeZone: 'Asia/Seoul' });
const won = value => money.format(value) + '원';
const product = entry => entry.name + ' / ' + entry.variant;
const dateLabel = entry => calendar.format(new Date(entry.posted_at)) + ' 게시' + (entry.purchase_date ? ' · 구매 ' + entry.purchase_date : '');
let config = { dbReady: false, publishReady: false, mapKey: null };
let query = '';
let variant = '';
let origin;
let selectedStore;
let discovered = [];
let groups = [];
let searchRequest = 0;
let locationRequest = 0;
let storeRequest = 0;
let sdk;
let map;
let markers = [];
let mapWindow;
const sampleOrigin = { name: '서울역 (체험 위치)', lat: 37.5547, lng: 126.9707 };
const sampleStores = [
  { id: 'demo-1', name: '서울역 마트 (예시)', address: '서울 중구', lat: 37.5557, lng: 126.969 },
  { id: 'demo-2', name: '만리동 마트 (예시)', address: '서울 중구', lat: 37.553, lng: 126.963 },
];

async function api(action, params = {}, body) {
  const response = await fetch('/api/receipt?' + new URLSearchParams({ action, ...params }), body ? {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  } : undefined);
  if (!response.headers.get('content-type')?.includes('application/json')) throw new Error('서버 연결을 확인하세요.');
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || '요청에 실패했습니다.');
  return result;
}

function distance(a, b) {
  const rad = Math.PI / 180;
  const h = Math.sin((a.lat - b.lat) * rad / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin((a.lng - b.lng) * rad / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(h)));
}

function readDemo() {
  try {
    const saved = JSON.parse(localStorage.getItem('receipt-demo') || '[]');
    return Array.isArray(saved) ? saved : [];
  } catch { return []; }
}

function demoSearch(sort) {
  const normalized = value => value.toLowerCase().replace(/\s+/g, '');
  const matches = readDemo().filter(entry => normalized(entry.name).includes(normalized(query)));
  const options = [...new Set(matches.map(product))].sort();
  const byStore = new Map();
  for (const entry of matches) {
    const km = origin ? distance(origin, entry) : null;
    if ((variant && product(entry) !== variant) || (km !== null && km > 3)) continue;
    const key = JSON.stringify([entry.store_id, product(entry)]);
    const rows = byStore.get(key) || [];
    rows.push({ ...entry, distance_km: km });
    byStore.set(key, rows);
  }
  const rows = [...byStore.values()].map(entries => {
    entries.sort((a, b) => b.posted_at.localeCompare(a.posted_at));
    return { ...entries[0], history: entries.slice(1, 6) };
  });
  rows.sort((a, b) => (sort === 'price' ? a.price - b.price : sort === 'distance' && origin ? a.distance_km - b.distance_km : 0) ||
    b.posted_at.localeCompare(a.posted_at));
  return { variants: options, groups: rows };
}

function renderResults(data) {
  const options = data.variants.map(value => {
    const item = button(value, () => { variant = value; search(); });
    item.setAttribute('aria-pressed', String(value === variant));
    return item;
  });
  el('variants').replaceChildren(...options);
  if (data.variants.length > 1) {
    const all = button('전체 상품', () => { variant = ''; search(); });
    all.setAttribute('aria-pressed', String(!variant));
    el('variants').prepend(all);
  }
  el('search-status').textContent = groups.length ? '지점별 최신 기록 ' + groups.length + '건 · 항목을 열면 가격 이력을 볼 수 있어요.' : '조건에 맞는 등록 가격이 없어요.';
  el('results').replaceChildren(...groups.map(entry => {
    const card = node('details', null, 'price-card');
    const top = node('summary');
    const info = node('span', product(entry));
    info.append(node('small', entry.store_name + (entry.distance_km == null ? '' : ' · ' + Number(entry.distance_km).toFixed(1) + 'km')),
      node('small', dateLabel(entry)));
    top.append(info, node('strong', won(entry.price)));
    card.append(top);
    const history = node('ul');
    for (const old of entry.history) history.append(node('li', dateLabel(old) + ' · ' + won(old.price)));
    card.append(entry.history.length ? history : node('p', '이전 등록 가격이 없어요.'));
    return card;
  }));
}

async function search() {
  const id = ++searchRequest;
  query = el('query').value.trim();
  if (!query) {
    groups = [];
    el('variants').replaceChildren();
    el('results').replaceChildren();
    el('search-status').textContent = '비교할 상품명을 입력하세요.';
    renderMap();
    return;
  }
  const sort = el('sort').value;
  const params = { q: query, variant, sort, ...(origin ? { lat: origin.lat, lng: origin.lng } : {}) };
  el('search-status').textContent = '가격을 찾고 있어요.';
  el('variants').replaceChildren();
  el('results').replaceChildren();
  groups = [];
  renderMap();
  try {
    const data = config.dbReady ? await api('search', params) : demoSearch(sort);
    if (id !== searchRequest) return;
    groups = data.groups;
    renderResults(data);
    renderMap();
  } catch (error) {
    if (id === searchRequest) el('search-status').textContent = error.message;
  }
}

function loadMap() {
  if (!sdk) sdk = new Promise((resolve, reject) => {
    const script = node('script');
    script.src = 'https://dapi.kakao.com/v2/maps/sdk.js?autoload=false&appkey=' + encodeURIComponent(config.mapKey);
    const timer = setTimeout(() => reject(new Error('지도를 불러오지 못했어요.')), 12000);
    script.onload = () => {
      if (!globalThis.kakao?.maps?.load) { clearTimeout(timer); reject(new Error('지도 도메인 등록을 확인하세요.')); return; }
      kakao.maps.load(() => { clearTimeout(timer); resolve(kakao.maps); });
    };
    script.onerror = () => { clearTimeout(timer); reject(new Error('지도를 불러오지 못했어요.')); };
    document.head.append(script);
  }).catch(error => { sdk = null; throw error; });
  return sdk;
}

async function renderMap() {
  if (!origin) return;
  const perStore = new Map(discovered.map(store => [store.id, { ...store, prices: [] }]));
  for (const entry of groups) {
    if (!perStore.has(entry.store_id)) perStore.set(entry.store_id, {
      id: entry.store_id, name: entry.store_name, address: entry.address, lat: entry.lat, lng: entry.lng, prices: [],
    });
    perStore.get(entry.store_id).prices.push(product(entry) + ' ' + won(entry.price) + ' (' + dateLabel(entry) + ')');
  }
  const stores = [...perStore.values()].sort((a, b) => distance(origin, a) - distance(origin, b));
  const describe = store => store.name + ' · ' + distance(origin, store).toFixed(1) + 'km · ' +
    (store.prices.join(' / ') || (query ? '가격 미등록' : '상품명을 검색해 가격 비교'));
  el('nearby').replaceChildren(...stores.map(store => node('li', describe(store))));
  if (!config.mapKey) return;
  const current = origin;
  try {
    const maps = await loadMap();
    if (origin !== current) return;
    el('map').hidden = false;
    const center = new maps.LatLng(current.lat, current.lng);
    map ||= new maps.Map(el('map'), { center, level: 7 });
    mapWindow?.close();
    mapWindow = null;
    markers.forEach(marker => marker.setMap(null));
    markers = [];
    const bounds = new maps.LatLngBounds();
    bounds.extend(center);
    for (const store of stores) {
      const position = new maps.LatLng(store.lat, store.lng);
      bounds.extend(position);
      const marker = new maps.Marker({ map, position, title: store.name, clickable: true });
      markers.push(marker);
      maps.event.addListener(marker, 'click', () => {
        mapWindow?.close();
        const content = node('div', describe(store));
        content.style.cssText = 'padding:8px;max-width:250px;white-space:normal';
        mapWindow = new maps.InfoWindow({ content, removable: true });
        mapWindow.open(map, marker);
      });
    }
    if (stores.some(store => distance(current, store) > 0.01)) map.setBounds(bounds);
    else { map.setCenter(center); map.setLevel(6); }
  } catch (error) { el('map-status').textContent = error.message + ' 아래 목록에서 마트를 확인하세요.'; }
}

async function setOrigin(next) {
  ++locationRequest;
  origin = next;
  discovered = [];
  groups = [];
  el('map-status').textContent = next.name + ' 기준 3km';
  search();
  if (!config.mapKey && !config.dbReady) {
    discovered = sampleStores.filter(store => distance(next, store) <= 3);
    renderMap();
  } else if (config.mapKey) {
    try {
      const result = await api('nearby', { lat: next.lat, lng: next.lng });
      if (origin !== next) return;
      discovered = result;
      renderMap();
    } catch (error) {
      if (origin === next) el('map-status').textContent = error.message + ' 등록된 지점은 상품 검색에서 확인할 수 있어요.';
    }
  }
}

function addItem(data = {}) {
  if (el('items').childElementCount >= 30) return;
  const row = node('div', null, 'item');
  for (const field of [
    { key: 'name', label: '상품명', max: 100 },
    { key: 'variant', label: '규격', max: 60 },
    { key: 'price', label: '비교 가격 (원)' },
  ]) {
    const label = node('label', field.label);
    const input = node('input');
    input.name = field.key;
    input.required = true;
    input.value = data[field.key] ?? '';
    if (field.max) input.maxLength = field.max;
    else Object.assign(input, { type: 'number', inputMode: 'numeric', min: 1, max: 100000000, step: 1 });
    label.append(input);
    row.append(label);
  }
  row.append(button('삭제', () => {
    row.remove();
    if (!el('items').childElementCount) addItem();
  }));
  el('items').append(row);
}

el('search').addEventListener('submit', event => { event.preventDefault(); variant = ''; search(); });
el('sort').addEventListener('change', search);
el('add-item').addEventListener('click', () => addItem());

el('locate').addEventListener('click', () => {
  const id = ++locationRequest;
  if (!navigator.geolocation) { el('map-status').textContent = '주소 검색으로 위치를 선택하세요.'; return; }
  el('map-status').textContent = '현재 위치를 확인하고 있어요.';
  navigator.geolocation.getCurrentPosition(({ coords }) => {
    if (id === locationRequest) setOrigin({ name: '현재 위치', lat: coords.latitude, lng: coords.longitude });
  }, () => { if (id === locationRequest) el('map-status').textContent = '현재 위치를 확인하지 못했어요. 주소 검색을 이용하세요.'; },
  { timeout: 10000, maximumAge: 60000 });
});
el('address-form').addEventListener('submit', async event => {
  event.preventDefault();
  const id = ++locationRequest;
  if (!config.mapKey) {
    if (!config.dbReady) setOrigin({ ...sampleOrigin });
    else el('map-status').textContent = '주소 검색에 카카오 API 설정이 필요합니다.';
    return;
  }
  try {
    const addresses = await api('address', { q: el('address').value.trim() });
    if (id !== locationRequest) return;
    el('map-status').textContent = addresses.length ? '비교할 주소를 선택하세요.' : '주소를 찾지 못했어요.';
    for (const address of addresses) el('map-status').append(' ', button(address.name, () => setOrigin(address)));
  } catch (error) { if (id === locationRequest) el('map-status').textContent = error.message; }
});

el('store-query').addEventListener('input', () => { ++storeRequest; el('stores').replaceChildren(); });
el('store-name').addEventListener('input', () => { selectedStore = undefined; });
el('find-store').addEventListener('click', async () => {
  const id = ++storeRequest;
  const searchTerm = el('store-query').value.trim();
  if (!searchTerm) { el('stores').textContent = '마트 이름을 입력하세요.'; return; }
  el('stores').textContent = '지점을 찾고 있어요.';
  try {
    const stores = config.mapKey ? await api('stores', { q: searchTerm }) : (config.dbReady ? [] : sampleStores);
    if (id !== storeRequest) return;
    el('stores').replaceChildren(...stores.map(store => button(store.name + ' · ' + store.address, () => {
      selectedStore = { ...store, query: searchTerm };
      el('store-name').value = store.name;
      el('stores').replaceChildren();
    })));
    if (!stores.length) el('stores').textContent = config.mapKey ? '지점을 찾지 못했어요. 주소나 지점명으로 다시 검색하세요.' : '카카오 API 설정이 필요합니다.';
  } catch (error) { if (id === storeRequest) el('stores').textContent = error.message; }
});

const photoButtons = [el('take-photo'), el('choose-photo')];
const camera = el('camera');
const preview = el('camera-preview');
const capture = el('capture-photo');
const photoInput = el('photo');
let cameraRequest = 0;

function fillReceipt(result) {
  if (result.store && !selectedStore && !el('store-query').value) el('store-query').value = result.store;
  if (result.purchaseDate && !el('purchase-date').value) el('purchase-date').value = result.purchaseDate;
  const rows = [...el('items').children];
  if (rows.length === 1 && [...rows[0].querySelectorAll('input')].every(field => !field.value)) rows[0].remove();
  const items = result.items.slice(0, 30 - el('items').childElementCount);
  items.forEach(addItem);
  return items.length;
}

el('copy-gemini-prompt').addEventListener('click', async () => {
  const status = el('gemini-status');
  try {
    await navigator.clipboard.writeText(geminiPrompt);
    status.textContent = '요청 문구를 복사했어요.';
  } catch {
    const prompt = el('gemini-prompt');
    prompt.value = geminiPrompt;
    prompt.hidden = false;
    prompt.focus();
    prompt.select();
    status.textContent = '선택된 문구를 복사해 Gemini에 붙여넣으세요.';
  }
});

el('import-gemini').addEventListener('click', () => {
  const input = el('gemini-result');
  const status = el('gemini-status');
  try {
    const result = parseGeminiReceipt(input.value);
    const added = fillReceipt(result);
    if (!added) {
      status.textContent = '상품은 최대 30개까지 입력할 수 있어요.';
      return;
    }
    input.value = '';
    status.textContent = '상품 ' + added + '개를 추가했어요. ' +
      (added < result.items.length ? '30개 한도 때문에 일부를 제외했어요. ' : '') +
      '가격과 규격을 확인하고 마트 지점을 선택하세요.';
  } catch (error) {
    status.textContent = error.message;
  }
});

async function readReceiptPhoto(file) {
  photoButtons.forEach(button => { button.disabled = true; });
  el('ocr-status').textContent = '인식 도구를 준비하고 있어요.';
  try {
    const result = await recognizeReceipt(file, update => {
      if (update.status === 'recognizing text') el('ocr-status').textContent = '글자 인식 중 ' + Math.round(update.progress * 100) + '%';
    });
    const added = result.items.length ? fillReceipt(result) : 0;
    el('ocr-status').textContent = added
      ? '상품 후보 ' + added + '개를 추가했어요. 지점, 규격, 수량과 할인 조건을 확인하고 실제 비교할 가격을 입력하세요.'
      : result.items.length ? '상품은 최대 30개까지 입력할 수 있어요.' : '상품과 가격을 짝짓지 못했어요. 다시 촬영하거나 직접 입력하세요.';
  } catch (error) { el('ocr-status').textContent = '인식 실패 · ' + error.message + ' 직접 입력할 수 있어요.'; }
  finally {
    photoButtons.forEach(button => { button.disabled = false; });
  }
}

function stopCamera() {
  ++cameraRequest;
  preview.srcObject?.getTracks().forEach(track => track.stop());
  preview.srcObject = null;
  preview.hidden = true;
  capture.disabled = true;
}

el('take-photo').addEventListener('click', async () => {
  if (!navigator.mediaDevices?.getUserMedia) {
    el('ocr-status').textContent = '이 브라우저에서는 카메라를 열 수 없어요. 사진 선택을 이용하세요.';
    return;
  }
  const request = ++cameraRequest;
  el('camera-status').textContent = '카메라를 여는 중이에요. 권한을 요청하면 허용하세요.';
  camera.showModal();
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: { ideal: 'environment' } },
    });
    if (request !== cameraRequest || !camera.open) {
      stream.getTracks().forEach(track => track.stop());
      return;
    }
    preview.srcObject = stream;
    preview.hidden = false;
    await preview.play();
    if (request !== cameraRequest || !camera.open) return;
    capture.disabled = false;
    el('camera-status').textContent = '영수증이 화면에 들어오면 촬영하세요.';
  } catch (error) {
    if (request !== cameraRequest || !camera.open) return;
    stopCamera();
    el('camera-status').textContent = error.name === 'NotAllowedError'
      ? '브라우저의 사이트 설정에서 카메라를 허용한 후 다시 시도하세요.'
      : '카메라를 열 수 없어요. 카메라 연결을 확인하거나 사진 선택을 이용하세요.';
  }
});

el('close-camera').addEventListener('click', () => camera.close());
camera.addEventListener('close', stopCamera);
window.addEventListener('pagehide', () => {
  stopCamera();
  if (camera.open) camera.close();
});
capture.addEventListener('click', () => {
  if (!preview.videoWidth || !preview.videoHeight) return;
  capture.disabled = true;
  const frame = document.createElement('canvas');
  frame.width = preview.videoWidth;
  frame.height = preview.videoHeight;
  frame.getContext('2d').drawImage(preview, 0, 0);
  frame.toBlob(photo => {
    if (!camera.open) return;
    if (!photo) {
      capture.disabled = false;
      el('camera-status').textContent = '사진을 저장하지 못했어요. 다시 촬영하세요.';
      return;
    }
    camera.close();
    readReceiptPhoto(photo);
  }, 'image/jpeg', 0.92);
});

el('choose-photo').addEventListener('click', () => photoInput.click());
photoInput.addEventListener('change', () => {
  const file = photoInput.files[0];
  photoInput.value = '';
  if (file) readReceiptPhoto(file);
});

el('publish').addEventListener('submit', async event => {
  event.preventDefault();
  const status = el('publish-status');
  const purchaseDate = el('purchase-date').value || null;
  const storeName = el('store-name').value.trim();
  const items = [...el('items').children].map(row => ({
    name: row.querySelector('[name=name]').value.trim(),
    variant: row.querySelector('[name=variant]').value.trim(),
    price: Number(row.querySelector('[name=price]').value),
  }));
  if (!storeName || items.some(item => !item.name || !item.variant)) { status.textContent = '지점과 모든 상품명·규격을 입력하세요.'; return; }
  if (config.dbReady && !config.publishReady) {
    status.textContent = '가격 게시에는 Supabase Secret 키와 카카오 설정이 필요합니다.';
    return;
  }
  if (config.dbReady && !selectedStore) { status.textContent = '지점 검색 결과에서 마트를 선택하세요.'; return; }
  const submit = event.submitter;
  submit.disabled = true;
  status.textContent = '저장 중이에요.';
  try {
    if (config.dbReady) await api('publish', {}, { storeId: selectedStore.id, storeQuery: selectedStore.query, items, purchaseDate });
    else {
      const store = selectedStore || { ...sampleOrigin, id: 'local:' + storeName, name: storeName, address: '체험용 위치' };
      const entries = items.map(item => ({ ...item, store_id: store.id, store_name: store.name, address: store.address,
        lat: store.lat, lng: store.lng, posted_at: new Date().toISOString(), purchase_date: purchaseDate, history: [] }));
      localStorage.setItem('receipt-demo', JSON.stringify([...entries, ...readDemo()].slice(0, 300)));
    }
    event.target.reset();
    selectedStore = undefined;
    el('stores').replaceChildren();
    el('items').replaceChildren();
    addItem();
    status.textContent = config.dbReady ? '가격을 게시했어요.' : '체험 기록을 이 브라우저에 저장했어요.';
    if (!query) el('query').value = items[0].name;
    search();
  } catch (error) { status.textContent = error.message; }
  finally { submit.disabled = false; }
});

addItem();
try { config = await api('config'); } catch { /* Static preview uses local demo data. */ }
if (!config.publishReady) {
  el('mode').hidden = false;
  el('mode').textContent = !config.dbReady
    ? '작성한 가격 기록은 이 브라우저에만 저장됩니다.'
    : '가격을 검색할 수 있어요. 가격 게시에는 Supabase Secret 키와 카카오 설정이 필요합니다.';
}
search();
