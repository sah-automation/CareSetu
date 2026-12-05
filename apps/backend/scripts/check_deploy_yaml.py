#!/usr/bin/env python3
"""Pre-commit hook: validate deploy.yml uses correct Cloud Run v1 paths
and no --format=json on secrets access."""

from __future__ import annotations

import re
import sys
from pathlib import Path


def main() -> int:
    repo_root = Path(__file__).resolve().parents[3]
    deploy_path = repo_root / ".github" / "workflows" / "deploy.yml"
    if not deploy_path.exists():
        print(f"ERROR: {deploy_path} not found", file=sys.stderr)
        return 1

    content = deploy_path.read_text(encoding="utf-8")
    errors = []

    # 1. Forbid .valueSource.secretKeyRef anywhere (should be .valueFrom)
    if ".valueSource.secretKeyRef" in content:
        errors.append(
            "Found '.valueSource.secretKeyRef' - Cloud Run v1 uses '.valueFrom.secretKeyRef'"
        )

    # 2. Require .valueFrom.secretKeyRef in candidate binding check
    candidate_start = content.find("Assert candidate Cloud Run env and secret bindings")
    if candidate_start != -1:
        block = content[candidate_start : candidate_start + 2000]
        if ".valueFrom.secretKeyRef.name" not in block:
            errors.append("Candidate binding check missing '.valueFrom.secretKeyRef.name'")

    # 3. Require .valueFrom.secretKeyRef in serving binding check
    serving_start = content.find("Assert serving Cloud Run secret binding")
    if serving_start != -1:
        block = content[serving_start : serving_start + 1000]
        if ".valueFrom.secretKeyRef.name" not in block:
            errors.append("Serving binding check missing '.valueFrom.secretKeyRef.name'")

    # 4. Forbid --format=json specifically on secrets versions access
    # Pattern: "secrets versions access" followed by --format=json on same line or nearby
    if re.search(r"secrets versions access\s+[^|&;]*\s+--format=json", content):
        errors.append("Found 'secrets versions access ... --format=json' - use raw payload instead")

    # 5. Canary step should not have post-wait describe + test
    # Look for: execute --wait ... then describe + test COMPLETE within ~500 chars
    execute_idx = content.find("gcloud run jobs execute")
    if execute_idx != -1:
        # Check if --wait is used
        execute_block = content[execute_idx : execute_idx + 500]
        if "--wait" in execute_block:
            describe_idx = content.find("gcloud run jobs executions describe", execute_idx)
            if 0 < describe_idx - execute_idx < 500:
                test_idx = content.find('test "$state" = COMPLETE', describe_idx)
                if 0 < test_idx - describe_idx < 200:
                    errors.append(
                        "Canary step has redundant 'describe + test COMPLETE' "
                        "after 'execute --wait'; rely on --wait exit code"
                    )

    if errors:
        print("ERROR: deploy.yml validation failed:", file=sys.stderr)
        for e in errors:
            print(f"  - {e}", file=sys.stderr)
        return 1

    print("OK: deploy.yml validation passed")
    return 0


if __name__ == "__main__":
    sys.exit(main())
