const bookingForm = document.querySelector("#booking-form");
const bookingDate = document.querySelector("#booking-date");
const bookingTimes = document.querySelector("#booking-times");
const bookingSubmit = document.querySelector("#booking-submit");
const service = document.querySelector("#service");
const appointmentsList = document.querySelector("#appointments");
const appointmentTemplate = document.querySelector("#appointment-template");
const feedback = document.querySelector("#feedback");

const times = ["10:00", "11:30", "14:00", "15:30", "17:00"];
const services = { manicure: "Standard manicure", custom: "Custom nail art" };
const dateFormat = new Intl.DateTimeFormat("en", {
	weekday: "short",
	month: "short",
	day: "numeric",
	year: "numeric"
});

let database;
let appointments = [];
let saving = false;

function localDate(date) {
	const month = String(date.getMonth() + 1).padStart(2, "0");
	const day = String(date.getDate()).padStart(2, "0");
	return `${date.getFullYear()}-${month}-${day}`;
}

function scheduleText({ date, time }) {
	return `${dateFormat.format(new Date(`${date}T12:00:00`))} · ${time}`;
}

function hasPassed({ date, time }) {
	const now = new Date();
	return `${date}T${time}` <= `${localDate(now)}T${now.toTimeString().slice(0, 5)}`;
}

function slotStatus(slot, records) {
	if (hasPassed(slot)) return "Past";
	const matches = (entry) => entry?.date === slot.date && entry.time === slot.time;
	for (const appointment of records) {
		if (matches(appointment)) return appointment.status === "confirmed" ? "Reserved" : "Held";
		if (matches(appointment.move)) return "Held";
	}
	return "Available";
}

function requireAvailable(slot, records) {
	if (!/^\d{4}-\d{2}-\d{2}$/.test(slot.date) || !times.includes(slot.time)) {
		throw new Error("Choose an available date and time.");
	}
	if (slotStatus(slot, records) !== "Available") {
		throw new Error("That time is unavailable. Choose another time.");
	}
}

function openBook() {
	return new Promise((resolve, reject) => {
		const request = indexedDB.open("studio-booking", 1);
		request.onupgradeneeded = () => {
			request.result.createObjectStore("appointments", { keyPath: "id" });
		};
		request.onsuccess = () => resolve(request.result);
		request.onerror = () => reject(request.error);
	});
}

function readBook() {
	return new Promise((resolve, reject) => {
		const request = database.transaction("appointments").objectStore("appointments").getAll();
		request.onsuccess = () => resolve(request.result);
		request.onerror = () => reject(request.error);
	});
}

function writeBooking(change) {
	return new Promise((resolve, reject) => {
		const transaction = database.transaction("appointments", "readwrite");
		const store = transaction.objectStore("appointments");
		const request = store.getAll();
		let records;
		let updated;
		let problem;
		request.onsuccess = () => {
			records = request.result;
			try {
				updated = change(records);
				store.put(updated);
			} catch (error) {
				problem = error;
				transaction.abort();
			}
		};
		transaction.oncomplete = () => {
			appointments = [...records.filter(({ id }) => id !== updated.id), updated];
			resolve(updated);
		};
		transaction.onabort = () => {
			if (records) appointments = records;
			reject(problem ?? new Error("The appointment could not be saved."));
		};
	});
}

function renderTimes() {
	const selectedTime = bookingTimes.querySelector(":checked")?.value;
	const day = bookingDate.value;
	const validDay = day && bookingDate.validity.valid;
	const available = [];
	const options = [];
	if (validDay) {
		for (const time of times) {
			const status = slotStatus({ date: day, time }, appointments);
			const label = document.createElement("label");
			const input = document.createElement("input");
			const content = document.createElement("span");
			label.className = "time-option";
			input.type = "radio";
			input.name = "time";
			input.value = time;
			input.disabled = status !== "Available";
			input.required = !input.disabled;
			input.checked = !input.disabled && time === selectedTime;
			content.textContent = time;
			if (input.disabled) {
				const state = document.createElement("small");
				state.textContent = status;
				content.append(state);
			} else {
				available.push(time);
			}
			label.append(input, content);
			options.push(label);
		}
	}
	bookingTimes.replaceChildren(...options);
	document.querySelector("#availability").textContent = !validDay
		? "Choose a current or future date."
		: available.length ? "" : "There are no available times on this date.";
	bookingSubmit.disabled = !available.length;
}

function renderMoveTimes(form) {
	const { date, time } = form.elements;
	const selectedTime = time.value;
	const options = [new Option("Select a time", "")];
	if (date.value && date.validity.valid) {
		for (const value of times) {
			const status = slotStatus({ date: date.value, time: value }, appointments);
			const option = new Option(status === "Available" ? value : `${value} · ${status}`, value);
			option.disabled = status !== "Available";
			option.selected = !option.disabled && value === selectedTime;
			options.push(option);
		}
	}
	time.replaceChildren(...options);
	time.disabled = options.every((option) => !option.value || option.disabled);
	form.querySelector("[type=submit]").disabled = time.disabled;
	options[0].textContent = time.disabled ? "No available times" : "Select a time";
}

function renderBook(focusId) {
	const openForm = appointmentsList.querySelector(".move-form:not([hidden])");
	const openId = openForm?.closest(".appointment").dataset.id;
	const openDate = openForm?.elements.date.value;
	const openTime = openForm?.elements.time.value;
	const ordered = [...appointments].sort((first, second) =>
		`${first.date}T${first.time}`.localeCompare(`${second.date}T${second.time}`));

	const cards = ordered.map((appointment) => {
		const card = appointmentTemplate.content.firstElementChild.cloneNode(true);
		card.dataset.id = appointment.id;
		card.querySelector(".guest-name").textContent = appointment.guest;
		card.querySelector(".service-name").textContent = services[appointment.service];
		card.querySelector(".schedule").textContent = scheduleText(appointment);

		const state = card.querySelector(".booking-state");
		state.textContent = appointment.move ? "Change pending"
			: appointment.status === "pending" ? "Awaiting approval" : "Confirmed";
		state.classList.toggle("pending", appointment.status === "pending" || Boolean(appointment.move));

		const notes = card.querySelector(".design-notes");
		notes.hidden = !appointment.notes;
		notes.textContent = appointment.notes;

		const requestedMove = card.querySelector(".requested-move");
		requestedMove.hidden = !appointment.move;
		if (appointment.move) {
			requestedMove.textContent = `Requested time · ${scheduleText(appointment.move)}. The original time stays reserved until approval.`;
		}

		const action = card.querySelector(".appointment-action");
		if (appointment.move || appointment.status === "pending") {
			action.hidden = false;
			action.textContent = appointment.move ? "Approve change" : "Approve request";
			action.addEventListener("click", () => approve(appointment.id, Boolean(appointment.move)));
		} else if (!hasPassed(appointment)) {
			action.hidden = false;
			action.textContent = "Reschedule";
			wireMoveForm(card, appointment, openId === appointment.id ? { date: openDate, time: openTime } : null);
		}
		return card;
	});

	appointmentsList.replaceChildren(...cards);
	document.querySelector("#empty-book").hidden = Boolean(cards.length);
	if (focusId) {
		cards.find((card) => card.dataset.id === focusId)?.querySelector(".guest-name").focus();
	}
}

function wireMoveForm(card, appointment, draft) {
	const form = card.querySelector(".move-form");
	const action = card.querySelector(".appointment-action");
	form.elements.date.min = localDate(new Date());
	form.elements.date.value = draft?.date ?? appointment.date;
	form.hidden = !draft;
	action.hidden = Boolean(draft);
	renderMoveTimes(form);
	if (draft?.time) form.elements.time.value = draft.time;

	action.addEventListener("click", () => {
		const previous = appointmentsList.querySelector(".move-form:not([hidden])");
		if (previous) {
			previous.hidden = true;
			previous.closest(".appointment").querySelector(".appointment-action").hidden = false;
		}
		form.hidden = false;
		action.hidden = true;
		form.elements.date.focus();
	});
	form.querySelector(".cancel-move").addEventListener("click", () => {
		form.hidden = true;
		action.hidden = false;
		action.focus();
	});
	form.elements.date.addEventListener("change", () => renderMoveTimes(form));
	form.addEventListener("submit", (event) => {
		event.preventDefault();
		const move = { date: form.elements.date.value, time: form.elements.time.value };
		save((records) => {
			const current = records.find(({ id }) => id === appointment.id);
			if (current?.status !== "confirmed" || current.move || hasPassed(current)) {
				throw new Error("This appointment is no longer available to reschedule.");
			}
			requireAvailable(move, records);
			return { ...current, move };
		}, "Change requested. Both times are held.", appointment.id);
	});
}

function approve(id, isMove) {
	save((records) => {
		const appointment = records.find((entry) => entry.id === id);
		if (isMove && appointment?.move) {
			return { ...appointment, ...appointment.move, move: null };
		}
		if (!isMove && appointment?.status === "pending") {
			return { ...appointment, status: "confirmed" };
		}
		throw new Error("This request is no longer awaiting approval.");
	}, isMove ? "Change approved. The original time is available." : "Custom appointment confirmed.", id);
}

async function save(change, message, focusId) {
	if (saving) return;
	saving = true;
	try {
		await writeBooking(change);
		feedback.textContent = message;
		if (!focusId) {
			bookingForm.elements.guest.value = "";
			bookingForm.elements.notes.value = "";
			const selected = bookingTimes.querySelector(":checked");
			if (selected) selected.checked = false;
			bookingForm.elements.guest.focus({ preventScroll: true });
		}
	} catch (error) {
		feedback.textContent = error.message;
	} finally {
		saving = false;
		renderTimes();
		renderBook(focusId);
	}
}

bookingDate.addEventListener("change", renderTimes);
service.addEventListener("change", () => {
	const custom = service.value === "custom";
	document.querySelector("#notes-field").hidden = !custom;
	bookingSubmit.textContent = custom ? "Request custom appointment" : "Book appointment";
});
bookingForm.addEventListener("submit", (event) => {
	event.preventDefault();
	const fields = new FormData(bookingForm);
	const guest = fields.get("guest").trim();
	const serviceName = fields.get("service");
	const custom = serviceName === "custom";
	const slot = { date: fields.get("date"), time: fields.get("time") };
	const notes = custom ? fields.get("notes").trim() : "";
	save((records) => {
		if (!guest) throw new Error("Enter the client’s name.");
		requireAvailable(slot, records);
		return {
			id: crypto.randomUUID(),
			guest,
			service: serviceName,
			notes,
			...slot,
			status: custom ? "pending" : "confirmed",
			move: null
		};
	}, custom ? "Custom nail art requested. This time is held." : "Appointment confirmed.");
});

function showStorageError() {
	document.querySelector("#storage-error").hidden = false;
	document.querySelector("#booking-fields").disabled = true;
}

async function start() {
	const today = new Date();
	bookingDate.min = localDate(today);
	today.setDate(today.getDate() + 1);
	bookingDate.value = localDate(today);
	try {
		database = await openBook();
		appointments = await readBook();
		renderTimes();
		renderBook();
		document.querySelector("#booking-fields").disabled = false;
	} catch {
		showStorageError();
	}
}

window.addEventListener("focus", async () => {
	if (!database || saving) return;
	try {
		appointments = await readBook();
		bookingDate.min = localDate(new Date());
		renderTimes();
		renderBook();
	} catch {
		showStorageError();
	}
});

start();
