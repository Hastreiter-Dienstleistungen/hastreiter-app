
const cfg = window.HASTREITER_CONFIG || {};

const sb = window.supabase?.createClient(
  cfg.supabaseUrl,
  cfg.supabaseAnonKey
);

const form = document.getElementById("requestForm");
const msg = document.getElementById("message");
const btn = document.getElementById("submitBtn");

const timeSelect = document.getElementById("uhrzeit");
const frequency = document.getElementById("haeufigkeit");
const regularWrap = document.getElementById("regelmaessigWrap");

// Uhrzeiten von 07:00 bis 18:00 Uhr
for (let h = 7; h <= 18; h++) {
  const option = document.createElement("option");

  option.value = String(h).padStart(2, "0") + ":00";
  option.textContent = option.value;

  timeSelect.appendChild(option);
}

// Regelmäßiges Intervall einblenden
frequency.addEventListener("change", () => {
  regularWrap.classList.toggle(
    "hidden",
    frequency.value !== "Regelmäßig"
  );
});

// Statusmeldung
function show(type, text) {
  msg.className = "message " + type;
  msg.textContent = text;
}

// Google Sheets Synchronisierung
async function syncSheets(data) {
  if (!cfg.sheetsWebAppUrl) {
    return { sent: false };
  }

  try {
    const response = await fetch(cfg.sheetsWebAppUrl, {
      method: "POST",
      headers: {
        "Content-Type": "text/plain;charset=utf-8"
      },
      body: JSON.stringify({
        action: "createRequest",
        ...data
      })
    });

    let result = null;

    try {
      result = await response.json();
    } catch (_) {}

    return {
      sent: response.ok,
      result
    };

  } catch (error) {
    console.error("Google Sheets Fehler:", error);

    return {
      sent: false,
      error: error.message
    };
  }
}

// Anfrage absenden
form.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (!sb) {
    show(
      "error",
      "Die Verbindung zu Supabase konnte nicht hergestellt werden."
    );
    return;
  }

  btn.disabled = true;
  btn.textContent = "Anfrage wird gesendet …";

  msg.className = "message";
  msg.textContent = "";

  const fd = new FormData(form);

  const interval =
    fd.get("regelmaessig_intervall") || "";

  // Anfrage zusammenstellen
  const request = {
    name: String(fd.get("name") || "").trim(),

    telefon: String(fd.get("telefon") || "").trim(),

    email: String(fd.get("email") || "").trim(),

    strasse: String(fd.get("strasse") || "").trim(),

    plz: String(fd.get("plz") || "").trim(),

    ort: String(fd.get("ort") || "").trim(),

    leistung: String(fd.get("leistung") || "").trim(),

    beschreibung: String(
      fd.get("beschreibung") || ""
    ).trim(),

    gewuenschter_termin:
      String(fd.get("gewuenschter_termin") || "").trim() || null,

    uhrzeit:
      String(fd.get("uhrzeit") || "").trim() || null,

    haeufigkeit:
      String(fd.get("haeufigkeit") || "Einmalig").trim(),

    status: "Neu",

    privacy_consent: true
  };

  // Intervall ergänzen
  if (request.haeufigkeit === "Regelmäßig" && interval) {
    request.beschreibung +=
      "\nIntervall: " + interval;
  }

  try {

    // Anfrage in Supabase speichern
    // Wichtig: KEIN .select() und KEIN .single()
    // Dadurch wird kein öffentlicher SELECT-Zugriff benötigt.

    const { error } = await sb
      .from("anfragen")
      .insert(request);

    if (error) {
      console.error("Supabase Anfrage:", error);
      throw new Error(error.message);
    }

    // Google Sheets synchronisieren
    const sheet = await syncSheets({
      erstellt_am: new Date().toISOString(),
      ...request
    });

    if (!sheet.sent) {
      console.warn(
        "Anfrage gespeichert, Google Sheets nicht bestätigt."
      );
    }

    // Erfolgreiche Anfrage
    show(
      "success",
      "Vielen Dank! Ihre Anfrage wurde erfolgreich übermittelt."
    );

    form.reset();

    regularWrap.classList.add("hidden");

  } catch (error) {

    console.error("Anfragefehler:", error);

    show(
      "error",
      "Die Anfrage konnte nicht gespeichert werden: " +
      error.message
    );

  } finally {

    btn.disabled = false;
    btn.textContent = "Anfrage absenden";

  }
});
