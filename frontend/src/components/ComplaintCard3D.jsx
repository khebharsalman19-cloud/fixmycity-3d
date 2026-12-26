import { useEffect, useRef, useState } from "react";

const STATUSES = ["Pending", "In Progress", "Resolved"];

export function isSafeHttpUrl(value) {
  if (!value || typeof value !== "string") return false;
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export default function ComplaintCard3D({
  item,
  coords,
  isBusy,
  formatDate,
  onUpvote,
  onViewOnMap,
  onStatusChange,
  onSaveAfterPhoto,
  onEdit,
  onDelete,
  onOpenPhoto
}) {
  const cardRef = useRef(null);
  const glareRef = useRef(null);
  const isInteractingRef = useRef(false);

  const [beforeFailed, setBeforeFailed] = useState(false);
  const [afterFailed, setAfterFailed] = useState(false);
  const [editingAfter, setEditingAfter] = useState(false);
  const [afterDraft, setAfterDraft] = useState("");
  const [markResolved, setMarkResolved] = useState(false);
  const [afterError, setAfterError] = useState("");

  useEffect(() => {
    setBeforeFailed(false);
  }, [item.imageUrl]);

  useEffect(() => {
    setAfterFailed(false);
  }, [item.afterImageUrl]);

  const statusClass = (item.status || "Pending").toLowerCase().replace(" ", "-");
  const severityClass = (item.severity || "Medium").toLowerCase();

  const hasValidBefore = isSafeHttpUrl(item.imageUrl);
  const hasValidAfter = isSafeHttpUrl(item.afterImageUrl);
  const hasBothSlots = hasValidBefore && hasValidAfter;

  function resetTilt() {
    const card = cardRef.current;
    if (card) {
      card.style.transform =
        "perspective(950px) rotateX(0deg) rotateY(0deg) translateY(0px)";
      card.style.transition =
        "transform 0.35s ease, box-shadow 0.2s ease, border-color 0.2s ease";
    }
    if (glareRef.current) {
      glareRef.current.style.opacity = "0";
    }
  }

  function handlePointerMove(e) {
    if (e.pointerType !== "mouse" || isInteractingRef.current) return;
    const card = cardRef.current;
    if (!card) return;

    const rect = card.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const centerX = rect.width / 2;
    const centerY = rect.height / 2;

    const rotateX = ((y - centerY) / centerY) * -4.5;
    const rotateY = ((x - centerX) / centerX) * 4.5;

    card.style.transform = `perspective(950px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) translateY(-4px)`;
    card.style.transition =
      "transform 0.08s ease-out, box-shadow 0.2s ease, border-color 0.2s ease";

    if (glareRef.current) {
      glareRef.current.style.opacity = "0.26";
      glareRef.current.style.transform = `translate(${(x - 100).toFixed(0)}px, ${(y - 100).toFixed(0)}px)`;
    }
  }

  function handleFocusCapture(e) {
    const tag = e.target.tagName;
    if (tag === "SELECT" || tag === "INPUT" || tag === "TEXTAREA") {
      isInteractingRef.current = true;
      resetTilt();
    }
  }

  function handleBlurCapture() {
    isInteractingRef.current = false;
  }

  function openAfterEditor() {
    setAfterDraft(item.afterImageUrl || "");
    setMarkResolved(false);
    setAfterError("");
    setEditingAfter((prev) => !prev);
  }

  async function submitAfterPhoto(e) {
    e.preventDefault();
    const cleaned = afterDraft.trim();

    if (cleaned !== "" && !isSafeHttpUrl(cleaned)) {
      setAfterError("Sachi http:// ke https:// photo link paste karo.");
      return;
    }

    setAfterError("");
    const nextStatus = markResolved ? "Resolved" : item.status || "Pending";
    const ok = await onSaveAfterPhoto(item._id, nextStatus, cleaned);
    if (ok) {
      setEditingAfter(false);
      setMarkResolved(false);
    }
  }

  async function removeAfterPhoto() {
    setAfterError("");
    const ok = await onSaveAfterPhoto(item._id, item.status || "Pending", "");
    if (ok) {
      setAfterDraft("");
      setEditingAfter(false);
      setMarkResolved(false);
    }
  }

  return (
    <article
      ref={cardRef}
      className="complaint-card card-3d"
      onPointerMove={handlePointerMove}
      onPointerLeave={resetTilt}
      onFocusCapture={handleFocusCapture}
      onBlurCapture={handleBlurCapture}
    >
      <div className="card-glare-layer" aria-hidden="true">
        <div ref={glareRef} className="card-glare" />
      </div>

      <div className="card-body-layer">
        <div className="badges-row">
          <span className="badge badge-category">{item.category || "Other"}</span>
          <span className={`badge severity-${severityClass}`}>
            {item.severity || "Medium"}
          </span>
          <span className={`badge status-${statusClass}`}>
            {item.status || "Pending"}
          </span>
          {hasValidAfter ? (
            <span className="badge badge-proof">After Proof Added</span>
          ) : null}
        </div>

        <h3 className="card-title">{item.title}</h3>
        <p className="card-desc">{item.description}</p>

        {hasValidBefore || hasValidAfter ? (
          <div className={`photo-grid ${hasBothSlots ? "two-photos" : ""}`}>
            {hasValidBefore ? (
              <div className="photo-box">
                <span className="photo-tag tag-before">BEFORE</span>
                {beforeFailed ? (
                  <div className="photo-fallback">
                    Before photo load na thai shakyo (link check karo).
                  </div>
                ) : (
                  <img
                    src={item.imageUrl}
                    alt={`${item.title} before`}
                    className="card-image"
                    onClick={() =>
                      onOpenPhoto({
                        url: item.imageUrl,
                        title: item.title,
                        label: "Before Photo"
                      })
                    }
                    onError={() => setBeforeFailed(true)}
                  />
                )}
              </div>
            ) : null}

            {hasValidAfter ? (
              <div className="photo-box">
                <span className="photo-tag tag-after">AFTER</span>
                {afterFailed ? (
                  <div className="photo-fallback">
                    After photo load na thai shakyo (link check karo).
                  </div>
                ) : (
                  <img
                    src={item.afterImageUrl}
                    alt={`${item.title} after`}
                    className="card-image"
                    onClick={() =>
                      onOpenPhoto({
                        url: item.afterImageUrl,
                        title: item.title,
                        label: "After Fix Photo"
                      })
                    }
                    onError={() => setAfterFailed(true)}
                  />
                )}
              </div>
            ) : null}
          </div>
        ) : null}

        <div className="meta-row">
          <span>Location: {item.location}</span>
          <span>Ward: {item.ward || "Ward 1"}</span>
          <span>By: {item.reportedBy || "Citizen"}</span>
          <span>Date: {formatDate(item.createdAt)}</span>
          {coords ? (
            <span className="coords-pill">
              GPS: {coords[0].toFixed(4)}, {coords[1].toFixed(4)}
            </span>
          ) : null}
        </div>

        <div className="card-actions">
          <div className="left-actions">
            <button
              type="button"
              className="upvote-btn"
              disabled={isBusy}
              onClick={() => onUpvote(item._id)}
            >
              ▲ Me Too ({item.upvotes || 0})
            </button>

            {coords ? (
              <button
                type="button"
                className="map-jump-btn"
                onClick={() => onViewOnMap(item)}
              >
                Map par juo
              </button>
            ) : null}

            <button
              type="button"
              className="proof-btn"
              disabled={isBusy}
              onClick={openAfterEditor}
            >
              {hasValidAfter ? "Edit After Photo" : "+ After Photo"}
            </button>
          </div>

          <div className="right-actions">
            <select
              aria-label="Update status"
              className="status-select"
              value={item.status || "Pending"}
              disabled={isBusy}
              onChange={(e) => onStatusChange(item._id, e.target.value)}
            >
              {STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>

            <button
              type="button"
              className="edit-btn"
              disabled={isBusy}
              onClick={() => {
                resetTilt();
                onEdit(item);
              }}
            >
              Edit
            </button>

            <button
              type="button"
              className="delete-btn"
              disabled={isBusy}
              onClick={() => onDelete(item._id, item.title)}
            >
              Delete
            </button>
          </div>
        </div>

        {editingAfter ? (
          <form className="after-editor" onSubmit={submitAfterPhoto}>
            <label htmlFor={`after-${item._id}`}>
              After-Fix Photo Link (Before / After compare karva mate)
            </label>
            <input
              id={`after-${item._id}`}
              type="url"
              placeholder="https://... (fixed road/light photo link)"
              value={afterDraft}
              onChange={(e) => setAfterDraft(e.target.value)}
            />
            {afterError ? <p className="inline-warning">{afterError}</p> : null}

            {item.status !== "Resolved" ? (
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={markResolved}
                  onChange={(e) => setMarkResolved(e.target.checked)}
                />
                <span>Save karte vakhte status "Resolved" mark karo</span>
              </label>
            ) : null}

            <div className="after-editor-actions">
              <button type="submit" className="save-proof-btn" disabled={isBusy}>
                {isBusy ? "Saving..." : "Save Photo"}
              </button>
              {hasValidAfter ? (
                <button
                  type="button"
                  className="remove-proof-btn"
                  disabled={isBusy}
                  onClick={removeAfterPhoto}
                >
                  Remove
                </button>
              ) : null}
              <button
                type="button"
                className="cancel-proof-btn"
                onClick={() => {
                  setEditingAfter(false);
                  setAfterError("");
                }}
              >
                Cancel
              </button>
            </div>
          </form>
        ) : null}
      </div>
    </article>
  );
}