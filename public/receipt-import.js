export const geminiPrompt = `첨부한 한국 마트 영수증을 읽어 아래 형식의 JSON만 답해 주세요.
{"store":"","purchaseDate":null,"items":[{"name":"","variant":"","price":null}]}

- store는 영수증에 적힌 마트 지점명, purchaseDate는 구매일(YYYY-MM-DD)입니다.
- items에는 구매한 상품만 최대 30개 넣으세요. name은 상품명, variant는 영수증에서 확인되는 규격입니다.
- price는 원 단위 정수로 표기한 상품 1개당 실제 결제 가격입니다. 여러 개의 합계, 소계, 전체 결제액과 혼동하지 마세요. 상품별 할인 후 금액과 수량이 명확할 때만 단가를 계산하세요.
- 읽을 수 없는 값은 추측하지 말고 null 또는 빈 문자열로 표시하세요. 상품명이 확인되지 않는 행은 제외하세요.
- 카드번호, 승인번호, 전화번호, 회원 정보는 출력하지 마세요.`;

export function parseGeminiReceipt(text) {
  const source = text.trim();
  if (!source || source.length > 20000) throw new Error('Gemini에서 받은 JSON을 붙여넣으세요.');
  const fenced = source.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  let result;
  try {
    result = JSON.parse(fenced?.[1] ?? source);
  } catch {
    throw new Error('JSON을 읽을 수 없어요. Gemini 응답의 JSON 전체를 복사하세요.');
  }
  if (!Array.isArray(result?.items) || result.items.length < 1 || result.items.length > 30) {
    throw new Error('상품이 1개 이상 30개 이하인 Gemini 응답을 붙여넣으세요.');
  }
  const items = result.items.map(item => {
    const name = typeof item?.name === 'string' ? item.name.trim() : '';
    if (!name || name.length > 100) throw new Error('상품명이 비어 있거나 너무 긴 항목이 있어요.');
    return {
      name,
      variant: typeof item.variant === 'string' ? item.variant.trim().slice(0, 60) : '',
      price: Number.isInteger(item.price) && item.price >= 1 && item.price <= 100000000 ? item.price : '',
    };
  });
  const date = result.purchaseDate;
  const parsed = typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(date) : null;
  return {
    store: typeof result.store === 'string' ? result.store.trim().slice(0, 100) : '',
    purchaseDate: parsed && !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === date ? date : '',
    items,
  };
}
