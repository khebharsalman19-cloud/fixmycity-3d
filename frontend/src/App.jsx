import { useEffect, useRef, useState } from "react";
import ComplaintMap, { getValidCoords } from "./components/ComplaintMap";
import ComplaintCard3D, { isSafeHttpUrl } from "./components/ComplaintCard3D";

const API_BASE = "http://localhost:5000/api/complaints";

const CATEGORIES = ["Road", "Streetlight", "Garbage", "Water", "Drainage", "Other"];
const SEVERITIES = ["Low", "Medium", "High", "Critical"];
const STATUSES = ["Pending", "In Progress", "Resolved"];

const SEVERITY_RANK = {
  Critical: 4,
  High: 3,
  Medium: 2,
  Low: 1
};

const INITIAL_FORM = {
  title: "",
  description: "",
  category: "Road",
  severity: "Medium",
  location: "",
  ward: "Ward 1",
  latitude: "",
  longitude: "",
  reportedBy: "",
  imageUrl: ""
};

export default function App() {
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [busyId, setBusyId] = useState(null);

  const [statusFilter, setStatusFilter] = useState("All");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState("newest");

  const [formData, setFormData] = useState(INITIAL_FORM);
  const [previewFailed, setPreviewFailed] = useState(false);
  const [lightboxPhoto, setLightboxPhoto] = useState(null);

  const [focusTarget, setFocusTarget] = useState(null);
  const [fitSignal, setFitSignal] = useState(0);

  const toastTimer = useRef(null);
  const mapSectionRef = useRef(null);

  function showToast(message) {
    setToast(message);
    if (toastTimer.current) {
      clearTimeout(toastTimer.current);
    }
    toastTimer.current = setTimeout(() => {
      setToast("");
    }, 3200);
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

  useEffect(() => {
    setPreviewFailed(false);
  }, [formData.imageUrl]);

  useEffect(() => {
    if (!lightboxPhoto) return;

    function handleKeyDown(e) {
      if (e.key === "Escape") {
        setLightboxPhoto(null);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [lightboxPhoto]);

  function handleInputChange(e) {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value
    }));
  }

  function handleMapClick(lat, lng) {
    setFormData((prev) => ({
      ...prev,
      latitude: String(lat),
      longitude: String(lng)
    }));
    showToast(`Map pin set thayu: ${lat}, ${lng}`);
  }

  function handleClearPin() {
    setFormData((prev) => ({
      ...prev,
      latitude: "",
      longitude: ""
    }));
  }

  function handleResetFilters() {
    setStatusFilter("All");
    setCategoryFilter("All");
    setSearchQuery("");
    setSortBy("newest");
  }

  function handleUseGps() {
    if (!navigator.geolocation) {
      showToast("Aa browser GPS support nathi kartu. Map par click kari ne pin set kar.");
      return;
    }

    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = Number(position.coords.latitude.toFixed(6));
        const lng = Number(position.coords.longitude.toFixed(6));
        setFormData((prev) => ({
          ...prev,
          latitude: String(lat),
          longitude: String(lng)
        }));
        setFocusTarget({ id: null, lat, lng, nonce: Date.now() });
        setGpsLoading(false);
        showToast(`GPS location mali gayu: ${lat}, ${lng}`);
      },
      (geoError) => {
        setGpsLoading(false);
        if (geoError.code === 1) {
          showToast("Location permission deny thai. Map par click kari ne pin set kar.");
        } else if (geoError.code === 3) {
          showToast("GPS timeout thayu. Map par click kari ne pin set kar.");
        } else {
          showToast("Location na malyu. Map par click kari ne pin set kar.");
        }
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  function handleViewOnMap(item) {
    const coords = getValidCoords(item);
    if (!coords) return;

    mapSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    setFocusTarget({
      id: item._id,
      lat: coords[0],
      lng: coords[1],
      nonce: Date.now()
    });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const title = formData.title.trim();
    const description = formData.description.trim();
    const location = formData.location.trim();
    const imageUrl = formData.imageUrl.trim();

    if (!title || !description || !location) {
      showToast("Title, Description, ane Location bharva jaruri chhe!");
      return;
    }

    if (imageUrl !== "" && !isSafeHttpUrl(imageUrl)) {
      showToast("Photo link 'https://' athva 'http://' thi chalu thavi joiye.");
      return;
    }

    const hasLat = formData.latitude.trim() !== "";
    const hasLng = formData.longitude.trim() !== "";
    let coords = null;

    if (hasLat || hasLng) {
      coords = getValidCoords({
        latitude: formData.latitude.trim(),
        longitude: formData.longitude.trim()
      });
      if (!coords) {
        showToast("Latitude (-90 thi 90) ane Longitude (-180 thi 180) banne sacha lakho athva khali rakho.");
        return;
      }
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
        latitude: coords ? coords[0] : null,
        longitude: coords ? coords[1] : null,
        reportedBy: formData.reportedBy.trim() || "Citizen",
        imageUrl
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
      handleResetFilters();

      if (coords) {
        setFocusTarget({
          id: result.data._id,
          lat: coords[0],
          lng: coords[1],
          nonce: Date.now()
        });
      }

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

  async function handleSaveAfterPhoto(id, status, afterImageUrl) {
    setBusyId(id);
    try {
      const response = await fetch(`${API_BASE}/${id}/status`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ status, afterImageUrl })
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message || "After photo save nathi thayo");
      }

      setComplaints((prev) =>
        prev.map((item) => (item._id === id ? result.data : item))
      );
      showToast(
        afterImageUrl
          ? "After photo save thai gayo!"
          : "After photo remove thai gayo!"
      );
      return true;
    } catch (err) {
      setError(err.message || "After photo save karvama error aavi.");
      return false;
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

  const searchText = searchQuery.trim().toLowerCase();

  const filteredComplaints = complaints
    .filter((item) => {
      const matchStatus = statusFilter === "All" || item.status === statusFilter;
      const matchCategory = categoryFilter === "All" || item.category === categoryFilter;
      const matchSearch =
        searchText === "" ||
        (item.title || "").toLowerCase().includes(searchText) ||
        (item.description || "").toLowerCase().includes(searchText) ||
        (item.location || "").toLowerCase().includes(searchText) ||
        (item.ward || "").toLowerCase().includes(searchText) ||
        (item.reportedBy || "").toLowerCase().includes(searchText);

      return matchStatus && matchCategory && matchSearch;
    })
    .sort((a, b) => {
      if (sortBy === "oldest") {
        return new Date(a.createdAt || 0) - new Date(b.createdAt || 0);
      }
      if (sortBy === "upvotes") {
        const diff = (b.upvotes || 0) - (a.upvotes || 0);
        if (diff !== 0) return diff;
        return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
      }
      if (sortBy === "severity") {
        const diff =
          (SEVERITY_RANK[b.severity] || 0) - (SEVERITY_RANK[a.severity] || 0);
        if (diff !== 0) return diff;
        return (b.upvotes || 0) - (a.upvotes || 0);
      }
      return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
    });

  const hasActiveFilters =
    statusFilter !== "All" ||
    categoryFilter !== "All" ||
    searchQuery.trim() !== "" ||
    sortBy !== "newest";

  const mappedCount = filteredComplaints.filter(
    (item) => getValidCoords(item) !== null
  ).length;
  const unmappedCount = filteredComplaints.length - mappedCount;

  const trimmedFormImage = formData.imageUrl.trim();
  const formImageValid = isSafeHttpUrl(trimmedFormImage);

  const serverStatusClass = loading ? "checking" : error ? "offline" : "online";
  const serverStatusText = loading
    ? "Connecting..."
    : error
    ? "Backend Offline"
    : "Backend Live";

  return (
    <div className="app-wrapper">
      {toast ? <div className="toast">{toast}</div> : null}

      {lightboxPhoto ? (
        <div
          className="lightbox-overlay"
          role="dialog"
          aria-modal="true"
          aria-label={lightboxPhoto.label}
        >
          <div
            className="lightbox-backdrop"
            onClick={() => setLightboxPhoto(null)}
          />
          <div className="lightbox-dialog">
            <div className="lightbox-header">
              <div>
                <span className="lightbox-label">{lightboxPhoto.label}</span>
                <h3 className="lightbox-title">{lightboxPhoto.title}</h3>
              </div>
              <button
                type="button"
                className="lightbox-close"
                onClick={() => setLightboxPhoto(null)}
              >
                Close
              </button>
            </div>
            <img
              src={lightboxPhoto.url}
              alt={lightboxPhoto.title}
              className="lightbox-image"
            />
          </div>
        </div>
      ) : null}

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

        <section className="map-section" ref={mapSectionRef} aria-label="Live issue map">
          <div className="map-header">
            <div>
              <h2>Live Issue Map ({mappedCount} Pinned)</h2>
              <p className="map-subtitle">
                Map par koi pan jagya e click kari ne navi complaint nu GPS location select karo.
              </p>
            </div>
            <div className="map-controls">
              <span className="legend-item">
                <span className="legend-dot dot-pending" /> Pending
              </span>
              <span className="legend-item">
                <span className="legend-dot dot-progress" /> In Progress
              </span>
              <span className="legend-item">
                <span className="legend-dot dot-resolved" /> Resolved
              </span>
              <span className="legend-item">
                <span className="legend-dot dot-picked" /> Selected
              </span>
              <button
                type="button"
                className="fit-btn"
                onClick={() => setFitSignal((n) => n + 1)}
              >
                Fit All Pins
              </button>
            </div>
          </div>

          <div className="map-frame">
            <ComplaintMap
              complaints={filteredComplaints}
              selectedLat={formData.latitude}
              selectedLng={formData.longitude}
              onMapClick={handleMapClick}
              focusTarget={focusTarget}
              fitSignal={fitSignal}
            />
          </div>

          {unmappedCount > 0 ? (
            <p className="map-footnote">
              Note: {unmappedCount} complaint ma GPS pin nathi (e niche board ma dekhashe). Navi complaints mate GPS button ke map click vapro.
            </p>
          ) : null}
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

              <div className="gps-box">
                <div className="gps-header">
                  <span className="gps-title">GPS Coordinates (Optional)</span>
                  <div className="gps-buttons">
                    <button
                      type="button"
                      className="gps-btn"
                      onClick={handleUseGps}
                      disabled={gpsLoading}
                    >
                      {gpsLoading ? "Finding..." : "Use My GPS"}
                    </button>
                    {formData.latitude || formData.longitude ? (
                      <button
                        type="button"
                        className="clear-pin-btn"
                        onClick={handleClearPin}
                      >
                        Clear Pin
                      </button>
                    ) : null}
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor="latitude">Latitude</label>
                    <input
                      id="latitude"
                      name="latitude"
                      type="number"
                      step="any"
                      placeholder="Ex: 21.5222"
                      value={formData.latitude}
                      onChange={handleInputChange}
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="longitude">Longitude</label>
                    <input
                      id="longitude"
                      name="longitude"
                      type="number"
                      step="any"
                      placeholder="Ex: 70.4579"
                      value={formData.longitude}
                      onChange={handleInputChange}
                    />
                  </div>
                </div>

                <p className="gps-hint">
                  Upar map par click karsho to aa banne box automatic bharai jashe.
                </p>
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
                <label htmlFor="imageUrl">Photo Link — Before Photo (Optional)</label>
                <input
                  id="imageUrl"
                  name="imageUrl"
                  type="url"
                  placeholder="https://..."
                  value={formData.imageUrl}
                  onChange={handleInputChange}
                />

                {trimmedFormImage !== "" && !formImageValid ? (
                  <p className="inline-warning">
                    Sachi http:// ke https:// photo link paste karo.
                  </p>
                ) : null}

                {formImageValid ? (
                  <div className="form-preview-box">
                    <div className="form-preview-label">Live Photo Preview</div>
                    {previewFailed ? (
                      <p className="inline-warning">
                        Aa link mathi photo load na thayo. Direct image link check karo.
                      </p>
                    ) : (
                      <img
                        src={trimmedFormImage}
                        alt="New complaint preview"
                        className="form-preview-img"
                        onError={() => setPreviewFailed(true)}
                      />
                    )}
                  </div>
                ) : null}
              </div>

              <button type="submit" className="submit-btn" disabled={submitting}>
                {submitting ? "Saving..." : "Submit Complaint"}
              </button>
            </form>
          </section>

          <section className="board-panel">
            <div className="filter-bar">
              <div className="filter-top-row">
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

              <div className="search-sort-row">
                <input
                  type="search"
                  aria-label="Search complaints"
                  className="search-input"
                  placeholder="Search title, area, ward, or name..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />

                <select
                  aria-label="Sort complaints"
                  className="sort-select"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                >
                  <option value="newest">Sort: Newest First</option>
                  <option value="oldest">Sort: Oldest First</option>
                  <option value="upvotes">Sort: Most Upvoted</option>
                  <option value="severity">Sort: Highest Severity</option>
                </select>

                {hasActiveFilters ? (
                  <button
                    type="button"
                    className="reset-filters-btn"
                    onClick={handleResetFilters}
                  >
                    Clear Filters
                  </button>
                ) : null}
              </div>

              <div className="results-summary">
                Showing {filteredComplaints.length} of {totalCount} complaints
              </div>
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
                <p>Search/Filter badli ne juo athva left side thi navi complaint add karo.</p>
              </div>
            ) : (
              <div className="cards-list">
                {filteredComplaints.map((item) => (
                  <ComplaintCard3D
                    key={item._id}
                    item={item}
                    coords={getValidCoords(item)}
                    isBusy={busyId === item._id}
                    formatDate={formatDate}
                    onUpvote={handleUpvote}
                    onViewOnMap={handleViewOnMap}
                    onStatusChange={handleStatusChange}
                    onSaveAfterPhoto={handleSaveAfterPhoto}
                    onDelete={handleDelete}
                    onOpenPhoto={setLightboxPhoto}
                  />
                ))}
              </div>
            )}
          </section>
        </div>
      </main>

      <footer className="footer">
        FixMyCity 3D • Built with React, Node.js, Express, MongoDB Atlas & Leaflet
      </footer>
    </div>
  );
}