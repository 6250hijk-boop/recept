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

async function prepareImage(file) {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    try {
      await image.decode();
    } catch {
      throw new Error('사진을 열 수 없어요. 다시 촬영하거나 JPG 또는 PNG 사진을 선택하세요.');
    }
    const scale = Math.min(1, 2560 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext('2d', { alpha: false });
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function rotateImage(image, degrees) {
  const canvas = document.createElement('canvas');
  const sideways = degrees % 180 !== 0;
  canvas.width = sideways ? image.height : image.width;
  canvas.height = sideways ? image.width : image.height;
  const context = canvas.getContext('2d', { alpha: false });
  context.translate(canvas.width / 2, canvas.height / 2);
  context.rotate(degrees * Math.PI / 180);
  context.drawImage(image, -image.width / 2, -image.height / 2);
  return canvas;
}

export async function recognizeReceipt(file, progress) {
  if ((file.type && !file.type.startsWith('image/')) || file.size > 30 * 1024 * 1024) {
    throw new Error('30MB 이하의 이미지 파일을 선택하세요.');
  }
  const image = await prepareImage(file);
  const assets = new URL('./ocr-assets/', import.meta.url);
  let worker;
  let correctingOrientation = false;
  try {
    const { default: tesseract } = await import(new URL('tesseract.esm.min.js', assets).href);
    worker = await tesseract.createWorker(['kor', 'eng'], 1, {
      workerPath: new URL('worker.min.js', assets).href,
      corePath: assets.href,
      langPath: assets.href,
      workerBlobURL: false,
      logger: update => progress?.({ ...update, correctingOrientation }),
      errorHandler: () => {},
    });
  } catch {
    throw new Error('글자 인식 도구를 불러오지 못했어요. 페이지를 새로고침한 뒤 다시 시도하세요.');
  }
  try {
    const { data } = await worker.recognize(image);
    let best = parseReceipt(data.text);
    if (best.items.length && data.confidence >= 75) return best;
    let bestScore = best.items.length ? data.confidence + Math.min(best.items.length, 10) : -1;
    correctingOrientation = true;
    progress?.({ status: 'checking orientation', correctingOrientation });
    for (const degrees of [90, 270, 180]) {
      const rotated = rotateImage(image, degrees);
      const { data: attempt } = await worker.recognize(rotated);
      const result = parseReceipt(attempt.text);
      if (!result.items.length) continue;
      const score = attempt.confidence + Math.min(result.items.length, 10);
      if (score > bestScore) {
        best = result;
        bestScore = score;
      }
      if (attempt.confidence >= 90 && result.items.length > 1) break;
    }
    return best;
  } catch {
    throw new Error('사진에서 글자를 읽지 못했어요. 영수증을 밝은 곳에서 다시 촬영하세요.');
  } finally {
    await worker.terminate();
  }
}
