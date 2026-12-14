# Development and review workflow

## Start a task

Follow GitHub Flow. Keep `main` stable and create a dedicated branch from current `main` for each task by default. A branch name such as `docs/masar-002-context-engineering` identifies the work.

Read the [relevant context](../AGENTS.md), inspect the working tree and agree on scope, acceptance criteria and validation. Follow the [constitution](CONSTITUTION.md) for approval boundaries and evidence.

## Implement and validate

- Keep changes focused. Update the documentation that owns any changed decision.
- Run relevant [local checks](../README.md#commands) and exercise affected behavior. For documentation changes, check relative links, formatting and the full change set, including new files.
- Record results, deviations and remaining risks. Resolve failures or identify them explicitly for review.
- Before committing, verify the repository-local author using `git config --local --get user.name` and `git config --local --get user.email`.
- Make meaningful, atomic [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/), such as `docs: clarify language preferences`. Never force-push or rewrite shared history.

## Review and delivery

1. Deliver changes through a pull request targeting `main`. Summarize scope, validation evidence and remaining risks so reviewers can assess the change without local files.
2. Require independent review of the changes and evidence. Address findings, repeat affected checks and request re-review of corrections.
3. Until CI is configured, require documented local validation. Once configured, require the automated checks to pass.
4. Require explicit human approval before merging. Prefer a merge commit to preserve development history. Never enable automatic merging.

## Local reports

Keep concise English Markdown reports in the Git-ignored `.reports/<task-id>/` directory. Create each report only when its stage occurs.

| File                | Record                                                                        |
| ------------------- | ----------------------------------------------------------------------------- |
| `plan.md`           | Approved scope, sequence and acceptance criteria                              |
| `implementation.md` | Changes, checks and results, deviations, open decisions, risks and Git status |
| `review.md`         | Independent findings with severity, evidence and review outcome               |
| `resolution.md`     | Responses to findings and verification                                        |
| `re-review.md`      | Independent verification of corrections and outstanding findings              |
| `final.md`          | Delivery status, residual risks and approval state                            |

For clipboard handoff, copy only the latest report using native PowerShell. Set `$reportPath` to the current report before copying it.

```powershell
$reportPath = Read-Host 'Path to the latest report'
Get-Content -LiteralPath $reportPath -Raw -Encoding UTF8 | Set-Clipboard
```
