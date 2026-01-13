"use strict";
(() => {
  // ui.js
  var presets = [
    { id: "marker-black", name: "Marker Redaction" },
    { id: "pdf-bar", name: "PDF Black Bar" },
    { id: "label-negative", name: "Label Block (Negative)" }
  ];
  var patterns = {
    email: /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g,
    phone: /\+?[\d\s\-\(\)]{10,}/g,
    ssn: /\b\d{3}[-.]?\d{2}[-.]?\d{4}\b/g
  };
  var presetSelect = document.getElementById("presetSelect");
  var modeSelect = document.getElementById("modeSelect");
  var redactBtn = document.getElementById("redactBtn");
  var closeBtn = document.getElementById("closeBtn");
  var info = document.getElementById("info");
  var partialOptions = document.getElementById("partialOptions");
  var regexOptions = document.getElementById("regexOptions");
  var startPos = document.getElementById("startPos");
  var endPos = document.getElementById("endPos");
  presets.forEach((preset) => {
    const option = document.createElement("option");
    option.value = preset.id;
    option.textContent = preset.name;
    presetSelect.appendChild(option);
  });
  presetSelect.onchange = () => {
    parent.postMessage({ pluginMessage: { type: "set-preset", presetId: presetSelect.value } }, "*");
  };
  modeSelect.onchange = () => {
    const mode = modeSelect.value;
    if (mode === "partial") {
      partialOptions.style.display = "block";
      regexOptions.style.display = "none";
    } else if (mode === "regex") {
      partialOptions.style.display = "none";
      regexOptions.style.display = "block";
    } else {
      partialOptions.style.display = "none";
      regexOptions.style.display = "none";
    }
    parent.postMessage({ pluginMessage: { type: "set-mode", mode } }, "*");
  };
  redactBtn.onclick = () => {
    const mode = modeSelect.value;
    if (mode === "full") {
      parent.postMessage({ pluginMessage: { type: "redact" } }, "*");
    } else if (mode === "partial") {
      const start = parseInt(startPos.value) || 0;
      const end = parseInt(endPos.value) || 0;
      parent.postMessage({ pluginMessage: { type: "redact", start, end } }, "*");
    } else if (mode === "regex") {
      const selectedPatterns = [];
      if (document.getElementById("patternEmail").checked) {
        selectedPatterns.push(patterns.email.toString());
      }
      if (document.getElementById("patternPhone").checked) {
        selectedPatterns.push(patterns.phone.toString());
      }
      if (document.getElementById("patternSSN").checked) {
        selectedPatterns.push(patterns.ssn.toString());
      }
      parent.postMessage({ pluginMessage: { type: "redact", patterns: selectedPatterns } }, "*");
    }
  };
  closeBtn.onclick = () => {
    parent.postMessage({ pluginMessage: { type: "close-plugin" } }, "*");
  };
  redactBtn.disabled = true;
  figma.ui.onmessage = (msg) => {
    if (msg.type === "update-info") {
      info.textContent = msg.text;
      redactBtn.disabled = !msg.canRedact;
      const totalChars = msg.text.match(/\((\d+) characters/);
      if (totalChars) {
        const charCount = parseInt(totalChars[1]);
        endPos.value = charCount;
        endPos.max = charCount;
        startPos.max = charCount;
      }
    }
  };
})();
