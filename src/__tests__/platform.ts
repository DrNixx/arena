describe('platform SDK calls', () => {
  afterEach(() => {
    jest.resetModules()
  })

  it('отправляет LoadingAPI.ready() ровно один раз', async () => {
    const ready = jest.fn()
    jest.doMock('../sdk', () => ({
      getSdk: () => ({ features: { LoadingAPI: { ready } } })
    }))

    const { markGameReady } = await import('../platform')
    markGameReady()
    markGameReady()

    expect(ready).toHaveBeenCalledTimes(1)
  })

  it('берёт язык из окружения SDK', async () => {
    jest.doMock('../sdk', () => ({
      getSdk: () => ({ environment: { i18n: { lang: 'ru' } } })
    }))

    const { getPlatformLanguage } = await import('../platform')
    expect(getPlatformLanguage()).toBe('ru')
  })

  it('возвращает undefined, пока SDK не инициализирован', async () => {
    jest.doMock('../sdk', () => ({
      getSdk: () => {
        throw new Error('SDK не инициализирован')
      }
    }))

    const { getPlatformLanguage } = await import('../platform')
    expect(getPlatformLanguage()).toBeUndefined()
  })
})
