import { createHash } from 'node:crypto';

const json = (value, status = 200) => Response.json(value, {
  status, headers: { 'Cache-Control': 'no-store' },
});

function point(params) {
  const lat = Number(params.get('lat'));
  const lng = Number(params.get('lng'));
  return params.has('lat') && params.has('lng') &&
    Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;
}

async function kakao(path, params) {
  const response = await fetch('https://dapi.kakao.com/v2/local/' + path + '.json?' + new URLSearchParams(params), {
    headers: { Authorization: 'KakaoAK ' + process.env.KAKAO_REST_API_KEY },
    signal: AbortSignal.timeout(9000),
  });
  if (!response.ok) throw new Error('Kakao API ' + response.status);
  return (await response.json()).documents;
}

function place(row) {
  return { id: row.id, name: row.place_name, address: row.road_address_name || row.address_name,
    lat: Number(row.y), lng: Number(row.x) };
}

async function rpc(projectUrl, name, body, key) {
  return fetch(projectUrl.replace(/\/$/, '') + '/rest/v1/rpc/' + name, {
    method: 'POST',
    headers: { apikey: key, 'Content-Type': 'application/json',
      ...(key.startsWith('eyJ') ? { Authorization: 'Bearer ' + key } : {}) },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(9000),
  });
}

function validText(value, length, required = true) {
  return typeof value === 'string' && value.length <= length && (!required || value.trim().length > 0);
}

export default {
  async fetch(request) {
    const url = new URL(request.url);
    const params = url.searchParams;
    const action = params.get('action');
    const projectUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || process.env.SUPABASE_URL?.trim();
    const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() || process.env.SUPABASE_PUBLISHABLE_KEY?.trim();
    const secretKey = process.env.SUPABASE_SECRET_KEY?.trim();
    const dbReady = Boolean(projectUrl && publishableKey);
    const mapsReady = Boolean(process.env.KAKAO_REST_API_KEY && process.env.KAKAO_JAVASCRIPT_KEY);
    const publishReady = Boolean(dbReady && secretKey && mapsReady);

    try {
      if (request.method === 'POST' && action === 'publish') {
        if (!publishReady) return json({ error: '가격 게시에는 Supabase Secret 키와 카카오 설정이 필요합니다.' }, 503);
        if (!request.headers.get('content-type')?.startsWith('application/json')) return json({ error: 'JSON 요청이 필요합니다.' }, 415);
        const raw = await request.text();
        if (raw.length > 18000) return json({ error: '게시 요청이 너무 큽니다.' }, 413);
        let body;
        try { body = JSON.parse(raw); } catch { return json({ error: '게시 형식이 잘못되었습니다.' }, 400); }
        const { storeId, storeQuery, items, purchaseDate } = body ?? {};
        if (!validText(storeId, 40) || !validText(storeQuery, 100) || !Array.isArray(items) ||
          !items.length || items.length > 30 || items.some(item => !item ||
            !validText(item.name, 100) || !validText(item.variant, 60) ||
            !Number.isInteger(item.price) || item.price < 1 || item.price > 100000000) ||
          (purchaseDate !== null && (typeof purchaseDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(purchaseDate) ||
            Number.isNaN(Date.parse(purchaseDate)) || new Date(purchaseDate).toISOString().slice(0, 10) !== purchaseDate))) {
          return json({ error: '지점, 상품명, 규격, 가격과 구매일을 확인하세요.' }, 400);
        }
        const stores = await kakao('search/keyword', { query: storeQuery, size: 15 });
        const store = stores.find(row => row.id === storeId);
        if (!store) return json({ error: '마트 지점을 다시 검색해 선택하세요.' }, 400);
        const safeItems = items.map(({ name, variant, price }) => ({ name: name.trim(), variant: variant.trim(), price }));
        const ip = request.headers.get('x-vercel-forwarded-for')?.split(',')[0].trim() || 'local';
        const actor = createHash('sha256').update(secretKey + ':' + ip).digest('hex');
        const result = await rpc(projectUrl, 'publish_receipt', {
          p_store: place(store), p_items: safeItems, p_purchase_date: purchaseDate, p_actor: actor,
        }, secretKey);
        if (!result.ok) {
          const info = await result.json();
          if (info.code === '23505') return json({ error: '같은 내용의 영수증이 이미 게시되었습니다.' }, 409);
          if (info.message === 'future_purchase_date') return json({ error: '구매일은 오늘 이전 날짜를 입력하세요.' }, 400);
          if (info.message === 'publish_limit') return json({ error: '일시적으로 등록 한도에 도달했습니다. 잠시 후 다시 시도하세요.' }, 429);
          throw new Error('Supabase publish ' + result.status);
        }
        return json({ id: await result.json() }, 201);
      }

      if (request.method !== 'GET') return json({ error: '지원하지 않는 요청입니다.' }, 405);
      if (action === 'config') return json({ dbReady, publishReady, mapKey: mapsReady ? process.env.KAKAO_JAVASCRIPT_KEY : null });
      if (action === 'search') {
        if (!dbReady) return json({ error: 'Supabase 연결 설정이 필요합니다.' }, 503);
        const query = params.get('q')?.trim() || '';
        const variant = params.get('variant')?.trim() || '';
        if (!validText(query, 80) || !validText(variant, 163, false)) return json({ error: '검색어와 규격을 확인하세요.' }, 400);
        const hasOrigin = params.has('lat') || params.has('lng');
        const origin = point(params);
        if (hasOrigin && !origin) return json({ error: '위치를 확인하세요.' }, 400);
        const sort = params.get('sort') || 'latest';
        if (!['latest', 'price', 'distance'].includes(sort)) return json({ error: '정렬을 확인하세요.' }, 400);
        const result = await rpc(projectUrl, 'search_prices', { p_query: query, p_variant: variant,
          p_lat: origin?.lat ?? null, p_lng: origin?.lng ?? null, p_sort: sort,
        }, publishableKey);
        if (!result.ok) throw new Error('Supabase search ' + result.status);
        return json(await result.json());
      }
      if (!['address', 'stores', 'nearby'].includes(action)) return json({ error: '찾을 수 없습니다.' }, 404);
      if (!mapsReady) return json({ error: '카카오 지도 설정이 필요합니다.' }, 503);
      if (action === 'nearby') {
        const origin = point(params);
        if (!origin) return json({ error: '위치를 확인하세요.' }, 400);
        const rows = await kakao('search/category', {
          category_group_code: 'MT1', x: origin.lng, y: origin.lat, radius: 3000, size: 15, sort: 'distance',
        });
        return json(rows.map(place));
      }
      const query = params.get('q')?.trim();
      if (!validText(query, 100)) return json({ error: '검색어를 확인하세요.' }, 400);
      if (action === 'stores') return json((await kakao('search/keyword', { query, size: 15 })).map(place));
      const matches = await kakao('search/address', { query, size: 5 });
      return json(matches.map(row => ({ name: row.address_name, lat: Number(row.y), lng: Number(row.x) })));
    } catch (error) {
      console.error(error.message);
      return json({ error: '요청을 처리하지 못했습니다. 잠시 후 다시 시도하세요.' }, 502);
    }
  },
};
