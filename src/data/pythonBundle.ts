import type { PythonFileSpec } from '../types.ts';

export const PYTHON_BUNDLE_FILES: PythonFileSpec[] = [
  {
    filename: 'visual_task_factory.py',
    language: 'python',
    description:
      'Main dual-pipeline runner enforcing identical vision model isolation across Pipeline A and Pipeline B, 5 distinct task variations, and a separate comparative judge.',
    content: `"""
Visual Task Factory — Dual-Pipeline Multimodal Evaluation Harness (Track 2)
Implements:
  - Pipeline A: Generate 5 substantively distinct visual tasks + verified ground truth
  - Pipeline B: Blind answer generation using the SAME vision model (image + question only)
  - Evaluator: Independent comparative analysis using a DIFFERENT judge model
"""

import json
import os
from pathlib import Path
from typing import Optional

from google import genai
from google.genai import types
from pydantic import BaseModel, Field

from generators import generate_five_distinct_tasks
from evaluator import ComparativeResult, evaluate_outputs

# Same vision model across Pipeline A (task/Q&A) and Pipeline B (blind answer)
PIPELINE_VISION_MODEL = os.getenv("PIPELINE_VISION_MODEL", "gemini-3.1-flash-lite")

# Distinct model strictly reserved for comparative evaluation
EVALUATOR_JUDGE_MODEL = os.getenv("EVALUATOR_JUDGE_MODEL", "gemini-decision-1")


class BlindAnswerResponse(BaseModel):
    answer: str = Field(description="Concise direct answer based strictly on the image.")
    reasoning: str = Field(description="Visual evidence observed in the image.")
    extracted_numeric: Optional[float] = Field(
        default=None, description="Numeric value if answer is numeric."
    )


class SceneTaskSpec(BaseModel):
    scene_title: str
    svg_markup: str
    question: str
    ground_truth_answer: str
    ground_truth_reasoning: str
    numeric_value: Optional[float] = None


def get_client(api_version: Optional[str] = None) -> genai.Client:
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        raise RuntimeError("Set GEMINI_API_KEY in your environment before running.")
    if api_version:
        return genai.Client(api_key=api_key, http_options={"api_version": api_version})
    return genai.Client(api_key=api_key)


def run_pipeline_a_scene(client: genai.Client, theme: str, difficulty: str = "standard") -> dict:
    """Pipeline A (AI Scene): Generates a structured visual scene + question + ground truth."""
    prompt = f"""
    Create a crisp, self-contained 800x520 SVG visual scene for the theme: "{theme}".
    Difficulty: {difficulty}.
    Every object referenced in your visual question must be clearly drawn and countable.
    Return valid SVG markup, one unambiguous question, and the verified ground truth answer.
    """
    resp = client.models.generate_content(
        model=PIPELINE_VISION_MODEL,
        contents=prompt,
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            response_schema=SceneTaskSpec,
        ),
    )
    spec = SceneTaskSpec.model_validate_json(resp.text)
    return {
        "category": "scene",
        "title": spec.scene_title,
        "svg_markup": spec.svg_markup,
        "question": spec.question,
        "ground_truth_answer": spec.ground_truth_answer,
        "ground_truth_reasoning": spec.ground_truth_reasoning,
        "numeric_value": spec.numeric_value,
    }


def run_pipeline_b_blind(
    client: genai.Client, image_path: Path, question: str
) -> BlindAnswerResponse:
    """
    Pipeline B: Receives ONLY the rasterized PNG bytes and shared question.
    Ground truth and generation metadata are strictly withheld.
    Uses the EXACT SAME vision model as Pipeline A.
    """
    image_bytes = image_path.read_bytes()
    resp = client.models.generate_content(
        model=PIPELINE_VISION_MODEL,
        contents=[
            types.Part.from_bytes(data=image_bytes, mime_type="image/png"),
            f"Examine ONLY this image and answer accurately.\\nQuestion: {question}",
        ],
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            response_schema=BlindAnswerResponse,
        ),
    )
    return BlindAnswerResponse.model_validate_json(resp.text)


def run_benchmark_suite(output_dir: Path = Path("artifacts")) -> list[dict]:
    output_dir.mkdir(parents=True, exist_ok=True)
    client = get_client()
    judge_client = (
        get_client(api_version="v1beta")
        if EVALUATOR_JUDGE_MODEL == "gemini-decision-1"
        else client
    )

    # 1. Pipeline A: Generate 5 substantively distinct visual task variations
    tasks = generate_five_distinct_tasks(output_dir)

    results = []
    for task in tasks:
        print(f"[Pipeline A] Generated {task['variation']} -> {task['image_path']}")

        # 2. Pipeline B: Blind inference with the same vision model
        blind = run_pipeline_b_blind(client, task["image_path"], task["question"])
        print(f"[Pipeline B ({PIPELINE_VISION_MODEL})] Blind Answer: {blind.answer}")

        # 3. Comparative Evaluation with a DIFFERENT judge model
        eval_res: ComparativeResult = evaluate_outputs(
            client=judge_client,
            judge_model=EVALUATOR_JUDGE_MODEL,
            category=task["variation"],
            question=task["question"],
            ground_truth_answer=task["ground_truth_answer"],
            ground_truth_reasoning=task["ground_truth_reasoning"],
            numeric_ground_truth=task.get("numeric_value"),
            blind_answer=blind.answer,
            blind_reasoning=blind.reasoning,
            blind_numeric=blind.extracted_numeric,
        )
        print(
            f"[Evaluator ({EVALUATOR_JUDGE_MODEL})] Verdict={eval_res.verdict} "
            f"Score={eval_res.score} FailureMode={eval_res.failure_mode}\\n"
        )
        results.append(
            {
                "task": {k: str(v) if isinstance(v, Path) else v for k, v in task.items()},
                "pipeline_a_model": PIPELINE_VISION_MODEL,
                "pipeline_b_model": PIPELINE_VISION_MODEL,
                "pipeline_b": blind.model_dump(),
                "evaluator_model": EVALUATOR_JUDGE_MODEL,
                "evaluation": eval_res.model_dump(),
            }
        )

    report_path = output_dir / "benchmark_report.json"
    report_path.write_text(json.dumps(results, indent=2))
    print(f"Saved full 5-variant comparative report to {report_path}")
    return results


if __name__ == "__main__":
    run_benchmark_suite()
`,
  },
  {
    filename: 'generators.py',
    language: 'python',
    description:
      'Five substantively distinct deterministic task generators (single-bar, grouped Q1/Q2, line trend, spatial grid, and z-layer occlusion) outputting PNG stimuli + exact ground truth.',
    content: `"""
Programmatic Visual Task Generators (Matplotlib + Pillow)
Produces 5 distinct, substantively different high-DPI PNG tasks with verified ground truth.
"""

import random
from pathlib import Path
import matplotlib.pyplot as plt
from PIL import Image, ImageDraw


def generate_bar_chart_task(output_path: Path, seed: int | None = None) -> dict:
    rng = random.Random(seed)
    categories = ["Alpha", "Bravo", "Cobalt", "Delta", "Echo"]
    values = rng.sample(range(20, 95, 5), len(categories))

    max_val = max(values)
    max_label = categories[values.index(max_val)]

    fig, ax = plt.subplots(figsize=(8, 5), dpi=160)
    colors = ["#2563EB", "#0D9488", "#D97706", "#DC2626", "#4F46E5"]
    bars = ax.bar(categories, values, color=colors, width=0.55)
    ax.set_ylim(0, 105)
    ax.set_ylabel("Throughput (units)")
    ax.set_title("1. Quarterly Facility Output by Sector", fontsize=13, fontweight="bold")
    ax.grid(axis="y", linestyle="--", alpha=0.4)

    for bar, val in zip(bars, values):
        ax.text(
            bar.get_x() + bar.get_width() / 2,
            val + 2,
            str(val),
            ha="center",
            va="bottom",
            fontsize=10,
            fontweight="bold",
        )

    fig.tight_layout()
    fig.savefig(output_path, dpi=160)
    plt.close(fig)

    return {
        "category": "chart",
        "variation": "bar_peak_comparison",
        "image_path": output_path,
        "question": "Which category has the tallest bar in the chart, and what is its exact value?",
        "ground_truth_answer": f"{max_label} ({max_val} units)",
        "ground_truth_reasoning": f"Exact values: {dict(zip(categories, values))}. Maximum is {max_label}={max_val}.",
        "numeric_value": float(max_val),
    }


def generate_grouped_bar_task(output_path: Path, seed: int | None = None) -> dict:
    rng = random.Random(seed)
    regions = ["North", "South", "East", "West"]
    q1 = [rng.randint(25, 60) for _ in regions]
    q2 = [val + rng.choice([-12, 8, 16, 22]) for val in q1]
    deltas = [b - a for a, b in zip(q1, q2)]
    best_idx = deltas.index(max(deltas))

    fig, ax = plt.subplots(figsize=(8, 5), dpi=160)
    x = list(range(len(regions)))
    w = 0.35
    ax.bar([i - w / 2 for i in x], q1, width=w, label="Q1", color="#94A3B8")
    ax.bar([i + w / 2 for i in x], q2, width=w, label="Q2", color="#2563EB")
    ax.set_xticks(x)
    ax.set_xticklabels(regions)
    ax.set_ylim(0, 100)
    ax.set_ylabel("Revenue Index")
    ax.set_title("2. Regional Q1 vs Q2 Performance Comparison", fontsize=13, fontweight="bold")
    ax.legend()
    ax.grid(axis="y", linestyle="--", alpha=0.4)
    fig.tight_layout()
    fig.savefig(output_path, dpi=160)
    plt.close(fig)

    return {
        "category": "chart",
        "variation": "grouped_bar_delta",
        "image_path": output_path,
        "question": "Which region achieved the largest Q1-to-Q2 increase, and by how many points?",
        "ground_truth_answer": f"{regions[best_idx]} (+{deltas[best_idx]} points)",
        "ground_truth_reasoning": f"Q1={dict(zip(regions, q1))}, Q2={dict(zip(regions, q2))}, deltas={dict(zip(regions, deltas))}.",
        "numeric_value": float(deltas[best_idx]),
    }


def generate_line_trend_task(output_path: Path, seed: int | None = None) -> dict:
    rng = random.Random(seed)
    months = ["Jan", "Feb", "Mar", "Apr", "May"]
    values = [22]
    for _ in range(4):
        values.append(values[-1] + rng.choice([4, 9, 17, 6]))
    gains = [(f"{months[i]}->{months[i + 1]}", values[i + 1] - values[i]) for i in range(4)]
    steepest_pair, steepest_gain = max(gains, key=lambda item: item[1])

    fig, ax = plt.subplots(figsize=(8, 5), dpi=160)
    ax.plot(months, values, marker="o", linewidth=2.5, color="#0D9488")
    for m, v in zip(months, values):
        ax.annotate(str(v), (m, v), textcoords="offset points", xytext=(0, 8), ha="center", fontsize=10)
    ax.set_ylim(0, max(values) + 18)
    ax.set_ylabel("Active Sensors")
    ax.set_title("3. Monthly Sensor Deployment Trend", fontsize=13, fontweight="bold")
    ax.grid(True, linestyle="--", alpha=0.4)
    fig.tight_layout()
    fig.savefig(output_path, dpi=160)
    plt.close(fig)

    return {
        "category": "chart",
        "variation": "line_trend_slope",
        "image_path": output_path,
        "question": "Between which two consecutive months did active sensors increase the most, and by how much?",
        "ground_truth_answer": f"{steepest_pair} (+{steepest_gain})",
        "ground_truth_reasoning": f"Monthly series: {dict(zip(months, values))}; step gains: {gains}.",
        "numeric_value": float(steepest_gain),
    }


def generate_spatial_grid_task(output_path: Path, grid_size: int = 4, seed: int | None = None) -> dict:
    rng = random.Random(seed)
    img_w, img_h = 800, 520
    img = Image.new("RGB", (img_w, img_h), "#F8FAFC")
    draw = ImageDraw.Draw(img)

    cell = 90
    start_x = (img_w - grid_size * cell) // 2
    start_y = 90

    for r in range(grid_size):
        for c in range(grid_size):
            x0, y0 = start_x + c * cell, start_y + r * cell
            draw.rectangle([x0, y0, x0 + cell, y0 + cell], fill="#FFFFFF", outline="#94A3B8", width=2)

    slots = rng.sample(range(grid_size * grid_size), 4)
    palette = [("blue", "#2563EB"), ("red", "#DC2626"), ("green", "#16A34A"), ("amber", "#D97706")]
    placed = []
    for idx, slot in enumerate(slots):
        r, c = divmod(slot, grid_size)
        color_name, color_hex = palette[idx]
        cx = start_x + c * cell + cell // 2
        cy = start_y + r * cell + cell // 2
        rad = 24
        draw.ellipse([cx - rad, cy - rad, cx + rad, cy + rad], fill=color_hex, outline="#0F172A", width=2)
        placed.append({"color": color_name, "row": r + 1, "col": c + 1})

    target = placed[0]
    img.save(output_path)

    return {
        "category": "geometry",
        "variation": "spatial_grid_coordinates",
        "image_path": output_path,
        "question": f"What is the 1-indexed Row and Column coordinate of the {target['color']} circle?",
        "ground_truth_answer": f"Row {target['row']}, Col {target['col']}",
        "ground_truth_reasoning": f"Placed tokens: {placed}. Target {target['color']} circle is at Row {target['row']}, Col {target['col']}.",
        "numeric_value": None,
    }


def generate_layer_occlusion_task(output_path: Path, seed: int | None = None) -> dict:
    rng = random.Random(seed)
    img = Image.new("RGB", (800, 520), "#F8FAFC")
    draw = ImageDraw.Draw(img)

    layers = [
        ("Blue Panel", "#2563EB", (180, 120, 440, 320)),
        ("Amber Panel", "#D97706", (270, 170, 530, 370)),
        ("Emerald Panel", "#16A34A", (350, 210, 610, 410)),
    ]
    rng.shuffle(layers)
    for _name, hex_col, box in layers:
        draw.rectangle(list(box), fill=hex_col, outline="#0F172A", width=3)

    top_name = layers[-1][0]
    order_names = [l[0] for l in layers]
    img.save(output_path)

    return {
        "category": "geometry",
        "variation": "layer_depth_occlusion",
        "image_path": output_path,
        "question": "Which colored panel lies completely on top (in the foreground) of the overlapping stack?",
        "ground_truth_answer": top_name,
        "ground_truth_reasoning": f"Back-to-front draw order: {order_names}. Topmost unoccluded panel is {top_name}.",
        "numeric_value": None,
    }


def generate_five_distinct_tasks(output_dir: Path, seed: int = 42) -> list[dict]:
    """Produces 5 substantively different tasks with distinct visual rules and interactions."""
    output_dir.mkdir(parents=True, exist_ok=True)
    return [
        generate_bar_chart_task(output_dir / "task_01_bar.png", seed=seed),
        generate_grouped_bar_task(output_dir / "task_02_grouped.png", seed=seed + 1),
        generate_line_trend_task(output_dir / "task_03_trend.png", seed=seed + 2),
        generate_spatial_grid_task(output_dir / "task_04_grid.png", seed=seed + 3),
        generate_layer_occlusion_task(output_dir / "task_05_occlusion.png", seed=seed + 4),
    ]
`,
  },
  {
    filename: 'evaluator.py',
    language: 'python',
    description:
      'Independent comparative judge module supporting Gemini Decisions API (gemini-decision-1) and deterministic fallback/rubric scoring.',
    content: `"""
Independent Comparative Evaluator
Uses a DIFFERENT model than Pipeline A/B to prevent self-grading bias.
Includes deterministic exact/numeric verifier helpers used by mutation tests.
"""

from typing import Literal, Optional
from google import genai
from google.genai import types
from pydantic import BaseModel, Field


class ComparativeResult(BaseModel):
    verdict: Literal["correct", "partial", "incorrect"]
    score: int = Field(ge=0, le=100)
    numeric_delta: Optional[float] = None
    failure_mode: Literal[
        "None (Verified Match)",
        "Counting Error",
        "Axis / Value Misread",
        "Spatial Inversion",
        "Color / Attribute Confusion",
        "Hallucinated Detail",
        "Unit / Scale Mismatch",
        "Incomplete Reasoning",
    ]
    comparative_analysis: str
    diagnostic_takeaway: str


def verify_deterministic_reward(
    ground_truth_answer: str,
    candidate_answer: str,
    numeric_ground_truth: Optional[float] = None,
    candidate_numeric: Optional[float] = None,
) -> float:
    """
    Harbor-style deterministic reward verifier (1.0 = exact verified match, 0.0 = mismatch).
    Used by local pytest suites and mutation tests to verify zero false positives.
    """
    gt_norm = ground_truth_answer.strip().lower()
    cand_norm = candidate_answer.strip().lower()
    if numeric_ground_truth is not None and candidate_numeric is not None:
        if abs(numeric_ground_truth - candidate_numeric) > 1e-6:
            return 0.0
    return 1.0 if gt_norm == cand_norm else 0.0


def evaluate_outputs(
    client: genai.Client,
    judge_model: str,
    category: str,
    question: str,
    ground_truth_answer: str,
    ground_truth_reasoning: str,
    numeric_ground_truth: Optional[float],
    blind_answer: str,
    blind_reasoning: str,
    blind_numeric: Optional[float],
) -> ComparativeResult:
    numeric_delta = (
        abs(numeric_ground_truth - blind_numeric)
        if numeric_ground_truth is not None and blind_numeric is not None
        else None
    )

    if judge_model == "gemini-decision-1":
        eval_input = "\\n".join(
            [
                f"Task Category: {category}",
                f"Visual Question: {question}",
                f"Pipeline A Verified Ground Truth: {ground_truth_answer}",
                f"Pipeline A Reasoning: {ground_truth_reasoning}",
                f"Pipeline B Blind Answer: {blind_answer}",
                f"Pipeline B Reasoning: {blind_reasoning}",
                f"Numeric Delta: {numeric_delta if numeric_delta is not None else 'N/A'}",
            ]
        )
        res = client.decisions.create(
            model="gemini-decision-1",
            input=eval_input,
            questions={
                "verdict": {
                    "type": "choice",
                    "instructions": "Compare Pipeline B Blind Answer against Pipeline A Ground Truth.",
                    "criteria": {
                        "correct": "Semantically and numerically equivalent.",
                        "incorrect": "Wrong, miscounted, misread, spatially inverted, or hallucinated.",
                        "partial": "Right entity/direction with minor numeric drift.",
                    },
                }
            },
        )
        verdict_ans = res.answers.get("verdict")
        verdict = verdict_ans.choice if verdict_ans and hasattr(verdict_ans, "choice") else "incorrect"
        score = 100 if verdict == "correct" else (50 if verdict == "partial" else 0)
        failure = "None (Verified Match)" if verdict == "correct" else "Incomplete Reasoning"
        return ComparativeResult(
            verdict=verdict,
            score=score,
            numeric_delta=numeric_delta,
            failure_mode=failure,
            comparative_analysis=f"Decisions API ({judge_model}) verdict={verdict}.",
            diagnostic_takeaway=f"Score {score}/100 ({failure}).",
        )

    eval_prompt = f"""
    Compare Pipeline A's verified ground truth against Pipeline B's blind vision answer.

    Category: {category}
    Question: {question}
    Pipeline A Ground Truth: {ground_truth_answer}
    Numeric Reference: {numeric_ground_truth}
    Pipeline A Reasoning: {ground_truth_reasoning}
    Pipeline B Blind Answer: {blind_answer}
    Pipeline B Numeric: {blind_numeric}
    Pipeline B Reasoning: {blind_reasoning}

    Grade correctness (correct / partial / incorrect), score 0-100, compute numeric_delta,
    classify the exact failure_mode, and provide comparative_analysis.
    """

    resp = client.models.generate_content(
        model=judge_model,
        contents=eval_prompt,
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            response_schema=ComparativeResult,
        ),
    )
    return ComparativeResult.model_validate_json(resp.text)
`,
  },
  {
    filename: 'test_validation.py',
    language: 'python',
    description:
      'Pytest validation & mutation testing suite verifying 5 distinct generators, PNG integrity, Oracle pass (reward=1.0), and Mutant detection (reward=0.0).',
    content: `"""
Validation & Mutation Testing Suite (pytest)
Proves:
  1. All 5 distinct task variations generate readable, non-empty PNG stimuli and valid ground truth.
  2. Oracle answers achieve reward 1.0.
  3. Deliberately mutated/corrupted answers (off-by-one, swapped grid coords, wrong panel) are caught with reward 0.0.
"""

from pathlib import Path
from PIL import Image

from generators import generate_five_distinct_tasks
from evaluator import verify_deterministic_reward


def test_five_distinct_tasks_generated(tmp_path: Path):
    tasks = generate_five_distinct_tasks(tmp_path, seed=101)
    assert len(tasks) == 5

    variations = {t["variation"] for t in tasks}
    assert len(variations) == 5, "Factory must produce 5 substantively distinct variations."

    for task in tasks:
        img_path: Path = task["image_path"]
        assert img_path.exists()
        with Image.open(img_path) as im:
            assert im.width >= 600 and im.height >= 400
        assert task["question"].strip()
        assert task["ground_truth_answer"].strip()


def test_oracle_vs_mutated_answers(tmp_path: Path):
    tasks = generate_five_distinct_tasks(tmp_path, seed=202)

    # 1. Oracle pass: exact ground truth must score 1.0
    for task in tasks:
        reward = verify_deterministic_reward(
            ground_truth_answer=task["ground_truth_answer"],
            candidate_answer=task["ground_truth_answer"],
            numeric_ground_truth=task.get("numeric_value"),
            candidate_numeric=task.get("numeric_value"),
        )
        assert reward == 1.0

    # 2. Mutation testing: deliberately corrupted candidate answers must score 0.0
    mutants = [
        (tasks[0], "Echo (12 units)", 12.0),          # Off/wrong peak bar mutant
        (tasks[1], "North (+1 points)", 1.0),         # Numeric delta mutant
        (tasks[2], "Jan->Feb (+1)", 1.0),             # Trend slope mutant
        (tasks[3], "Row 9, Col 9", None),             # Spatial coordinate inversion mutant
        (tasks[4], "Nonexistent Purple Panel", None), # Hallucinated panel mutant
    ]
    for task, bad_answer, bad_num in mutants:
        reward = verify_deterministic_reward(
            ground_truth_answer=task["ground_truth_answer"],
            candidate_answer=bad_answer,
            numeric_ground_truth=task.get("numeric_value"),
            candidate_numeric=bad_num,
        )
        assert reward == 0.0, f"Mutation test failed to catch mutant '{bad_answer}'"
`,
  },
  {
    filename: 'Dockerfile',
    language: 'text',
    description:
      'Standardized Docker container definition for repeatable execution of pytest validation and the 5-task Python benchmark suite.',
    content: `FROM python:3.11-slim

WORKDIR /app

COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

# Run deterministic validation + mutation suite first, then launch benchmark harness
CMD ["sh", "-c", "pytest -v && python visual_task_factory.py"]
`,
  },
  {
    filename: 'requirements.txt',
    language: 'text',
    description: 'Python dependencies including pytest for automated validation & mutation testing.',
    content: `google-genai>=1.0.0
matplotlib>=3.9.0
pillow>=10.4.0
pydantic>=2.8.0
pytest>=8.0.0
`,
  },
  {
    filename: 'README.md',
    language: 'markdown',
    description: 'Setup, Docker repeatability, and pytest mutation testing guide for Track 2.',
    content: `# Visual Task Factory — Track 2 Python Pipeline SDK

Dual-pipeline multimodal AI evaluation framework:
- **Pipeline A & Pipeline B (Shared Vision Model)**: \`gemini-3.1-flash-lite\`
- **Comparative Evaluator (Distinct Judge Model)**: \`gemini-decision-1\`
- **Task Variation Strategy**: 5 substantively distinct visual tasks (\`bar_peak_comparison\`, \`grouped_bar_delta\`, \`line_trend_slope\`, \`spatial_grid_coordinates\`, \`layer_depth_occlusion\`).

## Quickstart (Local Python)

\`\`\`bash
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

# Run deterministic & mutation validation suite (no API key needed)
pytest -v

# Run full live 5-task vision benchmark
export GEMINI_API_KEY="your-api-key"
python visual_task_factory.py
\`\`\`

## Repeatable Docker Execution

\`\`\`bash
docker build -t visual-task-factory-python .
docker run --rm -e GEMINI_API_KEY="your-api-key" visual-task-factory-python
\`\`\`
`,
  },
];
