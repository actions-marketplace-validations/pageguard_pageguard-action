# PageGuard Privacy & Compliance Scanner

> **Privacy compliance in every PR — and a gate that blocks the bad ones.**

[![GitHub Marketplace](https://img.shields.io/badge/GitHub%20Marketplace-PageGuard-green?logo=github)](https://github.com/marketplace/actions/pageguard-privacy-compliance-scanner)

PageGuard's GitHub Action scans your project on every pull request, surfaces every tracker and third-party SDK your code ships, scores your privacy risk, and — when you're ready — enforces a **compliance gate** that fails builds before risky changes ever reach production.

---

## Features

| | |
|---|---|
| **Tech detection** | Matches 100+ trackers, analytics SDKs, ad networks, and data brokers against your dependencies and config files |
| **Risk scoring** | 0–100 risk score with low / medium / high classification |
| **Compliance gaps** | Lists specific GDPR, CCPA, and cookie-law gaps found on each scan |
| **Compliance gate** | Configurable threshold — fail the PR check if risk exceeds your limit |
| **`compliance.json` artifact** | Machine-readable report written to `.pageguard/compliance.json` on every run |
| **PR comments** | Auto-posts (and updates) a summary comment on every pull request |
| **Document generation** | On push to main, auto-generate updated privacy policy, terms, and cookie policy |

---

## Quick start

```yaml
# .github/workflows/pageguard.yml
name: Privacy Compliance

on: [pull_request, push]

jobs:
  scan:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - name: PageGuard scan
        uses: getpageguard/pageguard-action@v1
        with:
          compliance-gate: true      # Block PRs that exceed the threshold
          risk-threshold: 70         # 0–100; default 70
        env:
          GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}
```

That's it. Bandit will post a compliance report on every PR and fail the check when your risk score goes over the threshold.

---

## Persist the artifact

```yaml
      - name: PageGuard scan
        id: pageguard
        uses: getpageguard/pageguard-action@v1
        with:
          compliance-gate: true
        env:
          GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}

      - name: Upload compliance report
        uses: actions/upload-artifact@v4
        with:
          name: compliance-report
          path: .pageguard/compliance.json
```

The artifact is useful for audit trails, downstream jobs, and integrations with your compliance tooling.

---

## Inputs

| Input | Required | Default | Description |
|---|---|---|---|
| `compliance-gate` | No | `false` | **Recommended.** Fail the check if risk score exceeds `risk-threshold`. |
| `risk-threshold` | No | `70` | Score ceiling (0–100). Raise it to warn-only; lower it to enforce stricter compliance. |
| `url` | Yes* | — | Website URL to scan. Required unless `api-key` is provided. |
| `api-key` | Yes* | — | PageGuard API key. Required unless `url` is provided. Unlocks `generate-docs` and higher scan quotas. |
| `generate-docs` | No | `false` | Auto-generate updated legal documents on push to main. |
| `fail-on-critical` | No | `false` | Legacy alias for `compliance-gate`. |

*One of `url` or `api-key` is required.

---

## Outputs

| Output | Description |
|---|---|
| `score` | Risk score (0–100) |
| `technologies-count` | Number of technologies detected |
| `gaps-count` | Number of compliance gaps found |
| `compliance-json` | Full compliance report as a JSON string |
| `report-url` | URL to the full interactive report on getpageguard.com |
| `scan-id` | Scan ID — use with the PageGuard API to generate documents |

---

## The compliance gate

The compliance gate is the reason teams stay on PageGuard. Once it's in your workflow, every engineer who ships a new tracker, analytics SDK, or ad pixel has to justify it — or the PR won't merge.

Set the threshold to match your risk appetite:

| Threshold | Policy |
|---|---|
| `90` | Warn on obvious violations only |
| `70` | **Default** — blocks high-risk changes |
| `50` | Strict — flags most third-party analytics |
| `30` | Zero-tolerance — suitable for healthcare / finance |

```yaml
- uses: getpageguard/pageguard-action@v1
  with:
    compliance-gate: true
    risk-threshold: 50   # Strict mode
```

---

## `compliance.json` schema

```json
{
  "version": "1.0",
  "scannedAt": "2026-04-06T12:00:00.000Z",
  "status": "warn",
  "exitCode": 1,
  "riskScore": { "score": 62, "level": "medium" },
  "technologies": [
    {
      "name": "Google Analytics 4",
      "category": "analytics",
      "dataTypeCount": 8,
      "cookieNames": ["_ga", "_gid"],
      "thirdPartyName": "Google",
      "thirdPartyCountry": "US"
    }
  ],
  "complianceGaps": [
    { "severity": "critical", "title": "Missing cookie consent banner", "detail": "..." }
  ],
  "summary": {
    "totalTechnologies": 4,
    "totalDataTypes": 18,
    "totalCookies": 6,
    "thirdParties": 3
  }
}
```

---

## Generating legal documents

PageGuard can auto-generate a privacy policy, terms of service, and cookie policy tailored to the exact technologies your scan finds — and keep them updated as your stack changes.

```yaml
- uses: getpageguard/pageguard-action@v1
  with:
    api-key: ${{ secrets.PAGEGUARD_API_KEY }}
    generate-docs: true
```

Documents are generated on push to main only. PageGuard deduplicates — if your dependencies haven't changed, credits are not consumed.

Get an API key at [getpageguard.com](https://getpageguard.com).

---

## Support

- Docs: [getpageguard.com/docs/github-action](https://getpageguard.com/docs/github-action)
- Issues: open one in this repo
- Everything else: [getpageguard.com](https://getpageguard.com)

*🦝 Don't ship without Bandit.*
