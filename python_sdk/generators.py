"""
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
