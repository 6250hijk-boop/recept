# 나의 장 일지 작업 지시

- 이 폴더는 크론병·궤양성대장염 증상 관리 앱이다. 변경된 요구사항은 이 파일과 관련 문서에 반영한다.
- 현재 상태, 대변 상태, 음식, 체중, 복약, 주사의 화면과 전용 로직은 `src/app` 아래 각 탭 폴더에 둔다.
- 복약 예약은 약별로 매일, 매주, 2주마다 반복하며 주간 예약은 첫 복용일을 기준으로 한다. 휴미라 주사 기록은 실제 부위 선택을 요구하며 최근 두 건과 마지막 기록 기준 다음 부위를 표시한다.
- 건강 기록은 시각과 함께 저장한다. 로그인하면 Supabase에서 계정별로 동기화하고, 로그인 없이 입력한 기록은 현재 브라우저에 보관한다. 식약처 식품영양성분 조회의 인증키는 서버 환경 변수 DATA_GO_KR_SERVICE_KEY에서 관리한다.
- 연결 저장소는 GitHub `6250hijk-boop/recept`이고 Vercel 프로젝트 이름은 `recept`다. 변경 후 적용 결과를 확인한다.
- 저장된 기록은 기록 목록에서 시각과 항목별 값을 수정할 수 있다. 식약처 조회 영양값을 수정하면 수동 입력값을 집계와 분석에 반영한다.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
