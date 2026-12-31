# My Lists integrations

My Lists owns routines, chore assignments, completion, daily stars, and rewards. HomeHub and My Calendar can consume small read-only projections. My Kitchen owns groceries.

## HomeHub family roster

HomeHub owns the family name and profiles. Its Family view writes `homehub.family.v1` to browser storage, with `{version: 1, id, name, members: [{id, name, role}]}`. Profile IDs are stable and start with `person-` followed by a UUID. Roles are `parent` and `child`. A family starts with its first parent, then can add more parents and kids. My Lists reads the roster from the same origin and keys personal lists, routines and rewards by profile ID. Changing a name in HomeHub preserves that person's data in My Lists.

The public Pages apps share an origin, so opening both in the same browser profile is enough. A same-origin local preview can also share the roster. Names stay in the browser. These local profiles do not grant authentication or sync across devices.

## HomeHub Today

Open the task library from HomeHub with `#parents?tab=library` on the My Lists URL. The My Lists shell includes `tasks.js` and `library.js`. Built-in tasks are static. Custom tasks and favorites live in `savedTasks` in the existing My Lists document. Older records default to an empty collection. Keep the collection out of child, calendar and display projections.

`homeHubSummary(state, today)` in `src/model.js` returns one tile payload per child. Pass the household's current local `YYYY-MM-DD`. Render the child's display name and avatar, the next unchecked task in checklist order, today's star, and the weekly star count and target. The next task is `null` when everything is done or the list is empty. Link the tile to My Lists using its deployment URL. The projection contains no task notes, reward payouts, or payment history.

```json
{
  "childId": "milo",
  "name": "Milo",
  "avatar": "fox",
  "date": "2026-12-21",
  "nextTask": "Get dressed",
  "dailyStar": false,
  "weekStart": "2026-12-21",
  "weeklyStars": 0,
  "weeklyTarget": 5
}
```

## My Calendar

Parent chores use `parentId` and a completion flag on the chore. Existing child chores keep `childId` and their day records. `calendarChoreEvents(state, sourceUrl)` converts explicitly dated chores to calendar v1 entries. Parent entries include the assignee's name and link to the chore in Parent view. `parentChoresToday(state, today, sourceUrl)` includes same-day assignments for the HomeHub My Lists card. Only the title, completion status and link are shared there.

`calendarLists(state, date, sourceUrl)` produces one read-only, all-day v1 event per scheduled list on the requested household date. The title includes the owner's display name and list title. The ID is `list-<list-id>-<YYYY-MM-DD>` and the link opens the specific list and date in My Lists. Query each visible day rather than expanding an unbounded recurring series. Recompute on changes to `my-lists.v1` or `homehub.family.v1`. Scheduled events omit item text, completions and rewards. The model keeps checkmarks by date separately from ordinary personal list checks.

`calendarChores(state)` returns explicitly dated extra chores as all-day entries with `id`, `childId`, `date`, `title`, and `completed`. Upsert by the stable `my-lists:<chore-id>` ID. When reconciling the full projection, remove previously imported My Lists IDs that are absent. Keep the date as a local calendar date string through display and filtering. Recurring routines and undated one-time chores stay in My Lists.

## Local adapter and shared rollout

These functions are pure projections of the My Lists state. In a trusted, same-origin preview, a consumer can call them with `readState()` from `src/store.js` and refresh when the `my-lists.v1` storage key changes. The key is scoped to the browser profile and origin. Separate deployments need a shared data source.

For the Firebase rollout, publish both projections from the shared household data and keep all date boundaries in the same household timezone. Use parent membership for routine, chore and reward management. Define narrow completion writes for the display account and restrict its reads to the checklists and display projection. Keep day corrections, reward settings and payment history parent-only. Rules and emulator tests should cover parent, display, unrelated household and anonymous sessions. Use one canonical record per child and local day, and one reward record per child and Monday, with transactional approval and payment transitions. Validate cross-device and offline reconciliation before moving family data.
