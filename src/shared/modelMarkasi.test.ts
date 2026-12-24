import { describe, expect, it } from 'vitest'
import { modelMarkasi } from './modelMarkasi'

describe('modelMarkasi', () => {
  it('sağlayıcıdan bağımsız olarak modelin ailesini bulur', () => {
    const ornekler: Array<[string, string]> = [
      ['deepseek-v4.1-flash', 'deepseek'],
      ['glm-5.3', 'zhipu'],
      ['qwen3.8-flash-next', 'qwen'],
      ['gemma-4-31b', 'gemma'],
      ['moonshotai/kimi-k3', 'kimi'],
      ['meta/llama-3.3-70b-instruct', 'meta'],
      ['nvidia/llama-3.1-nemotron-70b-instruct', 'nvidia'],
      ['mistralai/mistral-large-2-instruct', 'mistral'],
      ['gpt-4.1-mini', 'openai'],
      ['o4-mini', 'openai'],
      ['openai/gpt-oss-120b', 'openai'],
      ['claude-sonnet-4-5', 'claude'],
      ['gemini-3.8-flash', 'gemini']
    ]
    for (const [model, aile] of ornekler) expect(modelMarkasi(model, 'evren').id, model).toBe(aile)
  })

  it('tanınmayan modelde sağlayıcının logosuna döner', () => {
    expect(modelMarkasi('auto', 'evren').id).toBe('evren')
    expect(modelMarkasi('local-model', 'lmstudio').id).toBe('lmstudio')
    expect(modelMarkasi('', 'ozel-abcd1234').id).toBe('ozel-abcd1234')
  })
})
