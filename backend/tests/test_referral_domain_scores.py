"""Regression tests for the caseload per-area scores.

The caseload must use the same Module B display mapping as the frontend and
must never expose areas that were not asked or had no answers.
"""

from __future__ import annotations

from app.routers.referrals import _module_b_domain_scores


def test_module_b_scores_use_state_and_skip_unasked() -> None:
    out = _module_b_domain_scores(
        {
            "attention": {
                "state": "Typical",
                "score": 0.1,
                "n": 3,
                "irt_theta": -2.6,
            },
            "listening_speaking": {"state": "Not asked", "n": 0},
            "reading": {
                "state": "Refer",
                "score": 0.9,
                "n": 2,
                "irt_theta": -0.4,
            },
            "numbers": {"state": "Typical", "score": 0.1, "n": 0},
        }
    )

    assert set(out) == {"attention", "reading"}
    assert out["attention"] > 0.8  # ability near the top of the display axis
    assert out["reading"] < 0.1  # concern maps below the refer line


def test_module_b_scores_stay_in_band_when_theta_disagrees() -> None:
    high_concern_typical = _module_b_domain_scores(
        {"attention": {"state": "Typical", "score": 0.1, "n": 3, "irt_theta": -2.6}}
    )["attention"]
    low_concern_typical = _module_b_domain_scores(
        {"attention": {"state": "Typical", "score": 0.1, "n": 3, "irt_theta": -0.2}}
    )["attention"]

    assert high_concern_typical == low_concern_typical
    assert high_concern_typical > 0.8
