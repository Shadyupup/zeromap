const frame = document.getElementById("zmFrame");

function syncToFrame(lat, lng) {
  if (typeof lat !== "number" || typeof lng !== "number") return;
  frame.contentWindow?.postMessage({ type: "ZEROMAP_SYNC_COORDS", lat, lng }, "*");
}

chrome.runtime.sendMessage({ type: "GET_LATEST_COORDS" }, (coords) => {
  if (coords && coords.lat && coords.lng) {
    frame.src = `http://127.0.0.1:8787/?embed=sidepanel&lat=${coords.lat}&lng=${coords.lng}`;
  }
});

chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type === "SIDEPANEL_SYNC_COORDS") {
    syncToFrame(msg.lat, msg.lng);
  }
});
