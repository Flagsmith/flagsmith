from typing_extensions import TypedDict

from segments.types import SegmentRule

FeatureName = str


class _Feature(TypedDict):
    """Either a feature or a prerequisite feature in a dependency graph."""

    id: int
    name: FeatureName


class ReferencingSegment(TypedDict):
    """The segment whose rules hold the `$.flags` condition making up a dependency."""

    id: int
    name: str
    rules: list[SegmentRule]
    condition_json_path: str
    is_system: bool


class ReferencingEnvironment(TypedDict):
    """The environment whose live overrides make up a dependency graph."""

    key: str
    name: str


class DependencyEdge(TypedDict):
    """One feature's dependency on another."""

    feature: _Feature
    prerequisite: _Feature
    segment: ReferencingSegment


DependencyPath = list[DependencyEdge]


class DependencyList(TypedDict):
    """The live dependencies a feature takes part in within an environment."""

    results: list[DependencyEdge]


class DependencyImpactPath(TypedDict):
    """A feature that transitively depends on the selected flag, with evidence."""

    dependent: _Feature
    path: DependencyPath


class DependencyImpactAnalysis(TypedDict):
    """Read-only structural impact of changing a feature flag in an environment."""

    feature: _Feature
    direct_dependencies: list[DependencyEdge]
    direct_dependents: list[DependencyEdge]
    transitive_dependents: list[DependencyImpactPath]
    referencing_segments: list[ReferencingSegment]
    code_reference_count: int
    limitations: list[str]


class EnvironmentDependencyGraph(TypedDict):
    """All prerequisite edges materialised for an environment."""

    edges: list[DependencyEdge]
    limitations: list[str]
