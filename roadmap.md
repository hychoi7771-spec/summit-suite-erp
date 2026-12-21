# Current CEO leave request
- [x] Verified other-employee leave rejection, cancellation and atomic deletion through a temporary CEO-role account; linked approvals/calendar and three days of usage restored, 51 tests passed, build OK, clean review. Temporary records and privileges removed; direct CEO-account login not exercised.

# Vendor settlement and tax invoices
# CEO leave management
- [x] Allow CEO editing of own and staff pending/approved leave while preserving staff pending-only rules; verified role-simulated CEO UI with an actual general-director session, approved edit persistence, calendar/approval synchronization, cancellation closure and one-day usage restoration. Temporary records removed; direct CEO-account login not exercised.

- [x] Add tax amounts and invoice status without backfilling existing expenses; verify staff registration/edit/toggle-off/read-back, supply-only items, administrator-only confirmation enforced by database, approval while requested, persisted issued time and requester notification, A4 and CSV tax breakdown, desktop/mobile display, 19 focused tests and successful build. Temporary data and privileges removed.

# Expense PDF scanning
- [x] Reproduce and fix automatic scanning for the recently uploaded ‘인서트 영상 제작비’ PDF attachment; the original PDF triggered a false-positive content filter, so text-based PDFs now send extracted text and image-only PDFs render pages for scanning. Verified the actual file through the staff upload flow with title, 마케팅, 광고선전비, seven items totaling ₩4,000,000 and bank details, with no saved changes to the existing expense.

# Account offboarding and onboarding
- [x] Prepare Song Ye-eun's hub access SMS with login ID and temporary password, plus a mobile preview image and downloadable text; the image was visually inspected and the credentials match the verified account.
- [x] Confirm existing employee login IDs; Song Ye-eun's login ID is `song`.
- [x] Delete only Kim Juhan's login account while preserving all existing content; verified 11 tasks, 2 approvals, 1 expense and 2 calendar entries remain, with the historical author profile retained.
- [x] Register Song Ye-eun as staff with login ID `song`, hire date 2026-11-19 and phone 010-5874-9949; a strong temporary password was generated after the initial weak password was rejected, and employee login, profile details and shared access were verified. Temporary administrator permissions were removed.

# SVG interaction effects

# Selected security findings
- [x] Fix only the six selected access-policy findings covering surveys, votes, report reactions, sales channels, promotions, and calendar events; verified unapproved denial, approved-staff reads, valid anonymous voting, invalid-option rejection, cleanup, a rescan with none of the six present, and finding status updates.

# Expense administration
- [x] Add a separate accounting-subject field with document-driven auto-fill, detail/voucher/export display, and focused tests; verified advertising-quote auto-fill (광고선전비, ₩120,000), saved detail/A4, CSV export, 17 passing tests and temporary-data cleanup.
- [x] Allow multiple receipt, quotation and payment-account attachments on expense vouchers; verified real two-document auto-fill, save/reload, edit preservation, desktop/mobile image reads, two-file ZIP export, 25 passing tests and successful build. Temporary records removed.
- [x] Unify pending-author editing across expense vouchers, document/expense/project approvals, leave and trips; verified ordinary-staff save/reload, linked approval synchronization, database self-approval and post-approval denial, mobile editing, 23 tests and successful build. Temporary records removed.
- [x] Allow editing and persistence of document-only voucher positions; verified signed-in creation, administrator edit, reload, A4 read-back, mobile display, and nine tests.
- [x] Add administrator editing and confirmed deletion for expense records, preserving submitter and approval status.
- [x] Verify general-director save of another employee's expense without value changes, temporary-record edit/read-back/delete cancellation/confirmed deletion, six permission and visibility tests, and successful build.

# Expense visibility

# Calendar monthly leave labels

- [x] Display monthly leave labels for employees under one year, including Kim Juhan and Choi Hayong.
- [x] Verify both labels in the signed-in calendar with no runtime errors and a successful build; leave balances unchanged (display-only fix).

- [x] Open ordinary expense records and receipts to signed-in staff through row-linked storage permissions.
- [x] Add confidential expense visibility and selected staff at registration and detail settings.
- [x] Verify admin registration, selected audience read-back, visibility changes and existing receipt download; three rule tests passed.
- [ ] Verify Park Juwon's signed-in receipt access and confidential denial; blocked because the staff session request was declined.

- [x] Add two-tone SVG navigation badges and selection feedback.
- [x] Add shared button SVG click feedback and reduced-motion support.
- [x] Verify isolated SVG rendering, button actions, reduced motion and successful build; authenticated page integration remains unverified without an active session.
# SHFoodHub season 2, phase 1 (draft only)
- [x] Finish frontend-only task loading, realtime row updates, exact counts and paginated historical views.
- [x] Finish Today, board and archive layouts, filters, repeat hint and centralized menu visibility.
- [x] Verify 74 unit tests, authenticated administrator/staff read flows, 1,358-row Excel export, 390px Today/archive, automatic typecheck/build and independent review; fix both review findings.
- [x] Report changed files, checked and unverified items; do not publish. Existing app data was not touched; draft-only example rows/accounts were used during verification.
- Remaining verification (not implementation): actual production-scale latency; repeat execution, design/promotion registration and drag/delete persistence after the final refinements were not rerun because they write data.

# SHFoodHub season 2, phase 2 (draft only)
- [x] Repeat work: "반복 업무로 만들기" on board cards, Today rows and task dialogs opens the template dialog prefilled without saving; frequently repeated suggestions (90 days, 5+ same title, top 5, paginated); next/last generation dates, list toggle, creator-opens-screen notice, weekend/holiday skip for daily templates stored as a reserved template tag (no new column).
- [x] Notifications: type tabs, grouping within the loaded range, exact count badges (99+), confirmed tab/group mark-read limited to the signed-in user, navigation to the related task/approval, admin notification rule for task creation in one tested function.
- [x] Weekly meeting tab: per-assignee cards, Monday weeks, history-first completed counts with updated_at fallback label, admin-only team view, A4 print view, 390px stacking.
- [x] Verified with 118 unit tests, build OK, signed-in "[예시]" administrator and staff sessions on desktop and 390px; both review findings fixed. Example rows and accounts removed afterwards. Not published.
- Not verified: production-scale data, real printer output, a template actually generating on a working day, drag-move history and approval deep link against real records.

# 홈쇼핑 방송 채널 추가 복사 (draft only)
- [x] 관리자 전용 「채널 추가 복사」 버튼(타임라인·목록·표·상세), 복사 창, 중복 확인, 자료 선택 복사, 저장 알림·전체 보기 이동·되돌리기.
- [x] 관리자·일반 직원 계정으로 화면과 데이터 단계 차단 검증, 검증용 건·임시 계정 정리. 수락·배포는 하지 않음.

# 홈쇼핑 방송 표시 순서: 홈쇼핑사 → 상품 (draft only)
- [x] 타임라인 홈쇼핑사 묶음·정렬·고정 칸·모바일 제목 줄, 마감·미정 목록, 월 캘린더, 목록 탭, 상세 제목, 일정 창 선택 목록 통일. 상품×채널 표는 유지.
- [x] 관리자·일반 직원 계정으로 데스크톱·390px 검증, 검증용 건·임시 계정 정리. 데이터·구조 변경 없음, 수락·배포 안 함.
