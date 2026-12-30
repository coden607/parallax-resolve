# Parallax Resolve

<!-- showcase:start -->
**A mobile-first conflict-reasoning app that separates facts from assumptions and helps plan calmer next steps.**

[![Live demo](https://img.shields.io/badge/live_demo-parallax--resolve.vercel.app-2ea44f?logo=vercel)](https://parallax-resolve.vercel.app) [![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

![Parallax Resolve live demo screenshot](docs/screenshot.png)

**Live demo:** https://parallax-resolve.vercel.app

### Highlights

- Eight analysis modes, from Quick Review to Decision Support
- Local-first saved analyses with search, tags, import/export and comparison
- Relationship check-ins, journal, decision matrix, boundary builder and evidence ledger
- Share-safe redaction and a neutral question bank
- Experimental local sensor lab: motion, rotation, magnetometer, barometer, microphone waveform features and ambient-light detection where supported

**Tech stack:** Next.js (App Router), React, TypeScript, Tailwind CSS, Zod, OpenAI SDK via OpenRouter, Vercel

**Run locally:**

```bash
npm install
npm run dev     # http://localhost:3000
# AI analysis needs OPENROUTER_API_KEY in your own .env.local
```

<!-- showcase:end -->


**Understand first. Resolve wisely.**

Parallax Resolve is a mobile-first conflict reasoning and relationship-support app. It separates facts from assumptions, compares perspectives, evaluates evidence quality, identifies unknowns and contradictions, and helps users plan calmer next steps without claiming to prove truth or deception.

## Production

https://parallax-resolve.vercel.app

## Shipped features

- Eight analysis modes: Quick Review, Deep Analysis, Reality Check, Boundary Planner, Credibility Insight, Relationship Coach, Repair Conversation, and Decision Support.
- Local-first saved analyses with search, filters, favorites, tags, import/export, and comparison.
- Relationship check-ins with seven-day trend summaries.
- Private journal.
- Decision matrix.
- Repair conversation planner.
- Boundary builder.
- Evidence ledger.
- Share-safe redaction.
- Neutral question bank.
- Agreements tracker.
- Physiological arousal/anomaly interpretation with an explicit non-deception boundary.

## Privacy and safety boundaries

Saved history, check-ins, journal entries, agreements, and tool data are stored in the browser unless the user explicitly exports or shares them. OpenRouter credentials stay server-side. Physiological signals are treated as arousal/anomaly information only and are never converted into a probability that someone is lying.

The analyzer includes input limits and a best-effort per-instance request throttle. It is not a substitute for platform-level abuse controls if traffic becomes high.

## Local development

```bash
cp .env.example .env.local
npm install
npm run dev
```

Required for live analysis:

```bash
OPENROUTER_API_KEY=...
```

Optional:

```bash
OPENROUTER_MODEL=openrouter/free
```

## Verification

```bash
npm run typecheck
npm run lint
npm run build
```

GitHub Actions runs those checks for pull requests and pushes to `main`. Vercel builds preview deployments for feature branches and production from `main`.

Secrets are excluded by `.gitignore`.

## Sensor research and validation

The experimental Android-first Sensor Lab detects browser capabilities at runtime and currently samples device acceleration/movement, rotation rate, microphone amplitude and waveform zero-crossing activity, plus magnetometer, barometer and ambient light where the browser exposes those Generic Sensor APIs. Audio is analyzed locally; raw audio is neither recorded nor uploaded. A session baseline supports robust, within-session deviation views. Heart rate, beat-to-beat HRV, electrodermal activity, skin temperature, blood oxygen, blood pressure, respiration belts, eye tracking and thermal data require compatible hardware, manufacturer APIs or separately validated methods; they are not falsely represented as available on every phone. Proximity sensors are generally not exposed to web pages.

The baseline-relative response index is exploratory and **not a deception score**. It summarizes changes across available modalities only; the per-sensor readings and units remain visible to avoid treating unlike physical measurements as interchangeable. The product intentionally reports no deception accuracy until a preregistered, consented, participant-independent validation dataset exists. Evaluation should report sensitivity, specificity, balanced accuracy, calibration, confidence intervals, subgroup performance, and external replication—not a single unqualified accuracy number.

Research informing the design:
- Convertino, Talbot & Mazzoni (2024), *Psychophysiological indexes in the detection of deception: A systematic review*, Acta Psychologica. https://doi.org/10.1016/j.actpsy.2024.104618
- Joshi et al. (2025), *Multimodal machine learning for deception detection using behavioral and physiological data*, Scientific Reports. https://doi.org/10.1038/s41598-025-92399-6
- *Advancements and Challenges in Video-Based Deception Detection: A Systematic Literature Review of Datasets, Modalities, and Methods* (2025), IEEE Access. https://doi.org/10.1109/ACCESS.2025.3533545
- *Deception Detection Technologies: Current Advances and Forensic Challenges* (2026), Forensic Sciences. https://doi.org/10.3390/forensicsci6040094

Additional phone-camera pulse research:
- Shahmirzadi et al. (2026), *Remote photoplethysmography for camera-based vital sign estimation: A systematic literature review, challenges and deployment guidelines*, Array. https://doi.org/10.1016/j.array.2026.100969
- *Passive heart-rate monitoring during smartphone use in everyday life* (2026), Nature. https://doi.org/10.1038/s41586-026-10507-6
- Acharya et al. (2025), *The reliability of remote photoplethysmography under low illumination and elevated heart rates*, npj Digital Medicine. https://doi.org/10.1038/s41746-025-02192-y

The 2026 camera-based heart-rate work uses large, specifically trained and validated models; it is not evidence that a simple browser camera algorithm will be accurate. Camera PPG is therefore not presented as a live pulse measurement in this prototype. These studies explore controlled or dataset-specific methods. Their reported results are not transferable accuracy guarantees for this app or ordinary relationship conversations.
