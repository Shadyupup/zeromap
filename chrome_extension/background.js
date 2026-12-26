// Chrome Manifest V3 Background Service Worker for ZeroMap Google Maps Overlay
chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});

let latestCoords = null;

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === "GMAPS_COORDS_UPDATE") {
    latestCoords = { lat: msg.lat, lng: msg.lng };
    chrome.runtime.sendMessage({ type: "SIDEPANEL_SYNC_COORDS", ...latestCoords }).catch(() => {});
  } else if (msg.type === "OPEN_ZEROMAP_SIDEPANEL" && sender.tab) {
    chrome.sidePanel.open({ tabId: sender.tab.id }).catch(() => {});
  } else if (msg.type === "GET_LATEST_COORDS") {
    sendResponse(latestCoords);
  }
});
