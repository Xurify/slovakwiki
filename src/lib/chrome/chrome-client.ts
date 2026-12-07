import {
  SFX_CHANGE_EVENT,
  getInitialSfxPreference,
  setSfxPreference,
  toggleSfxPreference,
} from "$lib/audio/sfx";
import {
  THEME_CHANGE_EVENT,
  applyTheme,
  cycleThemePreference,
  getInitialThemePreference,
  getStoredThemePreference,
  subscribeSystemTheme,
  themePreferenceLabel,
} from "$lib/chrome/theme";

const HAMBURGER_PATH = "M4 7h16M4 12h16M4 17h16";
const CLOSE_PATH = "M6 6l12 12M18 6 6 18";

function initThemeToggle(): void {
  const button = document.querySelector<HTMLButtonElement>("[data-theme-toggle]");
  if (!button) return;

  function syncLabel(): void {
    const preference = getInitialThemePreference();
    const label = `Theme: ${themePreferenceLabel(preference)}. Click to switch.`;
    button!.setAttribute("aria-label", label);
    button!.setAttribute("title", label);
  }

  syncLabel();

  button.addEventListener("click", () => {
    const next = cycleThemePreference(getInitialThemePreference());
    applyTheme(next);
  });

  window.addEventListener(THEME_CHANGE_EVENT, syncLabel);
  subscribeSystemTheme(() => {
    if (getStoredThemePreference() === "system") {
      applyTheme("system");
    }
  });
}

function initSfxToggle(): void {
  const button = document.querySelector<HTMLButtonElement>("[data-sfx-toggle]");
  if (!button) return;

  function syncState(): void {
    const enabled = getInitialSfxPreference() === "on";
    const label = enabled ? "Sound on. Click to mute." : "Sound muted. Click to unmute.";
    button!.setAttribute("aria-label", label);
    button!.setAttribute("title", label);
    button!.setAttribute("aria-pressed", String(enabled));
    if (enabled) {
      button!.removeAttribute("data-muted");
    } else {
      button!.setAttribute("data-muted", "");
    }
  }

  syncState();

  button.addEventListener("click", () => {
    const next = toggleSfxPreference(getInitialSfxPreference());
    setSfxPreference(next);
  });

  window.addEventListener(SFX_CHANGE_EVENT, syncState);
}

function initMoreDropdown(): void {
  const details = document.querySelector<HTMLDetailsElement>("[data-more-menu]");
  if (!details) return;

  document.addEventListener("pointerdown", (event) => {
    if (!details.open) return;
    if (event.target instanceof Node && details.contains(event.target)) return;
    details.open = false;
  });

  document.addEventListener("keydown", (event) => {
    if (details.open && event.key === "Escape") {
      details.open = false;
    }
  });
}

function initMobileMenu(): void {
  const header = document.querySelector<HTMLElement>("[data-site-header]");
  const toggleButton = document.querySelector<HTMLButtonElement>("[data-menu-toggle]");
  if (!header || !toggleButton) return;

  let menuOpen = false;
  let backdrop: HTMLDivElement | null = null;
  let drawer: HTMLElement | null = null;
  let previousOverflow = "";
  let previousUserSelect = "";

  function headerHeightPx(): number {
    return Math.ceil(header!.getBoundingClientRect().height);
  }

  function syncOffset(): void {
    const top = `${headerHeightPx()}px`;
    if (backdrop) backdrop.style.top = top;
    if (drawer) drawer.style.top = top;
  }

  function ensureDrawer(): void {
    if (backdrop && drawer) return;

    backdrop = document.createElement("div");
    backdrop.className = "sh-bd pointer-events-none opacity-0";
    backdrop.setAttribute("role", "presentation");
    backdrop.setAttribute("aria-hidden", "true");
    backdrop.setAttribute("inert", "");
    backdrop.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      setOpen(false);
    });
    backdrop.addEventListener("contextmenu", (event) => event.preventDefault());

    drawer = document.createElement("nav");
    drawer.id = "mobile-navigation";
    drawer.className = "sh-dr pointer-events-none translate-x-full";
    drawer.setAttribute("aria-label", "Mobile navigation");
    drawer.setAttribute("aria-hidden", "true");
    drawer.setAttribute("inert", "");

    const primaryLinks = header!.querySelectorAll<HTMLAnchorElement>(
      "[data-primary-nav-link]",
    );
    for (const sourceLink of primaryLinks) {
      const link = document.createElement("a");
      link.className = "sh-dr-p";
      link.href = sourceLink.getAttribute("href") ?? "/";
      link.textContent = sourceLink.textContent?.trim() ?? "";
      const current = sourceLink.getAttribute("aria-current");
      if (current) link.setAttribute("aria-current", current);
      link.tabIndex = -1;
      link.addEventListener("click", () => setOpen(false));
      drawer.append(link);
    }

    const groups = header!.querySelectorAll<HTMLElement>("[data-more-group]");
    for (const group of groups) {
      const groupTitle = group.getAttribute("aria-label");
      if (groupTitle) {
        const heading = document.createElement("p");
        heading.className = "sh-dr-g";
        heading.textContent = groupTitle;
        drawer.append(heading);
      }

      const items = group.querySelectorAll<HTMLAnchorElement>("a");
      for (const sourceItem of items) {
        const link = document.createElement("a");
        link.className = "sh-dr-i";
        link.href = sourceItem.getAttribute("href") ?? "/";
        link.textContent = sourceItem.textContent?.trim() ?? "";
        const current = sourceItem.getAttribute("aria-current");
        if (current) link.setAttribute("aria-current", current);
        link.tabIndex = -1;
        link.addEventListener("click", () => setOpen(false));
        drawer.append(link);
      }
    }

    syncOffset();
    header!.insertAdjacentElement("afterend", backdrop);
    backdrop.insertAdjacentElement("afterend", drawer);

    const observer = new ResizeObserver(syncOffset);
    observer.observe(header!);
  }

  function setOpen(next: boolean): void {
    if (menuOpen === next) return;
    if (next) ensureDrawer();
    menuOpen = next;

    header!.classList.toggle("is-open", next);
    toggleButton!.setAttribute("aria-expanded", String(next));
    toggleButton!.setAttribute("aria-label", next ? "Close menu" : "Open menu");

    const pathElement = toggleButton!.querySelector("path");
    if (pathElement) {
      pathElement.setAttribute("d", next ? CLOSE_PATH : HAMBURGER_PATH);
    }

    const main = document.getElementById("main-content");
    const footer = document.querySelector("footer");

    if (backdrop && drawer) {
      syncOffset();
      backdrop.classList.toggle("opacity-100", next);
      backdrop.classList.toggle("opacity-0", !next);
      backdrop.classList.toggle("pointer-events-none", !next);
      drawer.classList.toggle("translate-x-0", next);
      drawer.classList.toggle("translate-x-full", !next);
      drawer.classList.toggle("pointer-events-none", !next);
      drawer.setAttribute("aria-hidden", String(!next));

      if (next) {
        backdrop.removeAttribute("inert");
        drawer.removeAttribute("inert");
      } else {
        backdrop.setAttribute("inert", "");
        drawer.setAttribute("inert", "");
      }

      for (const link of drawer.querySelectorAll<HTMLAnchorElement>("a")) {
        link.tabIndex = next ? 0 : -1;
      }
    }

    if (next) {
      window.getSelection()?.removeAllRanges();
      main?.setAttribute("inert", "");
      footer?.setAttribute("inert", "");
      previousOverflow = document.body.style.overflow;
      previousUserSelect = document.body.style.userSelect;
      document.body.style.overflow = "hidden";
      document.body.style.userSelect = "none";
    } else {
      main?.removeAttribute("inert");
      footer?.removeAttribute("inert");
      document.body.style.overflow = previousOverflow;
      document.body.style.userSelect = previousUserSelect;
    }
  }

  toggleButton.addEventListener("click", () => setOpen(!menuOpen));

  document.addEventListener("keydown", (event) => {
    if (menuOpen && event.key === "Escape") {
      setOpen(false);
    }
  });

  window.addEventListener("resize", () => {
    if (menuOpen && window.matchMedia("(min-width: 801px)").matches) {
      setOpen(false);
    }
  });
}

function initHeaderSearch(): void {
  const host = document.querySelector<HTMLElement>("[data-header-search]");
  if (!host) return;

  let hydrated = false;
  let hydrating = false;

  async function hydrateSearch(options: {
    focus?: boolean;
    openPanel?: boolean;
  }): Promise<void> {
    if (hydrated || hydrating) return;
    hydrating = true;

    const [{ mount }, { default: SearchBox }] = await Promise.all([
      import("svelte"),
      import("$lib/search/SearchBox.svelte"),
    ]);

    // Read the static input only now: whatever was typed while the chunks loaded is in it.
    const currentInput = host!.querySelector<HTMLInputElement>("#header-search");
    const typedValue = currentInput?.value ?? "";
    const selectionStart = currentInput?.selectionStart;
    const selectionEnd = currentInput?.selectionEnd;
    const hadFocus = document.activeElement === currentInput;

    const placeholder = currentInput?.placeholder ?? "Search words, grammar, lessons";

    host!.replaceChildren();
    mount(SearchBox, {
      target: host!,
      props: {
        class: "",
        id: "header-search",
        initialQuery: typedValue,
        placeholder,
      },
    });
    hydrated = true;

    const mountedInput = host!.querySelector<HTMLInputElement>("#header-search");
    if (mountedInput && (options.focus || hadFocus)) {
      mountedInput.focus();
      if (typeof selectionStart === "number" && typeof selectionEnd === "number") {
        mountedInput.setSelectionRange(selectionStart, selectionEnd);
      }
      if (options.openPanel) {
        mountedInput.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
      }
    }
  }

  host.addEventListener(
    "pointerenter",
    () => {
      void hydrateSearch({});
    },
    { once: true },
  );

  host.addEventListener("pointerdown", () => {
    void hydrateSearch({ focus: true, openPanel: true });
  });

  host.addEventListener("focusin", () => {
    void hydrateSearch({ focus: true });
  });

  document.addEventListener("keydown", (event) => {
    if (hydrated) return;
    if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) return;
    if (host.offsetParent === null) return;

    const target = event.target;
    if (
      target instanceof HTMLElement &&
      (target.isContentEditable ||
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.tagName === "SELECT")
    ) {
      return;
    }

    event.preventDefault();
    void hydrateSearch({ focus: true, openPanel: true });
  });
}

function initDelegatedAudio(): void {
  document.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;

    const button = target.closest<HTMLButtonElement>("button[data-as]");
    if (!button) return;

    void import("$lib/audio/delegated-audio").then(({ toggleDelegatedAudio }) => {
      toggleDelegatedAudio(button);
    });
  });
}

initThemeToggle();
initSfxToggle();
initMoreDropdown();
initMobileMenu();
initHeaderSearch();
initDelegatedAudio();
