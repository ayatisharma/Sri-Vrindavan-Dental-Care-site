# Sri Vrindavan Dental Care website

Needs Node.js 18 or newer. No packages to install.

1. Edit `config.json`: WhatsApp number (country code, digits only), phone, address, hours, slots, closed days (0 = Sunday).
2. Check the treatments (in `public/index.html`, list `T`) and the Facilities section match what the clinic really offers.
3. Run: `ADMIN_PASSWORD='a-long-password' node server.js`
   (PowerShell: `$env:ADMIN_PASSWORD='a-long-password'; node server.js`)
4. Website: http://localhost:3000  Staff dashboard: http://localhost:3000/admin

## Going live
- Use a Node host with a persistent disk and HTTPS. Static-only hosting will not work.
- `data.json` holds patient details: keep it private and back it up.
- Behind a proxy, all visitors can share one IP, so adjust the request limits.
- Reminders are one tap from the dashboard. Fully automatic ones need the WhatsApp Business API.
