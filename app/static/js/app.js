/* Gupshup frontend: plain JavaScript, no framework.
 *
 * Safety rule used everywhere: text from users is only ever put on the page with
 * textContent / createTextNode (through the h() helper below), never with innerHTML,
 * so a post containing <script> is shown as text instead of running. The one innerHTML
 * call is for this file's own fixed SVG icon strings.
 */
"use strict";

const TOKEN_KEY = "gupshup_token";
const token = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

// ---------- small helpers ----------

/** h("a", {href: "/x", class: "y", onclick: fn}, "text", childNode) -> element */
function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === null || value === undefined || value === false) continue;
    if (key === "class") el.className = value;
    else if (key.startsWith("on")) el.addEventListener(key.slice(2), value);
    else el.setAttribute(key, value === true ? "" : value);
  }
  for (const child of children.flat()) {
    if (child === null || child === undefined || child === false) continue;
    el.append(child.nodeType ? child : document.createTextNode(String(child)));
  }
  return el;
}

/** Fixed icons (Lucide-style paths). Never build these strings from user data. */
const ICONS = {
  home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M9 21v-6h6v6"/>',
  question: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.7 2.2c-.8.5-1.2 1-1.2 1.8"/><path d="M12 17h.01"/>',
  projects: '<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 13 9 5 9-5"/>',
  members: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.6l-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8Z"/>',
  reply: '<path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8v.5Z"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
  settings: '<path d="M4 21v-7"/><path d="M4 10V3"/><path d="M12 21v-9"/><path d="M12 8V3"/><path d="M20 21v-5"/><path d="M20 12V3"/><path d="M1 14h6"/><path d="M9 8h6"/><path d="M17 16h6"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
  trash: '<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/>',
};

function icon(name) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "2");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("class", "icon");
  svg.innerHTML = ICONS[name] || "";  // fixed strings from the map above
  return svg;
}

class ApiError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

function describeError(detail) {
  if (Array.isArray(detail)) {  // FastAPI validation errors
    return detail.map((d) => `${(d.loc || []).slice(1).join(".")}: ${d.msg}`.replace(/^: /, "")).join(". ");
  }
  return typeof detail === "string" ? detail : "Something went wrong";
}

/** Calls the API. Returns {data, res}. Throws ApiError on failure. */
async function api(path, { method = "GET", json, body, auth = true } = {}) {
  const headers = {};
  const t = token.get();
  if (auth && t) headers.Authorization = `Bearer ${t}`;
  if (json !== undefined) headers["Content-Type"] = "application/json";
  let res;
  try {
    res = await fetch(path, { method, headers, body: json !== undefined ? JSON.stringify(json) : body });
  } catch {
    throw new ApiError(0, "Cannot reach the server. Check your connection.");
  }
  if (res.status === 401 && auth && t) {  // token expired or invalid
    token.clear();
    location.href = "/login?next=" + encodeURIComponent(location.pathname + location.search);
    throw new ApiError(401, "Please log in again");
  }
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, describeError(data && data.detail));
  return { data, res };
}

const $ = (selector) => document.querySelector(selector);

function notice(message, kind = "error") {
  const el = $("#notice");
  if (!el) return;
  el.textContent = message;
  el.className = `notice ${kind}`;
  el.hidden = false;
}
function clearNotice() { const el = $("#notice"); if (el) el.hidden = true; }

/** Runs `fn` for a form submit with the button disabled and errors shown in the notice bar. */
function onSubmit(form, fn) {
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearNotice();
    const button = form.querySelector("button[type=submit]");
    button.disabled = true;
    try { await fn(new FormData(form)); }
    catch (err) { notice(err.message); }
    finally { button.disabled = false; }
  });
}

function formatDate(iso) {
  return new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

/** "now", "5m", "3h", "2d", then a short date. Social-feed style. */
function timeAgo(iso) {
  const then = new Date(iso).getTime();
  const diff = Math.max(0, Date.now() - then);
  const minute = 60_000, hour = 60 * minute, day = 24 * hour;
  if (diff < minute) return "now";
  if (diff < hour) return `${Math.floor(diff / minute)}m`;
  if (diff < day) return `${Math.floor(diff / hour)}h`;
  if (diff < 7 * day) return `${Math.floor(diff / day)}d`;
  const date = new Date(iso);
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return date.toLocaleDateString(undefined, sameYear
    ? { month: "short", day: "numeric" }
    : { month: "short", day: "numeric", year: "numeric" });
}

function safeNext() {
  const next = new URLSearchParams(location.search).get("next");
  // Only same-site paths: "//evil.com" and "https://..." are ignored (open-redirect protection).
  return next && next.startsWith("/") && !next.startsWith("//") ? next : "/";
}

let me = null;  // the logged-in user, filled by requireLogin()/loadNav()

const POST_KIND_LABELS = { discussion: "Discussion", question: "Question", project: "Project" };
const POST_TOPIC_LABELS = {
  general: "General", "web-dev": "Web development", "ai-ml": "AI & machine learning",
  data: "Data & databases", career: "Career & study",
};

function navItems(page, kind) {
  return [
    { href: "/", label: "Community", icon: "home", active: (page === "feed" && !kind) || page === "post" },
    { href: "/?kind=question", label: "Questions", icon: "question", active: page === "feed" && kind === "question" },
    { href: "/?kind=project", label: "Projects", icon: "projects", active: page === "feed" && kind === "project" },
    { href: "/members", label: "Members", icon: "members", active: page === "members" },
  ];
}

function accountMenu(user) {
  const details = h("details", { class: "account-menu" },
    h("summary", { class: "account-trigger", "aria-label": "Open account menu" },
      h("img", { class: "avatar", src: user.image_url, alt: "" }),
      h("span", { class: "account-name" }, `@${user.username}`),
      icon("chevron")),
    h("div", { class: "account-panel" },
      h("div", { class: "account-panel-head" },
        h("strong", {}, `@${user.username}`),
        h("span", {}, user.email || "")),
      h("a", { href: `/u/${encodeURIComponent(user.username)}` }, icon("user"), "Your profile"),
      h("a", { href: "/account" }, icon("settings"), "Account settings"),
      h("button", {
        type: "button", class: "account-logout",
        onclick: () => { token.clear(); location.href = "/login"; },
      }, icon("logout"), "Log out")));
  return details;
}

async function loadNav() {
  const page = document.body.dataset.page;
  const kind = new URLSearchParams(location.search).get("kind");
  const nav = $("#nav"), accountBox = $("#header-account"), tabbar = $("#tabbar");
  if (!nav || !accountBox || !tabbar) return null;
  nav.replaceChildren();
  accountBox.replaceChildren();
  tabbar.replaceChildren();
  tabbar.hidden = true;

  if (!token.get()) {
    accountBox.append(
      h("a", { class: "btn btn-ghost", href: "/login" }, "Log in"),
      h("a", { class: "btn btn-primary", href: "/register" }, "Join"),
    );
    return null;
  }

  try { me = (await api("/users/me")).data; }
  catch { return null; }

  const items = navItems(page, kind);
  for (const item of items) {
    nav.append(h("a", {
      href: item.href,
      class: item.active ? "active" : null,
      "aria-current": item.active ? "page" : null,
    }, icon(item.icon), h("span", {}, item.label)));
  }

  accountBox.append(accountMenu(me));

  tabbar.hidden = false;
  const tabs = [...items, {
    href: `/u/${encodeURIComponent(me.username)}`, label: "Profile", icon: "user", active: page === "profile",
  }];
  for (const tab of tabs) {
    tabbar.append(h("a", {
      href: tab.href,
      class: `tabbar-item${tab.active ? " active" : ""}`,
      "aria-current": tab.active ? "page" : null,
    }, icon(tab.icon), h("span", {}, tab.label)));
  }
  return me;
}

async function requireLogin() {
  if (!token.get()) {
    location.href = "/login?next=" + encodeURIComponent(location.pathname + location.search);
    return false;
  }
  return Boolean(await loadNav());
}

// ---------- post rendering (shared by feed, profile and post pages) ----------

function renderPost(item, { detail = false, onDeleted } = {}) {
  const post = item.Post;
  const state = { votes: item.votes, voted: item.voted };

  const likeButton = h("button", { type: "button", class: "action like" });
  const paintLike = () => {
    likeButton.setAttribute("aria-pressed", String(state.voted));
    likeButton.replaceChildren(icon("heart"), h("span", {}, String(state.votes)));
    const noun = state.votes === 1 ? "like" : "likes";
    likeButton.setAttribute("aria-label", `${state.voted ? "Unlike" : "Like"} post (${state.votes} ${noun})`);
  };
  paintLike();
  likeButton.addEventListener("click", async () => {
    likeButton.disabled = true;
    try {
      await api("/vote/", { method: "POST", json: { post_id: post.id, dir: state.voted ? 0 : 1 } });
      state.voted = !state.voted;
      state.votes += state.voted ? 1 : -1;
      paintLike();
    } catch (err) { notice(err.message); }
    finally { likeButton.disabled = false; }
  });

  const replyNoun = post.kind === "question" ? "answer" : "reply";
  const actions = h("div", { class: "post-actions" }, likeButton);
  if (!detail) {
    actions.append(h("a", { class: "action", href: `/post/${post.id}` }, icon("reply"),
      h("span", {}, `${item.comments} ${item.comments === 1 ? replyNoun : replyNoun + "s"}`)));
  }

  if (me && me.id === post.owner_id) {
    actions.append(h("button", {
      type: "button", class: "action danger", "aria-label": "Delete post",
      onclick: async () => {
        if (!confirm("Delete this post? This cannot be undone.")) return;
        try {
          await api(`/posts/${post.id}`, { method: "DELETE" });
          if (detail) location.href = "/"; else onDeleted && onDeleted(post.id);
        } catch (err) { notice(err.message); }
      },
    }, icon("trash"), h("span", {}, "Delete")));
  }

  const labels = h("div", { class: "post-labels" },
    post.kind !== "discussion" ? h("span", { class: `badge kind-badge kind-${post.kind}` }, POST_KIND_LABELS[post.kind] || "Discussion") : null,
    post.kind === "question" && item.solved ? h("span", { class: "badge solved-badge" }, "Solved") : null,
    h("span", { class: "badge topic-badge" }, POST_TOPIC_LABELS[post.topic] || "General"),
    post.published ? null : h("span", { class: "badge draft-badge" }, "Draft"));

  const title = detail ? h("h1", { class: "post-title" }, post.title)
                       : h("h2", { class: "post-title" }, h("a", { href: `/post/${post.id}` }, post.title));

  return h("article", { class: `post post-${post.kind}`, "data-post-id": post.id },
    h("img", { class: "avatar", src: post.owner.image_url, alt: "", loading: "lazy" }),
    h("div", { class: "post-main" },
      h("div", { class: "post-head" },
        h("a", { class: "post-author", href: `/u/${encodeURIComponent(post.owner.username)}` }, post.owner.username),
        h("span", { class: "post-time" }, "· ", h("time", { datetime: post.created_at, title: formatDate(post.created_at) }, timeAgo(post.created_at)))),
      labels,
      title,
      h("p", { class: detail ? "post-body" : "post-body clamp" }, post.content),
      post.project_url ? h("a", { class: "project-link", href: post.project_url, target: "_blank", rel: "noopener noreferrer" }, "View project ↗") : null,
      actions));
}

/** Paged list used by the feed and profile pages. */
function postList({ buildUrl }) {
  const list = $("#posts"), empty = $("#empty"), more = $("#load-more");
  const PAGE = 10;
  let skip = 0;

  async function load(reset) {
    if (reset) { skip = 0; list.replaceChildren(); }
    more.disabled = true;
    try {
      const { data, res } = await api(buildUrl(PAGE, skip));
      for (const item of data) {
        list.append(renderPost(item, {
          onDeleted: (id) => {
            list.querySelector(`[data-post-id="${id}"]`)?.remove();
            empty.hidden = list.children.length > 0;
          },
        }));
      }
      skip += data.length;
      const total = Number(res.headers.get("X-Total-Count") || 0);
      more.hidden = skip >= total;
      empty.hidden = list.children.length > 0;
    } catch (err) { notice(err.message); }
    finally { more.disabled = false; }
  }
  more.addEventListener("click", () => load(false));
  return { reload: () => load(true) };
}

/** Right-hand column on the feed. Optional: any failure is ignored. */
async function loadRail() {
  const memberList = $("#rail-members");
  if (!memberList) return;
  const [membersResult, postsResult] = await Promise.allSettled([
    api("/users/?limit=5"),
    api("/posts/?limit=1"),
  ]);

  if (membersResult.status === "fulfilled") {
    const { data, res } = membersResult.value;
    $("#rail-member-count").textContent = Number(res.headers.get("X-Total-Count") || 0).toLocaleString();
    memberList.replaceChildren(...data.map((user) => h("li", {},
      h("a", { class: "rail-member", href: `/u/${encodeURIComponent(user.username)}` },
        h("img", { class: "avatar", src: user.image_url, alt: "", loading: "lazy" }),
        h("span", { class: "rail-member-text" },
          h("strong", {}, `@${user.username}`),
          h("span", {}, user.bio || "New to Gupshup"))))));
    if (!data.length) memberList.append(h("li", { class: "muted" }, "No other members yet."));
  }

  if (postsResult.status === "fulfilled") {
    $("#rail-post-count").textContent = Number(postsResult.value.res.headers.get("X-Total-Count") || 0).toLocaleString();
  }
}

// ---------- pages ----------

const pages = {
  async feed() {
    if (!(await requireLogin())) return;
    const params = new URLSearchParams(location.search);
    const kind = ["question", "project"].includes(params.get("kind")) ? params.get("kind") : "";
    const sort = $("#sort"), search = $("#search"), topic = $("#filter-topic");

    const copy = {
      question: {
        title: "Questions",
        description: "Ask what you're stuck on, and help someone else get unstuck.",
        list: "All questions",
        listDescription: "Newest questions from the community",
      },
      project: {
        title: "Projects",
        description: "Share what you're building and find people to build with.",
        list: "All projects",
        listDescription: "Work in progress and finished projects",
      },
      discussion: {
        title: "Community",
        description: "Questions, projects and conversations from members.",
        list: "Latest posts",
        listDescription: "Everything happening in the community",
      },
    }[kind || "discussion"];

    $("#feed-title").textContent = copy.title;
    $("#feed-description").textContent = copy.description;
    $("#list-heading").textContent = copy.list;
    $("#list-description").textContent = copy.listDescription;
    $("#post-kind").value = kind || "discussion";
    $("#composer-avatar").src = me.image_url;

    const list = postList({
      buildUrl: (limit, skip) => {
        const query = new URLSearchParams({ limit, skip, sort: sort.value });
        if (search.value.trim()) query.set("search", search.value.trim());
        if (topic.value) query.set("topic", topic.value);
        if (kind) query.set("kind", kind);
        return `/posts/?${query}`;
      },
    });
    let timer;
    search.addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(list.reload, 300); });
    sort.addEventListener("change", list.reload);
    topic.addEventListener("change", list.reload);

    const composer = $("#composer");
    const kindField = $("#post-kind"), projectField = $("#project-link-field");
    const placeholders = {
      discussion: "Share something with the community…",
      question: "What are you stuck on? Add what you tried and what happened…",
      project: "What are you building? Add a link and ask for feedback…",
    };
    const syncKind = () => {
      projectField.hidden = kindField.value !== "project";
      if (projectField.hidden) $("#project-url").value = "";
      $("#post-content").placeholder = placeholders[kindField.value] || placeholders.discussion;
    };
    kindField.addEventListener("change", syncKind);
    syncKind();

    onSubmit(composer, async (form) => {
      const projectUrl = form.get("project_url");
      await api("/posts/", { method: "POST", json: {
        title: form.get("title").trim(),
        content: form.get("content").trim(),
        kind: form.get("kind"),
        topic: form.get("topic"),
        project_url: projectUrl ? projectUrl.trim() : null,
      }});
      composer.reset();
      if (kind) kindField.value = kind;
      syncKind();
      notice("Posted.", "success");
      list.reload();
      loadRail();
    });

    list.reload();
    loadRail();
  },

  async profile() {
    if (!(await requireLogin())) return;
    const box = $("#profile"), username = box.dataset.username;
    try {
      const { data: user } = await api(`/users/${encodeURIComponent(username)}`);
      document.title = `${user.username} · ${document.title.split("·").pop().trim()}`;
      box.append(h("div", { class: "profile-head" },
        h("img", { class: "avatar large", src: user.image_url, alt: `${user.username}'s profile picture` }),
        h("div", { class: "profile-info" },
          h("h1", {}, `@${user.username}`),
          user.bio ? h("p", { class: "profile-bio" }, user.bio) : null,
          h("p", { class: "profile-meta" },
            `${user.posts_count} post${user.posts_count === 1 ? "" : "s"} · Joined ${new Date(user.created_at).toLocaleDateString(undefined, { month: "short", year: "numeric" })}`),
          me && me.id === user.id ? h("a", { class: "btn btn-ghost profile-edit", href: "/account" }, "Edit profile") : null)));
    } catch (err) { box.append(h("p", { class: "notice error" }, err.message)); return; }
    postList({
      buildUrl: (limit, skip) => `/posts/?limit=${limit}&skip=${skip}&owner=${encodeURIComponent(username)}`,
    }).reload();
  },

  async post() {
    if (!(await requireLogin())) return;
    const postId = $("#post").dataset.postId;
    const commentsBox = $("#comments");
    $("#comment-avatar").src = me.image_url;
    let postOwnerId = null;
    let postKind = null;

    async function loadPost() {
      try {
        const { data } = await api(`/posts/${postId}`);
        postOwnerId = data.Post.owner_id;
        postKind = data.Post.kind;
        $("#post").replaceChildren(renderPost(data, { detail: true }));
        $("#replies-title").textContent = postKind === "question" ? "Answers" : "Replies";
        $("#replies-count").textContent = data.comments
          ? `${data.comments} ${postKind === "question" ? "answer" : "reply"}${data.comments === 1 ? "" : "s"}`
          : "";
        const submit = $("#comment-form [type=submit]");
        if (submit) submit.textContent = postKind === "question" ? "Post answer" : "Reply";
        $("#comment-content").placeholder = postKind === "question" ? "Write an answer…" : "Write a reply…";
        document.title = `${data.Post.title} · ${document.title.split("·").pop().trim()}`;
      } catch (err) {
        $("#post").replaceChildren(h("p", { class: "notice error" }, err.message));
        $("#comment-form").hidden = true;
      }
    }

    async function toggleAccepted(comment) {
      try {
        await api(`/comments/${comment.id}/accept`, { method: "POST" });
        await Promise.all([loadComments(), loadPost()]);
      } catch (err) { notice(err.message); }
    }

    function renderComment(comment) {
      const canDelete = me && (me.id === comment.author.id || me.id === postOwnerId);
      const canAccept = me && me.id === postOwnerId && postKind === "question";
      return h("article", { class: comment.accepted ? "comment accepted" : "comment" },
        h("img", { class: "avatar", src: comment.author.image_url, alt: "", loading: "lazy" }),
        h("div", { class: "comment-main" },
          h("div", { class: "post-head" },
            h("a", { class: "post-author", href: `/u/${encodeURIComponent(comment.author.username)}` }, comment.author.username),
            h("span", { class: "post-time" }, "· ", h("time", { datetime: comment.created_at, title: formatDate(comment.created_at) }, timeAgo(comment.created_at))),
            comment.accepted ? h("span", { class: "badge accepted-badge" }, "Accepted answer") : null),
          h("p", {}, comment.content),
          (canAccept || canDelete) ? h("div", { class: "comment-actions" },
            canAccept ? h("button", { type: "button", class: comment.accepted ? "secondary" : "", onclick: () => toggleAccepted(comment) },
              comment.accepted ? "Unaccept" : "Accept answer") : null,
            canDelete ? h("button", { type: "button", class: "danger", onclick: async () => {
              if (!confirm("Delete this reply?")) return;
              try { await api(`/comments/${comment.id}`, { method: "DELETE" }); loadComments(); loadPost(); }
              catch (err) { notice(err.message); }
            }}, "Delete") : null) : null));
    }

    async function loadComments() {
      try {
        const { data } = await api(`/posts/${postId}/comments`);
        commentsBox.replaceChildren(...data.map(renderComment));
        if (!data.length) {
          commentsBox.append(h("p", { class: "empty-inline" },
            postKind === "question" ? "No answers yet. Be the first to answer." : "No replies yet. Start the conversation."));
        }
      } catch (err) { notice(err.message); }
    }

    await loadPost();
    if (postOwnerId !== null) await loadComments();

    const form = $("#comment-form");
    onSubmit(form, async (data) => {
      await api(`/posts/${postId}/comments`, { method: "POST", json: { content: data.get("content").trim() } });
      form.reset();
      await Promise.all([loadComments(), loadPost()]);
    });
  },

  async members() {
    if (!(await requireLogin())) return;
    const grid = $("#members"), empty = $("#members-empty"), more = $("#members-more");
    const search = $("#member-search");
    const PAGE = 24;
    let skip = 0;

    async function load(reset) {
      if (reset) { skip = 0; grid.replaceChildren(); }
      more.disabled = true;
      try {
        const query = new URLSearchParams({ limit: PAGE, skip });
        if (search.value.trim()) query.set("search", search.value.trim());
        const { data, res } = await api(`/users/?${query}`);
        const total = Number(res.headers.get("X-Total-Count") || 0);
        $("#members-count").textContent = search.value.trim()
          ? `${total} member${total === 1 ? "" : "s"} found`
          : `${total.toLocaleString()} people learning and building together`;
        for (const user of data) {
          grid.append(h("a", { class: "member-card", href: `/u/${encodeURIComponent(user.username)}` },
            h("img", { class: "avatar", src: user.image_url, alt: "", loading: "lazy" }),
            h("div", { class: "member-info" },
              h("strong", {}, `@${user.username}`),
              h("span", { class: "member-bio" }, user.bio || "New to Gupshup"),
              h("span", { class: "member-meta" }, `Joined ${new Date(user.created_at).toLocaleDateString(undefined, { month: "short", year: "numeric" })}`))));
        }
        skip += data.length;
        more.hidden = skip >= total;
        empty.hidden = grid.children.length > 0;
      } catch (err) { notice(err.message); }
      finally { more.disabled = false; }
    }

    let timer;
    search.addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(() => load(true), 300); });
    more.addEventListener("click", () => load(false));
    load(true);
  },

  async account() {
    if (!(await requireLogin())) return;
    const avatar = $("#avatar");
    const fill = (user) => {
      me = user;
      avatar.src = user.image_url;
      $("#username").value = user.username;
      $("#bio").value = user.bio || "";
      $("#email").textContent = user.email;
    };
    fill(me);

    onSubmit($("#profile-form"), async (form) => {
      fill((await api("/users/me", { method: "PATCH", json: { username: form.get("username").trim(), bio: form.get("bio").trim() } })).data);
      await loadNav();
      notice("Profile saved.", "success");
    });

    onSubmit($("#picture-form"), async (form) => {
      const file = form.get("file");
      if (file && file.size > 5 * 1024 * 1024) throw new Error("Image must be smaller than 5 MB");
      fill((await api("/users/me/picture", { method: "POST", body: form })).data);
      $("#picture-form").reset();
      notice("Profile picture updated.", "success");
    });

    $("#remove-picture").addEventListener("click", async () => {
      clearNotice();
      try { fill((await api("/users/me/picture", { method: "DELETE" })).data); notice("Profile picture removed.", "success"); }
      catch (err) { notice(err.message); }
    });

    const passwordForm = $("#password-form");
    onSubmit(passwordForm, async (form) => {
      await api("/users/me/password", { method: "POST", json: { current_password: form.get("current_password"), new_password: form.get("new_password") } });
      passwordForm.reset();
      notice("Password changed.", "success");
    });

    const deleteDialog = $("#delete-dialog");
    const deleteForm = $("#delete-form");
    const deleteError = $("#delete-error");
    $("#delete-account").addEventListener("click", () => {
      deleteForm.reset();
      deleteError.hidden = true;
      deleteDialog.showModal();
      $("#delete-password").focus();
    });
    const closeDeleteDialog = () => {
      deleteDialog.close();
      $("#delete-account").focus();
    };
    $("#delete-cancel").addEventListener("click", closeDeleteDialog);
    deleteDialog.addEventListener("click", (event) => {
      if (event.target === deleteDialog) closeDeleteDialog();
    });
    deleteForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      deleteError.hidden = true;
      const button = deleteForm.querySelector("button[type=submit]");
      button.disabled = true;
      try {
        await api("/users/me", { method: "DELETE", json: { password: $("#delete-password").value } });
        token.clear();
        location.href = "/login?deleted=1";
      } catch (err) {
        deleteError.textContent = err.message;
        deleteError.hidden = false;
        button.disabled = false;
      }
    });
  },

  async login() {
    await loadNav();
    if (me) { location.href = safeNext(); return; }
    if (new URLSearchParams(location.search).get("deleted") === "1") {
      notice("Your account has been deleted.", "success");
    }
    onSubmit($("#login-form"), async (form) => {
      // The login endpoint expects form-encoded data (OAuth2 standard), not JSON.
      const body = new URLSearchParams({ username: form.get("username").trim(), password: form.get("password") });
      const { data } = await api("/login", { method: "POST", body, auth: false });
      token.set(data.access_token);
      location.href = safeNext();
    });
  },

  async register() {
    await loadNav();
    onSubmit($("#register-form"), async (form) => {
      await api("/users/", { method: "POST", auth: false, json: {
        email: form.get("email").trim(), username: form.get("username").trim(), password: form.get("password"),
      }});
      const body = new URLSearchParams({ username: form.get("email").trim(), password: form.get("password") });
      const { data } = await api("/login", { method: "POST", body, auth: false });
      token.set(data.access_token);
      location.href = "/";
    });
  },

  async forgot() {
    await loadNav();
    onSubmit($("#forgot-form"), async (form) => {
      const { data } = await api("/forgot-password", { method: "POST", auth: false, json: { email: form.get("email").trim() } });
      notice(data.detail, "success");
    });
  },

  async reset() {
    await loadNav();
    const resetToken = new URLSearchParams(location.search).get("token");
    if (!resetToken) { notice("This reset link is incomplete. Request a new one."); $("#reset-form").hidden = true; return; }
    onSubmit($("#reset-form"), async (form) => {
      const { data } = await api("/reset-password", { method: "POST", auth: false, json: { token: resetToken, new_password: form.get("new_password") } });
      notice(data.detail, "success");
      setTimeout(() => { location.href = "/login"; }, 1500);
    });
  },
};

document.addEventListener("click", (event) => {
  document.querySelectorAll("details.account-menu[open]").forEach((menu) => {
    if (!menu.contains(event.target)) menu.open = false;
  });
});

document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  document.querySelectorAll("details.account-menu[open]").forEach((menu) => {
    menu.open = false;
    menu.querySelector("summary")?.focus();
  });
});

document.addEventListener("DOMContentLoaded", () => {
  const init = pages[document.body.dataset.page];
  if (init) init();
});
