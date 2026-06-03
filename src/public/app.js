const inputArea = document.getElementById("inputArea");
const outputArea = document.getElementById("outputArea");
const rootTagInput = document.getElementById("rootTagInput");
const jsonToXmlButton = document.getElementById("btnJsonToXml");
const xmlToJsonButton = document.getElementById("btnXmlToJson");
const copyButton = document.getElementById("btnCopy");
const statusBar = document.getElementById("statusBar");

const safeText = (text) => (typeof text === "string" ? text : "");
const setStatus = (message, type = "neutral") => {
  if (!statusBar) return;
  statusBar.textContent = safeText(message);
  statusBar.className = `status-text ${type}`;
};

const updateOutput = (value) => {
  if (!outputArea) return;
  outputArea.value = safeText(value);
};

const getRootQuery = () => {
  const rootTag = rootTagInput?.value.trim();
  if (!rootTag) return "";
  return `?rootTag=${encodeURIComponent(rootTag)}`;
};

const buildUrl = (path) => {
  const url = new URL(path, window.location.origin);
  const query = getRootQuery();
  return query ? `${url.pathname}${query}` : url.pathname;
};

const safeFetch = async (url, options) => {
  try {
    const response = await fetch(url, options);
    if (response.ok) return response;

    const contentType = response.headers.get("Content-Type") || "";
    const body = await (contentType.includes("application/json")
      ? response.json()
      : response.text());

    const errorMessage =
      body?.message || (typeof body === "string" ? body : response.statusText);
    throw new Error(errorMessage || `Server returned ${response.status}`);
  } catch (error) {
    throw new Error(error.message || "Network error occurred.");
  }
};

const fetchConversion = async (path, contentType) => {
  if (!inputArea) return;

  const payload = inputArea.value;
  if (!payload.trim()) {
    updateOutput("Error: Please paste JSON or XML before converting.");
    setStatus("Enter payload to convert.", "error");
    return;
  }

  updateOutput("Processing...");
  setStatus("Sending request…");

  try {
    const response = await safeFetch(buildUrl(path), {
      method: "POST",
      headers: { "Content-Type": contentType },
      body: payload,
    });

    const text = await response.text();
    updateOutput(text || "");
    setStatus("Conversion complete.", "success");
  } catch (error) {
    const message = safeText(error.message) || "Conversion failed.";
    updateOutput(`Error: ${message}`);
    setStatus(message, "error");
  }
};

const animateCopy = () => {
  if (!copyButton) return;
  copyButton.classList.add("copied");
  window.setTimeout(() => copyButton.classList.remove("copied"), 1400);
};

const bindEvents = () => {
  if (jsonToXmlButton) {
    jsonToXmlButton.addEventListener("click", (event) => {
      event.preventDefault();
      fetchConversion("/api/v1/convert/json-to-xml", "application/json");
    });
  }

  if (xmlToJsonButton) {
    xmlToJsonButton.addEventListener("click", (event) => {
      event.preventDefault();
      fetchConversion("/api/v1/convert/xml-to-json", "application/xml");
    });
  }

  if (copyButton) {
    copyButton.addEventListener("click", async (event) => {
      event.preventDefault();
      if (!outputArea?.value.trim()) {
        updateOutput("Error: Nothing to copy.");
        setStatus("Nothing to copy.", "error");
        return;
      }

      try {
        await navigator.clipboard.writeText(outputArea.value);
        animateCopy();
        setStatus("Copied to clipboard.", "success");
      } catch (error) {
        updateOutput(`Error: ${safeText(error.message) || "Copy failed."}`);
        setStatus("Copy failed.", "error");
      }
    });
  }
};

const init = () => {
  if (
    !inputArea ||
    !outputArea ||
    !jsonToXmlButton ||
    !xmlToJsonButton ||
    !copyButton ||
    !statusBar
  ) {
    console.error(
      "Frontend initialization failed: some required UI elements are missing.",
    );
    return;
  }

  bindEvents();
  setStatus("Ready");
};

init();
