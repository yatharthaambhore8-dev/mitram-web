"""python -m pytest robot-agent   (the rules only; no hardware needed)"""
from agent import FallWatch, TiltWatch


def test_tilt_is_reported_once_after_two_seconds():
    w = TiltWatch()
    out = [w.feed(1, 0, 0.1, t / 10) for t in range(50)]
    assert out.count("unusual") == 1 and out.index("unusual") == 20
    assert w.feed(0, 0, 1, 6) is None and w.feed(1, 0, 0, 7) is None and w.feed(1, 0, 0, 9.1) == "unusual"


def test_fall_needs_a_drop_and_then_an_impact():
    w = FallWatch()
    assert w.feed(0, 0, 3, 0) is None            # a knock alone
    assert w.feed(0, 0, 0.2, 1) is None
    assert w.feed(0, 0, 3, 1.4) == "fall"
    w.feed(0, 0, 0.2, 2)
    assert w.feed(0, 0, 3, 2.3) is None          # the bounce that follows
