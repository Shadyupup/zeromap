const frame = document.getElementById("zmFrame");

function syncToFrame(lat, lng) {
  if (typeof lat !== "number" || typeof lng !== "number") return;
  frame.contentWindow?.postMessage({ type: "ZEROMAP_SYNC_COORDS", lat, lng }, "*");
}

chrome.runtime.sendMessage({ type: "GET_LATEST_COORDS" }, (coords) => {
  if (coords && coords.lat && coords.lng) {
    frame.src = `https://shadyupup.github.io/zeromap/?embed=sidepanel&lat=${coords.lat}&lng=${coords.lng}`;
  }
});

chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type === "SIDEPANEL_SYNC_COORDS") {
    syncToFrame(msg.lat, msg.lng);
  }
});
