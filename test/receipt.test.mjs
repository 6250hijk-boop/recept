import assert from 'node:assert/strict';
import test from 'node:test';
import api from '../api/receipt.mjs';
import { parseReceipt } from '../public/ocr.js';
import { parseGeminiReceipt } from '../public/receipt-import.js';

test('Gemini JSON에서 상품을 가져오고 불확실한 가격과 잘못된 날짜는 비워 둔다', () => {
  const json = JSON.stringify({
    store: '우리마트',
    purchaseDate: '2026-02-30',
    items: [{ name: '우유', variant: '1L', price: 2750 }, { name: '사과', price: null }],
  });
  assert.deepEqual(parseGeminiReceipt('```json\n' + json + '\n```'), {
    store: '우리마트', purchaseDate: '',
    items: [{ name: '우유', variant: '1L', price: 2750 }, { name: '사과', variant: '', price: '' }],
  });
  assert.throws(() => parseGeminiReceipt('잘못된 응답'), /JSON/);
});

test('영수증에서 상품 가격을 읽고 소계와 결제 정보를 제외한다', () => {
  assert.deepEqual(parseReceipt('이마트 성수점\n2026.11.28\n신라면 3950 1 3,950\n서울우유 2,780원\n합계 6,730\n카드결제 6,730'), {
    store: '이마트 성수점', purchaseDate: '2026-11-28',
    items: [{ name: '신라면', price: 3950 }, { name: '서울우유', price: 2780 }],
  });
});

test('서버 설정 응답이 비밀 키를 공개하지 않는다', async () => {
  const response = await api.fetch(new Request('https://example.test/api/receipt?action=config'));
  assert.deepEqual(Object.keys(await response.json()).sort(), ['dbReady', 'mapKey', 'publishReady']);
});

test('게시 요청에서 입력을 검증하고 사진 없이 확인된 지점과 가격만 전달한다', async t => {
  const keys = {
    NEXT_PUBLIC_SUPABASE_URL: 'https://supabase.example.test',
    NEXT_PUBLIC_SUPABASE_ANON_KEY: 'sb_publishable_test',
    SUPABASE_SECRET_KEY: 'sb_secret_test',
    KAKAO_REST_API_KEY: 'rest-test',
    KAKAO_JAVASCRIPT_KEY: 'map-test',
  };
  for (const [key, value] of Object.entries(keys)) {
    const previous = process.env[key];
    process.env[key] = value;
    t.after(() => { if (previous === undefined) delete process.env[key]; else process.env[key] = previous; });
  }
  const published = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (url.startsWith('https://dapi.kakao.com/')) {
      return Response.json({ documents: [{ id: '10', place_name: '마트', address_name: '서울', x: '127', y: '37' }] });
    }
    assert.equal(url, keys.NEXT_PUBLIC_SUPABASE_URL + '/rest/v1/rpc/publish_receipt');
    assert.equal(options.headers.apikey, keys.SUPABASE_SECRET_KEY);
    published.push(JSON.parse(options.body));
    return Response.json('receipt-id');
  });
  const publish = body => api.fetch(new Request('https://example.test/api/receipt?action=publish', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  }));
  const draft = { storeId: '10', storeQuery: '마트', purchaseDate: null,
    items: [{ name: ' 우유 ', variant: '1L', price: 2700, image: 'ignored' }] };
  assert.equal((await publish({ ...draft, purchaseDate: '2026-02-30' })).status, 400);
  assert.equal((await publish({ ...draft, storeId: 'wrong' })).status, 400);
  assert.equal((await publish(draft)).status, 201);
  assert.equal(published.length, 1);
  assert.deepEqual(published[0].p_items, [{ name: '우유', variant: '1L', price: 2700 }]);
  assert.deepEqual(published[0].p_store, { id: '10', name: '마트', address: '서울', lat: 37, lng: 127 });
});
