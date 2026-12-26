import { useEffect, useState } from "react";

function App() {
  const [status, setStatus] = useState("checking");
  const [message, setMessage] = useState("Connecting to backend server...");

  async function checkBackend() {
    setStatus("checking");
    setMessage("Connecting to backend server...");

    try {
      const response = await fetch("http://localhost:5000/");
      const data = await response.json();

      if (data.success) {
        setStatus("online");
        setMessage(data.message);
      } else {
        setStatus("offline");
        setMessage("Backend responded, but something went wrong.");
      }
    } catch (error) {
      console.error(error);
      setStatus("offline");
      setMessage("Cannot reach backend. Check that Terminal 1 (node server.js) is running!");
    }
  }

  useEffect(() => {
    checkBackend();
  }, []);

  return (
    <div className="page">
      <div className="hero-card">
        <span className="tag">Day 1 Milestone Complete</span>
        <h1>FixMyCity 3D</h1>
        <p className="subtitle">
          Smart Civic Issue Reporter & 3D Digital-Twin City Map
        </p>

        <div className={"status-box " + status}>
          <p className="status-label">
            {status === "online"
              ? "BACKEND STATUS: CONNECTED"
              : status === "offline"
              ? "BACKEND STATUS: OFFLINE"
              : "BACKEND STATUS: CHECKING..."}
          </p>
          <p className="status-message">{message}</p>
        </div>

        <button className="check-btn" onClick={checkBackend}>
          Re-Check Live Server
        </button>

        <div className="info-row">
          <div className="info-box">
            <strong>Frontend</strong>
            <span>localhost:5173</span>
          </div>
          <div className="info-box">
            <strong>Backend</strong>
            <span>localhost:5000</span>
          </div>
          <div className="info-box">
            <strong>Next Step</strong>
            <span>MongoDB + 3D Map</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default App;