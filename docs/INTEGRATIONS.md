# My Lists integrations

My Lists owns routines, chore assignments, completion, daily stars, and rewards. HomeHub and My Calendar can consume small read-only projections. My Kitchen owns groceries.

## HomeHub Today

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

`calendarChores(state)` returns explicitly dated extra chores as all-day entries with `id`, `childId`, `date`, `title`, and `completed`. Upsert by the stable `my-lists:<chore-id>` ID. When reconciling the full projection, remove previously imported My Lists IDs that are absent. Keep the date as a local calendar date string through display and filtering. Recurring routines and undated one-time chores stay in My Lists.

## Local adapter and shared rollout

These functions are pure projections of the My Lists state. In a trusted, same-origin preview, a consumer can call them with `readState()` from `src/store.js` and refresh when the `my-lists.v1` storage key changes. The key is scoped to the browser profile and origin. Separate deployments need a shared data source.

For the Firebase rollout, publish both projections from the shared household data and keep all date boundaries in the same household timezone. Use parent membership for routine, chore and reward management. Define narrow completion writes for the display account and restrict its reads to the checklists and display projection. Keep day corrections, reward settings and payment history parent-only. Rules and emulator tests should cover parent, display, unrelated household and anonymous sessions. Use one canonical record per child and local day, and one reward record per child and Monday, with transactional approval and payment transitions. Validate cross-device and offline reconciliation before moving family data.
