#!/usr/bin/env python3
"""Pre-commit hook: validate .gcloudignore exists at every --source directory in deploy.yml."""

from __future__ import annotations

import sys
from pathlib import Path

import yaml


def main() -> int:
    repo_root = Path(__file__).resolve().parents[3]
    deploy_path = repo_root / ".github" / "workflows" / "deploy.yml"
    if not deploy_path.exists():
        print(f"ERROR: {deploy_path} not found", file=sys.stderr)
        return 1

    data = yaml.safe_load(deploy_path.read_text(encoding="utf-8"))
    jobs = data.get("jobs", {})
    errors = []

    for job_name, job in jobs.items():
        if not isinstance(job, dict):
            continue
        steps = job.get("steps", [])
        for step in steps:
            run = step.get("run", "")
            if not isinstance(run, str):
                continue
            # Find all `gcloud run deploy --source DIR` patterns
            import re

            for match in re.finditer(r"gcloud run deploy\s+\S+\s+--source\s+(\S+)", run):
                source_dir = match.group(1).strip()
                # Resolve relative to repo root
                source_path = (repo_root / source_dir).resolve()
                gcloudignore = source_path / ".gcloudignore"
                if not gcloudignore.exists():
                    errors.append(
                        f"Missing .gcloudignore at {source_dir} "
                        f"(used by --source in job '{job_name}')"
                    )

    if errors:
        print("ERROR: .gcloudignore validation failed:", file=sys.stderr)
        for e in errors:
            print(f"  - {e}", file=sys.stderr)
        return 1

    print("OK: all --source directories have .gcloudignore")
    return 0


if __name__ == "__main__":
    sys.exit(main())
