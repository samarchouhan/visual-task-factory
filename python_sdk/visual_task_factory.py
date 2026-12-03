"""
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
            f"Examine ONLY this image and answer accurately.\nQuestion: {question}",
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
            f"Score={eval_res.score} FailureMode={eval_res.failure_mode}\n"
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
