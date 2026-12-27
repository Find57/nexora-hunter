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

  const numericBudget = Number(
    String(rawBudget).replace(/[^0-9.]/g, "")
  );

  return {
    id: String(id || ""),
    title: String(title || "Untitled Procurement Notice"),
    description: String(
      description || "No additional description published."
    ),
    sector: sector.label,
    sectorId: sector.id,
    country: String(country || "Not specified"),
    deadline: String(deadline || "Not disclosed"),
    noticeType: String(noticeType || "Not specified"),
    projectName: String(projectName || "Not specified"),
    reference: String(reference || "Not disclosed"),
    contactName: String(contactName || "Not disclosed"),
    contactEmail: String(contactEmail || "Not disclosed"),
    budget:
      rawBudget !== "" && Number.isFinite(numericBudget)
        ? numericBudget
        : null,
    sourceLink: getOfficialSource(record)
  };
}

async function fetchSectorNotices(sector) {
  const url = new URL(API_URL);

  url.searchParams.set("sector", sector.id);

  const controller = new AbortController();

  const timeout = setTimeout(
    () => controller.abort(),
    25000
  );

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
  if (error.name === "AbortError") {
    return "Request timed out.";
  }

  if (error instanceof TypeError) {
    return "Network or CORS restriction blocked the request.";
  }

  return error.message || "Unknown connection error.";
}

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

function displayOpportunities() {
  const minimumBudget = Number(minValue.value);
  const selectedSector = projectSector.value;

  const filtered = allOpportunities.filter(project => {
    const matchesSector =
      selectedSector === "all" ||
      project.sectorId === selectedSector;

    const matchesBudget =
      project.budget === null ||
      project.budget >= minimumBudget;

    return matchesSector && matchesBudget;
  });

  if (filtered.length === 0) {
    opportunityResults.innerHTML = `
      <div class="empty-state">
        <h3>NO MATCHING OPPORTUNITIES</h3>
        <p>Try another sector or run a new scan.</p>
      </div>
    `;

    return;
  }

  opportunityResults.innerHTML = filtered.map((project, index) => {
    const budgetText = project.budget === null
      ? "Budget: Not Disclosed by Source"
      : "Budget: $" + project.budget.toLocaleString("en-US");

    const sourceLink = project.sourceLink
      ? `<a class="source-link" href="${escapeHTML(project.sourceLink)}" target="_blank" rel="noopener noreferrer">OFFICIAL SOURCE ↗</a>`
      : "";

    return `
      <article class="opportunity-card">
        <span>WORLD BANK PROCUREMENT NOTICE</span>
        <h3>${escapeHTML(project.title)}</h3>
        <p>${escapeHTML(project.description)}</p>
        <p>Sector: ${escapeHTML(project.sector)}</p>
        <p>Country: ${escapeHTML(project.country)}</p>
        <p>Deadline: ${escapeHTML(project.deadline)}</p>
        <strong>${budgetText}</strong>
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
        const project = filtered[
          Number(button.dataset.project)
        ];

        if (project) {
          openProjectDetails(project);
        }
      });
    });
}

function openProjectDetails(project) {
  detailTitle.textContent = project.title;

  detailDescription.textContent =
    "DESCRIPTION: " + project.description +
    "\n\nCOUNTRY: " + project.country +
    "\n\nSECTOR: " + project.sector +
    "\n\nNOTICE TYPE: " + project.noticeType +
    "\n\nDEADLINE: " + project.deadline +
    "\n\nPROJECT: " + project.projectName +
    "\n\nREFERENCE: " + project.reference +
    "\n\nCONTACT NAME: " + project.contactName +
    "\n\nCONTACT EMAIL: " + project.contactEmail;

  detailBudget.textContent =
    project.budget === null
      ? "Not Disclosed by Source"
      : "$" + project.budget.toLocaleString("en-US");

  detailSector.textContent = project.sector;

  if (project.sourceLink) {
    detailSource.href = project.sourceLink;
    detailSource.hidden = false;
  } else {
    detailSource.hidden = true;
    detailSource.removeAttribute("href");
  }

  projectDetailPanel.hidden = false;

  projectDetailPanel.scrollIntoView({
    behavior: "smooth",
    block: "start"
  });
}

scanButton.addEventListener("click", async () => {
  scanButton.disabled = true;
  scanButton.textContent = "SCANNING...";

  try {
    await fetchAllOpportunities();
  } catch (error) {
    console.error("NEXORA HUNTER error:", error);

    scannerStatus.textContent = "SYSTEM ERROR";

    opportunityResults.innerHTML = `
      <div class="empty-state">
        <h3>SYSTEM ERROR</h3>
        <p>${escapeHTML(getErrorMessage(error))}</p>
      </div>
    `;
  } finally {
    scanButton.disabled = false;
    scanButton.textContent = "START GLOBAL SCAN";
  }
});

applyFilter.addEventListener("click", () => {
  displayOpportunities();

  filterStatus.textContent =
    "Filters applied to " + allOpportunities.length +
    " collected notices.";
});

closeProjectDetails.addEventListener("click", () => {
  projectDetailPanel.hidden = true;
});

displayOpportunities();
