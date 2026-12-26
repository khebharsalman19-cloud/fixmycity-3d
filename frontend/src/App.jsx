import { useEffect, useRef, useState } from "react";

const API_BASE = "http://localhost:5000/api/complaints";

const CATEGORIES = ["Road", "Streetlight", "Garbage", "Water", "Drainage", "Other"];
const SEVERITIES = ["Low", "Medium", "High", "Critical"];
const STATUSES = ["Pending", "In Progress", "Resolved"];

const INITIAL_FORM = {
  title: "",
  description: "",
  category: "Road",
  severity: "Medium",
  location: "",
  ward: "Ward 1",
  reportedBy: "",
  imageUrl: ""
};

export default function App() {
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [statusFilter, setStatusFilter] = useState("All");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [formData, setFormData] = useState(INITIAL_FORM);

  const toastTimer = useRef(null);

  function showToast(message) {
    setToast(message);
    if (toastTimer.current) {
      clearTimeout(toastTimer.current);
    }
    toastTimer.current = setTimeout(() => {
      setToast("");
    }, 3000);
  }

  async function fetchComplaints() {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(API_BASE);
      if (!response.ok) {
        throw new Error("Server error: " + response.status);
      }
      const result = await response.json();
      setComplaints(result.data || []);
    } catch (err) {
      setError("Backend server sathe connect nathi thai rahyu. Terminal ma 'node server.js' chalu chhe ke nahi te check kar.");
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchComplaints();
    return () => {
      if (toastTimer.current) {
        clearTimeout(toastTimer.current);
      }
    };
  }, []);

  function handleInputChange(e) {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value
    }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const title = formData.title.trim();
    const description = formData.description.trim();
    const location = formData.location.trim();

    if (!title || !description || !location) {
      showToast("Title, Description, ane Location bharva jaruri chhe!");
      return;
    }

    setSubmitting(true);
    setError("");

    try {
      const payload = {
        title,
        description,
        category: formData.category,
        severity: formData.severity,
        location,
        ward: formData.ward.trim() || "Ward 1",
        reportedBy: formData.reportedBy.trim() || "Citizen",
        imageUrl: formData.imageUrl.trim()
      };

      const response = await fetch(API_BASE, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(payload)
      });

      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message || "Complaint save nathi thai");
      }

      setComplaints((prev) => [result.data, ...prev]);
      setFormData(INITIAL_FORM);
      setStatusFilter("All");
      setCategoryFilter("All");
      showToast("Complaint MongoDB ma save thai gai!");
    } catch (err) {
      setError(err.message || "Complaint mokalvama error aavi.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleUpvote(id) {
    setBusyId(id);
    try {
      const response = await fetch(`${API_BASE}/${id}/upvote`, {
        method: "PATCH"
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message || "Upvote fail thayu");
      }

      setComplaints((prev) =>
        prev.map((item) => (item._id === id ? result.data : item))
      );
      showToast("Upvote (+1) thai gayu!");
    } catch (err) {
      setError(err.message || "Upvote karvama error aavi.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleStatusChange(id, newStatus) {
    setBusyId(id);
    try {
      const response = await fetch(`${API_BASE}/${id}/status`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ status: newStatus })
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message || "Status update fail thayu");
      }

      setComplaints((prev) =>
        prev.map((item) => (item._id === id ? result.data : item))
      );
      showToast("Status '" + newStatus + "' thai gayu!");
    } catch (err) {
      setError(err.message || "Status update karvama error aavi.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(id, title) {
    const confirmed = window.confirm("Pakku '" + title + "' delete karvi chhe?");
    if (!confirmed) return;

    setBusyId(id);
    try {
      const response = await fetch(`${API_BASE}/${id}`, {
        method: "DELETE"
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message || "Delete fail thayu");
      }

      setComplaints((prev) => prev.filter((item) => item._id !== id));
      showToast("Complaint delete thai gai!");
    } catch (err) {
      setError(err.message || "Delete karvama error aavi.");
    } finally {
      setBusyId(null);
    }
  }

  function formatDate(dateString) {
    if (!dateString) return "";
    return new Date(dateString).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric"
    });
  }

  const totalCount = complaints.length;
  const pendingCount = complaints.filter((c) => c.status === "Pending").length;
  const inProgressCount = complaints.filter((c) => c.status === "In Progress").length;
  const resolvedCount = complaints.filter((c) => c.status === "Resolved").length;
  const totalUpvotes = complaints.reduce((sum, c) => sum + (c.upvotes || 0), 0);

  const filteredComplaints = complaints.filter((item) => {
    const matchStatus = statusFilter === "All" || item.status === statusFilter;
    const matchCategory = categoryFilter === "All" || item.category === categoryFilter;
    return matchStatus && matchCategory;
  });

  const serverStatusClass = loading ? "checking" : error ? "offline" : "online";
  const serverStatusText = loading
    ? "Connecting..."
    : error
    ? "Backend Offline"
    : "Backend Live";

  return (
    <div className="app-wrapper">
      {toast ? <div className="toast">{toast}</div> : null}

      <header className="topbar">
        <div className="brand">
          <h1>FixMyCity 3D</h1>
          <p>Smart Civic Issue Reporting & Live Tracking Board</p>
        </div>
        <div className="topbar-actions">
          <span className={`server-pill ${serverStatusClass}`}>
            {serverStatusText}
          </span>
          <button type="button" className="refresh-btn" onClick={fetchComplaints}>
            Refresh Data
          </button>
        </div>
      </header>

      <main className="main-content">
        <section className="stats-row" aria-label="Complaint summary">
          <div className="stat-card">
            <div className="stat-label">Total Complaints</div>
            <div className="stat-value">{totalCount}</div>
          </div>
          <div className="stat-card stat-pending">
            <div className="stat-label">Pending</div>
            <div className="stat-value">{pendingCount}</div>
          </div>
          <div className="stat-card stat-progress">
            <div className="stat-label">In Progress</div>
            <div className="stat-value">{inProgressCount}</div>
          </div>
          <div className="stat-card stat-resolved">
            <div className="stat-label">Resolved</div>
            <div className="stat-value">{resolvedCount}</div>
          </div>
          <div className="stat-card stat-upvotes">
            <div className="stat-label">Total Upvotes</div>
            <div className="stat-value">{totalUpvotes}</div>
          </div>
        </section>

        <div className="workspace">
          <section className="form-panel">
            <h2>Report New Issue</h2>
            <p className="panel-subtitle">
              Khaddo, streetlight, kachro, ke pani ni samasya sidhi MongoDB ma nondho.
            </p>

            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label htmlFor="title">Issue Title *</label>
                <input
                  id="title"
                  name="title"
                  type="text"
                  placeholder="Ex: Bus Stand road par khaddo"
                  value={formData.title}
                  onChange={handleInputChange}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="description">Description *</label>
                <textarea
                  id="description"
                  name="description"
                  placeholder="Problem vishe thodi mahiti lakho..."
                  value={formData.description}
                  onChange={handleInputChange}
                  required
                />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="category">Category</label>
                  <select
                    id="category"
                    name="category"
                    value={formData.category}
                    onChange={handleInputChange}
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label htmlFor="severity">Severity</label>
                  <select
                    id="severity"
                    name="severity"
                    value={formData.severity}
                    onChange={handleInputChange}
                  >
                    {SEVERITIES.map((sev) => (
                      <option key={sev} value={sev}>
                        {sev}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="location">Location *</label>
                <input
                  id="location"
                  name="location"
                  type="text"
                  placeholder="Ex: MG Road, Circle paase"
                  value={formData.location}
                  onChange={handleInputChange}
                  required
                />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="ward">Ward</label>
                  <input
                    id="ward"
                    name="ward"
                    type="text"
                    placeholder="Ex: Ward 4"
                    value={formData.ward}
                    onChange={handleInputChange}
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="reportedBy">Your Name</label>
                  <input
                    id="reportedBy"
                    name="reportedBy"
                    type="text"
                    placeholder="Ex: Salman"
                    value={formData.reportedBy}
                    onChange={handleInputChange}
                  />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="imageUrl">Photo Link (Optional)</label>
                <input
                  id="imageUrl"
                  name="imageUrl"
                  type="url"
                  placeholder="https://..."
                  value={formData.imageUrl}
                  onChange={handleInputChange}
                />
              </div>

              <button type="submit" className="submit-btn" disabled={submitting}>
                {submitting ? "Saving..." : "Submit Complaint"}
              </button>
            </form>
          </section>

          <section className="board-panel">
            <div className="filter-bar">
              <div className="status-tabs">
                {["All", ...STATUSES].map((status) => (
                  <button
                    key={status}
                    type="button"
                    className={`tab-btn ${statusFilter === status ? "active" : ""}`}
                    onClick={() => setStatusFilter(status)}
                  >
                    {status}
                  </button>
                ))}
              </div>

              <select
                aria-label="Filter by category"
                className="category-filter"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
              >
                <option value="All">All Categories</option>
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            {error ? (
              <div className="error-box">
                <span>{error}</span>
                <button type="button" className="retry-btn" onClick={fetchComplaints}>
                  Retry
                </button>
              </div>
            ) : null}

            {loading ? (
              <div className="state-box">
                <h3>Loading complaints from MongoDB...</h3>
                <p>Thodi vaar raah jo.</p>
              </div>
            ) : filteredComplaints.length === 0 ? (
              <div className="state-box">
                <h3>Koi complaint nathi mali</h3>
                <p>Filter badli ne juo athva left side thi navi complaint add karo.</p>
              </div>
            ) : (
              <div className="cards-list">
                {filteredComplaints.map((item) => {
                  const statusClass = (item.status || "Pending")
                    .toLowerCase()
                    .replace(" ", "-");
                  const severityClass = (item.severity || "Medium").toLowerCase();
                  const isBusy = busyId === item._id;

                  return (
                    <article key={item._id} className="complaint-card">
                      <div className="badges-row">
                        <span className="badge badge-category">
                          {item.category || "Other"}
                        </span>
                        <span className={`badge severity-${severityClass}`}>
                          {item.severity || "Medium"}
                        </span>
                        <span className={`badge status-${statusClass}`}>
                          {item.status || "Pending"}
                        </span>
                      </div>

                      <h3 className="card-title">{item.title}</h3>
                      <p className="card-desc">{item.description}</p>

                      {item.imageUrl ? (
                        <img
                          src={item.imageUrl}
                          alt={item.title}
                          className="card-image"
                          onError={(e) => {
                            e.currentTarget.style.display = "none";
                          }}
                        />
                      ) : null}

                      <div className="meta-row">
                        <span>Location: {item.location}</span>
                        <span>Ward: {item.ward || "Ward 1"}</span>
                        <span>By: {item.reportedBy || "Citizen"}</span>
                        <span>Date: {formatDate(item.createdAt)}</span>
                      </div>

                      <div className="card-actions">
                        <button
                          type="button"
                          className="upvote-btn"
                          disabled={isBusy}
                          onClick={() => handleUpvote(item._id)}
                        >
                          ▲ Me Too ({item.upvotes || 0})
                        </button>

                        <div className="right-actions">
                          <select
                            aria-label="Update status"
                            className="status-select"
                            value={item.status || "Pending"}
                            disabled={isBusy}
                            onChange={(e) =>
                              handleStatusChange(item._id, e.target.value)
                            }
                          >
                            {STATUSES.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>

                          <button
                            type="button"
                            className="delete-btn"
                            disabled={isBusy}
                            onClick={() => handleDelete(item._id, item.title)}
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </main>

      <footer className="footer">
        FixMyCity 3D • Built with React, Node.js, Express & MongoDB Atlas
      </footer>
    </div>
  );
}