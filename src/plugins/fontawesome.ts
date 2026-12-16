import { library } from '@fortawesome/fontawesome-svg-core'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import {
  faKey,
  faPauseCircle,
  faTrash,
  faCamera,
  faUserGraduate,
  faShieldHalved,
} from '@fortawesome/free-solid-svg-icons'
import type { App } from 'vue'

library.add(faKey, faPauseCircle, faTrash, faCamera, faUserGraduate, faShieldHalved)

export function setupFontAwesome(app: App) {
  app.component('FontAwesomeIcon', FontAwesomeIcon)
}
