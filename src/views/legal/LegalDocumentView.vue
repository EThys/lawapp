<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, RouterLink } from 'vue-router'
import { getLegalDocument, LEGAL_NAV } from '@/data/legalDocuments'

const route = useRoute()
const doc = computed(() => getLegalDocument(String(route.params.slug ?? '')))
</script>

<template>
  <div class="legal">
    <div class="legal__shell">
      <aside class="legal__aside" aria-label="Documents légaux">
        <p class="legal__aside-title">Informations légales</p>
        <nav class="legal__aside-nav">
          <RouterLink
            v-for="item in LEGAL_NAV"
            :key="item.id"
            :to="item.to"
            class="legal__aside-link"
            active-class="legal__aside-link--on"
          >
            {{ item.label }}
          </RouterLink>
        </nav>
      </aside>

      <article v-if="doc" class="legal__doc">
        <header class="legal__head">
          <p class="legal__updated">Mis à jour le {{ doc.updatedAt }}</p>
          <h1 class="font-display">{{ doc.title }}</h1>
          <p class="legal__summary">{{ doc.summary }}</p>
        </header>

        <section v-for="(section, i) in doc.sections" :key="i" class="legal__section">
          <h2>{{ section.heading }}</h2>
          <p v-for="(p, j) in section.paragraphs" :key="j">{{ p }}</p>
          <ul v-if="section.bullets?.length">
            <li v-for="(b, k) in section.bullets" :key="k">{{ b }}</li>
          </ul>
        </section>

        <p class="legal__foot">
          Des questions ?
          <a href="mailto:contact@lawapp50.com">contact@lawapp50.com</a>
        </p>
      </article>

      <div v-else class="legal__missing">
        <h1 class="font-display">Document introuvable</h1>
        <p>Ce document légal n’existe pas.</p>
        <RouterLink to="/legal/confidentialite">Voir la confidentialité</RouterLink>
      </div>
    </div>
  </div>
</template>

<style scoped>
.legal {
  background: var(--color-paper);
  min-height: calc(100svh - 8rem);
  font-family: var(--font-sans);
  color: var(--color-ink);
}

.legal__shell {
  max-width: 76rem;
  margin: 0 auto;
  padding: 1.5rem 1rem 3rem;
  display: grid;
  gap: 1.5rem;
}

@media (min-width: 900px) {
  .legal__shell {
    grid-template-columns: 14rem minmax(0, 1fr);
    gap: 2.5rem;
    padding: 2rem 2rem 4rem;
  }
}

.legal__aside {
  background: white;
  border: 1px solid var(--color-line);
  border-radius: 0.75rem;
  padding: 1rem;
  height: fit-content;
}

.legal__aside-title {
  margin: 0 0 0.75rem;
  font-size: 0.75rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--color-ink-faint);
}

.legal__aside-nav {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.legal__aside-link {
  display: block;
  padding: 0.55rem 0.65rem;
  border-radius: 0.45rem;
  color: var(--color-ink-muted);
  font-size: 0.875rem;
  font-weight: 550;
  text-decoration: none;
}

.legal__aside-link:hover {
  background: var(--color-paper-warm);
  color: var(--color-ink);
}

.legal__aside-link--on {
  background: var(--color-accent-light);
  color: var(--color-brand);
  font-weight: 700;
}

.legal__doc {
  background: white;
  border: 1px solid var(--color-line);
  border-radius: 0.75rem;
  padding: 1.35rem 1.15rem 1.75rem;
}

@media (min-width: 640px) {
  .legal__doc {
    padding: 1.75rem 2rem 2.25rem;
  }
}

.legal__updated {
  margin: 0 0 0.45rem;
  font-size: 0.8125rem;
  color: var(--color-ink-faint);
}

.legal__head h1 {
  margin: 0;
  font-size: clamp(1.45rem, 3vw, 1.9rem);
  color: var(--color-ink);
}

.legal__summary {
  margin: 0.85rem 0 0;
  font-size: 0.95rem;
  line-height: 1.55;
  color: var(--color-ink-muted);
}

.legal__section {
  margin-top: 1.5rem;
  padding-top: 1.25rem;
  border-top: 1px solid var(--color-line);
}

.legal__section h2 {
  margin: 0 0 0.65rem;
  font-family: var(--font-display);
  font-size: 1.05rem;
  font-weight: 700;
  letter-spacing: -0.02em;
}

.legal__section p {
  margin: 0 0 0.65rem;
  font-size: 0.9375rem;
  line-height: 1.6;
  color: var(--color-ink-muted);
}

.legal__section ul {
  margin: 0.35rem 0 0;
  padding-left: 1.15rem;
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}

.legal__section li {
  font-size: 0.9375rem;
  line-height: 1.5;
  color: var(--color-ink-muted);
}

.legal__foot {
  margin: 2rem 0 0;
  padding-top: 1rem;
  border-top: 1px solid var(--color-line);
  font-size: 0.875rem;
  color: var(--color-ink-faint);
}

.legal__foot a {
  color: var(--color-brand);
  font-weight: 650;
  text-decoration: none;
}

.legal__foot a:hover {
  text-decoration: underline;
}

.legal__missing {
  background: white;
  border: 1px solid var(--color-line);
  border-radius: 0.75rem;
  padding: 2rem;
}

.legal__missing h1 {
  margin: 0 0 0.5rem;
}

.legal__missing a {
  color: var(--color-brand);
  font-weight: 650;
}
</style>
