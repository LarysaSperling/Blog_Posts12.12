const API = "https://jsonplaceholder.typicode.com";

const state = {
  posts: [],
  users: [],
  comments: [],
  userById: new Map(),
  commentsByPostId: new Map(),
  selectedUserId: "all",
  searchQuery: "",
  view: "feed",
  selectedPostId: null
};

const statusEl = document.getElementById("status");
const feedControlsEl = document.getElementById("feedControls");
const feedViewEl = document.getElementById("feedView");
const postViewEl = document.getElementById("postView");
const homeLinkEl = document.getElementById("homeLink");

const createFormEl = document.getElementById("createForm");
const newTitleEl = document.getElementById("newTitle");
const newBodyEl = document.getElementById("newBody");
const newAuthorEl = document.getElementById("newAuthor");

const searchInputEl = document.getElementById("searchInput");
const authorFilterEl = document.getElementById("authorFilter");
const resetFilterEl = document.getElementById("resetFilter");

init();

async function init() {
  try {
    setStatus("Loading data…");

    const [posts, users, comments] = await Promise.all([
      fetchJson(`${API}/posts`),
      fetchJson(`${API}/users`),
      fetchJson(`${API}/comments`)
    ]);

    state.posts = posts;
    state.users = users;
    state.comments = comments;

    buildIndexes();
    initSelects();
    attachEvents();

    statusEl.hidden = true;
    feedControlsEl.hidden = false;

    window.addEventListener("hashchange", handleRoute);
    handleRoute();
  } catch (err) {
    setStatus(`Failed to load data: ${err?.message || err}`, true);
  }
}

function attachEvents() {
  homeLinkEl.addEventListener("click", (e) => {
    e.preventDefault();
    goHome();
  });

  createFormEl.addEventListener("submit", (e) => {
    e.preventDefault();
    addLocalPost();
  });

  searchInputEl.addEventListener("input", () => {
    state.searchQuery = searchInputEl.value.trim().toLowerCase();
    if (state.view === "feed") renderFeed();
  });

  authorFilterEl.addEventListener("change", () => {
    state.selectedUserId = authorFilterEl.value;
    if (state.view === "feed") renderFeed();
  });

  resetFilterEl.addEventListener("click", () => {
    state.selectedUserId = "all";
    authorFilterEl.value = "all";
    if (state.view === "feed") renderFeed();
  });

  feedViewEl.addEventListener("click", (e) => {
    const openEl = e.target.closest("[data-open-post]");
    if (!openEl) return;

    e.preventDefault();
    const postId = Number(openEl.dataset.openPost);
    openPost(postId);
  });

  postViewEl.addEventListener("click", (e) => {
    const backEl = e.target.closest("[data-back]");
    if (!backEl) return;
    goHome();
  });
}

function handleRoute() {
  const hash = location.hash || "#";
  const match = hash.match(/^#post\/(\d+)$/);

  if (match) {
    state.selectedPostId = Number(match[1]);
    state.view = "post";
  } else {
    state.selectedPostId = null;
    state.view = "feed";
  }

  render();
  window.scrollTo({ top: 0, behavior: "instant" });
}

function render() {
  if (state.view === "feed") {
    feedControlsEl.hidden = false;
    feedViewEl.hidden = false;
    postViewEl.hidden = true;
    renderFeed();
  } else {
    feedControlsEl.hidden = true;
    feedViewEl.hidden = true;
    postViewEl.hidden = false;
    renderPostDetail();
  }
}

function buildIndexes() {
  state.userById = new Map(state.users.map(u => [u.id, u]));

  state.commentsByPostId = new Map();
  for (const c of state.comments) {
    const arr = state.commentsByPostId.get(c.postId) || [];
    arr.push(c);
    state.commentsByPostId.set(c.postId, arr);
  }
}

function initSelects() {
  newAuthorEl.innerHTML = state.users
    .map(u => `<option value="${u.id}">${escapeHtml(u.name)}</option>`)
    .join("");

  authorFilterEl.innerHTML =
    `<option value="all">All authors</option>` +
    state.users.map(u => `<option value="${u.id}">${escapeHtml(u.name)}</option>`).join("");

  authorFilterEl.value = "all";
}

function renderFeed() {
  const postsToShow = getVisiblePosts();

  if (postsToShow.length === 0) {
    feedViewEl.innerHTML = `<div class="panel muted">No posts found.</div>`;
    return;
  }

  feedViewEl.innerHTML = postsToShow.map(renderPostCard).join("");
}

function getVisiblePosts() {
  const q = state.searchQuery;

  return state.posts.filter(p => {
    const matchesAuthor =
      state.selectedUserId === "all" || String(p.userId) === String(state.selectedUserId);

    if (!matchesAuthor) return false;

    if (!q) return true;

    const title = (p.title || "").toLowerCase();
    const body = (p.body || "").toLowerCase();
    return title.includes(q) || body.includes(q);
  });
}

function renderPostCard(post) {
  const author = state.userById.get(post.userId);
  const authorName = author ? author.name : "Unknown author";

  const snippet = makeSnippet(post.body || "", 100);
  const commentsCount = (state.commentsByPostId.get(post.id) || []).length;

  return `
    <article class="card">
      <h3>
        <a href="#post/${post.id}" data-open-post="${post.id}">${escapeHtml(post.title)}</a>
      </h3>

      <div class="meta">
        <span class="pill">Author: ${escapeHtml(authorName)}</span>
        <span class="pill">Comments: ${commentsCount}</span>
      </div>

      <p class="snippet">${escapeHtml(snippet)}</p>

      <div class="actions">
        <button type="button" data-open-post="${post.id}">Read more</button>
        <span class="muted post-id">Post ID: ${post.id}</span>
      </div>
    </article>
  `;
}

function renderPostDetail() {
  const post = state.posts.find(p => p.id === state.selectedPostId);

  if (!post) {
    postViewEl.innerHTML = `
      <div class="row row-between">
        <h2 class="post-title">Post not found</h2>
        <button class="secondary" type="button" data-back>Back to feed</button>
      </div>
    `;
    return;
  }

  const author = state.userById.get(post.userId);
  const authorName = author ? author.name : "Unknown author";

  const comments = state.commentsByPostId.get(post.id) || [];

  postViewEl.innerHTML = `
    <div class="row row-between">
      <h2 class="post-title">${escapeHtml(post.title)}</h2>
      <button class="secondary" type="button" data-back>Back to feed</button>
    </div>

    <div class="meta meta-top">
      <span class="pill">Author: ${escapeHtml(authorName)}</span>
      <span class="pill">Comments: ${comments.length}</span>
    </div>

    <p class="body body-top">${escapeHtml(post.body || "")}</p>

    <div class="comments">
      <h3 class="comments-title">Comments</h3>
      ${
        comments.length === 0
          ? `<div class="muted">No comments yet.</div>`
          : comments.map(c => `
              <div class="comment comment-item">
                <div class="name">${escapeHtml(c.name || "Anonymous")}</div>
                <div class="text">${escapeHtml(c.body || "")}</div>
              </div>
            `).join("")
      }
    </div>
  `;
}

function openPost(postId) {
  location.hash = `#post/${postId}`;
}

function goHome() {
  location.hash = "#";
}

function addLocalPost() {
  const title = newTitleEl.value.trim();
  const body = newBodyEl.value.trim();
  const userId = Number(newAuthorEl.value);

  if (!title || !body || !userId) return;

  const newId = getNextPostId();
  const newPost = { userId, id: newId, title, body };

  state.posts.unshift(newPost);
  if (!state.commentsByPostId.has(newId)) state.commentsByPostId.set(newId, []);

  newTitleEl.value = "";
  newBodyEl.value = "";

  goHome();
}

function getNextPostId() {
  const maxId = state.posts.reduce((max, p) => Math.max(max, Number(p.id) || 0), 0);
  return maxId + 1;
}

async function fetchJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
  return res.json();
}

function setStatus(text, isError = false) {
  statusEl.hidden = false;
  statusEl.className = isError ? "loading error" : "loading";
  statusEl.textContent = text;
}

function makeSnippet(text, maxLen) {
  const clean = String(text || "").replace(/\s+/g, " ").trim();
  if (clean.length <= maxLen) return clean;
  return clean.slice(0, maxLen) + "...";
}

function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

