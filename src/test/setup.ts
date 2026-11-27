import { afterEach } from 'vitest'
import { useAppStore } from '../store/useAppStore'

afterEach(() => {
  useAppStore.getState().clearData()
  useAppStore.persist.clearStorage()
  window.localStorage.clear()
})
