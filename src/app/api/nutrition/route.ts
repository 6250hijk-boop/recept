import { readResponse, searchUrl } from "./mfds";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q")?.trim() ?? "";
  const page = Number(searchParams.get("page") ?? "1");
  if (!query || query.length > 80 || !Number.isInteger(page) || page < 1 || page > 20) {
    return Response.json({ error: "식품명이나 페이지 번호를 확인해 주세요." }, { status: 400 });
  }
  const key = process.env.DATA_GO_KR_SERVICE_KEY?.trim();
  if (!key) {
    return Response.json({ error: "영양성분 조회 API 키 설정이 필요해요. 음식은 직접 계속 기록할 수 있어요." }, { status: 503 });
  }

  try {
    const response = await fetch(searchUrl(query, page, key), {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(8000),
      next: { revalidate: 86400 },
    });
    if (!response.ok) throw new Error("MFDS request failed");
    const result = readResponse(await response.json());
    return Response.json({ results: result.items, hasNext: page < 20 && page * 12 < result.total });
  } catch {
    return Response.json({ error: "영양성분을 조회하지 못했어요. 잠시 후 다시 시도해 주세요." }, { status: 502 });
  }
}
