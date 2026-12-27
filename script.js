const scanButton = document.getElementById("scanButton");
const scannerStatus = document.getElementById("scannerStatus");
const applyFilter = document.getElementById("applyFilter");
const minValue = document.getElementById("minValue");
const projectSector = document.getElementById("projectSector");
const filterStatus = document.getElementById("filterStatus");
const opportunityResults = document.getElementById("opportunityResults");

const projectDetailPanel = document.getElementById("projectDetailPanel");
const closeProjectDetails = document.getElementById("closeProjectDetails");

const detailTitle = document.getElementById("detailTitle");
const detailDescription = document.getElementById("detailDescription");
const detailBudget = document.getElementById("detailBudget");
const detailSector = document.getElementById("detailSector");
const detailSource = document.getElementById("detailSource");

const API_URL = "https://nexora-hunter-api.awaiskh714.workers.dev/";

const sectors = [
  { id: "ai", label: "AI & Machine Learning" },
  { id: "cyber", label: "Cybersecurity" },
  { id: "fintech", label: "Fintech" },
  { id: "enterprise", label: "Enterprise Software" },
  { id: "cloud", label: "Cloud & Data Infrastructure" },
  { id: "automation", label: "Large-Scale Automation" },
  { id: "critical", label: "Critical Infrastructure" }
];

let allOpportunities = [];

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => {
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

function getNoticeRecords(data) {
  const records =
    data?.procnotices ||
    data?.results ||
    data?.records ||
    [];

  if (Array.isArray(records)) return records;

  if (records && typeof records === "object") {
    return Object.values(records);
  }

  return [];
}

function getField(record, names) {
  for (const name of names) {
    const value = record?.[name];

    if (value !== undefined && value !== null && value !== "") {
      return value;
    }
  }

  return "";
}

function parseDeadline(value) {
  if (!value) return null;

  const parsed = new Date(value);

  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function isOpenNotice(record) {
  const noticeType = String(
    getField(record, ["notice_type", "noticeType", "type"])
  ).toLowerCase();

  const excludedTypes = [
    "contract award",
    "contract awards",
    "award notice",
    "general procurement notice"
  ];

  if (excludedTypes.some(type => noticeType.includes(type))) {
    return false;
  }

  const deadline = parseDeadline(
    getField(record, [
      "submission_deadline_date",
      "deadline_date",
      "submission_deadline",
      "deadline"
    ])
  );

  if (deadline && deadline.getTime() < Date.now()) {
    return false;
  }

  return true;
}

function getOfficialSource(record) {
  const directLink = getField(record, [
    "url",
    "notice_url",
    "procurement_url",
    "link"
  ]);

  if (
    typeof directLink === "string" &&
    /^https:\/\/(projects\.worldbank\.org|www\.worldbank\.org)\//i.test(directLink)
  ) {
    return directLink;
  }

  const id = getField(record, [
    "id",
    "notice_id",
    "procurement_id"
  ]);

  if (!id) return "";

  return (
    "https://projects.worldbank.org/en/projects-operations/procurement-detail/" +
    encodeURIComponent(String(id))
  );
}

// NORMALIZE PROCUREMENT DATA

function normalizeNotice(record, sector) {
  const title = getField(record, [
    "bid_description",
    "project_name",
    "notice_title",
    "title",
    "bid_reference_no"
  ]);

  const description = getField(record, [
    "bid_description",
    "description",
    "project_name"
  ]);

  const id = getField(record, [
    "id",
    "notice_id",
    "procurement_id",
    "bid_reference_no"
  ]);

  const country = getField(record, [
    "project_ctry_name",
    "country",
    "borrower_country",
    "project_country"
  ]);

  const deadline = getField(record, [
    "submission_deadline_date",
    "deadline_date",
    "submission_deadline",
    "deadline"
  ]);

  const noticeType = getField(record, [
    "notice_type",
    "noticeType",
    "type"
  ]);

  const projectName = getField(record, ["project_name"]);

  const reference = getField(record, [
    "bid_reference_no",
    "reference_no",
    "procurement_reference"
  ]);

  const companyName = getField(record, [
    "borrower_name",
    "project_implementing_agency",
    "implementing_agency",
    "procurement_entity",
    "organization_name",
    "org_name",
    "borrower",
    "client_name"
  ]);

  const companyWebsite = getField(record, [
    "organization_website",
    "borrower_website",
    "company_website",
    "website",
    "web_site"
  ]);

  const contactName = getField(record, [
    "contact_name",
    "procurement_contact_name"
  ]);

  const contactEmail = getField(record, [
    "contact_email",
    "procurement_contact_email"
  ]);

  const rawBudget = getField(record, [
    "estimated_value",
    "contract_value",
    "budget",
    "estimated_cost"
  ]);

  const budgetText = String(rawBudget).replace(/,/g, "");
  const budgetMatch = budgetText.match(/[0-9]+(?:\.[0-9]+)?/);
  const numericBudget = budgetMatch ? Number(budgetMatch[0]) : null;

  const website = String(companyWebsite || "").trim();

  const validWebsite = /^https?:\/\/[^\s]+$/i.test(website)
    ? website
    : "";

  return {
    id: String(id || ""),
    title: String(title || "Untitled Procurement Notice"),
    description: String(description || "No additional description published."),
    sector: sector.label,
    sectorId: sector.id,
    country: String(country || "Not specified"),
    deadline: String(deadline || "Not disclosed"),
    noticeType: String(noticeType || "Not specified"),
    projectName: String(projectName || "Not specified"),
    reference: String(reference || "Not disclosed"),

    companyName: String(companyName || "Not disclosed"),
    companyWebsite: validWebsite,

    contactName: String(contactName || "Not disclosed"),
    contactEmail: String(contactEmail || "Not disclosed"),

    budget:
      numericBudget !== null && Number.isFinite(numericBudget)
        ? numericBudget
        : null,

    sourceLink: getOfficialSource(record)
  };
}

// OPPORTUNITY SCORING ENGINE
// Transparent rule-based estimate, not AI.

function calculateOpportunityScore(project) {
  let score = 30;
  const reasons = [];

  // Sector relevance
  const targetSectors = [
    "ai",
    "cyber",
    "fintech",
    "enterprise",
    "cloud",
    "automation",
    "critical"
  ];

  if (targetSectors.includes(project.sectorId)) {
    score += 15;
    reasons.push("Matches Nexora target technology sector");
  }

  // Budget signal
  if (project.budget !== null) {
    if (project.budget >= 100000) {
      score += 25;
      reasons.push("Reported budget is $100K or higher");
    } else if (project.budget >= 50000) {
      score += 20;
      reasons.push("Reported budget is $50K or higher");
    } else if (project.budget >= 25000) {
      score += 15;
      reasons.push("Reported budget is $25K or higher");
    } else if (project.budget >= 10000) {
      score += 10;
      reasons.push("Reported budget is $10K or higher");
    } else {
      reasons.push("Reported budget is below $10K");
    }
  } else {
    score += 5;
    reasons.push("Budget not disclosed; manual review required");
  }

  // Deadline runway
  const deadline = parseDeadline(project.deadline);

  let deadlineRisk = "UNKNOWN";

  if (deadline) {
    const daysLeft =
      (deadline.getTime() - Date.now()) / 86400000;

    if (daysLeft > 14) {
      score += 20;
      deadlineRisk = "LOW";
      reasons.push("More than 14 days remain");
    } else if (daysLeft > 7) {
      score += 12;
      deadlineRisk = "MEDIUM";
      reasons.push("Between 7 and 14 days remain");
    } else if (daysLeft >= 0) {
      score += 3;
      deadlineRisk = "HIGH";
      reasons.push("Deadline is within 7 days");
    } else {
      deadlineRisk = "EXPIRED";
      reasons.push("Deadline has passed");
    }
  } else {
    reasons.push("Deadline not published");
  }

  // Public contact information
  if (
    project.contactEmail !== "Not disclosed" &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(project.contactEmail)
  ) {
    score += 5;
    reasons.push("Public contact email available");
  }

  // Official source
  if (project.sourceLink) {
    score += 5;
    reasons.push("Source link available");
  }

  score = Math.max(0, Math.min(100, score));

  let priority = "LOW";

  if (score >= 75) {
    priority = "HIGH";
  } else if (score >= 55) {
    priority = "MEDIUM";
  }

  const text = (
    project.title + " " + project.description + " " +
    project.noticeType
  ).toLowerCase();

  const partnershipKeywords = [
    "joint venture",
    "consortium",
    "10 years experience",
    "similar assignments",
    "financial structuring",
    "legal advisory",
    "multidisciplinary",
    "partnership",
    "consulting firm"
  ];

  const partnershipRequired = partnershipKeywords.some(
    keyword => text.includes(keyword)
  );

  return {
    score,
    priority,
    deadlineRisk,
    partnershipRequired,
    reasons
  };
}

// FETCH DATA

async function fetchSectorNotices(sector) {
  const url = new URL(API_URL);
  url.searchParams.set("sector", sector.id);

  const controller = new AbortController();

  const timeout = setTimeout(() => {
    controller.abort();
  }, 25000);

  try {
    const response = await fetch(url.toString(), {
      method: "GET",
      headers: {
        "Accept": "application/json"
      },
      signal: controller.signal
    });

    if (!response.ok) {
      throw new Error("HTTP " + response.status);
    }

    const result = await response.json();

    if (!result.success) {
      throw new Error(result.error || "Data source unavailable.");
    }

    const records = getNoticeRecords(result.data);

    return records
      .filter(isOpenNotice)
      .map(record => normalizeNotice(record, sector))
      .filter(project => project.id && project.title);

  } finally {
    clearTimeout(timeout);
  }
}

function getErrorMessage(error) {
  if (error.name === "AbortError") {
    return "Request timed out.";
  }

  if (error instanceof TypeError) {
    return "Network or CORS restriction blocked the request.";
  }

  return error.message || "Unknown connection error.";
}

// ADVANCED FILTER CONTROLS

function createAdvancedControls() {
  let controls = document.getElementById("advancedControls");

  if (controls) return;

  controls = document.createElement("div");
  controls.id = "advancedControls";

  controls.innerHTML = `
    <div class="advanced-filter-panel">
      <h3>ADVANCED OPPORTUNITY INTELLIGENCE</h3>

      <label for="opportunitySort">SORT OPPORTUNITIES</label>

      <select id="opportunitySort">
        <option value="score">Highest Nexora Fit Score</option>
        <option value="high">Highest Budget First</option>
        <option value="deadline">Nearest Deadline First</option>
        <option value="low">Lowest Budget First</option>
      </select>

      <label for="unknownBudgetToggle">
        <input type="checkbox" id="unknownBudgetToggle" checked>
        Include Unknown Budget Projects
      </label>
    </div>
  `;

  opportunityResults.parentNode.insertBefore(
    controls,
    opportunityResults
  );

  document.getElementById("opportunitySort")
    .addEventListener("change", displayOpportunities);

  document.getElementById("unknownBudgetToggle")
    .addEventListener("change", displayOpportunities);
}

function getPriority(project) {
  if (project.budget === null) return "BUDGET NOT DISCLOSED";
  if (project.budget >= 100000) return "100K+ HIGH VALUE";
  if (project.budget >= 50000) return "50K+ PREMIUM";
  if (project.budget >= 25000) return "25K+ PRIORITY";
  if (project.budget >= 10000) return "10K+ OPPORTUNITY";

  return "STANDARD OPPORTUNITY";
}

// GLOBAL SCAN

async function fetchAllOpportunities() {
  scannerStatus.textContent = "CONNECTING TO SOURCES...";
  filterStatus.textContent = "Searching seven technology sectors...";

  opportunityResults.innerHTML = `
    <div class="empty-state">
      <h3>SCANNING GLOBAL SOURCES</h3>
      <p>Collecting public procurement notices...</p>
    </div>
  `;

  const results = await Promise.allSettled(
    sectors.map(sector => fetchSectorNotices(sector))
  );

  const successful = [];
  const failed = [];

  results.forEach((result, index) => {
    if (result.status === "fulfilled") {
      successful.push(...result.value);
    } else {
      failed.push({
        sector: sectors[index].label,
        error: getErrorMessage(result.reason)
      });
    }
  });

  const uniqueNotices = new Map();

  successful.forEach(project => {
    if (!uniqueNotices.has(project.id)) {
      uniqueNotices.set(project.id, project);
    }
  });

  allOpportunities = Array.from(uniqueNotices.values());

  if (successful.length === 0) {
    scannerStatus.textContent = "CONNECTION FAILED";

    const firstError = failed.length
      ? failed[0].error
      : "No records returned by the source.";

    opportunityResults.innerHTML = `
      <div class="empty-state">
        <h3>DATA SOURCE UNAVAILABLE</h3>
        <p>${escapeHTML(firstError)}</p>
        <p>Please check the backend connection and try again.</p>
      </div>
    `;

    filterStatus.textContent =
      "No successful searches. Failed sectors: " + failed.length;

    return;
  }

  scannerStatus.textContent =
    failed.length === 0
      ? "SCAN COMPLETED"
      : "PARTIAL SCAN COMPLETED";

  displayOpportunities();

  filterStatus.textContent =
    allOpportunities.length +
    " unique notices collected. " +
    failed.length +
    " sector searches failed.";

  if (failed.length) {
    console.warn("NEXORA HUNTER errors:", failed);
  }
}

// ADVANCED OPPORTUNITY DISPLAY

function displayOpportunities() {
  createAdvancedControls();

  const minimumBudget = Number(minValue.value) || 0;
  const selectedSector = projectSector.value;

  const sortMode =
    document.getElementById("opportunitySort").value;

  const includeUnknown =
    document.getElementById("unknownBudgetToggle").checked;

  let filtered = allOpportunities.filter(project => {
    const matchesSector =
      selectedSector === "all" ||
      project.sectorId === selectedSector;

    const matchesBudget =
      project.budget === null
        ? includeUnknown
        : project.budget >= minimumBudget;

    return matchesSector && matchesBudget;
  });

  filtered.sort((a, b) => {
    if (sortMode === "score") {
      return (
        calculateOpportunityScore(b).score -
        calculateOpportunityScore(a).score
      );
    }

    if (sortMode === "high") {
      if (a.budget === null) return 1;
      if (b.budget === null) return -1;
      return b.budget - a.budget;
    }

    if (sortMode === "low") {
      if (a.budget === null) return 1;
      if (b.budget === null) return -1;
      return a.budget - b.budget;
    }

    if (sortMode === "deadline") {
      const dateA = parseDeadline(a.deadline);
      const dateB = parseDeadline(b.deadline);

      if (!dateA) return 1;
      if (!dateB) return -1;

      return dateA - dateB;
    }

    return 0;
  });

  const knownBudgetCount =
    filtered.filter(project => project.budget !== null).length;

  const unknownBudgetCount =
    filtered.filter(project => project.budget === null).length;

  filterStatus.textContent =
    filtered.length + " matching opportunities | " +
    knownBudgetCount + " known budgets | " +
    unknownBudgetCount + " unknown budgets.";

  if (filtered.length === 0) {
    opportunityResults.innerHTML = `
      <div class="empty-state">
        <h3>NO MATCHING OPPORTUNITIES</h3>
        <p>Try a lower budget threshold or another sector.</p>
      </div>
    `;

    return;
  }

  opportunityResults.innerHTML = filtered.map((project, index) => {
    const budgetText = project.budget === null
      ? "Not Disclosed by Source"
      : "$" + project.budget.toLocaleString("en-US");

    const priority = getPriority(project);
    const intelligence = calculateOpportunityScore(project);

    const sourceLink = project.sourceLink
      ? `<a class="source-link" href="${escapeHTML(project.sourceLink)}" target="_blank" rel="noopener noreferrer">OFFICIAL SOURCE ↗</a>`
      : "";

    return `
      <article class="opportunity-card">

        <span>${escapeHTML(priority)}</span>

        <h3>${escapeHTML(project.title)}</h3>

        <div class="nexora-score">
          <small>NEXORA FIT SCORE</small>
          <strong>${intelligence.score}/100</strong>
          <span>${intelligence.priority} PRIORITY</span>
        </div>

        <p>${escapeHTML(project.description)}</p>
        <p>Sector: ${escapeHTML(project.sector)}</p>
        <p>Country: ${escapeHTML(project.country)}</p>
        <p>Deadline: ${escapeHTML(project.deadline)}</p>

        <p>Deadline Risk: ${escapeHTML(intelligence.deadlineRisk)}</p>

        <strong>Budget: ${escapeHTML(budgetText)}</strong>

        ${
          intelligence.partnershipRequired
            ? `<p class="partnership-warning">PARTNERSHIP REVIEW SUGGESTED</p>`
            : ""
        }

        <button
          class="view-details-btn"
          type="button"
          data-project="${index}"
        >
          VIEW PROJECT DETAILS
        </button>

        ${sourceLink}

      </article>
    `;
  }).join("");

  opportunityResults
    .querySelectorAll(".view-details-btn")
    .forEach(button => {
      button.addEventListener("click", () => {
        const project = filtered[Number(button.dataset.project)];

        if (project) openProjectDetails(project);
      });
    });
}

// COMPANY INTELLIGENCE PANEL

function createCompanyPanel() {
  let panel = document.getElementById("companyIntelligencePanel");

  if (!panel) {
    panel = document.createElement("section");
    panel.id = "companyIntelligencePanel";
    panel.className = "company-intelligence-panel";

    projectDetailPanel.appendChild(panel);
  }

  return panel;
}

function displayCompanyIntelligence(project) {
  const panel = createCompanyPanel();

  const companyName = escapeHTML(project.companyName);
  const country = escapeHTML(project.country);
  const contactName = escapeHTML(project.contactName);
  const contactEmail = escapeHTML(project.contactEmail);

  const websiteHTML = project.companyWebsite
    ? `<a href="${escapeHTML(project.companyWebsite)}" target="_blank" rel="noopener noreferrer">VISIT OFFICIAL WEBSITE ↗</a>`
    : `<span>Website not disclosed by source</span>`;

  const emailHTML =
    project.contactEmail !== "Not disclosed" &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(project.contactEmail)
      ? `<a href="mailto:${escapeHTML(project.contactEmail)}">${contactEmail}</a>`
      : `<span>${contactEmail}</span>`;

  panel.innerHTML = `
    <div class="company-intelligence-header">
      <span>ORGANIZATION PROFILE</span>
      <h3>COMPANY INTELLIGENCE</h3>
      <p>Public information associated with this procurement notice.</p>
    </div>

    <div class="company-intelligence-content">

      <div class="company-info-item">
        <small>ORGANIZATION / COMPANY</small>
        <strong>${companyName}</strong>
      </div>

      <div class="company-info-item">
        <small>COUNTRY</small>
        <strong>${country}</strong>
      </div>

      <div class="company-info-item">
        <small>OFFICIAL WEBSITE</small>
        ${websiteHTML}
      </div>

      <div class="company-info-item">
        <small>CONTACT PERSON</small>
        <strong>${contactName}</strong>
      </div>

      <div class="company-info-item">
        <small>PUBLIC CONTACT EMAIL</small>
        ${emailHTML}
      </div>

      <div class="company-info-item">
        <small>VERIFICATION STATUS</small>
        <strong>Not independ
