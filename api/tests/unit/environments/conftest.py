from unittest.mock import Mock

import pytest
from pytest_mock import MockerFixture

from environments.models import Environment, StoredEnvironmentDocument


@pytest.fixture()
def stored_environment_document(environment: Environment) -> StoredEnvironmentDocument:
    Environment.write_environment_documents(environment_id=environment.id)
    stored_document: StoredEnvironmentDocument = StoredEnvironmentDocument.objects.get(
        api_key=environment.api_key
    )
    return stored_document


@pytest.fixture()
def mock_dynamo_env_wrapper(mocker: MockerFixture) -> Mock:
    return mocker.patch("environments.models.environment_wrapper")


@pytest.fixture()
def mock_dynamo_env_v2_wrapper(mocker: MockerFixture) -> Mock:
    return mocker.patch("environments.models.environment_v2_wrapper")
