# 0001. Search by start of name

Date: 2024-02-12

## Context

The catalogue has about ninety tools and most people at the desk know what the thing they want is called. We looked at a proper search index and it is far more than we need.

## Decision

Search compares the typed text with the beginning of the tool name and with nothing else. Descriptions and categories are not searched.

## Consequences

Typing "sander" will not find "Belt sander". We accept this for now.
