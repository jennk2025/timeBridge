const zones = [
  ["Asia/Seoul", "Seoul · South Korea"],
  ["America/Chicago", "Austin / Chicago · United States"],
  ["America/Los_Angeles", "Los Angeles · United States"],
  ["America/New_York", "New York · United States"],
  ["Europe/London", "London · United Kingdom"],
  ["Europe/Berlin", "Berlin · Germany"],
  ["Europe/Paris", "Paris · France"],
  ["Asia/Tokyo", "Tokyo · Japan"],
  ["Asia/Shanghai", "Shanghai / Beijing · China"],
  ["Asia/Singapore", "Singapore"],
  ["Australia/Sydney", "Sydney · Australia"]
];

const LOCATION_API = "https://geocoding-api.open-meteo.com/v1/search";
const locationLabels = new Map(zones);

let participantId = 0;
let lastMeeting = null;


function goPlanner() {
  document.getElementById("planner").scrollIntoView({
    behavior: "smooth"
  });
}


function editMeeting() {
  goPlanner();

  window.setTimeout(() => {
    document.getElementById("date").focus({
      preventScroll: true
    });
  }, 500);
}


function today() {
  const now = new Date();

  const local = new Date(
    now.getTime() - now.getTimezoneOffset() * 60000
  );

  return local.toISOString().slice(0, 10);
}


document.getElementById("date").value = today();


function minutesToClock(value) {
  const minutes = Number(value) % 1440;
  const hour = Math.floor(minutes / 60);
  const minute = minutes % 60;

  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}


function syncComfortEditor(editor) {
  if (!editor) {
    return;
  }

  editor.querySelectorAll('input[type="range"]').forEach(input => {
    const output = input.closest("label").querySelector("output");

    output.value = minutesToClock(input.value);
  });

  resetSlotProfile(editor);
}


function comfortInputValue(editor, selector, fallback) {
  const input = editor.querySelector(selector);

  return input ? timeToMinutes(input.value, fallback) : fallback;
}


function profileFromRanges(editor) {
  const safeStart = comfortInputValue(editor, ".safe-start, #safeStart", 480);
  const safeEnd = comfortInputValue(editor, ".safe-end, #safeEnd", 1320);
  const earlyStart = comfortInputValue(editor, ".possible-early-start, #possibleEarlyStart", 360);
  const earlyEnd = comfortInputValue(editor, ".possible-early-end, #possibleEarlyEnd", 480);
  const lateStart = comfortInputValue(editor, ".possible-late-start, #possibleLateStart", 1320);
  const lateEnd = comfortInputValue(editor, ".possible-late-end, #possibleLateEnd", 120);

  return Array.from({ length: 48 }, (_, index) => {
    const minute = index * 30;

    if (minutesInRange(minute, safeStart, safeEnd)) {
      return "safe";
    }

    if (
      minutesInRange(minute, earlyStart, earlyEnd)
      || minutesInRange(minute, lateStart, lateEnd)
    ) {
      return "possible";
    }

    return "unavailable";
  });
}


function renderSlotProfile(editor, states) {
  const grid = editor.querySelector(".slot-grid");
  const hidden = editor.querySelector(".custom-slots");
  const slotEditor = editor.querySelector(".slot-editor");
  const status = editor.querySelector(".slot-status");

  if (!grid || !hidden) {
    return;
  }

  grid.innerHTML = "";
  hidden.value = JSON.stringify(states);

  if (status) {
    const customized = slotEditor?.dataset.customized === "true";

    status.textContent = customized
      ? "Custom schedule · saved"
      : "30-minute blocks · from ranges";
    status.classList.toggle("customized", customized);
  }

  states.forEach((state, index) => {
    const button = document.createElement("button");
    const start = minutesToClock(index * 30);
    const end = minutesToClock((index + 1) * 30);

    button.type = "button";
    button.className = `slot-segment ${state}`;
    const stateLabel = state[0].toUpperCase() + state.slice(1);

    button.dataset.tooltip = `${start}–${end} · ${stateLabel}`;
    button.title = `${start}–${end} · ${stateLabel}`;
    button.setAttribute("aria-label", `${start} to ${end}: ${stateLabel}`);
    button.addEventListener("click", () => {
      const order = ["safe", "possible", "unavailable"];
      const next = order[(order.indexOf(states[index]) + 1) % order.length];

      states[index] = next;
      editor.querySelector(".slot-editor").dataset.customized = "true";
      renderSlotProfile(editor, states);
    });

    grid.appendChild(button);
  });
}


function resetSlotProfile(editor) {
  if (!editor || !editor.querySelector(".slot-grid")) {
    return;
  }

  editor.querySelector(".slot-editor").dataset.customized = "false";
  renderSlotProfile(editor, profileFromRanges(editor));
}


function readSlotProfile(editor) {
  const slotEditor = editor.querySelector(".slot-editor");
  const hidden = editor.querySelector(".custom-slots");

  if (!slotEditor || slotEditor.dataset.customized !== "true" || !hidden.value) {
    return null;
  }

  try {
    const slots = JSON.parse(hidden.value);

    return (
      Array.isArray(slots)
      && slots.length === 48
      && slots.every(state => ["safe", "possible", "unavailable"].includes(state))
    ) ? slots : null;
  } catch (error) {
    return null;
  }
}


function slotProfileGradient(slots) {
  const colors = {
    safe: "rgba(49, 213, 180, .32)",
    possible: "rgba(229, 166, 38, .25)",
    unavailable: "transparent"
  };
  const stops = slots.flatMap((state, index) => {
    const start = (index / 48) * 100;
    const end = ((index + 1) / 48) * 100;
    const color = colors[state] || "transparent";

    return [`${color} ${start}%`, `${color} ${end}%`];
  });

  return `linear-gradient(to right, ${stops.join(",")})`;
}


function addParticipant() {
  participantId++;

  const card = document.createElement("div");

  card.className = "participant";
  card.dataset.id = participantId;

  card.innerHTML = `
    <div class="participant-top">

      <strong>
        Location ${participantId}
      </strong>

      <button
        class="remove"
        type="button"
        onclick="removeParticipant(this)"
      >
        ×
      </button>

    </div>

    <div class="location-search">
      <div class="location-query-grid">
        <label>
          Country
          <input class="location-country" type="text" maxlength="80" placeholder="Germany">
        </label>

        <label>
          City
          <input class="location-city" type="search" maxlength="80" placeholder="Search a city">
        </label>

        <button
          class="search-location"
          type="button"
          onclick="searchParticipantLocation(this)"
        >
          Search
        </button>
      </div>

      <input class="participant-zone" type="hidden">
      <div class="location-results"></div>
      <div class="selected-location"></div>

      <details class="comfort-settings location-comfort">
        <summary>
          <span class="summary-icon">◷</span>
          <span class="summary-copy">
            <strong>Availability</strong>
            <small>Optional · recommended hours are set</small>
          </span>
          <span class="summary-chevron" aria-hidden="true">⌄</span>
        </summary>
        <p class="availability-intro">Choose when this location is comfortable to meet.</p>
        <div class="availability-guide" aria-label="Availability levels">
          <div class="availability-level safe-level"><i></i><span><strong>Safe</strong><small>Best time</small></span></div>
          <div class="availability-level possible-level"><i></i><span><strong>Possible</strong><small>Okay if needed</small></span></div>
          <div class="availability-level unavailable-level"><i></i><span><strong>Unavailable</strong><small>Avoid</small></span></div>
        </div>
        <details class="range-editor">
          <summary>Advanced · set time ranges</summary>
          <div class="comfort-editor">
          <div class="rule-row safe-rule">
            <div class="rule-name"><i></i><span>Safe</span><small>Best meeting hours</small></div>
            <label>Start <output>08:00</output><input class="safe-start" type="range" min="0" max="1410" step="30" value="480" oninput="syncComfortEditor(this.closest('.comfort-settings'))"></label>
            <label>End <output>22:00</output><input class="safe-end" type="range" min="0" max="1410" step="30" value="1320" oninput="syncComfortEditor(this.closest('.comfort-settings'))"></label>
          </div>
          <div class="rule-row possible-rule">
            <div class="rule-name"><i></i><span>Possible early</span><small>Usable if needed</small></div>
            <label>Start <output>06:00</output><input class="possible-early-start" type="range" min="0" max="1410" step="30" value="360" oninput="syncComfortEditor(this.closest('.comfort-settings'))"></label>
            <label>End <output>08:00</output><input class="possible-early-end" type="range" min="0" max="1410" step="30" value="480" oninput="syncComfortEditor(this.closest('.comfort-settings'))"></label>
          </div>
          <div class="rule-row possible-rule">
            <div class="rule-name"><i></i><span>Possible late</span><small>Can cross midnight</small></div>
            <label>Start <output>22:00</output><input class="possible-late-start" type="range" min="0" max="1410" step="30" value="1320" oninput="syncComfortEditor(this.closest('.comfort-settings'))"></label>
            <label>End <output>02:00</output><input class="possible-late-end" type="range" min="0" max="1410" step="30" value="120" oninput="syncComfortEditor(this.closest('.comfort-settings'))"></label>
          </div>
          </div>
        </details>

        <div class="slot-editor" data-customized="false">
          <div class="slot-editor-heading">
            <div><strong>Adjust specific times</strong><small>Tap a block to change its status.</small></div>
            <button type="button" onclick="resetSlotProfile(this.closest('.comfort-settings'))">Reset from ranges</button>
          </div>
          <div class="slot-toolbar">
            <div class="slot-legend"><span class="safe-key">Safe</span><span class="possible-key">Possible</span><span class="unavailable-key">Unavailable</span></div>
            <span class="slot-status">30-minute blocks</span>
          </div>
          <div class="slot-timeline">
            <div class="slot-hours"><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></div>
            <div class="slot-grid" aria-label="Location 30-minute availability"></div>
          </div>
          <input class="custom-slots" type="hidden">
        </div>
      </details>
    </div>
  `;

  document
    .getElementById("participants")
    .appendChild(card);

  resetSlotProfile(card.querySelector(".comfort-settings"));

  card.querySelector(".location-city").addEventListener("keydown", event => {
    if (event.key === "Enter") {
      event.preventDefault();
      searchParticipantLocation(card.querySelector(".search-location"));
    }
  });

  card.querySelectorAll(".location-country, .location-city").forEach(input => {
    input.addEventListener("input", () => {
      clearSelectedLocation(card.querySelector(".location-search"));
    });
  });
}


function removeParticipant(button) {
  const cards = document.querySelectorAll(".participant");

  if (cards.length <= 1) {
    showError("Keep at least one location.");
    return;
  }

  button.closest(".participant").remove();

  clearError();
}


function showError(message) {
  const box = document.getElementById("error");

  box.textContent = message;
  box.classList.add("show");
}


function clearError() {
  const box = document.getElementById("error");

  box.textContent = "";
  box.classList.remove("show");
}


function resetPlanner() {
  document.getElementById("organizerZone").value = "";
  delete document.getElementById("organizerZone").dataset.label;
  document.getElementById("organizerCountry").value = "";
  document.getElementById("organizerCity").value = "";
  document.getElementById("organizerLocationResults").innerHTML = "";
  document.getElementById("organizerSelectedLocation").innerHTML = "";
  document.getElementById("organizerSelectedLocation").classList.remove("show");

  document.getElementById("date").value = today();

  document.getElementById("duration").value = "60";

  document.getElementById("start").value = "18:00";
  document.getElementById("safeStart").value = "480";
  document.getElementById("safeEnd").value = "1320";
  document.getElementById("possibleEarlyStart").value = "360";
  document.getElementById("possibleEarlyEnd").value = "480";
  document.getElementById("possibleLateStart").value = "1320";
  document.getElementById("possibleLateEnd").value = "120";
  syncComfortEditor(document.querySelector(".comfort-settings"));

  document.getElementById("participants").innerHTML = "";

  document
    .getElementById("results")
    .classList.remove("show");

  document.getElementById("resultContent").innerHTML = "";
  document.getElementById("emailDraft").value = "";
  document.getElementById("copyStatus").textContent = "";

  participantId = 0;
  lastMeeting = null;

  addParticipant();

  clearError();
}


function localDateFromWallTime(
  dateText,
  timeText,
  timeZone
) {
  const [year, month, day] =
    dateText.split("-").map(Number);

  const [hour, minute] =
    timeText.split(":").map(Number);

  let utc = Date.UTC(
    year,
    month - 1,
    day,
    hour,
    minute
  );

  for (let i = 0; i < 4; i++) {
    const parts = new Intl.DateTimeFormat(
      "en-CA",
      {
        timeZone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23"
      }
    ).formatToParts(new Date(utc));

    const values = {};

    parts.forEach(
      part => values[part.type] = part.value
    );

    const shown = Date.UTC(
      Number(values.year),
      Number(values.month) - 1,
      Number(values.day),
      Number(values.hour),
      Number(values.minute)
    );

    const wanted = Date.UTC(
      year,
      month - 1,
      day,
      hour,
      minute
    );

    const difference = wanted - shown;

    if (difference === 0) {
      break;
    }

    utc += difference;
  }

  return new Date(utc);
}


function formatInZone(
  date,
  timeZone
) {
  return new Intl.DateTimeFormat(
    "en-US",
    {
      timeZone,
      weekday: "short",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23"
    }
  ).format(date);
}


function zoneLabel(zone) {
  return locationLabels.get(zone) || zone;
}


function findMeeting() {
  clearError();

  const date =
    document.getElementById("date").value;

  const start =
    document.getElementById("start").value;

  const duration =
    Number(
      document.getElementById("duration").value
    );

  const organizerZone =
    document.getElementById("organizerZone").value;


  if (!date || !start) {
    showError(
      "Choose a meeting date and start time."
    );

    return;
  }


  if (!organizerZone) {
    showError(
      "Choose the organizer location."
    );

    return;
  }


  if (!Number.isFinite(duration) || duration < 1 || duration > 1440) {
    showError(
      "Enter a meeting duration between 1 and 1,440 minutes."
    );

    return;
  }


  const participantCards = [
    ...document.querySelectorAll(".participant")
  ];

  const participants = [];


  for (const [index, card] of participantCards.entries()) {
    const zoneInput = card.querySelector(".participant-zone");
    const zone = zoneInput.value;

    if (!zone) {
      showError(
        `Choose a country or region for Location ${index + 1}.`
      );

      return;
    }


    participants.push({
      name: `Location ${index + 1}`,
      zone,
      label: zoneInput.dataset.label || zoneLabel(zone),
      comfort: {
        safeStart: card.querySelector(".safe-start").value,
        safeEnd: card.querySelector(".safe-end").value,
        possibleEarlyStart: card.querySelector(".possible-early-start").value,
        possibleEarlyEnd: card.querySelector(".possible-early-end").value,
        possibleLateStart: card.querySelector(".possible-late-start").value,
        possibleLateEnd: card.querySelector(".possible-late-end").value,
        slots: readSlotProfile(card.querySelector(".comfort-settings"))
      }
    });
  }


  const startDate =
    localDateFromWallTime(
      date,
      start,
      organizerZone
    );


  const endDate =
    new Date(
      startDate.getTime()
      +
      duration * 60000
    );


  const people = [
    {
      name: "Organizer",
      zone: organizerZone,
      label: document.getElementById("organizerZone").dataset.label || zoneLabel(organizerZone),
      role: "Organizer",
      comfort: {
        safeStart: document.getElementById("safeStart").value,
        safeEnd: document.getElementById("safeEnd").value,
        possibleEarlyStart: document.getElementById("possibleEarlyStart").value,
        possibleEarlyEnd: document.getElementById("possibleEarlyEnd").value,
        possibleLateStart: document.getElementById("possibleLateStart").value,
        possibleLateEnd: document.getElementById("possibleLateEnd").value,
        slots: readSlotProfile(document.querySelector(".comfort-settings"))
      }
    },

    ...participants.map(
      person => ({
        ...person,
        role: "Safe"
      })
    )
  ];

  const invalidComfort = people.find(
    person => !comfortRulesAreValid(person.comfort)
  );

  if (invalidComfort) {
    showError(
      `${invalidComfort.name} has overlapping or empty Safe/Possible ranges.`
    );
    return;
  }


  const allCandidates = Array.from({ length: 96 }, (_, index) => {
    const minutes = index * 15;
    const timeText = `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
    const candidate = localDateFromWallTime(date, timeText, organizerZone);
    return evaluateMeetingCandidate(
      candidate,
      timeText,
      duration,
      people,
      startDate
    );
  });

  const rankedCandidates = allCandidates.sort(compareMeetingCandidates);
  const hasWorkableOverlap = rankedCandidates.some(
    candidate => candidate.unavailableCount === 0
  );
  const everyoneUnavailable = rankedCandidates[0].unavailableCount === people.length;
  const suggestions = selectDiverseTopCandidates(
    rankedCandidates,
    duration,
    3
  );
  const recommendationTitle = hasWorkableOverlap
    ? "Top 3 times across the full day"
    : "Closest alternatives";
  const recommendationKicker = hasWorkableOverlap
    ? "Smart suggestions"
    : "No workable overlap";
  const recommendationNote = hasWorkableOverlap
    ? "Ranked every 15 minutes by conflict duration, comfort, fairness, and useful spacing. Only brief start/end boundary conflicts within the adaptive tolerance remain workable."
    : everyoneUnavailable
      ? "Every location is Unavailable throughout the day. Change the date or availability profiles."
      : "Every candidate includes at least one Unavailable location. These are fallback options, not recommendations.";

  const currentScore = meetingScore(startDate, people, duration);

  const suggestionCards = suggestions.map((suggestion, index) => `
    <button
      class="suggestion-card ${suggestion.timeText === start ? "selected" : ""}"
      type="button"
      onclick="applySuggestion('${date}', '${suggestion.timeText}')"
    >
      <span>${hasWorkableOverlap ? `Top ${index + 1}${index === 0 ? " · Recommended" : ""}` : `Alternative ${index + 1}`}${suggestion.timeText === start ? " · Selected" : ""}</span>
      <strong>${escapeHtml(formatInZone(suggestion.candidate, organizerZone))}</strong>
      <small>${suggestion.summary} · ${suggestion.score}% fit</small>
    </button>
  `).join("");


  const rows =
    people.map(
      person => {
        const state = meetingComfortState(startDate, duration, person);

        return `
        <tr>

          <td>

            <strong>
              ${escapeHtml(person.name)}
            </strong>

            <br>

            <span
              style="
                color:#73788c;
                font-size:11px;
              "
            >
              ${escapeHtml(
                person.label || zoneLabel(person.zone)
              )}
            </span>

          </td>


          <td>

            ${escapeHtml(
              formatInZone(
                startDate,
                person.zone
              )
            )}

            –

            ${escapeHtml(
              formatInZone(
                endDate,
                person.zone
              )
            )}

          </td>


          <td>
            ${escapeHtml(person.zone)}
          </td>


          <td>

            <span class="status ${state.className}">
              ${state.label}
            </span>

          </td>

        </tr>
      `;
      }
    ).join("");


  const timelineRows = people.map(person => {
    const clock = localClock(startDate, person.zone);
    const position = ((clock.hour + clock.minute / 60) / 24) * 100;
    const state = meetingComfortState(startDate, duration, person);
    const safeStartMinutes = timeToMinutes(person.comfort?.safeStart, 8 * 60);
    const safeEndMinutes = timeToMinutes(person.comfort?.safeEnd, 22 * 60);
    const safeStartPercent = (safeStartMinutes / 1440) * 100;
    const safeEndPercent = (safeEndMinutes / 1440) * 100;
    const workHoursBackground = Array.isArray(person.comfort?.slots)
      ? slotProfileGradient(person.comfort.slots)
      : safeStartMinutes <= safeEndMinutes
        ? `linear-gradient(to right, transparent 0 ${safeStartPercent}%, rgba(49, 213, 180, .26) ${safeStartPercent}% ${safeEndPercent}%, transparent ${safeEndPercent}% 100%)`
        : `linear-gradient(to right, rgba(49, 213, 180, .26) 0 ${safeEndPercent}%, transparent ${safeEndPercent}% ${safeStartPercent}%, rgba(49, 213, 180, .26) ${safeStartPercent}% 100%)`;

    return `
      <div class="timeline-row">
        <div class="timeline-label">
          <strong>${escapeHtml((person.label || zoneLabel(person.zone)).split(" · ")[0])}</strong>
          <span>${String(clock.hour).padStart(2, "0")}:${String(clock.minute).padStart(2, "0")}</span>
        </div>
        <div class="timeline-track">
          <span class="work-hours" style="background:${workHoursBackground}"></span>
          <i
            class="time-marker ${state.className}"
            style="left:${position}%"
          ></i>
        </div>
      </div>
    `;
  }).join("");


  document
    .getElementById("resultContent")
    .innerHTML = `
      ${!hasWorkableOverlap ? `
        <section class="no-overlap-banner" role="alert">
          <div class="no-overlap-icon">!</div>
          <div>
            <span>No workable overlap found</span>
            <h3>${everyoneUnavailable ? "Everyone is unavailable on this date." : "At least one location is unavailable in every slot."}</h3>
            <p>Try another date, shorten the meeting, or adjust a location’s Safe / Possible profile.</p>
          </div>
          <button type="button" onclick="editMeeting()">Adjust meeting</button>
        </section>
      ` : ""}

      <section class="recommendation-board">
        <div class="recommendation-heading">
          <div>
            <span class="recommendation-kicker">${recommendationKicker}</span>
            <h3>${recommendationTitle}</h3>
            <p class="recommendation-note">
              ${recommendationNote}
            </p>
            <div class="ranking-criteria">
              <span>1 · Minimize conflict minutes</span>
              <span>2 · Reduce possible minutes</span>
              <span>3 · Balance everyone</span>
            </div>
          </div>
          <div class="fit-score">
            <strong>${currentScore}</strong>
            <span>% fit</span>
          </div>
        </div>

        <div class="suggestion-grid">
          ${suggestionCards}
        </div>
      </section>

      <div class="result-card">

        <div class="result-head">

          <div>

            <strong>
              Selected time
            </strong>

            <small>
              ${escapeHtml(
                formatInZone(
                  startDate,
                  organizerZone
                )
              )}
              · organizer time
            </small>

          </div>


          <div class="result-head-actions">
            <span class="safe-badge">
              ${currentScore}% team fit
            </span>

            <button
              class="edit-meeting"
              type="button"
              onclick="editMeeting()"
            >
              Edit meeting
            </button>
          </div>

        </div>


        <div style="overflow-x:auto;">

          <table>

            <thead>

              <tr>
                <th>Location</th>
                <th>Local meeting time</th>
                <th>Time zone</th>
                <th>Status</th>
              </tr>

            </thead>

            <tbody>
              ${rows}
            </tbody>

          </table>

        </div>

      </div>

      <section class="timeline-card">
        <div class="timeline-heading">
          <div>
            <span class="recommendation-kicker">Local day snapshot</span>
            <h3>See everyone’s day at a glance</h3>
          </div>
          <div class="timeline-legend">
            <span>
              <i></i>
              Each location’s Safe / Possible profile
            </span>
          </div>
        </div>

        <div class="timeline-scale">
          <span>00</span><span>06</span><span>12</span><span>18</span><span>24</span>
        </div>

        <div class="timeline-list">
          ${timelineRows}
        </div>
      </section>
    `;


  lastMeeting = {
    startDate,
    endDate,
    duration,
    organizerZone,
    people
  };

  const emailComposer = document.querySelector(".email-composer");

  emailComposer.classList.toggle("blocked", !hasWorkableOverlap);

  if (hasWorkableOverlap) {
    updateEmailDraft();
  } else {
    document.getElementById("emailDraft").value = "";
  }


  const results =
    document.getElementById("results");


  results.classList.add("show");


  results.scrollIntoView({
    behavior: "smooth",
    block: "start"
  });
}


async function findLocations(country, city) {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 8000);
  const parameters = new URLSearchParams({
    name: city,
    count: "20",
    language: "en",
    format: "json"
  });

  let response;

  try {
    response = await fetch(`${LOCATION_API}?${parameters}`, {
      method: "GET",
      mode: "cors",
      credentials: "omit",
      referrerPolicy: "no-referrer",
      signal: controller.signal
    });
  } finally {
    window.clearTimeout(timeout);
  }

  if (!response.ok) {
    throw new Error("Location search failed");
  }

  const data = await response.json();

  const seen = new Set();

  return (Array.isArray(data.results) ? data.results : [])
    .filter(result => {
      const nation = result.country || "";
      const key = `${result.name}|${result.admin1 || ""}|${result.country || ""}|${result.timezone}`;
      const valid = (
        (!country || cleanCountry(nation).includes(cleanCountry(country)))
        && typeof result.name === "string"
        && result.name.length <= 120
        && isValidTimeZone(result.timezone)
        && !seen.has(key)
      );

      if (valid) {
        seen.add(key);
      }

      return valid;
    })
    .sort((a, b) => {
      const aExact = a.name.toLowerCase() === city.toLowerCase();
      const bExact = b.name.toLowerCase() === city.toLowerCase();

      return Number(bExact) - Number(aExact);
    });
}


function cleanCountry(value) {
  const text = String(value).trim().toLowerCase();
  const aliases = {
    korea: "south korea",
    "republic of korea": "south korea",
    usa: "united states",
    us: "united states",
    america: "united states",
    uk: "united kingdom"
  };

  return aliases[text] || text;
}


function isValidTimeZone(value) {
  if (
    typeof value !== "string"
    || value.length > 80
    || !/^[A-Za-z_+-]+(?:\/[A-Za-z0-9_+.-]+)+$/.test(value)
  ) {
    return false;
  }

  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value }).format();
    return true;
  } catch (error) {
    return false;
  }
}


function renderLocationResults(results, resultsBox, zoneInput, selectedBox) {
  resultsBox.innerHTML = "";

  if (results.length === 0) {
    resultsBox.innerHTML = `
      <div class="location-message">
        No matching locations found. Check the country and city spelling.
      </div>
    `;
    return;
  }

  results.slice(0, 8).forEach(result => {
    const label = [result.name, result.admin1, result.country]
      .filter(Boolean)
      .join(" · ");

    const button = document.createElement("button");

    button.className = "location-result";
    button.type = "button";
    button.innerHTML = `
      <span>
        <strong>${escapeHtml(result.name)}</strong>
        <small>${escapeHtml([result.admin1, result.country].filter(Boolean).join(" · "))}</small>
      </span>
      <em>${escapeHtml(result.timezone)}</em>
    `;

    button.addEventListener("click", () => {
      zoneInput.value = result.timezone;
      zoneInput.dataset.label = label;
      locationLabels.set(result.timezone, label);
      selectedBox.innerHTML = `
        <span>Selected</span>
        <strong>${escapeHtml(label)}</strong>
        <small>${escapeHtml(result.timezone)}</small>
      `;
      selectedBox.classList.add("show");
      resultsBox.innerHTML = "";

      const comfortSettings = selectedBox
        .closest(".location-search")
        ?.querySelector(".comfort-settings");

      if (comfortSettings) {
        comfortSettings.open = true;
        comfortSettings.scrollIntoView({
          behavior: "smooth",
          block: "nearest"
        });
      }

      clearError();
    });

    resultsBox.appendChild(button);
  });
}


async function runLocationSearch(countryInput, cityInput, zoneInput, resultsBox, selectedBox) {
  const country = countryInput.value.trim();
  const city = cityInput.value.trim();

  if (city.length < 2 || city.length > 80 || country.length > 80) {
    resultsBox.innerHTML = `
      <div class="location-message">
        Enter 2–80 characters for the city and up to 80 for the country.
      </div>
    `;
    cityInput.focus();
    return;
  }

  zoneInput.value = "";
  delete zoneInput.dataset.label;
  selectedBox.classList.remove("show");
  resultsBox.innerHTML = `<div class="location-message loading">Searching locations…</div>`;

  try {
    const results = await findLocations(country, city);
    renderLocationResults(results, resultsBox, zoneInput, selectedBox);
  } catch (error) {
    resultsBox.innerHTML = `
      <div class="location-message error-message">
        Location search failed. Please try again.
      </div>
    `;
  }
}


function searchOrganizerLocation() {
  runLocationSearch(
    document.getElementById("organizerCountry"),
    document.getElementById("organizerCity"),
    document.getElementById("organizerZone"),
    document.getElementById("organizerLocationResults"),
    document.getElementById("organizerSelectedLocation")
  );
}


function quickLocation(country, city) {
  document.getElementById("organizerCountry").value = country;
  document.getElementById("organizerCity").value = city;
  searchOrganizerLocation();
}


function searchParticipantLocation(button) {
  const search = button.closest(".location-search");

  runLocationSearch(
    search.querySelector(".location-country"),
    search.querySelector(".location-city"),
    search.querySelector(".participant-zone"),
    search.querySelector(".location-results"),
    search.querySelector(".selected-location")
  );
}


function clearSelectedLocation(search) {
  const zoneInput = search.querySelector('.participant-zone, #organizerZone');
  const selectedBox = search.querySelector(".selected-location");

  zoneInput.value = "";
  delete zoneInput.dataset.label;
  selectedBox.innerHTML = "";
  selectedBox.classList.remove("show");
}


function localClock(date, timeZone) {
  const parts = new Intl.DateTimeFormat(
    "en-US",
    {
      timeZone,
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23"
    }
  ).formatToParts(date);

  const values = {};

  parts.forEach(part => {
    values[part.type] = part.value;
  });

  return {
    hour: Number(values.hour),
    minute: Number(values.minute)
  };
}


function comfortState(date, person) {
  const clock = localClock(date, person.zone);
  const localMinutes = clock.hour * 60 + clock.minute;
  const comfort = person.comfort || {};

  if (Array.isArray(comfort.slots) && comfort.slots.length === 48) {
    const slotState = comfort.slots[Math.floor(localMinutes / 30)];

    if (slotState === "safe") {
      return { label: "Safe", className: "comfortable", score: 100 };
    }

    if (slotState === "possible") {
      return { label: "Possible", className: "possible", score: 60 };
    }

    return { label: "Unavailable", className: "late", score: 0 };
  }

  const safeStart = timeToMinutes(comfort.safeStart, 8 * 60);
  const safeEnd = timeToMinutes(comfort.safeEnd, 22 * 60);
  const possibleEarlyStart = timeToMinutes(comfort.possibleEarlyStart, 6 * 60);
  const possibleEarlyEnd = timeToMinutes(comfort.possibleEarlyEnd, 8 * 60);
  const possibleLateStart = timeToMinutes(comfort.possibleLateStart, 22 * 60);
  const possibleLateEnd = timeToMinutes(comfort.possibleLateEnd, 2 * 60);

  if (minutesInRange(localMinutes, safeStart, safeEnd)) {
    return { label: "Safe", className: "comfortable", score: 100 };
  }

  if (
    minutesInRange(localMinutes, possibleEarlyStart, possibleEarlyEnd)
    || minutesInRange(localMinutes, possibleLateStart, possibleLateEnd)
  ) {
    return { label: "Possible", className: "possible", score: 60 };
  }

  return { label: "Unavailable", className: "late", score: 0 };
}


function timeToMinutes(value, fallback) {
  if (!value) {
    return fallback;
  }

  if (!String(value).includes(":")) {
    const minutes = Number(value);

    return Number.isFinite(minutes) ? minutes : fallback;
  }

  const [hour, minute] = String(value).split(":").map(Number);

  return hour * 60 + minute;
}


function minutesInRange(value, start, end) {
  if (start <= end) {
    return value >= start && value < end;
  }

  return value >= start || value < end;
}


function comfortRulesAreValid(comfort) {
  if (
    Array.isArray(comfort.slots)
    && comfort.slots.length === 48
    && comfort.slots.every(
      state => ["safe", "possible", "unavailable"].includes(state)
    )
  ) {
    return true;
  }

  const ranges = [
    [timeToMinutes(comfort.safeStart), timeToMinutes(comfort.safeEnd)],
    [timeToMinutes(comfort.possibleEarlyStart), timeToMinutes(comfort.possibleEarlyEnd)],
    [timeToMinutes(comfort.possibleLateStart), timeToMinutes(comfort.possibleLateEnd)]
  ];

  if (ranges.some(([start, end]) => start === end)) {
    return false;
  }

  for (let minute = 0; minute < 1440; minute++) {
    const matches = ranges.filter(
      ([start, end]) => minutesInRange(minute, start, end)
    ).length;

    if (matches > 1) {
      return false;
    }
  }

  return true;
}


function evaluateMeetingCandidate(candidate, timeText, duration, people, preferredStart) {
  const states = people.map(
    person => meetingComfortState(candidate, duration, person)
  );
  const scores = states.map(state => state.score);
  const safeCount = states.filter(state => state.label === "Safe").length;
  const possibleCount = states.filter(state => state.isWorkable && state.label !== "Safe").length;
  const unavailableCount = states.filter(state => !state.isWorkable).length;
  const totalUnavailableMinutes = states.reduce(
    (sum, state) => sum + state.unavailableMinutes,
    0
  );
  const excessUnavailableMinutes = states.reduce(
    (sum, state) => sum + state.excessUnavailableMinutes,
    0
  );
  const totalPossibleMinutes = states.reduce(
    (sum, state) => sum + state.possibleMinutes,
    0
  );
  const average = scores.reduce((sum, score) => sum + score, 0) / scores.length;
  const variance = scores.reduce(
    (sum, score) => sum + Math.pow(score - average, 2),
    0
  ) / scores.length;
  // Tiny conflicts are soft friction. A candidate becomes a fallback only when
  // a participant exceeds the duration-aware unavailable-minute tolerance.
  const score = unavailableCount > 0 ? 0 : Math.round(average);
  const summary = unavailableCount > 0
    ? `${unavailableCount} unavailable (${excessUnavailableMinutes}m over limit)`
    : totalUnavailableMinutes > 0
      ? `${totalUnavailableMinutes}m minor conflict`
    : possibleCount > 0
      ? `${safeCount} safe · ${possibleCount} possible`
      : "Safe for everyone";

  return {
    candidate,
    timeText,
    safeCount,
    possibleCount,
    unavailableCount,
    totalUnavailableMinutes,
    excessUnavailableMinutes,
    totalPossibleMinutes,
    minimumScore: Math.min(...scores),
    fairnessPenalty: Math.sqrt(variance),
    averageScore: Math.round(average),
    score,
    distance: Math.abs(candidate.getTime() - preferredStart.getTime()),
    summary
  };
}


function compareMeetingCandidates(a, b) {
  return (
    a.excessUnavailableMinutes - b.excessUnavailableMinutes
    || a.unavailableCount - b.unavailableCount
    || a.totalUnavailableMinutes - b.totalUnavailableMinutes
    || a.totalPossibleMinutes - b.totalPossibleMinutes
    || b.minimumScore - a.minimumScore
    || a.fairnessPenalty - b.fairnessPenalty
    || b.averageScore - a.averageScore
    || a.distance - b.distance
    || a.candidate - b.candidate
  );
}


function selectDiverseTopCandidates(candidates, duration, limit) {
  const selected = [];
  const minimumGapMinutes = Math.max(
    30,
    Math.min(120, Math.ceil(duration / 15) * 15)
  );
  const minimumGap = minimumGapMinutes * 60000;

  for (const candidate of candidates) {
    const farEnough = selected.every(
      chosen => Math.abs(
        candidate.candidate.getTime() - chosen.candidate.getTime()
      ) >= minimumGap
    );

    if (farEnough) {
      selected.push(candidate);
    }

    if (selected.length === limit) {
      return selected;
    }
  }

  for (const candidate of candidates) {
    if (!selected.includes(candidate)) {
      selected.push(candidate);
    }

    if (selected.length === limit) {
      break;
    }
  }

  return selected;
}


function meetingComfortState(date, duration, person) {
  const counts = { safe: 0, possible: 0, unavailable: 0 };
  const unavailableOffsets = [];

  // Check every occupied minute in [start, end), but score the whole interval
  // instead of letting its single worst minute decide the result.
  for (let elapsed = 0; elapsed < duration; elapsed += 1) {
    const state = comfortState(
      new Date(date.getTime() + elapsed * 60000),
      person
    );
    const key = state.score === 100
      ? "safe"
      : state.score === 60
        ? "possible"
        : "unavailable";

    counts[key] += 1;

    if (key === "unavailable") {
      unavailableOffsets.push(elapsed);
    }
  }

  // Only short conflicts touching the start/end boundary are treated as clock
  // or rounding noise. An unavailable minute in the middle is a real conflict.
  const unavailableOffsetSet = new Set(unavailableOffsets);
  let leadingUnavailableMinutes = 0;
  let trailingUnavailableMinutes = 0;

  while (unavailableOffsetSet.has(leadingUnavailableMinutes)) {
    leadingUnavailableMinutes += 1;
  }

  while (
    trailingUnavailableMinutes < duration - leadingUnavailableMinutes
    && unavailableOffsetSet.has(duration - 1 - trailingUnavailableMinutes)
  ) {
    trailingUnavailableMinutes += 1;
  }

  const boundaryUnavailableMinutes =
    leadingUnavailableMinutes + trailingUnavailableMinutes;
  const internalUnavailableMinutes = Math.max(
    0,
    counts.unavailable - boundaryUnavailableMinutes
  );
  const unavailableTolerance = Math.min(
    3,
    Math.max(1, Math.ceil(duration * 0.03))
  );
  const excessUnavailableMinutes = Math.max(
    0,
    boundaryUnavailableMinutes - unavailableTolerance
  ) + internalUnavailableMinutes;
  const isWorkable = internalUnavailableMinutes === 0
    && boundaryUnavailableMinutes <= unavailableTolerance;
  const score = Math.round(
    (counts.safe * 100 + counts.possible * 60) / duration
  );
  const hasFriction = counts.possible > 0 || counts.unavailable > 0;

  return {
    label: !isWorkable
      ? `Unavailable (${counts.unavailable}m)`
      : counts.unavailable > 0
        ? `Possible (${counts.unavailable}m conflict)`
        : hasFriction
          ? "Possible"
          : "Safe",
    className: !isWorkable ? "late" : hasFriction ? "possible" : "comfortable",
    score,
    safeMinutes: counts.safe,
    possibleMinutes: counts.possible,
    unavailableMinutes: counts.unavailable,
    boundaryUnavailableMinutes,
    internalUnavailableMinutes,
    excessUnavailableMinutes,
    unavailableTolerance,
    isWorkable
  };
}


function meetingScore(date, people, duration) {
  const states = people.map(
    person => meetingComfortState(date, duration, person)
  );

  if (states.some(state => !state.isWorkable)) {
    return 0;
  }

  return Math.round(
    states.reduce((sum, state) => sum + state.score, 0) / states.length
  );
}


function applySuggestion(date, time) {
  document.getElementById("date").value = date;
  document.getElementById("start").value = time;

  findMeeting();
}


function updateEmailDraft() {
  if (!lastMeeting) {
    return;
  }

  const tone = document.getElementById("emailTone").value;

  const timeLines = lastMeeting.people.map(
    person =>
      `- ${person.name} (${person.label || zoneLabel(person.zone)}): `
      + `${formatInZone(lastMeeting.startDate, person.zone)} – `
      + `${formatInZone(lastMeeting.endDate, person.zone)}`
  ).join("\n");

  const opening = {
    professional: "Hello everyone,\n\nPlease find the confirmed meeting time below.",
    friendly: "Hi everyone!\n\nWe found a time that works across our time zones.",
    concise: "Hi all,\n\nHere is the confirmed meeting time:"
  }[tone];

  const closing = {
    professional: "Please let me know if you have any questions.\n\nBest regards,",
    friendly: "Looking forward to seeing you all there!\n\nThanks,",
    concise: "See you then.\n\nThanks,"
  }[tone];

  document.getElementById("emailDraft").value =
    `Subject: Meeting confirmation — ${lastMeeting.duration} minutes\n\n`
    + `${opening}\n\n`
    + `${timeLines}\n\n`
    + `Duration: ${lastMeeting.duration} minutes\n\n`
    + closing;

  document.getElementById("copyStatus").textContent = "";
}


async function copyEmailDraft() {
  const draft = document.getElementById("emailDraft");
  const status = document.getElementById("copyStatus");

  if (!draft.value) {
    status.textContent = "Find a meeting time first.";
    return;
  }

  try {
    await navigator.clipboard.writeText(draft.value);
    status.textContent = "Copied to clipboard.";
  } catch (error) {
    draft.select();
    document.execCommand("copy");
    status.textContent = "Copied to clipboard.";
  }
}


function escapeHtml(value) {
  return String(value)

    .replaceAll(
      "&",
      "&amp;"
    )

    .replaceAll(
      "<",
      "&lt;"
    )

    .replaceAll(
      ">",
      "&gt;"
    )

    .replaceAll(
      '"',
      "&quot;"
    )

    .replaceAll(
      "'",
      "&#039;"
    );
}


document.getElementById("organizerCity").addEventListener("keydown", event => {
  if (event.key === "Enter") {
    event.preventDefault();
    searchOrganizerLocation();
  }
});

document.querySelectorAll("#organizerCountry, #organizerCity").forEach(input => {
  input.addEventListener("input", () => {
    clearSelectedLocation(document.getElementById("organizerLocationSearch"));
  });
});

syncComfortEditor(document.querySelector(".comfort-settings"));
addParticipant();
