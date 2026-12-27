export interface Config {
  mode: 'dev' | 'prod'
  providerName: 'yandex-game' | 'friday-game' | 'vk-game'
  apiEndPoint: string
  socketEndPoint: string
  apiVersion: number
  fetchTimeoutMs: Millis
  packageVersion: string
}

const defaults = {
  apiVersion: 5,
  fetchTimeoutMs: 15000,
  // Страховка для локальных конфигов, созданных до появления providerName:
  // без него запросы /api/status и /auth/signature уходили с v=undefined.
  providerName: 'yandex-game'
}

const config = Object.assign({}, defaults, window.lichess)

export default config as Config
