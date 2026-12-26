import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

const DEFAULT_CENTER = [21.5222, 70.4579];
const DEFAULT_ZOOM = 13;

export function getValidCoords(item) {
  if (
    item?.latitude === null ||
    item?.latitude === undefined ||
    item?.latitude === "" ||
    item?.longitude === null ||
    item?.longitude === undefined ||
    item?.longitude === ""
  ) {
    return null;
  }

  const lat = Number(item.latitude);
  const lng = Number(item.longitude);

  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    return null;
  }

  return [lat, lng];
}

function getStatusKey(status) {
  if (status === "In Progress") return "in-progress";
  if (status === "Resolved") return "resolved";
  return "pending";
}

function createStatusIcon(status) {
  const statusKey = getStatusKey(status);
  return L.divIcon({
    className: "custom-pin-wrapper",
    html: `<div class="pin-dot pin-${statusKey}"></div>`,
    iconSize: [20, 20],
    iconAnchor: [10, 10],
    popupAnchor: [0, -10]
  });
}

function createPickedIcon() {
  return L.divIcon({
    className: "custom-pin-wrapper",
    html: `<div class="pin-dot pin-picked"></div>`,
    iconSize: [22, 22],
    iconAnchor: [11, 11],
    popupAnchor: [0, -11]
  });
}

function buildPopupElement(item) {
  const wrap = document.createElement("div");
  wrap.className = "map-popup";

  const titleEl = document.createElement("strong");
  titleEl.className = "map-popup-title";
  titleEl.textContent = item.title || "Untitled Issue";
  wrap.appendChild(titleEl);

  const metaEl = document.createElement("div");
  metaEl.className = "map-popup-meta";
  metaEl.textContent = `${item.category || "Other"} • ${item.severity || "Medium"} • ${item.status || "Pending"}`;
  wrap.appendChild(metaEl);

  const locEl = document.createElement("div");
  locEl.className = "map-popup-loc";
  locEl.textContent = `${item.location || ""}${item.ward ? " (" + item.ward + ")" : ""}`;
  wrap.appendChild(locEl);

  const votesEl = document.createElement("div");
  votesEl.className = "map-popup-votes";
  votesEl.textContent = `Upvotes: ${item.upvotes || 0}`;
  wrap.appendChild(votesEl);

  return wrap;
}

export default function ComplaintMap({
  complaints,
  selectedLat,
  selectedLng,
  onMapClick,
  focusTarget,
  fitSignal
}) {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markersLayerRef = useRef(null);
  const pickedMarkerRef = useRef(null);
  const markerMapRef = useRef(new Map());
  const onMapClickRef = useRef(onMapClick);
  const complaintsRef = useRef(complaints);
  const hasFittedRef = useRef(false);

  onMapClickRef.current = onMapClick;
  complaintsRef.current = complaints;

  function fitToAllPins(map, items) {
    const coordsList = items
      .map((item) => getValidCoords(item))
      .filter((coords) => coords !== null);

    if (coordsList.length === 0) {
      map.setView(DEFAULT_CENTER, DEFAULT_ZOOM);
      return;
    }

    if (coordsList.length === 1) {
      map.setView(coordsList[0], 14);
      return;
    }

    const bounds = L.latLngBounds(coordsList);
    map.fitBounds(bounds, { padding: [45, 45], maxZoom: 15 });
  }

  // 1. Initialize Leaflet map + auto resize handling
  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container || mapInstanceRef.current) return;

    const map = L.map(container, {
      center: DEFAULT_CENTER,
      zoom: DEFAULT_ZOOM,
      scrollWheelZoom: true
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "© OpenStreetMap contributors"
    }).addTo(map);

    const markersLayer = L.layerGroup().addTo(map);

    map.on("click", (e) => {
      if (onMapClickRef.current) {
        onMapClickRef.current(
          Number(e.latlng.lat.toFixed(6)),
          Number(e.latlng.lng.toFixed(6))
        );
      }
    });

    mapInstanceRef.current = map;
    markersLayerRef.current = markersLayer;

    const refreshMapSize = () => {
      map.invalidateSize({ pan: false });
    };

    const resizeTimer1 = setTimeout(refreshMapSize, 150);
    const resizeTimer2 = setTimeout(refreshMapSize, 500);
    window.addEventListener("resize", refreshMapSize);

    let resizeObserver = null;
    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(() => {
        refreshMapSize();
      });
      resizeObserver.observe(container);
    }

    return () => {
      clearTimeout(resizeTimer1);
      clearTimeout(resizeTimer2);
      window.removeEventListener("resize", refreshMapSize);
      if (resizeObserver) {
        resizeObserver.disconnect();
      }
      map.remove();
      mapInstanceRef.current = null;
      markersLayerRef.current = null;
      pickedMarkerRef.current = null;
      markerMapRef.current.clear();
      hasFittedRef.current = false;
    };
  }, []);

  // 2. Render complaint pins whenever complaints/filter change
  useEffect(() => {
    const map = mapInstanceRef.current;
    const markersLayer = markersLayerRef.current;
    if (!map || !markersLayer) return;

    markersLayer.clearLayers();
    markerMapRef.current.clear();

    let validPinCount = 0;

    complaints.forEach((item) => {
      const coords = getValidCoords(item);
      if (!coords) return;

      validPinCount += 1;
      const marker = L.marker(coords, {
        icon: createStatusIcon(item.status)
      }).addTo(markersLayer);

      marker.bindPopup(buildPopupElement(item));
      markerMapRef.current.set(item._id, marker);
    });

    if (!hasFittedRef.current && validPinCount > 0) {
      map.invalidateSize({ pan: false });
      fitToAllPins(map, complaints);
      hasFittedRef.current = true;
    }
  }, [complaints]);

  // 3. Render purple pin when user picks a location from map or GPS
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    const coords = getValidCoords({
      latitude: selectedLat,
      longitude: selectedLng
    });

    if (!coords) {
      if (pickedMarkerRef.current) {
        map.removeLayer(pickedMarkerRef.current);
        pickedMarkerRef.current = null;
      }
      return;
    }

    if (pickedMarkerRef.current) {
      pickedMarkerRef.current.setLatLng(coords);
    } else {
      pickedMarkerRef.current = L.marker(coords, {
        icon: createPickedIcon(),
        zIndexOffset: 500
      }).addTo(map);
      pickedMarkerRef.current.bindPopup("New complaint location (form ma set thai gayu)");
    }
  }, [selectedLat, selectedLng]);

  // 4. Focus specific complaint marker when "Map par juo" is clicked
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !focusTarget) return;

    map.invalidateSize({ pan: false });
    map.flyTo([focusTarget.lat, focusTarget.lng], 15, { duration: 0.7 });

    const targetMarker = markerMapRef.current.get(focusTarget.id);
    if (targetMarker) {
      setTimeout(() => {
        targetMarker.openPopup();
      }, 350);
    }
  }, [focusTarget]);

  // 5. Re-fit all visible pins on button click
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !fitSignal) return;
    map.invalidateSize({ pan: false });
    fitToAllPins(map, complaintsRef.current);
  }, [fitSignal]);

  return <div ref={mapContainerRef} className="leaflet-map-box" />;
}