FROM python:3.11-slim

WORKDIR /app

COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

# Run deterministic validation + mutation suite first, then launch benchmark harness
CMD ["sh", "-c", "pytest -v && python visual_task_factory.py"]
