"""Isolated PostgreSQL test fixtures for STACKSPLIT automated tests."""

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import settings
from app.database import Base, get_db
from app.main import app
from app.seed import seed_database

test_engine = create_engine(settings.TEST_DATABASE_URL, pool_pre_ping=True, future=True)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine, class_=Session)


@pytest.fixture(scope="function")
def db_session() -> Session:
    """Create a fresh isolated schema in stacksplit_test_db for each test."""
    Base.metadata.drop_all(bind=test_engine)
    Base.metadata.create_all(bind=test_engine)

    session = TestingSessionLocal()
    seed_database(session)
    try:
        yield session
    finally:
        session.close()


@pytest.fixture(scope="function")
def client(db_session: Session) -> TestClient:
    """FastAPI TestClient wired to the isolated PostgreSQL test database."""

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


@pytest.fixture(scope="function")
def admin_headers(client: TestClient) -> dict[str, str]:
    """Authenticate as the seeded demo admin and return Authorization headers."""
    response = client.post(
        "/api/auth/login",
        json={
            "username": settings.SEED_ADMIN_USERNAME,
            "password": settings.SEED_ADMIN_PASSWORD,
        },
    )
    assert response.status_code == 200, response.text
    token = response.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}
