// A fresh email and username per run, so the flow repeats on one stack.
const stamp = Date.now().toString(36);
output.email = `nuevo-${stamp}@previa.test`;
output.username = `nuevo_${stamp}`;
