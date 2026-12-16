// The frame round every Ember page: sidebar, page bar, penguin tab, theme and reading options.
// Same markup and classes as public/assets/shell.js, so rebuilt and not-yet-rebuilt pages match.
import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { service } from '@ember/service';
import { on } from '@ember/modifier';
import { fn } from '@ember/helper';
import { htmlSafe } from '@ember/template';
import { modifier } from 'ember-modifier';
import {
  ROOT,
  categories,
  href,
  store,
  svgIcon,
  toolById,
  toolId,
  tools,
  version,
} from 'bi-toolkit/lib/site';
import PenguinTab from './penguin-tab';
import ReadingOptions from './reading-options';

const HOME_SVG = htmlSafe(
  '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/></svg>',
);
const MENU_SVG = htmlSafe(
  '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
);
const THEME_SVG = {
  light:
    '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/></svg>',
  dark: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/></svg>',
  auto: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="8.5"/><path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor"/></svg>',
};

export default class SiteShell extends Component {
  @service router;
  @tracked q = '';
  @tracked theme = document.documentElement.getAttribute('data-theme') || 'auto';
  @tracked open = false; // phone: sidebar slid in
  @tracked mini = store.get('bitk.side.mini') === '1';

  root = ROOT;
  home = HOME_SVG;
  menuSvg = MENU_SVG;
  ver = version();

  get current() {
    const r = this.router.currentRoute;
    if (r && r.name === 'tool') return toolById(r.params.id);
    return null;
  }
  get isHome() {
    const r = this.router.currentRoute;
    return !r || r.name === 'index';
  }
  get page() {
    const r = this.router.currentRoute;
    if (r && r.name === 'about') return { name: 'About', desc: 'Who made this, and how to report a problem or suggest a tool' };
    if (r && r.name === 'changelog') return { name: 'Changelog', desc: 'What changed in each version' };
    return (
      this.current || {
        name: 'Home',
        desc: 'Small tools for SQL Server, EBS, ILR and SSRS work',
      }
    );
  }
  get groups() {
    const q = this.q.trim().toLowerCase();
    const cur = this.current;
    return categories()
      .map((c) => ({
        name: c,
        items: tools()
          .filter((t) => t.cat === c)
          .filter(
            (t) =>
              !q ||
              (t.name + ' ' + t.desc + ' ' + t.cat + ' ' + (t.tags || []).join(' '))
                .toLowerCase()
                .includes(q),
          )
          .map((t) => ({
            name: t.name,
            title: t.name + ': ' + t.desc,
            href: href(t),
            on: cur === t,
            icon: htmlSafe(svgIcon(t.svg, 19)),
            txt: svgIcon(t.svg, 19) ? '' : t.icon || t.name.slice(0, 2),
          })),
      }))
      .filter((g) => g.items.length);
  }
  get themeIcon() {
    return htmlSafe(THEME_SVG[this.theme] || THEME_SVG.auto);
  }
  get themeTitle() {
    return 'Light or dark: ' + this.theme + ' (click to change)';
  }

  // body classes for the grid layout, the folded rail and the phone drawer
  // Widen the sidebar just enough for the longest tool name to clear the penguin tab,
  // whatever font and letter spacing the reading options have set.
  fitSide = modifier((aside) => {
    const root = document.documentElement;
    const fit = () => {
      root.style.removeProperty('--sidew');
      if (!window.matchMedia('(min-width: 861px)').matches) return;
      const side = aside.getBoundingClientRect(), tab = document.querySelector('.penguin-tab');
      if (!side.width || document.body.classList.contains('side-mini')) return;
      let right = 0;
      aside.querySelectorAll('.sidenav .item > span:not(.sic)').forEach((s) => {
        const r = document.createRange();
        r.selectNodeContents(s);
        right = Math.max(right, r.getBoundingClientRect().right);
      });
      const overlap = tab ? tab.getBoundingClientRect().width : 0; // the tab sits over the sidebar's right edge
      const need = Math.ceil(right - side.left + overlap + 10);
      // compare with the width the stylesheet asks for, not the measured one: the sidebar animates its width
      const base = parseFloat(getComputedStyle(document.body).getPropertyValue('--sidew')) || side.width;
      if (need > base) root.style.setProperty('--sidew', Math.min(need, 480) + 'px');
    };
    const later = () => requestAnimationFrame(() => requestAnimationFrame(fit));
    const mo = new MutationObserver(later);
    mo.observe(root, { attributes: true, attributeFilter: ['data-font', 'data-space'] });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(later);
    // a newly picked font loads after the switch: measure again once it has
    if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', later);
    window.addEventListener('resize', later);
    later();
    return () => {
      mo.disconnect();
      if (document.fonts && document.fonts.removeEventListener) document.fonts.removeEventListener('loadingdone', later);
      window.removeEventListener('resize', later);
    };
  });
  // Screen readers: the kit's rows show a title beside each switch or box but don't link them.
  // Give every unnamed control its row's title (or, outside a row, its placeholder) as its name.
  nameControls = modifier(() => {
    let seq = 0, raf = 0;
    const named = (el) =>
      el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') || el.title || (el.id && document.querySelector('label[for="' + CSS.escape(el.id) + '"]')) || el.closest('label');
    const run = () => {
      raf = 0;
      document.querySelectorAll('main input:not([type=hidden]):not([type=file]), main textarea, main select').forEach((el) => {
        if (named(el)) return;
        const t = el.closest('.canon-row')?.querySelector('.canon-row-title');
        if (t && t.textContent.trim()) {
          if (!t.id) t.id = 'rt-' + ++seq;
          el.setAttribute('aria-labelledby', t.id);
        } else if (el.placeholder) el.setAttribute('aria-label', el.placeholder);
        else {
          // last resort: the heading of the panel it sits in
          const h = el.closest('.frame')?.querySelector('.canon-heading');
          if (h && h.textContent.trim()) el.setAttribute('aria-label', h.textContent.trim());
        }
      });
    };
    const later = () => {
      if (!raf) raf = requestAnimationFrame(run);
    };
    const mo = new MutationObserver(later);
    mo.observe(document.body, { childList: true, subtree: true });
    later();
    return () => {
      mo.disconnect();
      if (raf) cancelAnimationFrame(raf);
    };
  });
  frame = modifier(() => {
    const b = document.body;
    b.classList.add('shell');
    const keys = (e) => {
      if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) {
        e.preventDefault();
        const hs = document.getElementById('homebox');
        if (hs && window.innerWidth > 860) hs.focus();
        else {
          this.open = true;
          this.setMini(false);
          document.querySelector('.sidesearch input')?.focus();
        }
      }
    };
    document.addEventListener('keydown', keys);
    return () => {
      document.removeEventListener('keydown', keys);
      b.classList.remove('shell');
    };
  });
  bodyState = modifier((el, [mini, open]) => {
    document.body.classList.toggle('side-mini', mini);
    document.body.classList.toggle('side-open', open);
  });
  scrollToOn = modifier((el) => {
    const on = el.querySelector('a.item.on');
    if (on && on.scrollIntoView) on.scrollIntoView({ block: 'nearest' });
  });

  setMini = (v) => {
    this.mini = v;
    store.set('bitk.side.mini', v ? '1' : null);
  };
  toggleMini = () => this.setMini(!this.mini);
  search = (e) => (this.q = e.target.value);
  searchKeys = (e) => {
    if (e.key === 'Enter') {
      const a = e.target.closest('.sidebar').querySelector('.group a.item');
      if (a) a.click();
    }
    if (e.key === 'Escape') {
      this.q = '';
      e.target.value = '';
      e.target.blur();
    }
  };
  // Rebuilt tools change page inside the app; the rest load their own page
  go = (item, e) => {
    this.open = false;
    const id = /tools\/([^/]+)\/$/.exec(item.href);
    if (id && !e.ctrlKey && !e.metaKey && !e.shiftKey && e.button === 0) {
      e.preventDefault();
      this.router.transitionTo('tool', id[1]);
      window.scrollTo(0, 0);
    }
  };
  goHome = (e) => {
    this.open = false;
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    this.router.transitionTo('index');
    window.scrollTo(0, 0);
  };
  goAbout = (e) => this.goPage('about', e);
  goChangelog = (e) => this.goPage('changelog', e);
  goPage(route, e) {
    this.open = false;
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    this.router.transitionTo(route);
    window.scrollTo(0, 0);
  }
  toggleOpen = () => (this.open = !this.open);
  close = () => (this.open = false);
  cycleTheme = () => {
    const next =
      this.theme === 'auto' ? 'light' : this.theme === 'light' ? 'dark' : 'auto';
    const r = document.documentElement;
    if (next === 'auto') r.removeAttribute('data-theme');
    else r.setAttribute('data-theme', next);
    store.set('bitk.theme', next === 'auto' ? null : next);
    this.theme = next;
  };

  <template>
    <aside class="sidebar" {{this.frame}} {{this.fitSide}} {{this.nameControls}} {{this.bodyState this.mini this.open}}>
      <div class="brand">
        <a class="bhome" href={{this.root}} aria-label="BI Toolkit home" {{on "click" this.goHome}}>
          <svg class="logo" viewBox="0 0 64 64" aria-hidden="true"><clipPath id="bitk-logo-clip"><circle cx="32" cy="32" r="31"/></clipPath><circle cx="32" cy="32" r="31" style="fill:var(--logo)"/><g clip-path="url(#bitk-logo-clip)"><path fill="#ffffff" d="M44.6 41.6c3.4-3.6 6.4-8.6 8.2-14.6.6-2 3-2.2 3.4-.2 1 5.6-1 13.4-5.6 19.2z"/><path fill="#ffffff" d="M32 13c-11 0-18 7.6-18 17.4 0 4.6 1.6 8.4 4.4 11.4C12 46 8 53 7 64h50c-1-11-5-18-11.4-22.2 2.8-3 4.4-6.8 4.4-11.4C50 20.6 43 13 32 13z"/><path style="fill:var(--logo)" d="M32 15.6c-9.4 0-15 6.1-15 14.1 0 2.6.7 5 2 7 2.8-4.4 7.4-7 13-7s10.2 2.6 13 7c1.3-2 2-4.4 2-7 0-8-5.6-14.1-15-14.1z"/><path fill="none" style="stroke:var(--logo)" stroke-width="2.4" stroke-linecap="round" d="M19.6 44.5C16.5 50 15 56 14.6 66"/><path fill="none" style="stroke:var(--logo)" stroke-width="2.2" stroke-linecap="round" d="M32 44.6c-6 0-9.6 6-9.6 13.4 0 3 .4 5.6 1.2 8M32 44.6c6 0 9.6 6 9.6 13.4 0 3-.4 5.6-1.2 8"/><circle cx="26" cy="26.2" r="2.6" fill="#ffffff"/><circle cx="38" cy="26.2" r="2.6" fill="#ffffff"/><path style="fill:var(--logo)" d="M27.8 32.6h8.4L32 40.4z"/></g></svg>
        </a>
        <span class="bt">
          <a class="bn" href={{this.root}} {{on "click" this.goHome}}>BI Toolkit</a>
          <a class="bs" href="{{this.root}}about/" title="About, contact and bio" {{on "click" this.goAbout}}>Developed by LR</a>
        </span>
        {{#if this.ver}}
          <a class="ver" href="{{this.root}}changelog/" title="What's new: changelog" {{on "click" this.goChangelog}}>v{{this.ver}}</a>
        {{/if}}
      </div>
      <div class="sidesearch">
        <input type="search" placeholder="Search tools…" aria-label="Search tools" {{on "input" this.search}} {{on "keydown" this.searchKeys}} />
        <kbd>Ctrl K</kbd>
      </div>
      <nav class="sidenav" {{this.scrollToOn}}>
        <a class="item {{if this.isHome 'on'}}" href={{this.root}} {{on "click" this.goHome}}>
          <span class="sic home">{{this.home}}</span><span>Home</span>
        </a>
        {{#each this.groups as |g|}}
          <div class="group">
            <div class="gh">{{g.name}}</div>
            {{#each g.items as |t|}}
              <a class="item {{if t.on 'on'}}" href={{t.href}} title={{t.title}} {{on "click" (fn this.go t)}}>
                {{#if t.txt}}<span class="sic txt" aria-hidden="true">{{t.txt}}</span>{{else}}<span class="sic" aria-hidden="true">{{t.icon}}</span>{{/if}}
                <span>{{t.name}}</span>
              </a>
            {{/each}}
          </div>
        {{/each}}
      </nav>
      <div class="sidefoot">No logins · nothing uploaded · <a href="{{this.root}}about/" {{on "click" this.goAbout}}>About</a></div>
    </aside>
    <div class="mainwrap">
      <header class="pagebar">
        <button type="button" class="iconbtn menu" aria-label="Menu" {{on "click" this.toggleOpen}}>{{this.menuSvg}}</button>
        <div class="crumb"><span class="cn">{{this.page.name}}</span><span class="cd">{{this.page.desc}}</span></div>
        <div class="baracts">
          <ReadingOptions />
          <button type="button" class="iconbtn" aria-label="Light or dark" title={{this.themeTitle}} {{on "click" this.cycleTheme}}>{{this.themeIcon}}</button>
        </div>
      </header>
      {{yield}}
    </div>
    <div class="scrim" {{on "click" this.close}}></div>
    <PenguinTab @label={{this.page.name}} @mini={{this.mini}} @onFold={{this.toggleMini}} />
  </template>
}
