# Gemini 작업 인계서 — 우리반 마음 이음

## 프로젝트 위치와 실행

- 프런트엔드: Next.js 호환 vinext + React + TypeScript
- 학생 화면: `/`
- 교사 화면: `/teacher`
- 데이터 서버: `google-apps-script/Code.js`를 Google Sheets의 Apps Script 웹 앱으로 배포
- 로컬 데모: `npm install` 후 `npm run dev`

데모 계정:

- 학생: 학급 코드 `DEMO`, 학생 번호 `S01`, PIN `1001`
- 교사: 학급 코드 `DEMO`, 암호 `teacher-demo`

## 현재 구현 범위

- 20명 현실형 데모 데이터와 학급 감정 누적 그래프
- 학생 마음 체크인, 하루 기록, 친구 칭찬, 긍정 관계 설문
- 월~금·1~6교시 배움노트, 날짜 선택, 70일 배움나무
- 배움노트 지식 → 교과 특기사항 추천
- 배움노트 마음 → 행동발달 추천
- 교사용 성장·관계·상담·칭찬·행동발달·학급 명단·최종 리포트
- 교사가 학생 기능 탭을 사용/숨김으로 설정하고 학생 화면에 반영
- 학생별 한 장 최종 리포트와 인쇄/PDF 저장

## 중요한 파일

- `app/student-app.tsx`: 학생 로그인·탭·저장·설정 동기화
- `app/learning-note.tsx`: 배움노트와 배움나무
- `app/teacher/teacher-dashboard.tsx`: 교사 탭과 공통 상태
- `app/teacher/behavior-development.tsx`: 행동발달·교과 문구 추천 및 저장
- `app/teacher/class-emotion-dashboard.tsx`: 학급 감정 현황
- `app/teacher/student-final-report.tsx`: 한 장 최종 리포트
- `app/lib/demo-data.ts`: 20명 발표용 데이터
- `app/lib/learning-note-analytics.ts`: 배움노트 문구 생성 규칙
- `google-apps-script/Code.js`: 실사용 인증·저장·설정 API

## 수정 시 지켜야 할 원칙

- 학생에게 부정적인 친구를 직접 지목시키지 않음.
- 감정·관계 자료를 정신건강 진단이나 자동 순위로 표현하지 않음.
- 행동발달·교과 문구는 교사 검토용 초안이며 자동으로 나이스에 전송하지 않음.
- 교사 암호와 학생 PIN을 프런트엔드 코드에 넣지 않음.
- Apps Script 변경 뒤에는 Apps Script에서 반드시 새 버전으로 다시 배포함.

## 확인 명령

```bash
npm run build
node --test tests/*.test.mjs
```

`NEXT_PUBLIC_GAS_WEBHOOK_URL`이 없으면 데모 모드, 있으면 Google Sheets 실사용 모드입니다.
