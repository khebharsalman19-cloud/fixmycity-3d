const CATEGORIES = ["Road", "Streetlight", "Garbage", "Water", "Drainage", "Other"];

const SEVERITY_RANK = {
  Critical: 4,
  High: 3,
  Medium: 2,
  Low: 1
};

export default function AnalyticsPanel({
  complaints,
  onFilterCategory,
  onSearchWard,
  onFocusIssue,
  onExportCsv
}) {
  const totalCount = complaints.length;
  const resolvedCount = complaints.filter((c) => c.status === "Resolved").length;
  const resolutionRate =
    totalCount > 0 ? Math.round((resolvedCount / totalCount) * 100) : 0;

  // Category breakdown (clickable bars)
  const categoryStats = CATEGORIES.map((cat) => {
    const count = complaints.filter((c) => (c.category || "Other") === cat).length;
    const pct = totalCount > 0 ? Math.round((count / totalCount) * 100) : 0;
    return { name: cat, count, pct };
  }).sort((a, b) => b.count - a.count);

  const maxCategoryCount = Math.max(
    ...categoryStats.map((item) => item.count),
    1
  );

  // Ward breakdown (case-insensitive grouping, top 6)
  const wardMap = new Map();
  complaints.forEach((item) => {
    const rawWard = (item.ward || "").trim();
    const label = rawWard !== "" ? rawWard : "Unspecified";
    const key = label.toLowerCase();

    if (wardMap.has(key)) {
      wardMap.get(key).count += 1;
    } else {
      wardMap.set(key, {
        name: label,
        count: 1,
        isUnspecified: rawWard === ""
      });
    }
  });

  const wardStats = Array.from(wardMap.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  const maxWardCount = Math.max(...wardStats.map((item) => item.count), 1);

  // Top 3 priority issues (active first, then most upvoted, then highest severity)
  const topPriorityIssues = [...complaints]
    .sort((a, b) => {
      const aResolved = a.status === "Resolved" ? 1 : 0;
      const bResolved = b.status === "Resolved" ? 1 : 0;
      if (aResolved !== bResolved) return aResolved - bResolved;

      const voteDiff = (b.upvotes || 0) - (a.upvotes || 0);
      if (voteDiff !== 0) return voteDiff;

      const sevDiff =
        (SEVERITY_RANK[b.severity] || 0) - (SEVERITY_RANK[a.severity] || 0);
      if (sevDiff !== 0) return sevDiff;

      return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
    })
    .slice(0, 3);

  return (
    <section className="analytics-section" aria-label="Civic analytics summary">
      <div className="analytics-header">
        <div>
          <h2>City Analytics & Priority Board</h2>
          <p className="analytics-subtitle">
            Category ke Ward bar par click kari ne seedhi filtered complaints juo.
          </p>
        </div>

        <button
          type="button"
          className="export-csv-btn"
          disabled={totalCount === 0}
          onClick={onExportCsv}
        >
          Export CSV ({totalCount})
        </button>
      </div>

      {/* Resolution Rate Progress Bar */}
      <div className="resolution-box">
        <div className="resolution-top">
          <span className="resolution-label">Resolution Progress</span>
          <span className="resolution-stat">
            {resolvedCount} of {totalCount} Resolved ({resolutionRate}%)
          </span>
        </div>
        <div className="resolution-track">
          <div
            className="resolution-fill"
            style={{ width: `${resolutionRate}%` }}
          />
        </div>
      </div>

      <div className="analytics-grid">
        {/* Category Chart */}
        <div className="analytics-card">
          <h3>By Category</h3>
          <div className="bar-list">
            {categoryStats.map((cat) => {
              const barWidth =
                cat.count > 0 ? Math.max((cat.count / maxCategoryCount) * 100, 8) : 0;
              const barClass = `bar-${cat.name.toLowerCase()}`;

              return (
                <button
                  key={cat.name}
                  type="button"
                  className="bar-row-btn"
                  onClick={() => onFilterCategory(cat.name)}
                >
                  <div className="bar-meta">
                    <span className="bar-name">{cat.name}</span>
                    <span className="bar-count">
                      {cat.count} ({cat.pct}%)
                    </span>
                  </div>
                  <div className="bar-track">
                    <div
                      className={`bar-fill ${barClass}`}
                      style={{ width: `${barWidth}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Ward Chart */}
        <div className="analytics-card">
          <h3>Top Wards</h3>
          {wardStats.length === 0 ? (
            <p className="analytics-empty">Haju koi ward data nathi.</p>
          ) : (
            <div className="bar-list">
              {wardStats.map((ward) => {
                const barWidth = Math.max((ward.count / maxWardCount) * 100, 10);
                const pct =
                  totalCount > 0 ? Math.round((ward.count / totalCount) * 100) : 0;

                return (
                  <button
                    key={ward.name}
                    type="button"
                    className="bar-row-btn"
                    disabled={ward.isUnspecified}
                    onClick={() => onSearchWard(ward.name)}
                  >
                    <div className="bar-meta">
                      <span className="bar-name">{ward.name}</span>
                      <span className="bar-count">
                        {ward.count} ({pct}%)
                      </span>
                    </div>
                    <div className="bar-track">
                      <div
                        className="bar-fill bar-ward"
                        style={{ width: `${barWidth}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Top Priority Issues */}
        <div className="analytics-card">
          <h3>Top Priority Issues</h3>
          {topPriorityIssues.length === 0 ? (
            <p className="analytics-empty">Haju koi complaint nathi mali.</p>
          ) : (
            <div className="priority-list">
              {topPriorityIssues.map((item, idx) => {
                const sevClass = (item.severity || "Medium").toLowerCase();
                return (
                  <div key={item._id} className="priority-item">
                    <div className="priority-rank">#{idx + 1}</div>
                    <div className="priority-body">
                      <div className="priority-title">{item.title}</div>
                      <div className="priority-meta">
                        <span className={`badge severity-${sevClass}`}>
                          {item.severity || "Medium"}
                        </span>
                        <span className="priority-votes">
                          ▲ {item.upvotes || 0} votes
                        </span>
                        <span className="priority-status">
                          {item.status || "Pending"}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="priority-view-btn"
                      onClick={() => onFocusIssue(item)}
                    >
                      View
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}