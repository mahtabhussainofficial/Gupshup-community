"""Community features: post types, topics, project links, accepted answers and members."""


def make_post(client, headers, **overrides):
    body = {"title": "A post", "content": "Some details"}
    body.update(overrides)
    r = client.post("/posts/", json=body, headers=headers)
    assert r.status_code == 201, r.text
    return r.json()


def post_ids(client, headers, **params):
    r = client.get("/posts/", params=params, headers=headers)
    assert r.status_code == 200, r.text
    return [item["Post"]["id"] for item in r.json()]


# ---------- post types, topics and project links ----------

def test_post_type_and_topic_default_to_discussion_and_general(client, alice):
    _, h = alice
    post = make_post(client, h)
    assert post["kind"] == "discussion"
    assert post["topic"] == "general"
    assert post["project_url"] is None


def test_posts_can_be_filtered_by_kind_and_topic(client, alice):
    _, h = alice
    question = make_post(client, h, title="Question", kind="question", topic="web-dev")
    project = make_post(client, h, title="Project", kind="project", topic="ai-ml")
    make_post(client, h, title="Chat", kind="discussion", topic="general")

    assert post_ids(client, h, kind="question") == [question["id"]]
    assert post_ids(client, h, kind="project") == [project["id"]]
    assert post_ids(client, h, topic="ai-ml") == [project["id"]]
    assert post_ids(client, h, kind="question", topic="web-dev") == [question["id"]]
    assert post_ids(client, h, kind="question", topic="ai-ml") == []

    r = client.get("/posts/", params={"kind": "question"}, headers=h)
    assert r.headers["X-Total-Count"] == "1"


def test_invalid_post_type_or_topic_is_rejected(client, alice):
    _, h = alice
    assert client.post("/posts/", json={"title": "t", "content": "c", "kind": "rant"},
                       headers=h).status_code == 422
    assert client.post("/posts/", json={"title": "t", "content": "c", "topic": "crypto"},
                       headers=h).status_code == 422


def test_project_link_is_validated_and_kept(client, alice):
    _, h = alice
    r = client.post("/posts/", json={"title": "t", "content": "c", "kind": "project",
                                     "project_url": "not-a-url"}, headers=h)
    assert r.status_code == 422

    post = make_post(client, h, kind="project", project_url="https://example.com/demo")
    assert post["project_url"] == "https://example.com/demo"

    updated = client.put(f"/posts/{post['id']}", json={
        "title": "t", "content": "c", "kind": "project",
        "project_url": "https://example.org/new",
    }, headers=h)
    assert updated.status_code == 200, updated.text
    assert updated.json()["project_url"] == "https://example.org/new"


# ---------- accepted answers ----------

def test_only_the_question_author_can_accept_an_answer(client, alice, bob):
    _, a = alice
    _, b = bob
    question = make_post(client, a, kind="question", title="How do I...?")
    r = client.post(f"/posts/{question['id']}/comments", json={"content": "Like this"}, headers=b)
    assert r.status_code == 201, r.text
    answer = r.json()

    r = client.post(f"/comments/{answer['id']}/accept", headers=b)
    assert r.status_code == 403

    r = client.post(f"/comments/{answer['id']}/accept", headers=a)
    assert r.status_code == 200, r.text
    assert r.json()["accepted"] is True

    comments = client.get(f"/posts/{question['id']}/comments", headers=a).json()
    assert comments[0]["accepted"] is True
    assert client.get(f"/posts/{question['id']}", headers=a).json()["solved"] is True


def test_accepting_a_new_answer_unaccepts_the_previous_one(client, alice, bob):
    _, a = alice
    _, b = bob
    question = make_post(client, a, kind="question")
    first = client.post(f"/posts/{question['id']}/comments", json={"content": "First"}, headers=b).json()
    second = client.post(f"/posts/{question['id']}/comments", json={"content": "Second"}, headers=b).json()

    assert client.post(f"/comments/{first['id']}/accept", headers=a).status_code == 200
    assert client.post(f"/comments/{second['id']}/accept", headers=a).status_code == 200

    comments = client.get(f"/posts/{question['id']}/comments", headers=a).json()
    assert [c["accepted"] for c in comments] == [True, False]
    assert comments[0]["id"] == second["id"]

    # Clicking accept again removes it.
    r = client.post(f"/comments/{second['id']}/accept", headers=a)
    assert r.status_code == 200 and r.json()["accepted"] is False
    assert client.get(f"/posts/{question['id']}", headers=a).json()["solved"] is False


def test_discussions_cannot_have_accepted_answers(client, alice, bob):
    _, a = alice
    _, b = bob
    post = make_post(client, a)
    comment = client.post(f"/posts/{post['id']}/comments", json={"content": "Reply"}, headers=b).json()
    assert client.post(f"/comments/{comment['id']}/accept", headers=a).status_code == 409


# ---------- members ----------

def test_members_list_needs_login_and_reports_total(client, alice, bob):
    assert client.get("/users/").status_code == 401

    _, a = alice
    r = client.get("/users/", headers=a)
    assert r.status_code == 200
    usernames = [u["username"] for u in r.json()]
    assert usernames == ["bob", "alice"]  # newest first
    assert r.headers["X-Total-Count"] == "2"
    assert "email" not in r.json()[0]


def test_members_list_searches_and_paginates(client, alice, bob):
    _, a = alice
    assert [u["username"] for u in client.get("/users/", params={"search": "BO"},
                                              headers=a).json()] == ["bob"]
    assert [u["username"] for u in client.get("/users/", params={"search": "zz"},
                                              headers=a).json()] == []

    first = client.get("/users/", params={"limit": 1}, headers=a)
    assert len(first.json()) == 1
    second = client.get("/users/", params={"limit": 1, "skip": 1}, headers=a)
    assert len(second.json()) == 1
    assert first.json()[0]["id"] != second.json()[0]["id"]
