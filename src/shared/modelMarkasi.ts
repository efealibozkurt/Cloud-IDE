/**
 * Model adından ailesini bulur; arayüzde sağlayıcının değil modelin logosu gösterilsin diye.
 * Örn. EVREN ya da NVIDIA üzerinden sunulan bir DeepSeek modeli DeepSeek logosuyla görünür.
 */
export interface ModelMarkasi {
  /** `BrandLogo` kimliği; logosu paketli olmayan aileler harf rozetiyle gösterilir */
  id: string
  ad: string
}

// Sıra önemli: "llama-3.1-nemotron" bir NVIDIA modelidir
const AILELER: ReadonlyArray<[RegExp, ModelMarkasi]> = [
  [/claude/, { id: 'claude', ad: 'Claude' }],
  [/gemini/, { id: 'gemini', ad: 'Gemini' }],
  [/gemma/, { id: 'gemma', ad: 'Gemma' }],
  [/deepseek/, { id: 'deepseek', ad: 'DeepSeek' }],
  [/kimi|moonshot/, { id: 'kimi', ad: 'Kimi' }],
  [/qwen/, { id: 'qwen', ad: 'Qwen' }],
  [/glm|zhipu|z-ai/, { id: 'zhipu', ad: 'GLM' }],
  [/nemotron|^nvidia\//, { id: 'nvidia', ad: 'NVIDIA' }],
  [/llama/, { id: 'meta', ad: 'Llama' }],
  [/mistral|mixtral|codestral/, { id: 'mistral', ad: 'Mistral' }],
  [/(^|\/)(gpt|chatgpt|o\d)([-.:]|$)/, { id: 'openai', ad: 'OpenAI' }]
]

/** Aile tanınmazsa (ör. "auto", "local-model") sağlayıcının kendi logosu kullanılır */
export function modelMarkasi(model: string, saglayici: string): ModelMarkasi {
  const m = model.toLowerCase()
  return AILELER.find(([desen]) => desen.test(m))?.[1] ?? { id: saglayici, ad: model || saglayici }
}
