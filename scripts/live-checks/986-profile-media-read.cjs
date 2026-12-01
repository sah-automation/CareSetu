#!/usr/bin/env node
"use strict";

/**
 * #986: external, agent-runnable replay of the captured operator photo symptom.
 *
 * Usage:
 *   LIVE_OPERATOR_ACCESS_TOKEN=... node scripts/live-checks/986-profile-media-read.cjs
 *   LIVE_OPERATOR_AUTHORIZATION="Bearer ..." LIVE_BACKEND_URL=https://api.example \
 *     node scripts/live-checks/986-profile-media-read.cjs
 *
 * The check accepts either a restored 200 photo stream or the exact typed 503
 * envelope from the incident. Any other status or code is a FAIL. A typed 503
 * also requires a matching PHI-free Cloud Run log entry for its trace, so log
 * correlation failures never count as a pass.
 *
 * Exit: 0 = pass, 1 = fail, 2 = environment untrustworthy.
 */

const { execFileSync } = require("node:child_process");
const fs = require("node:fs");

const BACKEND_URL = (
  process.env.LIVE_BACKEND_URL || "http://localhost:8000"
).replace(/\/+$/, "");
const EXPECTED_CODE = "OPERATOR_PROFILE_PHOTO_STORE_UNAVAILABLE";
const REQUEST_TIMEOUT_MS = 30_000;

function authorization() {
  if (process.env.LIVE_OPERATOR_AUTHORIZATION)
    return process.env.LIVE_OPERATOR_AUTHORIZATION;
  const tokenFile = process.env.LIVE_OPERATOR_TOKEN_FILE;
  const token = tokenFile
    ? fs.readFileSync(tokenFile, "utf8").trim()
    : process.env.LIVE_OPERATOR_ACCESS_TOKEN || "";
  return token ? `Bearer ${token}` : "";
}

function report(status, message) {
  console.log(`${status}: ${message}`);
}

function checkLog(traceId) {
  const project = process.env.GCP_PROJECT_ID;
  if (!project || !traceId) {
    report(
      "FAIL",
      "GCP_PROJECT_ID and a response trace_id are required for typed 503",
    );
    return false;
  }
  const service = process.env.CLOUD_RUN_SERVICE || "caresetu-backend";
  const region = process.env.GCP_REGION || "asia-south1";
  const filter = `resource.type="cloud_run_revision" AND resource.labels.service_name="${service}" AND "${traceId}"`;
  try {
    const output = execFileSync(
      "gcloud",
      [
        "logging",
        "read",
        filter,
        `--project=${project}`,
        `--region=${region}`,
        "--since=1h",
        "--limit=20",
        "--format=json",
      ],
      {
        encoding: "utf8",
        timeout: REQUEST_TIMEOUT_MS,
        stdio: ["ignore", "pipe", "ignore"],
      },
    );
    const entries = JSON.parse(output);
    const matched = entries.some((entry) => {
      const text = JSON.stringify(entry);
      return (
        text.includes("iam_upstream_failure") &&
        text.includes(EXPECTED_CODE) &&
        text.includes("503")
      );
    });
    if (!matched) {
      report("FAIL", `no PHI-free 503 log entry for trace ${traceId}`);
      return false;
    }
    report("PASS", `matching PHI-free log entry for trace ${traceId}`);
    return true;
  } catch (error) {
    report(
      "FAIL",
      `cloud log correlation unavailable: ${error.code || error.name}`,
    );
    return false;
  }
}

async function main() {
  const auth = authorization();
  if (!auth) {
    report(
      "FAIL",
      "set LIVE_OPERATOR_AUTHORIZATION or LIVE_OPERATOR_ACCESS_TOKEN",
    );
    return 2;
  }

  let response;
  try {
    response = await fetch(`${BACKEND_URL}/v1/operator/profile/photo`, {
      headers: { Authorization: auth },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (error) {
    report("FAIL", `request did not complete: ${error.name}`);
    return 1;
  }

  const traceId = response.headers.get("x-trace-id") || "";
  if (response.status === 200) {
    const contentType = response.headers.get("content-type") || "";
    const bytes = (await response.arrayBuffer()).byteLength;
    if (!contentType.startsWith("image/") || bytes <= 28) {
      report(
        "FAIL",
        `200 response was not a usable image (${contentType}, ${bytes} bytes)`,
      );
      return 1;
    }
    report("PASS", `operator photo restored (${bytes} image bytes)`);
    return 0;
  }

  let body = {};
  try {
    body = await response.json();
  } catch (_error) {
    body = {};
  }

  const expected = process.env.LIVE_EXPECT_STATUS || "auto";
  const typedOutage =
    response.status === 503 &&
    body.code === EXPECTED_CODE &&
    Boolean(body.trace_id);
  if (expected === "503" && !typedOutage) {
    report(
      "FAIL",
      `expected typed 503, got ${response.status} code=${body.code || "none"}`,
    );
    return 1;
  }
  if (expected !== "503" && !typedOutage) {
    report(
      "FAIL",
      `unexpected response ${response.status} code=${body.code || "none"}`,
    );
    return 1;
  }

  report(
    "PASS",
    `typed outage asserted code=${body.code} status=${response.status}`,
  );
  return checkLog(body.trace_id || traceId) ? 0 : 1;
}

main()
  .then((code) => process.exit(code))
  .catch((error) => {
    report("FAIL", `loop crashed: ${error.name}`);
    process.exit(1);
  });
