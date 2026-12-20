# EquaAI

**Open AI for everyone — a free, multilingual and community-driven AI desktop project.**

EquaAI is an early open-source Windows desktop client designed to connect to AI models through:
- **Ollama** for models running on the user's own computer.
- **OpenAI-compatible APIs** for providers the user is authorized to access.

The goal is to make AI tools easier to access across languages and devices, while building a transparent, community-governed project.

## Current status

This repository is the initial public source bootstrap (**0.2.0-alpha**). It is not yet a global AI hosting service, a distributed-computing network, or a wealth redistribution system. Those ideas require separate engineering, security, legal, funding and governance work.

## Features in this initial source

- Windows desktop interface built with Python and Tkinter.
- Italian and English interface strings, with a structure ready for additional translations.
- Ollama local chat endpoint.
- OpenAI-compatible chat-completions endpoint.
- Model catalogue with the nine models proposed for future integrations.
- API keys are held in memory only and are not written to the settings file.

## Requirements

- Windows 10/11
- Python 3.10+
- Ollama installed for local inference, or an API provider account for remote inference.

## Run

```powershell
py main.py
```

For local use, start Ollama and select a model that is actually installed on your PC. Large models in the catalogue may require multi-GPU servers and will not run on ordinary computers. Remote providers may charge fees and apply their own limits.

## Model and licence note

The app's source licence does not grant rights to model weights or hosted services. Check each model's current licence and usage terms before downloading, redistributing or using it commercially. The catalogue is informational; availability and model IDs vary by provider.

## Roadmap

1. Complete multilingual UI and accessibility validation.
2. Add model comparison, streaming, cancellation and robust error handling.
3. Publish reproducible Windows builds and signed releases.
4. Design an opt-in volunteer compute network with sandboxing, quotas and revocable consent.
5. Establish transparent, accountable community governance before handling shared funds or economic benefits.

## Contributing

Issues and pull requests are welcome. Never commit API keys, personal data, private conversations or credentials. See [CONTRIBUTING.md](CONTRIBUTING.md) for contribution guidelines.

## Project principles

- Open participation and transparent development.
- Privacy and user control.
- Explicit, revocable consent for any resource sharing.
- No claims of unlimited free cloud compute.
- No promise of guaranteed income or equal wealth distribution.
