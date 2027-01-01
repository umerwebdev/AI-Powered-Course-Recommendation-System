"""Platform comparison."""
import pytest


class FakeModel:
    """Stands in for the sentence model: every query means the same as one course."""

    def __init__(self, vector):
        self.vector = vector

    def encode(self, _texts):
        return self.vector.reshape(1, -1)


@pytest.fixture()
def udemy_query(app, monkeypatch):
    """A query whose 20 closest courses are all on Udemy."""
    import joblib
    from sklearn.metrics.pairwise import cosine_similarity
    from app.routes.main import engine

    embeddings = joblib.load("ml/models/course_embeddings.joblib")
    platforms = engine.df["platform"].to_numpy()
    for idx in (platforms == "udemy").nonzero()[0]:
        scores = cosine_similarity(embeddings[idx].reshape(1, -1), embeddings).flatten()
        if (platforms[scores.argsort()[-20:]] == "udemy").all():
            break
    else:
        pytest.fail("no query with an all-Udemy top 20")

    monkeypatch.setattr(engine, "course_embeddings", embeddings)
    monkeypatch.setattr(engine, "neural_model", FakeModel(embeddings[idx]))


@pytest.mark.parametrize("a, b", [("udemy", "coursera"), ("youtube", "udemy"), ("youtube", "coursera")])
def test_both_platforms_get_results(client, udemy_query, a, b):
    res = client.post("/api/compare", json={"query": "anything", "platform_a": a, "platform_b": b})
    assert res.status_code == 200
    data = res.get_json()
    for side, platform in (("platform_a", a), ("platform_b", b)):
        results = data[side]["results"]
        assert 0 < len(results) <= 10
        assert all(r["platform"] == platform for r in results)
        matches = [r["match"] for r in results]
        assert matches == sorted(matches, reverse=True)
