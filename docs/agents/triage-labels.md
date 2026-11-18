# Triage Labels

The skills speak in terms of five canonical triage roles. This file maps those roles to the label strings used in Waltz, this repo's tracker. They are the defaults.

| Canonical role    | Label in Waltz    | Meaning                                  |
| ----------------- | ----------------- | ---------------------------------------- |
| `needs-triage`    | `needs-triage`    | Maintainer needs to evaluate this issue  |
| `needs-info`      | `needs-info`      | Waiting on the human for more information |
| `ready-for-agent` | `ready-for-agent` | Fully specified, ready for an AFK agent  |
| `ready-for-human` | `ready-for-human` | Never applied: Waltz's tools refuse it from an agent, since nothing waits on a human to build or merge |
| `wontfix`         | `wontfix`         | Will not be actioned                     |

Waltz sets `in-progress` and `in-review` itself; agents never apply them.

When a skill mentions a role (e.g. "apply the AFK-ready triage label"), use the corresponding label string from this table.
