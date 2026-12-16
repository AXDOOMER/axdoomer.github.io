'use strict';

const wolfBookmarks = [
  [
    'Top 10 GitHub Actions Security Pitfalls',
    'https://arctiq.com/blog/top-10-github-actions-security-pitfalls-the-ultimate-guide-to-bulletproof-workflows',
  ],
  [
    'Simplify Your GitHub EMU Migration',
    'https://arctiq.com/blog/simplify-your-github-emu-migration-with-arctiqs-migrator-the-missing-piece-to-a-seamless-transition',
  ],
  ['Cyberattack Arms Race', 'https://arctiq.com/blog/cyberattack-arms-race'],
  ['GoldenEye 007 on Real N64 • Dynamic Lighting', 'https://www.youtube.com/watch?v=XRlSzEn8IM4'],
];

let wolfDocs;
function loadWolfDocs() {
  return (wolfDocs ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'waterwolf/docs.js';
    script.onload = () => {
      script.remove();
      resolve(script.docs);
    };
    script.onerror = () => {
      script.remove();
      wolfDocs = null;
      reject(new Error('Cannot load documentation.'));
    };
    document.head.append(script);
  }));
}

function waterwolf(initial) {
  const win = createWindow('waterwolf', 865, 628);
  const home = 'about:home',
    base = new URL('./', location.href);
  const visits = [];
  const markdown = markdownit({ html: false });
  let index = -1,
    revision = 0;
  menuBar(win, {
    File: [['Open Markdown or text…', () => picker.click()], null, ['Close', () => hideWindow(win, true)]],
    Go: [
      ['Back', () => step(-1)],
      ['Forward', () => step(1)],
      ['Home', () => go(home)],
      ['Reload', display],
    ],
    Bookmarks: wolfBookmarks.map(([name, url]) => [name, () => go(url)]),
    Help: [
      appItem('help'),
      ['Johnny Castaway', () => go('castaway/README.md')],
      ['Johnny Reborn license', () => go('castaway/LICENSE')],
      ['Markdown-it license', () => go('waterwolf/LICENSE')],
    ],
  });
  win.insertAdjacentHTML(
    'beforeend',
    `
    <div class="navigation">
      <form class="wolf-address">
        <button type="button" title="Back" aria-label="Back">←</button>
        <button type="button" title="Forward" aria-label="Forward">→</button>
        <button type="button" title="Reload" aria-label="Reload">↻</button>
        <button type="button" title="Home" aria-label="Home">⌂</button>
        <input class="sunken" type="text" aria-label="Address" spellcheck="false" autocomplete="off">
        <button class="visit">Go</button>
      </form>
      <form class="wolf-search" role="search">
        <label for="wolf-query">Wiby</label>
        <input class="sunken" id="wolf-query" type="search" aria-label="Search Wiby" autocomplete="off">
        <button class="visit">Search</button>
      </form>
    </div>
    <div class="wolf-page sunken"></div>
    <div class="status"><span></span><a hidden target="_blank" rel="noopener noreferrer">Open in new tab ↗</a></div>
    <input type="file" hidden accept=".md,.markdown,.txt,text/plain,text/markdown">`,
  );
  const form = $('.wolf-address', win),
    addr = $('input', form),
    search = $('.wolf-search', win),
    query = $('input', search),
    picker = $('[type=file]', win);
  const [back, next, reload, start] = form.querySelectorAll('button');
  const page = $('.wolf-page', win),
    status = $('.status span', win),
    outside = $('.status a', win);
  back.onclick = () => step(-1);
  next.onclick = () => step(1);
  reload.onclick = () => display();
  start.onclick = () => go(home);
  form.onsubmit = (e) => {
    e.preventDefault();
    if (addr.value.trim() === visits[index].url) display();
    else go(addr.value.trim());
  };
  addr.onfocus = () => addr.select();
  search.onsubmit = (e) => {
    e.preventDefault();
    const terms = query.value.trim();
    if (!terms) return query.focus();
    const url = new URL('https://wiby.me/');
    url.searchParams.set('q', terms);
    go(url.href);
  };
  picker.onchange = async () => {
    const file = picker.files[0];
    if (!file) return;
    picker.value = '';
    go('file:' + file.name, await file.text());
  };
  function step(by) {
    if (!visits[index + by]) return;
    index += by;
    display();
  }
  function go(url, content) {
    visits.splice(++index, Infinity, { url: url || home, content });
    display();
  }
  function documentView() {
    const article = document.createElement('article');
    page.replaceChildren(article);
    return article;
  }
  function renderText(name, source) {
    const article = documentView();
    if (/\.(md|markdown)$/i.test(name)) {
      // Raw HTML is disabled. Route links through our address handler, including
      // relative links in the bundled documentation.
      article.innerHTML = markdown.render(source);
      for (const heading of article.querySelectorAll('h1,h2,h3,h4,h5,h6'))
        heading.id = heading.textContent
          .toLowerCase()
          .replace(/[^\w -]/g, '')
          .replace(/ +/g, '-');
    } else {
      const pre = document.createElement('pre');
      pre.textContent = source;
      article.append(pre);
    }
    status.textContent = name;
  }
  function showHome() {
    const article = documentView();
    article.className = 'wolf-home';
    article.innerHTML = '<h1>Waterwolf</h1><h2>Bookmarks</h2><nav></nav><h2>On this computer</h2><nav></nav>';
    $('h1', article).prepend(icon('waterwolf'));
    const [links, local] = article.querySelectorAll('nav');
    for (const [name, url] of wolfBookmarks) {
      const link = document.createElement('a');
      link.href = url;
      link.textContent = name;
      const domain = document.createElement('small');
      domain.textContent = new URL(url).hostname;
      link.append(domain);
      links.append(link);
    }
    button('About me', () => go('about.html'), local);
    button('Open Markdown or text…', () => picker.click(), local);
    button('Johnny Castaway guide', () => go('castaway/README.md'), local);
    button('Johnny Reborn license', () => go('castaway/LICENSE'), local);
    status.textContent = 'Ready';
  }
  page.onclick = (e) => {
    const a = e.target.closest('a');
    if (!a || a.target === '_blank') return;
    e.preventDefault();
    const href = a.getAttribute('href');
    if (href.startsWith('#')) {
      page.querySelector('#' + CSS.escape(href.slice(1)))?.scrollIntoView();
      return;
    }
    const current = visits[index];
    const root = current.content !== undefined || current.url === home ? base : new URL(current.url, base);
    const target = new URL(href, root);
    go(target.href.startsWith(base.href) ? target.href.slice(base.href.length) : target.href);
  };
  function external(url) {
    if (url.hostname === 'wiby.me') query.value = url.searchParams.get('q') || '';
    outside.href = url.href;
    outside.hidden = false;
    const frame = document.createElement('iframe');
    frame.title = url.hostname;
    frame.sandbox =
      'allow-scripts allow-forms allow-presentation' +
      (url.origin === location.origin ? '' : ' allow-same-origin');
    frame.allow = 'fullscreen; encrypted-media; picture-in-picture';
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    const video = url.hostname === 'www.youtube.com' && url.searchParams.get('v');
    if (video && /^[\w-]{11}$/.test(video)) {
      const embed = new URL('https://www.youtube.com/embed/' + video);
      if (video === 'XRlSzEn8IM4') {
        embed.searchParams.set('si', 'AH7dvCNef7a8zIpo');
        embed.searchParams.set('autoplay', '1');
        embed.searchParams.set('mute', '1');
      }
      outside.hidden = true;
      status.textContent = 'YouTube';
      frame.title = 'YouTube video player';
      frame.referrerPolicy = 'origin';
      frame.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
      frame.allowFullscreen = true;
      if (location.protocol === 'file:') {
        // An HTTP parent supplies the referrer that file: documents lack.
        frame.src = 'http://127.0.0.1:8785/waterwolf/youtube.html#' + embed.searchParams.toString() + '&v=' + video;
      } else {
        embed.searchParams.set('origin', location.origin);
        frame.src = embed.href;
      }
    } else {
      frame.src = url.href;
      status.textContent = 'If this site blocks embedding, open it in a new tab.';
    }
    page.replaceChildren(frame);
  }
  async function display() {
    const token = ++revision;
    const entry = visits[index];
    let url = entry.url;
    back.disabled = index === 0;
    next.disabled = index === visits.length - 1;
    page.replaceChildren();
    outside.hidden = true;
    addr.value = url;
    win.caption.textContent = 'Waterwolf';
    if (url === home) return showHome();
    if (url === 'about.html') {
      const frame = document.createElement('iframe');
      frame.title = 'About me';
      frame.src = url;
      page.append(frame);
      status.textContent = 'About me';
      return;
    }
    if (entry.content !== undefined) return renderText(url.slice(5), entry.content);
    try {
      if (url.startsWith(base.href)) url = url.slice(base.href.length);
      if (/^(castaway|waterwolf|tide|doom)\//.test(url)) {
        const docs = await loadWolfDocs();
        if (token !== revision) return;
        if (url === 'castaway/src/') {
          const links = Object.keys(docs)
            .filter((k) => k.startsWith(url))
            .map((k) => k.slice(url.length));
          return renderText(
            'Source.md',
            '# Johnny Reborn source\n\n' + links.map((k) => '- [' + k + '](' + k + ')').join('\n'),
          );
        }
        if (!Object.hasOwn(docs, url)) throw new Error('Document not found.');
        return renderText(url, docs[url]);
      }
      const target = new URL(/^[\w+.-]+:/.test(url) ? url : 'https://' + url);
      if (!['https:', 'http:'].includes(target.protocol)) throw new Error('Enter an HTTP or HTTPS address.');
      entry.url = addr.value = target.href;
      if (/\.(md|markdown|txt)$/i.test(target.pathname)) {
        status.textContent = 'Loading…';
        try {
          const response = await fetch(target, { credentials: 'omit' });
          if (!response.ok) throw new Error();
          const source = await response.text();
          if (token === revision) renderText(target.pathname, source);
          return;
        } catch {
          if (token !== revision) return;
        }
      }
      external(target);
    } catch (error) {
      documentView().textContent = error.message;
      status.textContent = 'Unable to open page';
    }
  }
  function openPublication(event) {
    if (visits[index]?.url !== 'about.html' || event.source !== $('iframe', page)?.contentWindow) return;
    const data = event.data;
    if (data?.type === 'publication' && typeof data.url === 'string' && data.url.startsWith('https://'))
      go(data.url);
  }
  window.addEventListener('message', openPublication);
  win.load = go;
  win.cleanup = () => {
    window.removeEventListener('message', openPublication);
    revision++;
    page.replaceChildren();
  };
  go(initial);
}
