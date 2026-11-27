import { describe, expect, it } from 'vitest'
import { devspaceScenes, resolveSampleCommand } from './scenes'
import { devspaceSceneLayouts } from './sceneLayouts'

describe('DEVSPACE scenes', () => {
  it('defines six complete scenes with unique ids', () => {
    expect(devspaceScenes.map((scene) => scene.id)).toEqual(['react', 'javascript', 'html-css', 'api', 'git', 'debugging'])
    for (const scene of devspaceScenes) {
      expect(scene.files.length).toBeGreaterThanOrEqual(5)
      expect(scene.terminal.length).toBeGreaterThan(0)
      expect(new Set(scene.files.map((file) => file.path)).size).toBe(scene.files.length)
    }
  })

  it('only references files that exist in each scene layout', () => {
    for (const scene of devspaceScenes) {
      const layout = devspaceSceneLayouts[scene.id]
      const paths = new Set(scene.files.map((file) => file.path))
      for (const path of layout.openFiles) expect(paths, `${scene.id}: ${path}`).toContain(path)
      for (const change of layout.changes) expect(paths, `${scene.id}: ${change.path}`).toContain(change.path)
      if (layout.highlight) {
        const file = scene.files.find((entry) => entry.path === layout.highlight?.path)
        expect(file).toBeDefined()
        const lineCount = file!.contents.split('\n').length
        for (const line of layout.highlight.lines) expect(line).toBeLessThanOrEqual(lineCount)
      }
    }
  })

  it('orders folders before files in the explorer', () => {
    const react = devspaceScenes.find((scene) => scene.id === 'react')!
    const firstRootFile = react.files.findIndex((file) => !file.path.includes('/'))
    const lastNested = react.files.map((file) => file.path.includes('/')).lastIndexOf(true)
    expect(lastNested).toBeLessThan(firstRootFile)
  })

  it('never executes terminal input and explains unknown commands', () => {
    const [scene] = devspaceScenes
    expect(resolveSampleCommand(scene, 'rm -rf /')[0]).toMatch(/does not execute/)
    expect(resolveSampleCommand(scene, 'clear')).toEqual([])
  })
})
