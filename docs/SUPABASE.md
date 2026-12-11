# Supabase 동기화 설정

## 1. Supabase 프로젝트

Supabase SQL Editor에서 [journal.sql](../supabase/journal.sql)을 실행합니다. 이어서 [journal-delete.sql](../supabase/journal-delete.sql)을 실행해 계정 기록 삭제를 활성화합니다. 기본 스크립트는 `public.ibd_journal_entries` 테이블과 접근 정책을 설정합니다. 로그인한 사용자는 자기 계정의 기록만 읽고 추가할 수 있습니다.

이미 설정한 프로젝트도 복약 예약·주사 기록의 동기화를 활성화하려면 최신 `journal.sql`을 다시 실행합니다. 기존 기록은 유지됩니다.

**Authentication → URL Configuration**에서 운영 Site URL을 `https://recept-two.vercel.app`으로, Redirect URLs에 `https://recept-two.vercel.app/sync`를 추가합니다. 로컬 개발에도 로그인하려면 로컬 주소의 `/sync`도 추가합니다. Email 로그인과 가입을 활성화하고 이메일 템플릿에서 매직 링크(`{{ .ConfirmationURL }}`)를 사용합니다.

프로젝트 팀에 속하지 않는 이메일도 로그인할 수 있게 하려면 [Supabase Auth의 SMTP 설정](https://supabase.com/docs/guides/auth/auth-smtp)을 적용합니다.

## 2. 배포 환경

Vercel `recept` 프로젝트의 **Settings → Environment Variables**에서 Production에 아래 두 값을 추가하고 재배포합니다. 로컬에서는 `.env.example`을 `.env.local`로 복사해 같은 이름을 사용합니다.

| 환경 변수 | 값 |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase 프로젝트의 API URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | 프로젝트의 publishable 키 |

기존 anon 키를 사용하는 경우 `NEXT_PUBLIC_SUPABASE_ANON_KEY`도 지원합니다. 서버 전용 secret 또는 service role 키를 `NEXT_PUBLIC_` 환경 변수에 넣으면 브라우저에 노출됩니다.

## 3. 기록 확인

1. 메인 우측 상단의 **기기 동기화**에서 이메일 로그인 링크를 보내고 요청을 시작한 브라우저에서 링크를 엽니다.
2. 기존에 로그인 없이 저장한 기록이 있다면 **기존 기록 가져오기 → 이 계정에 복사**를 선택합니다.
3. 두 번째 기기에서 같은 이메일로 로그인합니다. 화면을 다시 열거나 **지금 동기화**를 누르면 동일한 기록을 확인할 수 있습니다.

로그인 중의 기록은 계정별 전송 대기열에 먼저 저장되고, 통신이 성공하면 Supabase에 보관됩니다. 네트워크가 돌아오거나 화면에 돌아오면 다시 동기화하며, 열린 화면에서는 주기적으로 새 기록을 가져옵니다. 기존 기록을 다시 가져오거나 재시도해도 같은 ID는 한 번만 저장됩니다. 브라우저 모드의 원본 기록은 복사 후에도 남습니다. 계정 로그아웃 시 내려받은 기록은 메모리에서 제거됩니다. 계정의 삭제는 다음 동기화에 반영되고, 서버에서 기록 내용 대신 삭제를 기억하는 최소 표시만 남습니다. 같은 ID의 오래된 업로드가 삭제 내용을 되살리지 않습니다.
