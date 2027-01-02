# 0002. Amounts in whole cents

Date: 2024-02-20

## Context

The first prototype kept dollars as decimal numbers. After a weekend of test data the ledger was off by three cents and nobody could say where they had gone.

## Decision

Every amount of money in the code is a whole number of cents. This holds for stored values, function arguments and return values alike. No function hands back a fraction of a cent for somebody else to tidy up. Where a calculation does not come out even, the function that does the calculation settles it before returning.

## Consequences

Names of amounts end in `Cents`. Text such as "$12.50" exists only at the edges.
