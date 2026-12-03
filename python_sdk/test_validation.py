"""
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
