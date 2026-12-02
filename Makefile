lint:
	uv run ruff check landscapes tests
	uv run ruff format --check landscapes tests

test_unit:
	uv run --group test pytest tests/unit

test: test_unit
