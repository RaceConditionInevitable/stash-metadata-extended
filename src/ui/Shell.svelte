<script lang="ts">
  import { resolveRoute, routes } from "../plugin/routes";

  let current = $state.raw(resolveRoute(window.location.hash));
</script>

<svelte:head>
  <title>{current.title} · SMX</title>
</svelte:head>
<svelte:window
  onhashchange={() => (current = resolveRoute(window.location.hash))}
/>

<div class="shell">
  <header>
    <strong>SMX</strong>
    <span>Stash Metadata Extended</span>
    <a class="classic" href="../../../">
      Classic Stash <span aria-hidden="true">↗</span>
    </a>
  </header>
  <nav aria-label="SMX">
    {#each routes as route (route.id)}
      <a
        href={"#" + route.id}
        aria-current={current.id === route.id ? "page" : undefined}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24">
          <path d={route.icon} />
        </svg>
        {route.title}
      </a>
    {/each}
  </nav>
  <main aria-live="polite" aria-atomic="true">
    <h1>{current.title}</h1>
    {#if current.id === "dashboard"}
      <section>
        <h2>Explore the SMX preview</h2>
        <p>
          Choose a section to explore the layout. Browsing and tagging are not
          yet available in SMX.
        </p>
        <p>
          Use <b>Classic Stash</b> to open your library or manage your server.
        </p>
      </section>
    {:else}
      <section>
        <svg aria-hidden="true" viewBox="0 0 24 24">
          <path d={current.icon} />
        </svg>
        <h2>Not yet available</h2>
        <p>This section is planned for a later release.</p>
      </section>
    {/if}
  </main>
</div>

<style>
  :global(body) {
    margin: 0;
  }
  .shell {
    --bg: #101520;
    --panel: #1c2535;
    --line: #394559;
    --ink: #f0f5ff;
    --sub: #b7c5d9;
    --accent: #6de3cd;
    --active: #143937;
    background: var(--bg);
    color: var(--ink);
    min-height: 100dvh;
    font:
      1rem/1.6 system-ui,
      sans-serif;
    display: grid;
    grid-template-columns: 17rem minmax(0, 1fr);
    grid-template-rows: auto 1fr;
  }
  @media (prefers-color-scheme: light) {
    .shell {
      --bg: #f4f7fb;
      --panel: white;
      --line: #c5d2df;
      --ink: #192438;
      --sub: #475970;
      --accent: #006956;
      --active: #dbf5ec;
    }
  }
  header,
  nav {
    background: var(--panel);
  }
  header {
    grid-column: 1/-1;
    display: flex;
    align-items: center;
    gap: 1rem;
    padding: 0.75rem 1.5rem;
    border-bottom: 1px solid var(--line);
    color: var(--sub);
  }
  strong {
    color: var(--accent);
    letter-spacing: 0.12em;
    font-size: 1.35rem;
  }
  .classic {
    margin-left: auto;
    border: 1px solid var(--line);
    color: var(--ink);
  }
  nav {
    padding: 1rem;
    border-right: 1px solid var(--line);
  }
  a {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    padding: 0.65rem 0.8rem;
    border-radius: 0.5rem;
    font-weight: 550;
    color: var(--sub);
    text-decoration: none;
  }
  nav a + a {
    margin-top: 0.25rem;
  }
  a:hover {
    color: var(--ink);
    background: var(--bg);
  }
  a[aria-current] {
    background: var(--active);
    color: var(--accent);
    box-shadow: inset 3px 0 currentColor;
  }
  a:focus-visible {
    outline: 3px solid var(--accent);
    outline-offset: 2px;
  }
  svg {
    width: 1.2rem;
    flex: none;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.8;
    stroke-linejoin: round;
    stroke-linecap: round;
  }
  main {
    padding: clamp(1rem, 5vw, 5rem);
    overflow-wrap: anywhere;
  }
  h1 {
    font-size: clamp(1.8rem, 4vw, 3rem);
    line-height: 1.15;
    margin: 0 0 2rem;
  }
  section {
    border: 1px solid var(--line);
    background: var(--panel);
    padding: clamp(1.25rem, 4vw, 3rem);
    border-radius: 1rem;
    max-width: 42rem;
  }
  section svg {
    color: var(--accent);
    width: 2rem;
    margin-bottom: 1rem;
  }
  h2 {
    font-size: 1.35rem;
    margin: 0;
  }
  p {
    color: var(--sub);
    max-width: 56ch;
    margin: 0.6rem 0 0;
  }
  @media (max-width: 46rem) {
    .shell {
      grid-template-columns: minmax(0, 1fr);
      grid-template-rows: auto auto 1fr;
    }
    header {
      padding: 0.6rem 1rem;
    }
    header > span {
      display: none;
    }
    nav {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 0.25rem;
      padding: 0.5rem;
      border: 0;
      border-bottom: 1px solid var(--line);
    }
    nav a {
      font-size: 0.875rem;
      padding: 0.45rem;
      gap: 0.45rem;
      min-height: 2rem;
      overflow-wrap: anywhere;
    }
    nav a + a {
      margin: 0;
    }
    main {
      padding-top: 1.5rem;
    }
    h1 {
      margin-bottom: 1rem;
    }
  }
</style>
