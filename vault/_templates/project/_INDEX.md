# Project Templates

Templates for creating and managing projects within The Forge.

## Templates
- **[project-plan.md](project-plan.md)** -- Full project plan with phases, quality gates, and ticket tracking. Used by the orchestrator skill for multi-step projects, and manually for simpler projects.

## Usage
- **Orchestrator-managed projects:** The `/orchestrator` skill creates project plans automatically using this template. Set `source: orchestrator` in frontmatter.
- **Manual projects:** Copy this template to `vault/_clients/[client]/projects/` and fill in the details. Set `source: manual` in frontmatter. The simpler template at `vault/_templates/client/projects/project-template.md` works for basic task-list projects.
