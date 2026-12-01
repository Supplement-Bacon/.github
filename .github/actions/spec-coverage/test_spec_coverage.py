"""Unit tests of spec_coverage.py: python3 -m unittest -v (from this directory)."""

import io
import json
import tempfile
import unittest
from contextlib import redirect_stdout
from pathlib import Path

import spec_coverage as sc

PHP_TEST = """<?php

/**
 * Offers paused by quiet hours (RG-01.16, CA-01.15).
 *
 * @covers RG-01.19
 */
class MembershipClockTest extends TestCase
{
    public static function deadlines(): array
    {
        return [
            'RG-06.18 request due at 23:30 leaves at 08:00' => [],
        ];
    }

    public function test_rg_06_03_nominal_case(): void {}

    #[TestDox('CN-02 quota reached on the 25th')]
    public function test_quota(): void {}
}
"""

JS_TEST = """
describe('waiting list', () => {
  it('CP-01.3 caps the deadline at the end of registrations', () => {});
  it('CX-05 full paid journey', () => {});
});
"""


class Repo:
    """A throwaway repository: files and a spec-coverage.json."""

    def __init__(self, config, files=None):
        self._dir = tempfile.TemporaryDirectory()
        self.root = Path(self._dir.name)
        for name, content in (files or {}).items():
            path = self.root / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(content, encoding="utf-8")
        if config is not None:
            text = config if isinstance(config, str) else json.dumps(config)
            (self.root / "spec-coverage.json").write_text(text, encoding="utf-8")

    def run(self, *args):
        out = io.StringIO()
        summary = self.root / "summary.md"
        with redirect_stdout(out):
            code = sc.main(["--root", str(self.root), "--summary", str(summary), *args])
        text = summary.read_text(encoding="utf-8") if summary.exists() else ""
        return code, out.getvalue(), text

    def close(self):
        self._dir.cleanup()


class CheckTest(unittest.TestCase):
    def repo(self, config, files=None):
        repo = Repo(config, files)
        self.addCleanup(repo.close)
        return repo

    def test_owned_id_found_passes(self):
        repo = self.repo(
            {"owned": ["RG-01.16"]},
            {"tests/Unit/MembershipClockTest.php": PHP_TEST},
        )
        code, out, summary = repo.run()
        self.assertEqual(code, 0)
        self.assertIn("ok       RG-01.16  tests/Unit/MembershipClockTest.php", out)
        self.assertIn("`RG-01.16` | `tests/Unit/MembershipClockTest.php`", summary)

    def test_missing_owned_id_fails_and_is_listed(self):
        repo = self.repo(
            {"owned": ["RG-01.16", "RG-02.03", "CA-04.03"]},
            {"tests/Unit/MembershipClockTest.php": PHP_TEST},
        )
        code, out, summary = repo.run()
        self.assertEqual(code, 1)
        self.assertIn("::error::CA-04.03 is owned", out)
        self.assertIn("::error::RG-02.03 is owned", out)
        self.assertNotIn("::error::RG-01.16", out)
        self.assertIn("### Missing\n\n`CA-04.03` `RG-02.03`", summary)

    def test_no_fail_reports_missing_as_warnings(self):
        repo = self.repo({"owned": ["RG-02.03"]}, {"tests/a.php": ""})
        code, out, _ = repo.run("--no-fail")
        self.assertEqual(code, 0)
        self.assertIn("::warning::RG-02.03 is owned", out)

    def test_pending_id_is_reported_without_failing(self):
        repo = self.repo(
            {"owned": [], "pending": ["RG-04.05"]},
            {"tests/a.php": "<?php"},
        )
        code, out, summary = repo.run()
        self.assertEqual(code, 0)
        self.assertIn("pending  RG-04.05", out)
        self.assertIn("### Pending\n\n`RG-04.05`", summary)

    def test_pending_id_already_cited_suggests_owning_it(self):
        repo = self.repo(
            {"pending": ["RG-01.19"]},
            {"tests/Unit/MembershipClockTest.php": PHP_TEST},
        )
        code, out, summary = repo.run()
        self.assertEqual(code, 0)
        self.assertIn('::notice::RG-01.19 is pending but already cited by a test: move it to "owned".', out)
        self.assertIn("### Pending but already cited", summary)

    def test_ids_cited_in_a_docblock(self):
        repo = self.repo(
            {"owned": ["RG-01.16", "CA-01.15", "RG-01.19"]},
            {"tests/Unit/MembershipClockTest.php": PHP_TEST},
        )
        self.assertEqual(repo.run()[0], 0)

    def test_ids_in_test_names(self):
        repo = self.repo(
            # data set name, snake method name, TestDox, Jest/Vitest names
            {
                "paths": ["tests", "src/__tests__"],
                "owned": ["RG-06.18", "RG-06.03", "CN-02", "CP-01.3", "CX-05"],
            },
            {
                "tests/Unit/MembershipClockTest.php": PHP_TEST,
                "src/__tests__/waitlist.test.ts": JS_TEST,
            },
        )
        code, out, _ = repo.run()
        self.assertEqual(code, 0, out)

    def test_only_test_directories_are_searched(self):
        repo = self.repo(
            {"owned": ["RG-02.03"]},
            {"src/QuotaCalculator.php": "// RG-02.03", "tests/a.php": "<?php"},
        )
        self.assertEqual(repo.run()[0], 1)

    def test_vendor_and_node_modules_are_skipped(self):
        repo = self.repo(
            {"owned": ["RG-02.03"]},
            {"tests/vendor/x.php": "RG-02.03", "tests/node_modules/x.js": "RG-02.03"},
        )
        self.assertEqual(repo.run()[0], 1)


    def test_symbolic_links_are_not_followed(self):
        outside = tempfile.TemporaryDirectory()
        self.addCleanup(outside.cleanup)
        secret = Path(outside.name) / "secret.php"
        secret.write_text("RG-02.03", encoding="utf-8")
        (Path(outside.name) / "dir").mkdir()
        (Path(outside.name) / "dir" / "a.php").write_text("RG-02.04", encoding="utf-8")
        repo = self.repo(
            {"owned": ["RG-02.03", "RG-02.04", "RG-02.05"]},
            {"tests/a.php": "RG-02.05", "real/b.php": "RG-02.03"},
        )
        (repo.root / "tests" / "link.php").symlink_to(secret)
        (repo.root / "tests" / "dir").symlink_to(Path(outside.name) / "dir")
        # inside the repository, but still a link: not read either
        (repo.root / "tests" / "inner.php").symlink_to(repo.root / "real" / "b.php")
        code, out, _ = repo.run()
        self.assertEqual(code, 1)
        self.assertIn("ok       RG-02.05", out)
        self.assertIn("::error::RG-02.03 is owned", out)
        self.assertIn("::error::RG-02.04 is owned", out)

    def test_a_test_directory_linking_outside_is_refused(self):
        outside = tempfile.TemporaryDirectory()
        self.addCleanup(outside.cleanup)
        repo = self.repo({"paths": ["tests"]})
        (repo.root / "tests").symlink_to(outside.name)
        code, out, _ = repo.run()
        self.assertEqual(code, 2)
        self.assertIn("must stay inside the repository: tests", out)


class MatchingTest(unittest.TestCase):
    def test_identifiers_match_as_a_whole(self):
        self.assertEqual(sc.find_ids("RG-01.15"), {"RG-01.15"})
        self.assertEqual(sc.find_ids("CP-01.12"), {"CP-01.12"})
        self.assertEqual(sc.find_ids("RG-01.150"), set())
        self.assertEqual(sc.find_ids("CN-01.2"), set())
        self.assertEqual(sc.find_ids("XRG-01.15"), set())
        self.assertEqual(sc.find_ids("CX-051"), set())

    def test_punctuation_around_an_identifier(self):
        text = "(RG-01.07, RG-01.16). See CX-01: 'CN-06 nominal', [CA-06.11]"
        self.assertEqual(
            sc.find_ids(text), {"RG-01.07", "RG-01.16", "CX-01", "CN-06", "CA-06.11"}
        )

    def test_snake_form_in_method_names(self):
        self.assertEqual(sc.find_ids("function test_rg_01_16_offer()"), {"RG-01.16"})
        self.assertEqual(sc.find_ids("function test_CP_01_3()"), {"CP-01.3"})
        self.assertEqual(sc.find_ids("function test_cn_02_quota()"), {"CN-02"})
        self.assertEqual(sc.find_ids("function test_cx_05()"), {"CX-05"})
        # camelCase is not read, and a trailing number changes the identifier
        self.assertEqual(sc.find_ids("function testRg_01_16()"), set())
        self.assertEqual(sc.find_ids("function test_cn_01_2()"), set())


class ConfigTest(unittest.TestCase):
    def run_config(self, config, files=None):
        repo = Repo(config, files if files is not None else {"tests/a.php": ""})
        try:
            return repo.run()
        finally:
            repo.close()

    def assertConfigError(self, config, message, files=None):
        code, out, _ = self.run_config(config, files)
        self.assertEqual(code, 2, out)
        self.assertIn(message, out)

    def test_missing_file(self):
        self.assertConfigError(None, "spec-coverage.json not found")

    def test_invalid_json(self):
        self.assertConfigError("{", "is not valid JSON")

    def test_malformed_identifier(self):
        self.assertConfigError({"owned": ["RG-1.16"]}, "malformed identifiers: RG-1.16")

    def test_identifier_both_owned_and_pending(self):
        self.assertConfigError(
            {"owned": ["CX-01"], "pending": ["CX-01"]}, "both owned and pending: CX-01"
        )

    def test_duplicate_identifier(self):
        self.assertConfigError({"pending": ["CX-01", "CX-01"]}, "twice: CX-01")

    def test_unknown_key(self):
        self.assertConfigError({"ids": []}, "unknown keys")

    def test_missing_test_directory(self):
        self.assertConfigError({"paths": ["spec"]}, "test directory spec does not exist")

    def test_path_outside_the_repository(self):
        self.assertConfigError({"paths": ["../other"]}, "must stay inside the repository")

    def test_no_fail_does_not_hide_a_config_error(self):
        repo = Repo("{")
        try:
            self.assertEqual(repo.run("--no-fail")[0], 2)
        finally:
            repo.close()

    def test_empty_config_passes(self):
        code, _, _ = self.run_config({})
        self.assertEqual(code, 0)


if __name__ == "__main__":
    unittest.main()
