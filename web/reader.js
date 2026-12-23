const $ = id => document.getElementById(id);
const book = document.querySelector('.book');
for (const side of [-1, 1]) {
  for (let i = 0; i <= 17; i++) {
    const t = i / 17;
    const page = document.createElementNS(book.namespaceURI, 'path');
    const x = 30 + 110 * Math.sin(t * Math.PI / 2);
    const y = 1 + 82 * t ** 1.55;
    page.setAttribute('d', `M0 101 Q${12*t} ${21+44*t} ${x} ${y}`);
    page.setAttribute('transform', `scale(${side},1)`);
    book.append(page);
  }
}

$('host').textContent = location.host;
$('api').onclick = () => {
  $('sample').textContent = "curl '" + location.origin + "/https://example.com/'";
  document.querySelector('dialog').showModal();
};
$('dismiss').onclick = () => document.querySelector('dialog').close();
async function health() {
  const online = await fetch('/health').then(r => r.ok, () => false);
  $('status').classList.toggle('online', online);
  $('status').textContent = online ? 'Online' : 'Offline';
}
health();
setInterval(health, 30000);

$('toggle').onclick = () => {
  const open = $('settings').hidden;
  $('settings').hidden = !open;
  $('toggle').setAttribute('aria-expanded', open);
};
$('settings').oninput = () => {
  const count = [$('engine').selectedIndex, $('images').selectedIndex, $('selector').value.trim()].filter(Boolean).length;
  $('toggle').querySelector('span').textContent = count ? 'Options (' + count + ')' : 'Options';
};
let result, controller, format = 'md';
function display(view) {
  format = view;
  $('output').textContent = view === 'md' ? result.data.content : JSON.stringify(result, null, 2);
  for (const id of ['md','json']) $(id).setAttribute('aria-pressed', id === view);
  $('copyBtn').querySelector('span').textContent = 'Copy';
}
$('md').onclick = () => display('md');
$('json').onclick = () => display('json');
async function copy(button, content, label) {
  const span = button.querySelector('span');
  try {
    await navigator.clipboard.writeText(content);
    span.textContent = 'Copied';
  } catch {
    const range = document.createRange();
    range.selectNodeContents(content === $('output').textContent ? $('output') : $('sample'));
    getSelection().removeAllRanges();
    getSelection().addRange(range);
    span.textContent = 'Press ⌘C';
  }
  setTimeout(() => span.textContent = label, 1800);
}
$('copyBtn').onclick = () => copy($('copyBtn'), $('output').textContent, 'Copy');
$('copyCmd').onclick = () => copy($('copyCmd'), $('sample').textContent, 'Copy command');
$('save').onclick = () => {
  const file = document.createElement('a');
  const type = format === 'md' ? 'text/markdown' : 'application/json';
  file.href = URL.createObjectURL(new Blob([$('output').textContent], {type}));
  file.download = ($('result').querySelector('h2').textContent.replace(/[^\p{L}\p{N}]+/gu, '-').slice(0,90) || 'reader') + '.' + format;
  file.click();
  setTimeout(() => URL.revokeObjectURL(file.href), 2000);
};

function notice(text = '', busy = false) {
  $('notice').textContent = text;
  $('notice').classList.toggle('busy', busy);
  $('notice').hidden = !text;
}
$('url').oninput = () => {
  $('clear').hidden = !$('url').value;
  if (!controller) notice();
};
$('clear').onclick = () => {
  controller?.abort();
  $('url').value = '';
  $('url').oninput();
  document.body.classList.remove('show');
  $('result').hidden = true;
  $('output').textContent = '';
  result = undefined;
  $('url').focus();
};
$('example').onclick = () => {
  $('url').value = 'https://example.com/';
  $('url').oninput();
  $('form').requestSubmit();
};
const readLabel = $('read').cloneNode(true);
$('form').onsubmit = async event => {
  event.preventDefault();
  if (controller) return controller.abort();
  let url = $('url').value.trim();
  if (!/^[a-z][a-z\d+.-]*:/i.test(url)) url = 'https://' + url;
  if (!/^https?:\/\//i.test(url) || !URL.canParse(url)) return notice('Enter a valid web address.');
  url = new URL(url).href;
  $('url').value = url;
  $('url').readOnly = true;
  $('read').textContent = 'Cancel';
  $('example').disabled = true;
  $('result').hidden = true;
  controller = new AbortController();
  notice('Reading ' + new URL(url).hostname + '…', true);
  try {
    const headers = { Accept: 'application/json', 'X-Engine': $('engine').value, 'X-Retain-Images': $('images').value };
    const selector = $('selector').value.trim();
    if (selector) headers['X-Target-Selector'] = selector;
    const response = await fetch('/', {method: 'POST', body: new URLSearchParams({url}), headers, signal: controller.signal});
    const data = await response.json();
    if (!response.ok || !data.data?.content) throw new Error(data.message || data.readableMessage || 'No readable content found. Check the URL or try Browser in Options.');
    result = data;
    $('result').querySelector('h2').textContent = data.data.title || new URL(url).hostname;
    $('source').textContent = $('source').href = url;
    display('md');
    notice();
    document.body.classList.add('show');
    $('result').hidden = false;
    window.scrollTo(0,0);
  } catch (error) {
    if (controller.signal.aborted) notice();
    else notice(error instanceof TypeError || error instanceof SyntaxError ? 'Could not reach Reader. Check Docker and try again.' : error.message);
  } finally {
    controller = null;
    $('read').replaceChildren(...readLabel.cloneNode(true).childNodes);
    $('url').readOnly = false;
    $('example').disabled = false;
  }
};
