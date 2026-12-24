# Journal UI and its design prototype

The approved design is now the live interface at `/`. It uses the real clock, the existing PouchDB/CouchDB data, and persistent entry and habit operations. It preserves daily, weekly, monthly, future, tag, and catch-up links and adds `#/habits`. Week and month tasks retain their date grain, moved entries retain their history, and full subtask controls remain available through **Subtasks & more**. The desktop live interface uses a wider journal rather than the prototype's presentation frame.

Open **[/prototype](http://localhost:5173/prototype)** with `npm run dev` running.

The `/prototype` route remains a separate interactive sample. It uses a fixed sample journal for December 24, 2026, and keeps edits in memory. Reloading resets the samples. It does not import the live app or connect to PouchDB/CouchDB. The live journal and sample share their visual stylesheet and icons.

## Review of the previous mobile UI

The previous interface had useful foundations: a compact log, direct completion, an accessible composer, and a persistent bottom bar. The main opportunities were:

- **Navigation competes with the journal.** Six destinations plus capture create seven targets across a phone. Daily, weekly, and monthly are different scales of the same content, so they need not compete as separate destinations.
- **Entries have nearly the same visual weight.** Tasks, notes, events, and completed items share similar rows. A reader must inspect the symbols and text to understand the day.
- **Important actions are difficult to discover.** Swipe gestures and overflow menus are efficient once learned, but a new user benefits from explicit completion, scheduling, and carry-forward controls.
- **The header gives little context.** The date is clear, but it can also orient the reader within the week and indicate progress without adding another dashboard.

## Adopted direction

| Area | Prototype |
| --- | --- |
| Main navigation | Journal, Flow, Habits, Collections |
| Calendar scale | Day / Week / Month within Journal |
| Date navigation | Selectable week strip, previous/next period, Today shortcut, month calendar |
| Daily log | Clear task checkboxes, a quiet note treatment, event time labels, collapsible completed entries |
| Capture | Persistent New entry button, bottom sheet with explicit type, date, time, collection, and priority |
| Carry forward | Review each unfinished item: today, someday, or done |
| Habits | Small daily controls and a weekly check-in view |
| Tags | Collections gather related entries across dates |
| Future log | Someday within Flow |

The visual direction uses warm paper, dark green, restrained terracotta, serif headings, and simple line icons. The desktop layout presents the same mobile prototype alongside a short design rationale.

## Try it

1. Complete a task and use Undo; expand the completed section.
2. Add a task, event, or note, then tap its text to edit it.
3. Search by text or collection name.
4. Review the three unfinished tasks in the carry-forward banner.
5. Switch Day / Week / Month, select a date, and return to Today.
6. Explore Flow and Someday, check a habit, and open a collection.

## Boundaries and validation

All `/prototype` content is temporary sample data. The live UI at `/` connects the design to production routing, sync, natural-language capture, subtasks, and habit management. Native dialogs support focus containment, Escape dismissal, and focus restoration; reduced-motion preferences are respected.

Validation includes the production build, lint, the full automated test suite, and browser interaction checks in a fresh profile with remote sync blocked. Browser checks exercise real local storage, persistence after reload, completion and undo, natural-language capture, multiple collections, rescheduling and migration history, weekly/monthly tasks, future entries, habit checks, and the advanced editor. Layout checks cover 320, 390, 430, 768, and 1440 pixel widths. Real-device keyboard and installed-PWA behavior remain separate from the desktop browser checks.
