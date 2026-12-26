import type { ReactNode } from 'react'
import { maxSizeLabel } from './limits'

function Topic({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return <section id={id} aria-labelledby={id + '-title'}
    ref={element => { if (element && location.hash === '#' + id) element.scrollIntoView() }}>
    <h2 id={id + '-title'}>{title}</h2>
    {children}
  </section>
}

const topics = [
  ['publish', 'Publish a page'], ['key', 'Your private key'], ['change', 'Change or delete a page'],
  ['modes', 'Static or Interactive'], ['blocked', 'What gets blocked'], ['links', 'Links and contact buttons'],
  ['privacy', 'Who can see it'], ['limits', 'Limits'], ['shortcuts', 'Keyboard shortcuts'],
]

export default function Guide() {
  return <div className="guide wrap">
    <nav className="guide-nav" aria-label="On this page">
      <ul>{topics.map(([id, title]) => <li key={id}><a href={'#' + id}>{title}</a></li>)}</ul>
    </nav>
    <div className="guide-body">
      <h1>Guide</h1>
      <Topic id="publish" title="Publish a page">
        <ol>
          <li>Open <a href="/editor">the editor</a> and paste your HTML, open a file, or pick a template.</li>
          <li>Check the preview. If something won’t work once published, the editor tells you what and how to fix it.</li>
          <li>Select <b>Publish page</b>, then choose a title, an address and how long the page stays up.</li>
          <li>Send the link. Save the private key somewhere only you can reach.</li>
        </ol>
        <p>Your draft is saved in this browser as you type, so you can close the tab and come back to it.</p>
      </Topic>
      <Topic id="key" title="Your private key">
        <p>Tagmoth has no accounts. When you publish, you get a key made for that one page. Whoever holds it can edit or delete the page, so share the link and keep the key.</p>
        <p>You can download the key as a file, copy it into a password manager, or let this browser remember it. The browser option is off until you choose it, because anyone using the same browser could then change your page.</p>
        <h3>If you lose the key</h3>
        <p>We store only a fingerprint of it, so we cannot show it to you again. The page stays up until its end date and then goes away. To replace it sooner, publish a new page and send people the new link.</p>
        <h3>If your page has ended</h3>
        <p>An ended page cannot be brought back, even with its key. If you still have the code, publish it again. The old address is held for 30 days, so you’ll need to pick another one.</p>
      </Topic>
      <Topic id="change" title="Change or delete a page">
        <p>Go to <a href="/manage">Manage a page</a> and paste the key or choose the key file. The page opens in the editor. <b>Save version</b> puts your changes live at the same link.</p>
        <p>A page holds up to five versions, and you can make any of them live again. The address and end date never change. When you delete a page, its link stops working at once and every version is erased.</p>
      </Topic>
      <Topic id="modes" title="Static or Interactive">
        <p><b>Static</b> shows HTML and CSS and removes scripts, form controls and SVG. Use it for invitations, menus, reports and anything else people only read.</p>
        <p><b>Interactive</b> runs the JavaScript in your file. Use it for games, calculators and charts. The page starts as soon as someone opens it. Visitors can stop it from the three dots in the corner.</p>
      </Topic>
      <Topic id="blocked" title="What gets blocked">
        <p>Published pages run in a sealed frame that cannot reach the web. That keeps visitors safe, and it means everything the page needs must be inside the file.</p>
        <dl>
          <dt>Pictures from other sites</dt><dd>Use <b>Add picture</b> in the editor. It shrinks the picture and puts it in the HTML.</dd>
          <dt>Web fonts and linked stylesheets</dt><dd>Paste the CSS into a <code>&lt;style&gt;</code> tag and use fonts people already have.</dd>
          <dt>Libraries from a CDN</dt><dd>Paste the library’s code into the file, or ask your chatbot for a version without it.</dd>
          <dt>Forms, API calls and saved data</dt><dd>Use a <code>mailto:</code> link to hear from people. Values last until the page is closed.</dd>
        </dl>
      </Topic>
      <Topic id="links" title="Links and contact buttons">
        <p>Ordinary links work in both types of page if they use a full address:</p>
        <pre><code>{`<a href="https://wa.me/12025550123">WhatsApp</a>
<a href="mailto:orders@example.com?subject=Cake">Email</a>
<a href="tel:+12025550123">Call</a>`}</code></pre>
        <p>The <a href="/examples/menu">café menu</a> has examples to copy. Links that start with <code>http://</code> or contain a login are blocked.</p>
      </Topic>
      <Topic id="privacy" title="Who can see it">
        <p>Anyone who has the link can open the page and read its code, including comments. There is no password, so leave out anything you wouldn’t want passed on. Search engines are asked not to list published pages.</p>
        <p>See a page that is harmful or pretends to be someone else? Select the three dots in its corner, then <b>Report page</b>.</p>
      </Topic>
      <Topic id="limits" title="Limits">
        <dl>
          <dt>Size</dt><dd>One HTML file up to {maxSizeLabel}, pictures included.</dd>
          <dt>Time online</dt><dd>One hour, 24 hours or 7 days.</dd>
          <dt>Versions</dt><dd>Five for each page.</dd>
          <dt>Publishing</dt><dd>20 uploads every ten minutes from one connection.</dd>
          <dt>Addresses</dt><dd>3 to 48 lowercase letters, numbers and single hyphens. An address is held for 30 days after the page ends.</dd>
        </dl>
      </Topic>
      <Topic id="shortcuts" title="Keyboard shortcuts">
        <dl>
          <dt><kbd>Ctrl</kbd> or <kbd>⌘</kbd> + <kbd>F</kbd></dt><dd>Find and replace in the code</dd>
          <dt><kbd>Ctrl</kbd> or <kbd>⌘</kbd> + <kbd>Enter</kbd></dt><dd>Run or stop an Interactive preview</dd>
          <dt><kbd>Ctrl</kbd> or <kbd>⌘</kbd> + <kbd>S</kbd></dt><dd>Save the draft now. It also saves by itself.</dd>
          <dt><kbd>Esc</kbd></dt><dd>Leave the full-screen preview</dd>
        </dl>
      </Topic>
    </div>
  </div>
}
