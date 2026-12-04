# 장바구니 지도 작업 지시

- 앞으로 사용자가 요청한 작업 지시는 이 파일에 누적하고, 변경된 지시는 최신 내용으로 수정한다.
- 등록 가격 목록과 검색 결과에는 사용자가 저장한 가격만 표시한다. 미리 채운 상품과 가격은 제거한다.
- 사진 찍기 버튼을 누르면 카메라 권한을 요청하고 후면 카메라를 우선해 미리보기를 연다. 촬영한 사진은 OCR에 바로 전달하고, 이미 찍은 사진은 별도 버튼으로 선택할 수 있게 한다.
- GitHub `6250hijk-boop/recept`의 `main`, Vercel `recept`, Supabase `receipt`에 연결된 환경을 기준으로 작업한다.
- Supabase 조회에는 `NEXT_PUBLIC_SUPABASE_URL`과 `NEXT_PUBLIC_SUPABASE_ANON_KEY`를 사용한다. 영수증 저장에는 서버 전용 키를 사용한다.
- 영수증 저장과 조회에 필요한 테이블 및 RLS 정책은 `supabase/schema.sql`에서 관리한다.
- 코드 변경 후 GitHub `main`에 반영하고 Vercel 운영 배포 적용을 확인한다.
