import { getSdk } from './sdk'

/**
 * Служебные вызовы SDK игровой платформы.
 *
 * Arena запускается внутри Яндекс Игр и обязана сообщать платформе о двух
 * вещах: языке пользователя (автоопределение интерфейса) и готовности игры
 * (Game Ready). Оба вызова должны происходить на старте, поэтому собраны в
 * одном месте, чтобы их было легко найти и не потерять при рефакторинге.
 */

let gameReadySent = false

/**
 * Сообщает платформе, что игрок уже может взаимодействовать с игрой.
 *
 * Вызывается после первого успешного рендера маршрута: к этому моменту
 * загружены переводы, собран UI и приложение готово принимать ввод.
 * Повторные вызовы игнорируются — LoadingAPI.ready() должен уйти один раз.
 */
export function markGameReady(): void {
  if (gameReadySent) return

  try {
    const sdk = getSdk()
    // features может отсутствовать в старых версиях SDK и в dev-адаптере.
    sdk.features?.LoadingAPI?.ready()
    gameReadySent = true
  } catch (err) {
    // Без SDK приложение всё равно не запустится, поэтому не роняем
    // инициализацию из-за телеметрии — только оставляем след в консоли.
    console.warn('Не удалось отправить LoadingAPI.ready()', err)
  }
}

/**
 * Язык пользователя из окружения SDK в формате ISO 639-1.
 *
 * По требованиям Яндекс Игр язык интерфейса должен определяться через
 * environment.i18n.lang, а не через navigator.language.
 */
export function getPlatformLanguage(): string | undefined {
  try {
    const lang = getSdk().environment.i18n.lang
    return typeof lang === 'string' && lang.length > 0 ? lang : undefined
  } catch {
    return undefined
  }
}
