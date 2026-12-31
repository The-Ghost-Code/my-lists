# My Lists

My Lists is a standalone family routine and chore app. Each child has a Today checklist and a weekly star card with their reward amount when set. Everyone can have personal checklists. Parent view holds routines, one-time chores, day corrections, reward settings, and payment history.

Set up the family in [HomeHub Family](https://the-ghost-code.github.io/home-hub-app/?view=family). Enter the first parent, add more parents and kids, then open My Lists from the same browser. Choose a person in **Lists** to make checklists for them. Milo and Juniper are example profiles. Their saved data remains available through **Parent view → Family → Show Milo and Juniper** after setup.

## Run locally

Use Node.js 20 or later. The app and its tests have no package dependencies.

```sh
npm start
npm test
```

Open [My Lists on localhost](http://localhost:4174). Serve the contents of `src/` from an HTTPS static host for independent deployment. The included server is for local use. On a trusted host, the service worker caches the app shell for offline use after the first visit.

## GitHub Pages

Set the repository's Pages source to **GitHub Actions**. The included workflow runs the tests on each push to `main` and then publishes only `src/`. HomeHub and My Lists use separate paths on the same Pages origin and share the family roster in that browser. My Lists saves checklists and reward records in its own storage key.

## How the local version works

- Open **Parent view → Task library** to browse kids’ and adults’ tasks, search by name, or filter by category. Use **Save** to keep a favorite, or add your own task under **Saved**. You can also select **Save for reuse** when adding a task, chore, or list item.
- Use **Browse tasks** when editing a routine, assigning an extra chore, or filling a personal list. Select several tasks for a list or routine, or one for a chore. A saved task is a reusable copy. Removing it from Saved keeps existing assignments intact. Review which routine tasks count toward stars before saving.
- The browser's local date determines Today. School-day routines run Monday through Friday and weekend routines run Saturday and Sunday. A routine is preserved for a day once that day has recorded activity. Update an individual past day in **Stars & rewards**.
- Mark the tasks that count toward the daily star. Completing all required tasks earns one star, and unchecking any required task removes the automatic star. A day without required tasks awards no automatic star. An excused day contributes zero stars and leaves the weekly target as set.
- In **Parent view → Extra chores**, choose a parent or child under **Assign to**. Everyone has a Today checklist. Parent chores have their own checkmarks and never affect stars. Leave the date blank for today only, or choose a date to show the chore on the calendars. Groceries and shopping lists belong in My Kitchen.
- Each child's goal starts at five stars per Monday–Sunday week. The example profiles have a $3 reward. Set an optional amount for your children under **Stars & rewards**. Edits affect the current week until it is approved, then take effect the following week.
- In **Lists**, choose a person and create a checklist. Select **Schedule** on a new or existing list to pick one date, weekdays, or numbered days of the month. Weekly and monthly schedules support an optional end date and skipped dates for school holidays. A month without a selected day skips that occurrence.
- Scheduled lists appear on the child’s Today page, in HomeHub, and in My Calendar. Each date has its own checkmarks. Use **List date** to review another day. Future dates are previews. Only routine tasks and eligible extra chores count toward stars.
- Approval preserves the terms and star count at approval. Later corrections update the checklist and star totals while preserving the approved reward and its history. Use **Mark paid** after paying separately. My Lists records the date and does not transfer money.
- Local data stays in the current browser profile and origin. Use the same profile to switch between Today and Parent view. The local demo has no sign-in or cross-device sync, and anyone using that browser can open Parent view. The phone layout can be used with its own local data until the shared rollout.

See [integration notes](docs/INTEGRATIONS.md) for HomeHub, My Calendar, and the future household rollout.
