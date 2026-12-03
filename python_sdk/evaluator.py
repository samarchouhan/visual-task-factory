"""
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
        eval_input = "\n".join(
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
