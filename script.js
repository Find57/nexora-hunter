// ==========================================
// NEXORA HUNTER
// COMPLETE SCRIPT.JS
// PART 1 / 2
// ==========================================

"use strict";

// ------------------------------------------
// 01. ELEMENTS
// ------------------------------------------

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

// ------------------------------------------
// 02. API CONFIGURATION
// ------------------------------------------

const API_URL = "https://nexora-hunter-api.awaiskh714.workers.dev/";

// ------------------------------------------
// 03. TECHNOLOGY SECTORS
// ------------------------------------------

const sectors = [
  { id: "ai", label: "AI & Machine Learning" },
  { id: "cyber", label: "Cybersecurity" },
  { id: "fintech", label: "Fintech" },
  { id: "enterprise", label: "Enterprise Software" },
  { id: "cloud", label: "Cloud & Data Infrastructure" },
  { id: "automation", label: "Large-Scale Automation" },
  { id: "critical", label: "Critical Infrastructure" }
];

// ------------------------------------------
// 04. GLOBAL VARIABLES
// ------------------------------------------

let allOpportunities = [];
let filteredOpportunities = [];
let isScanning = false;

// ------------------------------------------
// 05. SAFE HTML
// ------------------------------------------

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

// ------------------------------------------
// 06. DATA HELPERS
// ------------------------------------------

function getNoticeRecords(data) {
  const records =
    data?.procnotices ||
    data?.results ||
    data?.records ||
    [];

  if (Array.isArray(records)) {
    return records;
  }

  if (records && typeof records === "object") {
    return Object.values(records);
  }

  return [];
}

function getField(record, names) {
  for (const name of names) {
    const value = record?.[name];

    if (
      value !== undefined &&
      value !== null &&
      value !== ""
    ) {
      return value;
    }
  }

  return "";
}

function parseDeadline(value) {
  if (!value) return null;

  const parsed = new Date(value);

  return Number.isNaN(parsed.getTime())
    ? null
    : parsed;
}

function isOpenNotice(record) {
  const noticeType = String(
    getField(record, [
      "notice_type",
      "noticeType",
      "type"
    ])
  ).toLowerCase();

  const excludedTypes = [
    "contract award",
    "contract awards",
    "award notice",
    "general procurement notice"
  ];

  if (
    excludedTypes.some(type =>
      noticeType.includes(type)
    )
  ) {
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

  if (
    deadline &&
    deadline.getTime() < Date.now()
  ) {
    return false;
  }

  return true;
}

// ------------------------------------------
// 07. OFFICIAL SOURCE
// ------------------------------------------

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

// ------------------------------------------
// 08. NORMALIZE PROCUREMENT DATA
// ------------------------------------------


function normalizeNotice(record, sector) {
  const pick = (...names) =>
    getField(record, names);

  const toText = (value, fallback = "Not disclosed") =>
    String(value ?? "").trim() || fallback;

  const title = pick(
    "bid_description",
    "project_name",
    "notice_title",
    "title",
    "bid_reference_no"
  );

  const description = pick(
    "description",
    "project_description",
    "bid_description",
    "project_name"
  );

  const rawBudget = pick(
    "estimated_value",
    "contract_value",
    "budget",
    "estimated_cost",
    "project_cost"
  );

  const budgetText = String(rawBudget).replace(/,/g, "");
  const budgetMatch = budgetText.match(/[0-9]+(?:\.[0-9]+)?/);
  const numericBudget = budgetMatch
    ? Number(budgetMatch[0])
    : null;

  const website = toText(pick(
    "organization_website",
    "borrower_website",
    "company_website",
    "website",
    "web_site"
  ), "");

  const validWebsite =
    /^https?:\/\/[^\s]+$/i.test(website)
      ? website
      : "";

  return {
    id: toText(pick(
      "id", "notice_id", "procurement_id", "bid_reference_no"
    ), ""),

    title: toText(title, "Untitled Procurement Notice"),
    description: toText(description, "No additional description published."),

    sector: sector?.label || "Unclassified",
    sectorId: sector?.id || "",

    country: toText(pick(
      "project_ctry_name", "country", "borrower_country", "project_country"
    ), "Not specified"),

    deadline: toText(pick(
      "submission_deadline_date", "deadline_date",
      "submission_deadline", "deadline"
    )),

    noticeType: toText(pick(
      "notice_type", "noticeType", "type"
    ), "Not specified"),

    projectName: toText(pick("project_name")),
    reference: toText(pick(
      "bid_reference_no", "reference_no", "procurement_reference"
    )),

    companyName: toText(pick(
      "borrower_name", "project_implementing_agency",
      "implementing_agency", "procurement_entity",
      "organization_name", "org_name", "borrower", "client_name"
    )),

    companyWebsite: validWebsite,

    contactName: toText(pick(
      "contact_name", "procurement_contact_name"
    )),

    contactEmail: toText(pick(
      "contact_email", "procurement_contact_email"
    )),

    budget: numericBudget !== null && Number.isFinite(numericBudget)
      ? numericBudget
      : null,

    currency: toText(pick(
      "currency", "contract_currency", "budget_currency"
    )),

    eligibilityRequirements: toText(pick(
      "eligibility_requirements", "eligibility", "eligible_bidders"
    ), ""),

    qualificationCriteria: toText(pick(
      "qualification_criteria", "qualification_requirements",
      "qualifications", "minimum_qualifications"
    ), ""),

    technicalRequirements: toText(pick(
      "technical_requirements", "technical_specifications",
      "technical_description", "specifications"
    ), ""),

    terms: toText(pick(
      "terms_and_conditions", "terms", "conditions"
    ), ""),

    procurementDetails: toText(pick(
      "procurement_details", "procurement_method",
      "procurement_description"
    ), ""),

    scopeOfWork: toText(pick(
      "scope_of_work", "scope", "work_description"
    ), ""),

    requiredExperience: toText(pick(
      "required_experience", "experience_requirements",
      "similar_experience"
    ), ""),

    requiredCertifications: toText(pick(
      "required_certifications", "certifications",
      "professional_certifications"
    ), ""),

    evaluationCriteria: toText(pick(
      "evaluation_criteria", "selection_criteria",
      "bid_evaluation"
    ), ""),

    contractDuration: toText(pick(
      "contract_duration", "project_duration",
      "implementation_period"
    )),

    sourceLink: getOfficialSource(record)
  };
}


// ------------------------------------------
// 09. NEXORA OPPORTUNITY SCORING
// Rule-based preliminary score, not actual AI.
// ------------------------------------------

function calculateOpportunityScore(project) {
  let score = 30;
  const reasons = [];

  if (project.sectorId) {
    score += 15;
    reasons.push("Matches a Nexora target technology sector");
  }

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

  if (
    project.contactEmail !== "Not disclosed" &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(project.contactEmail)
  ) {
    score += 5;
    reasons.push("Public contact email available");
  }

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
    project.title + " " +
    project.description + " " +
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

  const partnershipRequired =
    partnershipKeywords.some(keyword =>
      text.includes(keyword)
    );

  return {
    score,
    priority,
    deadlineRisk,
    partnershipRequired,
    reasons
  };
}

// ------------------------------------------
// 10. FETCH DATA FROM WORKER
// ------------------------------------------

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
      throw new Error(
        result.error || "Data source unavailable."
      );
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
  if (error?.name === "AbortError") {
    return "Request timed out.";
  }

  if (error instanceof TypeError) {
    return "Network or CORS restriction blocked the request.";
  }

  return error?.message || "Unknown connection error.";
}

 // ------------------------------------------
 // 10A. DUPLICATE OPPORTUNITY DETECTION
 // ------------------------------------------

function getOpportunityFingerprint(project) {

  const reference = (project.reference || "")
    .toLowerCase()
    .trim();

  if (
    reference &&
    reference !== "not disclosed"
  ) {
    return "REF:" + reference;
  }

  const title = (project.title || "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

  const country = (project.country || "")
    .toLowerCase()
    .trim();

  return "TITLE:" + country + ":" + title;
}

function removeDuplicateOpportunities(projects) {

  const uniqueProjects = [];
  const seen = new Set();

  projects.forEach(project => {

    const fingerprint =
      getOpportunityFingerprint(project);

    if (!fingerprint || seen.has(fingerprint)) {
      return;
    }

    seen.add(fingerprint);
    uniqueProjects.push(project);

  });

  return uniqueProjects;
}

// ------------------------------------------
// 11. ADVANCED FILTER CONTROLS
// ------------------------------------------

function createAdvancedControls() {
  let controls = document.getElementById("advancedControls");

  if (controls) return;

  controls = document.createElement("div");
  controls.id = "advancedControls";

  controls.innerHTML = `
    <div class="advanced-filter-panel">

      <h3>ADVANCED OPPORTUNITY INTELLIGENCE</h3>

      <label for="opportunitySort">
        SORT OPPORTUNITIES
      </label>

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

  if (opportunityResults?.parentNode) {
    opportunityResults.parentNode.insertBefore(
      controls,
      opportunityResults
    );
  }

  document.getElementById("opportunitySort")
    ?.addEventListener("change", displayOpportunities);

  document.getElementById("unknownBudgetToggle")
    ?.addEventListener("change", displayOpportunities);
}

// ------------------------------------------
// 12. OPPORTUNITY PRIORITY
// ------------------------------------------

function getPriority(project) {
  if (project.budget === null) {
    return "BUDGET NOT DISCLOSED";
  }

  if (project.budget >= 100000) {
    return "100K+ HIGH VALUE";
  }

  if (project.budget >= 50000) {
    return "50K+ PREMIUM";
  }

  if (project.budget >= 25000) {
    return "25K+ PRIORITY";
  }

  if (project.budget >= 10000) {
    return "10K+ OPPORTUNITY";
  }

  return "STANDARD OPPORTUNITY";
}

// ------------------------------------------
// 13. GLOBAL SCAN
// ------------------------------------------

async function fetchAllOpportunities() {
  if (isScanning) return;

  isScanning = true;

  if (scanButton) {
    scanButton.disabled = true;
    scanButton.textContent = "SCANNING...";
  }

  if (scannerStatus) {
    scannerStatus.textContent = "CONNECTING TO SOURCES...";
  }

  if (filterStatus) {
    filterStatus.textContent =
      "Searching seven technology sectors...";
  }

  if (opportunityResults) {
    opportunityResults.innerHTML = `
      <div class="empty-state">
        <h3>SCANNING GLOBAL SOURCES</h3>
        <p>Collecting public procurement notices...</p>
      </div>
    `;
  }

  try {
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

    allOpportunities = removeDuplicateOpportunities(
  Array.from(uniqueNotices.values())
);

    if (successful.length === 0) {
      if (scannerStatus) {
        scannerStatus.textContent = "CONNECTION FAILED";
      }

      const firstError = failed.length
        ? failed[0].error
        : "No records returned by the source.";

      if (opportunityResults) {
        opportunityResults.innerHTML = `
          <div class="empty-state">
            <h3>DATA SOURCE UNAVAILABLE</h3>
            <p>${escapeHTML(firstError)}</p>
            <p>Please check the backend connection and try again.</p>
          </div>
        `;
      }

      if (filterStatus) {
        filterStatus.textContent =
          "No successful searches. Failed sectors: " +
          failed.length;
      }

      return;
    }

    if (scannerStatus) {
      scannerStatus.textContent =
        failed.length === 0
          ? "SCAN COMPLETED"
          : "PARTIAL SCAN COMPLETED";
    }

    displayOpportunities();

    if (filterStatus) {
      filterStatus.textContent =
        allOpportunities.length +
        " unique notices collected. " +
        failed.length +
        " sector searches failed.";
    }

    if (failed.length) {
      console.warn("NEXORA HUNTER errors:", failed);
    }

  } catch (error) {
    if (scannerStatus) {
      scannerStatus.textContent = "SCAN FAILED";
    }

    if (opportunityResults) {
      opportunityResults.innerHTML = `
        <div class="empty-state">
          <h3>SCANNING ERROR</h3>
          <p>${escapeHTML(getErrorMessage(error))}</p>
        </div>
      `;
    }

    console.error("NEXORA HUNTER SCAN ERROR:", error);

  } finally {
    isScanning = false;

    if (scanButton) {
      scanButton.disabled = false;
      scanButton.textContent = "START GLOBAL SCAN";
    }
  }
}

// ==========================================
// END OF PART 1
// CONTINUE DIRECTLY WITH PART 2
// ==========================================
// ==========================================
// NEXORA HUNTER
// PART 2 / 2
// ==========================================

// ------------------------------------------
// 14. DISPLAY OPPORTUNITIES
// ------------------------------------------

function displayOpportunities() {
  if (!opportunityResults) return;

  createAdvancedControls();

  const minimumBudget = Number(minValue?.value) || 0;
  const selectedSector = projectSector?.value || "all";

  const sortMode =
    document.getElementById("opportunitySort")?.value || "score";

  const includeUnknown =
    document.getElementById("unknownBudgetToggle")?.checked ?? true;

  filteredOpportunities = allOpportunities.filter(project => {
    const matchesSector =
      selectedSector === "all" ||
      project.sectorId === selectedSector;

    const matchesBudget =
      project.budget === null
        ? includeUnknown
        : project.budget >= minimumBudget;

    return matchesSector && matchesBudget;
  });

  filteredOpportunities.sort((a, b) => {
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
    filteredOpportunities.filter(
      project => project.budget !== null
    ).length;

  const unknownBudgetCount =
    filteredOpportunities.filter(
      project => project.budget === null
    ).length;

  if (filterStatus) {
    filterStatus.textContent =
      filteredOpportunities.length +
      " matching opportunities | " +
      knownBudgetCount +
      " known budgets | " +
      unknownBudgetCount +
      " unknown budgets.";
  }

  if (filteredOpportunities.length === 0) {
    opportunityResults.innerHTML = `
      <div class="empty-state">
        <h3>NO MATCHING OPPORTUNITIES</h3>
        <p>Try a lower budget threshold or another sector.</p>
      </div>
    `;

    return;
  }

  opportunityResults.innerHTML =
    filteredOpportunities.map((project, index) => {

      const budgetText = project.budget === null
        ? "Not Disclosed by Source"
        : "$" + project.budget.toLocaleString("en-US");

      const intelligence =
        calculateOpportunityScore(project);

      const sourceLink = project.sourceLink
        ? `
          <a
            class="source-link"
            href="${escapeHTML(project.sourceLink)}"
            target="_blank"
            rel="noopener noreferrer"
          >
            OFFICIAL SOURCE ↗
          </a>
        `
        : "";

      return `
        <article class="opportunity-card">

          <span>${escapeHTML(getPriority(project))}</span>

          <h3>${escapeHTML(project.title)}</h3>

          <div class="nexora-score">
            <small>NEXORA FIT SCORE</small>
            <strong>${intelligence.score}/100</strong>
            <span>${intelligence.priority} PRIORITY</span>
          </div>

          <p>${escapeHTML(project.description)}</p>

          <p>
            Sector: ${escapeHTML(project.sector)}
          </p>

          <p>
            Country: ${escapeHTML(project.country)}
          </p>

          <p>
            Deadline: ${escapeHTML(project.deadline)}
          </p>

          <p>
            Deadline Risk: ${escapeHTML(intelligence.deadlineRisk)}
          </p>

          <strong>
            Budget: ${escapeHTML(budgetText)}
          </strong>

          ${
            intelligence.partnershipRequired
              ? `
                <p class="partnership-warning">
                  PARTNERSHIP REVIEW SUGGESTED
                </p>
              `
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
}

// ------------------------------------------
// 15. COMPANY INTELLIGENCE PANEL
// ------------------------------------------

function createCompanyPanel() {
  if (!projectDetailPanel) return null;

  let panel = document.getElementById(
    "companyIntelligencePanel"
  );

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

  if (!panel) return;

  const websiteHTML = project.companyWebsite
    ? `
      <a
        href="${escapeHTML(project.companyWebsite)}"
        target="_blank"
        rel="noopener noreferrer"
      >
        VISIT OFFICIAL WEBSITE ↗
      </a>
    `
    : `<span>Website not disclosed by source</span>`;

  const emailHTML =
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(project.contactEmail)
      ? `
        <a href="mailto:${escapeHTML(project.contactEmail)}">
          ${escapeHTML(project.contactEmail)}
        </a>
      `
      : `<span>${escapeHTML(project.contactEmail)}</span>`;

  panel.innerHTML = `
    <div class="company-intelligence-header">

      <span>ORGANIZATION PROFILE</span>

      <h3>COMPANY INTELLIGENCE</h3>

      <p>
        Public information associated with this procurement notice.
      </p>

    </div>

    <div class="company-intelligence-content">

      <div class="company-info-item">
        <small>ORGANIZATION / COMPANY</small>
        <strong>${escapeHTML(project.companyName)}</strong>
      </div>

      <div class="company-info-item">
        <small>COUNTRY</small>
        <strong>${escapeHTML(project.country)}</strong>
      </div>

      <div class="company-info-item">
        <small>PUBLIC CONTACT PERSON</small>
        <strong>${escapeHTML(project.contactName)}</strong>
      </div>

      <div class="company-info-item">
        <small>PUBLIC CONTACT EMAIL</small>
        ${emailHTML}
      </div>

      <div class="company-info-item">
        <small>OFFICIAL WEBSITE</small>
        ${websiteHTML}
      </div>

      <div class="company-info-item">
        <small>PROCUREMENT REFERENCE</small>
        <strong>${escapeHTML(project.reference)}</strong>
      </div>

    </div>
  `;
}

// ------------------------------------------
// 16. OPEN PROJECT DETAILS
// ------------------------------------------

function openProjectDetails(project) {
  if (!projectDetailPanel) {
    console.error("Project detail panel not found in HTML.");
    return;
  }

  const budgetText = project.budget === null
    ? "Not disclosed"
    : "$" + project.budget.toLocaleString("en-US");

  const intelligence =
    calculateOpportunityScore(project);

  if (detailTitle) {
    detailTitle.textContent = project.title;
  }

  if (detailDescription) {
    detailDescription.textContent = project.description;
  }

  if (detailBudget) {
    detailBudget.textContent = budgetText;
  }

  if (detailSector) {
    detailSector.textContent = project.sector;
  }

  if (detailSource) {
    if (project.sourceLink) {
      detailSource.innerHTML = `
        <a
          href="${escapeHTML(project.sourceLink)}"
          target="_blank"
          rel="noopener noreferrer"
        >
          VIEW OFFICIAL PROJECT SOURCE ↗
        </a>
      `;
    } else {
      detailSource.textContent =
        "Official source link not available.";
    }
  }

  const existingDetails = document.getElementById(
    "extendedProjectDetails"
  );

  if (existingDetails) {
    existingDetails.remove();
  }

  const extendedDetails = document.createElement("div");

  extendedDetails.id = "extendedProjectDetails";

  extendedDetails.innerHTML = `
    <div class="extended-detail-item">
      <small>PROJECT COUNTRY</small>
      <strong>${escapeHTML(project.country)}</strong>
    </div>

    <div class="extended-detail-item">
      <small>PROJECT NAME</small>
      <strong>${escapeHTML(project.projectName)}</strong>
    </div>

    <div class="extended-detail-item">
      <small>NOTICE TYPE</small>
      <strong>${escapeHTML(project.noticeType)}</strong>
    </div>

    <div class="extended-detail-item">
      <small>SUBMISSION DEADLINE</small>
      <strong>${escapeHTML(project.deadline)}</strong>
    </div>

    <div class="extended-detail-item">
      <small>PROCUREMENT REFERENCE</small>
      <strong>${escapeHTML(project.reference)}</strong>
    </div>

    <div class="extended-detail-item">
      <small>NEXORA FIT SCORE</small>
      <strong>${intelligence.score}/100</strong>
    </div>

    <div class="extended-detail-item">
      <small>OPPORTUNITY PRIORITY</small>
      <strong>${intelligence.priority}</strong>
    </div>

    <div class="extended-detail-item">
      <small>DEADLINE RISK</small>
      <strong>${intelligence.deadlineRisk}</strong>
    </div>

    <div class="extended-detail-item">
      <small>PARTNERSHIP REQUIREMENT</small>
      <strong>
        ${intelligence.partnershipRequired
          ? "REVIEW SUGGESTED"
          : "NOT IDENTIFIED"}
      </strong>
    </div>

    <div class="extended-detail-item">
      <small>PUBLIC CONTACT PERSON</small>
      <strong>${escapeHTML(project.contactName)}</strong>
    </div>

    <div class="extended-detail-item">
      <small>PUBLIC CONTACT EMAIL</small>
      <strong>${escapeHTML(project.contactEmail)}</strong>
    </div>

    <div class="extended-detail-item">
      <small>INTELLIGENCE REASONS</small>
      <ul>
        ${intelligence.reasons.map(reason =>
          `<li>${escapeHTML(reason)}</li>`
        ).join("")}
      </ul>
    </div>
  `;

  const companyPanel = document.getElementById(
    "companyIntelligencePanel"
  );

  if (companyPanel) {
    companyPanel.before(extendedDetails);
  } else {
    projectDetailPanel.appendChild(extendedDetails);
  }

  displayCompanyIntelligence(project);
  displayEligibilityIntelligence(project);
  displayProjectIntelligence(project);

  projectDetailPanel.removeAttribute("hidden");
projectDetailPanel.style.display = "block";
projectDetailPanel.classList.add("active");

  projectDetailPanel.setAttribute(
    "aria-hidden",
    "false"
  );

  projectDetailPanel.scrollIntoView({
    behavior: "smooth",
    block: "start"
  });
}

// ------------------------------------------
// 17. CLOSE PROJECT DETAILS
// ------------------------------------------

function closeDetailsPanel() {
  if (!projectDetailPanel) return;

  projectDetailPanel.classList.remove("active");

  projectDetailPanel.style.display = "none";

  projectDetailPanel.setAttribute(
    "aria-hidden",
    "true"
  );
}

// ------------------------------------------
// 18. BUTTON EVENT LISTENERS
// ------------------------------------------

// View Project Details

if (opportunityResults) {
  opportunityResults.addEventListener("click", event => {

    const button = event.target.closest(
      ".view-details-btn"
    );

    if (!button) return;

    const index = Number(button.dataset.project);

    const project = filteredOpportunities[index];

    if (project) {
      openProjectDetails(project);
    }

  });
}

// Close Details

if (closeProjectDetails) {
  closeProjectDetails.addEventListener(
    "click",
    closeDetailsPanel
  );
}

// Apply Filters

if (applyFilter) {
  applyFilter.addEventListener(
    "click",
    displayOpportunities
  );
}

// Start Global Scan

if (scanButton) {
  scanButton.addEventListener(
    "click",
    fetchAllOpportunities
  );
}

// Close details using Escape key

document.addEventListener("keydown", event => {
  if (event.key === "Escape") {
    closeDetailsPanel();
  }
});

// ------------------------------------------
// 19. INITIALIZATION
// ------------------------------------------

function initializeNexoraHunter() {

  if (projectDetailPanel) {
    projectDetailPanel.style.display = "none";

    projectDetailPanel.setAttribute(
      "aria-hidden",
      "true"
    );
  }

  createAdvancedControls();

  if (scannerStatus) {
    scannerStatus.textContent = "SYSTEM READY";
  }

  if (filterStatus) {
    filterStatus.textContent =
      "Ready to scan global opportunities.";
  }

  console.log(
    "NEXORA HUNTER SYSTEM INITIALIZED"
  );
}

initializeNexoraHunter();
// ------------------------------------------
// 20. NEXORA ELIGIBILITY INTELLIGENCE
// ------------------------------------------

function analyzeEligibility(project) {

  project = project || {};

  const text = [
    project.title,
    project.description,
    project.noticeType,
    project.eligibilityRequirements,
    project.qualificationCriteria,
    project.terms,
    project.procurementDetails,
    project.scopeOfWork,
    project.technicalRequirements,
    project.requiredExperience,
    project.requiredCertifications,
    project.evaluationCriteria,
    project.contractDuration
  ]
  .filter(value => typeof value === "string")
  .join(" ")
  .toLowerCase();

  const requirements = [

    {
      name: "Company Experience",
      patterns: [
        /years? of experience/i,
        /similar projects/i,
        /relevant experience/i,
        /track record/i,
        /past performance/i,
        /previous contracts/i,
        /successfully completed/i,
        /completed projects/i,
        /proven experience/i
      ]
    },

    {
      name: "Financial Capacity",
      patterns: [
        /financial capacity/i,
        /annual turnover/i,
        /average annual turnover/i,
        /audited financial statements/i,
        /financial resources/i,
        /liquid assets/i,
        /minimum revenue/i,
        /bank guarantee/i,
        /financial statements/i,
        /working capital/i
      ]
    },

    {
      name: "Technical Certifications",
      patterns: [
        /technical certification/i,
        /professional certification/i,
        /\biso\s*9001\b/i,
        /\biso\s*27001\b/i,
        /\biso\s*20000\b/i,
        /\biso\s*22301\b/i,
        /technical qualification/i,
        /professional license/i,
        /accreditation/i,
        /certified professionals/i
      ]
    },

    {
      name: "Technical Capability",
      patterns: [
        /technical capability/i,
        /technical expertise/i,
        /technical resources/i,
        /qualified personnel/i,
        /skilled personnel/i,
        /implementation capability/i,
        /system integration/i,
        /infrastructure requirements/i,
        /technical proposal/i,
        /project methodology/i
      ]
    },

    {
      name: "Local Partnership",
      patterns: [
        /local partner/i,
        /joint venture/i,
        /joint ventures/i,
        /consortium/i,
        /local firm/i,
        /domestic partner/i,
        /association with local/i,
        /local representative/i,
        /local presence/i
      ]
    },

    {
      name: "International Eligibility",
      patterns: [
        /international bidders/i,
        /foreign bidders/i,
        /eligible countries/i,
        /nationality requirements/i,
        /eligible nationalities/i,
        /international competition/i,
        /foreign consultants/i,
        /international firms/i,
        /worldwide competition/i
      ]
    },

    {
      name: "Legal Compliance",
      patterns: [
        /legal registration/i,
        /company registration/i,
        /business license/i,
        /tax registration/i,
        /tax clearance/i,
        /regulatory compliance/i,
        /legal status/i,
        /certificate of incorporation/i,
        /non.?blacklisted/i
      ]
    },

    {
      name: "Project Delivery Capacity",
      patterns: [
        /delivery capacity/i,
        /project management team/i,
        /implementation team/i,
        /deployment capability/i,
        /project timeline/i,
        /delivery schedule/i,
        /service level agreement/i,
        /\bsla\b/i,
        /maintenance support/i,
        /technical support/i
      ]
    }

  ];

  const checks = requirements.map(requirement => {

    const matchedPatterns = requirement.patterns.filter(
      pattern => pattern.test(text)
    );

    return {
      requirement: requirement.name,

      status: matchedPatterns.length > 0
        ? "REVIEW REQUIRED"
        : "NOT IDENTIFIED",

      evidenceCount: matchedPatterns.length
    };

  });

  const identified = checks.filter(
    item => item.status === "REVIEW REQUIRED"
  ).length;

  return {
    status: "PRELIMINARY REVIEW",
    identifiedRequirements: identified,
    totalChecks: checks.length,
    checks
  };

}
// ------------------------------------------
// 21. DISPLAY ELIGIBILITY INTELLIGENCE
// ------------------------------------------

function displayEligibilityIntelligence(project) {

  const eligibility = analyzeEligibility(project);
  const riskAssessment = classifyEligibilityRisk(project);

  let panel = document.getElementById(
    "eligibilityIntelligencePanel"
  );

  if (!panel) {

    panel = document.createElement("section");

    panel.id = "eligibilityIntelligencePanel";

    panel.className = "eligibility-intelligence-panel";

    projectDetailPanel.appendChild(panel);
  }

  panel.innerHTML = `
    <div class="company-intelligence-header">
      <span>NEXORA ANALYSIS</span>
      <h3>ELIGIBILITY INTELLIGENCE</h3>
      <p>Preliminary procurement eligibility assessment.</p>
    </div>

    <div class="company-intelligence-content">

      <div class="company-info-item">
        <small>ASSESSMENT STATUS</small>
        <strong>${eligibility.status}</strong>
      </div>

      <div class="company-info-item">
        <small>ELIGIBILITY RISK</small>
        <strong>${escapeHTML(riskAssessment.risk)}</strong>
        <p>${escapeHTML(riskAssessment.explanation)}</p>
      </div>

      <div class="company-info-item">
        <small>IDENTIFIED REQUIREMENTS</small>
        <strong>
          ${eligibility.identifiedRequirements}
          / ${eligibility.totalChecks}
        </strong>
      </div>

      ${eligibility.checks.map(item => `
        <div class="company-info-item">
          <small>${escapeHTML(item.requirement)}</small>
          <strong>${escapeHTML(item.status)}</strong>
        </div>
      `).join("")}

    </div>
  `;
}


// ------------------------------------------
// 20. NEXORA ELIGIBILITY INTELLIGENCE
// ------------------------------------------

function analyzeEligibility(project) {

  project = project || {};

  const text = [
    project.title,
    project.description,
    project.noticeType,
    project.eligibilityRequirements,
    project.qualificationCriteria,
    project.terms,
    project.procurementDetails,
    project.scopeOfWork,
    project.technicalRequirements,
    project.requiredExperience,
    project.requiredCertifications,
    project.evaluationCriteria,
    project.contractDuration
  ]
  .filter(value => typeof value === "string")
  .join(" ")
  .toLowerCase();

  const requirements = [
    {
      name: "Company Experience",
      patterns: [
        /years? of experience/i,
        /similar projects/i,
        /relevant experience/i,
        /track record/i,
        /past performance/i,
        /previous contracts/i,
        /successfully completed/i,
        /proven experience/i
      ]
    },
    {
      name: "Financial Capacity",
      patterns: [
        /financial capacity/i,
        /annual turnover/i,
        /average annual turnover/i,
        /audited financial statements/i,
        /financial resources/i,
        /liquid assets/i,
        /minimum revenue/i,
        /bank guarantee/i,
        /working capital/i
      ]
    },
    {
      name: "Technical Certifications",
      patterns: [
        /technical certification/i,
        /professional certification/i,
        /\biso\s*9001\b/i,
        /\biso\s*27001\b/i,
        /\biso\s*20000\b/i,
        /\biso\s*22301\b/i,
        /technical qualification/i,
        /professional license/i,
        /accreditation/i
      ]
    },
    {
      name: "Technical Capability",
      patterns: [
        /technical capability/i,
        /technical expertise/i,
        /technical resources/i,
        /qualified personnel/i,
        /skilled personnel/i,
        /implementation capability/i,
        /system integration/i,
        /technical proposal/i,
        /project methodology/i
      ]
    },
    {
      name: "Local Partnership",
      patterns: [
        /local partner/i,
        /joint venture/i,
        /joint ventures/i,
        /consortium/i,
        /local firm/i,
        /domestic partner/i,
        /local representative/i,
        /local presence/i
      ]
    },
    {
      name: "International Eligibility",
      patterns: [
        /international bidders/i,
        /foreign bidders/i,
        /eligible countries/i,
        /nationality requirements/i,
        /eligible nationalities/i,
        /international competition/i,
        /foreign consultants/i,
        /international firms/i
      ]
    },
    {
      name: "Legal Compliance",
      patterns: [
        /legal registration/i,
        /company registration/i,
        /business license/i,
        /tax registration/i,
        /tax clearance/i,
        /regulatory compliance/i,
        /certificate of incorporation/i,
        /non.?blacklisted/i
      ]
    },
    {
      name: "Project Delivery Capacity",
      patterns: [
        /delivery capacity/i,
        /project management team/i,
        /implementation team/i,
        /deployment capability/i,
        /project timeline/i,
        /delivery schedule/i,
        /service level agreement/i,
        /\bsla\b/i,
        /maintenance support/i,
        /technical support/i
      ]
    }
  ];

  const checks = requirements.map(requirement => {

    const matchedPatterns = requirement.patterns.filter(
      pattern => pattern.test(text)
    );

    return {
      requirement: requirement.name,
      status: matchedPatterns.length > 0
        ? "REVIEW REQUIRED"
        : "NOT IDENTIFIED",
      evidenceCount: matchedPatterns.length
    };
  });

  const identified = checks.filter(
    item => item.status === "REVIEW REQUIRED"
  ).length;

  return {
    status: "PRELIMINARY REVIEW",
    identifiedRequirements: identified,
    totalChecks: checks.length,
    checks
  };
}


// ------------------------------------------
// 21. NEXORA ELIGIBILITY DISPLAY
// ------------------------------------------

function displayEligibilityIntelligence(project) {

  const eligibility = analyzeEligibility(project);
  const riskAssessment = classifyEligibilityRisk(project);

  let panel = document.getElementById(
    "eligibilityIntelligencePanel"
  );

  if (!panel) {
    panel = document.createElement("section");
    panel.id = "eligibilityIntelligencePanel";
    panel.className = "eligibility-intelligence-panel";

    projectDetailPanel.appendChild(panel);
  }

  panel.innerHTML = `
    <div class="company-intelligence-header">
      <span>NEXORA ANALYSIS</span>
      <h3>ELIGIBILITY INTELLIGENCE</h3>
      <p>Preliminary procurement eligibility assessment.</p>
    </div>

    <div class="company-intelligence-content">

      <div class="company-info-item">
        <small>ASSESSMENT STATUS</small>
        <strong>${escapeHTML(eligibility.status)}</strong>
      </div>

      <div class="company-info-item">
        <small>ELIGIBILITY RISK</small>
        <strong>${escapeHTML(riskAssessment.risk)}</strong>
        <p>${escapeHTML(riskAssessment.explanation)}</p>
      </div>

      <div class="company-info-item">
        <small>IDENTIFIED REQUIREMENTS</small>
        <strong>
          ${eligibility.identifiedRequirements}
          / ${eligibility.totalChecks}
        </strong>
      </div>

      ${eligibility.checks.map(item => `
        <div class="company-info-item">
          <small>${escapeHTML(item.requirement)}</small>
          <strong>${escapeHTML(item.status)}</strong>
          <p>Evidence matches: ${item.evidenceCount}</p>
        </div>
      `).join("")}

    </div>
  `;
}


// ------------------------------------------
// 22. ELIGIBILITY RISK CLASSIFICATION
// ------------------------------------------

function classifyEligibilityRisk(project) {

  const eligibility = analyzeEligibility(project);

  const identified = eligibility.identifiedRequirements;
  const total = eligibility.totalChecks;

  let risk = "UNKNOWN";
  let explanation = "Insufficient procurement information.";

  if (identified >= 4) {
    risk = "HIGH";
    explanation = "Multiple eligibility requirements need verification.";
  } else if (identified >= 2) {
    risk = "MEDIUM";
    explanation = "Some eligibility requirements need review.";
  } else if (identified === 0) {
    risk = "UNKNOWN";
    explanation = "Requirements were not identified in available project text.";
  } else {
    risk = "LOW";
    explanation = "Few requirements identified; full tender verification is still necessary.";
  }

  return {
    risk,
    explanation,
    identified,
    total
  };
}

 // ------------------------------------------
 // 23. NEXORA PROJECT INTELLIGENCE
 // ------------------------------------------

function analyzeProjectIntelligence(project) {

  project = project || {};

  const fields = {
    scope: project.scopeOfWork || "",
    description: project.description || "",
    technical: project.technicalRequirements || "",
    experience: project.requiredExperience || "",
    certifications: project.requiredCertifications || "",
    evaluation: project.evaluationCriteria || "",
    procurement: project.procurementDetails || "",
    eligibility: project.eligibilityRequirements || "",
    qualifications: project.qualificationCriteria || "",
    terms: project.terms || ""
  };

  const fullText = Object.values(fields)
    .join(" ")
    .toLowerCase();

  const hasSourceDetails = value =>
    typeof value === "string" &&
    value.trim() !== "" &&
    value.toLowerCase() !== "not disclosed";

  const technologyAreas = [
    {
      name: "Artificial Intelligence",
      patterns: [/\bartificial intelligence\b/i, /\bmachine learning\b/i, /\bAI platform\b/i, /\bAI system\b/i]
    },
    {
      name: "Cybersecurity",
      patterns: [/cybersecurity/i, /information security/i, /penetration testing/i, /security operations/i]
    },
    {
      name: "Cloud & Data Infrastructure",
      patterns: [/cloud computing/i, /data warehouse/i, /data center/i, /cloud infrastructure/i, /database/i]
    },
    {
      name: "Enterprise Software",
      patterns: [/enterprise software/i, /ERP\b/i, /CRM\b/i, /enterprise system/i, /software development/i]
    },
    {
      name: "Fintech",
      patterns: [/financial technology/i, /payment system/i, /digital banking/i, /financial management system/i]
    },
    {
      name: "Automation",
      patterns: [/automation/i, /automated system/i, /workflow management/i, /process automation/i]
    },
    {
      name: "Digital Platforms",
      patterns: [/digital platform/i, /web-based system/i, /mobile application/i, /e-archive/i, /information system/i]
    }
  ];

  const detectedTechnologies = technologyAreas
    .filter(area =>
      area.patterns.some(pattern => pattern.test(fullText))
    )
    .map(area => area.name);

  const complexitySignals = [
    /system integration/i,
    /enterprise[- ]wide/i,
    /national system/i,
    /large[- ]scale/i,
    /multiple systems/i,
    /complex infrastructure/i,
    /mission critical/i,
    /data migration/i,
    /implementation across/i,
    /multi.?year/i
  ];

  const complexityEvidence = complexitySignals.filter(
    pattern => pattern.test(fullText)
  ).length;

  let complexity = "UNKNOWN";

  if (complexityEvidence >= 4) {
    complexity = "HIGH";
  } else if (complexityEvidence >= 2) {
    complexity = "MEDIUM";
  } else if (
    complexityEvidence === 0 &&
    hasSourceDetails(fields.scope + fields.technical)
  ) {
    complexity = "NOT CLEARLY ESTABLISHED";
  }

  const budgetAvailable =
    typeof project.budget === "number" &&
    Number.isFinite(project.budget);

  let commercialSignal = "NOT DISCLOSED";

  if (budgetAvailable) {
    commercialSignal =
      "SOURCE-REPORTED BUDGET AVAILABLE";
  }

  const scopeAvailable = hasSourceDetails(fields.scope);
  const technicalAvailable = hasSourceDetails(fields.technical);

  const availableDetails = Object.entries(fields)
    .filter(([, value]) => hasSourceDetails(value))
    .length;

  const missingDetails = Object.entries(fields)
    .filter(([, value]) => !hasSourceDetails(value))
    .map(([name]) => name);

  let businessRelevance = "REQUIRES MANUAL REVIEW";

  if (
    project.sectorId &&
    ["ai", "cyber", "fintech", "enterprise", "cloud", "automation", "critical"]
      .includes(project.sectorId)
  ) {
    businessRelevance = "MATCHES NEXORA TARGET SECTOR";
  }

  return {
    projectTitle: project.title || "Untitled Project",
    businessRelevance,
    detectedTechnologies,
    complexity,
    complexityEvidence,
    commercialSignal,
    reportedBudget: budgetAvailable ? project.budget : null,
    currency: project.currency || "Not disclosed",
    scopeStatus: scopeAvailable ? "AVAILABLE" : "NOT DISCLOSED",
    technicalStatus: technicalAvailable ? "AVAILABLE" : "NOT DISCLOSED",
    availableDetails,
    totalDetailFields: Object.keys(fields).length,
    missingDetails
  };
}


// ------------------------------------------
// 23A. DISPLAY PROJECT INTELLIGENCE
// ------------------------------------------

function displayProjectIntelligence(project) {

  const analysis = analyzeProjectIntelligence(project);

  let panel = document.getElementById(
    "projectIntelligencePanel"
  );

  if (!panel) {
    panel = document.createElement("section");
    panel.id = "projectIntelligencePanel";
    panel.className = "company-intelligence-panel";

    const detailsContainer = document.getElementById("projectDetailPanel");

if (detailsContainer) {
  detailsContainer.appendChild(panel);
}
  }

  const technologyHTML =
    analysis.detectedTechnologies.length
      ? analysis.detectedTechnologies.map(item => `
          <span class="company-info-item">
            ${escapeHTML(item)}
          </span>
        `).join("")
      : "<p>No specific technology identified in available source text.</p>";

  const missingHTML =
    analysis.missingDetails.length
      ? analysis.missingDetails.map(item => `
          <li>${escapeHTML(item)}</li>
        `).join("")
      : "<li>No missing fields in the analyzed procurement data.</li>";

  const budgetText =
    analysis.reportedBudget !== null
      ? escapeHTML(analysis.currency) + " " +
        analysis.reportedBudget.toLocaleString("en-US")
      : "Not disclosed by source";

  panel.innerHTML = `
    <div class="company-intelligence-header">
      <span>NEXORA ANALYSIS</span>
      <h3>PROJECT INTELLIGENCE</h3>
      <p>Preliminary project and commercial analysis.</p>
    </div>

    <div class="company-intelligence-content">

      <div class="company-info-item">
        <small>BUSINESS RELEVANCE</small>
        <strong>${escapeHTML(analysis.businessRelevance)}</strong>
      </div>

      <div class="company-info-item">
        <small>PROJECT COMPLEXITY</small>
        <strong>${escapeHTML(analysis.complexity)}</strong>
        <p>Complexity indicators detected: ${analysis.complexityEvidence}</p>
      </div>

      <div class="company-info-item">
        <small>COMMERCIAL SIGNAL</small>
        <strong>${escapeHTML(analysis.commercialSignal)}</strong>
        <p>${budgetText}</p>
      </div>

      <div class="company-info-item">
        <small>PROJECT SCOPE</small>
        <strong>${escapeHTML(analysis.scopeStatus)}</strong>
        <p>${escapeHTML(project.scopeOfWork || "No scope details published.")}</p>
      </div>

      <div class="company-info-item">
        <small>TECHNICAL REQUIREMENTS</small>
        <strong>${escapeHTML(analysis.technicalStatus)}</strong>
        <p>${escapeHTML(project.technicalRequirements || "No technical requirements published.")}</p>
      </div>

      <div class="company-info-item">
        <small>DETECTED TECHNOLOGY AREAS</small>
        ${technologyHTML}
      </div>

      <div class="company-info-item">
        <small>AVAILABLE PROCUREMENT DETAILS</small>
        <strong>
          ${analysis.availableDetails} / ${analysis.totalDetailFields}
        </strong>
      </div>

      <div class="company-info-item">
        <small>MISSING INFORMATION</small>
        <ul>${missingHTML}</ul>
      </div>

      <p>
        This is a preliminary rule-based assessment.
        It does not establish actual contract profitability,
        project value or technical feasibility.
      </p>

    </div>
  `;
}


// ==========================================
// END OF NEXORA HUNTER SCRIPT.JS
// ==========================================
