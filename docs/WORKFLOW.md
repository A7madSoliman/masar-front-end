# Development and review workflow

## Define the objective

Read the [relevant context](../AGENTS.md) and inspect the working tree. Agree on the objective, scope, acceptance criteria, validation and completion conditions. Use the existing task description when it covers these points. Plan work around the objective, even when it spans several requests.

Keep `main` stable. Start each task on a dedicated branch from current `main`. Preserve unrelated work and deliver changes through a pull request to `main`.

Everyone follows the [constitution](CONSTITUTION.md), including its confidentiality and approval rules. Escalate unresolved decisions, scope changes and material risks to the human owner. Pause affected work until resolved and continue independent work within scope. Obtain approval before material product or design changes.

## Implement and validate

Combine planning, implementation and validation when practical. Continue within the approved scope without waiting for a new request at each step.

- Keep changes focused and update the documentation that owns each changed decision.
- Prefer focused, single-scope tasks and smaller pull requests over large multi-page batches.
- Load context progressively by task and inspect targeted design references directly rather than pulling entire files upfront.
- Keep prompts, status updates and local reports concise and scannable.
- Merge independently reviewed and owner-approved work frequently so `main` stays current and diffs remain small.
- Run relevant [local checks](../README.md#commands) and exercise affected behavior. For documentation, check relative links, formatting and the full change set, including new files.
- Record results, deviations and remaining risks. Resolve failures or explain failed, skipped or blocked checks and their impact.
- Before committing, verify the repository-local author name and email. Create meaningful, atomic [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/) incrementally after completing and validating coherent units of work (such as `docs: clarify language preferences`). Do not defer all commits until the end of a task; separate independent implementation, documentation and review corrections where appropriate.
- Report commit messages, SHAs and working-tree status at each delivery checkpoint. Preserve commit history without squashing, force-pushing or rewriting shared history.

Include the objective, scope, validation evidence and remaining risks in the pull request so reviewers can assess it without local reports. Keep this evidence current as changes land on the branch.

## Design fidelity and visual validation

Treat approved design references as the visual source of truth, subject to approved branding, localization and accessibility decisions.

- Inspect relevant desktop and mobile designs directly before implementation, using progressive, targeted context loading.
- Inspect layer geometry, typography, spacing, colors, gradients, image fills, cropping, masks and component states.
- Extract and reuse original images, icons, illustrations and decorative assets. Never silently substitute, mirror or recreate available assets.
- Inspect and reproduce authored prototype interactions, transitions and motion specifications while preserving reduced-motion support and no-JavaScript content visibility.
- Compare actual browser screenshots against the design references section by section at corresponding viewport dimensions, and verify responsive behavior, supported locales and RTL/LTR layouts.
- Report inaccessible assets, unavailable motion specifications, visual discrepancies and conflicts with approved requirements. Obtain owner approval for material visual deviations.
- Passing automated tests does not establish visual fidelity or replace owner visual approval.

## Review and correct

Require independent review in a separate execution context that did not implement the change. Self-review cannot satisfy this requirement. If no independent context is available, leave review pending and request one.

1. Inspect the full change set and evidence against the acceptance criteria and engineering standards. Record findings with severity, evidence and impact.
2. Reviewers may directly correct actionable findings within scope on the task branch. Apply the same implementation and commit standards. Repeat affected checks, inspect the resulting diff and record each correction and its verification.
3. Reviewers may close routine, low-risk corrections after successful validation without further review, even when a bug fix visibly restores agreed behavior. Assess materiality by impact on requirements, data integrity and approval boundaries. For any material or security-sensitive correction, require additional independent review of the correction and its effects by a separate context that did not author it. Escalate uncertain cases to the human owner.
4. Record the review outcome and outstanding findings. Apply the same review rules to subsequent changes. Resolve blocking findings and complete all required reviews before merge.

## Approve, merge and finish

Require documented local validation until CI is configured. Once configured, require automated checks to pass. Confirm the acceptance criteria are met and disclose residual risks before requesting approval. Merge only with **explicit human approval** of the reviewed revision. Renew approval if that revision changes. Never enable automatic merging. Preserve commit history through merge commits without squashing, force-pushing or rewriting shared history.

After confirming the merge, synchronize local `main` with remote `main` by fast-forward and verify the merged work is present. Remove only the merged task branches locally and remotely, after checking for unmerged commits, other users' work and active worktrees. If synchronization or cleanup is unsafe, preserve the work and report the blocker. Mark the task complete only after verifying synchronization, safe cleanup and the agreed completion conditions.

## Local reports

Keep concise English Markdown reports in the Git-ignored `.reports/<task-id>/` directory. Combine related stages in one report when useful. Record only work that occurred and distinguish independent review from implementation.

- Include the objective, acceptance criteria, changes, validation results, deviations, open decisions, risks and Git status as applicable.
- For review and fixes, include findings, corrections, verification, any additional review and the outcome.
- Track delivery, human approval, merge, synchronization and cleanup as they occur.

Keep confidential information and private design references out of reports and review material. For a clipboard handoff, copy only the latest report using native PowerShell.

```powershell
$reportPath = Read-Host 'Path to the latest report'
Get-Content -LiteralPath $reportPath -Raw -Encoding UTF8 | Set-Clipboard
```
