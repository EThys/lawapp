export type LegalDocId =
  | 'confidentialite'
  | 'conditions'
  | 'code-de-conduite'
  | 'cookies'
  | 'mentions'

export interface LegalSection {
  heading: string
  paragraphs: string[]
  bullets?: string[]
}

export interface LegalDocument {
  id: LegalDocId
  title: string
  updatedAt: string
  summary: string
  sections: LegalSection[]
}

const CONTROLLER = 'LawApp50, éditeur de la plateforme lawapp50.com'
const CONTACT = 'contact@lawapp50.com'
const UPDATED = '16 avril 2026'

export const LEGAL_DOCUMENTS: Record<LegalDocId, LegalDocument> = {
  confidentialite: {
    id: 'confidentialite',
    title: 'Politique de confidentialité',
    updatedAt: UPDATED,
    summary:
      'Cette politique décrit comment LawApp50 traite les données personnelles conformément au Règlement (UE) 2016/679 (RGPD) et aux lois applicables en République démocratique du Congo.',
    sections: [
      {
        heading: '1. Responsable du traitement',
        paragraphs: [
          `${CONTROLLER} est responsable du traitement des données collectées via la plateforme.`,
          `Pour toute question relative à vos données : ${CONTACT}.`,
        ],
      },
      {
        heading: '2. Données collectées',
        paragraphs: [
          'Selon votre usage (compte, évaluations, fil, quiz, paiements), nous pouvons traiter :',
        ],
        bullets: [
          'Identité et contact : nom, prénom, e-mail, téléphone, ville',
          'Compte : identifiants, rôle (enseignant, étudiant, partenaire), préférences',
          'Contenus pédagogiques : évaluations, réponses, scores, présences, quiz',
          'Contenus sociaux : capsules, commentaires, likes',
          'Données techniques : logs, adresse IP, type d’appareil, cookies nécessaires',
          'Paiement : statut d’abonnement (les données carte sont traitées par le prestataire de paiement)',
        ],
      },
      {
        heading: '3. Finalités et bases légales',
        paragraphs: [
          'Les traitements reposent sur l’exécution du contrat (fourniture du service), l’intérêt légitime (sécurité, amélioration, prévention de la fraude) ou le consentement (cookies non essentiels, communications optionnelles).',
        ],
        bullets: [
          'Création et gestion du compte',
          'Organisation d’évaluations, quiz et sessions de présence',
          'Publication et interaction sur le fil d’actualité',
          'Gestion des abonnements et facturation',
          'Support utilisateur et sécurité de la plateforme',
          'Obligations légales et réponses aux autorités compétentes',
        ],
      },
      {
        heading: '4. Destinataires',
        paragraphs: [
          'Les données sont accessibles aux équipes LawApp50 habilitées, à votre établissement le cas échéant, et aux sous-traitants techniques (hébergement, e-mail, paiement) liés par contrat et instructions conformes au RGPD.',
          'Elles ne sont pas vendues à des tiers à des fins publicitaires.',
        ],
      },
      {
        heading: '5. Transferts hors EEE',
        paragraphs: [
          'Si des données sont hébergées ou traitées hors de l’Espace économique européen, LawApp50 met en place des garanties appropriées (clauses contractuelles types ou mécanisme équivalent) lorsque le droit l’exige.',
        ],
      },
      {
        heading: '6. Durées de conservation',
        paragraphs: [
          'Les données sont conservées le temps nécessaire aux finalités :',
        ],
        bullets: [
          'Compte actif : pendant la durée d’utilisation',
          'Après clôture : jusqu’à 3 ans pour litiges et obligations légales, sauf délai plus long imposé',
          'Logs de sécurité : durée limitée (généralement 12 mois)',
          'Cookies : selon leur durée (voir Politique cookies)',
        ],
      },
      {
        heading: '7. Vos droits (RGPD)',
        paragraphs: [
          'Sous réserve des conditions légales, vous disposez des droits d’accès, de rectification, d’effacement, de limitation, d’opposition, de portabilité, et du droit de retirer votre consentement.',
          `Pour les exercer, contactez ${CONTACT} en justifiant de votre identité. Vous pouvez aussi introduire une réclamation auprès de l’autorité de protection des données compétente.`,
        ],
      },
      {
        heading: '8. Sécurité',
        paragraphs: [
          'LawApp50 applique des mesures techniques et organisationnelles raisonnables (contrôle d’accès, chiffrement en transit, journalisation) pour protéger vos données contre l’accès non autorisé, la perte ou l’altération.',
        ],
      },
      {
        heading: '9. Mineurs',
        paragraphs: [
          'La plateforme s’adresse principalement à un public académique. Si un mineur utilise le service, le consentement du titulaire de l’autorité parentale peut être requis selon le droit applicable.',
        ],
      },
      {
        heading: '10. Mises à jour',
        paragraphs: [
          'Cette politique peut être mise à jour. La date de dernière mise à jour figure en tête de page. En cas de changement substantiel, une information pourra être affichée sur la plateforme.',
        ],
      },
    ],
  },

  conditions: {
    id: 'conditions',
    title: 'Conditions d’utilisation',
    updatedAt: UPDATED,
    summary:
      'Les présentes conditions régissent l’accès et l’usage de la plateforme LawApp50. En créant un compte ou en utilisant le service, vous les acceptez.',
    sections: [
      {
        heading: '1. Objet du service',
        paragraphs: [
          'LawApp50 fournit des outils numériques pour l’enseignement du droit : évaluations, quiz, présences, bibliothèque et fil d’actualité.',
        ],
      },
      {
        heading: '2. Compte utilisateur',
        paragraphs: [
          'Vous vous engagez à fournir des informations exactes, à protéger vos identifiants et à n’utiliser qu’un compte qui vous appartient.',
          'LawApp50 peut suspendre ou clôturer un compte en cas de fraude, d’abus ou de non-respect des présentes conditions.',
        ],
      },
      {
        heading: '3. Rôles et contenus',
        paragraphs: [
          'Selon votre profil (enseignant, étudiant, partenaire, admin), des fonctionnalités différentes sont disponibles.',
          'Vous restez responsable des contenus que vous publiez (évaluations, capsules, commentaires). Les contenus illicites, diffamatoires, discriminatoires ou portant atteinte aux droits de tiers sont interdits.',
        ],
      },
      {
        heading: '4. Propriété intellectuelle',
        paragraphs: [
          'La marque, l’interface et les logiciels LawApp50 sont protégés. Vous conservez vos droits sur vos contenus pédagogiques, et concédez à LawApp50 une licence non exclusive pour les héberger et les afficher afin de fournir le service.',
        ],
      },
      {
        heading: '5. Abonnements et paiements',
        paragraphs: [
          'Certaines fonctionnalités peuvent être payantes. Les prix, durées et modalités sont indiqués avant validation. Les remboursements suivent la politique commerciale et le droit applicable.',
        ],
      },
      {
        heading: '6. Disponibilité',
        paragraphs: [
          'LawApp50 s’efforce d’assurer une disponibilité continue mais ne garantit pas un service sans interruption. Des maintenances peuvent survenir.',
        ],
      },
      {
        heading: '7. Limitation de responsabilité',
        paragraphs: [
          'Dans les limites autorisées par la loi, LawApp50 n’est pas responsable des dommages indirects, pertes de données dues à une mauvaise utilisation, ou contenus publiés par les utilisateurs.',
        ],
      },
      {
        heading: '8. Données personnelles',
        paragraphs: [
          'Le traitement des données est décrit dans la Politique de confidentialité et la Politique cookies.',
        ],
      },
      {
        heading: '9. Droit applicable',
        paragraphs: [
          'Sous réserve de dispositions impératives, les présentes conditions sont interprétées conformément au droit applicable au siège de l’éditeur et aux usages du commerce électronique. Tout litige cherchera d’abord une solution amiable.',
        ],
      },
    ],
  },

  'code-de-conduite': {
    id: 'code-de-conduite',
    title: 'Code de conduite',
    updatedAt: UPDATED,
    summary:
      'Ce code fixe les règles de respect attendues sur LawApp50, notamment sur le fil d’actualité, les quiz et les espaces académiques.',
    sections: [
      {
        heading: '1. Principes',
        paragraphs: [
          'LawApp50 est un espace académique. Chacun s’engage à la courtoisie, l’intégrité intellectuelle et le respect de la diversité.',
        ],
      },
      {
        heading: '2. Comportements attendus',
        paragraphs: [
          'Nous encourageons :',
        ],
        bullets: [
          'Des échanges argumentés et sourcés',
          'Le respect des enseignants, étudiants et partenaires',
          'La confidentialité des évaluations et codes d’accès',
          'Le signalement des contenus abusifs',
        ],
      },
      {
        heading: '3. Interdictions',
        paragraphs: [
          'Sont notamment interdits :',
        ],
        bullets: [
          'Harcèlement, menaces, discours haineux ou discriminatoires',
          'Triche, usurpation d’identité, partage non autorisé de sujets d’examen',
          'Spam, publicité non sollicitée, malware',
          'Collecte de données personnelles d’autrui sans base légale',
          'Contournement des mesures de sécurité',
        ],
      },
      {
        heading: '4. Modération',
        paragraphs: [
          'LawApp50 peut retirer un contenu, limiter des fonctionnalités ou suspendre un compte après examen. Les décisions graves peuvent être contestées via le support.',
        ],
      },
      {
        heading: '5. Signalement',
        paragraphs: [
          `Pour signaler un abus : ${CONTACT}.`,
        ],
      },
    ],
  },

  cookies: {
    id: 'cookies',
    title: 'Politique cookies',
    updatedAt: UPDATED,
    summary:
      'Cette politique explique l’usage des cookies et technologies similaires sur LawApp50, conformément au RGPD et aux règles ePrivacy applicables.',
    sections: [
      {
        heading: '1. Qu’est-ce qu’un cookie ?',
        paragraphs: [
          'Un cookie est un petit fichier déposé sur votre terminal lors de la visite du site. Il permet de mémoriser des informations liées à votre navigation ou à votre session.',
        ],
      },
      {
        heading: '2. Cookies utilisés',
        paragraphs: ['LawApp50 utilise principalement :'],
        bullets: [
          'Cookies strictement nécessaires : authentification, sécurité, maintien de session',
          'Cookies de préférence : langue, choix d’interface (si activés)',
          'Cookies de mesure d’audience anonymisée (uniquement avec consentement, le cas échéant)',
        ],
      },
      {
        heading: '3. Base légale',
        paragraphs: [
          'Les cookies nécessaires reposent sur l’intérêt légitime / exécution du service. Les cookies non essentiels requièrent votre consentement préalable, retirable à tout moment.',
        ],
      },
      {
        heading: '4. Gestion de vos choix',
        paragraphs: [
          'Vous pouvez configurer votre navigateur pour bloquer ou supprimer les cookies. Le blocage des cookies nécessaires peut empêcher la connexion ou certaines fonctions.',
        ],
      },
      {
        heading: '5. Durée',
        paragraphs: [
          'Les cookies de session expirent à la fermeture du navigateur. Les cookies persistants ont une durée limitée, indiquée dans les paramètres techniques ou sur demande.',
        ],
      },
      {
        heading: '6. Contact',
        paragraphs: [`Pour toute question cookies / RGPD : ${CONTACT}.`],
      },
    ],
  },

  mentions: {
    id: 'mentions',
    title: 'Mentions légales',
    updatedAt: UPDATED,
    summary: 'Informations d’identification de l’éditeur de la plateforme LawApp50.',
    sections: [
      {
        heading: '1. Éditeur',
        paragraphs: [
          'Éditeur : LawApp50',
          'Site : https://lawapp50.com',
          `Contact : ${CONTACT}`,
          'Siège / activité : Kinshasa, République démocratique du Congo',
        ],
      },
      {
        heading: '2. Hébergement',
        paragraphs: [
          'La plateforme est hébergée par des prestataires d’infrastructure cloud utilisés par LawApp50. Les coordonnées détaillées de l’hébergeur peuvent être communiquées sur demande motivée.',
        ],
      },
      {
        heading: '3. Propriété intellectuelle',
        paragraphs: [
          'L’ensemble des éléments du site (textes, graphismes, logiciels) est protégé. Toute reproduction non autorisée est interdite.',
        ],
      },
      {
        heading: '4. Données personnelles',
        paragraphs: [
          'Voir la Politique de confidentialité et la Politique cookies.',
        ],
      },
    ],
  },
}

export const LEGAL_NAV: { id: LegalDocId; label: string; to: string }[] = [
  { id: 'confidentialite', label: 'Confidentialité', to: '/legal/confidentialite' },
  { id: 'conditions', label: 'Conditions d’utilisation', to: '/legal/conditions' },
  { id: 'code-de-conduite', label: 'Code de conduite', to: '/legal/code-de-conduite' },
  { id: 'cookies', label: 'Cookies', to: '/legal/cookies' },
  { id: 'mentions', label: 'Mentions légales', to: '/legal/mentions' },
]

export function getLegalDocument(id: string): LegalDocument | null {
  if (id in LEGAL_DOCUMENTS) return LEGAL_DOCUMENTS[id as LegalDocId]
  return null
}
