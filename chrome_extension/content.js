// Injects a subtle floating ZeroMap pill onto Google Maps web & watches @lat,lng viewport changes
(function () {
  if (document.getElementById("zeromap-gmaps-pill")) return;

  const pill = document.createElement("button");
  pill.id = "zeromap-gmaps-pill";
  pill.textContent = "$0 查此处免费点位";
  Object.assign(pill.style, {
    position: "fixed",
    top: "68px",
    right: "18px",
    zIndex: "999999",
    background: "linear-gradient(135deg, #163A2E 0%, #10B981 100%)",
    color: "#ffffff",
    border: "none",
    borderRadius: "999px",
    padding: "9px 15px",
    fontSize: "13px",
    fontWeight: "700",
    fontFamily: "Inter, -apple-system, sans-serif",
    boxShadow: "0 8px 24px rgba(22,58,46,0.28)",
    cursor: "pointer",
  });
  pill.addEventListener("click", () => {
    sendCurrentCoords();
    chrome.runtime.sendMessage({ type: "OPEN_ZEROMAP_SIDEPANEL" });
  });
  document.body.appendChild(pill);

  let lastKey = "";
  function sendCurrentCoords() {
    const m = window.location.href.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
    if (!m) return;
    const lat = Number(m[1]);
    const lng = Number(m[2]);
    const key = `${lat.toFixed(3)},${lng.toFixed(3)}`;
    if (key === lastKey) return;
    lastKey = key;
    chrome.runtime.sendMessage({ type: "GMAPS_COORDS_UPDATE", lat, lng }).catch(() => {});
  }

  // Watch Google Maps SPA URL mutations
  setInterval(sendCurrentCoords, 1500);
  sendCurrentCoords();
})();
