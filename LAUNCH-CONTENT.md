# Launch Content — Compliance Gate

---

## Blog post

**Title:** The compliance gate: why your CI pipeline is the best place to stop a privacy leak

Every privacy incident I've seen in the wild has something in common: someone added a tracker, a pixel, or a third-party SDK that shouldn't have been there. Not maliciously — just a dev copying a snippet from the marketing team, or dropping in a new analytics package without thinking about the data it ships.

By the time legal finds out, it's in production. It's been there for six months. And now you're explaining to your users — or a regulator — why their data went somewhere it shouldn't have.

**The fix isn't better audits. It's a gate.**

Today we're shipping the PageGuard compliance gate for GitHub Actions. One flag in your workflow YAML and every pull request gets scanned for tracking technologies, analytics SDKs, and third-party data collectors. If the risk score exceeds your threshold, the check fails — the PR doesn't merge until someone takes responsibility for what they're shipping.

### How it works

```yaml
- uses: getpageguard/pageguard-action@v1
  with:
    compliance-gate: true
    risk-threshold: 70
```

That's two lines. What you get:

- **A PR comment** on every pull request listing every tracker detected, data types collected, and third parties involved
- **A compliance gate** that fails the check if your risk score goes over the threshold
- **A `compliance.json` artifact** — machine-readable, audit-ready, works with any downstream tooling
- **Optional document generation** — on push to main, PageGuard auto-updates your privacy policy to match what you actually ship

### The threshold is yours

Set `risk-threshold: 90` and you're just catching the obvious stuff. Set it to `30` and you're running a zero-tolerance shop. Most teams start at 70 and tighten over time as their stack stabilizes.

The point isn't to block every PR forever. The point is that when someone adds a new tracker, they have to own the decision. The compliance gate makes invisible work visible.

### Why CI is the right place for this

Privacy reviews that happen after launch are expensive. Privacy reviews that happen in legal are more expensive. Privacy reviews that happen because a regulator noticed are the most expensive.

The cheapest place to catch a problem is where the change is being made — in the PR, before it merges. That's what the compliance gate does.

---

Once it's in your workflow, it stays in your workflow. Your whole team gets a privacy reviewer on every PR, for free, with no meetings required.

[Add it to your repo →](https://github.com/marketplace/actions/pageguard-privacy-compliance-scanner)

---

## Tweet thread

**Tweet 1 (hook)**
Every privacy leak starts the same way: someone added a tracker that shouldn't be there.

By the time legal finds out, it's been in prod for 6 months.

We just shipped something to stop that at the source. 🧵

---

**Tweet 2 (the gate)**
Introducing the PageGuard compliance gate.

Two lines in your GitHub Actions workflow. Every PR gets scanned. If the risk score exceeds your threshold, the check fails.

Your stack can't quietly pick up a new data collector anymore.

```yaml
compliance-gate: true
risk-threshold: 70
```

---

**Tweet 3 (what you get)**
On every PR you get:

• A comment listing every tracker + the data types it ships
• A pass/fail compliance gate
• A compliance.json artifact for your audit trail
• An optional auto-updated privacy policy on push to main

All from a 10-line YAML block.

---

**Tweet 4 (the insight)**
The threshold is configurable.

risk-threshold: 90 → catch obvious violations
risk-threshold: 70 → block high-risk changes (default)
risk-threshold: 50 → strict mode, flags most analytics
risk-threshold: 30 → zero-tolerance (healthcare / finance)

Start at 70. Tighten as your stack stabilizes.

---

**Tweet 5 (the lock-in argument — for the blog, not to post verbatim)**
Once a compliance gate is in your workflow, it owns a slot in your CI pipeline permanently. Every new engineer who joins the team inherits it. Every PR that touches dependencies runs through it.

That's not lock-in in a bad way — that's a habit that keeps your users' data where it belongs.

---

**Tweet 6 (CTA)**
Available now on the GitHub Marketplace.

Free to scan. Gate is free. API key unlocks document generation.

Don't ship without Bandit. 🦝

→ [link to marketplace listing]

---

## Short-form (LinkedIn / Bluesky)

**Option A (problem-first)**
Privacy reviews that happen after launch are expensive.
Privacy reviews that happen in legal are more expensive.
The cheapest place to catch a problem is in the PR.

That's what the PageGuard compliance gate does — it sits in your CI pipeline and fails any PR where the privacy risk score exceeds your threshold.

Two lines of YAML. Every tracker your team ships gets flagged before it merges.

[GitHub Marketplace →]

---

**Option B (feature-led)**
New: PageGuard GitHub Action now ships with a configurable compliance gate.

Set compliance-gate: true and a risk-threshold and every PR gets a pass/fail privacy check — plus a full compliance.json artifact for your audit trail.

The privacy policy auto-update on push to main is still there too.

Free on GitHub Marketplace. 🦝

---

## Suggested X thread timing

Post tweet 1 in the morning (9–10 AM CT).
Reply with tweets 2–4 within the same hour.
Skip tweet 5 (internal framing).
Post tweet 6 as a standalone reply 30–60 min later with the marketplace link.
