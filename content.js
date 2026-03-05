// content.js
window.barcodes = [];

function scanPage() {
  window.barcodes.length = 0;
  const seen = new Set();

  const innerRegex = /\b\d{11,14}\b/g; // simpler, matches only 11-14 digit numbers
  const outerRegex = /(?:\s|:|"|'|\\\"|\\'|<|>)(\d{11,14})(?=\s|:|"|'|\\\"|\\'|<|>)/g;

  // Traverse all elements
  const elements = document.querySelectorAll("*");
  elements.forEach(el => {
    // 1. Scan text nodes
    el.childNodes.forEach((child, i) => {
      if (child.nodeType === Node.TEXT_NODE) {
        let match;
        while ((match = innerRegex.exec(child.nodeValue)) !== null) {
          const code = match[0];
          if (!seen.has(code)) {
            window.barcodes.push({
              code,
              node: el,
              textNode: child // direct text node containing barcode
            });
            seen.add(code);
          }
        }
      }
    });

    // 2. Scan attributes
    for (let attr of el.attributes) {
      let match;
      while ((match = innerRegex.exec(attr.value)) !== null) {
        const code = match[0];
        if (!seen.has(code)) {
          window.barcodes.push({
            code,
            node: el,
            attributeName: attr.name // which attribute contains the barcode
          });
          seen.add(code);
        }
      }
    }
  });

  // Send results to popup
  chrome.runtime.sendMessage({ action: "scanResults", barcodes: window.barcodes });
}

function showModal(index) {
  const item = window.barcodes[index];
  if (!item) return;

  const node = item.node;
  if (!node) {
    if (!window._barcodeModalAlertShown) {
      alert("Barcode element not found.");
      window._barcodeModalAlertShown = true;
      setTimeout(() => { window._barcodeModalAlertShown = false; }, 1000);
    }
    return;
  }

  // Remove old modal
  const oldModal = document.getElementById("barcode-modal");
  if (oldModal) oldModal.remove();

  const modal = document.createElement("div");
  modal.id = "barcode-modal";
  modal.style.cssText = `
    position: fixed;
    top: 50%; left: 50%;
    transform: translate(-50%, -50%);
    width: 80%;
    max-width: 800px;
    max-height: 70%;
    overflow: auto;
    background: #fff;
    border: 2px solid #333;
    border-radius: 10px;
    z-index: 999999;
    padding: 20px;
    box-shadow: 0 0 30px rgba(0,0,0,0.6);
    font-family: monospace;
    font-size: 14px;
  `;

  // Buttons
  const btnContainer = document.createElement("div");
  btnContainer.style.cssText = "display:flex; justify-content:flex-end; gap:10px; margin-bottom:10px;";

  const closeBtn = document.createElement("button");
  closeBtn.textContent = "Close ✖";
  closeBtn.style.cssText = "cursor:pointer; font-size:14px;";
  closeBtn.onclick = () => modal.remove();
  btnContainer.appendChild(closeBtn);

  const copyBtn = document.createElement("button");
  copyBtn.textContent = "Copy HTML 📋";
  copyBtn.style.cssText = "cursor:pointer; font-size:14px;";
  copyBtn.onclick = () => {
    let htmlToCopy = node.outerHTML;
    navigator.clipboard.writeText(htmlToCopy)
      .then(() => alert("Element HTML copied!"))
      .catch(err => alert("Copy failed: " + err));
  };
  btnContainer.appendChild(copyBtn);

  modal.appendChild(btnContainer);

  // Header
  const header = document.createElement("h3");
  header.textContent = `Element containing barcode ${item.code}`;
  header.style.marginBottom = "10px";
  modal.appendChild(header);

  // Escape HTML
  function escapeHTML(str) {
    return str.replace(/&/g, "&amp;")
              .replace(/</g, "&lt;")
              .replace(/>/g, "&gt;");
  }

  let html = escapeHTML(node.outerHTML);
  html = html.replace(item.code, `<mark style="background-color: yellow;">${item.code}</mark>`);
  const pre = document.createElement("pre");
  pre.style.whiteSpace = "pre-wrap";
  pre.innerHTML = html;
  modal.appendChild(pre);

  document.body.appendChild(modal);
}

// Listen for messages from popup.js
chrome.runtime.onMessage.addListener((msg) => {
  if (msg.action === "scan") scanPage();
  else if (msg.action === "showModal") showModal(msg.index);
});
