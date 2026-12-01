# Spec coverage

Checks that every spec identifier a repository owns is cited by at least one
of its automated tests, in the test's name or its docblock. A spec is fully
covered when every identifier is owned by at least one repository and every
repository's check is green. The list of a spec's identifiers, and which
repository owns which, is kept with the project, not here.

- `spec_coverage.py`: the check (Python 3, standard library only).
- `test_spec_coverage.py`: its unit tests, `python3 -m unittest -v` from this
  directory (run by Self CI).
- `action.yml`: the composite action, called by the reusable workflow
  `.github/workflows/spec-coverage.yml`.

## Identifiers

| Form       | Example    | Meaning |
| ---------- | ---------- | ------- |
| `RG-xx.yy` | `RG-03.07` | Business rule yy of feature xx |
| `CA-xx.yy` | `CA-03.02` | Acceptance criterion yy of feature xx |
| `CN-xx`    | `CN-03`    | Nominal scenario of feature xx |
| `CP-xx.n`  | `CP-03.2`  | n-th particular scenario of feature xx |
| `CX-xx`    | `CX-04`    | Cross-feature scenario |

## spec-coverage.json

At the root of the calling repository:

```json
{
  "$comment": "Where the spec and its identifiers live.",
  "paths": ["tests"],
  "owned": ["CA-03.02", "CN-03", "CP-03.2", "RG-03.07"],
  "pending": ["CX-04", "RG-05.01"]
}
```

| Key        | Default     | Meaning |
| ---------- | ----------- | ------- |
| `paths`    | `["tests"]` | Test directories searched (`vendor`, `node_modules` and symbolic links skipped, nothing outside the repository read) |
| `owned`    | `[]`        | Identifiers this repository covers: one missing from every test fails the check |
| `pending`  | `[]`        | Identifiers this repository will cover once their feature is built: reported, never failing |

The check fails on a malformed identifier, an identifier listed twice or both
owned and pending, an unknown key or a missing test directory. A pending
identifier already cited by a test is reported with a notice: move it to
`owned`, so that deleting its last test later turns the check red.

## Citing an identifier in a test

An identifier is matched as a whole (`RG-03.1` is not cited by `RG-03.17`,
`CN-03` is not cited by `CN-03.2`), anywhere in a file under `paths`:

```php
/**
 * Order totals (RG-03.07, CA-03.02).
 */
final class OrderTotalTest extends TestCase
{
    public static function cases(): array
    {
        return ['CP-03.2 a discount larger than the total' => [/* ... */]];
    }

    // PHP method names cannot hold "-" or ".": the snake form counts too.
    public function test_cn_03_order_with_two_items(): void {}
}
```

```ts
it('CN-03 order with two items', () => {});
```

## Adding identifiers to a repository

1. Cite each identifier the change covers in the name or docblock of at least
   one test. An identifier may be owned by several repositories.
2. In `spec-coverage.json`, move it from `pending` to `owned` (add it to
   `owned` if it was not pending). Keep both lists sorted.
3. Run the check locally from the repository root:
   `python3 path/to/.github/.github/actions/spec-coverage/spec_coverage.py`.

## Calling it

```yaml
# .github/workflows/spec-coverage.yml of the calling repository
name: Spec coverage

on:
  pull_request:
  push:
    branches: [main, dev]

permissions:
  contents: read

jobs:
  spec-coverage:
    uses: Supplement-Bacon/.github/.github/workflows/spec-coverage.yml@v4
    with:
      # Warnings only while the features are being built.
      fail-on-missing: false
```

A job calling a reusable workflow cannot set `continue-on-error`:
`fail-on-missing: false` is the equivalent, and keeps the check green while
listing the missing identifiers as warnings and in the job summary.
