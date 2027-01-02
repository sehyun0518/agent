# 0004. Callers supply the time

Date: 2024-03-04

## Context

Half of the early tests passed in the morning and failed in the evening. We also want to replay a week of desk activity when something looks odd, and that only works if the code believes it is the week in question.

## Decision

A function that needs to know what time it is takes `now` as a required argument. Nothing in `src/` reads the system clock: no `Date.now()`, no `new Date()` without an argument, and not as a default value for a parameter either. Only the process that starts the backend looks at the real clock.

## Consequences

Some calls are a little longer. A forgotten `now` fails at once, which is what we want.
