// ==========================================
// NEXORA HUNTER - GLOBAL INTELLIGENCE ENGINE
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


// 2. WORLD BANK API CONFIGURATION

const WORLD_BANK_API =
  "https://search.worldbank.org/api/v2/procnotices";

const sectorSearches = [
  { id: "ai", label: "AI & MACHINE LEARNING", query: "artificial intelligence" },
  { id: "cyber", label: "CYBERSECURITY", query: "cybersecurity" },
  { id: "fintech", label: "FINTECH & FINANCIAL INTELLIGENCE", query: "financial technology" },
  { id: "enterprise", label: "ENTERPRISE SOFTWARE", query: "enterprise software" },
  { id: "cloud", label: "CLOUD & DATA INFRASTRUCTURE", query: "cloud infrastructure" },
  { id: "automation", label: "LARGE-SCALE AUTOMATION", query: "automation" },
  { id: "critical", label: "CRITICAL INFRASTRUCTURE", query: "critical infrastructure" }
];

let opportunities = [];
let isScanning = false;


// 3. SAFE TEXT DISPLAY

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, function (character) {
    const replacements = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    };

    return replacements[character];
  });
}


// 4. API RESPONSE HANDLING

function getNoticeRecords(data) {
  const records = data.procnotices || data.results || data.records || [];

  if (Array.isArray(records)) {
    return records;
  }

  if (records && typeof records === "object") {
    return Object.values(records).filter(function (item) {
      return item && typeof item === "object";
    });
  }

  return [];
}


// 5. OPEN PROCUREMENT NOTICE FILTER

function isOpenNotice(notice) {
  const type = String(notice.notice_type || "").toLowerCase();

  const allowedTypes = [
    "invitation for bids",
    "request for bids",
    "request for proposals",
    "request for expression of interest",
    "request for expressions of interest",
    "request for quotations"
  ];

  const validType = allowedTypes.some(function (allowed) {
    return type.includes(allowed);
  });

  if (!validType) return false;

  const deadlineValue =
    notice.submission_deadline_date ||
    notice.submission_deadline ||
    notice.deadline;

  if (!deadlineValue) return false;

  const deadline = new Date(deadlineValue);

  if (Number.isNaN(deadline.getTime())) return false;

  return deadline.getTime() > Date.now();
}


// 6. NORMALIZE WORLD BANK NOTICE

function normalizeNotice(notice, sector) {
  const title =
    notice.bid_description ||
    notice.project_name ||
    notice.title ||
    "Untitled Procurement Notice";

  const description =
    notice.notice_text ||
    notice.description ||
    notice.bid_description ||
    "No additional description was provided by the source.";

  const deadlineValue =
    notice.submission_deadline_date ||
    notice.submission_deadline ||
    notice.deadline;

  const deadline = new Date(deadlineValue);

  const country =
    notice.project_ctry_name ||
    notice.country_name ||
    notice.country ||
    "Country not specified";

  const contactName =
    notice.contact_name || "Not provided";

  const contactEmail =
    notice.contact_email || "Not provided";

  const sourceId =
    notice.id ||
    notice.notice_id ||
    notice.bid_reference_no ||
    title;

  const sourceLink =
    notice.notice_url ||
    notice.url ||
    notice.web_url ||
    "";

  return {
    id: String(sourceId),
    title: String(title),
    description: String(description),
    sector: sector.id,
    sectorLabel: sector.label,
    country: String(country),
    noticeType: String(notice.notice_type || "Procurement Notice"),
    deadline: deadline,
    contactName: String(contactName),
    contactEmail: String(contactEmail),
    reference: String(notice.bid_reference_no || "Not provided"),
    projectName: String(notice.project_name || "Not provided"),
    sourceLink: typeof sourceLink === "string" ? sourceLink : "",
    budget: null,
    source: "World Bank Procurement"
  };
}


// 7. FETCH ONE SECTOR

async function fetchSectorNotices(sector) {
  const url = new URL(WORLD_BANK_API);

  url.searchParams.set("format", "json");
  url.searchParams.set("rows", "20");
  url.searchParams.set("os", "0");
  url.searchParams.set("srt", "noticedate desc");
  url.searchParams.set("qterm", sector.query);

  const controller = new AbortController();
  const timeout = setTimeout(function () {
    controller.abort();
  }, 20000);

  try {
    const response = await fetch(url.toString(), {
      method: "GET",
      headers: {
        "Accept": "application/json"
      },
      signal: controller.signal
    });

    if (!response.ok) {
      throw new Error("World Bank API returned HTTP " + response.status);
    }

    const data = await response.json();

    return getNoticeRecords(data)
      .filter(isOpenNotice)
      .map(function (notice) {
        return normalizeNotice(notice, sector);
      });

  } finally {
    clearTimeout(timeout);
  }
}


// 8. FETCH ALL SECTORS

async function fetchAllOpportunities() {
  const collected = [];
  const errors = [];

  for (const sector of sectorSearches) {
    if (scannerStatus) {
      scannerStatus.textContent =
        "SEARCHING: " + sector.label + "...";
    }

    try {
      const records = await fetchSectorNotices(sector);
      collected.push(...records);

    } catch (error) {
      errors.push(sector.label);

      console.error(
        "Sector search failed:",
        sector.label,
        error
      );
    }
  }

  // Remove duplicate notices

  const uniqueNotices = new Map();

  collected.forEach(function (notice) {
    if (!uniqueNotices.has(notice.id)) {
      uniqueNotices.set(notice.id, notice);
    }
  });

  opportunities = Array.from(uniqueNotices.values());

  opportunities.sort(function (a, b) {
    return a.deadline - b.deadline;
  });

  return {
    total: opportunities.length,
    errors: errors
  };
}


// 9. PROJECT DETAILS ENGINE

function openProjectDetails(project) {
  if (!project || !detailPanel) return;

  const title = document.getElementById("detailTitle");
  const description = document.getElementById("detailDescription");
  const budget = document.getElementById("detailBudget");
  const sector = document.getElementById("detailSector");

  if (title) {
    title.textContent = project.title;
  }

  if (description) {
    description.textContent =
      project.description +
      "\n\nCOUNTRY: " + project.country +
      "\nNOTICE TYPE: " + project.noticeType +
      "\nDEADLINE: " + project.deadline.toLocaleString() +
      "\nREFERENCE: " + project.reference +
      "\nPROJECT: " + project.projectName +
      "\nCONTACT: " + project.contactName +
      "\nEMAIL: " + project.contactEmail +
      "\nSOURCE: " + project.source;
  }

  if (budget) {
    budget.textContent = "Budget Not Disclosed";
  }

  if (sector) {
    sector.textContent = "SECTOR: " + project.sectorLabel;
  }

  detailPanel.style.display = "block";

  detailPanel.scrollIntoView({
    behavior: "smooth",
    block: "center"
  });
}


// 10. DISPLAY OPPORTUNITIES

function displayOpportunities() {
  if (!results) return;

  const minimumBudget = minValue ? Number(minValue.value) : 0;
  const selectedSector = projectSector
    ? projectSector.value
    : "all";

  const filtered = opportunities.filter(function (project) {
    const matchesSector =
      selectedSector === "all" ||
      project.sector === selectedSector;

    // Unknown budgets cannot be verified against a minimum.
    const matchesBudget =
      minimumBudget <= 0 ||
      (project.budget !== null && project.budget >= minimumBudget);

    return matchesSector && matchesBudget;
  });

  if (filterStatus) {
    filterStatus.textContent =
      "WORLD BANK NOTICES | RESULTS: " +
      filtered.length +
      " | SECTOR: " +
      selectedSector.toUpperCase();
  }

  if (filtered.length === 0) {
    results.innerHTML = `
      <div class="empty-results">
        <h3>NO MATCHING OPEN NOTICES</h3>
        <p>
          No matching open procurement notices were found.
          Try another sector or lower the minimum budget filter.
        </p>
      </div>
    `;

    return;
  }

  results.innerHTML = filtered.map(function (project) {
    const projectIndex = opportunities.indexOf(project);

    const deadlineText = project.deadline.toLocaleDateString();

    const sourceLink = project.sourceLink
      ? `<p><a href="${escapeHTML(project.sourceLink)}" target="_blank" rel="noopener noreferrer">VIEW SOURCE NOTICE</a></p>`
      : "";

    return `
      <div class="opportunity-card">

        <span>WORLD BANK PROCUREMENT NOTICE</span>

        <h3>${escapeHTML(project.title)}</h3>

        <p>${escapeHTML(project.country)}</p>

        <p>${escapeHTML(project.sectorLabel)}</p>

        <p>Deadline: ${escapeHTML(deadlineText)}</p>

        <strong>Budget: Not Disclosed</strong>

        ${sourceLink}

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


// 11. GLOBAL SCANNER

if (scanButton && scannerStatus) {
  scanButton.addEventListener("click", async function () {
    if (isScanning) return;

    isScanning = true;
    scanButton.disabled = true;
    scanButton.textContent = "SCANNING...";

    scannerStatus.textContent =
      "INITIALIZING GLOBAL INTELLIGENCE ENGINE...";

    if (results) {
      results.innerHTML = `
        <div class="empty-results">
          <h3>SEARCHING GLOBAL PROCUREMENT DATA</h3>
          <p>Connecting to World Bank procurement records...</p>
        </div>
      `;
    }

    try {
      const outcome = await fetchAllOpportunities();

      displayOpportunities();

      if (outcome.errors.length === sectorSearches.length) {
        scannerStatus.textContent =
          "CONNECTION FAILED | CHECK NETWORK OR API ACCESS";

        if (results) {
          results.innerHTML = `
            <div class="empty-results">
              <h3>DATA CONNECTION FAILED</h3>
              <p>
                The browser could not retrieve World Bank records.
                This may be a network or cross-origin access issue.
                No demo projects are being shown as real results.
              </p>
            </div>
          `;
        }

      } else {
        scannerStatus.textContent =
          "SCAN COMPLETED | " +
          outcome.total +
          " OPEN NOTICES FOUND";

        if (outcome.errors.length > 0) {
          scannerStatus.textContent +=
            " | SOME SECTORS COULD NOT BE SEARCHED";
        }
      }

    } catch (error) {
      console.error("NEXORA HUNTER scan error:", error);

      scannerStatus.textContent =
        "SCAN FAILED | PLEASE TRY AGAIN";

      if (results) {
        results.innerHTML = `
          <div class="empty-results">
            <h3>UNABLE TO LOAD REAL OPPORTUNITIES</h3>
            <p>
              The data source could not be reached.
              Please check your internet connection and try again.
            </p>
          </div>
        `;
      }

    } finally {
      isScanning = false;
      scanButton.disabled = false;
      scanButton.textContent = "SCAN AGAIN";
    }
  });
}


// 12. INTELLIGENCE MODULES

const moduleCards = document.querySelectorAll(".module-card");

moduleCards.forEach(function (card) {
  card.addEventListener("click", function () {
    const heading = card.querySelector("h4");

    if (!heading) return;

    if (scannerStatus) {
      scannerStatus.textContent =
        "SELECTED MODULE: " +
        heading.textContent.toUpperCase();
    }

    document.querySelector(".scanner-panel")
      ?.scrollIntoView({ behavior: "smooth" });
  });
});


// 13. PROJECT DETAILS BUTTON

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


// 14. APPLY FILTER

if (applyFilter) {
  applyFilter.addEventListener("click", function () {
    displayOpportunities();

    results?.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
  });
}


// 15. CLOSE PROJECT DETAILS

if (closeDetails && detailPanel) {
  closeDetails.addEventListener("click", function () {
    detailPanel.style.display = "none";
  });
}


// 16. INITIALIZE ENGINE

if (results) {
  results.innerHTML = `
    <div class="empty-results">
      <h3>NEXORA HUNTER READY</h3>
      <p>
        Press SCAN to search real World Bank procurement notices.
      </p>
    </div>
  `;
}

if (scannerStatus) {
  scannerStatus.textContent =
    "INTELLIGENCE ENGINE READY | AWAITING SCAN";
}


// ==========================================
// NEXORA HUNTER ENGINE INITIALIZED
// ==========================================
