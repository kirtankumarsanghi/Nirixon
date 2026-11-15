"""Live OSM fallback for Find Help (opt-in network call)."""

from __future__ import annotations

from app.core.find_help import service


class _FakeResponse:
    def raise_for_status(self) -> None:
        return None

    def json(self) -> dict:
        return {
            "elements": [
                {
                    "type": "node",
                    "id": 1,
                    "lat": 26.9,
                    "lon": 75.8,
                    "tags": {"name": "SMS Hospital", "amenity": "hospital"},
                },
                {
                    "type": "node",
                    "id": 2,
                    "lat": 26.91,
                    "lon": 75.81,
                    "tags": {"name": "Jeevan Clinic", "amenity": "clinic"},
                },
                {
                    "type": "node",
                    "id": 3,
                    "lat": 26.92,
                    "lon": 75.82,
                    "tags": {"name": "Unclassified place"},
                },
            ]
        }


def test_osm_fallback_can_be_disabled(monkeypatch) -> None:
    monkeypatch.setenv("NIRIXON_OSM_ENABLED", "0")
    assert service.find_facilities_osm(26.89, 75.9) == []


def test_osm_fallback_maps_hospitals_and_drops_unclassified(monkeypatch) -> None:
    monkeypatch.setenv("NIRIXON_OSM_ENABLED", "1")
    monkeypatch.setattr(service.httpx, "post", lambda *a, **k: _FakeResponse())

    facilities = service.find_facilities_osm(
        26.89, 75.9, limit=10, district="Jaipur", state="Rajasthan"
    )

    assert {f["name"] for f in facilities} == {"SMS Hospital", "Jeevan Clinic"}
    assert facilities[0]["km"] <= facilities[-1]["km"]
    hospital = next(f for f in facilities if f["name"] == "SMS Hospital")
    assert hospital["type"] == "Hospital"
    assert hospital["trust"]["level"] == "unverified"
    assert hospital["source"] == "OpenStreetMap (ODbL)"
    assert hospital["district"] == "Jaipur"


def test_attach_osm_fallback_only_fills_empty_results(monkeypatch) -> None:
    monkeypatch.setenv("NIRIXON_OSM_ENABLED", "1")
    monkeypatch.setattr(service.httpx, "post", lambda *a, **k: _FakeResponse())
    base = {
        "resolved": {
            "district": "Jaipur",
            "state": "Rajasthan",
            "lat": 26.89,
            "lng": 75.9,
            "approximate": False,
            "match": "exact",
        },
        "facilities": [],
        "coverage": "none",
        "trust_summary": {},
    }
    filled = service.attach_osm_fallback(
        dict(base), 10, "0-5", None, verified_only=False
    )
    assert filled["coverage"] == "osm"
    assert len(filled["facilities"]) == 2
    assert filled["trust_summary"] == {"unverified": 2}

    untouched = service.attach_osm_fallback(
        {**base, "facilities": [{"id": 1}]}, 10, "0-5", None, verified_only=False
    )
    assert untouched["facilities"] == [{"id": 1}]
