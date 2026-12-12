from features.dependencies.services import (
    _build_reverse_dependency_index,
    _collect_transitive_dependent_paths,
)
from features.dependencies.types import DependencyEdge


def _edge(
    feature_id: int,
    feature_name: str,
    prerequisite_id: int,
    prerequisite_name: str,
) -> DependencyEdge:
    return {
        "feature": {"id": feature_id, "name": feature_name},
        "prerequisite": {"id": prerequisite_id, "name": prerequisite_name},
        "segment": {
            "id": feature_id,
            "name": f"{feature_name}-depends-on-{prerequisite_name}",
            "rules": [],
            "condition_json_path": "$[0].conditions[0]",
            "is_system": True,
        },
    }


def test_build_reverse_dependency_index__multiple_edges__groups_by_prerequisite() -> (
    None
):
    # Given
    edges = {
        "checkout": [_edge(1, "checkout", 10, "payments")],
        "express": [_edge(2, "express", 1, "checkout")],
    }

    # When
    index = _build_reverse_dependency_index(edges)

    # Then
    assert len(index[10]) == 1
    assert len(index[1]) == 1


def test_collect_transitive_dependent_paths__linear_chain__returns_paths() -> None:
    # Given
    edges = {
        "checkout": [_edge(1, "checkout", 10, "payments")],
        "express": [_edge(2, "express", 1, "checkout")],
    }
    reverse_index = _build_reverse_dependency_index(edges)

    # When
    paths = _collect_transitive_dependent_paths(
        feature_id=10,
        reverse_index=reverse_index,
    )

    # Then
    names = {item["dependent"]["name"] for item in paths}
    assert names == {"checkout", "express"}
    express_path = next(p for p in paths if p["dependent"]["name"] == "express")
    assert len(express_path["path"]) == 2


def test_collect_transitive_dependent_paths__cycle_guard__skips_revisiting_dependent() -> (
    None
):
    # Given
    edges = {
        "checkout": [_edge(1, "checkout", 10, "payments")],
        "express": [_edge(2, "express", 1, "checkout")],
    }
    reverse_index = _build_reverse_dependency_index(edges)

    # When
    paths = _collect_transitive_dependent_paths(
        feature_id=10,
        reverse_index=reverse_index,
    )

    # Then
    assert {p["dependent"]["name"] for p in paths} == {"checkout", "express"}
    assert len(paths) == 2


def test_collect_transitive_dependent_paths__no_dependents__returns_empty() -> None:
    # Given
    edges: dict[str, list[DependencyEdge]] = {"orphan": []}
    reverse_index = _build_reverse_dependency_index(edges)

    # When
    paths = _collect_transitive_dependent_paths(
        feature_id=99,
        reverse_index=reverse_index,
    )

    # Then
    assert paths == []
