# Technical Explanation — Visual Task Factory (Innodata AI Hackathon · Track 2)

## 1. Track & Problem Definition
This submission addresses **Track 2: Visual Problem & Model Evaluation**. Rather than relying on static VQA benchmarks prone to training-set memorization, Visual Task Factory dynamically generates synthetic images, visual questions, and verifiable ground truth across practical domains (financial chart auditing, logistics counting, spatial navigation, UI occlusion, and laboratory safety).

## 2. Core Architecture & Assumptions
- **Pipeline A (Synthetic Generator)**: Produces both deterministic programmatic stimuli (bar, grouped bar, line trend, shape-color conjunctions, coordinate grids, z-depth occlusion) and vision-model-synthesized vector scenes converted to 2x DPI PNG.
- **Pixel-Only Isolation Barrier**: All SVG/DOM/JSON metadata and ground-truth specs are stripped before rasterizing to a raw PNG. Pipeline B receives strictly the PNG bytes and the shared question.
- **Pipeline B (Blind Visual Solver)**: Defaults to the **exact same vision model** as Pipeline A (`gemini-3.1-flash-lite`) to test self-consistency between visual generation and visual perception, with optional cross-provider routing (OpenAI, Anthropic, OpenRouter, or Custom OpenAI-compatible endpoints).
- **Comparative Evaluator (Independent Judge)**: Delegates scoring, numeric delta inspection, and failure-mode classification to a **different model** (`gemini-decision-1` via v1beta Decisions API) to eliminate self-grading bias.

## 3. Model Choices & Multi-Provider Support
- **Free-Tier Ready Default**: Uses `gemini-3.1-flash-lite` (fast vision & structured JSON) for Pipeline A/B and `gemini-decision-1` (calibrated zero-output-token Decisions API) as the Judge.
- **Category-Aware Routing**: Users can assign providers and models independently across *Data Charts*, *Spatial & Geometry*, and *Synthetic Scenes*, persisted per category.

## 4. Five-Variant Task Variation Strategy
Instead of rewording prompts, the factory produces **5 substantively different visual rules**:
1. `bar_peak_comparison` — Y-axis scale reading and peak delta comparison.
2. `grouped_bar_delta` — Multi-series Q1 vs Q2 delta calculation.
3. `line_trend_slope` — Consecutive interval slope identification.
4. `spatial_grid_coordinates` — 1-indexed row/column matrix localization.
5. `layer_depth_occlusion` — Foreground/background Z-order visibility reasoning.

## 5. Validation & Mutation Testing
- **Web Validation Suite (`/api/validation/mutation-test`)**: Runs 1 Oracle exact match alongside 4 deliberately broken mutants (off-by-one counting error, swapped bar axis misread, row/col spatial inversion, and hallucinated object) to prove the Comparative Judge catches injected faults.
- **Python SDK Validation (`pytest -v`)**: Ships with `test_validation.py` verifying 5 distinct PNG outputs, Oracle `reward == 1.0`, and Mutant `reward == 0.0`.
