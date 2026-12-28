# ADR 0035: Image tag for each minor version

## Context

[ADR 0021](0021-published-artifacts-their-tags-and-the-project-version.md) names `latest` as the only tag of a release that moves.

A fix of the runtime in the image, such as glibc or the CA certificates, needs a new image. `latest` brings it, but also brings minor releases that may need an action from the operator. A tag with the full version brings neither.

## Decision

We will publish a tag with year and minor version, such as `2027.0`, that names the highest stable release of that minor version. A pre-release neither moves nor creates it. A tag with the full version never moves.

No tag names the year alone. The year promises nothing about compatibility, and such a tag would bring minor releases as `latest` does.

A fix of the runtime is a patch release with a version of its own. We rejected publishing a rebuilt image under an existing version, because one version would then name several digests.

## Status

Accepted. It adds to the tags of [ADR 0021](0021-published-artifacts-their-tags-and-the-project-version.md) and supersedes no record.

## Consequences

An operator gets patch releases by pulling the same tag again and decides when to take a minor release.

The tag of an earlier minor version stays and gets no more fixes once a newer minor version is out. Its followers have to change the tag.

A pull can bring another image under the same tag. Whoever needs a fixed image uses the tag with the full version or a digest.

A fix of the runtime costs a release.
