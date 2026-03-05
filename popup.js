document.addEventListener("DOMContentLoaded", () => {
  const results = document.getElementById("results");

  chrome.tabs.query({ active: true, currentWindow: true }, tabs => {
    const tabId = tabs[0].id;

    // inject content.js dynamically
    chrome.scripting.executeScript({
      target: { tabId },
      files: ["content.js"]
    }, () => {
      // request scan after injection
      chrome.tabs.sendMessage(tabId, { action: "scan" });
    });
  });

  // receive scan results
  chrome.runtime.onMessage.addListener(msg => {
    if (msg.action === "scanResults") renderResults(msg.barcodes);
  });

  function renderResults(barcodes) {
    results.innerHTML = "";
    if (!barcodes || barcodes.length === 0) {
      results.textContent = "No barcodes found.";
      return;
    }

    barcodes.forEach((item, i) => {
      const valid = isValidGS1(item.code); // check barcode
      const div = document.createElement("div");
      div.className = "barcode-item";
      div.style.marginBottom = "6px";
      div.style.display = "flex";
      div.style.alignItems = "center";
      div.style.gap = "5px";

      // barcode text with color depending on validity
      const codeSpan = document.createElement("span");
      codeSpan.className = "code-text";
      codeSpan.textContent = item.code;
      codeSpan.style.color = valid ? "green" : "red";
      div.appendChild(codeSpan);

      // Copy barcode icon
      const copyBtn = document.createElement("a");
      copyBtn.className = "icon copy";
      copyBtn.dataset.code = item.code;
      copyBtn.title = "Copy barcode";
      copyBtn.textContent = "📋";
      div.appendChild(copyBtn);

      // Google search icon
      const google = document.createElement("a");
      google.className = "icon google";
      google.dataset.code = item.code;
      google.title = "Google search";
      google.textContent = "🔍";
      div.appendChild(google);

      // Amazon search icon
      const amazon = document.createElement("a");
      amazon.className = "icon amazon";
      amazon.dataset.code = item.code;
      amazon.title = "Amazon.es search";
      amazon.textContent = "🛒";
      div.appendChild(amazon);

      // Show parent/modal icon
      const parentBtn = document.createElement("a");
      parentBtn.className = "icon parent";
      parentBtn.dataset.index = i;
      parentBtn.title = "Show parent modal";
      parentBtn.textContent = "👁️";
      div.appendChild(parentBtn);

      results.appendChild(div);
    });
  }

  // handle clicks on icons
  results.addEventListener("click", e => {
    const t = e.target;
    if (t.classList.contains("copy")) {
      navigator.clipboard.writeText(t.dataset.code)
        .then(() => alert(`Barcode ${t.dataset.code} copied!`))
        .catch(err => alert("Copy failed: " + err));
    }
    if (t.classList.contains("google")) {
      chrome.tabs.create({ url: `https://www.google.com/search?q=${t.dataset.code}` });
    }
    if (t.classList.contains("amazon")) {
      chrome.tabs.create({ url: `https://www.amazon.es/s?k=${t.dataset.code}` });
    }
    if (t.classList.contains("parent")) {
      const index = t.dataset.index;
      chrome.tabs.query({ active: true, currentWindow: true }, tabs => {
        chrome.tabs.sendMessage(tabs[0].id, { action: "showModal", index });
      });
    }
  });
});

// GS1/EAN check digit validator
function isValidGS1(code) {
  if (!/^\d{8,14}$/.test(code)) return false;

  const digits = code.split('').map(Number);
  const checkDigit = digits.pop(); // last digit

  // weights are applied from the **rightmost digit** (excluding check digit)
  let sum = 0;
  for (let i = digits.length - 1, pos = 0; i >= 0; i--, pos++) {
    const weight = pos % 2 === 0 ? 3 : 1;
    sum += digits[i] * weight;
  }

  const calculated = (10 - (sum % 10)) % 10;
  return calculated === checkDigit;
}
