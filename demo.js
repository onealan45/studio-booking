const byId = (id) => document.getElementById(id);

const scenarios = {
  standard: [
    {
      customer: "Jamie chooses a standard manicure at 10:00.",
      customerAction: "Confirm 10:00",
      studio: "The 10:00 appointment is available.",
      status: "Ready to book."
    },
    {
      customer: "Jamie’s standard manicure is confirmed for 10:00.",
      studio: "The appointment is on the studio calendar. The slot is reserved.",
      status: "Appointment confirmed."
    }
  ],
  custom: [
    {
      customer: "Jamie chooses a custom nail-art appointment at 14:00 and includes a sample reference.",
      customerAction: "Send custom request",
      studio: "Custom designs are reviewed by the owner.",
      status: "Ready to request."
    },
    {
      customer: "Jamie sees that the request is awaiting review.",
      studio: "The 14:00 request includes a sample design reference and is ready for review.",
      studioAction: "Approve request",
      status: "Awaiting studio review."
    },
    {
      customer: "Jamie’s custom appointment is confirmed for 14:00.",
      studio: "The approved appointment is on the studio calendar.",
      status: "Custom appointment confirmed."
    }
  ],
  reschedule: [
    {
      customer: "Jamie has a confirmed 10:00 appointment and wants to move it to 14:00.",
      customerAction: "Request 14:00",
      studio: "The current appointment stays on the calendar.",
      slots: ["Reserved", "Available"],
      status: "10:00 appointment confirmed."
    },
    {
      customer: "Jamie’s request is pending. Both times are held while the owner reviews the change.",
      studio: "The owner can move the appointment from 10:00 to 14:00.",
      studioAction: "Approve change",
      slots: ["Reserved", "Held"],
      status: "Change awaiting approval. Both times are held."
    },
    {
      customer: "Jamie’s appointment has moved to 14:00.",
      customerAction: "Book 10:00 for Alex",
      studio: "The original time is available for Alex.",
      slots: ["Available", "Reserved"],
      status: "Change approved. The 10:00 slot is available."
    },
    {
      customer: "Alex is confirmed for 10:00. Jamie stays confirmed for 14:00.",
      studio: "Both appointments are on the studio calendar.",
      slots: ["Reserved for Alex", "Reserved for Jamie"],
      status: "Both appointments are confirmed."
    }
  ]
};

const scenarioButtons = [...document.querySelectorAll("[data-scenario]")];
let selectedScenario = "standard";
let step = 0;

function render() {
  const current = scenarios[selectedScenario][step];
  byId("customer-detail").textContent = current.customer;
  byId("owner-detail").textContent = current.studio;
  byId("status").textContent = current.status;

  const customerAction = byId("customer-action");
  customerAction.hidden = !current.customerAction;
  customerAction.textContent = current.customerAction ?? "";

  const ownerAction = byId("owner-action");
  ownerAction.hidden = !current.studioAction;
  ownerAction.textContent = current.studioAction ?? "";

  byId("slots").hidden = !current.slots;
  byId("original-slot").textContent = current.slots?.[0] ?? "";
  byId("requested-slot").textContent = current.slots?.[1] ?? "";

  for (const button of scenarioButtons) {
    button.setAttribute("aria-pressed", String(button.dataset.scenario === selectedScenario));
  }
}

function advance(expectedAction) {
  if (!scenarios[selectedScenario][step][expectedAction]) return;
  step += 1;
  render();
  const nextAction = [byId("owner-action"), byId("customer-action")]
    .find((button) => !button.hidden);
  (nextAction ?? byId("reset")).focus({ preventScroll: true });
}

for (const button of scenarioButtons) {
  button.addEventListener("click", () => {
    selectedScenario = button.dataset.scenario;
    step = 0;
    render();
  });
}

byId("customer-action").addEventListener("click", () => advance("customerAction"));
byId("owner-action").addEventListener("click", () => advance("studioAction"));
byId("reset").addEventListener("click", () => {
  step = 0;
  render();
});
render();
