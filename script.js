
const STORAGE_KEY = "fis_prayer_requests_v1";

const form = document.getElementById("requestForm");
const requestType = document.getElementById("requestType");

const prayerMonth = document.getElementById("prayerMonth");
const formMsg = document.getElementById("formMsg");

const viewYear = document.getElementById("viewYear");
const viewMonth = document.getElementById("viewMonth");

const reportMonth = document.getElementById("reportMonth");
const reportTables = document.getElementById("reportTables");

const viewBtn = document.getElementById("viewBtn");
const printBtn = document.getElementById("printBtn");
const modeNote = document.getElementById("modeNote");

const MONTHS = [
  "January", "February", "March", "April",
  "May", "June", "July", "August",
  "September", "October", "November", "December"
];

// Get current local date
const today = new Date();

function getLocalMonth() {
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

const currentMonth = getLocalMonth();
prayerMonth.value = currentMonth;

// Get saved requests
function getRequests() {
  try {
    const data = JSON.parse(
      localStorage.getItem(STORAGE_KEY) || "[]"
    );

    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

// Save requests
function saveRequests(requests) {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify(requests)
  );
}

// Escape text before displaying it in HTML
function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[character]);
}

// Display line breaks safely
function formatText(value) {
  return escapeHTML(value).replace(/\r?\n/g, "<br>");
}

// Initialize year and month selectors
function initializeFilters() {
  const currentYear = today.getFullYear();
  const years = new Set([currentYear]);

  getRequests().forEach(request => {
    if (request.month && /^\d{4}-\d{2}$/.test(request.month)) {
      years.add(Number(request.month.slice(0, 4)));
    }
  });

  viewYear.innerHTML = [...years]
    .sort((a, b) => b - a)
    .map(year => `<option value="${year}">${year}</option>`)
    .join("");

  viewYear.value = String(currentYear);

  viewMonth.innerHTML = MONTHS.map((month, index) =>
    `<option value="${String(index + 1).padStart(2, "0")}">${month}</option>`
  ).join("");

  viewMonth.value = String(today.getMonth() + 1).padStart(2, "0");
}

// Update year selector after a new submission
function refreshYears() {
  const selectedYear = viewYear.value;
  const years = new Set([today.getFullYear()]);

  getRequests().forEach(request => {
    if (request.month && /^\d{4}-\d{2}$/.test(request.month)) {
      years.add(Number(request.month.slice(0, 4)));
    }
  });

  viewYear.innerHTML = [...years]
    .sort((a, b) => b - a)
    .map(year => `<option value="${year}">${year}</option>`)
    .join("");

  if ([...years].some(year => String(year) === selectedYear)) {
    viewYear.value = selectedYear;
  }
}

// Build report table
function buildTable(title, records, columns) {
  let html = `
    <h3 class="report-section-title">
      ${escapeHTML(title)}
    </h3>
    <table class="report-table">
      <thead>
        <tr>
          <th>S. No.</th>
          ${columns.map(column =>
            `<th>${escapeHTML(column.label)}</th>`
          ).join("")}
        </tr>
      </thead>
      <tbody>
  `;

  if (records.length === 0) {
    html += `
      <tr>
        <td colspan="${columns.length + 1}">
          No requests submitted.
        </td>
      </tr>
    `;
  } else {
    records.forEach((record, index) => {
      html += `
        <tr>
          <td>${index + 1}</td>
          ${columns.map(column =>
            `<td>${formatText(record[column.key] || "—")}</td>`
          ).join("")}
        </tr>
      `;
    });
  }

  html += `
      </tbody>
    </table>
  `;

  return html;
}

// Display monthly report
function displayReport() {
  const selectedMonth = `${viewYear.value}-${viewMonth.value}`;

  const monthlyRequests = getRequests().filter(
    request => request.month === selectedMonth
  );

  // Personal requests first
  const personalRequests = monthlyRequests.filter(
    request => request.type === "Personal"
  );

  // Region requests second
  const regionRequests = monthlyRequests.filter(
    request => request.type === "Region"
  );

  const [year, month] = selectedMonth.split("-");

  reportMonth.textContent =
    `${MONTHS[Number(month) - 1]} ${year}`;

  reportTables.innerHTML =
    buildTable(
      "1. Personal Prayer Points",
      personalRequests,
      [
        { key: "fullName", label: "Full Name" },
        { key: "category", label: "Category" },
        { key: "nativeCountry", label: "Native Country" },
        { key: "currentCity", label: "Current City in India" },
        { key: "course", label: "Course / Designation" },
        { key: "praising", label: "Praising Points" },
        { key: "prayer", label: "Prayer Points" }
      ]
    ) +
    buildTable(
      "2. Region Prayer Points",
      regionRequests,
      [
        { key: "state", label: "State" },
        { key: "city", label: "City" },
        { key: "praising", label: "Praising Points" },
        { key: "prayer", label: "Prayer Points" },
        { key: "submittedBy", label: "Submitted By" }
      ]
    );
}

// Submit new request
form.addEventListener("submit", function(event) {
  event.preventDefault();

  const type = requestType.value;
  const month = prayerMonth.value;

  if (!month || !type) {
    formMsg.textContent =
      "Please select the prayer month and request type.";
    return;
  }

  let record;

  // PERSONAL PRAYER REQUEST
  if (type === "Personal") {
    record = {
      id: Date.now(),
      type: "Personal",
      month,

      fullName:
        document.getElementById("fullName").value.trim(),

      category:
        document.getElementById("category").value,

      nativeCountry:
        document.getElementById("nativeCountry").value.trim(),

      currentCity:
        document.getElementById("currentCity").value.trim(),

      course:
        document.getElementById("course").value.trim(),

      praising:
        document.getElementById("personalPraising").value.trim(),

      prayer:
        document.getElementById("personalPrayer").value.trim()
    };

    if (
      !record.fullName ||
      !record.category ||
      !record.nativeCountry ||
      !record.currentCity ||
      !record.course
    ) {
      formMsg.textContent =
        "Please complete all required personal details.";
      return;
    }

  // REGION PRAYER REQUEST
  } else if (type === "Region") {
    record = {
      id: Date.now(),
      type: "Region",
      month,

      state:
        document.getElementById("state").value.trim(),

      city:
        document.getElementById("city").value.trim(),

      praising:
        document.getElementById("regionPraising").value.trim(),

      prayer:
        document.getElementById("regionPrayer").value.trim(),

      submittedBy:
        document.getElementById("submittedBy").value.trim()
    };

    if (
      !record.state ||
      !record.city ||
      !record.submittedBy
    ) {
      formMsg.textContent =
        "Please complete State, City and Submitted By.";
      return;
    }

  } else {
    formMsg.textContent =
      "Please select a prayer request type.";
    return;
  }

  // Save request
  try {
    const requests = getRequests();

    requests.push(record);
    saveRequests(requests);

    refreshYears();

    viewYear.value = month.slice(0, 4);
    viewMonth.value = month.slice(5, 7);

    displayReport();

    form.reset();

    prayerMonth.value = currentMonth;

    // Hide both sections and update required fields
    requestType.dispatchEvent(
      new Event("change", { bubbles: true })
    );

    formMsg.textContent =
      "Your prayer request has been saved successfully.";

  } catch (error) {
    formMsg.textContent =
      "Unable to save the request. Please check your browser storage.";
  }
});

// View button
viewBtn.addEventListener("click", displayReport);

// PDF / Print button
printBtn.addEventListener("click", function() {
  displayReport();
  window.print();
});

// Initial setup
initializeFilters();
displayReport();

if (modeNote) {
  modeNote.textContent =
    "Demo mode: requests are saved only in this browser. They are not shared with other members.";
}
