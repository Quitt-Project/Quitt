# quitt — Team and Timeline

## Team

The project uses two languages: TypeScript (client) and Python (backend). It is worth writing down early who leads which part.

Areas to assign:

- Mobile client (React Native + Expo)
- Backend and API (FastAPI)
- Database and models (SQLAlchemy)
- Docker Compose, project setup
- Design and mockups (including the contrast check, see `overview_en.md`, section Accessibility)
- Documentation and presentation

## Timeline

- Development start: 10.11.2026
- Duration: 3 months (until about 10.02.2027)
- Final hand-in / presentation: [DATE]

| Phase | Due date | What must be ready |
|---|---|---|
| 1 | [DATE] | [TO FILL IN] |
| 2 | [DATE] | MUSS ready: receipt photo, manual entry, list |
| 3 | [DATE] | SOLL (OCR, trips), as far as time allows |
| 4 | [DATE] | Testing (including the screen reader test), fixes, presentation |

## How we work

- GitHub organisation: https://github.com/Quitt-Project
- Repository: https://github.com/Quitt-Project/Quitt
- Where we communicate: [TO FILL IN]
- Meetings: [DAY, TIME]
- Sprints: about 2 weeks each, dates from `quitt_Roadmap.pdf`. The last day of each sprint is the freeze day: no new features are merged into `dev`, then the sprint release `dev` -> `main` (tag `sprint-N`)

  | Sprint | Dates | Freeze and release |
  |---|---|---|
  | 1 | 10.11. – 20.11.2026 | 20.11.2026 |
  | 2 | 23.11. – 04.12.2026 | 04.12.2026 |
  | 3 | 07.12. – 23.12.2026 | 23.12.2026 |
  | – | 24.12.2026 – 10.01.2027 | holiday break |
  | 4 | 11.01. – 22.01.2027 | 22.01.2027 |
  | 5 | 25.01. – 05.02.2027 | 05.02.2027 |
  | 6 | 08.02. – 10.02.2027 | 10.02.2027 (hand-in) |

  Not the same as the project-wide feature freeze on 29.01.2027 (roadmap): after that date no new features at all, only fixes.
- Branches and reviews (decision no. 26): branches are created from `dev`, PRs go into `dev`, every PR needs 2 approvals (both other teammates) and green CI checks. Details: `git-workflow.md`
- Accessibility (decision no. 25): requirements in `overview_en.md`, section Accessibility. Everyone who changes the UI ticks the accessibility checklist in their pull request. The contrast check of the design (Sprint 5) is done by the team together before the design is applied; the screen reader test (Sprint 6) on real devices.
- Language of code and comments: English
- Language of documentation and presentation: English / German
