// Prompt window renderer. Uses tamePrompt API exposed by prompt-preload.
const opts = window.tamePrompt.getOpts();

const titleEl = document.getElementById("title");
const msgEl = document.getElementById("message");
const single = document.getElementById("single");
const multi = document.getElementById("multi");

titleEl.textContent = opts.title || "입력";
if (opts.message) msgEl.textContent = opts.message;
else msgEl.style.display = "none";

const field = opts.multiline ? multi : single;
const hidden = opts.multiline ? single : multi;
hidden.style.display = "none";
field.style.display = "block";
if (opts.placeholder) field.placeholder = opts.placeholder;
if (opts.defaultValue) field.value = opts.defaultValue;
field.focus();
field.select?.();

document.getElementById("ok").addEventListener("click", () => {
  window.tamePrompt.submit(field.value);
});
document.getElementById("cancel").addEventListener("click", () => {
  window.tamePrompt.cancel();
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") window.tamePrompt.cancel();
  if (e.key === "Enter" && !opts.multiline) {
    e.preventDefault();
    window.tamePrompt.submit(field.value);
  }
  if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && opts.multiline) {
    e.preventDefault();
    window.tamePrompt.submit(field.value);
  }
});
