# Harbour Health — clinic receptionist demo

A white-label medical-clinic receptionist built with React, Express and SQLite/file fallback. It helps visitors find clinics, check opening hours and send appointment requests without attempting diagnosis or treatment advice.

## Demo features

- Responsive clinic landing page
- Virtual receptionist with emergency and medical-advice guardrails
- Appointment enquiry form
- Password-protected staff dashboard
- Privacy-minimised analytics (intent categories only; chat text is not retained)
- Offline fallback for locations, hours and bookings

## Run locally

Use Node.js 18 or newer.

```powershell
npm install
npm run server
```

In another terminal:

```powershell
npm run dev
```

Open `http://localhost:5173`. The local staff-portal demo password is `demo-access`.

## Configuration

Copy `.env.example` to `.env` and set:

```text
OPENAI_API_KEY=
OPENAI_MODEL=gpt-5.4-mini
ADMIN_PASSWORD=choose-a-strong-password
PORT=3001
```

Clinic branding, services and contact details are centralised in `src/clinicConfig.js`. Locations are in `src/locations.js`.

## Production checklist

This repository is a sales demo, not a production clinical system. Before deploying for a real clinic:

- Replace in-memory staff sessions with managed authentication and role-based access.
- Use encrypted production storage, TLS, backups, retention controls and audit logs.
- Complete privacy, security and clinical-safety reviews for the target jurisdiction.
- Connect to an approved booking workflow and add verified clinic content.
- Add monitoring, rate limiting, abuse prevention and automated safety evaluations.
- Obtain permission before using a real clinic’s name, logo or patient data.

The assistant must remain administrative: clinic information, appointment support and staff handoff only.
