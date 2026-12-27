// ==========================================
// NEXORA HUNTER - MAIN JAVASCRIPT ENGINE
// ==========================================


// 1. GLOBAL ELEMENTS

const scanButton = document.getElementById("scanButton");
const scannerStatus = document.getElementById("scannerStatus");

const applyFilter = document.getElementById("applyFilter");
const minValue = document.getElementById("minValue");
const projectSector = document.getElementById("projectSector");
const filterStatus = document.getElementById("filterStatus");
const results = document.getElementById("opportunityResults");

const detailPanel = document.getElementById("projectDetailPanel");
const closeDetails = document.getElementById("closeProjectDetails");


// 2. GLOBAL SCANNER

let isScanning = false;

if (scanButton && scannerStatus) {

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

}


// 3. INTELLIGENCE MODULES

const moduleCards = document.querySelectorAll(".module-card");

moduleCards.forEach(function (card) {

  card.addEventListener("click", function () {

    const heading = card.querySelector("h4");

    if (!heading) return;

    if (scannerStatus) {

      scannerStatus.textContent =
        "SELECTED MODULE: " + heading.textContent.toUpperCase();

    }

    document.querySelector(".scanner-panel")
      ?.scrollIntoView({ behavior: "smooth" });

  });

});


// 4. DEMO OPPORTUNITY DATABASE

const opportunities = [

  {
    title: "AI Business Intelligence Platform",
    sector: "ai",
    budget: 15000,
    description: "Enterprise AI analytics and predictive intelligence."
  },

  {
    title: "Enterprise Cybersecurity System",
    sector: "cyber",
    budget: 25000,
    description: "Security monitoring and threat detection platform."
  },

  {
    title: "Digital Payment Intelligence",
    sector: "fintech",
    budget: 12000,
    description: "Financial analytics and intelligent payment systems."
  },

  {
    title: "Cloud Infrastructure Integration",
    sector: "cloud",
    budget: 8000,
    description: "Scalable cloud infrastructure and data integration."
  },

  {
    title: "Enterprise Software Platform",
    sector: "enterprise",
    budget: 50000,
    description: "Custom enterprise management software."
  },

  {
    title: "Intelligent Workflow Automation",
    sector: "automation",
    budget: 5000,
    description: "Large-scale business process automation."
  }

];


// 5. PROJECT DETAILS ENGINE

function openProjectDetails(project) {

  if (!project || !detailPanel) return;

  document.getElementById("detailTitle").textContent =
    project.title;

  document.getElementById("detailDescription").textContent =
    project.description;

  document.getElementById("detailBudget").textContent =
    "$" + project.budget.toLocaleString("en-US");

  document.getElementById("detailSector").textContent =
    "SECTOR: " + project.sector.toUpperCase();

  detailPanel.style.display = "block";

  detailPanel.scrollIntoView({
    behavior: "smooth",
    block: "center"
  });

}


// 6. DISPLAY OPPORTUNITIES

function displayOpportunities() {

  if (!results || !minValue || !projectSector) return;

  const budget = Number(minValue.value);
  const sector = projectSector.value;

  const filtered = opportunities.filter(function (project) {

    return project.budget >= budget &&
      (sector === "all" || project.sector === sector);

  });

  const sectorNames = {

    all: "ALL ADVANCED SECTORS",
    ai: "AI & MACHINE LEARNING",
    cyber: "CYBERSECURITY",
    fintech: "FINTECH",
    enterprise: "ENTERPRISE SOFTWARE",
    cloud: "CLOUD INFRASTRUCTURE",
    automation: "ADVANCED AUTOMATION"

  };

  if (filterStatus) {

    filterStatus.textContent =
      "FILTER APPLIED | MINIMUM: $" +
      budget.toLocaleString("en-US") +
      " | SECTOR: " + (sectorNames[sector] || sector);

  }

  if (filtered.length === 0) {

    results.innerHTML = `
      <div class="empty-results">
        <h3>NO MATCHING PROJECTS</h3>
        <p>Try changing your filters.</p>
      </div>
    `;

    return;

  }

  results.innerHTML = filtered.map(function (project) {

    const projectIndex = opportunities.indexOf(project);

    return `
      <div class="opportunity-card">

        <span>DEMO OPPORTUNITY</span>

        <h3>${project.title}</h3>

        <p>${project.description}</p>

        <strong>
          Budget: $${project.budget.toLocaleString("en-US")}
        </strong>

        <button
          type="button"
          class="view-details-btn"
          data-project="${projectIndex}">
          VIEW PROJECT DETAILS
        </button>

      </div>
    `;

  }).join("");

}


// 7. PERMANENT PROJECT CLICK ENGINE

if (results) {

  results.addEventListener("click", function (event) {

    const button = event.target.closest(".view-details-btn");

    if (!button || !results.contains(button)) return;

    const projectIndex = Number(button.dataset.project);

    const project = opportunities[projectIndex];

    if (!project) return;

    openProjectDetails(project);

  });

}


// 8. APPLY FILTER

if (applyFilter) {

  applyFilter.addEventListener("click", function () {

    displayOpportunities();

    results.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });

  });

}


// 9. CLOSE PROJECT DETAILS

if (closeDetails && detailPanel) {

  closeDetails.addEventListener("click", function () {

    detailPanel.style.display = "none";

  });

}


// 10. INITIALIZE DATABASE

displayOpportunities();


// ==========================================
// NEXORA HUNTER ENGINE INITIALIZED
// ==========================================
