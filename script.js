
const scanButton = document.getElementById("scanButton");
const scannerStatus = document.getElementById("scannerStatus");

let isScanning = false;

scanButton.addEventListener("click", function () {

  if (isScanning) return;

  isScanning = true;
  scanButton.disabled = true;
  scanButton.textContent = "SCANNING...";

  const messages = [
    "INITIALIZING INTELLIGENCE ENGINE...",
    "CONNECTING GLOBAL NETWORK...",
    "ANALYZING TECHNOLOGY SECTORS...",
    "SEARCHING AI OPPORTUNITIES...",
    "ANALYZING CYBERSECURITY SECTOR...",
    "EVALUATING ENTERPRISE TECHNOLOGY...",
    "SCAN PROTOTYPE COMPLETED"
  ];

  let index = 0;

  scannerStatus.textContent = messages[index];

  const scanInterval = setInterval(function () {

    index++;

    if (index < messages.length) {
      scannerStatus.textContent = messages[index];
    } else {
      clearInterval(scanInterval);

      scanButton.textContent = "SCAN AGAIN";
      scanButton.disabled = false;
      isScanning = false;
    }

  }, 1200);

});

// Module interaction

const moduleCards = document.querySelectorAll(".module-card");

moduleCards.forEach(function (card) {

  card.addEventListener("click", function () {

    const title = card.querySelector("h4").textContent;

    scannerStatus.textContent =
      "SELECTED MODULE: " + title.toUpperCase();

    document.querySelector(".scanner-panel")
      .scrollIntoView({ behavior: "smooth" });

  });

});
// NEXORA HUNTER - PROJECT FILTER ENGINE

const applyFilter = document.getElementById("applyFilter");
const minValue = document.getElementById("minValue");
const projectSector = document.getElementById("projectSector");
const filterStatus = document.getElementById("filterStatus");

applyFilter.addEventListener("click", function () {

  const budget = Number(minValue.value);
  const sector = projectSector.value;

  const sectorNames = {
    all: "ALL ADVANCED SECTORS",
    ai: "AI & MACHINE LEARNING",
    cyber: "CYBERSECURITY",
    fintech: "FINTECH",
    enterprise: "ENTERPRISE SOFTWARE",
    cloud: "CLOUD INFRASTRUCTURE",
    automation: "ADVANCED AUTOMATION"
  };

  filterStatus.textContent =
    "FILTER APPLIED | MINIMUM: $" +
    budget.toLocaleString("en-US") +
    " | SECTOR: " + sectorNames[sector];

  filterStatus.scrollIntoView({
    behavior: "smooth",
    block: "center"
  });

});
