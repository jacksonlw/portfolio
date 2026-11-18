# Issue tracker: Waltz

Work for this repo is tracked as Tasks in Waltz, not GitHub Issues or local files.

## Conventions

- Read and write Tasks only through the Waltz tools (`get_task`, `get_thread`, `create_task`, `update_task`, `set_labels` and the rest your Run is given). Never `gh issue` and never files under `.scratch/`.
- A Task's content is its brief: what to build, why, and its acceptance criteria. Write it so the next agent can work without guessing.
- Mention another Task as its chip, `[Title](task:<id>)`, never a bare number.
- Waltz pushes branches, opens and merges pull requests itself. Agents don't push or open PRs.

## When a skill says "publish to the issue tracker"

Create a Waltz Task with `create_task`, labelled for the step it needs next (see `triage-labels.md`).

## When a skill says "fetch the relevant ticket"

Read it with `get_task` (with its comments and history), and the thread it came from with `get_thread`.
