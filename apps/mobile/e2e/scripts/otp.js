// Puts the newest sign-in code sent to EMAIL into output.otp, read from local
// mailpit (Supabase's mail catcher) at MAIL_URL. Runs on the host, so 127.0.0.1 is the Mac.
const base = `${MAIL_URL}/api/v1`;
const found = json(http.get(`${base}/search?limit=1&query=${encodeURIComponent(`to:"${EMAIL}"`)}`).body);
if (found.messages.length === 0) throw new Error(`mailpit has no mail for ${EMAIL}`);
const mail = json(http.get(`${base}/message/${found.messages[0].ID}`).body);
const code = mail.Text.match(/\b\d{6,10}\b/);
if (!code) throw new Error(`no code in the mail to ${EMAIL}: ${mail.Text}`);
output.otp = code[0];
