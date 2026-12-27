import h from 'mithril/hyperscript'
import router from '../../router'
import i18n from '../../i18n'
import session from '../../session'
import * as helper from '../helper'
import loginManager from '../login'

interface TabSpec {
  key: string
  label: string
  icon: string
  active: boolean
  onTap: (e: TouchEvent | MouseEvent) => void
}

function currentPath(): string {
  return router.get().split('?')[0]
}

function openProfile(e: TouchEvent | MouseEvent) {
  const user = session.get()
  if (user) {
    router.set(`/@/${user.id}`)
    return
  }

  const login = loginManager.login(e)
  if (login instanceof Promise) {
    login.then(success => {
      const loggedIn = session.get()
      if (success && loggedIn) {
        router.set(`/@/${loggedIn.id}`)
      }
    })
  }
}

export default {
  view() {
    const path = currentPath()
    const connected = session.isConnected()
    const isSection = (section: string) =>
      path === section || path.indexOf(section + '/') === 0

    const tabs: ReadonlyArray<TabSpec> = [
      {
        key: 'play',
        label: i18n('play'),
        icon: 'fa-play',
        active: path === '' || path === '/',
        onTap: () => router.set('/'),
      },
      {
        key: 'puzzles',
        label: i18n('puzzles'),
        icon: 'fa-bullseye',
        active: isSection('/training'),
        onTap: () => router.set('/training'),
      },
      {
        key: 'tournaments',
        label: i18n('tournaments'),
        icon: 'fa-trophy',
        active: isSection('/tournament'),
        onTap: () => router.set('/tournament'),
      },
      {
        key: 'profile',
        label: connected ? i18n('profile') : i18n('signIn'),
        icon: connected ? 'fa-user' : 'fa-sign-in',
        active: connected && isSection('/@'),
        onTap: openProfile,
      },
    ]

    return h('nav.bottom_nav', tabs.map(tab => h('button.bottom_nav_button', {
      key: tab.key,
      type: 'button',
      className: 'bottom_nav_button' + (tab.active ? ' active' : ''),
      'aria-current': tab.active ? 'page' : undefined,
      oncreate: helper.ontap(tab.onTap),
    }, [
      h('span.fa.' + tab.icon),
      h('span.bottom_nav_label', tab.label),
    ])))
  }
} as Mithril.Component
