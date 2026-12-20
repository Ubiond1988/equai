# EquaAI accessibility test plan

## Required participants

Recruit and compensate people with lived experience, including:
- Deaf LIS users from different regions and age groups.
- Deafblind people who use LIST, Malossi, Lorm, Braille or other personal systems.
- Blind and low-vision people, including refreshable Braille display users.
- People with hearing, motor, cognitive and learning disabilities.
- Users of Android, iOS, Windows and assistive technologies.

Participation must be voluntary, accessible and paid where possible. Do not ask participants to disclose diagnoses unnecessarily.

## Manual test matrix

| Area | Test | Acceptance condition |
|---|---|---|
| Screen reader | TalkBack, VoiceOver, NVDA/JAWS where relevant | Names, roles, values and focus order are understandable |
| Keyboard/switch | Navigate without touch; switch scanning | All functions reachable; no keyboard trap |
| Zoom/text | 200% zoom, large system text | No loss of content or controls |
| Contrast | Light/dark and high contrast | Text and controls meet WCAG 2.2 AA |
| Motion | Reduced-motion setting | No essential animation; motion can be reduced |
| Braille | Review output with Italian Braille readers | No misleading or incorrect transcription; unsupported characters identified |
| Haptics | Supported Android devices and unsupported devices | User can preview, stop and disable; unsupported state is explicit |
| LIS media | Review video by Deaf LIS users | Linguistic correctness, regional metadata, clear framing and consent |
| LIST/Malossi/Lorm | Co-design sessions with users and specialists | No mapping shipped without validation and documented variant |
| Privacy | Permission denial and revocation | App remains usable; sensor use stops when permission is withdrawn |

## Release gates

- No critical or high-severity accessibility blocker.
- All new communication content has a named reviewer group and licence/consent record.
- No unsupported feature is advertised as working.
- Known limitations are visible in the interface and release notes.
- Test results and remediation issues are public, with participant privacy protected.
