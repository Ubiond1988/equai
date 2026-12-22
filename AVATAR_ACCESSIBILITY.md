# EquaAI digital assistant and inclusive interaction

## First prototype

The mobile/PWA interface introduces an original feminine humanoid digital-face illustration in a Matrix-inspired green-on-dark environment. It is a visual identity prototype, not a photorealistic face and not a representation of a real person.

The face is optional. The user can hide it and continue with the same chat in text-only mode. The interface must never require looking at the avatar to understand a response.

## Interaction states

- **Ready:** calm static face and a text status announcement.
- **Listening:** optional microphone interaction, only after the user activates dictation and grants the platform permission.
- **Speaking:** optional text-to-speech, only after the user presses the read-aloud control.
- **Hidden:** no avatar; all chat and accessibility controls remain available.

No speech is played automatically. The user can stop speech. Dictated text is placed in the composer for review and is never sent automatically.

## Accessibility requirements

- Keep all actions as native, keyboard-operable buttons with visible focus.
- Announce state changes through a concise live status, without repeatedly announcing decorative animation.
- Support zoom, larger text, high contrast, reduced motion and screen-reader navigation.
- Do not use colour, facial expression, animation or sound as the sole carrier of meaning.
- Keep text chat available at all times. Voice input/output are enhancements, not prerequisites.
- Do not request microphone access until the user explicitly starts dictation.
- Explain that browser speech recognition may use an operating-system or remote speech service; availability and privacy behaviour depend on platform/browser.
- Do not store voice recordings or transcripts beyond the active composition unless a separate, explicit feature is designed and consented to.

## Communication systems and community validation

The avatar is not an LIS or LIST interpreter. A signing avatar, sign-language translation, Malossi or Lorm encoder must not be shipped as authoritative until it is co-designed, independently reviewed and approved by Deaf and deafblind users and qualified language specialists. Preserve regional variants and user-specific tactile preferences.

Braille output must use a validated Italian Braille engine before it is represented as a reliable translation. The current character preview remains clearly marked as a limited demo.

## Release gates

1. Test the PWA on Android TalkBack and iOS VoiceOver, plus desktop keyboard and screen-reader combinations.
2. Test with reduced motion, large text, high contrast and switch/alternative input.
3. Test microphone denial, cancellation, unavailable speech APIs and unavailable offline voices.
4. Verify that hiding the avatar does not remove or reorder any essential control.
5. Run co-design sessions with people with visual, hearing, deafblind, motor and cognitive disabilities before claiming broad accessibility.
6. Publish known limitations and do not claim WCAG or language-system conformance without appropriate audits.
