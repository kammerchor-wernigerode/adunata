# ADR 0037: Planned times carry the name of their time zone

## Context

ADR 0012 knows a day, a wall-clock time without a zone and an instant, and one time zone for the whole instance. A gathering can take place outside that zone, and a journey can start in one zone and end in another. A calendar entry needs to know the zone of its times to be right for every reader. A planned time is an agreement about the clock on the wall at a place. The rules of a zone can change between the day of planning and the day of the gathering.

RFC 3339 writes a time with an offset. The native `Date` of a browser reads it. It reads no zone name inside the string, and it cannot compute the offset of a wall-clock time in a named zone.

## Decision

We will store a planned time with a zone as its wall-clock time and the IANA name of the zone. We will never store an offset. We will compute the offset when we read the value.

We will send such a time in the API as an RFC 3339 string with the offset and the name of the zone in a field beside it. A request may leave the offset out when it names the zone.

We will keep `jiff` in adapters. A port gives the use cases what they need to know about a zone.

## Status

Accepted. It supersedes the sentence of [ADR 0012](0012-wall-clock-times-in-the-instance-time-zone.md) that the API exchanges every time as a string without an offset and the sentence that `jiff` stays inside the conversion function.

## Consequences

A gathering keeps the time on the wall when a country changes its rules.

The API carries an offset for one kind of value. A reader finds the moment without a time zone database.

The server computes an offset at every read of a time with a zone.

A second place in the adapters uses `jiff`, beside the clock.

The client still converts no planned time. It reads the time on the wall from the string.
