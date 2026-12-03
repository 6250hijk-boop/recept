export function parseReceipt(text) {
  const lines = text.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  const date = text.match(/\b(20\d{2})[./-]\s*(\d{1,2})[./-]\s*(\d{1,2})\b/);
  const purchaseDate = date ? date[1] + '-' + date[2].padStart(2, '0') + '-' + date[3].padStart(2, '0') : '';
  const store = lines.slice(0, 10).find(line => /[가-힣].*(마트|슈퍼|점|홈플러스)|^(이마트|롯데마트|홈플러스|하나로마트)/.test(line)) || '';
  const items = [];
  for (const line of lines) {
    if (/합계|소계|과세|면세|부가세|할인|카드|승인|현금|거스름|적립|단가|결제|사업자|TEL/i.test(line)) continue;
    const match = line.match(/^(.+?)\s+((?:\d{1,3}(?:,\d{3})+|\d{2,9}))\s*원?$/);
    if (!match || !/[가-힣a-z]/i.test(match[1])) continue;
    const name = match[1].replace(/^\d{1,3}[.)]?\s+/, '').replace(/\s+[\d,]+\s+\d{1,3}$/, '').trim();
    const price = Number(match[2].replace(/,/g, ''));
    if (name && price > 0 && price <= 100000000) items.push({ name: name.slice(0, 100), price });
  }
  return { store: store.slice(0, 100), purchaseDate, items: items.slice(0, 30) };
}

export async function recognizeReceipt(file, progress) {
  if (!file.type.startsWith('image/') || file.size > 15 * 1024 * 1024) {
    throw new Error('15MB 이하의 이미지 파일을 선택하세요.');
  }
  const { createWorker } = await import('https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/tesseract.esm.min.js');
  const worker = await createWorker(['kor', 'eng'], 1, { logger: progress });
  try {
    const { data } = await worker.recognize(file);
    return parseReceipt(data.text);
  } finally {
    await worker.terminate();
  }
}