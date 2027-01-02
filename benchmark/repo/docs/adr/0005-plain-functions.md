# 0005. Plain functions over classes

Date: 2024-04-15

## Decision

Modules export functions that take plain objects and return new plain objects. They do not change what they were given. We do not use classes for tools, members or loans.

## Consequences

Saving and loading is simple, and a test can write its data by hand.
