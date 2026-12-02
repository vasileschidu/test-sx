---
name: autosave
description: Start the periodic context save (the `handoff` skill every 50 minutes) and the origin/main watcher (every 50 minutes) for this session without creating duplicate jobs. Use at the start of a session, or when Andrian says "autosave", "pornește salvarea".
---
# Autosave (hand-off + main check every 50 min)

Cron can't express "every 50 min" in one job, and the scheduler shifts recurring jobs by up to 30 min. So each run is a
**one-shot job that schedules the next one-shot 50 min later** (a chain). Andrian chose 50 min on 2026-12-02 (was 30).

1. Load `CronList`, `CronCreate` (ToolSearch `select:CronList,CronCreate`). Check the time with `date "+%H:%M %d %m"`.
2. If a job's prompt starts with `[autosave chain]` → don't create another. Otherwise `CronCreate` with
   `recurring: false`, cron pinned to **now + 50 min** (`M H DoM Mon *`, avoid minute 0 / 30), prompt:
   "[autosave chain] Run /handoff. Then, with CronCreate (recurring: false), schedule the next run 50 minutes from the
   current time (pinned minute/hour/day/month) with this exact same prompt, so the hand-off keeps running every 50 min."
3. If a job's prompt starts with `[main-watch chain]` → don't create another. Otherwise `CronCreate` with
   `recurring: false`, cron pinned to **now + 30 min** (offset from the hand-off), prompt:
   "[main-watch chain] Run `.claude/hooks/main-check.sh --new-only`. If it prints commits, tell Andrian in Romanian,
   briefly: who changed what on main, and offer to merge main into andrian-sandbox + run sd-regression. If it prints
   nothing, reply with one short line that main has nothing new. Then, with CronCreate (recurring: false), schedule the
   next run 50 minutes from the current time (pinned minute/hour/day/month) with this exact same prompt."
   (Andrian asked 2026-11-16 to be told whenever main changes.)
4. Run the `handoff` skill once now so the note is current.
5. One line back: "Autosave on: /handoff and main check every 50 min (next <time> / <time>); session-only."

Notes
- Cron jobs live only in this session; the PreCompact / SessionStart hooks in `.claude/settings.local.json` persist.
- A busy session delays a run; the next one is counted from when it actually ran (never shorter than 50 min).
- If a chain breaks (no `[… chain]` job in `CronList`), run this skill again.
- To stop: `CronDelete` the pending `[… chain]` job.
