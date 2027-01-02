# 0003. Days and times

Date: 2024-03-04

## Decision

Moments are stored as ISO 8601 text in UTC. Things that are really about a day, such as a due date, are stored as `YYYY-MM-DD` with no time attached. We do not store local times with an offset.

## Consequences

Days can be compared as text. Messages to members carry a separate wall-clock time, because the sending service wants it that way.
