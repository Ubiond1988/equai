# EquaAI accessibility architecture

## Product rule

Accessibility is a first-class product capability, not a cosmetic setting. People who use a communication method must help design, test and approve that method. No feature should claim to replace interpreters, assistive technology or a person's established communication system.

## Supported and planned channels

| Channel | Initial scope | Guardrails |
|---|---|---|
| Screen readers | Semantic web controls; test with TalkBack, VoiceOver and desktop screen readers | Do not rely on colour or visual position alone |
| Braille | Basic Latin character preview using Unicode Braille Patterns | Not a certified Italian Braille transcription engine; grade, language, contractions, accents and formatting need specialist validation |
| Refreshable Braille displays | Future interoperability via supported Android/iOS/desktop accessibility APIs | Do not invent a proprietary hardware protocol |
| Haptics | Optional short/long tactile notification patterns | User-triggered, configurable, cancellable; never encode critical meaning without user training and consent |
| LIS | Community-reviewed video dictionary and learning resources | LIS is a natural language with its own grammar; no automatic word-for-word translation claims |
| LIST | Future tactile sign-language support and learning resources | Co-design with deafblind signers and qualified LIST interpreters |
| Malossi | Educational reference and future configurable tactile interface | Letter-to-hand positions and touch/pinch conventions must be validated with Malossi users and specialist organizations |
| Lorm | Educational reference and future configurable tactile interface | Lorm variants differ by country/community; never assume one universal mapping |
| Alternative access | Switch input, voice control, keyboard, touch and adjustable timing | Must be configurable and tested with users with motor disabilities |

## Architecture boundaries

1. **Content layer:** plain text, conversation messages and metadata remain independent of presentation.
2. **Representation adapters:** Braille, haptic, sign-language media and tactile alphabets are separate adapters. A user chooses which adapter to use.
3. **Community-reviewed content:** sign-language videos, vocabulary, Lorm and Malossi profiles include language/region, contributor, reviewer, licence and version metadata.
4. **Device capability layer:** detect supported browser/OS features at runtime. Unsupported features remain visibly unavailable; do not silently pretend to send tactile output.
5. **Privacy layer:** camera, microphone, contacts, location and sensor access are off until the user explicitly enables a feature. Provide a clear recording/processing indicator and deletion controls.

## LIS and signed-language media

LIS must not be treated as Italian text with gestures substituted word by word. Video content should be produced or reviewed by Deaf LIS signers and qualified professionals, preserve facial grammar and body movement, and document regional variation. LIST requires a separate design process led by deafblind people and LIST specialists. Machine-generated avatar signing is out of scope until it has independent linguistic validation and community approval.

## Braille

The current PWA demo maps only basic uncontracted Latin letters, digits and a few punctuation marks to Unicode Braille Patterns. It intentionally flags unsupported characters. A complete Italian Braille engine must follow the relevant national standards and be tested by Braille readers, including formatting, accented letters, numbers, abbreviations and mathematical notation.

## Haptics

The demo uses the browser Vibration API only when present and only after a direct user action. Browser/device support varies; iOS browser support is limited. Patterns are generic feedback samples, not Malossi or Lorm. Users must be able to disable vibration and choose intensity/timing where the platform allows it.

## Accessibility targets

Use WCAG 2.2 AA as a web baseline, plus platform-specific Android and iOS accessibility guidance. Test actual devices and assistive technologies; automated checks alone are insufficient.
