import h from 'mithril/hyperscript'
import socket from '../../socket'
import signals from '../../signals'
import { safeStringToNum } from '../../utils'
import i18n from '../../i18n'
import * as helper from '../helper'
import layout from '../layout'
import { dropShadowHeader } from '../shared/common'

import HomeCtrl from './HomeCtrl'
import { body } from './homeView'

interface Attrs {
  tab?: string
}

interface State {
  ctrl: HomeCtrl
}

export default {
  oninit({ attrs }) {
    this.ctrl = new HomeCtrl(safeStringToNum(attrs.tab))

    signals.sessionRestored.add(this.ctrl.loadOfflinePuzzle)
  },

  oncreate: helper.viewFadeIn,

  onremove() {
    socket.destroy()
    this.ctrl.unload()
    signals.sessionRestored.remove(this.ctrl.loadOfflinePuzzle)
  },

  view() {
    const header = dropShadowHeader(h('span.arena-brand', [
      h('span.arena-logo', { 'aria-hidden': 'true' }),
      h('span.arena-brand-name', i18n('appTitle')),
    ]))

    return layout.free(
      header,
      body(this.ctrl),
      undefined,
      undefined,
      undefined,
    )
  }
} as Mithril.Component<Attrs, State>
