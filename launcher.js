'use strict';
const status = document.querySelector('#status');
const buttons = [...document.querySelectorAll('button')];
async function run(message, action) {
  buttons.forEach((b) => { b.disabled = true; });
  status.textContent = message;
  try { status.textContent = (await action()).error || ''; }
  catch { status.textContent = 'The desktop app could not complete this action.'; }
  finally { buttons.forEach((b) => { b.disabled = false; }); }
}
document.querySelector('#local').onclick = () => run('Starting the bundled gateway…', () => desktop.local());
document.querySelector('#connect').onsubmit = (event) => {
  event.preventDefault();
  const input = document.querySelector('#url');
  const url = input.value;
  input.value = '';
  run('Connecting…', () => desktop.connect(url));
};
