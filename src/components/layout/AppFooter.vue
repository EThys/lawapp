<script setup lang="ts">
import { RouterLink } from 'vue-router'
import AppLogo from '@/components/brand/AppLogo.vue'
import { LEGAL_NAV } from '@/data/legalDocuments'

const year = new Date().getFullYear()

const rgpdLinks = [
  { label: 'Vos droits RGPD', to: '/legal/confidentialite' },
  { label: 'Cookies', to: '/legal/cookies' },
] as const
</script>

<template>
  <footer class="gafam-footer">
    <div class="gafam-footer__shell">
      <div class="gafam-footer__top">
        <RouterLink to="/" class="gafam-footer__brand" aria-label="LawApp50, accueil">
          <AppLogo size="sm" />
        </RouterLink>
        <p class="gafam-footer__tagline">
          Plateforme juridique pour enseigner, évaluer et partager le droit.
        </p>
      </div>

      <div class="gafam-footer__grid">
        <section class="gafam-footer__col">
          <h2>Légal</h2>
          <ul>
            <li v-for="item in LEGAL_NAV" :key="item.id">
              <RouterLink :to="item.to">{{ item.label }}</RouterLink>
            </li>
          </ul>
        </section>

        <section class="gafam-footer__col">
          <h2>RGPD</h2>
          <ul>
            <li v-for="item in rgpdLinks" :key="item.to">
              <RouterLink :to="item.to">{{ item.label }}</RouterLink>
            </li>
          </ul>
        </section>

        <section class="gafam-footer__col">
          <h2>Contact</h2>
          <ul>
            <li>
              <a href="mailto:contact@lawapp50.com">contact@lawapp50.com</a>
            </li>
            <li>
              <RouterLink to="/#faq">FAQ</RouterLink>
            </li>
          </ul>
          <p class="gafam-footer__note">
            Pour exercer vos droits (accès, rectification, effacement), écrivez-nous.
          </p>
        </section>
      </div>

      <div class="gafam-footer__bottom">
        <div class="gafam-footer__meta">
          <span class="gafam-footer__locale">Kinshasa, RDC</span>
          <span class="gafam-footer__dot" aria-hidden="true" />
          <span class="gafam-footer__copy">Copyright © {{ year }} LawApp50</span>
        </div>
        <nav class="gafam-footer__legal-row" aria-label="Liens légaux rapides">
          <RouterLink
            v-for="item in LEGAL_NAV"
            :key="`row-${item.id}`"
            :to="item.to"
          >
            {{ item.label }}
          </RouterLink>
        </nav>
      </div>
    </div>
  </footer>
</template>

<style src="@/components/layout/app-footer.css"></style>
