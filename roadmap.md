# SVG interaction effects

# Expense administration
- [ ] Unify author editing before approval across expenses, approvals, leave and trips; enforce database rules and verify signed-in save/read-back.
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