import h from 'mithril/hyperscript'
import router from '../router'
import socket from '../socket'
import * as helper from './helper'
import { handleXhrError } from '../utils'
import redraw from '../utils/redraw'
import * as xhr from '../xhr'
import settings from '../settings'
import i18n from '../i18n'
import layout from './layout'
import { dropShadowHeader } from './shared/common'
import OnlineRound from './shared/round/OnlineRound'
import roundView, { LoadingBoard } from './shared/round/view/roundView'

interface TVAttrs {
  id: string
  color: Color
  flip: boolean
}

interface State {
  round?: OnlineRound
  failed?: boolean
  disposed?: boolean
  retry?: () => void
}

const TV: Mithril.Component<TVAttrs, State> = {
  oninit(vnode) {
    const state = vnode.state
    const load = () => {
      state.failed = false
      redraw()
      xhr.featured(settings.tv.channel(), vnode.attrs.flip)
      .then(d => {
        if (state.disposed) return
        d.tv = settings.tv.channel()
        state.round = new OnlineRound(false, vnode.attrs.id, d, vnode.attrs.flip, router.reload)
      })
      .catch(error => {
        if (state.disposed) return
        // Пустой поток /tv/best не завершается: по таймауту это не ошибка сети,
        // а признак того, что смотреть сейчас нечего.
        const noLiveGames = error.status === 0 && error.body === 'Request timeout.'
        if (!noLiveGames) handleXhrError(error)
        if (error.status === 404 && settings.tv.channel() !== 'best') {
          settings.tv.channel('best')
          router.set('/tv/', true)
          return
        }
        state.failed = true
        redraw()
      })
    }
    state.retry = load
    load()
  },

  oncreate: helper.viewFadeIn,

  onremove() {
    this.disposed = true
    socket.destroy()
    if (this.round) {
      this.round.unload()
    }
  },

  view() {
    if (this.round) {
      return roundView(this.round)
    } else if (this.failed) {
      return layout.free(
        dropShadowHeader(i18n('watchGames')),
        h('div.emptyState', [
          h('div.emptyState_logo'),
          h('p.emptyState_text', i18n('noLiveGames')),
          h('button.defaultButton', {
            oncreate: helper.ontap(() => this.retry && this.retry())
          }, i18n('retry')),
        ])
      )
    } else {
      return h(LoadingBoard)
    }
  }
}

export default TV
