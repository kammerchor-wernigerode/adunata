# Spec Delta

## MODIFIED Requirements

### Requirement: Third-party notices in the OCI image
The OCI image SHALL contain the license text of Adunata, the notices of the binary and, for each package from nixpkgs in its runtime closure, the license text and a reference to the exact source the package was built from.

#### Scenario: Inspect the image
- **WHEN** an operator copies the license directory out of the OCI image as the operating guide describes
- **THEN** they find the notices of the binary and an entry for each package from nixpkgs in the image, such as glibc and the CA bundle, with its license text and source reference

#### Scenario: License of Adunata in the image
- **WHEN** an operator copies the license directory out of the OCI image as the operating guide describes
- **THEN** it holds the file `LICENSE` with the same content as `LICENSE` in the release archive
