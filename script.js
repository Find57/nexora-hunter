/* ==========================================
   NEXORA HUNTER - GLOBAL INTELLIGENCE ENGINE
========================================== */


/* 1. HTML ELEMENTS */

const scanButton = document.getElementById("scanButton");
const scannerStatus = document.getElementById("scannerStatus");

const applyFilter = document.getElementById("applyFilter");
const minValue = document.getElementById("minValue");
const projectSector = document.getElementById("projectSector");
const filterStatus = document.getElementById("filterStatus");
const results = document.getElementById("opportunityResults");

const detailPanel = document.getElementById("projectDetailPanel");
const closeDetails = document.getElementById("closeProjectDetails");


/* 2. WORLD BANK API */

const WORLD_BANK_API =
  "https://search.worldbank.org/api/v2/procnotices";

const sectorSearches = [
  {
    id: "ai",
    label: "AI & MACHINE LEARNING",
    query: "artificial intelligence"
  },
  {
    id: "cyber",
    label: "CYBERSECURITY",
    query: "cybersecurity"
  },
  {
    id: "fintech",
    label: "FINTECH & FINANCIAL INTELLIGENCE",
    query: "financial technology"
  },
  {
    id: "enterprise",
    label: "ENTERPRISE SOFTWARE",
    query: "enterprise software"
  },
  {
    id: "cloud",
    label: "CLOUD & DATA INFRASTRUCTURE",
    query: "cloud infrastructure"
  },
  {
    id: "automation",
    label: "LARGE-SCALE AUTOMATION",
    query: "automation"
  },
  {
    id: "critical",
    label: "CRITICAL INFRASTRUCTURE",
    query: "critical infrastructure"
  }
];

let opportunities = [];
let isScanning = false;


/* 3. SAFE HTML TEXT */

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


/* 4. READ API RECORDS */

function getNoticeRecords(data) {
  if (!data || typeof data !== "object") {
    return [];
  }

  const records = data.procnotices || data.results || data.records || [];

  if (Array.isArray(records)) {
    return records.filter(function (item) {
      return item && typeof item === "object";
    });
  }

  if (typeof records === "object") {
    return Object.values(records).filter(function (item) {
      return item && typeof item === "object";
    });
  }

  return [];
}


/* 5. CHECK OPEN PROCUREMENT NOTICES */

function isOpenNotice(notice) {
  const type = String(notice.notice_type || "").toLowerCase();

  // Exclude completed contract awards.

  if (type.includes("contract award")) {
    return false;
  }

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

  if (!validType) {
    return false;
  }

  const deadlineValue =
    notice.submission_deadline_date ||
    notice.submission_deadline ||
    notice.deadline_date ||
    notice.deadline;

  if (!deadlineValue) {
    return false;
  }

  const deadline = new Date(deadlineValue);

  if (Number.isNaN(deadline.getTime())) {
    return false;
  }

  return deadline.getTime() > Date.now();
}


/* 6. NORMALIZE NOTICE DATA */

function normalizeNotice(notice, sector) {
  const id = String(
    notice.id ||
    notice.notice_id ||
    notice.bid_reference_no ||
    ""
  );

  if (!id) {
    return null;
  }

  const deadlineValue =
    notice.submission_deadline_date ||
    notice.submission_deadline ||
    notice.deadline_date ||
    notice.deadline;

  const deadline = new Date(deadlineValue);

  const title =
    notice.project_name ||
    notice.bid_description ||
    notice.title ||
    "Untitled Procurement Notice";

  const description =
    notice.bid_description ||
    notice.notice_text ||
    notice.description ||
    "No additional description was provided.";

  const country =
    notice.project_ctry_name ||
    notice.country_name ||
    notice.country ||
    "Country not specified";

  const sourceLink =
    "https://projects.worldbank.org/en/projects-operations/procurement-detail/" +
    encodeURIComponent(id);

  return {
    id: id,
    title: String(title),
    description: String(description),
    sector: sector.id,
    sectorLabel: sector.label,
    country: String(country),
    noticeType: String(notice.notice_type || "Procurement Notice"),
    deadline: deadline,
    contactName: String(notice.contact_name || "Not provided"),
    contactEmail: String(notice.contact_email || "Not provided"),
    reference: String(notice.bid_reference_no || "Not provided"),
    projectName: String(notice.project_name || "Not provided"),
    sourceLink: sourceLink,
    budget: null,
    source: "World Bank Procurement"
  };
}


/* 7. FETCH ONE SECTOR */

async function fetchSectorNotices(sector) {
  const url = new URL(WORLD_BANK_API);

  url.searchParams.set("format", "json");
  url.searchParams.set("rows", "30");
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
      signal: controller.signal,
      cache: "no-store"
    });

    if (!response.ok) {
      throw new Error("HTTP " + response.status);
    }

    const data = await response.json();

    const records = getNoticeRecords(data);

    return records
      .filter(isOpenNotice)
      .map(function (notice) {
        return normalizeNotice(notice, sector);
      })
      .filter(Boolean);

  } catch (error) {
    if (error.name === "AbortError") {
      throw new Error("Request timed out");
    }

    if (error instanceof TypeError) {
      throw new Error(
        "Network error or browser access blocked (possible CORS restriction)"
      );
    }

    throw error;

  } finally {
    clearTimeout(timeout);
  }
}


/* 8. FETCH ALL SECTORS */

async function fetchAllOpportunities() {
  const collected = [];
  const errors = [];

  const requests = sectorSearches.map(async function (sector) {
    if (scannerStatus) {
      scannerStatus.textContent =
        "SEARCHING: " + sector.label;
    }

    try {
      const records = await fetchSectorNotices(sector);

      return {
        sector: sector.label,
        records: records,
        error: null
      };

    } catch (error) {
      return {
        sector: sector.label,
        records: [],
        error: error.message || "Unknown error"
      };
    }
  });

  const responses = await Promise.all(requests);

  responses.forEach(function (response) {
    collected.push(...response.records);

    if (response.error) {
      errors.push({
        sector: response.sector,
        message: response.error
      });

      console.error(
        "Sector search failed:",
        response.sector,
        response.error
      );
    }
  });

  // Remove duplicate notice IDs.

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
    successfulSearches: responses.filter(function (item) {
      return !item.error;
    }).length,
    errors: errors
  };
}


/* 9. PROJECT DETAILS */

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
    budget.textContent = "Not Disclosed by Source";
  }

  if (sector) {
    sector.textContent = "SECTOR: " + project.sectorLabel;
  }

  const sourceElement = document.getElementById("detailSource");

  if (sourceElement) {
    sourceElement.href = project.sourceLink;
    sourceElement.style.display = "inline-block";
  }

  detailPanel.style.display = "block";

  detailPanel.scrollIntoView({
    behavior: "smooth",
    block: "center"
  });
}


/* 10. DISPLAY OPPORTUNITIES */

function displayOpportunities() {
  if (!results) return;

  const minimumBudget = minValue
    ? Number(minValue.value) || 0
    : 0;

  const selectedSector = projectSector
    ? projectSector.value
    : "all";

  const filtered = opportunities.filter(function (project) {
    const matchesSector =
      selectedSector === "all" ||
      project.sector === selectedSector;

    // Unknown budgets remain visible.
    // The source does not provide a verified amount.

    const matchesBudget =
      project.budget === null ||
      project.budget >= minimumBudget;

    return matchesSector && matchesBudget;
  });

  if (filterStatus) {
    let status =
      "WORLD BANK NOTICES | RESULTS: " +
      filtered.length +
      " | SECTOR: " +
      selectedSector.toUpperCase();

    if (minimumBudget > 0) {
      status += " | UNKNOWN BUDGETS INCLUDED";
    }

    filterStatus.textContent = status;
  }

  if (filtered.length === 0) {
    results.innerHTML = `
      <div class="empty-results">
        <h3>NO MATCHING OPEN NOTICES</h3>
        <p>
          No matching open notices were found.
          Try another sector or change your filters.
        </p>
      </div>
    `;

    return;
  }

  results.innerHTML = filtered.map(function (project) {
    const projectIndex = opportunities.indexOf(project);

    const deadlineText =
      project.deadline.toLocaleDateString();

    const shortDescription =
      project.description.length > 190
        ? project.description.substring(0, 190) + "..."
        : project.description;

    return `
      <div class="opportunity-card">

        <span>WORLD BANK PROCUREMENT NOTICE</span>

        <h3>${escapeHTML(project.title)}</h3>

        <p>${escapeHTML(shortDescription)}</p>

        <p>COUNTRY: ${escapeHTML(project.country)}</p>

        <p>SECTOR SEARCH: ${escapeHTML(project.sectorLabel)}</p>

        <p>DEADLINE: ${escapeHTML(deadlineText)}</p>

        <strong>Budget: Not Disclosed</strong>

        <a
          class="source-link"
          href="${escapeHTML(project.sourceLink)}"
          target="_blank"
          rel="noopener noreferrer">
          VIEW OFFICIAL NOTICE
        </a>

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


/* 11. SCANNER BUTTON */

if (scanButton && scannerStatus) {
  scanButton.addEventListener("click", async function () {
    if (isScanning) return;

    isScanning = true;

    scanButton.disabled = true;
    scanButton.textContent = "SCANNING...";

    scannerStatus.textContent =
      "CONNECTING TO WORLD BANK DATA...";

    if (results) {
      results.innerHTML = `
        <div class="empty-results">
          <h3>GLOBAL SEARCH IN PROGRESS</h3>
          <p>Searching seven technology categories...</p>
        </div>
      `;
    }

    try {
      const outcome = await fetchAllOpportunities();

      if (outcome.successfulSearches === 0) {
        scannerStatus.textContent =
          "CONNECTION FAILED";

        const firstError =
          outcome.errors.length > 0
            ? outcome.errors[0].message
            : "Unknown connection error";

        if (results) {
          results.innerHTML = `
            <div class="empty-results">
              <h3>DATA CONNECTION FAILED</h3>
              <p>${escapeHTML(firstError)}</p>
              <p>
                No demo records are being shown as real opportunities.
              </p>
            </div>
          `;
        }

      } else {
        displayOpportunities();

        scannerStatus.textContent =
          "SCAN COMPLETED | " +
          outcome.total +
          " OPEN NOTICES FOUND";

        if (outcome.errors.length > 0) {
          scannerStatus.textContent +=
            " | SOME SEARCHES FAILED";
        }

        if (outcome.total === 0 && results) {
          results.innerHTML = `
            <div class="empty-results">
              <h3>NO OPEN NOTICES FOUND</h3>
              <p>
                The API responded successfully, but no matching
                open notices were found in these searches.
              </p>
            </div>
          `;
        }
      }

    } catch (error) {
      console.error("NEXORA HUNTER:", error);

      scannerStatus.textContent =
        "SCAN FAILED | " + error.message;

    } finally {
      isScanning = false;

      scanButton.disabled = false;
      scanButton.textContent = "SCAN AGAIN";
    }
  });
}


/* 12. MODULE CARDS */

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


/* 13. PROJECT DETAILS BUTTON */

if (results) {
  results.addEventListener("click", function (event) {
    const target = event.target;

    if (!(target instanceof Element)) return;

    const button = target.closest(".view-details-btn");

    if (!button || !results.contains(button)) return;

    const projectIndex = Number(button.dataset.project);

    const project = opportunities[projectIndex];

    if (!project) return;

    openProjectDetails(project);
  });
}


/* 14. APPLY FILTER */

if (applyFilter) {
  applyFilter.addEventListener("click", function () {
    displayOpportunities();

    if (results) {
      results.scrollIntoView({
        behavior: "smooth",
        block: "start"
      });
    }
  });
}


/* 15. CLOSE DETAILS */

if (closeDetails && detailPanel) {
  closeDetails.addEventListener("click", function () {
    detailPanel.style.display = "none";
  });
}


/* 16. INITIALIZE */

if (results) {
  results.innerHTML = `
    <div class="empty-results">
      <h3>NEXORA HUNTER READY</h3>
      <p>
        Press INITIALIZE SCANNER to search World Bank notices.
      </p>
    </div>
  `;
}

if (scannerStatus) {
  scannerStatus.textContent =
    "INTELLIGENCE ENGINE READY | AWAITING SCAN";
}


/* ==========================================
   ENGINE INITIALIZED
========================================== */
