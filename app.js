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

let participantId = 0;


function goPlanner() {
  document.getElementById("planner").scrollIntoView({
    behavior: "smooth"
  });
}


function today() {
  const now = new Date();

  const local = new Date(
    now.getTime() - now.getTimezoneOffset() * 60000
  );

  return local.toISOString().slice(0, 10);
}


document.getElementById("date").value = today();


function zoneOptions() {
  return `
    <option value="">Choose a city</option>

    ${zones.map(([value, label]) =>
      `<option value="${value}">${label}</option>`
    ).join("")}
  `;
}


function addParticipant() {
  participantId++;

  const card = document.createElement("div");

  card.className = "participant";
  card.dataset.id = participantId;

  card.innerHTML = `
    <div class="participant-top">

      <strong>
        Participant ${participantId}
      </strong>

      <button
        class="remove"
        type="button"
        onclick="removeParticipant(this)"
      >
        ×
      </button>

    </div>

    <div class="grid">

      <label>
        Name

        <input
          class="participant-name"
          type="text"
          placeholder="Alex"
        >
      </label>

      <label>
        Location

        <select class="participant-zone">
          ${zoneOptions()}
        </select>
      </label>

    </div>
  `;

  document
    .getElementById("participants")
    .appendChild(card);
}


function removeParticipant(button) {
  const cards = document.querySelectorAll(".participant");

  if (cards.length <= 1) {
    showError("Keep at least one participant.");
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
  document.getElementById("organizerName").value = "";
  document.getElementById("organizerZone").value = "";

  document.getElementById("date").value = today();

  document.getElementById("duration").value = "60";

  document.getElementById("start").value = "18:00";
  document.getElementById("end").value = "23:00";

  document.getElementById("participants").innerHTML = "";

  document
    .getElementById("results")
    .classList.remove("show");

  document.getElementById("resultContent").innerHTML = "";

  participantId = 0;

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
  const match = zones.find(
    item => item[0] === zone
  );

  return match
    ? match[1]
    : zone;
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

  const organizerName =
    document
      .getElementById("organizerName")
      .value
      .trim();

  const organizerZone =
    document.getElementById("organizerZone").value;


  if (!date || !start) {
    showError(
      "Choose a meeting date and start time."
    );

    return;
  }


  if (!organizerName) {
    showError(
      "Enter the organizer name."
    );

    return;
  }


  if (!organizerZone) {
    showError(
      "Choose the organizer location."
    );

    return;
  }


  const participantCards = [
    ...document.querySelectorAll(".participant")
  ];

  const participants = [];


  for (const card of participantCards) {
    const name =
      card
        .querySelector(".participant-name")
        .value
        .trim();

    const zone =
      card
        .querySelector(".participant-zone")
        .value;


    if (!name) {
      showError(
        "Enter a name for every participant."
      );

      return;
    }


    if (!zone) {
      showError(
        `Choose a location for ${name}.`
      );

      return;
    }


    participants.push({
      name,
      zone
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
      name: organizerName,
      zone: organizerZone,
      role: "Organizer"
    },

    ...participants.map(
      person => ({
        ...person,
        role: "Safe"
      })
    )
  ];


  const rows =
    people.map(
      person => `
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
                zoneLabel(person.zone)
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

            <span class="status">
              ${person.role}
            </span>

          </td>

        </tr>
      `
    ).join("");


  document
    .getElementById("resultContent")
    .innerHTML = `
      <div class="result-card">

        <div class="result-head">

          <div>

            <strong>
              Best match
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


          <span class="safe-badge">
            Local times converted
          </span>

        </div>


        <div style="overflow-x:auto;">

          <table>

            <thead>

              <tr>
                <th>Person</th>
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
    `;


  const results =
    document.getElementById("results");


  results.classList.add("show");


  results.scrollIntoView({
    behavior: "smooth",
    block: "start"
  });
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


addParticipant();