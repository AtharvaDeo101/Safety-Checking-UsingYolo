"""Run: .venv\\Scripts\\python.exe backend\\test_counts.py"""
from app import count_persons, is_missing_gear, model


def box(x1, y1, x2, y2, name):
    return (x1, y1, x2, y2, 0.9, name, is_missing_gear(name))


# Every "missing" class in the real model is recognised, and nothing else is.
flagged = {n for n in model.names.values() if is_missing_gear(n)}
assert flagged == {"NO-Hardhat", "NO-Mask", "NO-Safety Vest"}, flagged

# Person 1 is missing two items (one violation); person 2 is wearing a hardhat.
boxes = [
    box(0, 0, 100, 300, "Person"), box(30, 0, 70, 40, "NO-Hardhat"), box(20, 80, 80, 180, "NO-Safety Vest"),
    box(200, 0, 300, 300, "Person"), box(230, 0, 270, 40, "Hardhat"),
]
assert count_persons(boxes) == (2, 1, 1), count_persons(boxes)
assert count_persons([]) == (0, 0, 0)
print("ok")
