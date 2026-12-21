# Architecture rules

- VAT settlement amounts are calculated separately from supply-only voucher items in a shared helper; exports use stored tax amounts for opted-in expenses, and database triggers reserve invoice confirmation for expense administrators and the expense's own submitter.

- Expense PDF previews render authorized signed-file bytes locally with PDF.js, preserving receipt access rules and avoiding browser PDF-plugin dependence.

- Determine monthly leave mode from hire date and the displayed period, not a positive balance, so newly hired staff with zero accrued days are classified correctly.

- Shared navigation uses the decorative NavGlyph SVG component and semantic CSS tokens; this keeps interaction artwork consistent without changing link names or permissions.
- Shared button SVG feedback is decorative and pointer-triggered, with reduced-motion overrides; this preserves existing actions and accessible labels.
- Expense row and receipt access share database-enforced visibility rules; the private receipts bucket issues signed URLs only for authorized audiences, so exports and direct file access cannot bypass confidential settings.
- Expense creation, pending-author editing and administrator editing share the voucher form; updates preserve submitter and approval status, retain existing attachments unless individually removed, and keep receipt_url synchronized with the first receipt_urls entry for legacy readers while database policies and triggers authorize mutations.
- Pending request edits use a shared ownership/status predicate; linked leave and trip edits use their structured forms and database-atomic approval synchronization to prevent stale approval details and approval races.
- Leave rejection and deletion use a role-checked atomic database function to clean up linked records without partial deletion. CEO edits of approved leave preserve approval status; leave cancellation deletes linked calendar rows only after updating the leave row, avoiding foreign-key-trigger recursion while synchronizing approval closure and balance recalculation.
- Voucher positions are stored per expense independently of account roles, with legacy-only role fallback; document edits must never grant permissions.
- Selected company-shared reads require protected approved_staff membership through is_approved_staff(); admin account creation grants membership server-side, never from signup metadata, to preserve collaboration without admitting self-signups.
- Task views separate live work (unfinished plus recently updated completed work) from paginated historical queries; realtime changes patch individual rows instead of reloading the live list.
- Task filters and tab selection preserve existing URL parameters; historical archive/report queries use exact counts, stable unique ordering and actual returned page sizes to avoid truncation.
- Optional navigation is controlled centrally without removing routes; presentation must never change account permissions or historical records.
- Template options that have no column are stored as reserved tags on the template and stripped when tasks are generated; this avoids schema changes while keeping generated tasks clean.
- Notification reads and writes are always scoped to the signed-in user id in the query itself, with badge numbers from count queries; RLS alone is not relied on because administrators may delete across users.
- Admin-only columns are withheld with column-level grants and read through an admin-checked SECURITY DEFINER function (broadcast_projects.conditions); list columns explicitly instead of select('*') on such tables, and grant SELECT on any column added later, so restricted values never reach non-admin clients.
- Broadcast schedule writes go through one hook that updates the query cache first and restores the snapshot on failure, requesting the changed row back so RLS-blocked writes count as failures; auto-generated schedules keep their recording-day offset so a recording-date change moves only rows still on that offset.
- Broadcast visibility is enforced in RLS: non-admins read only is_visible projects, and child tables (schedules, docs) gate reads through broadcast_project_is_visible(project_id), so any new table linked to broadcast_projects must add the same check; the UI never filters hidden rows itself.
- Broadcast channel copy saves the new case and its chosen docs through one caller-privileged database function (copy_broadcast_project), so the write is atomic, admin-checked in the database and never touches the source rows; schedules are never copied.
