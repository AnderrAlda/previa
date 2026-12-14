// Puts the newest sign-in code sent to EMAIL into output.otp. Locally the mail lands in
// mailpit (Supabase's mail catcher) at MAIL_URL; runs on the host, so 127.0.0.1 is the host.
// Against the hosted test project (OTP_KEY set) no mail is sent: its send-email hook stores the
// code in public.ci_otp (supabase/ci/hosted.sql), read here with the service key.
if (OTP_KEY) {
  const rows = json(
    http.get(`${OTP_URL}/rest/v1/ci_otp?select=token&email=eq.${encodeURIComponent(EMAIL)}&order=sent_at.desc&limit=1`, {
      headers: { apikey: OTP_KEY, Authorization: `Bearer ${OTP_KEY}` },
    }).body,
  );
  if (rows.length === 0) throw new Error(`ci_otp has no code for ${EMAIL}`);
  output.otp = rows[0].token;
} else {
  const base = `${MAIL_URL}/api/v1`;
  const found = json(http.get(`${base}/search?limit=1&query=${encodeURIComponent(`to:"${EMAIL}"`)}`).body);
  if (found.messages.length === 0) throw new Error(`mailpit has no mail for ${EMAIL}`);
  const mail = json(http.get(`${base}/message/${found.messages[0].ID}`).body);
  const code = mail.Text.match(/\b\d{6,10}\b/);
  if (!code) throw new Error(`no code in the mail to ${EMAIL}: ${mail.Text}`);
  output.otp = code[0];
}
