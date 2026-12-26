# Releases

Every push to `main` that passes CI starts the workflow [`publish`](../../.github/workflows/publish.yaml). It publishes the image of that commit as `sha-<commit>` and moves `nightly` to the newest commit on `main` that has an image. A release promotes such a commit. The workflow [`release`](../../.github/workflows/release.yaml) builds nothing. It takes the archives, their SBOMs and the image that CI verified for the commit. Before it writes anything, it verifies that the workflow `publish` on `main` attested the build provenance and the SBOM of both archives and of the image of each architecture. [Continuous integration](ci.md#workflow-publish) describes these attestations.

|Job of `release`|Runs|Does|
|-|-|-|
|`check`|For tag and trial run|Checks commit, version, run of CI, attestations and checksums|
|`publish`|For tag, after `check`|Creates release as draft, tags image with version and publishes release|
|`latest`|After `publish`|Moves `latest` to highest stable release|

A release runs the workflow and its [scripts](../../.github/scripts/) as the tagged commit holds them. A trial run takes both from the branch it starts on, so it can pass where the tag of an older commit fails.

1. Raise `version` of the package `adunata` in `server/Cargo.toml` and `client/package.json`, for example to `0.2.0`, and run `cargo update --workspace` in `server/` so that `server/Cargo.lock` follows. Regenerate the API document and the client code as [API contract](../../CONTRIBUTING.md#api-contract) describes, because the document carries the version. For the first stable release, also remove the paragraph on schema changes from [Updates](../operating/installation.md#updates), because the product site links the guide at the commit of the release.
2. Merge the change through a pull request. Wait until CI and `publish` passed for its commit on `main`.
3. Try the release without publishing anything. Under Actions, `Release`, Run workflow, enter the tag and that merge commit. The run checks the conditions, the archives and the attestations and stops before it writes anything.
4. Tag the commit on `main` that CI ran for, which is the merge commit of the pull request, not the commit inside it. Push the tag:

    ```sh
    git tag v0.2.0 <commit>
    git push origin v0.2.0
    ```

The workflow stops with a message when the tag is not on `main`, when the tag does not equal the version of all three files, when the commit does not raise the version above its first parent, when `sha-<commit>` does not exist or when CI no longer keeps the archives of the commit. It also stops when an attestation is missing or cannot be verified and when the attested SBOM of an archive or an image differs from the SBOM inside it or, for an archive, from the file next to it. The message names the artifact and the kind of attestation. CI keeps the archives for 30 days. After that, a new commit that raises the version is needed. A commit whose artifacts have no attestations cannot become a release and needs a new commit too. A version with a pre-release part, such as `0.2.0-rc.1`, becomes a pre-release and leaves `latest` where it is. A failed run can run again within a day, because each step accepts what an earlier attempt left and the archives between its jobs last a day. Later, run all its jobs again. For `publish`, run all jobs again within a day, because CI keeps the images for a day. [Continuous integration](ci.md#workflow-publish) says why all of them. After that, a new run stops for a commit whose image has no index. The next push to `main` that passes CI then publishes its own commit.
