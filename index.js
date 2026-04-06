const core = require("@actions/core");
const github = require("@actions/github");
const crypto = require("crypto");
const { readFileSync, existsSync, writeFileSync, mkdirSync } = require("fs");
const { resolve, dirname } = require("path");

const API_BASE = "https://www.getpageguard.com";

// Load public signatures (bundled with action)
const signatures = require("./lib/signatures.json");

function scanDependencies(projectPath) {
  const detected = [];
  const files = {};

  const pkgPath = resolve(projectPath, "package.json");
  if (existsSync(pkgPath)) {
    try {
      files["package.json"] = readFileSync(pkgPath, "utf-8");
    } catch {}
  }

  const configFiles = [
    "next.config.js", "next.config.mjs", "nuxt.config.ts",
    "vite.config.ts", "app.json", "angular.json",
  ];
  for (const f of configFiles) {
    const fPath = resolve(projectPath, f);
    if (existsSync(fPath)) {
      try { files[f] = readFileSync(fPath, "utf-8"); } catch {}
    }
  }

  const allContent = Object.values(files).join("\n");
  const deps = files["package.json"]
    ? (() => {
        try {
          const pkg = JSON.parse(files["package.json"]);
          return { ...pkg.dependencies, ...pkg.devDependencies };
        } catch { return {}; }
      })()
    : {};

  for (const sig of signatures) {
    let matched = false;
    for (const dep of sig.dependencies) {
      if (deps[dep]) { matched = true; break; }
    }
    if (!matched) {
      for (const pattern of sig.patterns) {
        if (allContent.includes(pattern)) { matched = true; break; }
      }
    }
    if (matched) detected.push(sig);
  }

  return detected;
}

function buildComment(techs, url, scanId, { gateEnabled, gatePass, score, threshold } = {}) {
  const totalData = techs.reduce((sum, t) => sum + t.dataTypeCount, 0);
  const totalCookies = techs.reduce((sum, t) => sum + t.cookieNames.length, 0);
  const thirdParties = [...new Set(techs.map(t => t.thirdPartyName).filter(n => n !== "Unknown"))];

  let body = `## 🛡️ PageGuard Privacy Scan\n\n`;
  body += `| Metric | Value |\n|--------|-------|\n`;
  body += `| Technologies | ${techs.length} |\n`;
  body += `| Data Types Collected | ${totalData} |\n`;
  body += `| Cookies | ${totalCookies} |\n`;
  body += `| Third Parties | ${thirdParties.length} |\n`;

  if (gateEnabled) {
    const gateLabel = gatePass ? "✅ PASS" : "❌ FAIL";
    body += `| Compliance Gate | ${gateLabel} (score ${score} / threshold ${threshold}) |\n`;
  }

  body += `\n`;

  if (techs.length > 0) {
    body += `### Detected Technologies\n\n`;
    const byCategory = {};
    for (const t of techs) {
      if (!byCategory[t.categoryLabel]) byCategory[t.categoryLabel] = [];
      byCategory[t.categoryLabel].push(t);
    }
    for (const [cat, items] of Object.entries(byCategory)) {
      body += `**${cat}**\n`;
      for (const t of items) {
        body += `- ${t.name} — ${t.summary} (${t.dataTypeCount} data types)\n`;
      }
      body += `\n`;
    }
  }

  if (scanId) {
    body += `\n[View full report](${API_BASE}/report?id=${scanId})\n`;
  }

  body += `\n---\n*🦝 Scanned by Bandit — [PageGuard](https://getpageguard.com)*\n`;
  if (!gateEnabled) {
    body += `<sub>💡 Add \`compliance-gate: true\` to your workflow and Bandit will block PRs that exceed your risk threshold — before they ship.</sub>`;
  } else {
    body += `<sub>💡 Compliance gate active — artifact at \`.pageguard/compliance.json\` • [docs](https://getpageguard.com/docs/github-action)</sub>`;
  }
  return body;
}

async function run() {
  try {
    const scanPath = core.getInput("scan-path") || ".";
    const url = core.getInput("url");
    const apiKey = core.getInput("api-key");
    const generateDocs = core.getInput("generate-docs") === "true";
    const failOnCritical = core.getInput("fail-on-critical") === "true";
    const complianceGate = core.getInput("compliance-gate") === "true";
    const riskThreshold = parseInt(core.getInput("risk-threshold") || "70", 10);
    const gateEnabled = failOnCritical || complianceGate;

    let techs, scanId, score, gapsCount = 0, complianceGaps;

    if (url) {
      // Remote URL scan
      const headers = {
        "Content-Type": "application/json",
        "User-Agent": "PageGuard-Action/1.0",
      };
      if (apiKey) headers["Authorization"] = `Bearer ${apiKey}`;

      const res = await fetch(`${API_BASE}/api/v1/scan`, {
        method: "POST",
        headers,
        body: JSON.stringify({ url }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || `HTTP ${res.status}`);
      }

      const result = await res.json();
      techs = result.technologies;
      scanId = result.id;
      score = result.riskScore?.score || 0;
      complianceGaps = result.complianceGaps;
      gapsCount = complianceGaps?.length || 0;
    } else {
      // Local dependency scan
      const projectPath = resolve(process.env.GITHUB_WORKSPACE || ".", scanPath);
      techs = scanDependencies(projectPath);
      score = Math.min(100, techs.length * 15); // Simple heuristic
    }

    // Build report URL
    const reportUrl = scanId
      ? `${API_BASE}/report?id=${scanId}`
      : API_BASE;

    // Build compliance report
    const totalData = techs.reduce((sum, t) => sum + t.dataTypeCount, 0);
    const totalCookies = techs.reduce((sum, t) => sum + t.cookieNames.length, 0);
    const thirdParties = [...new Set(techs.map(t => t.thirdPartyName).filter(n => n !== "Unknown"))];

    const status = techs.length === 0 ? "pass" : techs.length <= 5 ? "warn" : "fail";
    const exitCode = status === "pass" ? 0 : status === "warn" ? 1 : 2;

    const complianceReport = {
      version: "1.0",
      scanId: scanId || undefined,
      source: url || scanPath,
      scannedAt: new Date().toISOString(),
      scanMode: url ? "url" : "local",
      status,
      exitCode,
      riskScore: score !== undefined ? { score, level: score <= 30 ? "low" : score <= 70 ? "medium" : "high" } : undefined,
      technologies: techs.map(t => ({
        name: t.name,
        category: t.category,
        categoryLabel: t.categoryLabel,
        dataTypeCount: t.dataTypeCount,
        cookieNames: t.cookieNames,
        thirdPartyName: t.thirdPartyName,
        thirdPartyCountry: t.thirdPartyCountry,
      })),
      complianceGaps: complianceGaps?.map(g => ({
        severity: g.severity,
        title: g.title,
        detail: g.detail,
      })) || undefined,
      summary: {
        totalTechnologies: techs.length,
        totalDataTypes: totalData,
        totalCookies: totalCookies,
        thirdParties: thirdParties.length,
      },
      reportUrl: scanId ? reportUrl : undefined,
    };

    // Write compliance.json artifact
    const complianceJson = JSON.stringify(complianceReport, null, 2);
    try {
      const artifactDir = resolve(process.env.GITHUB_WORKSPACE || ".", ".pageguard");
      mkdirSync(artifactDir, { recursive: true });
      writeFileSync(resolve(artifactDir, "compliance.json"), complianceJson);
      core.info("Wrote .pageguard/compliance.json");
    } catch (e) {
      core.warning(`Could not write compliance.json: ${e.message}`);
    }

    // Set outputs
    core.setOutput("technologies-count", String(techs.length));
    core.setOutput("gaps-count", String(gapsCount));
    core.setOutput("score", String(score));
    core.setOutput("compliance-json", complianceJson);
    core.setOutput("report-url", reportUrl);
    if (scanId) core.setOutput("scan-id", scanId);

    // Post PR comment
    const context = github.context;
    if (context.eventName === "pull_request") {
      const token = process.env.GITHUB_TOKEN;
      if (token) {
        const octokit = github.getOctokit(token);
        const gatePass = !gateEnabled || score <= riskThreshold;
        const commentBody = buildComment(techs, url, scanId, {
          gateEnabled,
          gatePass,
          score,
          threshold: riskThreshold,
        });
        const prNumber = context.payload.pull_request.number;

        // Update existing comment or create new
        const { data: comments } = await octokit.rest.issues.listComments({
          ...context.repo,
          issue_number: prNumber,
        });

        const existing = comments.find(
          (c) => c.body && c.body.includes("PageGuard Privacy Scan")
        );

        if (existing) {
          await octokit.rest.issues.updateComment({
            ...context.repo,
            comment_id: existing.id,
            body: commentBody,
          });
        } else {
          await octokit.rest.issues.createComment({
            ...context.repo,
            issue_number: prNumber,
            body: commentBody,
          });
        }
      }
    }

    // Generate docs on push to main (with dedup to avoid burning credits)
    if (generateDocs && apiKey && scanId && context.eventName === "push") {
      // Hash detected technologies to detect meaningful changes
      const techHash = crypto
        .createHash("sha256")
        .update(JSON.stringify(techs.map((t) => t.name).sort()))
        .digest("hex")
        .slice(0, 16);

      const cachePath = resolve(
        process.env.GITHUB_WORKSPACE || ".",
        ".pageguard",
        "last-gen-hash"
      );

      let lastHash = null;
      try {
        if (existsSync(cachePath)) {
          lastHash = readFileSync(cachePath, "utf-8").trim();
        }
      } catch {}

      if (lastHash === techHash) {
        core.info(
          "Dependencies unchanged since last generation — skipping to save credits."
        );
      } else {
        core.info("Generating documents...");
        const res = await fetch(`${API_BASE}/api/v1/generate`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "User-Agent": "PageGuard-Action/1.0",
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({ scanId }),
        });

        if (res.ok) {
          core.info("Documents generated successfully.");
          // Cache the hash so next push with same deps skips generation
          try {
            mkdirSync(dirname(cachePath), { recursive: true });
            writeFileSync(cachePath, techHash);
          } catch (e) {
            core.warning(`Could not write dedup cache: ${e.message}`);
          }
        } else {
          const data = await res.json().catch(() => ({}));
          core.warning(`Document generation failed: ${data.error}`);
        }
      }
    }

    // Compliance gate
    if (gateEnabled && score > riskThreshold) {
      core.setFailed(`Risk score ${score} exceeds threshold ${riskThreshold}. View report: ${reportUrl}`);
    }

    core.info(`PageGuard scan complete. ${techs.length} technologies detected. Score: ${score}`);
  } catch (error) {
    core.setFailed(`PageGuard scan failed: ${error.message}`);
  }
}

run();
