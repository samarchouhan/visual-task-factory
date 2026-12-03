# Visual Task Factory — Track 2 Python Pipeline SDK

Dual-pipeline multimodal AI evaluation framework:
- **Pipeline A & Pipeline B (Shared Vision Model)**: `gemini-3.1-flash-lite`
- **Comparative Evaluator (Distinct Judge Model)**: `gemini-decision-1`
- **Task Variation Strategy**: 5 substantively distinct visual tasks (`bar_peak_comparison`, `grouped_bar_delta`, `line_trend_slope`, `spatial_grid_coordinates`, `layer_depth_occlusion`).

## Quickstart (Local Python)

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

# Run deterministic & mutation validation suite (no API key needed)
pytest -v

# Run full live 5-task vision benchmark
export GEMINI_API_KEY="your-api-key"
python visual_task_factory.py
```

## Repeatable Docker Execution

```bash
docker build -t visual-task-factory-python .
docker run --rm -e GEMINI_API_KEY="your-api-key" visual-task-factory-python
```
