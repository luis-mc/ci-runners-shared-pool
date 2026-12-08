---
change: minor
task: CRSP747
---
Settings is four sections of rows changed in place (Appearance and sign-in, Updates, Notices and history, Advanced), pages of their own stay one row away; the Audit log is the shared table with the From, Who and search filters; the time pickers are the shared TimeOfDayPicker.
Rows follow the prototype's order with one row per setting: Backups is one row (keep days and time), Export config sits beside Back up now, console settings the prototype does not list are in a More settings fold, and a line under the lead names where the moved pool values live. The Audit log's All chip asks the API for both kinds (`kind=all`; without a kind the API keeps people only).
The prototype's setting addresses (`/settings/signin`, `viewers`, `address`, `notify`, `backup`, `tokens`, `tray`) open Settings at their section; the console's Updates page stays under More settings as Updates and the service.
