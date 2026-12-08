const CLINIC = "Dr Derma Hair & Skin Clinic";
const EMAIL = "drderma.in@gmail.com";
const UPDATED = "December 8, 2026";

const page = (title, body) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} | ${CLINIC}</title>
<style>
  body { margin:0; background:#faf8f3; color:#2b2a26; font:16px/1.7 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
  main { max-width:760px; margin:0 auto; padding:40px 22px 64px; }
  h1 { font-size:30px; margin:0 0 6px; }
  h2 { font-size:19px; margin:30px 0 6px; }
  p, li { color:#47443c; }
  .meta { color:#8a857a; font-size:14px; margin-bottom:24px; }
  a { color:#8d6518; }
</style>
</head>
<body>
<main>
${body}
</main>
</body>
</html>`;

export const privacyHtml = page(
  "Privacy Policy",
  `
<h1>Privacy Policy</h1>
<p class="meta">${CLINIC} &middot; Last updated: ${UPDATED}</p>

<p>This policy explains how ${CLINIC} ("we", "us") handles personal information when you contact us through our Facebook Page, our Instagram account, or the lead forms and message ads we run on Meta platforms.</p>

<h2>1. Information we collect</h2>
<ul>
  <li>Your name or profile name as shared by Facebook or Instagram, and the platform-scoped ID Meta assigns to your conversation with us.</li>
  <li>The messages you send us and the date and time of your enquiry.</li>
  <li>Your phone number or email address, only if you choose to share them in a chat or a lead form.</li>
  <li>The ad or form you responded to, so we know which of our services you asked about.</li>
</ul>

<h2>2. How we use it</h2>
<ul>
  <li>To reply to your enquiry and answer your questions about our treatments.</li>
  <li>To arrange consultations or appointments and to follow up when you ask us to.</li>
  <li>To keep a record of our conversations with you so our staff can help you consistently.</li>
</ul>

<h2>3. Who can see it</h2>
<p>Enquiry details are kept in a private, password-protected system used only by our clinic staff. The system runs on trusted cloud hosting and database providers that store the data on our behalf. We do not sell your personal information and we do not share it with third parties for their own marketing. We may disclose information if the law requires us to.</p>

<h2>4. Health information</h2>
<p>Please share only what is needed to help you. Any health-related details you choose to tell us are treated as confidential and are used only to advise you about our services.</p>

<h2>5. How long we keep it</h2>
<p>We keep enquiry records for as long as they are needed to handle your enquiry and any follow-up you have asked for. You can ask us to delete them earlier at any time.</p>

<h2>6. Your choices</h2>
<p>You may ask us to show you the information we hold about you, correct it, or delete it. Please see our <a href="/data-deletion">data deletion instructions</a> or write to <a href="mailto:${EMAIL}">${EMAIL}</a>.</p>

<h2>7. Security</h2>
<p>We use reasonable technical and organisational measures to protect your information. No method of storing or sending data is completely secure, so we cannot guarantee absolute security.</p>

<h2>8. Meta platforms</h2>
<p>Messages you send through Facebook or Instagram are also processed by Meta under Meta's own terms and privacy policy.</p>

<h2>9. Children</h2>
<p>Our services are not directed to children under 13, and we do not knowingly collect their information.</p>

<h2>10. Changes to this policy</h2>
<p>We may update this policy from time to time. The date at the top shows when it was last changed.</p>

<h2>11. Contact us</h2>
<p>${CLINIC}<br>Email: <a href="mailto:${EMAIL}">${EMAIL}</a></p>
`,
);

export const deletionHtml = page(
  "Data Deletion Instructions",
  `
<h1>Data Deletion Instructions</h1>
<p class="meta">${CLINIC} &middot; Last updated: ${UPDATED}</p>

<p>If you have contacted ${CLINIC} through Facebook, Instagram or one of our lead forms and would like us to delete the information we hold about you, please follow these steps.</p>

<h2>How to request deletion</h2>
<ol>
  <li>Send an email to <a href="mailto:${EMAIL}">${EMAIL}</a> with the subject line <strong>Delete my data</strong>.</li>
  <li>In the email, include the name shown on your Facebook or Instagram profile and, if you shared one with us, your phone number, so we can find your record.</li>
  <li>We will confirm by email once your information has been deleted.</li>
</ol>

<h2>What we delete</h2>
<p>We delete your enquiry record from our system, including your name, contact details, the messages we saved, and our follow-up notes. We aim to complete requests within 30 days.</p>

<h2>More information</h2>
<p>You can read how we handle personal information in our <a href="/privacy">Privacy Policy</a>.</p>
`,
);
