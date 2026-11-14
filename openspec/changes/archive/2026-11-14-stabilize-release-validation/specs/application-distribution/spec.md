# Spec Delta

## MODIFIED Requirements

### Requirement: GitHub validation and release pipelines
The repository SHALL include GitHub Actions validation on pull requests and primary-branch pushes and a version-tag release workflow. Validation SHALL build and test on Windows. Release publication SHALL depend on successful validation, use matching application/tag versions, and attach the self-contained package and checksums. Repository creation and remote publication SHALL remain separate operational actions.

In validation on CI, a failed packaged browser acceptance run SHALL be rerun once in full from a fresh fixture; local runs SHALL NOT rerun. A test that failed in the first run and passed in the rerun SHALL be reported as flaky by name in the validation job summary and the uploaded test results, and SHALL NOT fail validation. A rerun that fails SHALL fail validation, and its failing tests SHALL be reported by name. Release documentation SHALL require the packaged browser acceptance suite to pass locally, without a Node.js runtime, before a release tag is created.

#### Scenario: Failed release checks
- **WHEN** validation fails for a release tag
- **THEN** no release package is published

#### Scenario: Version mismatch
- **WHEN** a release tag differs from the packaged application version
- **THEN** publication fails with a version mismatch

#### Scenario: Flaky browser test on CI
- **WHEN** a packaged browser acceptance test fails on CI and the fresh rerun passes
- **THEN** validation passes and the job summary and uploaded results name that test as flaky

#### Scenario: Consistently failing browser test on CI
- **WHEN** the fresh rerun of a failed packaged browser acceptance run also fails
- **THEN** validation fails and the job summary names the failing tests

#### Scenario: Local browser run
- **WHEN** a maintainer runs a browser acceptance suite outside CI and a test fails
- **THEN** nothing is rerun and the run fails

#### Scenario: Pre-tag release check
- **WHEN** a maintainer follows the release procedure
- **THEN** it requires a passing local packaged browser acceptance run without Node.js before the version tag is created
